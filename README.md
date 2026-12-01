# RootCause Gov — Preventive Grievance Analytics

An analytics platform for public-sector department officers that detects recurring grievance patterns, diagnoses likely service-delivery root causes, and recommends preventive interventions to reduce repeat complaints—rather than merely optimizing ticket classification or closure speed.

## Core Capabilities

- **Executive Overview (Prevention Command Center):** Tracks Repeat Complaint Rate (%), Chronic Hotspots Active, Preventable Volume, Estimated Quarterly Complaints Avoided, and Post-Intervention Drop (%) alongside first-time vs. repeat complaint trends.
- **Pattern & Cluster Explorer:** Ward × Department recurrence matrix, contractor SLA/reopen concentration charts, failing asset/route concentration, and an interactive Cluster Evidence Drawer inspecting underlying grievance tickets.
- **Root-Cause & Intervention Workbench:** Inspectable client-side analytics engine (`src/utils/analyticsEngine.ts`) correlating reopen loops, rainfall/weather signals, contractor concentration, billing-cycle spikes, and SLA breaches to surface ranked root causes with confidence scores, operational evidence, SOP steps, and one-click intervention deployment.
- **Intervention Impact Tracker:** Kanban board & status table (`Recommended`, `Assigned`, `In Progress`, `Verified Impact`), Before vs. After repeat-rate chart, CSV Action Brief export, and printable summary.
- **Live CSV / JSON Ingestion:** Upload custom grievance datasets with schema validation, inline error reporting, and a downloadable sample CSV template.

## Tech Stack

- React 19 + TypeScript (`strict: true`) + Vite 6
- Tailwind CSS v4
- Recharts + Lucide React

## Local Development

```bash
npm install
npm run dev
```

## Verification

```bash
npx tsc --noEmit
npm run lint
npm run build
```
