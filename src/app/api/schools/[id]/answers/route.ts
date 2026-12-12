import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore } from "@/lib/scoring";

const answersSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string(),
      answer: z.string(),
      confidenceStatus: z
        .enum(["VERIFIED_FACT", "USER_ASSUMPTION", "AI_SUGGESTION", "UNKNOWN"])
        .default("VERIFIED_FACT"),
    })
  ),
});

export async function PUT(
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

  const body = await req.json();
  const parsed = answersSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid answers payload." }, { status: 400 });
  }

  for (const item of parsed.data.answers) {
    await prisma.researchAnswer.upsert({
      where: {
        schoolId_questionId: {
          schoolId: id,
          questionId: item.questionId,
        },
      },
      create: {
        schoolId: id,
        questionId: item.questionId,
        answer: item.answer,
        confidenceStatus: item.confidenceStatus,
        updatedById: auth.user.id,
      },
      update: {
        answer: item.answer,
        confidenceStatus: item.confidenceStatus,
        updatedById: auth.user.id,
      },
    });
  }

  const scoreBreakdown = await calculateAndSaveSchoolScore(id);

  return NextResponse.json({ ok: true, scoreBreakdown });
}
