import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore } from "@/lib/scoring";

const patchSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  designation: z.string().min(2).max(120).optional(),
  roleCategory: z.string().max(80).optional(),
  phone: z.string().max(50).nullable().optional(),
  email: z.string().max(150).nullable().optional(),
  authorityLevel: z.string().max(80).optional(),
  infoSource: z.string().max(250).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  isPrimary: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; contactId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id, contactId } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const existing = await prisma.schoolContact.findFirst({
    where: { id: contactId, schoolId: id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Contact not found." }, { status: 404 });
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid contact payload." }, { status: 400 });
  }

  if (parsed.data.isPrimary) {
    await prisma.schoolContact.updateMany({
      where: { schoolId: id },
      data: { isPrimary: false },
    });
  }

  const contact = await prisma.schoolContact.update({
    where: { id: contactId },
    data: parsed.data,
  });

  await calculateAndSaveSchoolScore(id);
  return NextResponse.json({ contact });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; contactId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id, contactId } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  await prisma.schoolContact.deleteMany({
    where: { id: contactId, schoolId: id },
  });

  await calculateAndSaveSchoolScore(id);
  return NextResponse.json({ ok: true });
}
