import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";
import { OUTREACH_ACTION_STATUSES, SCHOOL_STATUSES } from "@/lib/constants";

const outreachSchema = z.object({
  contactId: z.string().optional().nullable(),
  contactName: z.string().min(2).max(120),
  channel: z.enum(["CALL", "EMAIL", "WHATSAPP", "IN_PERSON_VISIT", "MEETING"]),
  occurredAt: z.string().optional(),
  pitchId: z.string().optional().nullable(),
  competitionId: z.string().optional().nullable(),
  summary: z.string().min(5).max(3000),
  schoolResponse: z.string().max(2000).optional().nullable(),
  objectionsAndRequirements: z.string().max(2000).optional().nullable(),
  nextAction: z.string().max(500).optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  attachmentFileId: z.string().optional().nullable(),
  newStatus: z.enum(SCHOOL_STATUSES).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  // Enforce Admin approval before outreach if configured
  const settings = await prisma.appSettings.findUnique({
    where: { id: "default" },
  });
  if (
    settings?.requireAdminApprovalForOutreach &&
    auth.user.role !== "ADMIN"
  ) {
    const hasApprovedReview = await prisma.reviewSubmission.findFirst({
      where: { schoolId: id, decision: "APPROVED" },
    });
    const isAlreadyInOutreach =
      school.status === "Ready for Outreach" ||
      OUTREACH_ACTION_STATUSES.includes(
        school.status as (typeof OUTREACH_ACTION_STATUSES)[number]
      );
    if (!hasApprovedReview && !isAlreadyInOutreach) {
      return NextResponse.json(
        {
          error:
            "Outreach requires Administrator approval first. Please submit the research & pitch for review.",
        },
        { status: 403 }
      );
    }
  }

  const body = await req.json();
  const parsed = outreachSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid outreach log details.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const log = await prisma.outreachLog.create({
    data: {
      schoolId: id,
      createdById: auth.user.id,
      contactId: data.contactId || null,
      contactName: data.contactName.trim(),
      channel: data.channel,
      occurredAt: data.occurredAt ? new Date(data.occurredAt) : new Date(),
      pitchId: data.pitchId || null,
      competitionId: data.competitionId || null,
      summary: data.summary.trim(),
      schoolResponse: data.schoolResponse?.trim() || null,
      objectionsAndRequirements: data.objectionsAndRequirements?.trim() || null,
      nextAction: data.nextAction?.trim() || null,
      followUpDate: data.followUpDate ? new Date(data.followUpDate) : null,
      followUpCompleted: false,
      attachmentFileId: data.attachmentFileId || null,
    },
    include: {
      createdBy: { select: { id: true, name: true } },
      contact: { select: { id: true, name: true, designation: true } },
      pitch: { select: { id: true, title: true, pitchType: true } },
      competition: { select: { id: true, name: true } },
      attachmentFile: {
        select: { id: true, originalName: true, mimeType: true, sizeBytes: true },
      },
    },
  });

  const targetStatus =
    data.newStatus ||
    (!OUTREACH_ACTION_STATUSES.includes(
      school.status as (typeof OUTREACH_ACTION_STATUSES)[number]
    )
      ? "Contacted"
      : undefined);

  if (targetStatus && targetStatus !== school.status) {
    await prisma.school.update({
      where: { id },
      data: { status: targetStatus },
    });
    await prisma.schoolStatusHistory.create({
      data: {
        schoolId: id,
        fromStatus: school.status,
        toStatus: targetStatus,
        reason: `Outreach via ${data.channel} with ${data.contactName}`,
        changedById: auth.user.id,
      },
    });
  }

  await logActivity({
    userId: auth.user.id,
    schoolId: id,
    action: "LOG_OUTREACH",
    entityType: "OUTREACH_LOG",
    entityId: log.id,
    details: { channel: data.channel, contactName: data.contactName },
  });

  return NextResponse.json({ log }, { status: 201 });
}
