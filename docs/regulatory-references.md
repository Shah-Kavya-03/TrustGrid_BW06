# TrustGrid — Regulatory References & Accuracy Notes

> **Important Disclaimer:** TrustGrid is a compliance-readiness MVP using **demonstration rule mappings requiring legal review**. It is NOT a substitute for qualified legal counsel or official regulatory certification.

---

## Primary Official Sources

| Framework | Reference / Notification | Official Source |
|---|---|---|
| **Digital Personal Data Protection Act, 2023** | Passed by Parliament; published in the Official Gazette by MeitY | [MeitY — DPDP Act, 2023](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-act-2023-gDoATo) |
| **Digital Personal Data Protection Rules, 2025** | Notification No. **G.S.R. 846(E)**, notified **13 November 2025** (phased implementation: immediate for Rules 1–2, 17–21; 1 year for Rule 4; 18 months for Rules 3, 5–16, 22–23) | [PIB Press Release — DPDP Rules, 2025](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2189937) |
| **CERT-In Directions, 2022** | **No. 20(3)/2022-CERT-In**, dated **28 April 2022**, issued under Section 70B(6) of the Information Technology Act, 2000 (effective 27 June 2022) | [CERT-In Directions PDF](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf) |

---

## Mapped Requirements in TrustGrid (`lib/constants/regulatory.ts`)

### DPDP Act, 2023
- `DPDP-S4` — Section 4: Grounds for processing personal data
- `DPDP-S5` — Section 5: Notice accompanying consent request
- `DPDP-S6` — Section 6: Consent validity & ease of withdrawal
- `DPDP-S8(2)` — Section 8(2): Data processor engagement under valid contract
- `DPDP-S8(5)` — Section 8(5): Reasonable security safeguards
- `DPDP-S8(6)` — Section 8(6): Personal data breach notification to DPBI & affected Data Principals
- `DPDP-S8(7)` — Section 8(7): Erasure when purpose is no longer served / consent withdrawn
- `DPDP-S11-12` — Sections 11 & 12: Rights to access information, correction, and erasure
- `DPDP-S13` — Sections 8(10) & 13: Grievance redressal mechanism

### DPDP Rules, 2025 (G.S.R. 846(E) — Phased Enforcement)
- `DPDP-R6` — Rule 6: Security safeguards (encryption/masking, access controls, backups, 1-year log visibility target) — *18 months phase*
- `DPDP-R7` — Rule 7: Breach intimation content & workflow — *18 months phase*
- `DPDP-R9` — Rule 9: Published contact information of DPO / designated inquiry person — *18 months phase*
- `DPDP-R14` — Rule 14: Data principal rights & grievance response workflow — *18 months phase*

### CERT-In Directions, 2022 (No. 20(3)/2022-CERT-In)
- `CERTIN-NTP` — Direction (i): ICT system clock sync to NPL/NIC NTP servers
- `CERTIN-6HR` — Direction (ii): Mandatory 6-hour cyber incident reporting
- `CERTIN-LOG` — Direction (iv): Rolling 180-day ICT log retention in Indian jurisdiction
- `CERTIN-POC` — Direction (v): Designated Point of Contact (PoC) to CERT-In

---

## Demonstration Thresholds vs. Official Law

- TrustGrid's **compliance score weights** (`Compliant=100`, `Partially Compliant=55`, `Needs Review=40`, `Non-Compliant=0`) and **risk classification bands** (`0–24 Low`, `25–49 Medium`, `50–74 High`, `75–100 Critical`) are **platform-defined demonstration heuristics** — not statutory ratings or penalties.
- The `60-month` data-retention review threshold in rule `dpdp_retention_erasure` is an illustrative operational flag; actual retention obligations vary by sector and applicable Indian laws.
- All automated checks require human verification by privacy/security/legal teams.
