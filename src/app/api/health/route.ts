import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const userCount = await prisma.user.count();
    return NextResponse.json({
      status: "ok",
      database: "connected",
      seeded: userCount > 0,
    });
  } catch (err) {
    console.error("Health check failed:", err);
    return NextResponse.json(
      {
        status: "error",
        database: "unreachable",
        message:
          "Ensure DATABASE_URL is configured and `npx prisma db push` has been executed.",
      },
      { status: 500 }
    );
  }
}
