import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";
import { logActivity } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const includeInactive =
    auth.user.role === "ADMIN" &&
    req.nextUrl.searchParams.get("all") === "true";

  const competitions = await prisma.competition.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: { name: "asc" },
    include: {
      _count: { select: { schoolLinks: true } },
    },
  });

  return NextResponse.json({ competitions });
}

const compSchema = z.object({
  name: z.string().min(3).max(160),
  shortSummary: z.string().min(5).max(300),
  description: z.string().min(10),
  objectives: z.string().min(5),
  categories: z.string().min(2),
  format: z.enum(["ONLINE", "OFFLINE", "HYBRID"]).default("HYBRID"),
  eligibleGrades: z.string().min(1),
  ageGroups: z.string().optional().nullable(),
  participationProcess: z.string().min(5),
  roundsAndEvaluation: z.string().min(5),
  fees: z.string().optional().nullable(),
  prizes: z.string().optional().nullable(),
  certificates: z.string().optional().nullable(),
  studentBenefits: z.string().min(5),
  schoolBenefits: z.string().min(5),
  schoolResponsibilities: z.string().min(5),
  brochureUrl: z.string().optional().nullable(),
  presentationUrl: z.string().optional().nullable(),
  registrationUrl: z.string().optional().nullable(),
  faqsJson: z.string().default("[]"),
  objectionHandlingJson: z.string().default("[]"),
  isActive: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = compSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid competition data.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const baseSlug = slugify(parsed.data.name);
  let slug = baseSlug || `competition-${Date.now()}`;
  const existing = await prisma.competition.findUnique({ where: { slug } });
  if (existing) {
    slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
  }

  const competition = await prisma.competition.create({
    data: {
      ...parsed.data,
      slug,
      createdById: auth.user.id,
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "CREATE_COMPETITION",
    entityType: "COMPETITION",
    entityId: competition.id,
    details: { name: competition.name },
  });

  return NextResponse.json({ competition }, { status: 201 });
}
