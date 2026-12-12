import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  hashPassword,
  signSessionToken,
  setSessionCookie,
} from "@/lib/auth";
import { logActivity } from "@/lib/audit";

const signupSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  designation: z.string().max(80).optional(),
});

const AVATAR_COLORS = [
  "#4F46E5",
  "#0284C7",
  "#059669",
  "#D97706",
  "#7C3AED",
  "#DB2777",
];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            "Please provide a valid name (2+ chars), email, and password (6+ chars).",
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const avatarColor =
      AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    // Enforce default USER role on all self-registrations regardless of client payload
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name.trim(),
        email,
        passwordHash,
        role: "USER",
        status: "ACTIVE",
        designation: parsed.data.designation?.trim() || "Outreach Researcher",
        avatarColor,
        lastLoginAt: new Date(),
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

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    await logActivity({
      userId: user.id,
      action: "SIGNUP",
      entityType: "USER",
      entityId: user.id,
    });

    const res = NextResponse.json({ user }, { status: 201 });
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("Signup error:", err);
    return NextResponse.json(
      { error: "Registration failed." },
      { status: 500 }
    );
  }
}
