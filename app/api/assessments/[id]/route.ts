import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { parseJsonArray, getSafeErrorMessage } from "@/lib/utils";
import type { FrameworkScore } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const org = await getActiveOrganization();
    if (!org) return NextResponse.json({ error: "Organization not found." }, { status: 404 });

    const assessment = await prisma.assessment.findFirst({
      where: { id: params.id, organizationId: org.id },
      include: {
        findings: {
          orderBy: [{ riskScore: "desc" }, { findingTitle: "asc" }],
          include: {
            requirement: {
              select: {
                requirementCode: true,
                framework: true,
                title: true,
                legalReference: true,
              },
            },
            asset: { select: { assetName: true } },
            vendor: { select: { vendorName: true } },
          },
        },
      },
    });

    if (!assessment) {
      return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
    }

    return NextResponse.json({
      assessment: {
        ...assessment,
        frameworkScores: parseJsonArray<FrameworkScore>(assessment.frameworkScoresJson),
        createdAt: assessment.createdAt.toISOString(),
        findings: assessment.findings.map((f) => ({
          ...f,
          createdAt: f.createdAt.toISOString(),
        })),
      },
    });
  } catch (error) {
    console.error("GET /api/assessments/[id] error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to load assessment details.") },
      { status: 500 }
    );
  }
}
