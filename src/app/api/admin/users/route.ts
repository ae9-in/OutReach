import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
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
      _count: {
        select: {
          assignedSchools: { where: { deletedAt: null } },
          aiSessions: true,
          pitches: true,
          outreachLogs: true,
        },
      },
    },
  });

  return NextResponse.json({ users });
}

const createUserSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.enum(["ADMIN", "USER"]).default("USER"),
  designation: z.string().max(80).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid user input.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return NextResponse.json(
      { error: "Email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await prisma.user.create({
    data: {
      name: parsed.data.name.trim(),
      email,
      passwordHash,
      role: parsed.data.role,
      status: "ACTIVE",
      designation: parsed.data.designation?.trim() || "Team Member",
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      designation: true,
      avatarColor: true,
      createdAt: true,
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "CREATE_USER",
    entityType: "USER",
    entityId: user.id,
    details: { email: user.email, role: user.role },
  });

  return NextResponse.json({ user }, { status: 201 });
}
