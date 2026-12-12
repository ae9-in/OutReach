import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const school = await prisma.school.update({
    where: { id },
    data: { deletedAt: null, deletedById: null },
  });

  await logActivity({
    userId: auth.user.id,
    schoolId: id,
    action: "RESTORE_SCHOOL",
    entityType: "SCHOOL",
    entityId: id,
  });

  return NextResponse.json({ school });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  await prisma.school.delete({ where: { id } });

  await logActivity({
    userId: auth.user.id,
    action: "PERMANENT_DELETE_SCHOOL",
    entityType: "SCHOOL",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
