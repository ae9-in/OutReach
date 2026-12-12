import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { findDuplicateSchools } from "@/lib/duplicates";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const duplicates = await findDuplicateSchools({
    name: body.name,
    website: body.website,
    address: body.address,
    phone: body.phone,
    email: body.email,
    excludeId: body.excludeId,
  });

  return NextResponse.json({ duplicates });
}
