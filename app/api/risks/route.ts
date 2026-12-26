import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import {
  recomputeOrganizationRiskScores,
  toAssetDTO,
  toVendorDTO,
} from "@/services/complianceService";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const org = await getActiveOrganization();
    if (!org) {
      return NextResponse.json({
        assets: [],
        vendors: [],
        summary: { avgAssetRisk: 0, avgVendorRisk: 0, criticalCount: 0, highCount: 0, mediumCount: 0, lowCount: 0 },
      });
    }

    await recomputeOrganizationRiskScores(org.id);

    const [assetsRaw, vendorsRaw] = await Promise.all([
      prisma.dataAsset.findMany({
        where: { organizationId: org.id },
        orderBy: { riskScore: "desc" },
      }),
      prisma.vendor.findMany({
        where: { organizationId: org.id },
        orderBy: { riskScore: "desc" },
      }),
    ]);

    const assets = assetsRaw.map(toAssetDTO);
    const vendors = vendorsRaw.map(toVendorDTO);
    const allScores = [...assets.map((a) => a.riskLevel), ...vendors.map((v) => v.riskLevel)];

    const avgAssetRisk =
      assets.length > 0
        ? Math.round(assets.reduce((acc, a) => acc + a.riskScore, 0) / assets.length)
        : 0;
    const avgVendorRisk =
      vendors.length > 0
        ? Math.round(vendors.reduce((acc, v) => acc + v.riskScore, 0) / vendors.length)
        : 0;

    return NextResponse.json({
      assets,
      vendors,
      summary: {
        avgAssetRisk,
        avgVendorRisk,
        criticalCount: allScores.filter((l) => l === "Critical").length,
        highCount: allScores.filter((l) => l === "High").length,
        mediumCount: allScores.filter((l) => l === "Medium").length,
        lowCount: allScores.filter((l) => l === "Low").length,
      },
    });
  } catch (error) {
    console.error("GET /api/risks error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to load risk analysis.") },
      { status: 500 }
    );
  }
}
