import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { runAssessmentSchema } from "@/lib/validation/schemas";
import { executeAndPersistAssessment } from "@/services/complianceService";
import { parseJsonArray, getSafeErrorMessage } from "@/lib/utils";
import type { FrameworkScore } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const org = await getActiveOrganization();
    if (!org) return NextResponse.json({ assessments: [] });

    const rows = await prisma.assessment.findMany({
      where: { organizationId: org.id },
      orderBy: { createdAt: "desc" },
    });

    const assessments = rows.map((a) => ({
      ...a,
      frameworkScores: parseJsonArray<FrameworkScore>(a.frameworkScoresJson),
      createdAt: a.createdAt.toISOString(),
    }));

    return NextResponse.json({ assessments });
  } catch (error) {
    console.error("GET /api/assessments error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to load assessments.") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const org = await getActiveOrganization();
    if (!org) {
      return NextResponse.json(
        { error: "Organization record not found. Run database seed first." },
        { status: 400 }
      );
    }

    let rawBody: Record<string, unknown> = {};
    try {
      rawBody = await req.json();
    } catch {
      // Allow empty POST body
    }

    const parsed = runAssessmentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid assessment name.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const created = await executeAndPersistAssessment(org.id, parsed.data.assessmentName);
    return NextResponse.json(
      {
        assessment: {
          ...created,
          frameworkScores: parseJsonArray<FrameworkScore>(created.frameworkScoresJson),
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/assessments error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to run compliance assessment.") },
      { status: 500 }
    );
  }
}
