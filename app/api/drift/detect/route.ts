import { NextResponse } from "next/server";
import { getActiveOrganization } from "@/lib/organization";
import { runBaselineDriftScan } from "@/services/complianceService";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const org = await getActiveOrganization();
    if (!org) {
      return NextResponse.json({ error: "Organization not found." }, { status: 400 });
    }

    const created = await runBaselineDriftScan(org.id);
    return NextResponse.json({
      newDriftCount: created.length,
      events: created.map((d) => ({
        id: d.id,
        assetId: d.assetId,
        assetName: d.asset.assetName,
        parameterName: d.parameterName,
        previousValue: d.previousValue,
        currentValue: d.currentValue,
        severity: d.severity,
        recommendation: d.recommendation,
        source: d.source,
        status: d.status,
        detectedAt: d.detectedAt.toISOString(),
        resolvedAt: d.resolvedAt ? d.resolvedAt.toISOString() : null,
      })),
    });
  } catch (error) {
    console.error("POST /api/drift/detect error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to run drift baseline scan.") },
      { status: 500 }
    );
  }
}
