import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore, detectGenericPitch } from "@/lib/scoring";
import { logActivity } from "@/lib/audit";

const pitchSchema = z.object({
  title: z.string().min(2).max(160),
  pitchType: z
    .enum([
      "CALLING",
      "IN_PERSON_VISIT",
      "PRINCIPAL_MEETING",
      "EMAIL",
      "WHATSAPP",
      "FOLLOW_UP",
    ])
    .default("EMAIL"),
  personalisedOpening: z.string().optional().nullable(),
  organisationIntro: z.string().optional().nullable(),
  whyThisSchool: z.string().optional().nullable(),
  philosophyAlignment: z.string().optional().nullable(),
  studentAndSchoolBenefits: z.string().optional().nullable(),
  proposedCollaboration: z.string().optional().nullable(),
  objectionsAndResponses: z.string().optional().nullable(),
  callToAction: z.string().optional().nullable(),
  fullContentHtml: z.string().optional().nullable(),
  status: z.enum(["DRAFT", "SUBMITTED", "APPROVED", "REVISION_REQUIRED"]).default("DRAFT"),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const school = await prisma.school.findUnique({
    where: { id },
    include: { research: true },
  });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = pitchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid pitch payload." }, { status: 400 });
  }

  const existingVersions = await prisma.pitch.count({
    where: { schoolId: id, pitchType: parsed.data.pitchType },
  });

  if (existingVersions > 0) {
    await prisma.pitch.updateMany({
      where: { schoolId: id, pitchType: parsed.data.pitchType },
      data: { isCurrent: false },
    });
  }

  const genericCheck = detectGenericPitch(
    parsed.data,
    school,
    school.research
  );

  const pitch = await prisma.pitch.create({
    data: {
      schoolId: id,
      createdById: auth.user.id,
      title: parsed.data.title.trim(),
      pitchType: parsed.data.pitchType,
      versionNumber: existingVersions + 1,
      isCurrent: true,
      status: parsed.data.status,
      personalisedOpening: parsed.data.personalisedOpening || null,
      organisationIntro: parsed.data.organisationIntro || null,
      whyThisSchool: parsed.data.whyThisSchool || null,
      philosophyAlignment: parsed.data.philosophyAlignment || null,
      studentAndSchoolBenefits: parsed.data.studentAndSchoolBenefits || null,
      proposedCollaboration: parsed.data.proposedCollaboration || null,
      objectionsAndResponses: parsed.data.objectionsAndResponses || null,
      callToAction: parsed.data.callToAction || null,
      fullContentHtml: parsed.data.fullContentHtml || null,
      isGenericFlagged: genericCheck.isGeneric,
      genericFlagReason: genericCheck.reason,
      lastAutosavedAt: new Date(),
    },
    include: {
      createdBy: { select: { id: true, name: true } },
      versions: true,
    },
  });

  await prisma.pitchVersion.create({
    data: {
      pitchId: pitch.id,
      versionNumber: 1,
      snapshotJson: JSON.stringify(parsed.data),
      createdById: auth.user.id,
    },
  });

  if (
    ["School Added", "Research in Progress", "Research Completed", "AI Analysis Completed"].includes(
      school.status
    )
  ) {
    await prisma.school.update({
      where: { id },
      data: { status: "Pitch Prepared" },
    });
    await prisma.schoolStatusHistory.create({
      data: {
        schoolId: id,
        fromStatus: school.status,
        toStatus: "Pitch Prepared",
        reason: `Personalised ${parsed.data.pitchType} pitch created`,
        changedById: auth.user.id,
      },
    });
  }

  await calculateAndSaveSchoolScore(id);
  await logActivity({
    userId: auth.user.id,
    schoolId: id,
    action: "CREATE_PITCH",
    entityType: "PITCH",
    entityId: pitch.id,
    details: { pitchType: pitch.pitchType, isGenericFlagged: pitch.isGenericFlagged },
  });

  return NextResponse.json({ pitch }, { status: 201 });
}
