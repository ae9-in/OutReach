import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore, stripHtmlText } from "@/lib/scoring";
import { logActivity } from "@/lib/audit";

async function buildSchoolAIPrompt(schoolId: string) {
  const [school, competitions, settings] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      include: {
        research: true,
        contacts: true,
        sources: true,
        answers: { include: { question: true } },
      },
    }),
    prisma.competition.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.appSettings.findUnique({ where: { id: "default" } }),
  ]);

  if (!school) return null;

  const orgName =
    settings?.organisationName || "National Student Olympiad Foundation";
  const orgDesc =
    settings?.organisationDescription ||
    "We conduct national and regional academic, STEM, innovation, debate, and creative competitions for school students.";

  const r = school.research;
  const contactsText =
    school.contacts.length > 0
      ? school.contacts
          .map(
            (c) =>
              `- ${c.name} (${c.designation}, Role: ${c.roleCategory}, Authority: ${c.authorityLevel}, Source: ${c.infoSource || "Unknown"})`
          )
          .join("\n")
      : "- No verified management contacts documented yet.";

  const qaText =
    school.answers.filter((a) => a.answer.trim()).length > 0
      ? school.answers
          .filter((a) => a.answer.trim())
          .map(
            (a) =>
              `Q: ${a.question.prompt}\nA [${a.confidenceStatus}]: ${a.answer}`
          )
          .join("\n\n")
      : "No questionnaire answers recorded yet.";

  const sourcesText =
    school.sources.length > 0
      ? school.sources
          .map(
            (s) =>
              `- [${s.verificationStatus}] ${s.title} (${s.sourceType})${s.url ? ` - ${s.url}` : ""}`
          )
          .join("\n")
      : "- None attached yet.";

  const compCatalogText =
    competitions.length > 0
      ? competitions
          .map(
            (c) =>
              `### ${c.name} (${c.format}, Grades: ${c.eligibleGrades})\n` +
              `- Summary: ${c.shortSummary}\n` +
              `- Categories: ${c.categories}\n` +
              `- Student Benefits: ${c.studentBenefits}\n` +
              `- School Benefits: ${c.schoolBenefits}\n` +
              `- Fees/Prizes: ${c.fees || "Contact for details"} | ${c.prizes || "Certificates & Awards"}\n` +
              `- School Responsibilities: ${c.schoolResponsibilities}`
          )
          .join("\n\n")
      : "No competitions configured in catalogue.";

  return `You are a strategic school partnerships and educational outreach advisor for ${orgName}.
Organisation Overview: ${orgDesc}

TASK:
Perform a deep strategic analysis of the following school based ONLY on the verified research provided below, and map our competition offerings to create a highly personalised outreach strategy.
IMPORTANT: Explicitly distinguish between facts grounded in the school research below, strategic inferences/suggestions, and assumptions that still need verification. Never invent unverified school awards, names, or statistics.

==================================================
1. SCHOOL GENERAL PROFILE
==================================================
Name: ${school.name}${school.branchLabel ? ` (${school.branchLabel})` : ""}
Location: ${[school.address, school.city, school.state, school.pincode].filter(Boolean).join(", ") || "Unknown"}
Website: ${school.website || "Unknown"}
Education Board: ${school.educationBoard || "Unknown"}
Curriculum: ${school.curriculum || "Unknown"}
Grades Offered: ${school.gradesOffered || "Unknown"}
Year Established: ${school.yearEstablished || "Unknown"}
Student Strength: ${school.studentStrength || "Unknown"}
Category / Group: ${school.schoolCategory || "Unknown"} | Group: ${school.schoolGroup || "Unknown"} | Management: ${school.managementType || "Unknown"}
Academic Calendar / Suitable Periods: ${school.academicCalendar || "Unknown"} | Suitable Window: ${school.suitablePeriods || "Unknown"}

==================================================
2. MANAGEMENT & DECISION-MAKERS
==================================================
${contactsText}

==================================================
3. INSTITUTIONAL RESEARCH
==================================================
History: ${r?.history || "Unknown"}
Vision & Mission: ${r?.vision || "Unknown"} | ${r?.mission || "Unknown"}
Core Values & Philosophy: ${r?.coreValues || "Unknown"} | ${r?.educationalPhilosophy || "Unknown"}
Unique Characteristics: ${r?.uniqueCharacteristics || "Unknown"}
Academic & Institutional Achievements: ${r?.academicAchievements || "Unknown"}
Student Development Initiatives: ${r?.studentDevelopment || "Unknown"}
Extracurricular & Co-Curricular Activities: ${r?.extracurricularActivities || "Unknown"}
Infrastructure & Existing Collaborations: ${r?.infrastructureFacilities || "Unknown"} | Collaborations: ${r?.existingCollaborations || "Unknown"}
Recent Events & Accomplishments: ${r?.recentEvents || "Unknown"}
Key Findings: ${r?.keyFindings || "None noted"}
Workspace Research Notes: ${stripHtmlText(r?.richTextHtml) || "None"}

==================================================
4. COMPETITION RESEARCH
==================================================
Previously Conducted Competitions: ${r?.previousCompetitions || "Unknown"}
Inter-school & Intra-school Competitions: ${r?.interIntraCompetitions || "Unknown"}
External Competitions Participated In: ${r?.externalCompetitions || "Unknown"}
Student Awards & Achievements: ${r?.studentAwards || "Unknown"}
Existing Competition Partners: ${r?.existingCompetitionPartners || "Unknown"}
Relevant Categories & Eligible Grades: ${r?.relevantCategories || "Unknown"} | Grades: ${r?.eligibleGrades || "Unknown"}
Potential Collaboration Opportunities: ${r?.collaborationOpportunities || "Unknown"}

==================================================
5. RESEARCH QUESTIONNAIRE RESPONSES
==================================================
${qaText}

==================================================
6. RESEARCH SOURCES & EVIDENCE
==================================================
${sourcesText}

==================================================
7. OUR COMPETITION KNOWLEDGE BASE
==================================================
${compCatalogText}

==================================================
REQUIRED OUTPUT SECTIONS
==================================================
Please structure your response clearly under these exact headings:
1. Institutional Philosophy & Priorities Analysis
2. Competition Culture & Student Development Assessment
3. Relevant Collaboration Opportunities & Recommended Competitions (specify exact competitions from our catalogue, target grades, and why they fit this school)
4. Specific Benefits for Students & School Management
5. Recommended Decision-Maker & Outreach Approach (channel, timing, framing)
6. Potential Objections & Tailored Responses
7. Highly Personalised Pitch Draft (referencing actual verified school achievements/initiatives, NO generic template language)
8. Missing Information Requiring Further Verification (list specific gaps to check before outreach)`;
}

const createAiSessionSchema = z.object({
  title: z.string().min(2).max(150).optional(),
  externalTool: z.string().max(60).default("ChatGPT"),
  generateOnly: z.boolean().optional(),
  generatedPrompt: z.string().optional(),
  rawResponse: z.string().optional().nullable(),
  recommendationsJson: z.string().optional(),
  personalObservations: z.string().optional().nullable(),
  finalConclusions: z.string().optional().nullable(),
  missingInfoIdentified: z.string().optional().nullable(),
});

export async function POST(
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
  const parsed = createAiSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid AI session payload." }, { status: 400 });
  }

  const prompt =
    parsed.data.generatedPrompt?.trim() || (await buildSchoolAIPrompt(id));

  if (!prompt) {
    return NextResponse.json({ error: "Unable to build prompt." }, { status: 500 });
  }

  if (parsed.data.generateOnly) {
    return NextResponse.json({ generatedPrompt: prompt });
  }

  const existingCount = await prisma.aISession.count({
    where: { schoolId: id },
  });

  const session = await prisma.aISession.create({
    data: {
      schoolId: id,
      createdById: auth.user.id,
      title:
        parsed.data.title?.trim() ||
        `AI Analysis Session #${existingCount + 1}`,
      externalTool: parsed.data.externalTool,
      generatedPrompt: prompt,
      rawResponse: parsed.data.rawResponse || null,
      recommendationsJson: parsed.data.recommendationsJson || "[]",
      personalObservations: parsed.data.personalObservations || null,
      finalConclusions: parsed.data.finalConclusions || null,
      missingInfoIdentified: parsed.data.missingInfoIdentified || null,
    },
    include: {
      createdBy: { select: { id: true, name: true } },
    },
  });

  if (
    parsed.data.rawResponse &&
    (school.status === "School Added" ||
      school.status === "Research in Progress" ||
      school.status === "Research Completed")
  ) {
    await prisma.school.update({
      where: { id },
      data: { status: "AI Analysis Completed" },
    });
    await prisma.schoolStatusHistory.create({
      data: {
        schoolId: id,
        fromStatus: school.status,
        toStatus: "AI Analysis Completed",
        reason: `External AI analysis (${parsed.data.externalTool}) recorded`,
        changedById: auth.user.id,
      },
    });
  }

  await calculateAndSaveSchoolScore(id);
  await logActivity({
    userId: auth.user.id,
    schoolId: id,
    action: "CREATE_AI_SESSION",
    entityType: "AI_SESSION",
    entityId: session.id,
    details: { externalTool: session.externalTool },
  });

  return NextResponse.json({ session }, { status: 201 });
}
