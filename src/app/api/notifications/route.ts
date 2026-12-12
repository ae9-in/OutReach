import { NextRequest, NextResponse } from "next/server";
import { requireAuth, schoolScopeWhere } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [notifications, followUps] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: auth.user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.outreachLog.findMany({
      where: {
        followUpCompleted: false,
        followUpDate: { lte: nextWeek },
        school: schoolScopeWhere(auth.user, false),
      },
      orderBy: { followUpDate: "asc" },
      take: 20,
      include: {
        school: { select: { id: true, name: true, city: true } },
      },
    }),
  ]);

  return NextResponse.json({ notifications, followUps });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => ({}));
  if (body.markAllRead) {
    await prisma.notification.updateMany({
      where: { userId: auth.user.id, isRead: false },
      data: { isRead: true },
    });
  } else if (body.id) {
    await prisma.notification.updateMany({
      where: { id: body.id, userId: auth.user.id },
      data: { isRead: true },
    });
  }

  return NextResponse.json({ ok: true });
}
