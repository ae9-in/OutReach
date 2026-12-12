import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNotification, logActivity } from "@/lib/audit";

const schema = z.object({
  schoolIds: z.array(z.string()).min(1),
  assignedToId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid assignment payload." }, { status: 400 });
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: parsed.data.assignedToId },
  });
  if (!targetUser || targetUser.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Target user not found or suspended." },
      { status: 404 }
    );
  }

  const result = await prisma.school.updateMany({
    where: { id: { in: parsed.data.schoolIds }, deletedAt: null },
    data: { assignedToId: targetUser.id },
  });

  await createNotification({
    userId: targetUser.id,
    title: "Schools Assigned",
    message: `${result.count} school record(s) have been assigned to you by ${auth.user.name}.`,
    type: "ASSIGNMENT",
    linkUrl: "/schools",
  });

  await logActivity({
    userId: auth.user.id,
    action: "BULK_ASSIGN_SCHOOLS",
    entityType: "SCHOOL",
    entityId: parsed.data.schoolIds.join(","),
    details: { assignedToId: targetUser.id, count: result.count },
  });

  return NextResponse.json({ updatedCount: result.count });
}
