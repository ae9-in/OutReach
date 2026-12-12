import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore, stripHtmlText } from "@/lib/scoring";
import { logActivity } from "@/lib/audit";

const researchSchema = z.object({
  history: z.string().nullable().optional(),
  vision: z.string().nullable().optional(),
  mission: z.string().nullable().optional(),
  coreValues: z.string().nullable().optional(),
  educationalPhilosophy: z.string().nullable().optional(),
  uniqueCharacteristics: z.string().nullable().optional(),
  academicAchievements: z.string().nullable().optional(),
  studentDevelopment: z.string().nullable().optional(),
  extracurricularActivities: z.string().nullable().optional(),
  infrastructureFacilities: z.string().nullable().optional(),
  existingCollaborations: z.string().nullable().optional(),
  recentEvents: z.string().nullable().optional(),
  previousCompetitions: z.string().nullable().optional(),
  interIntraCompetitions: z.string().nullable().optional(),
  externalCompetitions: z.string().nullable().optional(),
  studentAwards: z.string().nullable().optional(),
  existingCompetitionPartners: z.string().nullable().optional(),
  relevantCategories: z.string().nullable().optional(),
  eligibleGrades: z.string().nullable().optional(),
  collaborationOpportunities: z.string().nullable().optional(),
  richTextHtml: z.string().nullable().optional(),
  keyFindings: z.string().nullable().optional(),
  checklistJson: z.string().optional(),
  customFieldsJson: z.string().optional(),
  saveVersionSnapshot: z.boolean().optional(),
  versionLabel: z.string().optional(),
  autoAdvanceStatus: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = researchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid research payload." }, { status: 400 });
  }

  const { saveVersionSnapshot, versionLabel, autoAdvanceStatus, ...fields } =
    parsed.data;

  const plainTextSummary =
    fields.richTextHtml !== undefined
      ? stripHtmlText(fields.richTextHtml).slice(0, 500)
      : undefined;

  const research = await prisma.schoolResearch.upsert({
    where: { schoolId: id },
    create: {
      schoolId: id,
      ...fields,
      ...(plainTextSummary !== undefined ? { plainTextSummary } : {}),
      lastAutosavedAt: new Date(),
    },
    update: {
      ...fields,
      ...(plainTextSummary !== undefined ? { plainTextSummary } : {}),
      lastAutosavedAt: new Date(),
    },
  });

  if (saveVersionSnapshot) {
    await prisma.researchVersion.create({
      data: {
        schoolId: id,
        versionLabel:
          versionLabel?.trim() ||
          `Snapshot ${new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          })}`,
        richTextHtml: research.richTextHtml,
        summaryNote: research.keyFindings,
        createdById: auth.user.id,
      },
    });
  }

  // Auto-advance from "School Added" to "Research in Progress" when research starts
  if (autoAdvanceStatus !== false && school.status === "School Added") {
    await prisma.school.update({
      where: { id },
      data: { status: "Research in Progress" },
    });
    await prisma.schoolStatusHistory.create({
      data: {
        schoolId: id,
        fromStatus: "School Added",
        toStatus: "Research in Progress",
        reason: "Research documentation started",
        changedById: auth.user.id,
      },
    });
  }

  const scoreBreakdown = await calculateAndSaveSchoolScore(id);

  if (saveVersionSnapshot) {
    await logActivity({
      userId: auth.user.id,
      schoolId: id,
      action: "SAVE_RESEARCH_SNAPSHOT",
      entityType: "SCHOOL_RESEARCH",
      entityId: research.id,
    });
  }

  return NextResponse.json({
    research,
    researchScore: scoreBreakdown?.total ?? school.researchScore,
    scoreBreakdown,
  });
}
