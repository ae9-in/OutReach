"use client";

import React, { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  Trophy,
  Plus,
  Edit2,
  Trash2,
  ExternalLink,
  Search,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";

interface CompetitionItem {
  id: string;
  name: string;
  shortSummary: string;
  description: string;
  objectives: string;
  categories: string;
  format: "ONLINE" | "OFFLINE" | "HYBRID";
  eligibleGrades: string;
  ageGroups: string | null;
  participationProcess: string;
  roundsAndEvaluation: string;
  fees: string | null;
  prizes: string | null;
  certificates: string | null;
  studentBenefits: string;
  schoolBenefits: string;
  schoolResponsibilities: string;
  brochureUrl: string | null;
  presentationUrl: string | null;
  registrationUrl: string | null;
  faqsJson: string;
  objectionHandlingJson: string;
  isActive: boolean;
  _count: { schoolLinks: number };
}

const emptyForm = {
  name: "",
  shortSummary: "",
  description: "",
  objectives: "",
  categories: "",
  format: "HYBRID" as "ONLINE" | "OFFLINE" | "HYBRID",
  eligibleGrades: "",
  ageGroups: "",
  participationProcess: "",
  roundsAndEvaluation: "",
  fees: "",
  prizes: "",
  certificates: "",
  studentBenefits: "",
  schoolBenefits: "",
  schoolResponsibilities: "",
  brochureUrl: "",
  presentationUrl: "",
  registrationUrl: "",
  faqsText: "",
  objectionsText: "",
  isActive: true,
};

export default function CompetitionsPage() {
  const [competitions, setCompetitions] = useState<CompetitionItem[]>([]);
  const [userRole, setUserRole] = useState<"ADMIN" | "USER">("USER");
  const [search, setSearch] = useState("");
  const [formatFilter, setFormatFilter] = useState("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const me = await fetch("/api/auth/me").then((r) => r.json());
    const role = me.user?.role || "USER";
    setUserRole(role);
    const res = await fetch(
      role === "ADMIN" ? "/api/competitions?all=true" : "/api/competitions"
    );
    if (res.ok) {
      const d = await res.json();
      setCompetitions(d.competitions || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (c: CompetitionItem) => {
    setEditingId(c.id);
    let faqsText = "";
    let objectionsText = "";
    try {
      const faqs = JSON.parse(c.faqsJson || "[]");
      faqsText = faqs
        .map((f: { q: string; a: string }) => `${f.q} | ${f.a}`)
        .join("\n");
    } catch {}
    try {
      const objs = JSON.parse(c.objectionHandlingJson || "[]");
      objectionsText = objs
        .map((o: { objection: string; response: string }) => `${o.objection} | ${o.response}`)
        .join("\n");
    } catch {}

    setForm({
      name: c.name,
      shortSummary: c.shortSummary,
      description: c.description,
      objectives: c.objectives,
      categories: c.categories,
      format: c.format,
      eligibleGrades: c.eligibleGrades,
      ageGroups: c.ageGroups || "",
      participationProcess: c.participationProcess,
      roundsAndEvaluation: c.roundsAndEvaluation,
      fees: c.fees || "",
      prizes: c.prizes || "",
      certificates: c.certificates || "",
      studentBenefits: c.studentBenefits,
      schoolBenefits: c.schoolBenefits,
      schoolResponsibilities: c.schoolResponsibilities,
      brochureUrl: c.brochureUrl || "",
      presentationUrl: c.presentationUrl || "",
      registrationUrl: c.registrationUrl || "",
      faqsText,
      objectionsText,
      isActive: c.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const faqs = form.faqsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [q, ...rest] = line.split("|");
          return { q: q?.trim() || "", a: rest.join("|").trim() || "" };
        });

      const objs = form.objectionsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [objection, ...rest] = line.split("|");
          return {
            objection: objection?.trim() || "",
            response: rest.join("|").trim() || "",
          };
        });

      const payload = {
        ...form,
        faqsJson: JSON.stringify(faqs),
        objectionHandlingJson: JSON.stringify(objs),
      };

      const url = editingId
        ? `/api/competitions/${editingId}`
        : "/api/competitions";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "Failed to save competition");
        return;
      }
      toast.success(editingId ? "Competition updated." : "Competition created.");
      setModalOpen(false);
      load();
    } finally {
      setSaving(false);
    }
  };

  const filtered = competitions.filter((c) => {
    if (formatFilter !== "ALL" && c.format !== formatFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.categories.toLowerCase().includes(q) ||
        c.shortSummary.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-3 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold tracking-tight flex items-center gap-2">
            <Trophy className="h-4 w-4 text-indigo-500" />
            Competition Knowledge Base
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Official competition offerings, eligibility, evaluation criteria,
            benefits, FAQs & objection handling.
          </p>
        </div>

        {userRole === "ADMIN" && (
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" /> Add Competition
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search competitions, categories, or themes..."
            className="pl-8"
          />
        </div>
        <Select
          value={formatFilter}
          onChange={(e) => setFormatFilter(e.target.value)}
          className="w-40"
        >
          <option value="ALL">All Formats</option>
          <option value="ONLINE">Online</option>
          <option value="OFFLINE">Offline</option>
          <option value="HYBRID">Hybrid</option>
        </Select>
      </div>

      <div className="space-y-2.5">
        {filtered.map((c) => {
          const isOpen = expandedId === c.id;
          let faqs: Array<{ q: string; a: string }> = [];
          let objs: Array<{ objection: string; response: string }> = [];
          try {
            faqs = JSON.parse(c.faqsJson || "[]");
          } catch {}
          try {
            objs = JSON.parse(c.objectionHandlingJson || "[]");
          } catch {}

          return (
            <div
              key={c.id}
              className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] overflow-hidden"
            >
              <div
                onClick={() => setExpandedId(isOpen ? null : c.id)}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-zinc-900/40"
              >
                <div className="space-y-1 flex-1 min-w-[240px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold">{c.name}</h2>
                    <Badge variant="indigo">{c.format}</Badge>
                    <Badge variant="neutral">Grades {c.eligibleGrades}</Badge>
                    {!c.isActive && <Badge variant="rose">Inactive</Badge>}
                    <span className="text-[11px] text-slate-400">
                      Linked to {c._count.schoolLinks} school(s)
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-zinc-300">
                    {c.shortSummary}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {userRole === "ADMIN" && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEdit(c);
                        }}
                      >
                        <Edit2 className="h-3 w-3" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (!confirm(`Delete "${c.name}"?`)) return;
                          await fetch(`/api/competitions/${c.id}`, {
                            method: "DELETE",
                          });
                          toast.success("Competition deleted.");
                          load();
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      </Button>
                    </>
                  )}
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-slate-100 dark:border-zinc-800 p-4 space-y-4 text-xs bg-slate-50/40 dark:bg-zinc-900/20">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] font-semibold text-slate-500">
                        Description & Objectives
                      </p>
                      <p className="mt-1">{c.description}</p>
                      <p className="mt-1 text-slate-500">
                        <strong>Objectives:</strong> {c.objectives}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-slate-500">
                        Logistics, Rounds & Rewards
                      </p>
                      <p>
                        <strong>Categories:</strong> {c.categories}
                      </p>
                      <p>
                        <strong>Rounds & Evaluation:</strong>{" "}
                        {c.roundsAndEvaluation}
                      </p>
                      <p>
                        <strong>Registration:</strong> {c.participationProcess}
                      </p>
                      <p>
                        <strong>Fees:</strong> {c.fees || "Free / Sponsored"} •{" "}
                        <strong>Prizes:</strong> {c.prizes || "Awards & Medals"}{" "}
                        • <strong>Certificates:</strong>{" "}
                        {c.certificates || "Digital & Print"}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-200/70 dark:border-zinc-800">
                    <div>
                      <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Benefits for Students
                      </p>
                      <p className="mt-1">{c.studentBenefits}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-400">
                        Benefits for School
                      </p>
                      <p className="mt-1">{c.schoolBenefits}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        School Responsibilities
                      </p>
                      <p className="mt-1">{c.schoolResponsibilities}</p>
                    </div>
                  </div>

                  {(faqs.length > 0 || objs.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 dark:border-zinc-800">
                      {faqs.length > 0 && (
                        <div>
                          <p className="text-[11px] font-semibold mb-1.5">
                            FAQs
                          </p>
                          <div className="space-y-1.5">
                            {faqs.map((f, i) => (
                              <div
                                key={i}
                                className="rounded border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2"
                              >
                                <p className="font-medium">Q: {f.q}</p>
                                <p className="text-slate-500 mt-0.5">
                                  A: {f.a}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {objs.length > 0 && (
                        <div>
                          <p className="text-[11px] font-semibold mb-1.5">
                            Objection Handling Playbook
                          </p>
                          <div className="space-y-1.5">
                            {objs.map((o, i) => (
                              <div
                                key={i}
                                className="rounded border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2"
                              >
                                <p className="font-medium text-amber-700 dark:text-amber-300">
                                  Objection: {o.objection}
                                </p>
                                <p className="text-slate-600 dark:text-zinc-300 mt-0.5">
                                  Response: {o.response}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {(c.brochureUrl || c.presentationUrl || c.registrationUrl) && (
                    <div className="flex flex-wrap gap-3 pt-1">
                      {c.brochureUrl && (
                        <a
                          href={c.brochureUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 hover:underline inline-flex items-center gap-1"
                        >
                          Brochure <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {c.presentationUrl && (
                        <a
                          href={c.presentationUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 hover:underline inline-flex items-center gap-1"
                        >
                          Presentation Deck <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {c.registrationUrl && (
                        <a
                          href={c.registrationUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 hover:underline inline-flex items-center gap-1"
                        >
                          Registration Portal <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Create / Edit Competition Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Competition" : "Add Competition Offering"}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Competition Name *
              </label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Format *
              </label>
              <Select
                value={form.format}
                onChange={(e) =>
                  setForm({
                    ...form,
                    format: e.target.value as "ONLINE" | "OFFLINE" | "HYBRID",
                  })
                }
              >
                <option value="HYBRID">Hybrid</option>
                <option value="ONLINE">Online</option>
                <option value="OFFLINE">Offline</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium mb-1">
                Short Summary *
              </label>
              <Input
                required
                value={form.shortSummary}
                onChange={(e) =>
                  setForm({ ...form, shortSummary: e.target.value })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium mb-1">
                Description *
              </label>
              <Textarea
                required
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Objectives *
              </label>
              <Textarea
                required
                value={form.objectives}
                onChange={(e) =>
                  setForm({ ...form, objectives: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Categories *
              </label>
              <Input
                required
                value={form.categories}
                onChange={(e) =>
                  setForm({ ...form, categories: e.target.value })
                }
                placeholder="STEM, Robotics, Innovation"
              />
              <label className="block text-[11px] font-medium mt-2 mb-1">
                Eligible Grades *
              </label>
              <Input
                required
                value={form.eligibleGrades}
                onChange={(e) =>
                  setForm({ ...form, eligibleGrades: e.target.value })
                }
                placeholder="Grades 5 - 12"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Participation & Registration Process *
              </label>
              <Textarea
                required
                value={form.participationProcess}
                onChange={(e) =>
                  setForm({ ...form, participationProcess: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Rounds & Evaluation Criteria *
              </label>
              <Textarea
                required
                value={form.roundsAndEvaluation}
                onChange={(e) =>
                  setForm({ ...form, roundsAndEvaluation: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Fees
              </label>
              <Input
                value={form.fees}
                onChange={(e) => setForm({ ...form, fees: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Prizes & Certificates
              </label>
              <Input
                value={form.prizes}
                onChange={(e) => setForm({ ...form, prizes: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Student Benefits *
              </label>
              <Textarea
                required
                value={form.studentBenefits}
                onChange={(e) =>
                  setForm({ ...form, studentBenefits: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                School Benefits *
              </label>
              <Textarea
                required
                value={form.schoolBenefits}
                onChange={(e) =>
                  setForm({ ...form, schoolBenefits: e.target.value })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium mb-1">
                School Responsibilities *
              </label>
              <Textarea
                required
                value={form.schoolResponsibilities}
                onChange={(e) =>
                  setForm({ ...form, schoolResponsibilities: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                FAQs (one per line: Question | Answer)
              </label>
              <Textarea
                value={form.faqsText}
                onChange={(e) => setForm({ ...form, faqsText: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Objection Handling (one per line: Objection | Response)
              </label>
              <Textarea
                value={form.objectionsText}
                onChange={(e) =>
                  setForm({ ...form, objectionsText: e.target.value })
                }
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) =>
                setForm({ ...form, isActive: e.target.checked })
              }
            />
            Active in Knowledge Base & AI Prompt Generator
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-zinc-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Competition"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
