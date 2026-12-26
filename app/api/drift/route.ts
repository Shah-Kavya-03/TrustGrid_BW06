import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { toAssetDTO } from "@/services/complianceService";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const org = await getActiveOrganization();
    if (!org) return NextResponse.json({ events: [], assets: [] });

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim() ?? "";

    const where: Record<string, unknown> = { asset: { organizationId: org.id } };
    if (status && status !== "All") where.status = status;

    const [eventsRaw, assetsRaw] = await Promise.all([
      prisma.driftEvent.findMany({
        where,
        orderBy: { detectedAt: "desc" },
        include: { asset: { select: { assetName: true } } },
      }),
      prisma.dataAsset.findMany({
        where: { organizationId: org.id },
        orderBy: { assetName: "asc" },
      }),
    ]);

    return NextResponse.json({
      events: eventsRaw.map((d) => ({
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
      assets: assetsRaw.map(toAssetDTO),
    });
  } catch (error) {
    console.error("GET /api/drift error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to load configuration drift events.") },
      { status: 500 }
    );
  }
}
