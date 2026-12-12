import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore } from "@/lib/scoring";

const patchSchema = z.object({
  title: z.string().min(2).max(150).optional(),
  externalTool: z.string().max(60).optional(),
  rawResponse: z.string().nullable().optional(),
  recommendationsJson: z.string().optional(),
  personalObservations: z.string().nullable().optional(),
  finalConclusions: z.string().nullable().optional(),
  missingInfoIdentified: z.string().nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; sessionId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id, sessionId } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const existing = await prisma.aISession.findFirst({
    where: { id: sessionId, schoolId: id },
  });
  if (!existing) {
    return NextResponse.json({ error: "AI session not found." }, { status: 404 });
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid AI session payload." }, { status: 400 });
  }

  const session = await prisma.aISession.update({
    where: { id: sessionId },
    data: parsed.data,
    include: {
      createdBy: { select: { id: true, name: true } },
    },
  });

  if (
    parsed.data.rawResponse &&
    (school.status === "School Added" ||
      school.status === "Research in Progress" ||
      school.status === "Research Completed")
  ) {
    await prisma.school.update({
      where: { id },
      data: { status: "AI Analysis Completed" },
    });
    await prisma.schoolStatusHistory.create({
      data: {
        schoolId: id,
        fromStatus: school.status,
        toStatus: "AI Analysis Completed",
        reason: "External AI analysis response saved",
        changedById: auth.user.id,
      },
    });
  }

  await calculateAndSaveSchoolScore(id);
  return NextResponse.json({ session });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; sessionId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id, sessionId } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  await prisma.aISession.deleteMany({
    where: { id: sessionId, schoolId: id },
  });

  await calculateAndSaveSchoolScore(id);
  return NextResponse.json({ ok: true });
}
