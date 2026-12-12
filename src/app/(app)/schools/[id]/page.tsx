"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  BookOpen,
  Sparkles,
  Trophy,
  FileText,
  PhoneCall,
  ShieldCheck,
  Plus,
  Trash2,
  ExternalLink,
  GitBranch,
  Save,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { AIStudioTab } from "@/components/school/ai-studio-tab";
import { PitchStudioTab } from "@/components/school/pitch-studio-tab";
import { OutreachTab } from "@/components/school/outreach-tab";
import { ReviewsTab } from "@/components/school/reviews-tab";
import {
  AUTHORITY_LEVELS,
  EDUCATION_BOARDS,
  ROLE_CATEGORIES,
  SCHOOL_STATUSES,
} from "@/lib/constants";
import { cn, formatDateTime } from "@/lib/utils";

export default function SchoolProfile360Page() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const sp = useSearchParams();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [school, setSchool] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [competitionsCatalog, setCompetitionsCatalog] = useState<any[]>([]);
  const [userRole, setUserRole] = useState<"ADMIN" | "USER">("USER");
  const [requireApproval, setRequireApproval] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [teamUsers, setTeamUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const initialTab = sp.get("tab") || "overview";
  const [activeTab, setActiveTab] = useState(initialTab);

  // Editable General Info
  const [genForm, setGenForm] = useState<Record<string, string>>({});
  const [savingGen, setSavingGen] = useState(false);

  // Add Contact Modal
  const [contactModal, setContactModal] = useState(false);
  const [cForm, setCForm] = useState({
    name: "",
    designation: "",
    roleCategory: "Principal",
    phone: "",
    email: "",
    authorityLevel: "Final Decision Maker",
    infoSource: "",
    notes: "",
    isPrimary: false,
  });

  // Link Competition Form
  const [compId, setCompId] = useState("");
  const [compReason, setCompReason] = useState("");
  const [compGrades, setCompGrades] = useState("");
  const [compEst, setCompEst] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [sRes, meRes, cRes] = await Promise.all([
        fetch(`/api/schools/${id}`),
        fetch("/api/auth/me"),
        fetch("/api/competitions"),
      ]);
      if (!sRes.ok) {
        const err = await sRes.json().catch(() => ({}));
        toast.error(err.error || "Unable to access school record.");
        router.push("/schools");
        return;
      }
      const sData = await sRes.json();
      const meData = await meRes.json();
      const cData = await cRes.json();

      const sc = sData.school;
      setSchool(sc);
      setCompetitionsCatalog(cData.competitions || []);
      if (cData.competitions?.[0] && !compId) {
        setCompId(cData.competitions[0].id);
      }

      setUserRole(meData.user?.role || "USER");
      setRequireApproval(
        Boolean(meData.settings?.requireAdminApprovalForOutreach)
      );

      if (meData.user?.role === "ADMIN") {
        fetch("/api/admin/users")
          .then((r) => r.json())
          .then((d) => setTeamUsers(d.users || []));
      }

      setGenForm({
        name: sc.name || "",
        website: sc.website || "",
        address: sc.address || "",
        city: sc.city || "",
        state: sc.state || "",
        pincode: sc.pincode || "",
        phone: sc.phone || "",
        email: sc.email || "",
        educationBoard: sc.educationBoard || "Unknown",
        curriculum: sc.curriculum || "",
        gradesOffered: sc.gradesOffered || "",
        yearEstablished: sc.yearEstablished ? String(sc.yearEstablished) : "",
        studentStrength: sc.studentStrength ? String(sc.studentStrength) : "",
        branchCount: sc.branchCount ? String(sc.branchCount) : "1",
        schoolCategory: sc.schoolCategory || "",
        schoolGroup: sc.schoolGroup || "",
        managementType: sc.managementType || "",
        parentOrganisation: sc.parentOrganisation || "",
        academicCalendar: sc.academicCalendar || "",
        suitablePeriods: sc.suitablePeriods || "",
        branchLabel: sc.branchLabel || "",
        priority: sc.priority || "MEDIUM",
      });
    } finally {
      setLoading(false);
    }
  }, [id, router, compId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGen(true);
    try {
      const res = await fetch(`/api/schools/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...genForm,
          yearEstablished: genForm.yearEstablished
            ? Number(genForm.yearEstablished)
            : null,
          studentStrength: genForm.studentStrength
            ? Number(genForm.studentStrength)
            : null,
          branchCount: genForm.branchCount ? Number(genForm.branchCount) : 1,
        }),
      });
      if (res.ok) {
        toast.success("General school profile updated.");
        loadData();
      } else {
        const d = await res.json();
        toast.error(d.error || "Update failed.");
      }
    } finally {
      setSavingGen(false);
    }
  };

  const handleStatusChange = async (nextStatus: string) => {
    const res = await fetch(`/api/schools/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        statusReason: `Updated status to ${nextStatus}`,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(`Status updated to ${nextStatus}`);
      loadData();
    } else {
      toast.error(d.error || "Could not update status");
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/schools/${id}/contacts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cForm),
    });
    if (res.ok) {
      toast.success("Contact added.");
      setContactModal(false);
      setCForm({
        name: "",
        designation: "",
        roleCategory: "Principal",
        phone: "",
        email: "",
        authorityLevel: "Final Decision Maker",
        infoSource: "",
        notes: "",
        isPrimary: false,
      });
      loadData();
    } else {
      toast.error("Failed to add contact.");
    }
  };

  const handleLinkCompetition = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/schools/${id}/competitions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        competitionId: compId,
        relevanceReason: compReason,
        targetGrades: compGrades || null,
        estimatedParticipants: compEst ? Number(compEst) : null,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success("Competition opportunity mapped.");
      setCompReason("");
      setCompGrades("");
      setCompEst("");
      loadData();
    } else {
      toast.error(d.error || "Failed to link competition.");
    }
  };

  const handleSoftDelete = async () => {
    if (!confirm(`Move "${school.name}" to Trash?`)) return;
    const res = await fetch(`/api/schools/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("School moved to Trash.");
      router.push("/schools");
    }
  };

  if (loading || !school) {
    return <div className="p-6 text-xs text-slate-400">Loading 360° profile...</div>;
  }

  const workflowStages = [
    { label: "Add School", done: true },
    {
      label: "In-Depth Research",
      done: (school.researchScore || 0) >= 35,
    },
    {
      label: "AI Analysis",
      done: (school.aiSessions?.length || 0) > 0,
    },
    {
      label: "Competitions",
      done: (school.competitions?.length || 0) > 0,
    },
    {
      label: "Customised Pitch",
      done: (school.pitches?.length || 0) > 0,
    },
    {
      label: "Outreach & Follow-up",
      done: (school.outreachLogs?.length || 0) > 0,
    },
    {
      label: "Collaboration",
      done: school.status === "Collaboration Confirmed",
    },
  ];

  const tabs = [
    { id: "overview", label: "360° Profile & Contacts", icon: BookOpen },
    {
      id: "ai",
      label: `AI Research (${school.aiSessions?.length || 0})`,
      icon: Sparkles,
    },
    {
      id: "competitions",
      label: `Competitions (${school.competitions?.length || 0})`,
      icon: Trophy,
    },
    {
      id: "pitch",
      label: `Pitch Studio (${school.pitches?.length || 0})`,
      icon: FileText,
    },
    {
      id: "outreach",
      label: `Outreach (${school.outreachLogs?.length || 0})`,
      icon: PhoneCall,
    },
    {
      id: "reviews",
      label: `Reviews (${school.reviews?.length || 0})`,
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="space-y-3 max-w-[1440px] mx-auto">
      {/* Header Bar */}
      <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3.5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/schools"
                className="text-xs text-slate-400 hover:text-slate-700 inline-flex items-center gap-1"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Schools
              </Link>
              <span className="text-slate-300">/</span>
              <h1 className="text-base font-semibold tracking-tight">
                {school.name}
              </h1>
              {school.branchLabel && (
                <Badge variant="neutral">{school.branchLabel}</Badge>
              )}
              <StatusBadge status={school.status} />
              <Badge variant="indigo">
                Research Score: {school.researchScore}%
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 flex flex-wrap items-center gap-2">
              <span>
                {[school.city, school.state, school.educationBoard]
                  .filter(Boolean)
                  .join(" • ")}
              </span>
              {school.website && (
                <a
                  href={
                    school.website.startsWith("http")
                      ? school.website
                      : `https://${school.website}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                >
                  {school.website} <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <span>• Assigned to: {school.assignedTo?.name}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={school.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="w-48"
            >
              {SCHOOL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </Select>

            {userRole === "ADMIN" && teamUsers.length > 0 && (
              <Select
                value={school.assignedToId}
                onChange={async (e) => {
                  const res = await fetch(`/api/schools/${id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ assignedToId: e.target.value }),
                  });
                  if (res.ok) {
                    toast.success("Reassigned school.");
                    loadData();
                  }
                }}
                className="w-40"
              >
                {teamUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    Owner: {u.name}
                  </option>
                ))}
              </Select>
            )}

            <Link href={`/schools/${id}/workspace`}>
              <Button size="sm">Open 3-Panel Research Workspace</Button>
            </Link>
            <Button
              size="sm"
              variant="outline"
              onClick={handleSoftDelete}
              title="Move to Trash"
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
            </Button>
          </div>
        </div>

        {/* Core Workflow Progress Stepper */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-100 dark:border-zinc-800">
          {workflowStages.map((st, idx) => (
            <React.Fragment key={st.label}>
              <div
                className={cn(
                  "flex items-center gap-1.5 rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap",
                  st.done
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "bg-slate-100 text-slate-500 dark:bg-zinc-800/80 dark:text-zinc-400"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    st.done ? "bg-emerald-500" : "bg-slate-400"
                  )}
                />
                {st.label}
              </div>
              {idx < workflowStages.length - 1 && (
                <span className="text-slate-300 dark:text-zinc-700 text-xs">
                  →
                </span>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                activeTab === t.id
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview, General Info, Management Contacts, Branches, Status History */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* General Info Form */}
          <form
            onSubmit={handleSaveGeneral}
            className="lg:col-span-7 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-2">
              <h2 className="text-xs font-semibold">
                General School Information
              </h2>
              <Button type="submit" size="sm" disabled={savingGen}>
                <Save className="h-3.5 w-3.5" />
                {savingGen ? "Saving..." : "Save Profile"}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium mb-1">
                  School Name *
                </label>
                <Input
                  required
                  value={genForm.name || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, name: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Website
                </label>
                <Input
                  value={genForm.website || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, website: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Education Board
                </label>
                <Select
                  value={genForm.educationBoard || "Unknown"}
                  onChange={(e) =>
                    setGenForm({ ...genForm, educationBoard: e.target.value })
                  }
                >
                  {EDUCATION_BOARDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  City
                </label>
                <Input
                  value={genForm.city || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, city: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  State
                </label>
                <Input
                  value={genForm.state || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, state: e.target.value })
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium mb-1">
                  Address
                </label>
                <Input
                  value={genForm.address || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, address: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Official Phone
                </label>
                <Input
                  value={genForm.phone || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, phone: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Official Email
                </label>
                <Input
                  value={genForm.email || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, email: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Curriculum
                </label>
                <Input
                  value={genForm.curriculum || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, curriculum: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Grades Offered
                </label>
                <Input
                  value={genForm.gradesOffered || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, gradesOffered: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Year Established
                </label>
                <Input
                  type="number"
                  value={genForm.yearEstablished || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, yearEstablished: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Student Strength
                </label>
                <Input
                  type="number"
                  value={genForm.studentStrength || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, studentStrength: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  School Category
                </label>
                <Input
                  value={genForm.schoolCategory || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, schoolCategory: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  School Group / Parent Org
                </label>
                <Input
                  value={genForm.schoolGroup || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, schoolGroup: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Academic Calendar
                </label>
                <Input
                  value={genForm.academicCalendar || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, academicCalendar: e.target.value })
                  }
                  placeholder="e.g. April - March"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Suitable Periods for Competitions
                </label>
                <Input
                  value={genForm.suitablePeriods || ""}
                  onChange={(e) =>
                    setGenForm({ ...genForm, suitablePeriods: e.target.value })
                  }
                  placeholder="e.g. July - November"
                />
              </div>
            </div>
          </form>

          {/* Right Column: Contacts, Branches & Status History */}
          <div className="lg:col-span-5 space-y-3">
            {/* Management & Decision Makers */}
            <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold">
                  Management & Decision-Makers ({school.contacts?.length || 0})
                </h2>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setContactModal(true)}
                >
                  <UserPlus className="h-3.5 w-3.5" /> Add Contact
                </Button>
              </div>
              {(school.contacts || []).length === 0 ? (
                <p className="text-xs text-slate-400 py-3">
                  No contacts documented yet. Identify Principal, Director, or Activities Coordinator.
                </p>
              ) : (
                <div className="space-y-2">
                  {school.contacts.map(
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    (c: any) => (
                      <div
                        key={c.id}
                        className="rounded border border-slate-200 dark:border-zinc-800 p-2.5 text-xs space-y-1"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="font-semibold">{c.name}</span>
                            {c.isPrimary && (
                              <Badge variant="indigo" className="ml-1.5">
                                Primary
                              </Badge>
                            )}
                            <p className="text-[11px] text-slate-500">
                              {c.designation} • {c.authorityLevel}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(
                                `/api/schools/${id}/contacts/${c.id}`,
                                { method: "DELETE" }
                              );
                              loadData();
                            }}
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                          {c.phone && <span>📞 {c.phone}</span>}
                          {c.email && <span>✉️ {c.email}</span>}
                        </div>
                        {c.infoSource && (
                          <p className="text-[10px] text-slate-400">
                            Source: {c.infoSource}
                          </p>
                        )}
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            {/* Linked Branches */}
            {(school.parentSchool || school.branches?.length > 0) && (
              <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-2">
                <h2 className="text-xs font-semibold flex items-center gap-1.5">
                  <GitBranch className="h-3.5 w-3.5 text-indigo-500" />
                  Linked School Branches
                </h2>
                {school.parentSchool && (
                  <Link
                    href={`/schools/${school.parentSchool.id}`}
                    className="block text-xs text-indigo-600 hover:underline"
                  >
                    Parent Campus: {school.parentSchool.name} (
                    {school.parentSchool.city})
                  </Link>
                )}
                {school.branches?.map(
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  (b: any) => (
                    <Link
                      key={b.id}
                      href={`/schools/${b.id}`}
                      className="flex items-center justify-between text-xs rounded border border-slate-100 dark:border-zinc-800 p-2 hover:border-indigo-400"
                    >
                      <span>
                        {b.name} {b.branchLabel ? `(${b.branchLabel})` : ""}
                      </span>
                      <StatusBadge status={b.status} />
                    </Link>
                  )
                )}
              </div>
            )}

            {/* Status History */}
            <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-2">
              <h2 className="text-xs font-semibold">
                Timestamped Status History
              </h2>
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {(school.statusHistory || []).map(
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  (h: any) => (
                    <div
                      key={h.id}
                      className="text-[11px] border-l-2 border-indigo-400 pl-2.5 py-0.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">
                          {h.fromStatus ? `${h.fromStatus} → ` : ""}
                          {h.toStatus}
                        </span>
                        <span className="text-slate-400">
                          {formatDateTime(h.createdAt)}
                        </span>
                      </div>
                      <p className="text-slate-500">
                        {h.reason} • {h.changedBy?.name}
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AI Research Studio */}
      {activeTab === "ai" && (
        <AIStudioTab
          schoolId={id}
          sessions={school.aiSessions || []}
          onRefresh={loadData}
        />
      )}

      {/* TAB 3: Competition Opportunities */}
      {activeTab === "competitions" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <form
            onSubmit={handleLinkCompetition}
            className="lg:col-span-5 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-3"
          >
            <h3 className="text-xs font-semibold">
              Recommend Competition Opportunity
            </h3>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Select Competition *
              </label>
              <Select
                value={compId}
                onChange={(e) => setCompId(e.target.value)}
              >
                {competitionsCatalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.format} • Grades {c.eligibleGrades})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Research-Backed Relevance Rationale *
              </label>
              <Textarea
                required
                value={compReason}
                onChange={(e) => setCompReason(e.target.value)}
                placeholder="Explain why this competition fits the school's verified programmes, clubs, or student achievements..."
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Target Grades
                </label>
                <Input
                  value={compGrades}
                  onChange={(e) => setCompGrades(e.target.value)}
                  placeholder="Grades 6 - 10"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Est. Participants
                </label>
                <Input
                  type="number"
                  value={compEst}
                  onChange={(e) => setCompEst(e.target.value)}
                  placeholder="150"
                />
              </div>
            </div>
            <Button type="submit" size="sm">
              <Plus className="h-3.5 w-3.5" /> Link Competition to School
            </Button>
          </form>

          <div className="lg:col-span-7 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-2.5">
            <h3 className="text-xs font-semibold">
              Recommended Competitions ({school.competitions?.length || 0})
            </h3>
            {(school.competitions || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No competitions recommended yet. Map offerings based on verified research.
              </p>
            ) : (
              <div className="space-y-2.5">
                {school.competitions.map(
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  (sc: any) => (
                    <div
                      key={sc.id}
                      className="rounded border border-slate-200 dark:border-zinc-800 p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">
                            {sc.competition.name}
                          </span>
                          <Badge variant="indigo">{sc.competition.format}</Badge>
                          {sc.targetGrades && (
                            <Badge variant="neutral">
                              Grades {sc.targetGrades}
                            </Badge>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(
                              `/api/schools/${id}/competitions?competitionId=${sc.competitionId}`,
                              { method: "DELETE" }
                            );
                            loadData();
                          }}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-slate-600 dark:text-zinc-300">
                        {sc.relevanceReason}
                      </p>
                      {sc.estimatedParticipants && (
                        <p className="text-[11px] text-slate-400">
                          Estimated student participation:{" "}
                          {sc.estimatedParticipants}
                        </p>
                      )}
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Personalised Pitch Studio */}
      {activeTab === "pitch" && (
        <PitchStudioTab school={school} onRefresh={loadData} />
      )}

      {/* TAB 5: Outreach & Follow-ups */}
      {activeTab === "outreach" && (
        <OutreachTab
          school={school}
          requireApproval={requireApproval}
          userRole={userRole}
          onRefresh={loadData}
        />
      )}

      {/* TAB 6: Reviews & Audit */}
      {activeTab === "reviews" && (
        <ReviewsTab
          school={school}
          userRole={userRole}
          onRefresh={loadData}
        />
      )}

      {/* Add Contact Modal */}
      <Modal
        open={contactModal}
        onClose={() => setContactModal(false)}
        title="Add Management / Decision-Maker Contact"
      >
        <form onSubmit={handleAddContact} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Full Name *
              </label>
              <Input
                required
                value={cForm.name}
                onChange={(e) => setCForm({ ...cForm, name: e.target.value })}
                placeholder="Dr. Kavita Rao"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Designation *
              </label>
              <Input
                required
                value={cForm.designation}
                onChange={(e) =>
                  setCForm({ ...cForm, designation: e.target.value })
                }
                placeholder="Principal"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Role Category
              </label>
              <Select
                value={cForm.roleCategory}
                onChange={(e) =>
                  setCForm({ ...cForm, roleCategory: e.target.value })
                }
              >
                {ROLE_CATEGORIES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Decision Authority
              </label>
              <Select
                value={cForm.authorityLevel}
                onChange={(e) =>
                  setCForm({ ...cForm, authorityLevel: e.target.value })
                }
              >
                {AUTHORITY_LEVELS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Official Phone
              </label>
              <Input
                value={cForm.phone}
                onChange={(e) => setCForm({ ...cForm, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Official Email
              </label>
              <Input
                value={cForm.email}
                onChange={(e) => setCForm({ ...cForm, email: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1">
              Information Source
            </label>
            <Input
              value={cForm.infoSource}
              onChange={(e) =>
                setCForm({ ...cForm, infoSource: e.target.value })
              }
              placeholder="e.g. Official school website Leadership page"
            />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={cForm.isPrimary}
              onChange={(e) =>
                setCForm({ ...cForm, isPrimary: e.target.checked })
              }
            />
            Primary Outreach Contact
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setContactModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Add Contact</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
