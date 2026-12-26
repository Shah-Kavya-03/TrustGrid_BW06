import { NextResponse } from "next/server";
import { getDashboardData } from "@/services/complianceService";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getDashboardData();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Dashboard API error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to load dashboard metrics.") },
      { status: 500 }
    );
  }
}
