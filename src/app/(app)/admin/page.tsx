"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ShieldCheck,
  Users,
  ClipboardList,
  Settings,
  Activity,
  Plus,
  Trash2,
  UserPlus,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { cn, formatDateTime } from "@/lib/utils";

export default function AdminConsolePage() {
  const router = useRouter();
  const sp = useSearchParams();
  const [tab, setTab] = useState(sp.get("tab") || "reviews");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [pendingSchools, setPendingSchools] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [users, setUsers] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [questions, setQuestions] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [logs, setLogs] = useState<any[]>([]);

  // Settings state
  const [orgName, setOrgName] = useState("");
  const [orgDesc, setOrgDesc] = useState("");
  const [requireApproval, setRequireApproval] = useState(false);
  const [weights, setWeights] = useState<Record<string, number>>({
    general: 10,
    management: 10,
    institutional: 15,
    competition: 20,
    evidence: 10,
    aiAnalysis: 10,
    competitionRelevance: 10,
    pitch: 15,
  });

  // Add User Modal
  const [userModal, setUserModal] = useState(false);
  const [uForm, setUForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "USER",
    designation: "",
  });

  // Add Question form
  const [qPrompt, setQPrompt] = useState("");
  const [qHelp, setQHelp] = useState("");
  const [qCategory, setQCategory] = useState("Institutional");

  const loadAll = useCallback(async () => {
    const me = await fetch("/api/auth/me").then((r) => r.json());
    if (me.user?.role !== "ADMIN") {
      toast.error("Administrator access required.");
      router.push("/dashboard");
      return;
    }

    const [pRes, uRes, qRes, sRes, aRes] = await Promise.all([
      fetch("/api/schools?status=Pending%20Review"),
      fetch("/api/admin/users"),
      fetch("/api/questions?all=true"),
      fetch("/api/admin/settings"),
      fetch("/api/activity?limit=60"),
    ]);

    if (pRes.ok) setPendingSchools((await pRes.json()).schools || []);
    if (uRes.ok) setUsers((await uRes.json()).users || []);
    if (qRes.ok) setQuestions((await qRes.json()).questions || []);
    if (sRes.ok) {
      const sd = (await sRes.json()).settings;
      setOrgName(sd.organisationName || "");
      setOrgDesc(sd.organisationDescription || "");
      setRequireApproval(Boolean(sd.requireAdminApprovalForOutreach));
      if (sd.scoringWeights) setWeights(sd.scoringWeights);
    }
    if (aRes.ok) setLogs((await aRes.json()).logs || []);
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(uForm),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success("Team member created.");
      setUserModal(false);
      setUForm({
        name: "",
        email: "",
        password: "",
        role: "USER",
        designation: "",
      });
      loadAll();
    } else {
      toast.error(d.error || "Failed to create user");
    }
  };

  const handleUserAction = async (
    id: string,
    patch: { status?: string; role?: string }
  ) => {
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success("User updated.");
      loadAll();
    } else {
      toast.error(d.error || "Failed to update user");
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qPrompt.trim()) return;
    const res = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: qPrompt,
        helpText: qHelp,
        category: qCategory,
        sortOrder: questions.length + 1,
      }),
    });
    if (res.ok) {
      toast.success("Research question added.");
      setQPrompt("");
      setQHelp("");
      loadAll();
    }
  };

  const weightSum = Object.values(weights).reduce((a, b) => a + Number(b || 0), 0);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Math.round(weightSum) !== 100) {
      toast.error(`Scoring weights must total 100% (currently ${weightSum}%).`);
      return;
    }
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organisationName: orgName,
        organisationDescription: orgDesc,
        requireAdminApprovalForOutreach: requireApproval,
        scoringWeights: weights,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success("Application settings saved.");
    } else {
      toast.error(d.error || "Failed to save settings");
    }
  };

  const tabs = [
    {
      id: "reviews",
      label: `Pending Reviews (${pendingSchools.length})`,
      icon: ShieldCheck,
    },
    { id: "users", label: `Team & RBAC (${users.length})`, icon: Users },
    {
      id: "questions",
      label: `Questionnaire (${questions.length})`,
      icon: ClipboardList,
    },
    { id: "settings", label: "Scoring & Settings", icon: Settings },
    { id: "activity", label: "Activity Logs", icon: Activity },
  ];

  return (
    <div className="space-y-3 max-w-[1440px] mx-auto">
      <div>
        <h1 className="text-base font-semibold tracking-tight">
          Administrator Console
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Review submissions, manage team access, configure research templates,
          scoring weights, and audit logs.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium cursor-pointer",
                tab === t.id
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

      {/* Pending Reviews */}
      {tab === "reviews" && (
        <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-2.5">
          <h2 className="text-xs font-semibold">
            Schools Pending Research & Pitch Review
          </h2>
          {pendingSchools.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              All submissions have been reviewed!
            </p>
          ) : (
            <div className="space-y-2">
              {pendingSchools.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 dark:border-zinc-800 p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{s.name}</span>
                      <StatusBadge status={s.status} />
                      <Badge variant="indigo">Score {s.researchScore}%</Badge>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {s.city || "Unknown"} • Assigned to {s.assignedTo?.name} •{" "}
                      {s._count?.pitches || 0} pitch(es)
                    </p>
                  </div>
                  <Link href={`/schools/${s.id}?tab=reviews`}>
                    <Button size="sm">Review & Score</Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Users & RBAC */}
      {tab === "users" && (
        <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-zinc-800">
            <h2 className="text-xs font-semibold">
              Team Accounts & Role Management
            </h2>
            <Button size="sm" onClick={() => setUserModal(true)}>
              <UserPlus className="h-3.5 w-3.5" /> Add Team Member
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-zinc-900/70 text-[11px] text-slate-500">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">User</th>
                  <th className="text-left px-3 py-2 font-medium">Role</th>
                  <th className="text-left px-3 py-2 font-medium">Status</th>
                  <th className="text-right px-3 py-2 font-medium">Schools</th>
                  <th className="text-right px-3 py-2 font-medium">Pitches</th>
                  <th className="text-right px-3 py-2 font-medium">Outreach</th>
                  <th className="text-right px-4 py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2">
                      <div className="font-medium">{u.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {u.email}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <Select
                        value={u.role}
                        onChange={(e) =>
                          handleUserAction(u.id, { role: e.target.value })
                        }
                        className="w-28 h-7 text-[11px]"
                      >
                        <option value="USER">USER</option>
                        <option value="ADMIN">ADMIN</option>
                      </Select>
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        variant={u.status === "ACTIVE" ? "emerald" : "rose"}
                      >
                        {u.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {u._count?.assignedSchools || 0}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {u._count?.pitches || 0}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {u._count?.outreachLogs || 0}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <Button
                        size="sm"
                        variant={
                          u.status === "ACTIVE" ? "outline" : "secondary"
                        }
                        onClick={() =>
                          handleUserAction(u.id, {
                            status:
                              u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                          })
                        }
                      >
                        {u.status === "ACTIVE" ? "Suspend" : "Reactivate"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Configurable Research Questionnaire */}
      {tab === "questions" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <form
            onSubmit={handleAddQuestion}
            className="lg:col-span-4 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-2.5"
          >
            <h2 className="text-xs font-semibold">Add Research Question</h2>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Question Prompt *
              </label>
              <Textarea
                required
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="e.g. Does the school have an active STEM/Innovation lab?"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Guidance / Help Text
              </label>
              <Input
                value={qHelp}
                onChange={(e) => setQHelp(e.target.value)}
                placeholder="What should researchers look for?"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Category
              </label>
              <Input
                value={qCategory}
                onChange={(e) => setQCategory(e.target.value)}
              />
            </div>
            <Button type="submit" size="sm">
              <Plus className="h-3.5 w-3.5" /> Add Question
            </Button>
          </form>

          <div className="lg:col-span-8 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-2">
            <h2 className="text-xs font-semibold">
              Active & Archived Questionnaire Items
            </h2>
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="flex items-start justify-between gap-2 rounded border border-slate-200 dark:border-zinc-800 p-2.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-400">
                      #{idx + 1}
                    </span>
                    <span className="font-medium">{q.prompt}</span>
                    <Badge variant="neutral">{q.category}</Badge>
                    {!q.isActive && <Badge variant="rose">Disabled</Badge>}
                  </div>
                  {q.helpText && (
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {q.helpText}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await fetch(`/api/questions/${q.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ isActive: !q.isActive }),
                      });
                      loadAll();
                    }}
                  >
                    {q.isActive ? "Disable" : "Enable"}
                  </Button>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/questions/${q.id}`, {
                        method: "DELETE",
                      });
                      loadAll();
                    }}
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scoring & Application Settings */}
      {tab === "settings" && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4 space-y-4 max-w-3xl"
        >
          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold">
              Organisation Identity & Workflow Governance
            </h2>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Organisation Name (included in AI Prompts & Pitches)
              </label>
              <Input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Organisation Description
              </label>
              <Textarea
                value={orgDesc}
                onChange={(e) => setOrgDesc(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-xs pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
              />
              <span>
                <strong>Require Administrator Approval Before Outreach</strong>{" "}
                (Users must have an Approved review before logging outreach)
              </span>
            </label>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold">
                Research Completion Scoring Weights
              </h2>
              <Badge variant={Math.round(weightSum) === 100 ? "emerald" : "rose"}>
                Total: {weightSum}% (Must equal 100%)
              </Badge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { key: "general", label: "General Info %" },
                { key: "management", label: "Management %" },
                { key: "institutional", label: "Institutional %" },
                { key: "competition", label: "Competition %" },
                { key: "evidence", label: "Evidence %" },
                { key: "aiAnalysis", label: "AI Analysis %" },
                { key: "competitionRelevance", label: "Comp. Relevance %" },
                { key: "pitch", label: "Personalised Pitch %" },
              ].map((w) => (
                <div key={w.key}>
                  <label className="block text-[11px] font-medium mb-1">
                    {w.label}
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={weights[w.key] ?? 0}
                    onChange={(e) =>
                      setWeights({
                        ...weights,
                        [w.key]: Number(e.target.value),
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <Button type="submit" size="sm">
            <Save className="h-3.5 w-3.5" /> Save Settings
          </Button>
        </form>
      )}

      {/* Activity Logs */}
      {tab === "activity" && (
        <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-zinc-800">
            <h2 className="text-xs font-semibold">
              Organisational Activity & Audit Trail
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-zinc-800 max-h-[540px] overflow-y-auto">
            {logs.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="neutral">{l.action}</Badge>
                  <span className="font-medium">{l.user?.name}</span>
                  {l.school && (
                    <Link
                      href={`/schools/${l.school.id}`}
                      className="text-indigo-600 hover:underline"
                    >
                      {l.school.name}
                    </Link>
                  )}
                </div>
                <span className="text-[11px] text-slate-400">
                  {formatDateTime(l.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add User Modal */}
      <Modal
        open={userModal}
        onClose={() => setUserModal(false)}
        title="Add Team Member"
      >
        <form onSubmit={handleCreateUser} className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-medium mb-1">
              Full Name *
            </label>
            <Input
              required
              value={uForm.name}
              onChange={(e) => setUForm({ ...uForm, name: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1">
              Email *
            </label>
            <Input
              type="email"
              required
              value={uForm.email}
              onChange={(e) => setUForm({ ...uForm, email: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1">
              Temporary Password *
            </label>
            <Input
              type="password"
              required
              minLength={6}
              value={uForm.password}
              onChange={(e) => setUForm({ ...uForm, password: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium mb-1">Role</label>
              <Select
                value={uForm.role}
                onChange={(e) => setUForm({ ...uForm, role: e.target.value })}
              >
                <option value="USER">User (Researcher)</option>
                <option value="ADMIN">Admin</option>
              </Select>
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Designation
              </label>
              <Input
                value={uForm.designation}
                onChange={(e) =>
                  setUForm({ ...uForm, designation: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setUserModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Create Member</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
