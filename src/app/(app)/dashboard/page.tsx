"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import {
  Building2,
  FileSearch,
  Sparkles,
  FileText,
  PhoneCall,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Users,
  Award,
  ArrowUpRight,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";

interface DashboardPayload {
  metrics: {
    totalSchools: number;
    researchInProgress: number;
    researchCompleted: number;
    aiAnalysesCount: number;
    pitchesPreparedCount: number;
    pendingReviewCount: number;
    schoolsContacted: number;
    positiveResponses: number;
    confirmedCollaborations: number;
    conversionRate: number;
    avgResearchScore: number;
    avgQualityRating: number | null;
    pendingFollowUpsCount: number;
    overdueFollowUpsCount: number;
    upcomingFollowUpsCount: number;
  };
  overdueFollowUps: Array<{
    id: string;
    schoolId: string;
    contactName: string;
    nextAction: string | null;
    followUpDate: string;
    school: { id: string; name: string; city: string | null; status: string };
    createdBy: { id: string; name: string };
  }>;
  upcomingFollowUps: Array<{
    id: string;
    schoolId: string;
    contactName: string;
    nextAction: string | null;
    followUpDate: string;
    school: { id: string; name: string; city: string | null; status: string };
    createdBy: { id: string; name: string };
  }>;
  cityDistribution: Array<{ name: string; count: number }>;
  boardDistribution: Array<{ name: string; count: number }>;
  statusDistribution: Array<{ name: string; count: number }>;
  activitySeries: Array<{
    label: string;
    schoolsAdded: number;
    aiAnalyses: number;
    pitchesPrepared: number;
    outreachActivities: number;
  }>;
  adminData: {
    totalUsers: number;
    activeUsers: number;
    userPerformance: Array<{
      id: string;
      name: string;
      email: string;
      role: string;
      status: string;
      designation: string | null;
      avatarColor: string;
      totalSchools: number;
      avgResearchScore: number;
      aiSubmissions: number;
      pitchesPrepared: number;
      outreachActivities: number;
      schoolsContacted: number;
      positiveResponses: number;
      confirmedCollaborations: number;
    }>;
  } | null;
}

export default function DashboardPage() {
  const router = useRouter();
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?period=${period}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-7 w-48 rounded bg-slate-200 dark:bg-zinc-800" />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-20 rounded-md bg-slate-200 dark:bg-zinc-800"
            />
          ))}
        </div>
        <div className="h-64 rounded-md bg-slate-200 dark:bg-zinc-800" />
      </div>
    );
  }

  if (!data) return null;

  const { metrics, adminData } = data;
  const isAdmin = Boolean(adminData);

  const kpis = [
    {
      label: "Total Schools",
      value: metrics.totalSchools,
      sub: `Avg score ${metrics.avgResearchScore}%`,
      href: "/schools",
      icon: Building2,
    },
    {
      label: "Research In Progress",
      value: metrics.researchInProgress,
      sub: `${metrics.researchCompleted} completed`,
      href: "/schools?status=Research%20in%20Progress",
      icon: FileSearch,
    },
    {
      label: "AI Analyses",
      value: metrics.aiAnalysesCount,
      sub: "External AI sessions",
      href: "/schools?hasAi=true",
      icon: Sparkles,
    },
    {
      label: "Personalised Pitches",
      value: metrics.pitchesPreparedCount,
      sub: `${metrics.pendingReviewCount} pending review`,
      href: "/schools?hasPitch=true",
      icon: FileText,
    },
    {
      label: "Schools Contacted",
      value: metrics.schoolsContacted,
      sub: `${metrics.positiveResponses} positive responses`,
      href: "/schools?statusGroup=contacted",
      icon: PhoneCall,
    },
    {
      label: "Positive Responses",
      value: metrics.positiveResponses,
      sub: "Interested / Meeting / Discussion",
      href: "/schools?statusGroup=positive",
      icon: Award,
    },
    {
      label: "Pending Follow-ups",
      value: metrics.pendingFollowUpsCount,
      sub: `${metrics.overdueFollowUpsCount} overdue`,
      href: "/schools?followUp=pending",
      icon: Clock,
      alert: metrics.overdueFollowUpsCount > 0,
    },
    {
      label: "Collaborations",
      value: metrics.confirmedCollaborations,
      sub: `${metrics.conversionRate}% conversion rate`,
      href: "/schools?status=Collaboration%20Confirmed",
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="space-y-4 max-w-[1440px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight">
            {isAdmin
              ? "Organisational Outreach Overview"
              : "My Research & Outreach Dashboard"}
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Live database metrics — click any metric or distribution bar to
            inspect filtered records.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && metrics.pendingReviewCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/schools?status=Pending%20Review")}
              className="border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {metrics.pendingReviewCount} Pending Review
            </Button>
          )}
          <Link href="/schools">
            <Button size="sm">Open School Directory</Button>
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-2.5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link
              key={k.label}
              href={k.href}
              className={cn(
                "group rounded-md border bg-white dark:bg-[#12151c] p-3 transition-colors hover:border-indigo-400 dark:hover:border-indigo-500/70",
                k.alert
                  ? "border-rose-300 dark:border-rose-900/70"
                  : "border-slate-200 dark:border-zinc-800"
              )}
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400">
                <span className="text-[11px] font-medium">{k.label}</span>
                <Icon className="h-3.5 w-3.5 group-hover:text-indigo-500" />
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-xl font-semibold tabular-nums">
                  {k.value}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 dark:text-zinc-700 group-hover:text-indigo-500" />
              </div>
              <p
                className={cn(
                  "text-[11px] mt-0.5 truncate",
                  k.alert
                    ? "text-rose-600 dark:text-rose-400 font-medium"
                    : "text-slate-400 dark:text-zinc-500"
                )}
              >
                {k.sub}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Admin Highlights Strip */}
      {adminData && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Link
            href="/admin?tab=users"
            className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] px-3 py-2 flex items-center justify-between hover:border-indigo-400"
          >
            <div>
              <p className="text-[11px] text-slate-500">Team Members</p>
              <p className="text-sm font-semibold tabular-nums">
                {adminData.activeUsers} active / {adminData.totalUsers} total
              </p>
            </div>
            <Users className="h-4 w-4 text-slate-400" />
          </Link>
          <Link
            href="/schools?statusGroup=research_completed"
            className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] px-3 py-2 flex items-center justify-between hover:border-indigo-400"
          >
            <div>
              <p className="text-[11px] text-slate-500">Avg Completion Score</p>
              <p className="text-sm font-semibold tabular-nums">
                {metrics.avgResearchScore}%
              </p>
            </div>
            <FileSearch className="h-4 w-4 text-slate-400" />
          </Link>
          <Link
            href="/admin?tab=reviews"
            className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] px-3 py-2 flex items-center justify-between hover:border-indigo-400"
          >
            <div>
              <p className="text-[11px] text-slate-500">Avg Review Rating</p>
              <p className="text-sm font-semibold tabular-nums">
                {metrics.avgQualityRating ? `${metrics.avgQualityRating} / 5` : "No reviews yet"}
              </p>
            </div>
            <Star className="h-4 w-4 text-amber-500" />
          </Link>
          <Link
            href="/schools?status=Pending%20Review"
            className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] px-3 py-2 flex items-center justify-between hover:border-indigo-400"
          >
            <div>
              <p className="text-[11px] text-slate-500">Pitches Pending Review</p>
              <p className="text-sm font-semibold tabular-nums">
                {metrics.pendingReviewCount}
              </p>
            </div>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </Link>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Activity Trend */}
        <div className="lg:col-span-2 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-xs font-semibold">
                Research & Outreach Activity Trend
              </h2>
              <p className="text-[11px] text-slate-400">
                Schools added, AI sessions, pitches & outreach logs
              </p>
            </div>
            <div className="inline-flex rounded-md border border-slate-200 dark:border-zinc-800 p-0.5 bg-slate-50 dark:bg-zinc-900">
              {(["daily", "weekly", "monthly"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={cn(
                    "px-2 py-0.5 text-[11px] font-medium rounded capitalize cursor-pointer",
                    period === p
                      ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-2xs"
                      : "text-slate-500 dark:text-zinc-400"
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.activitySeries}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.18)"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  width={26}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: "11px",
                    borderRadius: "6px",
                    border: "1px solid #334155",
                    backgroundColor: "#0f172a",
                    color: "#f8fafc",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="schoolsAdded"
                  name="Schools Added"
                  stroke="#4f46e5"
                  fill="#4f46e5"
                  fillOpacity={0.14}
                  strokeWidth={1.75}
                />
                <Area
                  type="monotone"
                  dataKey="pitchesPrepared"
                  name="Pitches"
                  stroke="#8b5cf6"
                  fill="#8b5cf6"
                  fillOpacity={0.1}
                  strokeWidth={1.75}
                />
                <Area
                  type="monotone"
                  dataKey="outreachActivities"
                  name="Outreach Logs"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.12}
                  strokeWidth={1.75}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Follow-up Alerts Panel */}
        <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3.5 flex flex-col">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-semibold">Follow-up Watchlist</h2>
            <Link
              href="/outreach"
              className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              View queue
            </Link>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto max-h-56 pr-1">
            {data.overdueFollowUps.length === 0 &&
            data.upcomingFollowUps.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No overdue or upcoming follow-ups in the next 7 days.
              </p>
            ) : (
              <>
                {data.overdueFollowUps.map((f) => (
                  <Link
                    key={f.id}
                    href={`/schools/${f.schoolId}?tab=outreach`}
                    className="block rounded border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-2 hover:border-rose-400"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium truncate">
                        {f.school.name}
                      </span>
                      <Badge variant="rose">
                        Overdue {formatDate(f.followUpDate)}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                      {f.contactName} • {f.nextAction || "Follow up required"}
                    </p>
                  </Link>
                ))}
                {data.upcomingFollowUps.map((f) => (
                  <Link
                    key={f.id}
                    href={`/schools/${f.schoolId}?tab=outreach`}
                    className="block rounded border border-slate-200 dark:border-zinc-800 p-2 hover:border-indigo-400"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium truncate">
                        {f.school.name}
                      </span>
                      <Badge variant="amber">
                        Due {formatDate(f.followUpDate)}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                      {f.contactName} • {f.nextAction || "Scheduled follow-up"}
                    </p>
                  </Link>
                ))}
              </>
            )}
          </div>
        </div>
      </div>

      {/* City & Board Distribution */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3.5">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold">City-wise School Distribution</h2>
            <span className="text-[10px] text-slate-400">
              Click bar to filter
            </span>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.cityDistribution}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.18)"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  width={26}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: "11px",
                    borderRadius: "6px",
                    border: "1px solid #334155",
                    backgroundColor: "#0f172a",
                    color: "#f8fafc",
                  }}
                />
                <Bar
                  dataKey="count"
                  name="Schools"
                  fill="#4f46e5"
                  radius={[3, 3, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    if (entry?.name) {
                      router.push(
                        `/schools?city=${encodeURIComponent(String(entry.name))}`
                      );
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3.5">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold">
              Education Board Distribution
            </h2>
            <span className="text-[10px] text-slate-400">
              Click bar to filter
            </span>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.boardDistribution}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.18)"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  width={26}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: "11px",
                    borderRadius: "6px",
                    border: "1px solid #334155",
                    backgroundColor: "#0f172a",
                    color: "#f8fafc",
                  }}
                />
                <Bar
                  dataKey="count"
                  name="Schools"
                  fill="#0ea5e9"
                  radius={[3, 3, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    if (entry?.name) {
                      router.push(
                        `/schools?board=${encodeURIComponent(String(entry.name))}`
                      );
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Status Breakdown Strip */}
      <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3.5">
        <h2 className="text-xs font-semibold mb-2.5">Pipeline Status Breakdown</h2>
        <div className="flex flex-wrap gap-2">
          {data.statusDistribution.map((s) => (
            <Link
              key={s.name}
              href={`/schools?status=${encodeURIComponent(s.name)}`}
              className="inline-flex items-center gap-2 rounded border border-slate-200 dark:border-zinc-800 px-2.5 py-1 hover:border-indigo-400 transition-colors"
            >
              <StatusBadge status={s.name} />
              <span className="text-xs font-semibold tabular-nums">
                {s.count}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* Admin User Performance Table */}
      {adminData && (
        <div className="rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-200 dark:border-zinc-800">
            <div>
              <h2 className="text-xs font-semibold">
                Team Member Research & Outreach Activity
              </h2>
              <p className="text-[11px] text-slate-400">
                Click any user to view their assigned school records
              </p>
            </div>
            <Link
              href="/admin?tab=users"
              className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Manage team
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-zinc-900/60 text-slate-500 dark:text-zinc-400 text-[11px]">
                <tr>
                  <th className="text-left font-medium px-3.5 py-2">Member</th>
                  <th className="text-right font-medium px-3 py-2">Schools</th>
                  <th className="text-right font-medium px-3 py-2">
                    Avg Research %
                  </th>
                  <th className="text-right font-medium px-3 py-2">
                    AI Sessions
                  </th>
                  <th className="text-right font-medium px-3 py-2">Pitches</th>
                  <th className="text-right font-medium px-3 py-2">Outreach</th>
                  <th className="text-right font-medium px-3 py-2">Positive</th>
                  <th className="text-right font-medium px-3.5 py-2">
                    Confirmed
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {adminData.userPerformance.map((u) => (
                  <tr
                    key={u.id}
                    onClick={() =>
                      router.push(`/schools?assignedToId=${u.id}`)
                    }
                    className="hover:bg-slate-50 dark:hover:bg-zinc-900/40 cursor-pointer"
                  >
                    <td className="px-3.5 py-2">
                      <div className="flex items-center gap-2">
                        <div
                          className="h-5 w-5 rounded-full text-[10px] font-semibold text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: u.avatarColor }}
                        >
                          {u.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <span className="font-medium">{u.name}</span>
                          {u.status === "SUSPENDED" && (
                            <Badge variant="rose" className="ml-1.5">
                              Suspended
                            </Badge>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-medium">
                      {u.totalSchools}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {u.avgResearchScore}%
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {u.aiSubmissions}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {u.pitchesPrepared}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {u.outreachActivities}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                      {u.positiveResponses}
                    </td>
                    <td className="px-3.5 py-2 text-right tabular-nums font-semibold text-green-600 dark:text-green-400">
                      {u.confirmedCollaborations}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
