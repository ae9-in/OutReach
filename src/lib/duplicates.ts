import { prisma } from "./prisma";
import { extractDomain } from "./utils";

export async function findDuplicateSchools(params: {
  name?: string | null;
  website?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  excludeId?: string;
}) {
  const domain = extractDomain(params.website);
  const candidates = await prisma.school.findMany({
    where: {
      deletedAt: null,
      ...(params.excludeId ? { id: { not: params.excludeId } } : {}),
    },
    select: {
      id: true,
      name: true,
      city: true,
      website: true,
      address: true,
      phone: true,
      email: true,
      branchLabel: true,
    },
  });

  const nameClean = params.name?.trim().toLowerCase() || "";
  const addressClean = params.address?.trim().toLowerCase() || "";
  const phoneClean = params.phone?.replace(/\D/g, "") || "";
  const emailClean = params.email?.trim().toLowerCase() || "";

  const matches: Array<{
    id: string;
    name: string;
    city: string | null;
    branchLabel: string | null;
    reason: string;
  }> = [];

  for (const s of candidates) {
    const reasons: string[] = [];
    if (
      nameClean &&
      nameClean.length >= 4 &&
      (s.name.toLowerCase() === nameClean ||
        s.name.toLowerCase().includes(nameClean) ||
        nameClean.includes(s.name.toLowerCase()))
    ) {
      reasons.push("Similar school name");
    }
    const sDomain = extractDomain(s.website);
    if (domain && sDomain && domain === sDomain) {
      reasons.push("Same website domain");
    }
    if (
      addressClean &&
      addressClean.length >= 8 &&
      s.address &&
      s.address.toLowerCase().includes(addressClean.slice(0, 12))
    ) {
      reasons.push("Matching address");
    }
    const sPhone = s.phone?.replace(/\D/g, "") || "";
    if (phoneClean.length >= 7 && sPhone.length >= 7 && sPhone === phoneClean) {
      reasons.push("Same phone number");
    }
    if (emailClean && s.email && s.email.toLowerCase() === emailClean) {
      reasons.push("Same email");
    }

    if (reasons.length > 0) {
      matches.push({
        id: s.id,
        name: s.name,
        city: s.city,
        branchLabel: s.branchLabel,
        reason: reasons.join(", "),
      });
    }
  }

  return matches;
}
