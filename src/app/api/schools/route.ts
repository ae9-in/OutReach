import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, schoolScopeWhere } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore } from "@/lib/scoring";
import { logActivity } from "@/lib/audit";
import { findDuplicateSchools } from "@/lib/duplicates";
import { CONTACTED_STATUSES, POSITIVE_RESPONSE_STATUSES } from "@/lib/constants";

// Duplicate finder moved to @/lib/duplicates

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const sp = req.nextUrl.searchParams;
  const showDeleted = auth.user.role === "ADMIN" && sp.get("deleted") === "true";
  const status = sp.get("status");
  const statusGroup = sp.get("statusGroup"); // contacted | positive | research_completed | pending_review
  const city = sp.get("city");
  const board = sp.get("board");
  const assignedToId = sp.get("assignedToId");
  const search = sp.get("search")?.trim();
  const followUp = sp.get("followUp"); // upcoming | overdue | pending
  const hasAi = sp.get("hasAi");
  const hasPitch = sp.get("hasPitch");
  const minScore = sp.get("minScore") ? Number(sp.get("minScore")) : undefined;

  const baseWhere = schoolScopeWhere(auth.user, showDeleted);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const andConditions: any[] = [];
  if (showDeleted) {
    andConditions.push({ deletedAt: { not: null } });
  }
  if (status && status !== "ALL") {
    andConditions.push({ status });
  }
  if (statusGroup === "contacted") {
    andConditions.push({ status: { in: CONTACTED_STATUSES } });
  } else if (statusGroup === "positive") {
    andConditions.push({ status: { in: POSITIVE_RESPONSE_STATUSES } });
  } else if (statusGroup === "research_completed") {
    andConditions.push({
      status: {
        notIn: ["School Added", "Research in Progress"],
      },
    });
  } else if (statusGroup === "pending_review") {
    andConditions.push({ status: "Pending Review" });
  }

  if (city && city !== "ALL") {
    andConditions.push({ city });
  }
  if (board && board !== "ALL") {
    andConditions.push({ educationBoard: board });
  }
  if (assignedToId && assignedToId !== "ALL" && auth.user.role === "ADMIN") {
    andConditions.push({ assignedToId });
  }
  if (minScore !== undefined && !Number.isNaN(minScore)) {
    andConditions.push({ researchScore: { gte: minScore } });
  }
  if (hasAi === "true") {
    andConditions.push({ aiSessions: { some: {} } });
  }
  if (hasPitch === "true") {
    andConditions.push({ pitches: { some: {} } });
  }

  const now = new Date();
  if (followUp === "overdue") {
    andConditions.push({
      outreachLogs: {
        some: {
          followUpCompleted: false,
          followUpDate: { lt: now },
        },
      },
    });
  } else if (followUp === "upcoming") {
    const weekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    andConditions.push({
      outreachLogs: {
        some: {
          followUpCompleted: false,
          followUpDate: { gte: now, lte: weekLater },
        },
      },
    });
  } else if (followUp === "pending") {
    andConditions.push({
      outreachLogs: {
        some: {
          followUpCompleted: false,
          followUpDate: { not: null },
        },
      },
    });
  }

  if (search) {
    andConditions.push({
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { city: { contains: search, mode: "insensitive" } },
        { state: { contains: search, mode: "insensitive" } },
        { educationBoard: { contains: search, mode: "insensitive" } },
        { website: { contains: search, mode: "insensitive" } },
        { schoolGroup: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  const schools = await prisma.school.findMany({
    where: {
      ...baseWhere,
      ...(andConditions.length > 0 ? { AND: andConditions } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      assignedTo: { select: { id: true, name: true, email: true, avatarColor: true } },
      parentSchool: { select: { id: true, name: true } },
      _count: {
        select: {
          contacts: true,
          sources: true,
          aiSessions: true,
          competitions: true,
          pitches: true,
          outreachLogs: true,
          branches: true,
        },
      },
      outreachLogs: {
        where: { followUpCompleted: false, followUpDate: { not: null } },
        orderBy: { followUpDate: "asc" },
        take: 1,
        select: { followUpDate: true, nextAction: true },
      },
    },
  });

  // Collect filter facets for dropdowns
  const allScoped = await prisma.school.findMany({
    where: schoolScopeWhere(auth.user, false),
    select: { city: true, educationBoard: true },
  });
  const cities = Array.from(
    new Set(allScoped.map((s) => s.city).filter(Boolean) as string[])
  ).sort();
  const boards = Array.from(
    new Set(
      allScoped.map((s) => s.educationBoard).filter(Boolean) as string[]
    )
  ).sort();

  return NextResponse.json({ schools, facets: { cities, boards } });
}

const createSchoolSchema = z.object({
  name: z.string().min(2).max(200),
  website: z.string().max(300).optional().nullable(),
  address: z.string().max(400).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  state: z.string().max(100).optional().nullable(),
  pincode: z.string().max(20).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  email: z.string().max(150).optional().nullable(),
  educationBoard: z.string().max(100).optional().nullable(),
  curriculum: z.string().max(200).optional().nullable(),
  gradesOffered: z.string().max(100).optional().nullable(),
  yearEstablished: z.number().int().min(1700).max(2030).optional().nullable(),
  studentStrength: z.number().int().min(1).max(100000).optional().nullable(),
  branchCount: z.number().int().min(1).max(500).optional().nullable(),
  schoolCategory: z.string().max(100).optional().nullable(),
  schoolGroup: z.string().max(150).optional().nullable(),
  managementType: z.string().max(100).optional().nullable(),
  parentOrganisation: z.string().max(150).optional().nullable(),
  academicCalendar: z.string().max(300).optional().nullable(),
  suitablePeriods: z.string().max(300).optional().nullable(),
  parentSchoolId: z.string().optional().nullable(),
  branchLabel: z.string().max(120).optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  assignedToId: z.string().optional(),
  ignoreDuplicates: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = createSchoolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid school details.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (!data.ignoreDuplicates) {
    const duplicates = await findDuplicateSchools({
      name: data.name,
      website: data.website,
      address: data.address,
      phone: data.phone,
      email: data.email,
    });
    if (duplicates.length > 0) {
      return NextResponse.json(
        {
          error: "Potential duplicate school(s) detected.",
          duplicates,
          requiresConfirmation: true,
        },
        { status: 409 }
      );
    }
  }

  // Only Admin can assign to someone else during creation
  const targetAssigneeId =
    auth.user.role === "ADMIN" && data.assignedToId
      ? data.assignedToId
      : auth.user.id;

  const school = await prisma.school.create({
    data: {
      name: data.name.trim(),
      website: data.website?.trim() || null,
      address: data.address?.trim() || null,
      city: data.city?.trim() || null,
      state: data.state?.trim() || null,
      pincode: data.pincode?.trim() || null,
      phone: data.phone?.trim() || null,
      email: data.email?.trim() || null,
      educationBoard: data.educationBoard?.trim() || "Unknown",
      curriculum: data.curriculum?.trim() || null,
      gradesOffered: data.gradesOffered?.trim() || null,
      yearEstablished: data.yearEstablished ?? null,
      studentStrength: data.studentStrength ?? null,
      branchCount: data.branchCount ?? 1,
      schoolCategory: data.schoolCategory?.trim() || null,
      schoolGroup: data.schoolGroup?.trim() || null,
      managementType: data.managementType?.trim() || null,
      parentOrganisation: data.parentOrganisation?.trim() || null,
      academicCalendar: data.academicCalendar?.trim() || null,
      suitablePeriods: data.suitablePeriods?.trim() || null,
      parentSchoolId: data.parentSchoolId || null,
      branchLabel: data.branchLabel?.trim() || null,
      priority: data.priority,
      status: "School Added",
      ownerId: auth.user.id,
      assignedToId: targetAssigneeId,
      research: {
        create: {},
      },
      statusHistory: {
        create: {
          fromStatus: null,
          toStatus: "School Added",
          reason: "Initial school record created",
          changedById: auth.user.id,
        },
      },
    },
  });

  await calculateAndSaveSchoolScore(school.id);

  await logActivity({
    userId: auth.user.id,
    schoolId: school.id,
    action: "CREATE_SCHOOL",
    entityType: "SCHOOL",
    entityId: school.id,
    details: { name: school.name, city: school.city },
  });

  const fullSchool = await prisma.school.findUnique({
    where: { id: school.id },
  });

  return NextResponse.json({ school: fullSchool }, { status: 201 });
}
