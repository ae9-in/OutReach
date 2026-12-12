"use client";

import React, { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  Plus,
  Copy,
  AlertTriangle,
  CheckCircle2,
  Save,
  History,
  Send,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { RichTextEditor } from "@/components/rich-text-editor";
import { PITCH_TYPES } from "@/lib/constants";
import { cn, formatDateTime } from "@/lib/utils";

export function PitchStudioTab({
  school,
  onRefresh,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  school: any;
  onRefresh: () => void;
}) {
  const pitches = school.pitches || [];
  const [selectedPitchId, setSelectedPitchId] = useState<string | null>(
    pitches[0]?.id || null
  );
  const [creatingNew, setCreatingNew] = useState(pitches.length === 0);

  const activePitch = pitches.find((p: { id: string }) => p.id === selectedPitchId);

  const [title, setTitle] = useState(
    activePitch?.title || `${school.name} — Principal Outreach Email`
  );
  const [pitchType, setPitchType] = useState(activePitch?.pitchType || "EMAIL");
  const [personalisedOpening, setPersonalisedOpening] = useState(
    activePitch?.personalisedOpening || ""
  );
  const [organisationIntro, setOrganisationIntro] = useState(
    activePitch?.organisationIntro || ""
  );
  const [whyThisSchool, setWhyThisSchool] = useState(
    activePitch?.whyThisSchool || ""
  );
  const [philosophyAlignment, setPhilosophyAlignment] = useState(
    activePitch?.philosophyAlignment || ""
  );
  const [studentAndSchoolBenefits, setStudentAndSchoolBenefits] = useState(
    activePitch?.studentAndSchoolBenefits || ""
  );
  const [proposedCollaboration, setProposedCollaboration] = useState(
    activePitch?.proposedCollaboration || ""
  );
  const [objectionsAndResponses, setObjectionsAndResponses] = useState(
    activePitch?.objectionsAndResponses || ""
  );
  const [callToAction, setCallToAction] = useState(
    activePitch?.callToAction || ""
  );
  const [fullContentHtml, setFullContentHtml] = useState(
    activePitch?.fullContentHtml || ""
  );
  const [showVersions, setShowVersions] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync editor state when switching pitches
  const loadPitchIntoForm = (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    p: any
  ) => {
    setCreatingNew(false);
    setSelectedPitchId(p.id);
    setTitle(p.title);
    setPitchType(p.pitchType);
    setPersonalisedOpening(p.personalisedOpening || "");
    setOrganisationIntro(p.organisationIntro || "");
    setWhyThisSchool(p.whyThisSchool || "");
    setPhilosophyAlignment(p.philosophyAlignment || "");
    setStudentAndSchoolBenefits(p.studentAndSchoolBenefits || "");
    setProposedCollaboration(p.proposedCollaboration || "");
    setObjectionsAndResponses(p.objectionsAndResponses || "");
    setCallToAction(p.callToAction || "");
    setFullContentHtml(p.fullContentHtml || "");
  };

  const startNewPitch = () => {
    setCreatingNew(true);
    setSelectedPitchId(null);
    setTitle(`${school.name} — New Pitch`);
    setPitchType("EMAIL");
    setPersonalisedOpening("");
    setOrganisationIntro("");
    setWhyThisSchool("");
    setPhilosophyAlignment("");
    setStudentAndSchoolBenefits("");
    setProposedCollaboration("");
    setObjectionsAndResponses("");
    setCallToAction("");
    setFullContentHtml("");
  };

  // Debounced auto-save for existing pitch
  const firstMount = useRef(true);
  useEffect(() => {
    if (creatingNew || !selectedPitchId) return;
    if (firstMount.current) {
      firstMount.current = false;
      return;
    }
    const timer = setTimeout(async () => {
      setSaving(true);
      try {
        await fetch(`/api/schools/${school.id}/pitches/${selectedPitchId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            pitchType,
            personalisedOpening,
            organisationIntro,
            whyThisSchool,
            philosophyAlignment,
            studentAndSchoolBenefits,
            proposedCollaboration,
            objectionsAndResponses,
            callToAction,
            fullContentHtml,
          }),
        });
      } finally {
        setSaving(false);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [
    creatingNew,
    selectedPitchId,
    school.id,
    title,
    pitchType,
    personalisedOpening,
    organisationIntro,
    whyThisSchool,
    philosophyAlignment,
    studentAndSchoolBenefits,
    proposedCollaboration,
    objectionsAndResponses,
    callToAction,
    fullContentHtml,
  ]);

  const handleSave = async (saveSnapshot = false) => {
    setSaving(true);
    try {
      if (creatingNew || !selectedPitchId) {
        const res = await fetch(`/api/schools/${school.id}/pitches`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            pitchType,
            personalisedOpening,
            organisationIntro,
            whyThisSchool,
            philosophyAlignment,
            studentAndSchoolBenefits,
            proposedCollaboration,
            objectionsAndResponses,
            callToAction,
            fullContentHtml,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          toast.success("Pitch saved.");
          await onRefresh();
          loadPitchIntoForm(data.pitch);
        } else {
          toast.error(data.error || "Could not create pitch");
        }
      } else {
        const res = await fetch(
          `/api/schools/${school.id}/pitches/${selectedPitchId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title,
              pitchType,
              personalisedOpening,
              organisationIntro,
              whyThisSchool,
              philosophyAlignment,
              studentAndSchoolBenefits,
              proposedCollaboration,
              objectionsAndResponses,
              callToAction,
              fullContentHtml,
              saveSnapshot,
            }),
          }
        );
        if (res.ok) {
          toast.success(
            saveSnapshot ? "New pitch version saved." : "Pitch saved."
          );
          onRefresh();
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const copyCompiledPitch = async () => {
    const sections = [
      personalisedOpening,
      organisationIntro,
      whyThisSchool,
      philosophyAlignment,
      studentAndSchoolBenefits,
      proposedCollaboration,
      callToAction,
    ]
      .filter((s) => s?.trim())
      .join("\n\n");
    const htmlPlain = fullContentHtml
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const text = sections || htmlPlain;
    await navigator.clipboard.writeText(text);
    toast.success("Pitch copied to clipboard.");
  };

  const submitForReview = async () => {
    if (!selectedPitchId) {
      toast.error("Save the pitch first.");
      return;
    }
    const res = await fetch(`/api/schools/${school.id}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pitchId: selectedPitchId,
        comments: `Submitted "${title}" for review.`,
      }),
    });
    if (res.ok) {
      toast.success("Submitted to Administrators for review.");
      onRefresh();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
      {/* LEFT PANE: Research & AI Reference Side-by-Side */}
      <div className="lg:col-span-4 space-y-3">
        {/* Saved Pitches List */}
        <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold">
              Pitch Versions ({pitches.length})
            </h3>
            <Button size="sm" variant="outline" onClick={startNewPitch}>
              <Plus className="h-3 w-3" /> New Pitch
            </Button>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {pitches.map(
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              (p: any) => (
                <div
                  key={p.id}
                  onClick={() => loadPitchIntoForm(p)}
                  className={cn(
                    "rounded border p-2 text-xs cursor-pointer transition-colors",
                    selectedPitchId === p.id && !creatingNew
                      ? "border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30"
                      : "border-slate-200 dark:border-zinc-800 hover:border-slate-300"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-medium truncate">{p.title}</span>
                    <Badge variant="neutral">v{p.versionNumber}</Badge>
                  </div>
                  <div className="flex items-center justify-between mt-1 text-[10px]">
                    <span className="text-slate-400">
                      {PITCH_TYPES.find((t) => t.value === p.pitchType)?.label ||
                        p.pitchType}
                    </span>
                    {p.isGenericFlagged ? (
                      <Badge variant="rose">Generic Flag</Badge>
                    ) : (
                      <Badge variant="emerald">Personalised</Badge>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        </div>

        {/* Research Reference Pane */}
        <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 space-y-2.5 text-xs">
          <h3 className="text-xs font-semibold border-b border-slate-100 dark:border-zinc-800 pb-1.5">
            School Research Reference
          </h3>
          <div>
            <p className="text-[10px] font-semibold uppercase text-slate-400">
              Key Findings
            </p>
            <p className="text-[11px] text-slate-600 dark:text-zinc-300 mt-0.5">
              {school.research?.keyFindings || "No key findings summarised yet."}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase text-slate-400">
              Philosophy & Uniqueness
            </p>
            <p className="text-[11px] text-slate-600 dark:text-zinc-300 mt-0.5">
              {school.research?.uniqueCharacteristics ||
                school.research?.educationalPhilosophy ||
                "Unknown"}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase text-slate-400">
              Achievements & Events to Reference
            </p>
            <p className="text-[11px] text-slate-600 dark:text-zinc-300 mt-0.5">
              {school.research?.academicAchievements ||
                school.research?.recentEvents ||
                "Unknown"}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase text-slate-400">
              Mapped Competitions
            </p>
            {(school.competitions || []).length === 0 ? (
              <p className="text-[11px] text-slate-400 mt-0.5">
                No competitions linked yet.
              </p>
            ) : (
              <ul className="mt-1 space-y-1">
                {school.competitions.map(
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  (sc: any) => (
                    <li
                      key={sc.id}
                      className="rounded bg-slate-50 dark:bg-zinc-900 p-1.5 text-[11px]"
                    >
                      <span className="font-medium">{sc.competition.name}</span>
                      <p className="text-slate-400 mt-0.5">
                        {sc.relevanceReason}
                      </p>
                    </li>
                  )
                )}
              </ul>
            )}
          </div>
          {school.aiSessions?.[0]?.finalConclusions && (
            <div>
              <p className="text-[10px] font-semibold uppercase text-slate-400">
                AI Analysis Conclusion
              </p>
              <p className="text-[11px] text-slate-600 dark:text-zinc-300 mt-0.5">
                {school.aiSessions[0].finalConclusions}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT PANE: Dedicated Pitch Studio Editor */}
      <div className="lg:col-span-8 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-3">
        {activePitch?.isGenericFlagged && !creatingNew && (
          <div className="rounded border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Generic Pitch Warning</p>
              <p className="text-[11px]">{activePitch.genericFlagReason}</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Pitch title"
              className="max-w-xs font-medium"
            />
            <Select
              value={pitchType}
              onChange={(e) => setPitchType(e.target.value)}
              className="w-56"
            >
              {PITCH_TYPES.map((pt) => (
                <option key={pt.value} value={pt.value}>
                  {pt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {saving && (
              <span className="text-[11px] text-slate-400">Autosaving...</span>
            )}
            <Button size="sm" variant="outline" onClick={copyCompiledPitch}>
              <Copy className="h-3.5 w-3.5" /> Copy
            </Button>
            {!creatingNew && selectedPitchId && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowVersions((v) => !v)}
                >
                  <History className="h-3.5 w-3.5" /> Versions
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleSave(true)}
                >
                  Save Version
                </Button>
              </>
            )}
            <Button size="sm" onClick={() => handleSave(false)}>
              <Save className="h-3.5 w-3.5" /> Save Pitch
            </Button>
            {!creatingNew && selectedPitchId && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={submitForReview}
                >
                  <Send className="h-3.5 w-3.5" /> Submit for Review
                </Button>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(
                      `/api/schools/${school.id}/pitches/${selectedPitchId}`,
                      { method: "DELETE" }
                    );
                    toast.success("Pitch deleted.");
                    startNewPitch();
                    onRefresh();
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {showVersions && activePitch?.versions?.length > 0 && (
          <div className="rounded border border-slate-200 dark:border-zinc-800 p-2.5 text-xs space-y-1.5">
            <p className="font-semibold">Version History</p>
            {activePitch.versions.map(
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              (v: any) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between text-[11px] border-b border-slate-100 dark:border-zinc-800 pb-1 last:border-0"
                >
                  <span>
                    Version {v.versionNumber} — {formatDateTime(v.createdAt)}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const snap = JSON.parse(v.snapshotJson);
                      setPersonalisedOpening(snap.personalisedOpening || "");
                      setOrganisationIntro(snap.organisationIntro || "");
                      setWhyThisSchool(snap.whyThisSchool || "");
                      setPhilosophyAlignment(snap.philosophyAlignment || "");
                      setStudentAndSchoolBenefits(
                        snap.studentAndSchoolBenefits || ""
                      );
                      setProposedCollaboration(snap.proposedCollaboration || "");
                      setObjectionsAndResponses(
                        snap.objectionsAndResponses || ""
                      );
                      setCallToAction(snap.callToAction || "");
                      setFullContentHtml(snap.fullContentHtml || "");
                      toast.success(`Restored v${v.versionNumber}`);
                    }}
                  >
                    Load
                  </Button>
                </div>
              )
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold mb-1">
              1. Personalised Opening (Reference School Achievements/Initiatives) *
            </label>
            <Textarea
              value={personalisedOpening}
              onChange={(e) => setPersonalisedOpening(e.target.value)}
              placeholder={`e.g. Congratulations to ${school.name} on your recent STEM exhibition / Olympiad honours...`}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">
              2. Introduction to Our Organisation & Competitions
            </label>
            <Textarea
              value={organisationIntro}
              onChange={(e) => setOrganisationIntro(e.target.value)}
              placeholder="Brief credible intro tailored to the school's level..."
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">
              3. Why This Particular School *
            </label>
            <Textarea
              value={whyThisSchool}
              onChange={(e) => setWhyThisSchool(e.target.value)}
              placeholder="Specific reason for approaching this institution..."
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">
              4. Alignment with School&apos;s Educational Philosophy
            </label>
            <Textarea
              value={philosophyAlignment}
              onChange={(e) => setPhilosophyAlignment(e.target.value)}
              placeholder="How our competition pedagogy reinforces their mission..."
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">
              5. Specific Benefits for Students & Institution
            </label>
            <Textarea
              value={studentAndSchoolBenefits}
              onChange={(e) => setStudentAndSchoolBenefits(e.target.value)}
              placeholder="Skill development, national benchmarking, institutional visibility..."
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">
              6. Proposed Collaboration Model
            </label>
            <Textarea
              value={proposedCollaboration}
              onChange={(e) => setProposedCollaboration(e.target.value)}
              placeholder="Suggested competitions, target grades, timeline & support..."
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">
              7. Anticipated Objections & Responses
            </label>
            <Textarea
              value={objectionsAndResponses}
              onChange={(e) => setObjectionsAndResponses(e.target.value)}
              placeholder="Address exam schedules, coordinator workload, fees..."
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">
              8. Clear Call to Action
            </label>
            <Textarea
              value={callToAction}
              onChange={(e) => setCallToAction(e.target.value)}
              placeholder="e.g. Request a 15-minute briefing with the Principal next Tuesday..."
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold mb-1">
            Full Formatted Pitch / Script (Rich Editor)
          </label>
          <RichTextEditor
            content={fullContentHtml}
            onChange={setFullContentHtml}
            placeholder="Compose the polished email, call script, WhatsApp message, or meeting deck notes..."
            className="min-h-[260px]"
          />
        </div>
      </div>
    </div>
  );
}
