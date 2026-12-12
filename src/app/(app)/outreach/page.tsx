"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { PhoneCall, Clock, CheckCircle2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

interface FollowUpRow {
  id: string;
  schoolId: string;
  contactName: string;
  nextAction: string | null;
  followUpDate: string;
  school: { id: string; name: string; city: string | null; status: string };
  createdBy: { id: string; name: string };
}

export default function OutreachQueuePage() {
  const [overdue, setOverdue] = useState<FollowUpRow[]>([]);
  const [upcoming, setUpcoming] = useState<FollowUpRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard");
      if (res.ok) {
        const d = await res.json();
        setOverdue(d.overdueFollowUps || []);
        setUpcoming(d.upcomingFollowUps || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markDone = async (schoolId: string, logId: string) => {
    const res = await fetch(`/api/schools/${schoolId}/outreach/${logId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ followUpCompleted: true }),
    });
    if (res.ok) {
      toast.success("Follow-up marked complete.");
      load();
    }
  };

  const FollowUpCard = ({
    item,
    isOverdue,
  }: {
    item: FollowUpRow;
    isOverdue: boolean;
  }) => (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-3 text-xs">
      <div className="space-y-1 min-w-[220px]">
        <div className="flex items-center gap-2">
          <Link
            href={`/schools/${item.schoolId}?tab=outreach`}
            className="font-semibold hover:text-indigo-600"
          >
            {item.school.name}
          </Link>
          <StatusBadge status={item.school.status} />
          <Badge variant={isOverdue ? "rose" : "amber"}>
            {isOverdue ? "Overdue: " : "Due: "}
            {formatDate(item.followUpDate)}
          </Badge>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
          Contact: <strong>{item.contactName}</strong> • Next:{" "}
          {item.nextAction || "Follow up with school"} • Owner:{" "}
          {item.createdBy?.name}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => markDone(item.schoolId, item.id)}
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Done
        </Button>
        <Link href={`/schools/${item.schoolId}?tab=outreach`}>
          <Button size="sm">
            Log Follow-up <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-base font-semibold tracking-tight flex items-center gap-2">
            <PhoneCall className="h-4 w-4 text-indigo-500" />
            Outreach & Follow-up Queue
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Prioritised overdue and upcoming scheduled follow-ups across your schools.
          </p>
        </div>
        <Link href="/schools?status=Ready%20for%20Outreach">
          <Button size="sm" variant="outline">
            View Ready for Outreach
          </Button>
        </Link>
      </div>

      {loading ? (
        <p className="text-xs text-slate-400">Loading follow-up queue...</p>
      ) : (
        <div className="space-y-4">
          <section className="space-y-2">
            <h2 className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" /> Overdue Follow-ups ({overdue.length})
            </h2>
            {overdue.length === 0 ? (
              <p className="text-xs text-slate-400 rounded border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4">
                No overdue follow-ups.
              </p>
            ) : (
              overdue.map((item) => (
                <FollowUpCard key={item.id} item={item} isOverdue={true} />
              ))
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" /> Upcoming (Next 7 Days) ({upcoming.length})
            </h2>
            {upcoming.length === 0 ? (
              <p className="text-xs text-slate-400 rounded border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-4">
                No upcoming follow-ups scheduled for the next 7 days.
              </p>
            ) : (
              upcoming.map((item) => (
                <FollowUpCard key={item.id} item={item} isOverdue={false} />
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
