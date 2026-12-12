import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore } from "@/lib/scoring";
import { logActivity } from "@/lib/audit";

const contactSchema = z.object({
  name: z.string().min(2).max(120),
  designation: z.string().min(2).max(120),
  roleCategory: z.string().max(80).default("Principal"),
  phone: z.string().max(50).optional().nullable(),
  email: z.string().max(150).optional().nullable(),
  authorityLevel: z.string().max(80).default("Decision Maker"),
  infoSource: z.string().max(250).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  isPrimary: z.boolean().default(false),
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
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid contact details." }, { status: 400 });
  }

  if (parsed.data.isPrimary) {
    await prisma.schoolContact.updateMany({
      where: { schoolId: id },
      data: { isPrimary: false },
    });
  }

  const contact = await prisma.schoolContact.create({
    data: {
      schoolId: id,
      name: parsed.data.name.trim(),
      designation: parsed.data.designation.trim(),
      roleCategory: parsed.data.roleCategory,
      phone: parsed.data.phone?.trim() || null,
      email: parsed.data.email?.trim() || null,
      authorityLevel: parsed.data.authorityLevel,
      infoSource: parsed.data.infoSource?.trim() || null,
      notes: parsed.data.notes?.trim() || null,
      isPrimary: parsed.data.isPrimary,
      createdById: auth.user.id,
    },
  });

  await calculateAndSaveSchoolScore(id);
  await logActivity({
    userId: auth.user.id,
    schoolId: id,
    action: "ADD_CONTACT",
    entityType: "SCHOOL_CONTACT",
    entityId: contact.id,
    details: { name: contact.name, designation: contact.designation },
  });

  return NextResponse.json({ contact }, { status: 201 });
}
