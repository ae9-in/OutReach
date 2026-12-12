import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  followUpCompleted: z.boolean().optional(),
  nextAction: z.string().max(500).nullable().optional(),
  followUpDate: z.string().nullable().optional(),
  schoolResponse: z.string().max(2000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; logId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id, logId } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  const existing = await prisma.outreachLog.findFirst({
    where: { id: logId, schoolId: id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Outreach log not found." }, { status: 404 });
  }

  const log = await prisma.outreachLog.update({
    where: { id: logId },
    data: {
      ...(parsed.data.followUpCompleted !== undefined
        ? { followUpCompleted: parsed.data.followUpCompleted }
        : {}),
      ...(parsed.data.nextAction !== undefined
        ? { nextAction: parsed.data.nextAction }
        : {}),
      ...(parsed.data.followUpDate !== undefined
        ? {
            followUpDate: parsed.data.followUpDate
              ? new Date(parsed.data.followUpDate)
              : null,
          }
        : {}),
      ...(parsed.data.schoolResponse !== undefined
        ? { schoolResponse: parsed.data.schoolResponse }
        : {}),
    },
  });

  return NextResponse.json({ log });
}
