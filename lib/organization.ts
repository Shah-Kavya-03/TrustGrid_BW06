import { prisma } from "@/lib/database/prisma";

export const DEFAULT_ORG_ID = process.env.DEFAULT_ORGANIZATION_ID || "org-apex-001";

/**
 * Resolves the active organization context for organization-level data separation.
 * Falls back to the first organization in the database if the configured ID is absent.
 */
export async function getActiveOrganization() {
  const byId = await prisma.organization.findUnique({
    where: { id: DEFAULT_ORG_ID },
  });
  if (byId) return byId;

  const first = await prisma.organization.findFirst({
    orderBy: { createdAt: "asc" },
  });
  return first;
}
