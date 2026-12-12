import { prisma } from "./prisma";
import { DEFAULT_SCORING_WEIGHTS, ScoringWeights } from "./constants";

export function isFilled(val: string | number | null | undefined): boolean {
  if (val === null || val === undefined) return false;
  if (typeof val === "number") return !Number.isNaN(val) && val > 0;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return lower !== "unknown" && lower !== "not available" && lower !== "n/a";
}

export function stripHtmlText(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function getScoringWeights(): Promise<ScoringWeights> {
  const settings = await prisma.appSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return DEFAULT_SCORING_WEIGHTS;
  try {
    const parsed = JSON.parse(settings.scoringWeightsJson);
    return { ...DEFAULT_SCORING_WEIGHTS, ...parsed };
  } catch {
    return DEFAULT_SCORING_WEIGHTS;
  }
}

export interface ScoreBreakdown {
  total: number;
  sections: {
    key: keyof ScoringWeights;
    label: string;
    weight: number;
    earned: number;
    percent: number;
    details: string;
  }[];
}

export async function calculateAndSaveSchoolScore(
  schoolId: string
): Promise<ScoreBreakdown | null> {
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    include: {
      research: true,
      contacts: true,
      sources: true,
      answers: true,
      aiSessions: true,
      competitions: true,
      pitches: true,
    },
  });

  if (!school) return null;

  const weights = await getScoringWeights();

  // 1. General School Information (10%)
  const generalChecks = [
    isFilled(school.name),
    isFilled(school.website),
    isFilled(school.city) && isFilled(school.state),
    isFilled(school.educationBoard),
    isFilled(school.gradesOffered),
    isFilled(school.studentStrength) || isFilled(school.yearEstablished),
    isFilled(school.phone) || isFilled(school.email),
    isFilled(school.schoolCategory) || isFilled(school.managementType),
  ];
  const generalRatio =
    generalChecks.filter(Boolean).length / generalChecks.length;

  // 2. Management Research (10%)
  const verifiedContacts = school.contacts.filter(
    (c) =>
      isFilled(c.name) &&
      isFilled(c.designation) &&
      (isFilled(c.email) || isFilled(c.phone))
  );
  let managementRatio = 0;
  if (verifiedContacts.length >= 2) {
    const hasAuthorityAndSource = verifiedContacts.some(
      (c) => isFilled(c.authorityLevel) && isFilled(c.infoSource)
    );
    managementRatio = hasAuthorityAndSource ? 1 : 0.8;
  } else if (verifiedContacts.length === 1) {
    managementRatio = isFilled(verifiedContacts[0].infoSource) ? 0.65 : 0.5;
  } else if (school.contacts.length > 0) {
    managementRatio = 0.25;
  }

  // 3. Institutional Research (15%) — distinct fields + structured workspace notes (not raw text length)
  const r = school.research;
  const instFields = [
    isFilled(r?.vision) || isFilled(r?.mission),
    isFilled(r?.educationalPhilosophy),
    isFilled(r?.uniqueCharacteristics),
    isFilled(r?.academicAchievements),
    isFilled(r?.studentDevelopment) || isFilled(r?.extracurricularActivities),
    isFilled(r?.infrastructureFacilities) || isFilled(r?.recentEvents),
    stripHtmlText(r?.richTextHtml).length >= 60 || isFilled(r?.keyFindings),
  ];
  const institutionalRatio = instFields.filter(Boolean).length / instFields.length;

  // 4. Competition Research (20%) — structured fields + questionnaire answers
  const compFields = [
    isFilled(r?.previousCompetitions) || isFilled(r?.interIntraCompetitions),
    isFilled(r?.externalCompetitions) || isFilled(r?.studentAwards),
    isFilled(r?.relevantCategories) || isFilled(r?.eligibleGrades),
    isFilled(r?.collaborationOpportunities) || isFilled(school.suitablePeriods),
  ];
  const answeredQuestions = school.answers.filter((a) => isFilled(a.answer)).length;
  const questionRatio = Math.min(1, answeredQuestions / 6);
  const competitionRatio =
    (compFields.filter(Boolean).length / compFields.length) * 0.6 +
    questionRatio * 0.4;

  // 5. Supporting Evidence (10%)
  const verifiedSources = school.sources.filter(
    (s) => s.verificationStatus === "VERIFIED" || s.verificationStatus === "PARTIALLY_VERIFIED"
  );
  let evidenceRatio = 0;
  if (verifiedSources.length >= 2) evidenceRatio = 1;
  else if (verifiedSources.length === 1) evidenceRatio = 0.65;
  else if (school.sources.length >= 1) evidenceRatio = 0.35;

  // 6. AI Analysis (10%)
  let aiRatio = 0;
  if (school.aiSessions.length > 0) {
    const completeSession = school.aiSessions.some(
      (s) =>
        isFilled(s.rawResponse) &&
        (isFilled(s.personalObservations) || isFilled(s.finalConclusions))
    );
    const partialSession = school.aiSessions.some((s) => isFilled(s.rawResponse));
    aiRatio = completeSession ? 1 : partialSession ? 0.7 : 0.35;
  }

  // 7. Competition Relevance (10%)
  const justifiedComps = school.competitions.filter(
    (sc) => isFilled(sc.relevanceReason) && sc.relevanceReason.trim().length >= 20
  );
  let relevanceRatio = 0;
  if (justifiedComps.length >= 2) relevanceRatio = 1;
  else if (justifiedComps.length === 1) relevanceRatio = 0.75;
  else if (school.competitions.length > 0) relevanceRatio = 0.35;

  // 8. Personalised Pitch (15%)
  const activePitches = school.pitches.filter((p) => !p.isGenericFlagged);
  let pitchRatio = 0;
  if (activePitches.length > 0) {
    const thoroughPitch = activePitches.some(
      (p) =>
        isFilled(p.personalisedOpening) &&
        isFilled(p.philosophyAlignment) &&
        isFilled(p.studentAndSchoolBenefits) &&
        isFilled(p.callToAction)
    );
    pitchRatio = thoroughPitch ? 1 : 0.55;
  } else if (school.pitches.length > 0) {
    // Flagged as generic
    pitchRatio = 0.2;
  }

  const sections: ScoreBreakdown["sections"] = [
    {
      key: "general",
      label: "General School Info",
      weight: weights.general,
      earned: Math.round(generalRatio * weights.general * 10) / 10,
      percent: Math.round(generalRatio * 100),
      details: `${generalChecks.filter(Boolean).length}/${generalChecks.length} profile attributes verified`,
    },
    {
      key: "management",
      label: "Management & Contacts",
      weight: weights.management,
      earned: Math.round(managementRatio * weights.management * 10) / 10,
      percent: Math.round(managementRatio * 100),
      details: `${verifiedContacts.length} verified contact(s) with channel & authority`,
    },
    {
      key: "institutional",
      label: "Institutional Research",
      weight: weights.institutional,
      earned: Math.round(institutionalRatio * weights.institutional * 10) / 10,
      percent: Math.round(institutionalRatio * 100),
      details: `${instFields.filter(Boolean).length}/${instFields.length} research dimensions documented`,
    },
    {
      key: "competition",
      label: "Competition Research",
      weight: weights.competition,
      earned: Math.round(competitionRatio * weights.competition * 10) / 10,
      percent: Math.round(competitionRatio * 100),
      details: `${compFields.filter(Boolean).length}/4 competition areas & ${answeredQuestions} questionnaire items`,
    },
    {
      key: "evidence",
      label: "Supporting Evidence",
      weight: weights.evidence,
      earned: Math.round(evidenceRatio * weights.evidence * 10) / 10,
      percent: Math.round(evidenceRatio * 100),
      details: `${verifiedSources.length} verified source(s) of ${school.sources.length} total`,
    },
    {
      key: "aiAnalysis",
      label: "AI Analysis",
      weight: weights.aiAnalysis,
      earned: Math.round(aiRatio * weights.aiAnalysis * 10) / 10,
      percent: Math.round(aiRatio * 100),
      details: `${school.aiSessions.length} AI analysis session(s)`,
    },
    {
      key: "competitionRelevance",
      label: "Competition Relevance",
      weight: weights.competitionRelevance,
      earned:
        Math.round(relevanceRatio * weights.competitionRelevance * 10) / 10,
      percent: Math.round(relevanceRatio * 100),
      details: `${justifiedComps.length} competition(s) mapped with research rationale`,
    },
    {
      key: "pitch",
      label: "Personalised Pitch",
      weight: weights.pitch,
      earned: Math.round(pitchRatio * weights.pitch * 10) / 10,
      percent: Math.round(pitchRatio * 100),
      details:
        activePitches.length > 0
          ? `${activePitches.length} school-specific pitch(es)`
          : school.pitches.length > 0
          ? "Pitch flagged as generic — add school-specific research"
          : "No pitch prepared yet",
    },
  ];

  const total = Math.min(
    100,
    Math.round(sections.reduce((acc, s) => acc + s.earned, 0) * 10) / 10
  );

  await prisma.school.update({
    where: { id: schoolId },
    data: { researchScore: total },
  });

  return { total, sections };
}

export function detectGenericPitch(
  pitch: {
    personalisedOpening?: string | null;
    whyThisSchool?: string | null;
    philosophyAlignment?: string | null;
    fullContentHtml?: string | null;
  },
  school: {
    name: string;
    city?: string | null;
    educationBoard?: string | null;
  },
  research?: {
    uniqueCharacteristics?: string | null;
    academicAchievements?: string | null;
    previousCompetitions?: string | null;
    recentEvents?: string | null;
  } | null
): { isGeneric: boolean; reason: string | null } {
  const combinedText = [
    pitch.personalisedOpening || "",
    pitch.whyThisSchool || "",
    pitch.philosophyAlignment || "",
    stripHtmlText(pitch.fullContentHtml),
  ]
    .join(" ")
    .toLowerCase();

  if (combinedText.trim().length < 40) {
    return {
      isGeneric: true,
      reason: "Pitch is incomplete and lacks school-specific opening or alignment.",
    };
  }

  // Extract distinctive tokens from school name (ignoring common words)
  const stopWords = new Set([
    "school",
    "public",
    "high",
    "senior",
    "secondary",
    "academy",
    "international",
    "vidyalaya",
    "convent",
    "modern",
    "global",
    "the",
    "and",
    "of",
  ]);
  const nameTokens = school.name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  const mentionsSchoolName =
    combinedText.includes(school.name.toLowerCase()) ||
    nameTokens.some((tok) => combinedText.includes(tok));

  if (!mentionsSchoolName) {
    return {
      isGeneric: true,
      reason: `Pitch does not explicitly reference "${school.name}" or its institutional identity.`,
    };
  }

  // Check if any research keywords or opening specificity exist
  const opening = (pitch.personalisedOpening || "").trim();
  const whySchool = (pitch.whyThisSchool || "").trim();
  if (opening.length < 25 && whySchool.length < 25) {
    return {
      isGeneric: true,
      reason:
        "Personalised opening and school-specific rationale are too brief — reference actual achievements, programmes, or events.",
    };
  }

  // Check if research exists and whether any meaningful keyword from research appears
  if (research) {
    const researchTokens = [
      research.uniqueCharacteristics,
      research.academicAchievements,
      research.previousCompetitions,
      research.recentEvents,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 5 && !stopWords.has(w));

    const uniqueResearchTokens = Array.from(new Set(researchTokens));
    if (uniqueResearchTokens.length >= 5) {
      const matched = uniqueResearchTokens.filter((t) =>
        combinedText.includes(t)
      );
      if (matched.length === 0) {
        return {
          isGeneric: true,
          reason:
            "Pitch mentions the school name but does not reference any documented school achievements, events, or programmes from research.",
        };
      }
    }
  }

  return { isGeneric: false, reason: null };
}
