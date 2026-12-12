import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findDuplicateSchools } from "@/lib/duplicates";
import { calculateAndSaveSchoolScore } from "@/lib/scoring";
import { logActivity } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const skipDuplicates = formData.get("skipDuplicates") !== "false";

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a valid .xlsx or .csv file." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(Buffer.from(arrayBuffer), { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return NextResponse.json(
        { error: "Uploaded spreadsheet has no sheets." },
        { status: 400 }
      );
    }

    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[firstSheetName],
      { defval: "" }
    );

    if (rawRows.length === 0) {
      return NextResponse.json(
        { error: "Spreadsheet is empty." },
        { status: 400 }
      );
    }

    let createdCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];

    const getVal = (row: Record<string, unknown>, keys: string[]) => {
      for (const k of keys) {
        const match = Object.keys(row).find(
          (rk) => rk.trim().toLowerCase() === k.toLowerCase()
        );
        if (match && String(row[match]).trim()) {
          return String(row[match]).trim();
        }
      }
      return null;
    };

    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i];
      const name = getVal(row, ["name", "school name", "school"]);
      if (!name) {
        errors.push(`Row ${i + 2}: Missing school name.`);
        continue;
      }

      const website = getVal(row, ["website", "url", "web"]);
      const address = getVal(row, ["address", "location"]);
      const phone = getVal(row, ["phone", "contact", "telephone"]);
      const email = getVal(row, ["email", "school email"]);

      if (skipDuplicates) {
        const dups = await findDuplicateSchools({
          name,
          website,
          address,
          phone,
          email,
        });
        if (dups.length > 0) {
          skippedCount++;
          continue;
        }
      }

      const yearStr = getVal(row, ["year established", "established", "year"]);
      const strengthStr = getVal(row, [
        "student strength",
        "students",
        "strength",
      ]);

      const school = await prisma.school.create({
        data: {
          name,
          website,
          address,
          city: getVal(row, ["city", "town"]),
          state: getVal(row, ["state", "region"]),
          pincode: getVal(row, ["pincode", "zip", "postal code"]),
          phone,
          email,
          educationBoard: getVal(row, ["education board", "board"]) || "Unknown",
          curriculum: getVal(row, ["curriculum"]),
          gradesOffered: getVal(row, ["grades offered", "grades"]),
          yearEstablished: yearStr ? parseInt(yearStr, 10) || null : null,
          studentStrength: strengthStr ? parseInt(strengthStr, 10) || null : null,
          schoolCategory: getVal(row, ["school category", "category"]),
          schoolGroup: getVal(row, ["school group", "group"]),
          managementType: getVal(row, ["management", "management type"]),
          parentOrganisation: getVal(row, ["parent organisation", "trust"]),
          status: "School Added",
          ownerId: auth.user.id,
          assignedToId: auth.user.id,
          research: { create: {} },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "School Added",
              reason: "Imported from spreadsheet",
              changedById: auth.user.id,
            },
          },
        },
      });

      await calculateAndSaveSchoolScore(school.id);
      createdCount++;
    }

    await logActivity({
      userId: auth.user.id,
      action: "IMPORT_SCHOOLS",
      entityType: "SCHOOL",
      entityId: "BULK",
      details: { createdCount, skippedCount, errorsCount: errors.length },
    });

    return NextResponse.json({
      createdCount,
      skippedCount,
      errors,
    });
  } catch (err) {
    console.error("Import error:", err);
    return NextResponse.json(
      { error: "Failed to parse or import file." },
      { status: 500 }
    );
  }
}
