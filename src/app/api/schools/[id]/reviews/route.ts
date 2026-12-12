import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, requireAdmin, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNotification, logActivity } from "@/lib/audit";

const submitSchema = z.object({
  pitchId: z.string().optional().nullable(),
  comments: z.string().max(1000).optional(),
});

// User submits school research & pitch for Admin review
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

  const body = await req.json().catch(() => ({}));
  const parsed = submitSchema.safeParse(body);

  const review = await prisma.reviewSubmission.create({
    data: {
      schoolId: id,
      submittedById: auth.user.id,
      pitchId: parsed.success ? parsed.data.pitchId || null : null,
      decision: "PENDING",
      comments: parsed.success ? parsed.data.comments || null : null,
    },
    include: {
      submittedBy: { select: { id: true, name: true } },
    },
  });

  if (school.status !== "Pending Review") {
    await prisma.school.update({
      where: { id },
      data: { status: "Pending Review" },
    });
    await prisma.schoolStatusHistory.create({
      data: {
        schoolId: id,
        fromStatus: school.status,
        toStatus: "Pending Review",
        reason: "Submitted for Administrator quality & pitch review",
        changedById: auth.user.id,
      },
    });
  }

  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", status: "ACTIVE" },
    select: { id: true },
  });
  for (const admin of admins) {
    if (admin.id !== auth.user.id) {
      await createNotification({
        userId: admin.id,
        title: "Review Requested",
        message: `${auth.user.name} submitted ${school.name} for research & pitch review.`,
        type: "REVIEW",
        linkUrl: `/schools/${id}`,
      });
    }
  }

  await logActivity({
    userId: auth.user.id,
    schoolId: id,
    action: "SUBMIT_FOR_REVIEW",
    entityType: "REVIEW_SUBMISSION",
    entityId: review.id,
  });

  return NextResponse.json({ review }, { status: 201 });
}

const adminReviewSchema = z.object({
  reviewId: z.string().optional(),
  pitchId: z.string().optional().nullable(),
  decision: z.enum(["APPROVED", "REVISION_REQUIRED"]),
  qualityScore: z.number().int().min(1).max(5),
  accuracyScore: z.number().int().min(1).max(5),
  depthScore: z.number().int().min(1).max(5),
  originalityScore: z.number().int().min(1).max(5),
  personalisationScore: z.number().int().min(1).max(5),
  genericPitchFlag: z.boolean().default(false),
  comments: z.string().min(2).max(2000),
});

// Admin evaluates research quality, accuracy, depth, originality, personalisation
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });

  const body = await req.json();
  const parsed = adminReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide all 5 quality scores (1-5) and review comments." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const overallRating =
    Math.round(
      ((d.qualityScore +
        d.accuracyScore +
        d.depthScore +
        d.originalityScore +
        d.personalisationScore) /
        5) *
        10
    ) / 10;

  let review;
  if (d.reviewId) {
    review = await prisma.reviewSubmission.update({
      where: { id: d.reviewId },
      data: {
        reviewerId: auth.user.id,
        decision: d.decision,
        qualityScore: d.qualityScore,
        accuracyScore: d.accuracyScore,
        depthScore: d.depthScore,
        originalityScore: d.originalityScore,
        personalisationScore: d.personalisationScore,
        overallRating,
        genericPitchFlag: d.genericPitchFlag,
        comments: d.comments.trim(),
        reviewedAt: new Date(),
      },
      include: {
        submittedBy: { select: { id: true, name: true } },
        reviewer: { select: { id: true, name: true } },
      },
    });
  } else {
    review = await prisma.reviewSubmission.create({
      data: {
        schoolId: id,
        submittedById: school.assignedToId,
        reviewerId: auth.user.id,
        pitchId: d.pitchId || null,
        decision: d.decision,
        qualityScore: d.qualityScore,
        accuracyScore: d.accuracyScore,
        depthScore: d.depthScore,
        originalityScore: d.originalityScore,
        personalisationScore: d.personalisationScore,
        overallRating,
        genericPitchFlag: d.genericPitchFlag,
        comments: d.comments.trim(),
        reviewedAt: new Date(),
      },
      include: {
        submittedBy: { select: { id: true, name: true } },
        reviewer: { select: { id: true, name: true } },
      },
    });
  }

  // Flag pitch if genericPitchFlag is true
  if (d.pitchId) {
    await prisma.pitch.update({
      where: { id: d.pitchId },
      data: {
        status: d.decision === "APPROVED" ? "APPROVED" : "REVISION_REQUIRED",
        isGenericFlagged: d.genericPitchFlag,
        ...(d.genericPitchFlag
          ? {
              genericFlagReason:
                "Flagged as generic by reviewer: " + d.comments.slice(0, 180),
            }
          : {}),
      },
    });
  }

  const nextStatus =
    d.decision === "APPROVED" ? "Ready for Outreach" : "Revision Required";

  await prisma.school.update({
    where: { id },
    data: { status: nextStatus },
  });
  await prisma.schoolStatusHistory.create({
    data: {
      schoolId: id,
      fromStatus: school.status,
      toStatus: nextStatus,
      reason: `Admin Review (${overallRating}/5): ${d.comments.slice(0, 140)}`,
      changedById: auth.user.id,
    },
  });

  await createNotification({
    userId: school.assignedToId,
    title:
      d.decision === "APPROVED"
        ? "Research & Pitch Approved"
        : "Revision Requested",
    message: `${school.name} was reviewed (${overallRating}/5) by ${auth.user.name}: ${d.comments.slice(0, 100)}`,
    type: "REVIEW",
    linkUrl: `/schools/${id}`,
  });

  await logActivity({
    userId: auth.user.id,
    schoolId: id,
    action: `REVIEW_${d.decision}`,
    entityType: "REVIEW_SUBMISSION",
    entityId: review.id,
    details: { overallRating, genericPitchFlag: d.genericPitchFlag },
  });

  return NextResponse.json({ review, nextStatus });
}
