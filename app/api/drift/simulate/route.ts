import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { driftSimulateSchema } from "@/lib/validation/schemas";
import { detectConfigChangeDrift } from "@/compliance-engine/drift/driftDetector";
import { recomputeOrganizationRiskScores } from "@/services/complianceService";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const org = await getActiveOrganization();
    if (!org) return NextResponse.json({ error: "Organization not found." }, { status: 400 });

    const body = await req.json();
    const parsed = driftSimulateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { assetId, parameter, newValue } = parsed.data;
    const asset = await prisma.dataAsset.findFirst({
      where: { id: assetId, organizationId: org.id },
    });
    if (!asset) {
      return NextResponse.json({ error: "Selected data asset not found." }, { status: 404 });
    }

    const updateData: Record<string, boolean | number> = {};
    if (parameter === "logRetentionDays") {
      const numeric = Number(newValue);
      if (Number.isNaN(numeric) || numeric < 0) {
        return NextResponse.json({ error: "Log retention days must be a valid non-negative number." }, { status: 400 });
      }
      updateData.logRetentionDays = Math.round(numeric);
    } else {
      updateData[parameter] = Boolean(newValue);
    }

    const updated = await prisma.dataAsset.update({
      where: { id: asset.id },
      data: updateData,
    });

    await recomputeOrganizationRiskScores(org.id);

    const drifts = detectConfigChangeDrift(asset.id, updated.assetName, asset, updated);
    const created = [];
    for (const d of drifts) {
      const ev = await prisma.driftEvent.create({
        data: {
          assetId: asset.id,
          parameterName: d.parameterName,
          previousValue: d.previousValue,
          currentValue: d.currentValue,
          severity: d.severity,
          recommendation: d.recommendation,
          source: "Simulated Change",
          status: "Open",
        },
        include: { asset: { select: { assetName: true } } },
      });
      created.push(ev);
    }

    return NextResponse.json({
      changed: drifts.length > 0,
      eventsCreated: created.length,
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
        resolvedAt: null,
      })),
    });
  } catch (error) {
    console.error("POST /api/drift/simulate error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to simulate configuration change.") },
      { status: 500 }
    );
  }
}
