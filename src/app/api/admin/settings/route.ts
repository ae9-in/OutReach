import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DEFAULT_SCORING_WEIGHTS } from "@/lib/constants";
import { logActivity } from "@/lib/audit";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  let settings = await prisma.appSettings.findUnique({
    where: { id: "default" },
  });

  if (!settings) {
    settings = await prisma.appSettings.create({
      data: {
        id: "default",
        scoringWeightsJson: JSON.stringify(DEFAULT_SCORING_WEIGHTS),
      },
    });
  }

  let scoringWeights = DEFAULT_SCORING_WEIGHTS;
  try {
    scoringWeights = {
      ...DEFAULT_SCORING_WEIGHTS,
      ...JSON.parse(settings.scoringWeightsJson),
    };
  } catch {
    scoringWeights = DEFAULT_SCORING_WEIGHTS;
  }

  return NextResponse.json({
    settings: {
      ...settings,
      scoringWeights,
    },
  });
}

const settingsSchema = z.object({
  organisationName: z.string().min(2).max(150).optional(),
  organisationDescription: z.string().min(5).max(2000).optional(),
  requireAdminApprovalForOutreach: z.boolean().optional(),
  scoringWeights: z
    .object({
      general: z.number().min(0).max(100),
      management: z.number().min(0).max(100),
      institutional: z.number().min(0).max(100),
      competition: z.number().min(0).max(100),
      evidence: z.number().min(0).max(100),
      aiAnalysis: z.number().min(0).max(100),
      competitionRelevance: z.number().min(0).max(100),
      pitch: z.number().min(0).max(100),
    })
    .optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid settings data." },
      { status: 400 }
    );
  }

  if (parsed.data.scoringWeights) {
    const sum = Object.values(parsed.data.scoringWeights).reduce(
      (a, b) => a + b,
      0
    );
    if (Math.round(sum) !== 100) {
      return NextResponse.json(
        { error: `Scoring weights must total 100% (currently ${sum}%).` },
        { status: 400 }
      );
    }
  }

  const existing = await prisma.appSettings.findUnique({
    where: { id: "default" },
  });

  const updated = await prisma.appSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      organisationName:
        parsed.data.organisationName ??
        "National Student Olympiad Foundation",
      organisationDescription:
        parsed.data.organisationDescription ??
        "We organise academic, STEM, innovation, debate, and creative competitions for school students.",
      requireAdminApprovalForOutreach:
        parsed.data.requireAdminApprovalForOutreach ?? false,
      scoringWeightsJson: JSON.stringify(
        parsed.data.scoringWeights ?? DEFAULT_SCORING_WEIGHTS
      ),
    },
    update: {
      ...(parsed.data.organisationName !== undefined
        ? { organisationName: parsed.data.organisationName }
        : {}),
      ...(parsed.data.organisationDescription !== undefined
        ? { organisationDescription: parsed.data.organisationDescription }
        : {}),
      ...(parsed.data.requireAdminApprovalForOutreach !== undefined
        ? {
            requireAdminApprovalForOutreach:
              parsed.data.requireAdminApprovalForOutreach,
          }
        : {}),
      ...(parsed.data.scoringWeights
        ? { scoringWeightsJson: JSON.stringify(parsed.data.scoringWeights) }
        : {}),
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "UPDATE_SETTINGS",
    entityType: "SETTINGS",
    entityId: "default",
    details: { hadPrevious: Boolean(existing) },
  });

  return NextResponse.json({
    settings: {
      ...updated,
      scoringWeights: JSON.parse(updated.scoringWeightsJson),
    },
  });
}
