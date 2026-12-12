import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const [unreadNotifications, settings] = await Promise.all([
    prisma.notification.count({
      where: { userId: auth.user.id, isRead: false },
    }),
    prisma.appSettings.findUnique({ where: { id: "default" } }),
  ]);

  return NextResponse.json({
    user: auth.user,
    unreadNotifications,
    settings: settings
      ? {
          organisationName: settings.organisationName,
          organisationDescription: settings.organisationDescription,
          requireAdminApprovalForOutreach:
            settings.requireAdminApprovalForOutreach,
        }
      : null,
  });
}

const profileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  designation: z.string().max(80).optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile data." }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: auth.user.id },
    data: {
      ...(parsed.data.name ? { name: parsed.data.name.trim() } : {}),
      ...(parsed.data.designation !== undefined
        ? { designation: parsed.data.designation.trim() }
        : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      designation: true,
      avatarColor: true,
    },
  });

  return NextResponse.json({ user: updated });
}
