import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const userId = req.nextUrl.searchParams.get("userId");
  const schoolId = req.nextUrl.searchParams.get("schoolId");
  const limit = Math.min(
    100,
    Number(req.nextUrl.searchParams.get("limit")) || 50
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};
  if (auth.user.role !== "ADMIN") {
    where.userId = auth.user.id;
  } else if (userId) {
    where.userId = userId;
  }
  if (schoolId) {
    where.schoolId = schoolId;
  }

  const logs = await prisma.activityLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      user: { select: { id: true, name: true, email: true, role: true } },
      school: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ logs });
}
