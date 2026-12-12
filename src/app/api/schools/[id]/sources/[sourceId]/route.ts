import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore } from "@/lib/scoring";

const patchSchema = z.object({
  title: z.string().min(2).max(200).optional(),
  sourceType: z.string().max(80).optional(),
  url: z.string().max(500).nullable().optional(),
  verificationStatus: z
    .enum(["VERIFIED", "PARTIALLY_VERIFIED", "UNVERIFIED", "UNKNOWN"])
    .optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; sourceId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id, sourceId } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid source update." }, { status: 400 });
  }

  const existing = await prisma.researchSource.findFirst({
    where: { id: sourceId, schoolId: id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Source not found." }, { status: 404 });
  }

  const source = await prisma.researchSource.update({
    where: { id: sourceId },
    data: parsed.data,
  });

  await calculateAndSaveSchoolScore(id);
  return NextResponse.json({ source });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; sourceId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id, sourceId } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  await prisma.researchSource.deleteMany({
    where: { id: sourceId, schoolId: id },
  });

  await calculateAndSaveSchoolScore(id);
  return NextResponse.json({ ok: true });
}
