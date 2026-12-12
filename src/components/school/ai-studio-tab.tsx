"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import {
  Sparkles,
  Copy,
  Plus,
  Trash2,
  Save,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn, formatDateTime } from "@/lib/utils";

interface RecommendationItem {
  id: string;
  text: string;
  category: string;
  sourceType: "VERIFIED_FACT" | "AI_SUGGESTION" | "USER_ASSUMPTION";
}

export function AIStudioTab({
  schoolId,
  sessions,
  onRefresh,
}: {
  schoolId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sessions: any[];
  onRefresh: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    sessions[0]?.id || null
  );
  const [generating, setGenerating] = useState(false);

  // Draft for new session
  const [newTitle, setNewTitle] = useState("");
  const [externalTool, setExternalTool] = useState("ChatGPT");
  const [generatedPrompt, setGeneratedPrompt] = useState("");
  const [rawResponse, setRawResponse] = useState("");
  const [personalObservations, setPersonalObservations] = useState("");
  const [finalConclusions, setFinalConclusions] = useState("");
  const [missingInfoIdentified, setMissingInfoIdentified] = useState("");
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>(
    []
  );

  // Quick recommendation input
  const [recText, setRecText] = useState("");
  const [recCategory, setRecCategory] = useState("Competition Fit");
  const [recSourceType, setRecSourceType] = useState<
    "AI_SUGGESTION" | "VERIFIED_FACT" | "USER_ASSUMPTION"
  >("AI_SUGGESTION");

  const activeSession = sessions.find((s) => s.id === selectedId) || null;

  const [editRawResponse, setEditRawResponse] = useState(
    activeSession?.rawResponse || ""
  );
  const [editObs, setEditObs] = useState(
    activeSession?.personalObservations || ""
  );
  const [editConclusions, setEditConclusions] = useState(
    activeSession?.finalConclusions || ""
  );
  const [editMissing, setEditMissing] = useState(
    activeSession?.missingInfoIdentified || ""
  );
  const [editRecs, setEditRecs] = useState<RecommendationItem[]>(() => {
    try {
      return JSON.parse(activeSession?.recommendationsJson || "[]");
    } catch {
      return [];
    }
  });

  const selectSession = (s: typeof activeSession) => {
    setSelectedId(s.id);
    setEditRawResponse(s.rawResponse || "");
    setEditObs(s.personalObservations || "");
    setEditConclusions(s.finalConclusions || "");
    setEditMissing(s.missingInfoIdentified || "");
    try {
      setEditRecs(JSON.parse(s.recommendationsJson || "[]"));
    } catch {
      setEditRecs([]);
    }
  };

  const handleGeneratePrompt = async () => {
    setGenerating(true);
    try {
      const res = await fetch(`/api/schools/${schoolId}/ai-sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ generateOnly: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not generate prompt");
        return;
      }
      setSelectedId(null);
      setGeneratedPrompt(data.generatedPrompt);
      setNewTitle(`AI Analysis #${sessions.length + 1}`);
      toast.success("Prompt compiled from school research + Competition KB.");
    } finally {
      setGenerating(false);
    }
  };

  const copyPrompt = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success("Prompt copied! Paste into ChatGPT, Gemini, or Claude.");
  };

  const handleCreateSession = async () => {
    if (!generatedPrompt.trim()) {
      toast.error("Click 'Generate AI Research Prompt' first.");
      return;
    }
    const res = await fetch(`/api/schools/${schoolId}/ai-sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle || `AI Analysis #${sessions.length + 1}`,
        externalTool,
        generatedPrompt,
        rawResponse,
        recommendationsJson: JSON.stringify(recommendations),
        personalObservations,
        finalConclusions,
        missingInfoIdentified,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      toast.success("AI session saved.");
      setGeneratedPrompt("");
      setRawResponse("");
      setPersonalObservations("");
      setFinalConclusions("");
      setMissingInfoIdentified("");
      setRecommendations([]);
      await onRefresh();
      selectSession(data.session);
    } else {
      toast.error(data.error || "Failed to save AI session");
    }
  };

  const handleUpdateSession = async () => {
    if (!activeSession) return;
    const res = await fetch(
      `/api/schools/${schoolId}/ai-sessions/${activeSession.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawResponse: editRawResponse,
          recommendationsJson: JSON.stringify(editRecs),
          personalObservations: editObs,
          finalConclusions: editConclusions,
          missingInfoIdentified: editMissing,
        }),
      }
    );
    if (res.ok) {
      toast.success("AI session updated.");
      onRefresh();
    } else {
      toast.error("Failed to update session.");
    }
  };

  const addRecItem = (isNew: boolean) => {
    if (!recText.trim()) return;
    const item: RecommendationItem = {
      id: `${Date.now()}`,
      text: recText.trim(),
      category: recCategory,
      sourceType: recSourceType,
    };
    if (isNew) {
      setRecommendations((prev) => [...prev, item]);
    } else {
      setEditRecs((prev) => [...prev, item]);
    }
    setRecText("");
  };

  const sourceTypeBadge = (t: RecommendationItem["sourceType"]) => {
    if (t === "VERIFIED_FACT") {
      return (
        <Badge variant="emerald">
          <CheckCircle2 className="h-2.5 w-2.5" /> Verified Fact
        </Badge>
      );
    }
    if (t === "USER_ASSUMPTION") {
      return (
        <Badge variant="amber">
          <HelpCircle className="h-2.5 w-2.5" /> User Assumption
        </Badge>
      );
    }
    return (
      <Badge variant="indigo">
        <Sparkles className="h-2.5 w-2.5" /> AI Suggestion
      </Badge>
    );
  };

  return (
    <div className="space-y-3">
      {/* Notice Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 px-3.5 py-2.5">
        <div className="text-xs text-slate-700 dark:text-zinc-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span>
            AI suggestions are <strong>hypotheses</strong>, not facts. Tag and
            verify insights before referencing them in pitches.
          </span>
        </div>
        <Button size="sm" onClick={handleGeneratePrompt} disabled={generating}>
          <Sparkles className="h-3.5 w-3.5" />
          {generating ? "Compiling..." : "Generate AI Research Prompt"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Session Sidebar */}
        <div className="lg:col-span-3 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold">
              AI Sessions ({sessions.length})
            </h3>
            {generatedPrompt && (
              <Badge variant="indigo">Drafting New</Badge>
            )}
          </div>
          {sessions.length === 0 && !generatedPrompt ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              Click &quot;Generate AI Research Prompt&quot; to begin your first external AI analysis.
            </p>
          ) : (
            <div className="space-y-1.5">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setGeneratedPrompt("");
                    selectSession(s);
                  }}
                  className={cn(
                    "w-full text-left rounded border p-2 text-xs transition-colors cursor-pointer",
                    selectedId === s.id && !generatedPrompt
                      ? "border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30"
                      : "border-slate-200 dark:border-zinc-800 hover:border-slate-300"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-medium truncate">{s.title}</span>
                    <Badge variant="neutral">{s.externalTool}</Badge>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {formatDateTime(s.createdAt)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Main Studio Area */}
        <div className="lg:col-span-9 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-4">
          {generatedPrompt ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-2 flex-1">
                  <Input
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Session Title"
                    className="max-w-xs"
                  />
                  <Select
                    value={externalTool}
                    onChange={(e) => setExternalTool(e.target.value)}
                    className="w-36"
                  >
                    <option value="ChatGPT">ChatGPT</option>
                    <option value="Gemini">Gemini</option>
                    <option value="Claude">Claude</option>
                    <option value="Other">Other AI</option>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyPrompt(generatedPrompt)}
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Prompt
                  </Button>
                  <Button size="sm" onClick={handleCreateSession}>
                    <Save className="h-3.5 w-3.5" /> Save AI Session
                  </Button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  1. Generated Prompt (School Research + Competition Catalogue)
                </label>
                <Textarea
                  value={generatedPrompt}
                  onChange={(e) => setGeneratedPrompt(e.target.value)}
                  className="min-h-[180px] font-mono text-[11px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  2. Paste Complete External AI Response
                </label>
                <Textarea
                  value={rawResponse}
                  onChange={(e) => setRawResponse(e.target.value)}
                  placeholder="Paste the complete analysis from ChatGPT, Gemini, or Claude here..."
                  className="min-h-[160px]"
                />
              </div>

              {/* Tagged Recommendations */}
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold">
                  3. Structured Takeaways (Separate Facts vs AI Suggestions vs Assumptions)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <Input
                    value={recText}
                    onChange={(e) => setRecText(e.target.value)}
                    placeholder="Add takeaway or recommendation..."
                    className="flex-1 min-w-[200px]"
                  />
                  <Select
                    value={recCategory}
                    onChange={(e) => setRecCategory(e.target.value)}
                    className="w-40"
                  >
                    <option value="Competition Fit">Competition Fit</option>
                    <option value="Outreach Strategy">Outreach Strategy</option>
                    <option value="Objection Handling">Objection Handling</option>
                    <option value="Decision Maker">Decision Maker</option>
                  </Select>
                  <Select
                    value={recSourceType}
                    onChange={(e) =>
                      setRecSourceType(
                        e.target.value as RecommendationItem["sourceType"]
                      )
                    }
                    className="w-40"
                  >
                    <option value="AI_SUGGESTION">AI Suggestion</option>
                    <option value="VERIFIED_FACT">Verified Fact</option>
                    <option value="USER_ASSUMPTION">User Assumption</option>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => addRecItem(true)}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>

                {recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-2 rounded border border-slate-200 dark:border-zinc-800 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {sourceTypeBadge(rec.sourceType)}
                      <Badge variant="neutral">{rec.category}</Badge>
                      <span className="truncate">{rec.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setRecommendations((prev) =>
                          prev.filter((x) => x.id !== rec.id)
                        )
                      }
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Personal Observations
                  </label>
                  <Textarea
                    value={personalObservations}
                    onChange={(e) => setPersonalObservations(e.target.value)}
                    placeholder="What resonated or needs validation?"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Final Conclusions
                  </label>
                  <Textarea
                    value={finalConclusions}
                    onChange={(e) => setFinalConclusions(e.target.value)}
                    placeholder="Decided competitions, angle & pitch strategy..."
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Missing Info Requiring Research
                  </label>
                  <Textarea
                    value={missingInfoIdentified}
                    onChange={(e) => setMissingInfoIdentified(e.target.value)}
                    placeholder="Gaps identified by AI to verify..."
                  />
                </div>
              </div>
            </>
          ) : activeSession ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-zinc-800">
                <div>
                  <h3 className="text-sm font-semibold">
                    {activeSession.title}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Tool: {activeSession.externalTool} • By{" "}
                    {activeSession.createdBy?.name} •{" "}
                    {formatDateTime(activeSession.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyPrompt(activeSession.generatedPrompt)}
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Prompt
                  </Button>
                  <Button size="sm" onClick={handleUpdateSession}>
                    <Save className="h-3.5 w-3.5" /> Save Changes
                  </Button>
                </div>
              </div>

              <details className="rounded border border-slate-200 dark:border-zinc-800 p-2.5 text-xs">
                <summary className="cursor-pointer font-medium text-slate-600 dark:text-zinc-300">
                  View Generated Prompt
                </summary>
                <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px] text-slate-500 max-h-60 overflow-y-auto">
                  {activeSession.generatedPrompt}
                </pre>
              </details>

              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  External AI Response
                </label>
                <Textarea
                  value={editRawResponse}
                  onChange={(e) => setEditRawResponse(e.target.value)}
                  className="min-h-[180px]"
                  placeholder="Paste AI output here..."
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-semibold">
                  Tagged Takeaways (Verified Fact vs AI Suggestion vs User Assumption)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <Input
                    value={recText}
                    onChange={(e) => setRecText(e.target.value)}
                    placeholder="Add recommendation or verified takeaway..."
                    className="flex-1 min-w-[200px]"
                  />
                  <Select
                    value={recCategory}
                    onChange={(e) => setRecCategory(e.target.value)}
                    className="w-40"
                  >
                    <option value="Competition Fit">Competition Fit</option>
                    <option value="Outreach Strategy">Outreach Strategy</option>
                    <option value="Objection Handling">Objection Handling</option>
                    <option value="Decision Maker">Decision Maker</option>
                  </Select>
                  <Select
                    value={recSourceType}
                    onChange={(e) =>
                      setRecSourceType(
                        e.target.value as RecommendationItem["sourceType"]
                      )
                    }
                    className="w-40"
                  >
                    <option value="AI_SUGGESTION">AI Suggestion</option>
                    <option value="VERIFIED_FACT">Verified Fact</option>
                    <option value="USER_ASSUMPTION">User Assumption</option>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => addRecItem(false)}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>

                {editRecs.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-2 rounded border border-slate-200 dark:border-zinc-800 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {sourceTypeBadge(rec.sourceType)}
                      <Badge variant="neutral">{rec.category}</Badge>
                      <span className="truncate">{rec.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEditRecs((prev) =>
                          prev.filter((x) => x.id !== rec.id)
                        )
                      }
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Personal Observations
                  </label>
                  <Textarea
                    value={editObs}
                    onChange={(e) => setEditObs(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Final Conclusions
                  </label>
                  <Textarea
                    value={editConclusions}
                    onChange={(e) => setEditConclusions(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Missing Information
                  </label>
                  <Textarea
                    value={editMissing}
                    onChange={(e) => setEditMissing(e.target.value)}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">
              Generate an AI Research Prompt above to run your first analysis session.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
