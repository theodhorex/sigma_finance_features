# Architecture

## Runtime Shape

The project is a Next.js App Router application. Route entry points are server components or route handlers. Interactive UI is isolated in two client components. Prisma is used directly from server-only code and API handlers; no separate service layer or external API is present.

## High-Level System Architecture

```mermaid
flowchart LR
  Browser[Browser]
  Dashboard["/ dashboard\nFinanceDashboardClient"]
  Review["/review\nReviewClient"]
  ImportAPI["/api/import\nGET / POST"]
  GenerateAPI["/api/generate\nPOST"]
  ReviewAPI["/api/review\nGET / PATCH"]
  ResetAPI["/api/reset\nPOST"]
  SaldoAPI["/api/saldo-awal\nPOST"]
  ExportAPI["/api/reports/export\nGET"]
  Reports["lib/reports.ts\nreport calculations"]
  Matcher["lib/ruleMatching.ts\nkeyword matching"]
  Prisma["lib/prisma.ts\nPrisma Client + MariaDB adapter"]
  DB[(MySQL / MariaDB)]
  XLSX[xlsx parser]

  Browser --> Dashboard
  Browser --> Review
  Dashboard --> ImportAPI
  Dashboard --> GenerateAPI
  Dashboard --> ResetAPI
  Dashboard --> SaldoAPI
  Dashboard --> ExportAPI
  Review --> ReviewAPI
  Dashboard --> Reports
  ImportAPI --> XLSX
  GenerateAPI --> Matcher
  Reports --> Prisma
  Matcher --> Prisma
  ImportAPI --> Prisma
  GenerateAPI --> Prisma
  ReviewAPI --> Prisma
  ResetAPI --> Prisma
  SaldoAPI --> Prisma
  ExportAPI --> Reports
  Prisma --> DB
```

## Main Application Data Flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as app/page.tsx
  participant R as lib/reports.ts
  participant D as Database
  participant C as Dashboard client
  participant I as /api/import
  participant G as /api/generate

  B->>P: GET / (optional ?entitas=)
  P->>R: buatLaporan(entitasValid)
  R->>D: aggregate Account and JournalEntry
  D-->>R: balances
  R-->>P: serialized report props
  P-->>C: render dashboard
  C->>I: GET recent imports
  I->>D: find newest batches
  D-->>I: batches
  I-->>C: JSON history
  C->>I: POST multipart file + kategori + entitas
  I->>I: parse first sheet
  I->>D: create ImportBatch MENUNGGU + ImportRow rows
  I-->>C: staging summary
  C->>G: POST generate
  G->>D: load rules, Kas 1000, suspense 9999
  G->>G: match rows per category
  G->>D: create JournalEntry rows, close batch SELESAI
  G-->>C: generate counters
```

## Import and Generate Workflow

Two stages: `/api/import` stages raw rows, `/api/generate` classifies them and posts journals.

```mermaid
flowchart TD
  Start[Select or drop CSV/XLSX in a category slot] --> Validate{Filename suffix, size, category, entity valid?}
  Validate -- No --> BadRequest[HTTP 400 error]
  Validate -- Yes --> Parse[Read first worksheet with xlsx, raw:true]
  Parse --> Rows[Parse date dd/mm/yyyy, description, amount]
  Rows --> Stage[Create ImportBatch MENUNGGU + ImportRow rows]
  Stage --> Summary[Return staging summary]
  Summary --> Gen[POST /api/generate]
  Gen --> Claim{Atomic claim: status still MENUNGGU?}
  Claim -- No --> Skip[Count as batchDilewati, skip]
  Claim -- Yes --> Context[Load rules for category, Kas 1000, suspense 9999]
  Context --> Match{Longest keyword match?}
  Match -- Yes --> Auto[OTOMATIS: matched account vs Kas]
  Match -- No --> Review[PERLU_REVIEW: suspense on the category's side]
  Auto --> Persist[Persist in chunks of 1000]
  Review --> Persist
  Persist --> Complete[Close batch SELESAI, return counters]
  Persist -. failure .-> Failed[Mark batch GAGAL, count batchGagal]
```

## Manual Review Workflow

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as /review server page
  participant D as Database
  participant C as ReviewClient
  participant A as /api/review PATCH

  B->>P: GET /review
  P->>D: find PERLU_REVIEW entries and accounts
  D-->>P: entries and account choices
  P-->>C: serialized props
  C->>A: entryId, accountId, optional keyword
  A->>D: replace only the side holding suspense 9999, TERVERIFIKASI
  A->>D: optionally create MappingRule at the target account's normal balance
  D-->>A: updated entry
  A-->>C: JSON response
  C->>C: remove corrected entry from local state
```

## Rendering and State Boundaries

- `app/page.tsx` and `app/review/page.tsx` are async server components and own initial database reads.
- `FinanceDashboardClient.tsx` owns browser state for imports, upload feedback, entity tabs, generate, reset, and the opening-balance input.
- `ReviewClient.tsx` owns browser state for each pending entry's selection and submission.
- `components/ui/` is presentational only (icon set and shared shell); it declares no hooks and no `"use client"`, so it renders from both server and client components.
- `app/error.tsx` and `app/not-found.tsx` provide the route-level error and 404 surfaces.
- There are no server actions, middleware, route guards, client state libraries, explicit cache directives, or loading files.

## Architectural Constraints and Risks

- The application currently has no authentication or authorization boundary; `POST /api/reset` is destructive and unguarded at the API level.
- Database access is coupled to hard-coded account codes `1000` and `9999`.
- A batch left in `DIPROSES` by a process failure is never retried automatically.
- Report generation performs a second balance aggregation when an entity filter is active, and should be treated as a shared performance hotspot.
- Upload parsing and staging happen in one request and the file is fully buffered in memory, capped at 5 MB.
- The balance sheet is always combined across entities; only profit-and-loss accepts an entity filter.
