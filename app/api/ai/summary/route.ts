import { NextResponse } from "next/server";
import { getDashboardData } from "@/services/complianceService";
import { getActiveOrganization } from "@/lib/organization";
import { buildDeterministicExecutiveSummary } from "@/compliance-engine/recommendations/recommendationEngine";
import { getSafeErrorMessage } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * Optional local AI executive summary endpoint.
 * Attempts local Ollama first (only if user has Ollama running locally).
 * Gracefully falls back to the deterministic rule-based summary — zero paid APIs required.
 */
export async function POST() {
  try {
    const [org, dashboard] = await Promise.all([
      getActiveOrganization(),
      getDashboardData(),
    ]);
    if (!org) {
      return NextResponse.json({ error: "Organization not found." }, { status: 404 });
    }

    const topIssues = dashboard.recentFindings
      .slice(0, 4)
      .map((f) => `[${f.severity}] ${f.findingTitle}: ${f.recommendation}`);

    const deterministicSummary = buildDeterministicExecutiveSummary({
      organizationName: org.name,
      complianceScore: dashboard.totals.complianceScore,
      frameworkScores: dashboard.frameworkScores,
      assetCount: dashboard.totals.assets,
      vendorCount: dashboard.totals.vendors,
      criticalFindings: dashboard.totals.criticalFindings,
      highFindings: dashboard.totals.highFindings,
      openDriftEvents: dashboard.totals.openDriftEvents,
      openRemediations: dashboard.totals.openRemediations,
      topIssues,
    });

    const baseUrl = (org.ollamaBaseUrl || process.env.OLLAMA_BASE_URL || "").trim().replace(/\/$/, "");
    const model = (org.ollamaModel || process.env.OLLAMA_MODEL || "llama3.2").trim();

    if (baseUrl.startsWith("http://127.0.0.1") || baseUrl.startsWith("http://localhost")) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const prompt = `Summarize the following DPDP & CERT-In compliance readiness report concisely in 4 bullet points with zero invented legal citations:\n\n${deterministicSummary}`;
        const res = await fetch(`${baseUrl}/api/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model, prompt, stream: false }),
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (res.ok) {
          const data = (await res.json()) as { response?: string };
          if (data.response && data.response.trim().length > 20) {
            return NextResponse.json({
              source: `Local Ollama (${model})`,
              summary: data.response.trim(),
            });
          }
        }
      } catch {
        // Local Ollama not running; fall through cleanly to deterministic engine
      }
    }

    return NextResponse.json({
      source: "Deterministic Rule Engine (No Local AI Required)",
      summary: deterministicSummary,
    });
  } catch (error) {
    console.error("POST /api/ai/summary error:", error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, "Failed to generate executive summary.") },
      { status: 500 }
    );
  }
}
