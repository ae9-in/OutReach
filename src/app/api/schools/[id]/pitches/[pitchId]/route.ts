import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore, detectGenericPitch } from "@/lib/scoring";

const patchSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  pitchType: z
    .enum([
      "CALLING",
      "IN_PERSON_VISIT",
      "PRINCIPAL_MEETING",
      "EMAIL",
      "WHATSAPP",
      "FOLLOW_UP",
    ])
    .optional(),
  personalisedOpening: z.string().nullable().optional(),
  organisationIntro: z.string().nullable().optional(),
  whyThisSchool: z.string().nullable().optional(),
  philosophyAlignment: z.string().nullable().optional(),
  studentAndSchoolBenefits: z.string().nullable().optional(),
  proposedCollaboration: z.string().nullable().optional(),
  objectionsAndResponses: z.string().nullable().optional(),
  callToAction: z.string().nullable().optional(),
  fullContentHtml: z.string().nullable().optional(),
  status: z.enum(["DRAFT", "SUBMITTED", "APPROVED", "REVISION_REQUIRED"]).optional(),
  saveSnapshot: z.boolean().optional(),
  isGenericFlagged: z.boolean().optional(),
  genericFlagReason: z.string().nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; pitchId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id, pitchId } = await context.params;
  const school = await prisma.school.findUnique({
    where: { id },
    include: { research: true },
  });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const existing = await prisma.pitch.findFirst({
    where: { id: pitchId, schoolId: id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Pitch not found." }, { status: 404 });
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid pitch update." }, { status: 400 });
  }

  const { saveSnapshot, ...fields } = parsed.data;
  const merged = {
    personalisedOpening:
      fields.personalisedOpening !== undefined
        ? fields.personalisedOpening
        : existing.personalisedOpening,
    whyThisSchool:
      fields.whyThisSchool !== undefined
        ? fields.whyThisSchool
        : existing.whyThisSchool,
    philosophyAlignment:
      fields.philosophyAlignment !== undefined
        ? fields.philosophyAlignment
        : existing.philosophyAlignment,
    fullContentHtml:
      fields.fullContentHtml !== undefined
        ? fields.fullContentHtml
        : existing.fullContentHtml,
  };

  const genericCheck = detectGenericPitch(merged, school, school.research);

  // Admin can explicitly override generic flag; otherwise compute automatically
  const isGenericFlagged =
    auth.user.role === "ADMIN" && fields.isGenericFlagged !== undefined
      ? fields.isGenericFlagged
      : genericCheck.isGeneric;
  const genericFlagReason =
    auth.user.role === "ADMIN" && fields.genericFlagReason !== undefined
      ? fields.genericFlagReason
      : genericCheck.reason;

  const nextVersion = saveSnapshot
    ? existing.versionNumber + 1
    : existing.versionNumber;

  const pitch = await prisma.pitch.update({
    where: { id: pitchId },
    data: {
      ...fields,
      versionNumber: nextVersion,
      isGenericFlagged,
      genericFlagReason,
      lastAutosavedAt: new Date(),
    },
    include: {
      createdBy: { select: { id: true, name: true } },
      versions: { orderBy: { versionNumber: "desc" }, take: 10 },
    },
  });

  if (saveSnapshot) {
    await prisma.pitchVersion.create({
      data: {
        pitchId: pitch.id,
        versionNumber: nextVersion,
        snapshotJson: JSON.stringify(pitch),
        createdById: auth.user.id,
      },
    });
  }

  await calculateAndSaveSchoolScore(id);
  return NextResponse.json({ pitch });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; pitchId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id, pitchId } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  await prisma.pitch.deleteMany({
    where: { id: pitchId, schoolId: id },
  });

  await calculateAndSaveSchoolScore(id);
  return NextResponse.json({ ok: true });
}
