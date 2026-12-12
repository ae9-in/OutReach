import { NextRequest, NextResponse } from "next/server";
import { requireAuth, schoolScopeWhere } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length < 2) {
    return NextResponse.json({
      schools: [],
      contacts: [],
      pitches: [],
      competitions: [],
    });
  }

  const scope = schoolScopeWhere(auth.user, false);

  const [schools, contacts, pitches, competitions] = await Promise.all([
    prisma.school.findMany({
      where: {
        ...scope,
        OR: [
          { name: { contains: q } },
          { city: { contains: q } },
          { educationBoard: { contains: q } },
          { schoolGroup: { contains: q } },
          {
            research: {
              OR: [
                { keyFindings: { contains: q } },
                { plainTextSummary: { contains: q } },
                { uniqueCharacteristics: { contains: q } },
                { academicAchievements: { contains: q } },
                { previousCompetitions: { contains: q } },
              ],
            },
          },
        ],
      },
      take: 8,
      select: {
        id: true,
        name: true,
        city: true,
        status: true,
        educationBoard: true,
        researchScore: true,
      },
    }),
    prisma.schoolContact.findMany({
      where: {
        school: scope,
        OR: [
          { name: { contains: q } },
          { designation: { contains: q } },
          { email: { contains: q } },
        ],
      },
      take: 6,
      select: {
        id: true,
        name: true,
        designation: true,
        schoolId: true,
        school: { select: { name: true } },
      },
    }),
    prisma.pitch.findMany({
      where: {
        school: scope,
        OR: [
          { title: { contains: q } },
          { personalisedOpening: { contains: q } },
          { whyThisSchool: { contains: q } },
        ],
      },
      take: 6,
      select: {
        id: true,
        title: true,
        pitchType: true,
        schoolId: true,
        school: { select: { name: true } },
      },
    }),
    prisma.competition.findMany({
      where: {
        isActive: true,
        OR: [
          { name: { contains: q } },
          { categories: { contains: q } },
          { shortSummary: { contains: q } },
        ],
      },
      take: 5,
      select: {
        id: true,
        name: true,
        format: true,
        eligibleGrades: true,
      },
    }),
  ]);

  return NextResponse.json({ schools, contacts, pitches, competitions });
}
