import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const settings = await prisma.appSettings.findUnique({
    where: { id: "default" },
    select: { organisationName: true },
  });

  return (
    <AppShell
      user={user}
      orgName={settings?.organisationName || "Student Competitions"}
    >
      {children}
    </AppShell>
  );
}
