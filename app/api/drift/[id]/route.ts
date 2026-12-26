import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getActiveOrganization } from "@/lib/organization";
import { driftUpdateSchema } from "@/lib/validation/schemas";
import { recomputeOrganizationRiskScores } from "@/services/complianceService";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const org = await getActiveOrganization();
    if (!org) return NextResponse.json({ error: "Organization not found." }, { status: 404 });

    const existing = await prisma.driftEvent.findFirst({
      where: { id: params.id, asset: { organizationId: org.id } },
      include: { asset: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Drift event not found." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = driftUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { status, restoreBaseline } = parsed.data;

    if (restoreBaseline) {
      const restoreData: Record<string, boolean | number> = {};
      if (existing.parameterName === "Encryption") {
        restoreData.encryptionEnabled = existing.asset.expectedEncryption;
      } else if (existing.parameterName === "Access Control") {
        restoreData.accessControlEnabled = existing.asset.expectedAccessControl;
      } else if (existing.parameterName === "Logging") {
        restoreData.loggingEnabled = existing.asset.expectedLogging;
      } else if (existing.parameterName === "Log Retention Days") {
        restoreData.logRetentionDays = existing.asset.expectedLogRetention;
      }
      if (Object.keys(restoreData).length > 0) {
        await prisma.dataAsset.update({
          where: { id: existing.assetId },
          data: restoreData,
        });
        await recomputeOrganizationRiskScores(org.id);
      }
    }

    const updated = await prisma.driftEvent.update({
      where: { id: existing.id },
      data: {
        status,
        resolvedAt: status === "Resolved" ? new Date() : null,
      },
      include: { asset: { select: { assetName: true } } },
    });

    return NextResponse.json({
      event: {
        id: updated.id,
        assetId: updated.assetId,
        assetName: updated.asset.assetName,
        parameterName: updated.parameterName,
        previousValue: updated.previousValue,
        currentValue: updated.currentValue,
        severity: updated.severity,
        recommendation: updated.recommendation,
        source: updated.source,
        status: updated.status,
        detectedAt: updated.detectedAt.toISOString(),
        resolvedAt: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
      },
    });
  } catch (error) {
    console.error("PATCH /api/drift/[id] error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to update drift event.") },
      { status: 500 }
    );
  }
}
