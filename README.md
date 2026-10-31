# SIGMA Finance (v2)

Management information and bookkeeping system for Ichibot's internal finances. It records income, expenses, assets, account transfers, and liabilities from spreadsheet files (CSV/XLSX), posts every transaction as a balanced double-entry journal, and presents a dashboard, Profit & Loss, a Balance Sheet, and PDF reports.

Version 2 is a rewrite of the earlier `sigma_finance` project: the data structure was cleaned up, the accounting logic is balanced (Debit = Credit), and the interface was rebuilt. It is a **feature module that will later be merged into the company's master system**, so it deliberately has **no authentication** and keeps its components modular.

> **Status:** `v2.0.0`. Core features are complete and under active development. See [Known limitations](#known-limitations) and [Roadmap](#roadmap).
> **Branches:** `main` holds v2 (tag `v2.0.0`). The previous `sigma_finance` history is preserved on `main` as the second parent of the merge and tagged `main-lama-sebelum-v2` (`git checkout main-lama-sebelum-v2` to browse it).

## Screenshots

| | |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) **Dashboard**: summary cards, chart, top expense categories, upload history | ![Recording](docs/screenshots/pencatatan.png) **Recording**: upload per type with a preview before saving |
| ![Upload detail](docs/screenshots/detail-unggahan.png) **Upload detail**: click a history row to see the saved rows (and failed rows) of that file | ![Income](docs/screenshots/pemasukan.png) **Income**: filters, status, USD with IDR equivalent |
| ![Assets](docs/screenshots/aset.png) **Assets pillar**: target categories with balances and "add category" | ![Liabilities](docs/screenshots/liabilitas.png) **Liabilities**: outstanding debts, payments, per-category tabs |
| ![Rules](docs/screenshots/aturan-kategorisasi.png) **Categorization rules**: keyword rules with priority and journal logic | |

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16.4 (App Router, `cacheComponents`, partial prefetching), React 19.3 |
| Language & styling | TypeScript, Tailwind CSS 4 |
| Database | MySQL / MariaDB via Prisma 7.10.1 + `@prisma/adapter-mariadb` |
| Charts | Recharts 3.10 |
| File import | CSV (custom parser) and XLSX/XLS (`xlsx` 0.20.3 from the SheetJS CDN) |
| Tests | Vitest (539 tests) |
| CI | GitHub Actions: type check, lint, tests |
| Package manager | pnpm |

> This Next.js version has changes that differ from older versions. Read the guides in `node_modules/next/dist/docs/` before changing code (see `AGENTS.md`).
> `xlsx` is installed from `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` because the npm registry stops at the vulnerable 0.18.5.

## Getting started

Prerequisites: Node.js, pnpm, and a running MySQL/MariaDB server.

```bash
pnpm install
cp .env.example .env        # fill in DATABASE_URL, do not commit it
pnpm prisma migrate deploy  # create the tables
pnpm db:seed                # initial target categories and 48 categorization rules
pnpm dev                    # http://localhost:3000
```

Note: `pnpm build` needs a reachable database, because some routes are prerendered.

Optional, to move data from the legacy system's database (read-only, it is not modified; configure the source in `scripts/import-legacy.ts`):

```bash
pnpm db:import-legacy
pnpm db:verify              # check row counts and journal balance
```

### Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | MySQL connection URL, e.g. `mysql://user:password@localhost:3306/finance` |
| `USD_IDR_RATE` | (optional) USD to IDR exchange rate. The rate is locked at a fixed 15,500 and no public API is called; set this variable only to override it |
| `CRON_SECRET` | (optional) Shared secret required in the `x-cron-secret` header when calling `POST /api/depresiasi/otomatis` from an external scheduler |

### Commands

| Command | Purpose |
|---|---|
| `pnpm dev` / `build` / `start` | Run, build, and run the production build |
| `pnpm lint` | ESLint |
| `pnpm exec tsc --noEmit` | Type check |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm db:seed` | Seed the initial target categories and rules (idempotent) |
| `pnpm db:import-legacy` | Copy legacy system data into the new schema (idempotent) |
| `pnpm db:verify` | Verify row counts and journals |

## Features

The sidebar is grouped as **Dashboard**, **Input Data** (Recording, Category Rules), **Transactions** (Income, Expenses, Account Transfers), and **Financial Position** (Assets, Liabilities, Equity). The interface is in Indonesian; dark and light themes are available, and the sidebar becomes a drawer on small screens.

**Dashboard** (`/`)
- Four summary cards: total income, expenses, net (profit/loss), and net book value of assets.
- Top 5 expense categories; Profit & Loss and Balance Sheet breakdown with a business-line filter (All, Robotics, Store, Project).
- Financial chart (Recharts): monthly/yearly, bar/line, month and year selection.
- Latest upload history. **Click a row** to open a dialog with the rows that were saved from that file, grouped by type, plus the rows that failed (`GET /api/upload/[id]`).
- Opening cash balance card (`/api/saldo-awal/kas`) and report panel with CSV exports and the PDF report.
- Automatic refresh: 30-second polling that pauses while the tab is hidden and refreshes immediately when the tab becomes active again, the connection returns, or after a successful upload. The endpoint uses an ETag, so polling without changes is cheap.

**Recording** (`/pencatatan`)
- CSV/XLSX upload per type (Income, Expenses, Assets, Account Transfers, Liabilities), up to 10 MB, with a **preview before saving**: number of valid rows, per-row errors (with the row number), duplicates, and the auto-categorization result. Saving is one database transaction.
- Dates `DD/MM/YYYY`, Excel serials, or ISO; amounts such as `1.000.000`, `1,234.56`, or `Rp 5.000`; summary rows such as `Total` are skipped.
- Downloadable CSV templates and upload history.

**Transactions**
- **Income** (`/pemasukan`), **Expenses** (`/pengeluaran`), **Account Transfers** (`/pindah-akun`): month/year, search, and dropdown filters, summary cards, paginated tables, USD amounts shown with their IDR equivalent. Account Transfers can be exported to CSV.
- An expense categorized as an asset purchase (rule `Pembelian Alat`, category "Aset Peralatan") automatically creates an asset row with the status "Belum Lengkap", so the purchase is booked as an asset rather than an expense.

**Financial position (three pillars)**
- **Assets** (`/aset`, `/aset-bersih`): summary of target categories, Kas Berjalan (running cash book), inventory and depreciation, fixed assets, accumulated depreciation. Asset editing with a change history (field-level diff and an optional note), CSV export.
- **Liabilities** (`/liabilitas`): outstanding and origination views, due dates and interest, recording payments (checked against the remaining balance inside a locked transaction), CSV export, and a balance sheet summary at `/liabilitas/ringkasan`.
- **Equity** (`/ekuitas`): Owner's Capital, Retained Earnings (accumulated profit of previous periods), and Current Earnings (from Profit & Loss).
- **Target categories** (`KategoriTujuan`): on each pillar's summary page you can add, rename, reorder, and enable/disable categories (system accounts are protected). Active categories automatically become their own tab (`/aset/[slug]`, `/ekuitas/[slug]`, `/liabilitas/[slug]`) with their transactions and balance. On Liabilities the "Add category" button is on the **Ringkasan Neraca** tab, not on the first tab (Daftar Hutang).
- The older `/neraca/[pilar]` addresses redirect to the pillar pages with their query strings.

**Category Rules** (`/rules-kategori`): create, edit, enable/disable, and delete the auto-categorization rules (keyword, type, target value, main account, 1-sided or 2-sided journal logic, priority).

**Reports**: Profit & Loss and Balance Sheet as CSV, and a PDF report for a single month or a full year (one page per month plus a yearly summary), generated as a print-ready page.

**Accounting**
- Every transaction posts paired journal entries (primary + secondary) that balance per `grupId`; the Balance Sheet always satisfies Assets = Liabilities + Equity. Contra accounts (such as accumulated depreciation) are shown as negatives of their pillar.
- Keyword rule-based auto-categorization: the highest priority wins, then the longest keyword. 48 rules are seeded (5 built-in balance-sheet rules at priority 100 and 43 legacy office rules at priority 4-9).
- Duplicate uploads are prevented with a `fingerprint`. Asset and Liability files are treated as **references**: re-uploading does not duplicate rows, only non-monetary fields are refreshed, and monetary differences become warnings.
- Straight-line monthly asset depreciation (see below).
- All tables fit the screen without horizontal scrolling from phone to desktop widths (secondary columns are hidden on narrow screens).

### Automatic monthly depreciation

Monthly depreciation (`PenyusutanAset` + a balanced `JurnalNeraca`) is posted idempotently from the purchase month of the earliest complete asset up to the current month (`Asia/Jakarta`, capped at the economic life):

1. **On asset upload** (`POST /api/upload`, `mode=save`, `type=ASET`) when assets are new or updated (the response includes `penyusutanOtomatis: { bulanDiposting, galat? }`).
2. **On asset edit** (`PATCH /api/aset/[id]`) when `umurEkonomisThn`, `nilaiResidu`, `tahunPembelian`, or `hargaBeli` change.
3. **From an external scheduler** through `POST /api/depresiasi/otomatis` with an `x-cron-secret` header matching `CRON_SECRET`.

Example `crontab` entry (every 1st of the month at 00:05 WIB):

```cron
5 0 1 * * curl -fsS -X POST http://localhost:3000/api/depresiasi/otomatis -H "x-cron-secret: $CRON_SECRET"
```

### API

All parameters are validated (400 for invalid input).

- `GET /api/dashboard`, `GET /api/dashboard/chart` (ETag), `GET /api/navigation`
- `POST /api/upload` (`mode=preview|save`), `GET /api/upload/[id]` (saved rows of an upload)
- `GET /api/reports/export` (Profit & Loss or Balance Sheet as CSV), `GET /api/reports/pdf` (PDF report data, month or full year)
- `GET /api/pemasukan`, `/api/pengeluaran`, `/api/pindah-akun` (+ `/export`), `/api/liabilitas` (+ `/export`, `POST /[id]/bayar`)
- `GET /api/aset`, `PATCH /api/aset`, `/api/aset/[id]` (GET/PATCH), `/api/aset/[id]/history`, `/api/aset/kas-berjalan`, `/api/aset/export`, `POST /api/depresiasi/post`, `POST /api/depresiasi/otomatis`
- `GET /api/neraca/[pilar]`, `POST /api/neraca/kategori`, `/api/neraca/kategori/[id]` (GET/PATCH/DELETE), `/api/neraca/kategori/[id]/transaksi`
- `GET|POST /api/saldo-awal/kas` (opening cash balance with a cutoff date)
- `/api/rules-kategori` (GET/POST/PUT/PATCH/DELETE)

## Testing, quality, and security

- **539 unit tests** (72 files) cover categorization, journals, depreciation, parsers, upload, ETag, polling, validation, and UI components (rendered with `renderToStaticMarkup`). Only `tests/**/*.test.ts` are run, without JSX.
- `.github/workflows/ci.yml` runs `prisma generate`, `tsc --noEmit`, `eslint`, and `vitest` on every push to `main`/`v2` and on pull requests.
- There are no automated end-to-end browser tests yet; UI changes are checked with a headless browser by hand.
- SQL: raw queries use parameterized `Prisma.sql`; the report HTML is escaped; uploads are validated (extension, size, type, mode); asset `PATCH` bodies are type-checked and `imageUrl` must be `http(s)`.
- `pnpm audit`: the remaining advisories are in development-only dependencies (Prisma and ESLint tooling).
- Accessibility: shared design tokens, skip link, sticky table headers, keyboard-operable dialogs. The preference logic for an accessibility panel (theme, contrast, text size, and more) exists in `lib/aksesibilitas.ts` with tests; its UI is not built yet.

## Sample data

`docs/dummy_data` (October 2026) and `docs/dummy_baru` (November 2026) contain upload samples for every type in both `.csv` and `.xlsx`, plus "problem" files for testing per-row errors. Each folder has its own README. Uploading them **adds data** to the database; use a test database or delete the batches afterwards.

## Known limitations

- **No authentication, access control, rate limiting, or CSRF protection.** This is intentional (the module will sit behind the master system); do not expose it to an untrusted network.
- Income with `diterima` = 0 is not journaled yet (there is no receivables account).
- The business-line filter does not affect the Balance Sheet (consolidated).
- The running cash book and the Balance Sheet "Kas Berjalan" balance can differ, because they use different cut-off rules (to be reconciled).
- Asset and Liability uploads are additive references; batch replacement and cancellation through reversing journals are not available.
- Data refresh failures on the chart do not distinguish error types, have no backoff, and have no retry button.
- Phone layouts and end-to-end click flows are not covered by automated tests.

## Roadmap

The order shows the suggested priority.

1. **Resilient data refresh**: distinguish network, server, and input errors; backoff for server errors; a "Retry" button; a data-age indicator. See the `data-refresh-failure` skill.
2. **Period close** and automatic Retained Earnings roll-over.
3. **Advanced import**: opening balances with a cutoff for all types, batch replacement, batch cancellation through reversing journals.
4. **"Needs category" queue** for the auto-categorization rules, with a button to create a rule from an uncategorized row.
5. **Accessibility panel** UI on top of `lib/aksesibilitas.ts`.
6. **Authentication and roles** (admin, finance, viewer) and an audit trail, when merged into the master system.
7. **Testing**: end-to-end browser tests, phone-layout tests, and failure-state tests.
8. **Needs a finance team decision**: tax (VAT/income tax), bank reconciliation, receivables and payables aging reports, an approval workflow, and whether a bank loan is booked as a liability or as equity.

## What's new in v2 compared with the old version

- The schema was redesigned and optimized: `CHAR(36)` IDs, `DATE` columns, composite indexes matching the report queries, and derived values (outstanding amounts, book value) computed instead of stored.
- The category on rules and journals is a relation to `KategoriTujuan`, not a free string.
- Journals are grouped per event (`grupId`) and guaranteed to balance; every source (income, expense, account transfer, liability, asset, depreciation) is related with cascade, so deleting a batch leaves no orphan journals.
- New `PenyusutanAset` table; asset change history uses a JSON column; `UploadBatch` records successful rows, failed rows, and error details.
- The CSV parser no longer corrupts numbers formatted like `1.500`; the USD to IDR rate is locked for deterministic reports.
- All pages rebuilt with Server Components (Client Components only where needed) and aggregation done in SQL.
- A redesigned, consistent interface: shared UI components, route-based tabs for the pillars, and standard Indonesian wording.

## Project structure

```
app/                 pages and route handlers (App Router)
  api/               dashboard, chart, upload, reports, data, balance sheet, rules endpoints
  components/        shared UI (dashboard, charts, upload wizard and history, ui/, list/, pdf/)
  pencatatan/        recording (upload) page
  pemasukan/ pengeluaran/ pindah-akun/ rules-kategori/
  aset/ aset-bersih/ liabilitas/ ekuitas/   pillar pages and per-category tabs
  neraca/            shared pillar components; old /neraca/[pilar] addresses redirect
lib/
  server/            domain logic: categorization, journals, depreciation, reports, upload, balance sheet queries
  types/             data contracts
  aksesibilitas.ts   accessibility preference logic (no UI yet)
  chart-*.ts         chart utilities that are safe to use on the client
prisma/              schema, migrations, seed, legacy rules
scripts/             import and verification of legacy data
tests/               unit tests (Vitest)
docs/                database schema, sample data, screenshots, manual book (PDF)
.github/workflows/   CI
.claude/skills/      guides for agents
```

Database schema documentation: [`docs/database.md`](docs/database.md). A short technical manual (PDF) is available at [`docs/SIGMA_Finance_Manual_Book.pdf`](docs/SIGMA_Finance_Manual_Book.pdf).
