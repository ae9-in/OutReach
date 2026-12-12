"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { ShieldCheck, Send, Star, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

export function ReviewsTab({
  school,
  userRole,
  onRefresh,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  school: any;
  userRole: "ADMIN" | "USER";
  onRefresh: () => void;
}) {
  const pitches = school.pitches || [];
  const reviews = school.reviews || [];

  const [submitPitchId, setSubmitPitchId] = useState(pitches[0]?.id || "");
  const [submitNote, setSubmitNote] = useState("");

  // Admin review form
  const pendingReview = reviews.find(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (r: any) => r.decision === "PENDING"
  );
  const [decision, setDecision] = useState<"APPROVED" | "REVISION_REQUIRED">(
    "APPROVED"
  );
  const [qualityScore, setQualityScore] = useState(4);
  const [accuracyScore, setAccuracyScore] = useState(4);
  const [depthScore, setDepthScore] = useState(4);
  const [originalityScore, setOriginalityScore] = useState(4);
  const [personalisationScore, setPersonalisationScore] = useState(4);
  const [genericPitchFlag, setGenericPitchFlag] = useState(false);
  const [comments, setComments] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/schools/${school.id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pitchId: submitPitchId || null,
          comments: submitNote,
        }),
      });
      if (res.ok) {
        toast.success("Submitted for administrator quality & pitch review.");
        setSubmitNote("");
        onRefresh();
      } else {
        toast.error("Submission failed.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comments.trim()) {
      toast.error("Please enter review feedback comments.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/schools/${school.id}/reviews`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewId: pendingReview?.id,
          pitchId: pendingReview?.pitchId || submitPitchId || null,
          decision,
          qualityScore,
          accuracyScore,
          depthScore,
          originalityScore,
          personalisationScore,
          genericPitchFlag,
          comments,
        }),
      });
      if (res.ok) {
        toast.success(`Review recorded (${decision}).`);
        setComments("");
        onRefresh();
      } else {
        const d = await res.json();
        toast.error(d.error || "Review failed.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const ScoreSelect = ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: number;
    onChange: (n: number) => void;
  }) => (
    <div>
      <label className="block text-[11px] font-medium mb-1">{label}</label>
      <Select
        value={String(value)}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        <option value="5">5 — Exceptional</option>
        <option value="4">4 — Strong</option>
        <option value="3">3 — Satisfactory</option>
        <option value="2">2 — Needs Depth</option>
        <option value="1">1 — Insufficient</option>
      </Select>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
      <div className="lg:col-span-5 space-y-3">
        {/* User Submission Card */}
        <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-3">
          <h3 className="text-xs font-semibold flex items-center gap-1.5">
            <Send className="h-3.5 w-3.5 text-indigo-500" />
            Submit Research & Pitch for Review
          </h3>
          <form onSubmit={handleUserSubmit} className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Pitch to Review
              </label>
              <Select
                value={submitPitchId}
                onChange={(e) => setSubmitPitchId(e.target.value)}
              >
                <option value="">Research Only (No Pitch Selected)</option>
                {pitches.map(
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  (p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.title} (v{p.versionNumber})
                    </option>
                  )
                )}
              </Select>
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Submission Note
              </label>
              <Textarea
                value={submitNote}
                onChange={(e) => setSubmitNote(e.target.value)}
                placeholder="Highlight verified evidence or questions for the reviewer..."
              />
            </div>
            <Button type="submit" size="sm" disabled={submitting}>
              Submit for Review
            </Button>
          </form>
        </div>

        {/* Admin Evaluation Form */}
        {userRole === "ADMIN" && (
          <div className="rounded-md border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-[#12151c] p-4 space-y-3">
            <h3 className="text-xs font-semibold flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              Administrator Quality Evaluation
            </h3>
            <form onSubmit={handleAdminEvaluate} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <ScoreSelect
                  label="Research Quality (1-5)"
                  value={qualityScore}
                  onChange={setQualityScore}
                />
                <ScoreSelect
                  label="Accuracy & Evidence (1-5)"
                  value={accuracyScore}
                  onChange={setAccuracyScore}
                />
                <ScoreSelect
                  label="Research Depth (1-5)"
                  value={depthScore}
                  onChange={setDepthScore}
                />
                <ScoreSelect
                  label="Originality (1-5)"
                  value={originalityScore}
                  onChange={setOriginalityScore}
                />
                <ScoreSelect
                  label="Pitch Personalisation (1-5)"
                  value={personalisationScore}
                  onChange={setPersonalisationScore}
                />
                <div>
                  <label className="block text-[11px] font-medium mb-1">
                    Review Decision
                  </label>
                  <Select
                    value={decision}
                    onChange={(e) =>
                      setDecision(
                        e.target.value as "APPROVED" | "REVISION_REQUIRED"
                      )
                    }
                  >
                    <option value="APPROVED">Approve (Ready for Outreach)</option>
                    <option value="REVISION_REQUIRED">Request Revision</option>
                  </Select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={genericPitchFlag}
                  onChange={(e) => setGenericPitchFlag(e.target.checked)}
                />
                <span className="text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Flag pitch as generic / lacks school-specific research
                </span>
              </label>

              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Reviewer Feedback *
                </label>
                <Textarea
                  required
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Provide specific feedback on research accuracy, competition fit, and pitch personalisation..."
                />
              </div>
              <Button type="submit" size="sm" disabled={submitting}>
                Submit Review Decision
              </Button>
            </form>
          </div>
        )}
      </div>

      {/* Submission & Review History */}
      <div className="lg:col-span-7 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-3">
        <h3 className="text-xs font-semibold">
          Submission & Review History ({reviews.length})
        </h3>
        {reviews.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">
            No review submissions yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {reviews.map(
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              (r: any) => (
                <div
                  key={r.id}
                  className="rounded border border-slate-200 dark:border-zinc-800 p-3 text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          r.decision === "APPROVED"
                            ? "emerald"
                            : r.decision === "REVISION_REQUIRED"
                            ? "rose"
                            : "amber"
                        }
                      >
                        {r.decision}
                      </Badge>
                      {r.overallRating && (
                        <span className="inline-flex items-center gap-1 font-semibold font-mono">
                          <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                          {r.overallRating}/5
                        </span>
                      )}
                      {r.genericPitchFlag && (
                        <Badge variant="rose">Generic Pitch Flagged</Badge>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(r.reviewedAt || r.createdAt)}
                    </span>
                  </div>

                  {r.overallRating && (
                    <div className="grid grid-cols-5 gap-1.5 text-[10px] text-slate-500 bg-slate-50 dark:bg-zinc-900 rounded p-2">
                      <span>Quality: {r.qualityScore}/5</span>
                      <span>Accuracy: {r.accuracyScore}/5</span>
                      <span>Depth: {r.depthScore}/5</span>
                      <span>Originality: {r.originalityScore}/5</span>
                      <span>Personalisation: {r.personalisationScore}/5</span>
                    </div>
                  )}

                  {r.comments && (
                    <p className="text-slate-700 dark:text-zinc-200">
                      {r.comments}
                    </p>
                  )}

                  <p className="text-[11px] text-slate-400">
                    Submitted by {r.submittedBy?.name}
                    {r.reviewer ? ` • Reviewed by ${r.reviewer.name}` : ""}
                    {r.pitch ? ` • Pitch: ${r.pitch.title}` : ""}
                  </p>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
