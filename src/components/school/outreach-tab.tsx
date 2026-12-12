"use client";

import React, { useState, useRef } from "react";
import { toast } from "sonner";
import {
  PhoneCall,
  Plus,
  CheckCircle2,
  Paperclip,
  ExternalLink,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { OUTREACH_CHANNELS, SCHOOL_STATUSES } from "@/lib/constants";
import { formatDate, formatDateTime, formatBytes } from "@/lib/utils";

export function OutreachTab({
  school,
  requireApproval,
  userRole,
  onRefresh,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  school: any;
  requireApproval: boolean;
  userRole: "ADMIN" | "USER";
  onRefresh: () => void;
}) {
  const [contactId, setContactId] = useState(school.contacts?.[0]?.id || "");
  const [contactName, setContactName] = useState(
    school.contacts?.[0]?.name || ""
  );
  const [channel, setChannel] = useState("CALL");
  const [pitchId, setPitchId] = useState(school.pitches?.[0]?.id || "");
  const [competitionId, setCompetitionId] = useState(
    school.competitions?.[0]?.competitionId || ""
  );
  const [summary, setSummary] = useState("");
  const [schoolResponse, setSchoolResponse] = useState("");
  const [objections, setObjections] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [newStatus, setNewStatus] = useState("Contacted");
  const [attachmentFileId, setAttachmentFileId] = useState<string | null>(null);
  const [attachmentName, setAttachmentName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const hasApprovedReview = (school.reviews || []).some(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (r: any) => r.decision === "APPROVED"
  );
  const isBlockedByGate =
    requireApproval &&
    userRole !== "ADMIN" &&
    !hasApprovedReview &&
    school.status !== "Ready for Outreach";

  const handleUploadAttachment = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("schoolId", school.id);
    fd.append("category", "OUTREACH_ATTACHMENT");
    const res = await fetch("/api/files", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      setAttachmentFileId(data.file.id);
      setAttachmentName(data.file.originalName);
      toast.success("Attachment uploaded.");
    } else {
      toast.error(data.error || "Upload failed");
    }
  };

  const handleLogOutreach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !summary.trim()) {
      toast.error("Contact person and conversation summary are required.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/schools/${school.id}/outreach`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: contactId || null,
          contactName,
          channel,
          pitchId: pitchId || null,
          competitionId: competitionId || null,
          summary,
          schoolResponse,
          objectionsAndRequirements: objections,
          nextAction,
          followUpDate: followUpDate || null,
          attachmentFileId,
          newStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to log outreach");
        return;
      }
      toast.success("Outreach activity logged.");
      setSummary("");
      setSchoolResponse("");
      setObjections("");
      setNextAction("");
      setFollowUpDate("");
      setAttachmentFileId(null);
      setAttachmentName("");
      onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  const toggleFollowUpComplete = async (logId: string, done: boolean) => {
    const res = await fetch(`/api/schools/${school.id}/outreach/${logId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ followUpCompleted: done }),
    });
    if (res.ok) {
      toast.success(done ? "Follow-up marked complete." : "Follow-up reopened.");
      onRefresh();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
      {/* Log Outreach Form */}
      <div className="lg:col-span-5 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-3">
        <h3 className="text-xs font-semibold flex items-center gap-1.5">
          <PhoneCall className="h-3.5 w-3.5 text-indigo-500" />
          Log Outreach Activity
        </h3>

        {isBlockedByGate && (
          <div className="rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-2.5 text-xs text-amber-800 dark:text-amber-300">
            Administrator approval before outreach is enabled in Settings.
            Submit this school&apos;s research & pitch in the{" "}
            <strong>Reviews & Audit</strong> tab first.
          </div>
        )}

        <form onSubmit={handleLogOutreach} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Saved Contact
              </label>
              <Select
                value={contactId}
                onChange={(e) => {
                  setContactId(e.target.value);
                  const found = school.contacts?.find(
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    (c: any) => c.id === e.target.value
                  );
                  if (found) setContactName(found.name);
                }}
              >
                <option value="">Custom / Manual</option>
                {(school.contacts || []).map(
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  (c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.designation})
                    </option>
                  )
                )}
              </Select>
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Contact Name *
              </label>
              <Input
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Dr. Meera Nair"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Channel *
              </label>
              <Select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
              >
                {OUTREACH_CHANNELS.map((ch) => (
                  <option key={ch.value} value={ch.value}>
                    {ch.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Update School Status
              </label>
              <Select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
              >
                {SCHOOL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Pitch Used
              </label>
              <Select
                value={pitchId}
                onChange={(e) => setPitchId(e.target.value)}
              >
                <option value="">None / Ad-hoc</option>
                {(school.pitches || []).map(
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
                Competition Discussed
              </label>
              <Select
                value={competitionId}
                onChange={(e) => setCompetitionId(e.target.value)}
              >
                <option value="">General Portfolio</option>
                {(school.competitions || []).map(
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  (sc: any) => (
                    <option key={sc.competition.id} value={sc.competition.id}>
                      {sc.competition.name}
                    </option>
                  )
                )}
              </Select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium mb-1">
              Conversation Summary *
            </label>
            <Textarea
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Key points discussed, tone, and outcomes..."
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium mb-1">
              School&apos;s Response
            </label>
            <Textarea
              value={schoolResponse}
              onChange={(e) => setSchoolResponse(e.target.value)}
              placeholder="How did the school react?"
              className="min-h-[54px]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium mb-1">
              Objections & Requirements
            </label>
            <Textarea
              value={objections}
              onChange={(e) => setObjections(e.target.value)}
              placeholder="Any scheduling, fee, or circular requirements..."
              className="min-h-[54px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Next Action
              </label>
              <Input
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="Send brochure & circular"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Follow-up Date
              </label>
              <Input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              <Paperclip className="h-3 w-3" />
              {attachmentName || "Attach screenshot / email PDF"}
            </button>
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadAttachment(f);
                e.target.value = "";
              }}
            />
            <Button
              type="submit"
              size="sm"
              disabled={submitting || isBlockedByGate}
            >
              <Plus className="h-3.5 w-3.5" />
              {submitting ? "Logging..." : "Log Activity"}
            </Button>
          </div>
        </form>
      </div>

      {/* Communication History Timeline */}
      <div className="lg:col-span-7 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-3">
        <h3 className="text-xs font-semibold">
          Communication History ({school.outreachLogs?.length || 0})
        </h3>
        {(school.outreachLogs || []).length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">
            No outreach interactions logged yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {school.outreachLogs.map(
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              (log: any) => {
                const isOverdue =
                  !log.followUpCompleted &&
                  log.followUpDate &&
                  new Date(log.followUpDate) < new Date();
                return (
                  <div
                    key={log.id}
                    className="rounded border border-slate-200 dark:border-zinc-800 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="indigo">{log.channel}</Badge>
                        <span className="font-semibold">{log.contactName}</span>
                        {log.competition && (
                          <Badge variant="neutral">
                            {log.competition.name}
                          </Badge>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(log.occurredAt)} • {log.createdBy?.name}
                      </span>
                    </div>

                    <p className="text-slate-700 dark:text-zinc-200">
                      {log.summary}
                    </p>

                    {log.schoolResponse && (
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                        <strong>Response:</strong> {log.schoolResponse}
                      </p>
                    )}
                    {log.objectionsAndRequirements && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300">
                        <strong>Objections/Requirements:</strong>{" "}
                        {log.objectionsAndRequirements}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-zinc-800">
                      <div className="flex items-center gap-2 text-[11px]">
                        {log.followUpDate && (
                          <span
                            className={
                              log.followUpCompleted
                                ? "text-emerald-600 line-through"
                                : isOverdue
                                ? "text-rose-600 font-medium"
                                : "text-amber-600 font-medium"
                            }
                          >
                            <Clock className="h-3 w-3 inline mr-1" />
                            Follow-up: {formatDate(log.followUpDate)}
                          </span>
                        )}
                        {log.nextAction && (
                          <span className="text-slate-500">
                            • Next: {log.nextAction}
                          </span>
                        )}
                        {log.attachmentFile && (
                          <a
                            href={`/api/files/${log.attachmentFile.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-indigo-600 hover:underline inline-flex items-center gap-1"
                          >
                            {log.attachmentFile.originalName} (
                            {formatBytes(log.attachmentFile.sizeBytes)})
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>

                      {log.followUpDate && (
                        <Button
                          size="sm"
                          variant={
                            log.followUpCompleted ? "outline" : "secondary"
                          }
                          onClick={() =>
                            toggleFollowUpComplete(
                              log.id,
                              !log.followUpCompleted
                            )
                          }
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {log.followUpCompleted
                            ? "Completed"
                            : "Mark Follow-up Done"}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}
      </div>
    </div>
  );
}
