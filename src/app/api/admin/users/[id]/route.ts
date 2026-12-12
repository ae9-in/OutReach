import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity, createNotification } from "@/lib/audit";

const updateSchema = z.object({
  role: z.enum(["ADMIN", "USER"]).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  designation: z.string().max(80).optional(),
  name: z.string().min(2).max(80).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  if (id === auth.user.id && parsed.data.status === "SUSPENDED") {
    return NextResponse.json(
      { error: "You cannot suspend your own administrator account." },
      { status: 400 }
    );
  }
  if (id === auth.user.id && parsed.data.role === "USER") {
    return NextResponse.json(
      { error: "You cannot demote your own administrator account." },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(parsed.data.role ? { role: parsed.data.role } : {}),
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.designation !== undefined
        ? { designation: parsed.data.designation.trim() }
        : {}),
      ...(parsed.data.name ? { name: parsed.data.name.trim() } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      designation: true,
      avatarColor: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "UPDATE_USER",
    entityType: "USER",
    entityId: id,
    details: parsed.data,
  });

  if (parsed.data.status && parsed.data.status !== existing.status) {
    await createNotification({
      userId: id,
      title:
        parsed.data.status === "ACTIVE"
          ? "Account Reactivated"
          : "Account Suspended",
      message:
        parsed.data.status === "ACTIVE"
          ? "Your account has been reactivated by an administrator."
          : "Your account has been suspended by an administrator.",
      type: "SYSTEM",
    });
  }

  return NextResponse.json({ user: updated });
}
