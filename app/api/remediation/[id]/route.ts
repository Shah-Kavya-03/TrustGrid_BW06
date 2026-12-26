import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { remediationUpdateSchema } from "@/lib/validation/schemas";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const existing = await prisma.remediationAction.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Remediation action not found." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = remediationUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const updated = await prisma.remediationAction.update({
      where: { id: existing.id },
      data: {
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.assignedTo !== undefined ? { assignedTo: data.assignedTo } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.actionDescription !== undefined
          ? { actionDescription: data.actionDescription }
          : {}),
        ...(data.dueDate !== undefined
          ? { dueDate: data.dueDate ? new Date(data.dueDate) : null }
          : {}),
      },
      include: {
        finding: {
          select: {
            findingTitle: true,
            status: true,
            severity: true,
            requirement: { select: { requirementCode: true, framework: true } },
            asset: { select: { assetName: true } },
            vendor: { select: { vendorName: true } },
          },
        },
      },
    });

    return NextResponse.json({
      remediation: {
        ...updated,
        dueDate: updated.dueDate ? updated.dueDate.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("PATCH /api/remediation/[id] error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to update remediation action.") },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const existing = await prisma.remediationAction.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Remediation action not found." }, { status: 404 });
    }
    await prisma.remediationAction.delete({ where: { id: existing.id } });
    return NextResponse.json({ deleted: true, id: existing.id });
  } catch (error) {
    console.error("DELETE /api/remediation/[id] error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to delete remediation action.") },
      { status: 500 }
    );
  }
}
