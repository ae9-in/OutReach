import { NextRequest, NextResponse } from "next/server";
import { requireAuth, schoolScopeWhere } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CONTACTED_STATUSES, POSITIVE_RESPONSE_STATUSES } from "@/lib/constants";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const period = req.nextUrl.searchParams.get("period") || "weekly"; // daily | weekly | monthly
  const isAdmin = auth.user.role === "ADMIN";
  const scope = schoolScopeWhere(auth.user, false);
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    schools,
    aiSessions,
    pitches,
    outreachLogs,
    reviews,
    pendingFollowUps,
  ] = await Promise.all([
    prisma.school.findMany({
      where: scope,
      select: {
        id: true,
        name: true,
        city: true,
        state: true,
        educationBoard: true,
        status: true,
        researchScore: true,
        assignedToId: true,
        ownerId: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.aISession.findMany({
      where: { school: scope },
      select: { id: true, schoolId: true, createdById: true, createdAt: true },
    }),
    prisma.pitch.findMany({
      where: { school: scope },
      select: {
        id: true,
        schoolId: true,
        createdById: true,
        isGenericFlagged: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.outreachLog.findMany({
      where: { school: scope },
      select: {
        id: true,
        schoolId: true,
        createdById: true,
        channel: true,
        occurredAt: true,
        followUpDate: true,
        followUpCompleted: true,
      },
    }),
    prisma.reviewSubmission.findMany({
      where: { school: scope },
      select: {
        id: true,
        schoolId: true,
        decision: true,
        overallRating: true,
        createdAt: true,
      },
    }),
    prisma.outreachLog.findMany({
      where: {
        school: scope,
        followUpCompleted: false,
        followUpDate: { not: null },
      },
      orderBy: { followUpDate: "asc" },
      include: {
        school: { select: { id: true, name: true, city: true, status: true } },
        createdBy: { select: { id: true, name: true } },
      },
    }),
  ]);

  const totalSchools = schools.length;
  const researchInProgress = schools.filter(
    (s) => s.status === "Research in Progress"
  ).length;
  const researchCompleted = schools.filter(
    (s) => !["School Added", "Research in Progress"].includes(s.status)
  ).length;
  const schoolsContacted = schools.filter((s) =>
    CONTACTED_STATUSES.includes(s.status as (typeof CONTACTED_STATUSES)[number])
  ).length;
  const positiveResponses = schools.filter((s) =>
    POSITIVE_RESPONSE_STATUSES.includes(
      s.status as (typeof POSITIVE_RESPONSE_STATUSES)[number]
    )
  ).length;
  const confirmedCollaborations = schools.filter(
    (s) => s.status === "Collaboration Confirmed"
  ).length;
  const pendingReviewCount = schools.filter(
    (s) => s.status === "Pending Review"
  ).length;

  const avgResearchScore =
    totalSchools > 0
      ? Math.round(
          (schools.reduce((acc, s) => acc + s.researchScore, 0) / totalSchools) *
            10
        ) / 10
      : 0;

  const ratedReviews = reviews.filter((r) => r.overallRating !== null);
  const avgQualityRating =
    ratedReviews.length > 0
      ? Math.round(
          (ratedReviews.reduce((a, r) => a + (r.overallRating || 0), 0) /
            ratedReviews.length) *
            10
        ) / 10
      : null;

  const overdueFollowUps = pendingFollowUps.filter(
    (f) => f.followUpDate && new Date(f.followUpDate) < now
  );
  const upcomingFollowUps = pendingFollowUps.filter(
    (f) =>
      f.followUpDate &&
      new Date(f.followUpDate) >= now &&
      new Date(f.followUpDate) <= nextWeek
  );

  // City & Board distributions
  const cityCounts: Record<string, number> = {};
  const boardCounts: Record<string, number> = {};
  const statusCounts: Record<string, number> = {};

  for (const s of schools) {
    const city = s.city?.trim() || "Unknown";
    cityCounts[city] = (cityCounts[city] || 0) + 1;

    const board = s.educationBoard?.trim() || "Unknown";
    boardCounts[board] = (boardCounts[board] || 0) + 1;

    statusCounts[s.status] = (statusCounts[s.status] || 0) + 1;
  }

  const cityDistribution = Object.entries(cityCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const boardDistribution = Object.entries(boardCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const statusDistribution = Object.entries(statusCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  // Time-series buckets for daily (last 14 days), weekly (last 8 weeks), monthly (last 6 months)
  const activitySeries: Array<{
    label: string;
    schoolsAdded: number;
    aiAnalyses: number;
    pitchesPrepared: number;
    outreachActivities: number;
  }> = [];

  if (period === "daily") {
    for (let i = 13; i >= 0; i--) {
      const start = new Date(now);
      start.setDate(now.getDate() - i);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setHours(23, 59, 59, 999);
      const label = start.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
      });
      activitySeries.push({
        label,
        schoolsAdded: schools.filter(
          (x) => x.createdAt >= start && x.createdAt <= end
        ).length,
        aiAnalyses: aiSessions.filter(
          (x) => x.createdAt >= start && x.createdAt <= end
        ).length,
        pitchesPrepared: pitches.filter(
          (x) => x.createdAt >= start && x.createdAt <= end
        ).length,
        outreachActivities: outreachLogs.filter(
          (x) => x.occurredAt >= start && x.occurredAt <= end
        ).length,
      });
    }
  } else if (period === "monthly") {
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(
        now.getFullYear(),
        now.getMonth() - i + 1,
        0,
        23,
        59,
        59,
        999
      );
      const label = start.toLocaleDateString("en-IN", {
        month: "short",
        year: "2-digit",
      });
      activitySeries.push({
        label,
        schoolsAdded: schools.filter(
          (x) => x.createdAt >= start && x.createdAt <= end
        ).length,
        aiAnalyses: aiSessions.filter(
          (x) => x.createdAt >= start && x.createdAt <= end
        ).length,
        pitchesPrepared: pitches.filter(
          (x) => x.createdAt >= start && x.createdAt <= end
        ).length,
        outreachActivities: outreachLogs.filter(
          (x) => x.occurredAt >= start && x.occurredAt <= end
        ).length,
      });
    }
  } else {
    // weekly: last 8 weeks
    for (let i = 7; i >= 0; i--) {
      const end = new Date(now);
      end.setDate(now.getDate() - i * 7);
      end.setHours(23, 59, 59, 999);
      const start = new Date(end);
      start.setDate(end.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      const label = `W-${i === 0 ? "Now" : i}`;
      activitySeries.push({
        label,
        schoolsAdded: schools.filter(
          (x) => x.createdAt >= start && x.createdAt <= end
        ).length,
        aiAnalyses: aiSessions.filter(
          (x) => x.createdAt >= start && x.createdAt <= end
        ).length,
        pitchesPrepared: pitches.filter(
          (x) => x.createdAt >= start && x.createdAt <= end
        ).length,
        outreachActivities: outreachLogs.filter(
          (x) => x.occurredAt >= start && x.occurredAt <= end
        ).length,
      });
    }
  }

  let adminData = null;
  if (isAdmin) {
    const users = await prisma.user.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        designation: true,
        avatarColor: true,
      },
    });

    const userPerformance = users.map((u) => {
      const uSchools = schools.filter((s) => s.assignedToId === u.id);
      const uAvgScore =
        uSchools.length > 0
          ? Math.round(
              (uSchools.reduce((a, s) => a + s.researchScore, 0) /
                uSchools.length) *
                10
            ) / 10
          : 0;
      const uContacted = uSchools.filter((s) =>
        CONTACTED_STATUSES.includes(
          s.status as (typeof CONTACTED_STATUSES)[number]
        )
      ).length;
      const uPositive = uSchools.filter((s) =>
        POSITIVE_RESPONSE_STATUSES.includes(
          s.status as (typeof POSITIVE_RESPONSE_STATUSES)[number]
        )
      ).length;
      const uConfirmed = uSchools.filter(
        (s) => s.status === "Collaboration Confirmed"
      ).length;

      return {
        ...u,
        totalSchools: uSchools.length,
        avgResearchScore: uAvgScore,
        aiSubmissions: aiSessions.filter((a) => a.createdById === u.id).length,
        pitchesPrepared: pitches.filter((p) => p.createdById === u.id).length,
        outreachActivities: outreachLogs.filter((o) => o.createdById === u.id)
          .length,
        schoolsContacted: uContacted,
        positiveResponses: uPositive,
        confirmedCollaborations: uConfirmed,
      };
    });

    adminData = {
      totalUsers: users.length,
      activeUsers: users.filter((u) => u.status === "ACTIVE").length,
      userPerformance,
    };
  }

  return NextResponse.json({
    metrics: {
      totalSchools,
      researchInProgress,
      researchCompleted,
      aiAnalysesCount: aiSessions.length,
      pitchesPreparedCount: pitches.length,
      pendingReviewCount,
      schoolsContacted,
      positiveResponses,
      confirmedCollaborations,
      conversionRate:
        schoolsContacted > 0
          ? Math.round((confirmedCollaborations / schoolsContacted) * 1000) / 10
          : 0,
      avgResearchScore,
      avgQualityRating,
      pendingFollowUpsCount: pendingFollowUps.length,
      overdueFollowUpsCount: overdueFollowUps.length,
      upcomingFollowUpsCount: upcomingFollowUps.length,
    },
    overdueFollowUps: overdueFollowUps.slice(0, 10),
    upcomingFollowUps: upcomingFollowUps.slice(0, 10),
    cityDistribution,
    boardDistribution,
    statusDistribution,
    activitySeries,
    adminData,
  });
}
