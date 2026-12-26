import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const framework = searchParams.get("framework")?.trim() ?? "";
    const category = searchParams.get("category")?.trim() ?? "";
    const search = searchParams.get("search")?.trim().toLowerCase() ?? "";

    const where: Record<string, unknown> = {};
    if (framework && framework !== "All") where.framework = framework;
    if (category && category !== "All") where.complianceCategory = category;

    const rows = await prisma.regulatoryRequirement.findMany({
      where,
      orderBy: [{ framework: "asc" }, { requirementCode: "asc" }],
    });

    const filtered = search
      ? rows.filter((r) =>
          [r.requirementCode, r.title, r.description, r.legalReference, r.complianceCategory]
            .join(" ")
            .toLowerCase()
            .includes(search)
        )
      : rows;

    const categories = Array.from(new Set(rows.map((r) => r.complianceCategory))).sort();

    return NextResponse.json({ requirements: filtered, categories });
  } catch (error) {
    console.error("GET /api/regulations error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to load regulatory requirements.") },
      { status: 500 }
    );
  }
}
