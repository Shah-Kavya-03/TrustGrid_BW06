import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { remediationCreateSchema } from "@/lib/validation/schemas";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim() ?? "";
    const priority = searchParams.get("priority")?.trim() ?? "";
    const search = searchParams.get("search")?.trim().toLowerCase() ?? "";

    const where: Record<string, unknown> = {};
    if (status && status !== "All") where.status = status;
    if (priority && priority !== "All") where.priority = priority;

    const rows = await prisma.remediationAction.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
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

    const filtered = search
      ? rows.filter((r) =>
          [
            r.actionDescription,
            r.rationale,
            r.assignedTo,
            r.finding?.findingTitle ?? "",
            r.finding?.requirement?.requirementCode ?? "",
          ]
            .join(" ")
            .toLowerCase()
            .includes(search)
        )
      : rows;

    const priorityRank: Record<string, number> = {
      Critical: 0,
      High: 1,
      Medium: 2,
      Low: 3,
    };

    const sorted = filtered.sort((a, b) => {
      if (a.status === "Resolved" && b.status !== "Resolved") return 1;
      if (a.status !== "Resolved" && b.status === "Resolved") return -1;
      return (priorityRank[a.priority] ?? 4) - (priorityRank[b.priority] ?? 4);
    });

    return NextResponse.json({
      remediations: sorted.map((r) => ({
        ...r,
        dueDate: r.dueDate ? r.dueDate.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/remediation error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to load remediation actions.") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = remediationCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const created = await prisma.remediationAction.create({
      data: {
        findingId: data.findingId || null,
        dedupeKey: `manual:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
        actionDescription: data.actionDescription,
        rationale: data.rationale,
        assignedTo: data.assignedTo,
        priority: data.priority,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        status: "Open",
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

    return NextResponse.json(
      {
        remediation: {
          ...created,
          dueDate: created.dueDate ? created.dueDate.toISOString() : null,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/remediation error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to create remediation action.") },
      { status: 500 }
    );
  }
}
