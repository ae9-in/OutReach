export const SCHOOL_STATUSES = [
  "School Added",
  "Research in Progress",
  "Research Completed",
  "AI Analysis Completed",
  "Pitch Prepared",
  "Pending Review",
  "Revision Required",
  "Ready for Outreach",
  "Contacted",
  "Call Back Later",
  "Interested",
  "Not Interested",
  "Follow-up Required",
  "Meeting Scheduled",
  "Collaboration Discussion",
  "Collaboration Confirmed",
  "On Hold",
] as const;

export type SchoolStatus = (typeof SCHOOL_STATUSES)[number];

export const POSITIVE_RESPONSE_STATUSES: SchoolStatus[] = [
  "Interested",
  "Meeting Scheduled",
  "Collaboration Discussion",
  "Collaboration Confirmed",
];

export const CONTACTED_STATUSES: SchoolStatus[] = [
  "Contacted",
  "Call Back Later",
  "Interested",
  "Not Interested",
  "Follow-up Required",
  "Meeting Scheduled",
  "Collaboration Discussion",
  "Collaboration Confirmed",
];

export const OUTREACH_ACTION_STATUSES: SchoolStatus[] = [
  "Contacted",
  "Call Back Later",
  "Interested",
  "Not Interested",
  "Follow-up Required",
  "Meeting Scheduled",
  "Collaboration Discussion",
  "Collaboration Confirmed",
];

export const STATUS_BADGE_MAP: Record<
  string,
  { bg: string; text: string; dot: string; stage: string }
> = {
  "School Added": {
    bg: "bg-slate-100 dark:bg-slate-800/70",
    text: "text-slate-700 dark:text-slate-300",
    dot: "bg-slate-400",
    stage: "Intake",
  },
  "Research in Progress": {
    bg: "bg-blue-50 dark:bg-blue-950/60",
    text: "text-blue-700 dark:text-blue-300",
    dot: "bg-blue-500",
    stage: "Research",
  },
  "Research Completed": {
    bg: "bg-indigo-50 dark:bg-indigo-950/60",
    text: "text-indigo-700 dark:text-indigo-300",
    dot: "bg-indigo-500",
    stage: "Research",
  },
  "AI Analysis Completed": {
    bg: "bg-violet-50 dark:bg-violet-950/60",
    text: "text-violet-700 dark:text-violet-300",
    dot: "bg-violet-500",
    stage: "Analysis",
  },
  "Pitch Prepared": {
    bg: "bg-purple-50 dark:bg-purple-950/60",
    text: "text-purple-700 dark:text-purple-300",
    dot: "bg-purple-500",
    stage: "Pitch",
  },
  "Pending Review": {
    bg: "bg-amber-50 dark:bg-amber-950/60",
    text: "text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
    stage: "Review",
  },
  "Revision Required": {
    bg: "bg-rose-50 dark:bg-rose-950/60",
    text: "text-rose-700 dark:text-rose-300",
    dot: "bg-rose-500",
    stage: "Review",
  },
  "Ready for Outreach": {
    bg: "bg-cyan-50 dark:bg-cyan-950/60",
    text: "text-cyan-700 dark:text-cyan-300",
    dot: "bg-cyan-500",
    stage: "Ready",
  },
  Contacted: {
    bg: "bg-sky-50 dark:bg-sky-950/60",
    text: "text-sky-700 dark:text-sky-300",
    dot: "bg-sky-500",
    stage: "Outreach",
  },
  "Call Back Later": {
    bg: "bg-amber-50 dark:bg-amber-950/60",
    text: "text-amber-700 dark:text-amber-300",
    dot: "bg-amber-400",
    stage: "Outreach",
  },
  Interested: {
    bg: "bg-teal-50 dark:bg-teal-950/60",
    text: "text-teal-700 dark:text-teal-300",
    dot: "bg-teal-500",
    stage: "Outreach",
  },
  "Not Interested": {
    bg: "bg-zinc-100 dark:bg-zinc-800",
    text: "text-zinc-600 dark:text-zinc-400",
    dot: "bg-zinc-400",
    stage: "Closed",
  },
  "Follow-up Required": {
    bg: "bg-orange-50 dark:bg-orange-950/60",
    text: "text-orange-700 dark:text-orange-300",
    dot: "bg-orange-500",
    stage: "Outreach",
  },
  "Meeting Scheduled": {
    bg: "bg-emerald-50 dark:bg-emerald-950/60",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
    stage: "Outreach",
  },
  "Collaboration Discussion": {
    bg: "bg-emerald-50 dark:bg-emerald-950/60",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
    stage: "Collaboration",
  },
  "Collaboration Confirmed": {
    bg: "bg-green-100 dark:bg-green-950/80",
    text: "text-green-800 dark:text-green-300",
    dot: "bg-green-600",
    stage: "Confirmed",
  },
  "On Hold": {
    bg: "bg-neutral-100 dark:bg-neutral-800",
    text: "text-neutral-600 dark:text-neutral-400",
    dot: "bg-neutral-400",
    stage: "Paused",
  },
};

export const PITCH_TYPES = [
  { value: "CALLING", label: "Calling Pitch" },
  { value: "IN_PERSON_VISIT", label: "In-Person School Visit Pitch" },
  { value: "PRINCIPAL_MEETING", label: "Principal / Management Meeting Pitch" },
  { value: "EMAIL", label: "Email Pitch" },
  { value: "WHATSAPP", label: "WhatsApp Pitch" },
  { value: "FOLLOW_UP", label: "Follow-up Pitch" },
] as const;

export const OUTREACH_CHANNELS = [
  { value: "CALL", label: "Phone Call" },
  { value: "EMAIL", label: "Email" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "IN_PERSON_VISIT", label: "In-Person Visit" },
  { value: "MEETING", label: "Meeting (Online / Campus)" },
] as const;

export const EDUCATION_BOARDS = [
  "CBSE",
  "ICSE / ISC",
  "IB",
  "Cambridge (IGCSE)",
  "State Board",
  "CBSE + IB",
  "Multiple Boards",
  "Unknown",
] as const;

export const AUTHORITY_LEVELS = [
  "Final Decision Maker",
  "Decision Maker",
  "Influencer",
  "Coordinator",
  "Gatekeeper",
  "Unknown",
] as const;

export const ROLE_CATEGORIES = [
  "Principal",
  "Vice Principal",
  "Chairman",
  "Director",
  "Trustee",
  "Academic Coordinator",
  "Activities Coordinator",
  "HOD / Faculty",
  "Administrator",
  "Other",
] as const;

export const DEFAULT_SCORING_WEIGHTS = {
  general: 10,
  management: 10,
  institutional: 15,
  competition: 20,
  evidence: 10,
  aiAnalysis: 10,
  competitionRelevance: 10,
  pitch: 15,
};

export type ScoringWeights = typeof DEFAULT_SCORING_WEIGHTS;

export const DEFAULT_RESEARCH_QUESTIONS = [
  {
    prompt: "What makes this school unique?",
    helpText: "Identify distinctive pedagogy, heritage, niche programmes, or campus differentiators.",
    category: "Institutional",
    sortOrder: 1,
  },
  {
    prompt: "What are its educational priorities?",
    helpText: "Look at stated vision/mission, academic vs holistic focus, STEM, humanities, or global exposure.",
    category: "Institutional",
    sortOrder: 2,
  },
  {
    prompt: "How does it encourage student development beyond academics?",
    helpText: "Document clubs, leadership councils, olympiad cells, innovation labs, debate, arts, and sports.",
    category: "Student Development",
    sortOrder: 3,
  },
  {
    prompt: "What competitions and activities does it conduct?",
    helpText: "List inter-school fests, intra-school olympiads, hackathons, MUNs, cultural & sports events.",
    category: "Competitions",
    sortOrder: 4,
  },
  {
    prompt: "What achievements can be referenced during outreach?",
    helpText: "Specific awards, rankings, national/international student winners, or recent milestones with years.",
    category: "Evidence",
    sortOrder: 5,
  },
  {
    prompt: "Which of our competitions would be relevant and why?",
    helpText: "Map specific offerings from our Competition Knowledge Base to verified school strengths and grades.",
    category: "Alignment",
    sortOrder: 6,
  },
  {
    prompt: "How would our competitions benefit the school and its students?",
    helpText: "Connect student skill growth, national benchmarking, institutional visibility, and NEP alignment.",
    category: "Alignment",
    sortOrder: 7,
  },
  {
    prompt: "Who is the appropriate decision-maker?",
    helpText: "Identify Principal, Director, or Activities Coordinator and note why they own this decision.",
    category: "Decision Making",
    sortOrder: 8,
  },
  {
    prompt: "What potential objections could arise?",
    helpText: "Consider exam schedules, fee sensitivity, coordinator bandwidth, or existing competition partners.",
    category: "Strategy",
    sortOrder: 9,
  },
  {
    prompt: "What is the most effective approach for this school?",
    helpText: "Recommend channel, timing in academic calendar, opening hook, and proposed pilot format.",
    category: "Strategy",
    sortOrder: 10,
  },
  {
    prompt: "Why should this particular school collaborate with us?",
    helpText: "Synthesise the strongest institution-specific rationale for partnership.",
    category: "Strategy",
    sortOrder: 11,
  },
];

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15MB
