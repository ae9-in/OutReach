import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore } from "@/lib/scoring";
import { logActivity, createNotification } from "@/lib/audit";
import { OUTREACH_ACTION_STATUSES, SCHOOL_STATUSES } from "@/lib/constants";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const school = await prisma.school.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true, role: true } },
      assignedTo: {
        select: { id: true, name: true, email: true, avatarColor: true },
      },
      parentSchool: { select: { id: true, name: true, city: true } },
      branches: {
        where: { deletedAt: null },
        select: {
          id: true,
          name: true,
          branchLabel: true,
          city: true,
          status: true,
          researchScore: true,
        },
      },
      research: true,
      researchVersions: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
      contacts: {
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      },
      sources: {
        orderBy: { createdAt: "desc" },
        include: {
          file: {
            select: { id: true, originalName: true, mimeType: true, sizeBytes: true },
          },
        },
      },
      answers: {
        include: {
          question: true,
        },
      },
      aiSessions: {
        orderBy: { createdAt: "desc" },
        include: {
          createdBy: { select: { id: true, name: true } },
        },
      },
      competitions: {
        orderBy: { createdAt: "desc" },
        include: {
          competition: true,
        },
      },
      pitches: {
        orderBy: { updatedAt: "desc" },
        include: {
          createdBy: { select: { id: true, name: true } },
          versions: { orderBy: { versionNumber: "desc" }, take: 10 },
        },
      },
      outreachLogs: {
        orderBy: { occurredAt: "desc" },
        include: {
          createdBy: { select: { id: true, name: true } },
          contact: { select: { id: true, name: true, designation: true } },
          pitch: { select: { id: true, title: true, pitchType: true } },
          competition: { select: { id: true, name: true } },
          attachmentFile: {
            select: { id: true, originalName: true, mimeType: true, sizeBytes: true },
          },
        },
      },
      statusHistory: {
        orderBy: { createdAt: "desc" },
        include: {
          changedBy: { select: { id: true, name: true } },
        },
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        include: {
          submittedBy: { select: { id: true, name: true } },
          reviewer: { select: { id: true, name: true } },
          pitch: { select: { id: true, title: true, pitchType: true } },
        },
      },
      files: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
          category: true,
          createdAt: true,
        },
      },
    },
  });

  if (!school) {
    return NextResponse.json({ error: "School not found." }, { status: 404 });
  }

  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json(
      { error: "You do not have permission to access this school record." },
      { status: 403 }
    );
  }

  const scoreBreakdown = await calculateAndSaveSchoolScore(school.id);

  return NextResponse.json({
    school: {
      ...school,
      researchScore: scoreBreakdown?.total ?? school.researchScore,
    },
    scoreBreakdown,
  });
}

const patchSchoolSchema = z.object({
  name: z.string().min(2).max(200).optional(),
  website: z.string().max(300).nullable().optional(),
  address: z.string().max(400).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  state: z.string().max(100).nullable().optional(),
  pincode: z.string().max(20).nullable().optional(),
  phone: z.string().max(50).nullable().optional(),
  email: z.string().max(150).nullable().optional(),
  educationBoard: z.string().max(100).nullable().optional(),
  curriculum: z.string().max(200).nullable().optional(),
  gradesOffered: z.string().max(100).nullable().optional(),
  yearEstablished: z.number().int().min(1700).max(2030).nullable().optional(),
  studentStrength: z.number().int().min(1).max(100000).nullable().optional(),
  branchCount: z.number().int().min(1).max(500).nullable().optional(),
  schoolCategory: z.string().max(100).nullable().optional(),
  schoolGroup: z.string().max(150).nullable().optional(),
  managementType: z.string().max(100).nullable().optional(),
  parentOrganisation: z.string().max(150).nullable().optional(),
  academicCalendar: z.string().max(300).nullable().optional(),
  suitablePeriods: z.string().max(300).nullable().optional(),
  parentSchoolId: z.string().nullable().optional(),
  branchLabel: z.string().max(120).nullable().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  status: z.enum(SCHOOL_STATUSES).optional(),
  statusReason: z.string().max(300).optional(),
  assignedToId: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await prisma.school.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "School not found." }, { status: 404 });
  }
  if (!canAccessSchool(auth.user, existing)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = patchSchoolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update fields.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Enforce Admin approval before outreach if configured
  if (data.status && OUTREACH_ACTION_STATUSES.includes(data.status)) {
    const settings = await prisma.appSettings.findUnique({
      where: { id: "default" },
    });
    if (
      settings?.requireAdminApprovalForOutreach &&
      auth.user.role !== "ADMIN"
    ) {
      const hasApproval = await prisma.reviewSubmission.findFirst({
        where: { schoolId: id, decision: "APPROVED" },
      });
      const alreadyOutreachReady =
        existing.status === "Ready for Outreach" ||
        OUTREACH_ACTION_STATUSES.includes(
          existing.status as (typeof OUTREACH_ACTION_STATUSES)[number]
        );
      if (!hasApproval && !alreadyOutreachReady) {
        return NextResponse.json(
          {
            error:
              "Administrator approval is required before moving this school to Outreach. Submit for Review first.",
          },
          { status: 403 }
        );
      }
    }
  }

  // Only Admin can reassign schools
  let nextAssigneeId = existing.assignedToId;
  if (data.assignedToId && data.assignedToId !== existing.assignedToId) {
    if (auth.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only administrators can reassign school records." },
        { status: 403 }
      );
    }
    nextAssigneeId = data.assignedToId;
  }

  const { statusReason, ...updateFields } = data;
  delete updateFields.assignedToId;

  const updated = await prisma.school.update({
    where: { id },
    data: {
      ...updateFields,
      assignedToId: nextAssigneeId,
    },
  });

  if (data.status && data.status !== existing.status) {
    await prisma.schoolStatusHistory.create({
      data: {
        schoolId: id,
        fromStatus: existing.status,
        toStatus: data.status,
        reason: statusReason || "Status updated",
        changedById: auth.user.id,
      },
    });
  }

  if (nextAssigneeId !== existing.assignedToId) {
    await createNotification({
      userId: nextAssigneeId,
      title: "School Assigned",
      message: `${existing.name} was assigned to you by ${auth.user.name}.`,
      type: "ASSIGNMENT",
      linkUrl: `/schools/${id}`,
    });
  }

  await calculateAndSaveSchoolScore(id);

  await logActivity({
    userId: auth.user.id,
    schoolId: id,
    action: "UPDATE_SCHOOL",
    entityType: "SCHOOL",
    entityId: id,
    details: { status: data.status },
  });

  return NextResponse.json({ school: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await prisma.school.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "School not found." }, { status: 404 });
  }
  if (!canAccessSchool(auth.user, existing)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  await prisma.school.update({
    where: { id },
    data: {
      deletedAt: new Date(),
      deletedById: auth.user.id,
    },
  });

  await logActivity({
    userId: auth.user.id,
    schoolId: id,
    action: "SOFT_DELETE_SCHOOL",
    entityType: "SCHOOL",
    entityId: id,
    details: { name: existing.name },
  });

  return NextResponse.json({ ok: true });
}
