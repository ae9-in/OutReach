import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAndSaveSchoolScore } from "@/lib/scoring";
import { logActivity } from "@/lib/audit";

const sourceSchema = z.object({
  title: z.string().min(2).max(200),
  sourceType: z.string().max(80).default("Website"),
  url: z.string().max(500).optional().nullable(),
  verificationStatus: z
    .enum(["VERIFIED", "PARTIALLY_VERIFIED", "UNVERIFIED", "UNKNOWN"])
    .default("VERIFIED"),
  accessedAt: z.string().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  fileId: z.string().optional().nullable(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const school = await prisma.school.findUnique({ where: { id } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });
  if (!canAccessSchool(auth.user, school)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = sourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid source details." }, { status: 400 });
  }

  const source = await prisma.researchSource.create({
    data: {
      schoolId: id,
      title: parsed.data.title.trim(),
      sourceType: parsed.data.sourceType,
      url: parsed.data.url?.trim() || null,
      verificationStatus: parsed.data.verificationStatus,
      accessedAt: parsed.data.accessedAt
        ? new Date(parsed.data.accessedAt)
        : new Date(),
      notes: parsed.data.notes?.trim() || null,
      fileId: parsed.data.fileId || null,
      createdById: auth.user.id,
    },
    include: {
      file: {
        select: { id: true, originalName: true, mimeType: true, sizeBytes: true },
      },
    },
  });

  await calculateAndSaveSchoolScore(id);
  await logActivity({
    userId: auth.user.id,
    schoolId: id,
    action: "ADD_RESEARCH_SOURCE",
    entityType: "RESEARCH_SOURCE",
    entityId: source.id,
  });

  return NextResponse.json({ source }, { status: 201 });
}
