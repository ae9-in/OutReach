"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from "@tanstack/react-table";
import { toast } from "sonner";
import {
  Plus,
  Search,
  Download,
  Upload,
  ArrowUpDown,
  Bookmark,
  Trash2,
  RotateCcw,
  Users,
  ExternalLink,
  AlertTriangle,
  GitBranch,
  Sparkles,
  FileText,
  PhoneCall,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EDUCATION_BOARDS, SCHOOL_STATUSES } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";

interface SchoolRow {
  id: string;
  name: string;
  city: string | null;
  state: string | null;
  website: string | null;
  educationBoard: string | null;
  gradesOffered: string | null;
  studentStrength: number | null;
  status: string;
  priority: string;
  researchScore: number;
  branchLabel: string | null;
  parentSchool: { id: string; name: string } | null;
  assignedTo: { id: string; name: string; email: string; avatarColor: string };
  updatedAt: string;
  deletedAt: string | null;
  _count: {
    contacts: number;
    sources: number;
    aiSessions: number;
    competitions: number;
    pitches: number;
    outreachLogs: number;
    branches: number;
  };
  outreachLogs: Array<{ followUpDate: string | null; nextAction: string | null }>;
}

interface SavedViewItem {
  id: string;
  name: string;
  filtersJson: string;
}

interface TeamUser {
  id: string;
  name: string;
  email: string;
  status: string;
}

const columnHelper = createColumnHelper<SchoolRow>();

export default function SchoolsDirectoryPage() {
  const router = useRouter();
  const sp = useSearchParams();

  const [schools, setSchools] = useState<SchoolRow[]>([]);
  const [facets, setFacets] = useState<{ cities: string[]; boards: string[] }>({
    cities: [],
    boards: [],
  });
  const [loading, setLoading] = useState(true);
  const [currentUserRole, setCurrentUserRole] = useState<"ADMIN" | "USER">("USER");
  const [teamUsers, setTeamUsers] = useState<TeamUser[]>([]);

  // Filters
  const [search, setSearch] = useState(sp.get("search") || "");
  const [statusFilter, setStatusFilter] = useState(sp.get("status") || "ALL");
  const [statusGroup, setStatusGroup] = useState(sp.get("statusGroup") || "");
  const [cityFilter, setCityFilter] = useState(sp.get("city") || "ALL");
  const [boardFilter, setBoardFilter] = useState(sp.get("board") || "ALL");
  const [followUpFilter, setFollowUpFilter] = useState(sp.get("followUp") || "ALL");
  const [assignedToFilter, setAssignedToFilter] = useState(
    sp.get("assignedToId") || "ALL"
  );
  const [hasAiFilter, setHasAiFilter] = useState(sp.get("hasAi") === "true");
  const [hasPitchFilter, setHasPitchFilter] = useState(
    sp.get("hasPitch") === "true"
  );
  const [showTrash, setShowTrash] = useState(false);

  // Table state
  const [sorting, setSorting] = useState<SortingState>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  // Saved views
  const [savedViews, setSavedViews] = useState<SavedViewItem[]>([]);
  const [saveViewModal, setSaveViewModal] = useState(false);
  const [viewName, setViewName] = useState("");

  // Add School Modal
  const [addOpen, setAddOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [duplicates, setDuplicates] = useState<
    Array<{ id: string; name: string; city: string | null; reason: string }>
  >([]);
  const [form, setForm] = useState({
    name: "",
    website: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    phone: "",
    email: "",
    educationBoard: "CBSE",
    curriculum: "",
    gradesOffered: "Nursery - Grade 12",
    yearEstablished: "",
    studentStrength: "",
    branchCount: "1",
    schoolCategory: "Private Unaided",
    schoolGroup: "",
    managementType: "",
    parentOrganisation: "",
    parentSchoolId: "",
    branchLabel: "",
    priority: "MEDIUM",
  });

  // Bulk Assign Modal
  const [bulkModal, setBulkModal] = useState(false);
  const [bulkUserId, setBulkUserId] = useState("");

  // Import Modal
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.user?.role === "ADMIN") {
          setCurrentUserRole("ADMIN");
          fetch("/api/admin/users")
            .then((ur) => ur.json())
            .then((ud) => setTeamUsers(ud.users || []));
        }
      });
    fetch("/api/saved-views")
      .then((r) => r.json())
      .then((d) => setSavedViews(d.views || []));
  }, []);

  const loadSchools = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (showTrash) params.set("deleted", "true");
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (statusGroup) params.set("statusGroup", statusGroup);
      if (cityFilter !== "ALL") params.set("city", cityFilter);
      if (boardFilter !== "ALL") params.set("board", boardFilter);
      if (followUpFilter !== "ALL") params.set("followUp", followUpFilter);
      if (assignedToFilter !== "ALL")
        params.set("assignedToId", assignedToFilter);
      if (hasAiFilter) params.set("hasAi", "true");
      if (hasPitchFilter) params.set("hasPitch", "true");

      const res = await fetch(`/api/schools?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setSchools(data.schools || []);
        setFacets(data.facets || { cities: [], boards: [] });
        setSelectedIds({});
      }
    } finally {
      setLoading(false);
    }
  }, [
    showTrash,
    search,
    statusFilter,
    statusGroup,
    cityFilter,
    boardFilter,
    followUpFilter,
    assignedToFilter,
    hasAiFilter,
    hasPitchFilter,
  ]);

  useEffect(() => {
    const t = setTimeout(loadSchools, 180);
    return () => clearTimeout(t);
  }, [loadSchools]);

  // Live duplicate check when typing school name or website
  useEffect(() => {
    if (!addOpen || form.name.trim().length < 4) {
      setDuplicates([]);
      return;
    }
    const t = setTimeout(async () => {
      const res = await fetch("/api/schools/check-duplicates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          website: form.website,
          address: form.address,
          phone: form.phone,
          email: form.email,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setDuplicates(d.duplicates || []);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [addOpen, form.name, form.website, form.address, form.phone, form.email]);

  const handleCreateSchool = async (ignoreDuplicates = false) => {
    if (!form.name.trim()) {
      toast.error("School name is required.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/schools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          yearEstablished: form.yearEstablished
            ? Number(form.yearEstablished)
            : null,
          studentStrength: form.studentStrength
            ? Number(form.studentStrength)
            : null,
          branchCount: form.branchCount ? Number(form.branchCount) : 1,
          parentSchoolId: form.parentSchoolId || null,
          ignoreDuplicates,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.requiresConfirmation) {
        setDuplicates(data.duplicates || []);
        toast.warning("Potential duplicate detected — review or click 'Create Anyway'.");
        return;
      }
      if (!res.ok) {
        toast.error(data.error || "Failed to add school");
        return;
      }
      toast.success(`Added ${data.school.name}`);
      setAddOpen(false);
      router.push(`/schools/${data.school.id}/workspace`);
    } finally {
      setCreating(false);
    }
  };

  const handleBulkAssign = async () => {
    const ids = Object.keys(selectedIds).filter((k) => selectedIds[k]);
    if (ids.length === 0 || !bulkUserId) return;
    const res = await fetch("/api/schools/bulk-assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ schoolIds: ids, assignedToId: bulkUserId }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(`Assigned ${d.updatedCount} school(s).`);
      setBulkModal(false);
      loadSchools();
    } else {
      toast.error(d.error || "Bulk assignment failed");
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      const res = await fetch("/api/schools/import", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Import failed");
        return;
      }
      toast.success(
        `Imported ${data.createdCount} school(s). Skipped ${data.skippedCount} duplicate(s).`
      );
      setImportOpen(false);
      setImportFile(null);
      loadSchools();
    } finally {
      setImporting(false);
    }
  };

  const handleSaveView = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewName.trim()) return;
    const filters = {
      search,
      statusFilter,
      statusGroup,
      cityFilter,
      boardFilter,
      followUpFilter,
      assignedToFilter,
      hasAiFilter,
      hasPitchFilter,
    };
    const res = await fetch("/api/saved-views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: viewName.trim(),
        filtersJson: JSON.stringify(filters),
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setSavedViews((prev) => [d.view, ...prev]);
      setSaveViewModal(false);
      setViewName("");
      toast.success("View saved.");
    }
  };

  const applyView = (v: SavedViewItem) => {
    try {
      const f = JSON.parse(v.filtersJson);
      setSearch(f.search || "");
      setStatusFilter(f.statusFilter || "ALL");
      setStatusGroup(f.statusGroup || "");
      setCityFilter(f.cityFilter || "ALL");
      setBoardFilter(f.boardFilter || "ALL");
      setFollowUpFilter(f.followUpFilter || "ALL");
      setAssignedToFilter(f.assignedToFilter || "ALL");
      setHasAiFilter(Boolean(f.hasAiFilter));
      setHasPitchFilter(Boolean(f.hasPitchFilter));
      toast.success(`Applied view: ${v.name}`);
    } catch {
      // ignore
    }
  };

  const handleRestore = async (id: string) => {
    const res = await fetch(`/api/schools/${id}/restore`, { method: "POST" });
    if (res.ok) {
      toast.success("School restored.");
      loadSchools();
    }
  };

  const handlePermanentDelete = async (id: string) => {
    if (!confirm("Permanently delete this school record? This cannot be undone."))
      return;
    const res = await fetch(`/api/schools/${id}/restore`, { method: "DELETE" });
    if (res.ok) {
      toast.success("School permanently deleted.");
      loadSchools();
    }
  };

  const exportUrl = (fmt: "xlsx" | "csv") => {
    const p = new URLSearchParams({ format: fmt });
    if (statusFilter !== "ALL") p.set("status", statusFilter);
    if (cityFilter !== "ALL") p.set("city", cityFilter);
    if (boardFilter !== "ALL") p.set("board", boardFilter);
    return `/api/schools/export?${p.toString()}`;
  };

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "select",
        header: () => (
          <input
            type="checkbox"
            checked={
              schools.length > 0 && schools.every((s) => selectedIds[s.id])
            }
            onChange={(e) => {
              const checked = e.target.checked;
              const next: Record<string, boolean> = {};
              if (checked) schools.forEach((s) => (next[s.id] = true));
              setSelectedIds(next);
            }}
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={Boolean(selectedIds[row.original.id])}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) =>
              setSelectedIds((prev) => ({
                ...prev,
                [row.original.id]: e.target.checked,
              }))
            }
          />
        ),
      }),
      columnHelper.accessor("name", {
        header: "School",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="min-w-[210px]">
              <div className="flex items-center gap-1.5">
                <Link
                  href={`/schools/${s.id}`}
                  className="font-medium text-slate-900 dark:text-zinc-100 hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  {s.name}
                </Link>
                {s.branchLabel && (
                  <Badge variant="neutral">{s.branchLabel}</Badge>
                )}
                {s.parentSchool && (
                  <span
                    title={`Branch of ${s.parentSchool.name}`}
                    className="text-slate-400"
                  >
                    <GitBranch className="h-3 w-3" />
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                <span>
                  {[s.city, s.state].filter(Boolean).join(", ") || "Unknown location"}
                </span>
                {s.website && (
                  <a
                    href={
                      s.website.startsWith("http")
                        ? s.website
                        : `https://${s.website}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-0.5 hover:text-indigo-500"
                  >
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </div>
            </div>
          );
        },
      }),
      columnHelper.accessor("educationBoard", {
        header: "Board",
        cell: ({ getValue }) => (
          <span className="text-xs text-slate-600 dark:text-zinc-300">
            {getValue() || "Unknown"}
          </span>
        ),
      }),
      columnHelper.accessor("status", {
        header: "Workflow Status",
        cell: ({ getValue }) => <StatusBadge status={getValue()} />,
      }),
      columnHelper.accessor("researchScore", {
        header: "Research %",
        cell: ({ getValue }) => {
          const val = getValue();
          return (
            <div className="flex items-center gap-2 w-24">
              <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full",
                    val >= 75
                      ? "bg-emerald-500"
                      : val >= 40
                      ? "bg-indigo-500"
                      : "bg-amber-500"
                  )}
                  style={{ width: `${Math.min(100, val)}%` }}
                />
              </div>
              <span className="text-[11px] font-mono tabular-nums w-9 text-right">
                {val}%
              </span>
            </div>
          );
        },
      }),
      columnHelper.display({
        id: "signals",
        header: "Depth",
        cell: ({ row }) => {
          const c = row.original._count;
          return (
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
              <span title="Contacts">{c.contacts}C</span>
              <span title="Verified Sources">{c.sources}S</span>
              <span title="AI Sessions" className="inline-flex items-center gap-0.5">
                <Sparkles className="h-3 w-3 text-violet-500" />
                {c.aiSessions}
              </span>
              <span title="Pitches" className="inline-flex items-center gap-0.5">
                <FileText className="h-3 w-3 text-indigo-500" />
                {c.pitches}
              </span>
              <span title="Outreach Logs" className="inline-flex items-center gap-0.5">
                <PhoneCall className="h-3 w-3 text-emerald-500" />
                {c.outreachLogs}
              </span>
            </div>
          );
        },
      }),
      columnHelper.accessor("assignedTo.name", {
        header: "Owner",
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <span
              className="h-5 w-5 rounded-full text-[10px] font-semibold text-white flex items-center justify-center shrink-0"
              style={{ backgroundColor: row.original.assignedTo.avatarColor }}
            >
              {row.original.assignedTo.name.slice(0, 2).toUpperCase()}
            </span>
            <span className="text-xs truncate max-w-[100px]">
              {row.original.assignedTo.name}
            </span>
          </div>
        ),
      }),
      columnHelper.display({
        id: "followUp",
        header: "Next Follow-up",
        cell: ({ row }) => {
          const fu = row.original.outreachLogs[0]?.followUpDate;
          if (!fu) return <span className="text-[11px] text-slate-400">—</span>;
          const isOverdue = new Date(fu) < new Date();
          return (
            <span
              className={cn(
                "text-[11px] font-medium",
                isOverdue ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"
              )}
            >
              {formatDate(fu)}
            </span>
          );
        },
      }),
      columnHelper.display({
        id: "actions",
        header: "",
        cell: ({ row }) =>
          showTrash ? (
            <div className="flex items-center gap-1 justify-end">
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRestore(row.original.id);
                }}
              >
                <RotateCcw className="h-3 w-3" /> Restore
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePermanentDelete(row.original.id);
                }}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-1 justify-end">
              <Link
                href={`/schools/${row.original.id}/workspace`}
                onClick={(e) => e.stopPropagation()}
              >
                <Button size="sm" variant="outline">
                  Research
                </Button>
              </Link>
              <Link
                href={`/schools/${row.original.id}`}
                onClick={(e) => e.stopPropagation()}
              >
                <Button size="sm" variant="ghost">
                  360°
                </Button>
              </Link>
            </div>
          ),
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [schools, selectedIds, showTrash]
  );

  const table = useReactTable({
    data: schools,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const selectedCount = Object.values(selectedIds).filter(Boolean).length;

  return (
    <div className="space-y-3 max-w-[1440px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold tracking-tight">
            School Research & Outreach Directory
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {schools.length} school record(s) {showTrash ? "in Trash" : "active"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {currentUserRole === "ADMIN" && (
            <Button
              size="sm"
              variant={showTrash ? "destructive" : "outline"}
              onClick={() => setShowTrash((t) => !t)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {showTrash ? "Back to Active" : "Trash"}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="h-3.5 w-3.5" /> Import
          </Button>
          <a href={exportUrl("csv")}>
            <Button size="sm" variant="outline">
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
          </a>
          <a href={exportUrl("xlsx")}>
            <Button size="sm" variant="outline">
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
          </a>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Add School
          </Button>
        </div>
      </div>

      {/* Filters & Saved Views Bar */}
      <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-2.5 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by school name, city, group, board..."
              className="pl-8"
            />
          </div>

          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setStatusGroup("");
            }}
            className="w-44"
          >
            <option value="ALL">All Statuses</option>
            {SCHOOL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </Select>

          <Select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="w-36"
          >
            <option value="ALL">All Cities</option>
            {facets.cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>

          <Select
            value={boardFilter}
            onChange={(e) => setBoardFilter(e.target.value)}
            className="w-36"
          >
            <option value="ALL">All Boards</option>
            {facets.boards.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Select>

          <Select
            value={followUpFilter}
            onChange={(e) => setFollowUpFilter(e.target.value)}
            className="w-36"
          >
            <option value="ALL">All Follow-ups</option>
            <option value="overdue">Overdue</option>
            <option value="upcoming">Due in 7 days</option>
            <option value="pending">Any Pending</option>
          </Select>

          {currentUserRole === "ADMIN" && (
            <Select
              value={assignedToFilter}
              onChange={(e) => setAssignedToFilter(e.target.value)}
              className="w-40"
            >
              <option value="ALL">All Team Members</option>
              {teamUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-zinc-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400">Saved Views:</span>
            {savedViews.map((v) => (
              <div
                key={v.id}
                className="inline-flex items-center rounded border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 px-2 py-0.5 text-[11px] gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => applyView(v)}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                >
                  {v.name}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/saved-views?id=${v.id}`, {
                      method: "DELETE",
                    });
                    setSavedViews((prev) => prev.filter((x) => x.id !== v.id));
                  }}
                  className="text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setSaveViewModal(true)}
              className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              <Bookmark className="h-3 w-3" /> Save current view
            </button>

            {(statusFilter !== "ALL" ||
              statusGroup ||
              cityFilter !== "ALL" ||
              boardFilter !== "ALL" ||
              followUpFilter !== "ALL" ||
              assignedToFilter !== "ALL" ||
              hasAiFilter ||
              hasPitchFilter ||
              search) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("ALL");
                  setStatusGroup("");
                  setCityFilter("ALL");
                  setBoardFilter("ALL");
                  setFollowUpFilter("ALL");
                  setAssignedToFilter("ALL");
                  setHasAiFilter(false);
                  setHasPitchFilter(false);
                }}
                className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-zinc-200 ml-2 underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>

          {selectedCount > 0 && currentUserRole === "ADMIN" && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setBulkModal(true)}
            >
              <Users className="h-3.5 w-3.5" />
              Bulk Assign ({selectedCount})
            </Button>
          )}
        </div>
      </div>

      {/* TanStack Data Table */}
      <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-zinc-900/70 border-b border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 text-[11px]">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => (
                    <th
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                      className={cn(
                        "text-left font-medium px-3 py-2 select-none whitespace-nowrap",
                        header.column.getCanSort() &&
                          "cursor-pointer hover:text-slate-800 dark:hover:text-zinc-200"
                      )}
                    >
                      <div className="inline-flex items-center gap-1">
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                        {header.column.getCanSort() && (
                          <ArrowUpDown className="h-3 w-3 opacity-50" />
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {loading ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="py-10 text-center text-slate-400"
                  >
                    Loading school records...
                  </td>
                </tr>
              ) : table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="py-12 text-center text-slate-400"
                  >
                    No schools match the selected filters.
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() =>
                      !showTrash && router.push(`/schools/${row.original.id}`)
                    }
                    className="hover:bg-slate-50/90 dark:hover:bg-zinc-900/40 cursor-pointer transition-colors"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-3 py-2 align-middle">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add School Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Prospective School"
        description="Enter verified general information. Unverified fields can be marked Unknown."
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3">
          {duplicates.length > 0 && (
            <div className="rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-2.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Potential Duplicate School Detected
              </div>
              <ul className="mt-1 space-y-1 text-[11px] text-amber-700 dark:text-amber-300">
                {duplicates.map((d) => (
                  <li key={d.id} className="flex items-center justify-between">
                    <span>
                      <strong>{d.name}</strong> ({d.city || "Unknown"}) —{" "}
                      {d.reason}
                    </span>
                    <Link
                      href={`/schools/${d.id}`}
                      className="underline font-medium"
                    >
                      Open existing
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium mb-1">
                School Name *
              </label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Delhi Public School, R.K. Puram"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Official Website
              </label>
              <Input
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://dpsrkp.net"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Education Board
              </label>
              <Select
                value={form.educationBoard}
                onChange={(e) =>
                  setForm({ ...form, educationBoard: e.target.value })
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
              <label className="block text-[11px] font-medium mb-1">City</label>
              <Input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="New Delhi"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                State
              </label>
              <Input
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                placeholder="Delhi"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium mb-1">
                Address
              </label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Sector 12, R.K. Puram"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Official Phone
              </label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91-11-..."
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Official Email
              </label>
              <Input
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="principal@school.edu.in"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Grades Offered
              </label>
              <Input
                value={form.gradesOffered}
                onChange={(e) =>
                  setForm({ ...form, gradesOffered: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Student Strength
              </label>
              <Input
                type="number"
                value={form.studentStrength}
                onChange={(e) =>
                  setForm({ ...form, studentStrength: e.target.value })
                }
                placeholder="e.g. 2500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                School Group / Parent Org
              </label>
              <Input
                value={form.schoolGroup}
                onChange={(e) =>
                  setForm({ ...form, schoolGroup: e.target.value })
                }
                placeholder="e.g. DPS Society"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                School Category
              </label>
              <Input
                value={form.schoolCategory}
                onChange={(e) =>
                  setForm({ ...form, schoolCategory: e.target.value })
                }
                placeholder="Private Unaided / Trust / International"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Link as Branch of Existing School (Optional)
              </label>
              <Select
                value={form.parentSchoolId}
                onChange={(e) =>
                  setForm({ ...form, parentSchoolId: e.target.value })
                }
              >
                <option value="">Standalone / Main Campus</option>
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city || "Unknown"})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">
                Branch Label (Optional)
              </label>
              <Input
                value={form.branchLabel}
                onChange={(e) =>
                  setForm({ ...form, branchLabel: e.target.value })
                }
                placeholder="e.g. South Campus"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-zinc-800">
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            {duplicates.length > 0 ? (
              <Button
                disabled={creating}
                onClick={() => handleCreateSchool(true)}
              >
                Create Anyway & Open Workspace
              </Button>
            ) : (
              <Button
                disabled={creating}
                onClick={() => handleCreateSchool(false)}
              >
                {creating ? "Creating..." : "Create & Open Research Workspace"}
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Bulk Assign Modal */}
      <Modal
        open={bulkModal}
        onClose={() => setBulkModal(false)}
        title="Bulk Assign Schools"
        description={`Reassign ${selectedCount} selected school record(s) to a team member.`}
      >
        <div className="space-y-3">
          <Select
            value={bulkUserId}
            onChange={(e) => setBulkUserId(e.target.value)}
          >
            <option value="">Select team member...</option>
            {teamUsers
              .filter((u) => u.status === "ACTIVE")
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email})
                </option>
              ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBulkModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkAssign} disabled={!bulkUserId}>
              Assign Schools
            </Button>
          </div>
        </div>
      </Modal>

      {/* Save View Modal */}
      <Modal
        open={saveViewModal}
        onClose={() => setSaveViewModal(false)}
        title="Save Filter View"
      >
        <form onSubmit={handleSaveView} className="space-y-3">
          <Input
            required
            value={viewName}
            onChange={(e) => setViewName(e.target.value)}
            placeholder="e.g. CBSE Delhi Ready for Outreach"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSaveViewModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save View</Button>
          </div>
        </form>
      </Modal>

      {/* Import Excel / CSV Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Schools (Excel / CSV)"
        description="Upload .xlsx or .csv with columns like Name, Website, City, State, Board, Phone, Email."
      >
        <form onSubmit={handleImport} className="space-y-3">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            required
            onChange={(e) => setImportFile(e.target.files?.[0] || null)}
            className="block w-full text-xs file:mr-3 file:rounded file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-indigo-700"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={importing || !importFile}>
              {importing ? "Importing..." : "Upload & Import"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
