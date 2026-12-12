import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { requireAuth, canAccessSchool } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function getUploadRoot(): string {
  const configured = process.env.UPLOAD_DIR || "./uploads";
  return path.isAbsolute(configured)
    ? configured
    : path.join(process.cwd(), configured);
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const fileRecord = await prisma.uploadedFile.findUnique({
    where: { id },
    include: { school: true },
  });

  if (!fileRecord) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  // Enforce RBAC on uploaded files
  if (fileRecord.school) {
    if (!canAccessSchool(auth.user, fileRecord.school)) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }
  } else if (
    auth.user.role !== "ADMIN" &&
    fileRecord.uploadedById !== auth.user.id
  ) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  let buffer: Buffer | null = fileRecord.content
    ? Buffer.from(fileRecord.content)
    : null;

  if (!buffer) {
    const fullPath = path.join(getUploadRoot(), fileRecord.storedName);
    buffer = await fs.readFile(fullPath).catch(() => null);
  }

  if (!buffer) {
    return NextResponse.json(
      { error: "File missing from storage." },
      { status: 404 }
    );
  }

  const isInline =
    fileRecord.mimeType.startsWith("image/") ||
    fileRecord.mimeType === "application/pdf";

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": fileRecord.mimeType,
      "Content-Disposition": `${isInline ? "inline" : "attachment"}; filename="${encodeURIComponent(fileRecord.originalName)}"`,
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const fileRecord = await prisma.uploadedFile.findUnique({
    where: { id },
    include: { school: true },
  });

  if (!fileRecord) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  if (fileRecord.school) {
    if (!canAccessSchool(auth.user, fileRecord.school)) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }
  } else if (
    auth.user.role !== "ADMIN" &&
    fileRecord.uploadedById !== auth.user.id
  ) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  if (!fileRecord.content) {
    const fullPath = path.join(getUploadRoot(), fileRecord.storedName);
    await fs.unlink(fullPath).catch(() => {});
  }
  await prisma.uploadedFile.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
