import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireAuth, schoolScopeWhere } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const format = req.nextUrl.searchParams.get("format") || "xlsx";
  const status = req.nextUrl.searchParams.get("status");
  const city = req.nextUrl.searchParams.get("city");
  const board = req.nextUrl.searchParams.get("board");

  const baseWhere = schoolScopeWhere(auth.user, false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const andConditions: any[] = [];
  if (status && status !== "ALL") andConditions.push({ status });
  if (city && city !== "ALL") andConditions.push({ city });
  if (board && board !== "ALL") andConditions.push({ educationBoard: board });

  const schools = await prisma.school.findMany({
    where: {
      ...baseWhere,
      ...(andConditions.length > 0 ? { AND: andConditions } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      assignedTo: { select: { name: true, email: true } },
      contacts: { take: 3 },
      research: true,
      competitions: { include: { competition: { select: { name: true } } } },
      pitches: { where: { isCurrent: true }, take: 2 },
      outreachLogs: { orderBy: { occurredAt: "desc" }, take: 1 },
    },
  });

  const rows = schools.map((s) => ({
    "School Name": s.name,
    "Branch Label": s.branchLabel || "",
    City: s.city || "",
    State: s.state || "",
    Board: s.educationBoard || "",
    Grades: s.gradesOffered || "",
    "Student Strength": s.studentStrength ?? "",
    Website: s.website || "",
    Phone: s.phone || "",
    Email: s.email || "",
    Status: s.status,
    Priority: s.priority,
    "Research Score (%)": s.researchScore,
    "Assigned To": s.assignedTo.name,
    "Primary Contact": s.contacts[0]
      ? `${s.contacts[0].name} (${s.contacts[0].designation})`
      : "",
    "Contact Email/Phone": s.contacts[0]
      ? s.contacts[0].email || s.contacts[0].phone || ""
      : "",
    "Recommended Competitions": s.competitions
      .map((c) => c.competition.name)
      .join("; "),
    "Key Findings": s.research?.keyFindings || "",
    "Latest Outreach Summary": s.outreachLogs[0]?.summary || "",
    "Next Follow-up": s.outreachLogs[0]?.followUpDate
      ? new Date(s.outreachLogs[0].followUpDate).toISOString().slice(0, 10)
      : "",
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Outreach Schools");

  if (format === "csv") {
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="outreach-schools-${Date.now()}.csv"`,
      },
    });
  }

  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="outreach-schools-${Date.now()}.xlsx"`,
    },
  });
}
