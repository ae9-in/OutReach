import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";

const patchSchema = z.object({
  prompt: z.string().min(5).max(500).optional(),
  helpText: z.string().max(500).nullable().optional(),
  category: z.string().min(2).max(80).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isRequired: z.boolean().optional(),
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
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const question = await prisma.researchQuestion.update({
    where: { id },
    data: parsed.data,
  });

  await logActivity({
    userId: auth.user.id,
    action: "UPDATE_RESEARCH_QUESTION",
    entityType: "RESEARCH_QUESTION",
    entityId: id,
  });

  return NextResponse.json({ question });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  await prisma.researchQuestion.delete({ where: { id } });

  await logActivity({
    userId: auth.user.id,
    action: "DELETE_RESEARCH_QUESTION",
    entityType: "RESEARCH_QUESTION",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
