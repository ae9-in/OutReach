import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  DEFAULT_RESEARCH_QUESTIONS,
  DEFAULT_SCORING_WEIGHTS,
} from "../src/lib/constants";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Outreach essential configuration...");

  // 1. App Settings
  await prisma.appSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      organisationName: "Outreach",
      organisationDescription:
        "School research and personalised outreach platform for student competition collaborations.",
      requireAdminApprovalForOutreach: false,
      scoringWeightsJson: JSON.stringify(DEFAULT_SCORING_WEIGHTS),
    },
    update: {},
  });

  // 2. Initial Accounts (credentials stored locally in password.txt)
  const adminHash = await bcrypt.hash("Admin@123", 10);
  const userHash = await bcrypt.hash("User@123", 10);

  await prisma.user.upsert({
    where: { email: "admin@outreach.org" },
    create: {
      name: "Vikram Mehta",
      email: "admin@outreach.org",
      passwordHash: adminHash,
      role: "ADMIN",
      status: "ACTIVE",
      designation: "Head of School Partnerships",
      avatarColor: "#4F46E5",
    },
    update: {},
  });

  await prisma.user.upsert({
    where: { email: "ananya@outreach.org" },
    create: {
      name: "Ananya Iyer",
      email: "ananya@outreach.org",
      passwordHash: userHash,
      role: "USER",
      status: "ACTIVE",
      designation: "Senior Research Associate",
      avatarColor: "#059669",
    },
    update: {},
  });

  await prisma.user.upsert({
    where: { email: "rohan@outreach.org" },
    create: {
      name: "Rohan Kulkarni",
      email: "rohan@outreach.org",
      passwordHash: userHash,
      role: "USER",
      status: "ACTIVE",
      designation: "Outreach Researcher",
      avatarColor: "#0284C7",
    },
    update: {},
  });

  // 3. Configurable Research Questions (default 11 template items)
  const existingQCount = await prisma.researchQuestion.count();
  if (existingQCount === 0) {
    for (const q of DEFAULT_RESEARCH_QUESTIONS) {
      await prisma.researchQuestion.create({
        data: {
          prompt: q.prompt,
          helpText: q.helpText,
          category: q.category,
          sortOrder: q.sortOrder,
          isRequired: true,
          isActive: true,
        },
      });
    }
  }

  console.log("Essential seed complete (no dummy schools or sample data added).");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
