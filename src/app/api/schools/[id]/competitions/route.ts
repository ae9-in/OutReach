import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore } from "@/lib/scoring";
import { logActivity } from "@/lib/audit";

const linkSchema = z.object({
  competitionId: z.string().min(1),
  relevanceReason: z.string().min(10, "Explain relevance backed by school research."),
  targetGrades: z.string().max(100).optional().nullable(),
  estimatedParticipants: z.number().int().min(1).max(20000).optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("HIGH"),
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

  const body = await req.json();
  const parsed = linkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please select a competition and explain its research-backed relevance (10+ chars)." },
      { status: 400 }
    );
  }

  const link = await prisma.schoolCompetition.upsert({
    where: {
      schoolId_competitionId: {
        schoolId: id,
        competitionId: parsed.data.competitionId,
      },
    },
    create: {
      schoolId: id,
      competitionId: parsed.data.competitionId,
      relevanceReason: parsed.data.relevanceReason.trim(),
      targetGrades: parsed.data.targetGrades?.trim() || null,
      estimatedParticipants: parsed.data.estimatedParticipants ?? null,
      priority: parsed.data.priority,
      createdById: auth.user.id,
    },
    update: {
      relevanceReason: parsed.data.relevanceReason.trim(),
      targetGrades: parsed.data.targetGrades?.trim() || null,
      estimatedParticipants: parsed.data.estimatedParticipants ?? null,
      priority: parsed.data.priority,
    },
    include: { competition: true },
  });

  await calculateAndSaveSchoolScore(id);
  await logActivity({
    userId: auth.user.id,
    schoolId: id,
    action: "LINK_COMPETITION",
    entityType: "SCHOOL_COMPETITION",
    entityId: link.id,
    details: { competition: link.competition.name },
  });

  return NextResponse.json({ link }, { status: 201 });
}

export async function DELETE(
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

  const competitionId = req.nextUrl.searchParams.get("competitionId");
  if (!competitionId) {
    return NextResponse.json({ error: "competitionId required." }, { status: 400 });
  }

  await prisma.schoolCompetition.deleteMany({
    where: { schoolId: id, competitionId },
  });

  await calculateAndSaveSchoolScore(id);
  return NextResponse.json({ ok: true });
}
