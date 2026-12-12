import { NextRequest, NextResponse } from "next/server";
import path from "path";
import crypto from "crypto";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ALLOWED_UPLOAD_MIME_TYPES } from "@/lib/constants";
import { logActivity } from "@/lib/audit";

const SERVERLESS_MAX_BYTES = 4 * 1024 * 1024; // 4MB (safe within Vercel serverless body limit)

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const schoolId = formData.get("schoolId")?.toString() || null;
    const category = formData.get("category")?.toString() || "EVIDENCE";

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }

    if (file.size > SERVERLESS_MAX_BYTES) {
      return NextResponse.json(
        { error: "File exceeds maximum size of 4MB." },
        { status: 400 }
      );
    }

    if (file.type && !ALLOWED_UPLOAD_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: `Unsupported file type: ${file.type}` },
        { status: 400 }
      );
    }

    if (schoolId) {
      const school = await prisma.school.findUnique({ where: { id: schoolId } });
      if (!school) {
        return NextResponse.json({ error: "School not found." }, { status: 404 });
      }
      if (!canAccessSchool(auth.user, school)) {
        return NextResponse.json({ error: "Access denied." }, { status: 403 });
      }
    }

    const safeExt = path
      .extname(file.name)
      .replace(/[^a-zA-Z0-9.]/g, "")
      .slice(0, 12);
    const storedName = `${crypto.randomUUID()}${safeExt}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const record = await prisma.uploadedFile.create({
      data: {
        schoolId,
        uploadedById: auth.user.id,
        originalName: file.name.slice(0, 200),
        storedName,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        content: buffer,
        category,
      },
      select: {
        id: true,
        schoolId: true,
        uploadedById: true,
        originalName: true,
        storedName: true,
        mimeType: true,
        sizeBytes: true,
        category: true,
        createdAt: true,
      },
    });

    await logActivity({
      userId: auth.user.id,
      schoolId,
      action: "UPLOAD_FILE",
      entityType: "UPLOADED_FILE",
      entityId: record.id,
      details: { originalName: record.originalName, sizeBytes: record.sizeBytes },
    });

    return NextResponse.json({ file: record }, { status: 201 });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
