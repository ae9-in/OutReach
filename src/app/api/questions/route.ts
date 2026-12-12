import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const includeInactive =
    auth.user.role === "ADMIN" &&
    req.nextUrl.searchParams.get("all") === "true";

  const questions = await prisma.researchQuestion.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({ questions });
}

const questionSchema = z.object({
  prompt: z.string().min(5).max(500),
  helpText: z.string().max(500).optional(),
  category: z.string().min(2).max(80).default("Institutional"),
  sortOrder: z.number().int().min(0).default(99),
  isRequired: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = questionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid question payload." },
      { status: 400 }
    );
  }

  const question = await prisma.researchQuestion.create({
    data: {
      prompt: parsed.data.prompt.trim(),
      helpText: parsed.data.helpText?.trim() || null,
      category: parsed.data.category.trim(),
      sortOrder: parsed.data.sortOrder,
      isRequired: parsed.data.isRequired,
      isActive: parsed.data.isActive,
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "CREATE_RESEARCH_QUESTION",
    entityType: "RESEARCH_QUESTION",
    entityId: question.id,
  });

  return NextResponse.json({ question }, { status: 201 });
}
