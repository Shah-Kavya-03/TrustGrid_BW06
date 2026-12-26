import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "TrustGrid — DPDP & CERT-In Compliance Readiness Platform",
  description:
    "Rule-based compliance readiness, personal-data inventory, vendor risk management, configuration drift detection, and reporting for DPDP Act 2023, DPDP Rules 2025, and CERT-In Directions 2022.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
