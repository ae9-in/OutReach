import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const competition = await prisma.competition.findUnique({
    where: { id },
    include: { _count: { select: { schoolLinks: true } } },
  });

  if (!competition) {
    return NextResponse.json({ error: "Competition not found." }, { status: 404 });
  }

  return NextResponse.json({ competition });
}

const patchSchema = z.object({
  name: z.string().min(3).max(160).optional(),
  shortSummary: z.string().min(5).max(300).optional(),
  description: z.string().min(10).optional(),
  objectives: z.string().min(5).optional(),
  categories: z.string().min(2).optional(),
  format: z.enum(["ONLINE", "OFFLINE", "HYBRID"]).optional(),
  eligibleGrades: z.string().min(1).optional(),
  ageGroups: z.string().nullable().optional(),
  participationProcess: z.string().min(5).optional(),
  roundsAndEvaluation: z.string().min(5).optional(),
  fees: z.string().nullable().optional(),
  prizes: z.string().nullable().optional(),
  certificates: z.string().nullable().optional(),
  studentBenefits: z.string().min(5).optional(),
  schoolBenefits: z.string().min(5).optional(),
  schoolResponsibilities: z.string().min(5).optional(),
  brochureUrl: z.string().nullable().optional(),
  presentationUrl: z.string().nullable().optional(),
  registrationUrl: z.string().nullable().optional(),
  faqsJson: z.string().optional(),
  objectionHandlingJson: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid competition update." }, { status: 400 });
  }

  const competition = await prisma.competition.update({
    where: { id },
    data: parsed.data,
  });

  await logActivity({
    userId: auth.user.id,
    action: "UPDATE_COMPETITION",
    entityType: "COMPETITION",
    entityId: id,
  });

  return NextResponse.json({ competition });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  await prisma.competition.delete({ where: { id } });

  await logActivity({
    userId: auth.user.id,
    action: "DELETE_COMPETITION",
    entityType: "COMPETITION",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
