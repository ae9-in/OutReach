import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const views = await prisma.savedView.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ views });
}

const schema = z.object({
  name: z.string().min(2).max(80),
  filtersJson: z.string(),
  sortJson: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid saved view." }, { status: 400 });
  }

  const view = await prisma.savedView.create({
    data: {
      userId: auth.user.id,
      name: parsed.data.name.trim(),
      filtersJson: parsed.data.filtersJson,
      sortJson: parsed.data.sortJson || null,
    },
  });

  return NextResponse.json({ view }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required." }, { status: 400 });

  await prisma.savedView.deleteMany({
    where: { id, userId: auth.user.id },
  });

  return NextResponse.json({ ok: true });
}
