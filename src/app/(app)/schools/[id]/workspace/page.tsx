"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ExternalLink,
  Search,
  Upload,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  History,
  Save,
  Sparkles,
  FileText,
  Check,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { RichTextEditor } from "@/components/rich-text-editor";
import { cn, formatDate, formatBytes } from "@/lib/utils";

interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

interface QuestionItem {
  id: string;
  prompt: string;
  helpText: string | null;
  category: string;
  isRequired: boolean;
}

interface ScoreSection {
  key: string;
  label: string;
  weight: number;
  earned: number;
  percent: number;
  details: string;
}

export default function ResearchWorkspacePage() {
  const { id } = useParams<{ id: string }>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [school, setSchool] = useState<any>(null);
  const [scoreBreakdown, setScoreBreakdown] = useState<{
    total: number;
    sections: ScoreSection[];
  } | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [centreTab, setCentreTab] = useState<
    "editor" | "questionnaire" | "structured"
  >("editor");

  // Auto-save fields
  const [richTextHtml, setRichTextHtml] = useState("");
  const [keyFindings, setKeyFindings] = useState("");
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [structured, setStructured] = useState<Record<string, string>>({});
  const [customFields, setCustomFields] = useState<
    Array<{ key: string; value: string }>
  >([]);
  const [answersMap, setAnswersMap] = useState<
    Record<string, { answer: string; confidenceStatus: string }>
  >({});

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [showVersions, setShowVersions] = useState(false);

  // Add Source Form
  const [sourceTitle, setSourceTitle] = useState("");
  const [sourceType, setSourceType] = useState("Website");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceVerification, setSourceVerification] = useState("VERIFIED");
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadAll = useCallback(async () => {
    try {
      const [sRes, qRes] = await Promise.all([
        fetch(`/api/schools/${id}`),
        fetch("/api/questions"),
      ]);
      if (!sRes.ok) {
        toast.error("Failed to load school workspace");
        return;
      }
      const sData = await sRes.json();
      const qData = await qRes.json();

      const sc = sData.school;
      setSchool(sc);
      setScoreBreakdown(sData.scoreBreakdown);
      setQuestions(qData.questions || []);

      const r = sc.research || {};
      setRichTextHtml(r.richTextHtml || "");
      setKeyFindings(r.keyFindings || "");
      setLastSavedAt(r.lastAutosavedAt || null);

      try {
        setChecklist(JSON.parse(r.checklistJson || "[]"));
      } catch {
        setChecklist([]);
      }
      try {
        setCustomFields(JSON.parse(r.customFieldsJson || "[]"));
      } catch {
        setCustomFields([]);
      }

      setStructured({
        history: r.history || "",
        vision: r.vision || "",
        mission: r.mission || "",
        coreValues: r.coreValues || "",
        educationalPhilosophy: r.educationalPhilosophy || "",
        uniqueCharacteristics: r.uniqueCharacteristics || "",
        academicAchievements: r.academicAchievements || "",
        studentDevelopment: r.studentDevelopment || "",
        extracurricularActivities: r.extracurricularActivities || "",
        infrastructureFacilities: r.infrastructureFacilities || "",
        existingCollaborations: r.existingCollaborations || "",
        recentEvents: r.recentEvents || "",
        previousCompetitions: r.previousCompetitions || "",
        interIntraCompetitions: r.interIntraCompetitions || "",
        externalCompetitions: r.externalCompetitions || "",
        studentAwards: r.studentAwards || "",
        existingCompetitionPartners: r.existingCompetitionPartners || "",
        relevantCategories: r.relevantCategories || "",
        eligibleGrades: r.eligibleGrades || "",
        collaborationOpportunities: r.collaborationOpportunities || "",
      });

      const aMap: Record<string, { answer: string; confidenceStatus: string }> =
        {};
      for (const ans of sc.answers || []) {
        aMap[ans.questionId] = {
          answer: ans.answer || "",
          confidenceStatus: ans.confidenceStatus || "VERIFIED_FACT",
        };
      }
      setAnswersMap(aMap);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const persistResearch = useCallback(
    async (
      payload: Record<string, unknown>,
      snapshot = false,
      snapshotLabel?: string
    ) => {
      setSaveState("saving");
      try {
        const res = await fetch(`/api/schools/${id}/research`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...payload,
            saveVersionSnapshot: snapshot,
            versionLabel: snapshotLabel,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setScoreBreakdown(data.scoreBreakdown);
          setLastSavedAt(new Date().toISOString());
          setSaveState("saved");
          if (snapshot) {
            toast.success("Version snapshot saved.");
            loadAll();
          }
        }
      } catch {
        setSaveState("idle");
      }
    },
    [id, loadAll]
  );

  // Debounced autosave for richText, keyFindings, structured fields
  const firstRender = useRef(true);
  useEffect(() => {
    if (loading) return;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      persistResearch({
        ...structured,
        richTextHtml,
        keyFindings,
        checklistJson: JSON.stringify(checklist),
        customFieldsJson: JSON.stringify(customFields),
      });
    }, 900);
    return () => clearTimeout(timer);
  }, [
    richTextHtml,
    keyFindings,
    structured,
    checklist,
    customFields,
    loading,
    persistResearch,
  ]);

  // Debounced autosave for questionnaire answers
  const firstAnswerRender = useRef(true);
  useEffect(() => {
    if (loading) return;
    if (firstAnswerRender.current) {
      firstAnswerRender.current = false;
      return;
    }
    const timer = setTimeout(async () => {
      const answers = Object.entries(answersMap).map(([questionId, val]) => ({
        questionId,
        answer: val.answer,
        confidenceStatus: val.confidenceStatus,
      }));
      if (answers.length === 0) return;
      setSaveState("saving");
      const res = await fetch(`/api/schools/${id}/answers`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      if (res.ok) {
        const d = await res.json();
        setScoreBreakdown(d.scoreBreakdown);
        setLastSavedAt(new Date().toISOString());
        setSaveState("saved");
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [answersMap, id, loading]);

  const handleAddSource = async (e: React.FormEvent, uploadedFileId?: string) => {
    e.preventDefault();
    if (!sourceTitle.trim()) {
      toast.error("Source title is required.");
      return;
    }
    const res = await fetch(`/api/schools/${id}/sources`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: sourceTitle,
        sourceType,
        url: sourceUrl || null,
        verificationStatus: sourceVerification,
        fileId: uploadedFileId || null,
      }),
    });
    if (res.ok) {
      toast.success("Research source added.");
      setSourceTitle("");
      setSourceUrl("");
      loadAll();
    } else {
      toast.error("Failed to add source.");
    }
  };

  const handleFileUpload = async (file: File) => {
    setUploadingFile(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("schoolId", id);
      fd.append("category", "EVIDENCE");
      const res = await fetch("/api/files", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Upload failed");
        return;
      }
      await fetch(`/api/schools/${id}/sources`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: file.name,
          sourceType: file.type.startsWith("image/") ? "Screenshot" : "Document",
          verificationStatus: "VERIFIED",
          fileId: data.file.id,
        }),
      });
      toast.success("Evidence uploaded & attached.");
      loadAll();
    } finally {
      setUploadingFile(false);
    }
  };

  const markResearchCompleted = async () => {
    const res = await fetch(`/api/schools/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "Research Completed",
        statusReason: "Completed via Research Workspace",
      }),
    });
    if (res.ok) {
      toast.success("Marked as Research Completed.");
      loadAll();
    }
  };

  if (loading || !school) {
    return (
      <div className="p-6 text-xs text-slate-400">
        Loading 3-panel research workspace...
      </div>
    );
  }

  const googleShortcuts = [
    {
      label: "Achievements & Awards",
      q: `"${school.name}" achievements OR awards OR toppers`,
    },
    {
      label: "Principal & Management",
      q: `"${school.name}" principal OR chairman OR director`,
    },
    {
      label: "Competitions & Events",
      q: `"${school.name}" competition OR olympiad OR fest OR MUN`,
    },
    {
      label: "Vision, Mission & Newsletter",
      q: `"${school.name}" vision mission newsletter OR annual report`,
    },
  ];

  const websiteHref = school.website
    ? school.website.startsWith("http")
      ? school.website
      : `https://${school.website}`
    : null;

  return (
    <div className="space-y-3 max-w-[1600px] mx-auto">
      {/* Top Workspace Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] px-3 py-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link href={`/schools/${id}`}>
            <Button size="sm" variant="ghost">
              <ArrowLeft className="h-3.5 w-3.5" /> 360° Profile
            </Button>
          </Link>
          <div className="h-4 w-px bg-slate-200 dark:bg-zinc-800" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold truncate">{school.name}</h1>
              <StatusBadge status={school.status} />
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {[school.city, school.state, school.educationBoard]
                .filter(Boolean)
                .join(" • ")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            {saveState === "saving" ? (
              "Saving..."
            ) : saveState === "saved" ? (
              <>
                <Check className="h-3 w-3 text-emerald-500" />
                Autosaved
              </>
            ) : lastSavedAt ? (
              `Last saved ${formatDate(lastSavedAt)}`
            ) : (
              "Ready"
            )}
          </span>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowVersions((v) => !v)}
          >
            <History className="h-3.5 w-3.5" /> History (
            {school.researchVersions?.length || 0})
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              persistResearch(
                { ...structured, richTextHtml, keyFindings },
                true
              )
            }
          >
            <Save className="h-3.5 w-3.5" /> Save Snapshot
          </Button>
          <Link href={`/schools/${id}?tab=ai`}>
            <Button size="sm" variant="secondary">
              <Sparkles className="h-3.5 w-3.5 text-violet-500" /> AI Studio
            </Button>
          </Link>
          <Link href={`/schools/${id}?tab=pitch`}>
            <Button size="sm">
              <FileText className="h-3.5 w-3.5" /> Pitch Studio
            </Button>
          </Link>
        </div>
      </div>

      {/* 3-Panel Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* LEFT PANEL: Website, Shortcuts, Sources, Documents & Checklist */}
        <div className="lg:col-span-3 space-y-3">
          {/* Website & Google Shortcuts */}
          <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-2.5">
            <h2 className="text-xs font-semibold">Research Links & Shortcuts</h2>
            {websiteHref ? (
              <a
                href={websiteHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 px-2.5 py-1.5 text-xs text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/70"
              >
                <span className="truncate font-medium">
                  Visit Official Website
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            ) : (
              <p className="text-[11px] text-slate-400">
                No official website recorded yet.
              </p>
            )}

            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Google Search Shortcuts
              </p>
              {googleShortcuts.map((sc) => (
                <a
                  key={sc.label}
                  href={`https://www.google.com/search?q=${encodeURIComponent(sc.q)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded border border-slate-200 dark:border-zinc-800 px-2 py-1 text-[11px] text-slate-600 dark:text-zinc-300 hover:border-indigo-400 hover:text-indigo-600"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Search className="h-3 w-3 text-slate-400 shrink-0" />
                    {sc.label}
                  </span>
                  <ExternalLink className="h-2.5 w-2.5 opacity-60 shrink-0" />
                </a>
              ))}
            </div>
          </div>

          {/* Sources & Supporting Evidence */}
          <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold">
                Sources & Evidence ({school.sources?.length || 0})
              </h2>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFile}
                className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <Upload className="h-3 w-3" />
                {uploadingFile ? "Uploading..." : "Upload File"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f);
                  e.target.value = "";
                }}
              />
            </div>

            <form onSubmit={(e) => handleAddSource(e)} className="space-y-1.5">
              <Input
                value={sourceTitle}
                onChange={(e) => setSourceTitle(e.target.value)}
                placeholder="Source title (e.g. Annual Report 2025)"
              />
              <Input
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
              />
              <div className="grid grid-cols-2 gap-1.5">
                <Select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value)}
                >
                  <option value="Website">Website</option>
                  <option value="Social Media">Social Media</option>
                  <option value="News Article">News Article</option>
                  <option value="Newsletter">Newsletter</option>
                  <option value="Brochure">Brochure</option>
                  <option value="Screenshot">Screenshot</option>
                  <option value="Document">Document</option>
                </Select>
                <Select
                  value={sourceVerification}
                  onChange={(e) => setSourceVerification(e.target.value)}
                >
                  <option value="VERIFIED">Verified</option>
                  <option value="PARTIALLY_VERIFIED">Partial</option>
                  <option value="UNVERIFIED">Unverified</option>
                  <option value="UNKNOWN">Unknown</option>
                </Select>
              </div>
              <Button type="submit" size="sm" variant="outline" className="w-full">
                <Plus className="h-3 w-3" /> Add Research Source
              </Button>
            </form>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pt-1">
              {(school.sources || []).map(
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (src: any) => (
                  <div
                    key={src.id}
                    className="rounded border border-slate-200 dark:border-zinc-800 p-2 text-[11px] space-y-1"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="font-medium leading-tight">
                        {src.title}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(
                            `/api/schools/${id}/sources/${src.id}`,
                            { method: "DELETE" }
                          );
                          loadAll();
                        }}
                        className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={
                          src.verificationStatus === "VERIFIED"
                            ? "emerald"
                            : src.verificationStatus === "PARTIALLY_VERIFIED"
                            ? "amber"
                            : "neutral"
                        }
                      >
                        {src.verificationStatus}
                      </Badge>
                      <span className="text-slate-400">{src.sourceType}</span>
                    </div>
                    {src.url && (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 truncate"
                      >
                        Open link <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                    {src.file && (
                      <a
                        href={`/api/files/${src.file.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 truncate"
                      >
                        View file ({formatBytes(src.file.sizeBytes)})
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                  </div>
                )
              )}
            </div>
          </div>

          {/* Research Checklist */}
          <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-2">
            <h2 className="text-xs font-semibold">Research Checklist</h2>
            <div className="space-y-1.5">
              {checklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setChecklist((prev) =>
                      prev.map((x) =>
                        x.id === item.id ? { ...x, done: !x.done } : x
                      )
                    )
                  }
                  className="w-full flex items-start gap-2 text-left text-[11px] hover:bg-slate-50 dark:hover:bg-zinc-900/50 rounded p-1 cursor-pointer"
                >
                  {item.done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 text-slate-300 dark:text-zinc-600 shrink-0 mt-0.5" />
                  )}
                  <span
                    className={cn(
                      item.done && "line-through text-slate-400"
                    )}
                  >
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* CENTRE PANEL: Rich-Text Editor, Configurable Questionnaire & Structured Fields */}
        <div className="lg:col-span-6 space-y-3">
          {showVersions && (
            <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold">Research Snapshots</h3>
                <button
                  type="button"
                  onClick={() => setShowVersions(false)}
                  className="text-[11px] text-slate-400 hover:text-slate-600"
                >
                  Close
                </button>
              </div>
              {(school.researchVersions || []).length === 0 ? (
                <p className="text-xs text-slate-400">
                  No snapshots saved yet. Click &quot;Save Snapshot&quot; to record a milestone.
                </p>
              ) : (
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {school.researchVersions.map(
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    (v: any) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between text-xs border border-slate-100 dark:border-zinc-800 rounded px-2.5 py-1.5"
                      >
                        <div>
                          <span className="font-medium">{v.versionLabel}</span>
                          <span className="text-[11px] text-slate-400 ml-2">
                            {formatDate(v.createdAt)}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setRichTextHtml(v.richTextHtml || "");
                            toast.success(`Loaded snapshot: ${v.versionLabel}`);
                          }}
                        >
                          Restore
                        </Button>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          )}

          {/* Mode Tabs */}
          <div className="flex items-center gap-1 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-1">
            {[
              { id: "editor", label: "Rich-Text Research Notes" },
              {
                id: "questionnaire",
                label: `Research Questionnaire (${questions.length})`,
              },
              {
                id: "structured",
                label: "Institutional & Competition Fields",
              },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() =>
                  setCentreTab(
                    t.id as "editor" | "questionnaire" | "structured"
                  )
                }
                className={cn(
                  "flex-1 rounded px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  centreTab === t.id
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {centreTab === "editor" && (
            <RichTextEditor
              content={richTextHtml}
              onChange={setRichTextHtml}
              className="min-h-[540px]"
            />
          )}

          {centreTab === "questionnaire" && (
            <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3.5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-2">
                <div>
                  <h2 className="text-xs font-semibold">
                    Configurable Research Questionnaire
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Tag every answer as Verified Fact, User Assumption, AI Suggestion, or Unknown.
                  </p>
                </div>
              </div>

              {questions.map((q, idx) => {
                const current = answersMap[q.id] || {
                  answer: "",
                  confidenceStatus: "VERIFIED_FACT",
                };
                return (
                  <div
                    key={q.id}
                    className="space-y-1.5 pb-3 border-b border-slate-100 dark:border-zinc-800 last:border-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium text-slate-800 dark:text-zinc-200">
                        {idx + 1}. {q.prompt}
                      </label>
                      <Select
                        value={current.confidenceStatus}
                        onChange={(e) =>
                          setAnswersMap((prev) => ({
                            ...prev,
                            [q.id]: {
                              answer: current.answer,
                              confidenceStatus: e.target.value,
                            },
                          }))
                        }
                        className="w-36 h-7 text-[11px]"
                      >
                        <option value="VERIFIED_FACT">Verified Fact</option>
                        <option value="USER_ASSUMPTION">User Assumption</option>
                        <option value="AI_SUGGESTION">AI Suggestion</option>
                        <option value="UNKNOWN">Unknown / N/A</option>
                      </Select>
                    </div>
                    {q.helpText && (
                      <p className="text-[11px] text-slate-400">{q.helpText}</p>
                    )}
                    <Textarea
                      value={current.answer}
                      onChange={(e) =>
                        setAnswersMap((prev) => ({
                          ...prev,
                          [q.id]: {
                            answer: e.target.value,
                            confidenceStatus: current.confidenceStatus,
                          },
                        }))
                      }
                      placeholder="Document evidence-backed findings or mark 'Unknown'..."
                      className="min-h-[64px]"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {centreTab === "structured" && (
            <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3.5 space-y-4">
              <div>
                <h3 className="text-xs font-semibold mb-2">
                  Institutional Research
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { key: "vision", label: "Vision & Mission" },
                    { key: "educationalPhilosophy", label: "Educational Philosophy" },
                    { key: "coreValues", label: "Core Values" },
                    { key: "uniqueCharacteristics", label: "Unique Characteristics" },
                    { key: "history", label: "School History" },
                    { key: "academicAchievements", label: "Academic & Institutional Achievements" },
                    { key: "studentDevelopment", label: "Student Development Initiatives" },
                    { key: "extracurricularActivities", label: "Extracurricular & Co-curricular" },
                    { key: "infrastructureFacilities", label: "Infrastructure & Facilities" },
                    { key: "existingCollaborations", label: "Existing Collaborations" },
                    { key: "recentEvents", label: "Recent Events & Accomplishments" },
                  ].map((f) => (
                    <div key={f.key}>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        {f.label}
                      </label>
                      <Textarea
                        value={structured[f.key] || ""}
                        onChange={(e) =>
                          setStructured((prev) => ({
                            ...prev,
                            [f.key]: e.target.value,
                          }))
                        }
                        placeholder="Enter verified notes or 'Unknown'..."
                        className="min-h-[60px]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-zinc-800">
                <h3 className="text-xs font-semibold mb-2">
                  Competition Research
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { key: "previousCompetitions", label: "Competitions Previously Conducted" },
                    { key: "interIntraCompetitions", label: "Inter-school & Intra-school Events" },
                    { key: "externalCompetitions", label: "External Competitions Participated In" },
                    { key: "studentAwards", label: "Student Achievements & Awards" },
                    { key: "existingCompetitionPartners", label: "Existing Competition Partners" },
                    { key: "relevantCategories", label: "Relevant Competition Categories" },
                    { key: "eligibleGrades", label: "Eligible Grades" },
                    { key: "collaborationOpportunities", label: "Potential Collaboration Opportunities" },
                  ].map((f) => (
                    <div key={f.key}>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        {f.label}
                      </label>
                      <Textarea
                        value={structured[f.key] || ""}
                        onChange={(e) =>
                          setStructured((prev) => ({
                            ...prev,
                            [f.key]: e.target.value,
                          }))
                        }
                        placeholder="Enter verified notes or 'Unknown'..."
                        className="min-h-[60px]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Unlimited Custom Fields */}
              <div className="pt-3 border-t border-slate-200 dark:border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold">Custom Research Fields</h3>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setCustomFields((prev) => [
                        ...prev,
                        { key: "", value: "" },
                      ])
                    }
                  >
                    <Plus className="h-3 w-3" /> Add Custom Field
                  </Button>
                </div>
                {customFields.map((cf, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input
                      value={cf.key}
                      onChange={(e) =>
                        setCustomFields((prev) =>
                          prev.map((x, idx) =>
                            idx === i ? { ...x, key: e.target.value } : x
                          )
                        )
                      }
                      placeholder="Field label (e.g. ATL Tinkering Lab)"
                      className="w-1/3"
                    />
                    <Input
                      value={cf.value}
                      onChange={(e) =>
                        setCustomFields((prev) =>
                          prev.map((x, idx) =>
                            idx === i ? { ...x, value: e.target.value } : x
                          )
                        )
                      }
                      placeholder="Value / observation"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setCustomFields((prev) =>
                          prev.filter((_, idx) => idx !== i)
                        )
                      }
                      className="text-slate-400 hover:text-rose-500 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT PANEL: School Info, Key Findings, Research Progress, AI Insights & Admin Feedback */}
        <div className="lg:col-span-3 space-y-3">
          {/* Weighted Research Progress */}
          <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold">Research Completeness</h2>
              <span className="text-sm font-bold font-mono text-indigo-600 dark:text-indigo-400">
                {scoreBreakdown?.total ?? school.researchScore}%
              </span>
            </div>
            <div className="space-y-1.5">
              {(scoreBreakdown?.sections || []).map((sec) => (
                <div key={sec.key} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 dark:text-zinc-300 truncate">
                      {sec.label} ({sec.weight}%)
                    </span>
                    <span className="font-mono text-slate-500">
                      {sec.earned}/{sec.weight}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        sec.percent >= 80
                          ? "bg-emerald-500"
                          : sec.percent >= 40
                          ? "bg-indigo-500"
                          : "bg-amber-400"
                      )}
                      style={{ width: `${sec.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {["School Added", "Research in Progress"].includes(school.status) && (
              <Button
                size="sm"
                className="w-full"
                onClick={markResearchCompleted}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Mark Research Completed
              </Button>
            )}
          </div>

          {/* Key Findings */}
          <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-1.5">
            <h2 className="text-xs font-semibold">Key Findings Summary</h2>
            <Textarea
              value={keyFindings}
              onChange={(e) => setKeyFindings(e.target.value)}
              placeholder="Summarise the top 3-5 verified facts that make this school a strong fit..."
              className="min-h-[96px]"
            />
          </div>

          {/* School Snapshot & Contacts */}
          <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-2 text-[11px]">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold">School & Decision-Makers</h2>
              <Link
                href={`/schools/${id}`}
                className="text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Edit
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-slate-500 dark:text-zinc-400">
              <span>Board: {school.educationBoard || "Unknown"}</span>
              <span>Grades: {school.gradesOffered || "Unknown"}</span>
              <span>
                Strength: {school.studentStrength || "Unknown"}
              </span>
              <span>Period: {school.suitablePeriods || "Unknown"}</span>
            </div>
            <div className="pt-1 border-t border-slate-100 dark:border-zinc-800 space-y-1">
              {(school.contacts || []).length === 0 ? (
                <p className="text-slate-400">No contacts documented yet.</p>
              ) : (
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                school.contacts.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between">
                    <span className="font-medium text-slate-700 dark:text-zinc-200">
                      {c.name}
                    </span>
                    <span className="text-slate-400">{c.designation}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* AI Insights Summary */}
          <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-violet-500" /> AI Insights
              </h2>
              <Link
                href={`/schools/${id}?tab=ai`}
                className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Open AI Studio
              </Link>
            </div>
            {school.aiSessions?.length > 0 ? (
              <div className="text-[11px] space-y-1">
                <p className="font-medium">
                  {school.aiSessions[0].title} ({school.aiSessions[0].externalTool})
                </p>
                <p className="text-slate-500 dark:text-zinc-400 line-clamp-4">
                  {school.aiSessions[0].finalConclusions ||
                    school.aiSessions[0].personalObservations ||
                    school.aiSessions[0].rawResponse ||
                    "Prompt generated — awaiting pasted response."}
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                No AI sessions yet. Complete research, then generate an AI Research Prompt.
              </p>
            )}
          </div>

          {/* Admin Feedback */}
          <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-2">
            <h2 className="text-xs font-semibold flex items-center gap-1">
              <MessageSquare className="h-3.5 w-3.5 text-amber-500" /> Admin Feedback
            </h2>
            {(school.reviews || []).length === 0 ? (
              <p className="text-[11px] text-slate-400">
                No administrator reviews yet.
              </p>
            ) : (
              <div className="space-y-2">
                {school.reviews.slice(0, 3).map(
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  (rev: any) => (
                    <div
                      key={rev.id}
                      className="rounded border border-slate-100 dark:border-zinc-800 p-2 text-[11px] space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <Badge
                          variant={
                            rev.decision === "APPROVED"
                              ? "emerald"
                              : rev.decision === "REVISION_REQUIRED"
                              ? "rose"
                              : "amber"
                          }
                        >
                          {rev.decision}
                        </Badge>
                        {rev.overallRating && (
                          <span className="font-mono font-semibold">
                            {rev.overallRating}/5
                          </span>
                        )}
                      </div>
                      {rev.comments && (
                        <p className="text-slate-600 dark:text-zinc-300">
                          {rev.comments}
                        </p>
                      )}
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
