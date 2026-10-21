# SIGMA Finance (v2)

Management information and administration system for Ichibot's internal finances: it records income, expenses, assets, account transfers, and liabilities from spreadsheet files, then presents a dashboard, Profit & Loss, and a Balance Sheet.

Version 2 is a rewrite of the earlier `sigma_finance` project: the data structure was cleaned up, the accounting logic was made balanced (double-entry), and the interface was rebuilt. Data from the old system can be imported into the new schema.

> Status: **v2 is under development** (branch `v2`). The dashboard, Recording (upload) page, data pages (Income, Expenses, Net Assets, Account Transfers, Liabilities), Category Rules, Balance Sheet pages, and the API are working. The remaining items are listed under [Known limitations](#known-limitations) and [Roadmap](#roadmap).

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16.4 (App Router, `cacheComponents`), React 19.3 |
| Language & styling | TypeScript, Tailwind CSS 4 |
| Database | MySQL / MariaDB via Prisma 7.10.1 + `@prisma/adapter-mariadb` |
| Charts | Recharts 3.10 |
| File import | CSV (custom parser) and XLSX/XLS (`xlsx`) |
| Tests | Vitest |
| Package manager | pnpm |

> This Next.js version has changes that differ from older versions. Read the guides in `node_modules/next/dist/docs/` before changing code (see `AGENTS.md`).

## Getting started

Prerequisites: Node.js, pnpm, and a running MySQL/MariaDB server.

```bash
pnpm install
cp .env.example .env        # fill in DATABASE_URL, do not commit it
pnpm prisma migrate deploy  # create the tables
pnpm db:seed                # initial target categories
pnpm dev                    # http://localhost:3000
```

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
| `pnpm test` | Unit tests (Vitest) |
| `pnpm db:seed` | Seed the initial target categories (idempotent) |
| `pnpm db:import-legacy` | Copy legacy system data into the new schema (idempotent) |
| `pnpm db:verify` | Verify row counts and journals |

Note: `pnpm build` needs a reachable database, because some routes are prerendered.

## Features

**Dashboard** (`/`)
- Four summary cards: total income, expenses, net (profit/loss), and net book value of assets.
- Top 5 expense categories and the latest upload history.
- Profit & Loss and Balance Sheet breakdown, with a business-line filter (All, Robotics, Store, Project).
- Financial Chart (Recharts): monthly/yearly, bar/line, month and year selection.
- Automatic chart refresh: 30-second polling that pauses while the tab is hidden and refreshes immediately when the tab becomes active again, the connection returns, or after a successful upload. The endpoint uses an ETag, so polling without changes is cheap.
- Dark and light themes; the sidebar becomes a drawer on small screens.

**Recording** (`/pencatatan`)
- CSV/XLSX upload per type (Income, Expenses, Assets, Account Transfers, Liabilities) with a **preview before saving**: number of valid rows, per-row errors, duplicates, and the auto-categorization result.
- Downloadable CSV templates and upload history.

**Data pages**
- **Income** (`/pemasukan`), **Expenses** (`/pengeluaran`), **Account Transfers** (`/pindah-akun`): month/year, search, and dropdown filters, summary cards, paginated tables, USD amounts shown with their IDR equivalent. Account Transfers can be exported to CSV.
- **Net Assets and Depreciation** (`/aset-bersih`): asset inventory with book value and accumulated depreciation, asset editing with change history, posting of monthly depreciation (idempotent), CSV export.
- **Liabilities** (`/liabilitas`, `/liabilitas/[slug]`): outstanding and origination views, recording payments (checked against the remaining balance inside a locked transaction), CSV export.
- **Category Rules** (`/rules-kategori`): create, edit, enable/disable, and delete the auto-categorization rules.
- All tables fit the screen without horizontal scrolling from phone to desktop widths (secondary columns are hidden on narrow screens).

**Balance Sheet**
- **Pillar pages** (`/neraca/aset`, `/neraca/liabilitas`, `/neraca/ekuitas`): target categories per pillar with balances and the pillar total; add, rename, reorder, and enable/disable categories (system accounts are protected).
- **Category detail** (`/aset/[slug]`, `/ekuitas/[slug]`, `/liabilitas/[slug]`): transactions per category, linked from the sidebar. `/aset/kas-berjalan` shows the running cash book.

**API**
- `GET /api/dashboard`, `GET /api/dashboard/chart`, `GET /api/navigation`
- `POST /api/upload` (`mode=preview|save`)
- `GET /api/reports/export` (Profit & Loss or Balance Sheet as CSV)
- `GET /api/pemasukan`, `/api/pengeluaran`, `/api/pindah-akun` (+ `/export`), `/api/liabilitas` (+ `/export`, `POST /[id]/bayar`)
- `GET /api/aset`, `/api/aset/[id]` (GET/PATCH), `/api/aset/[id]/history`, `/api/aset/kas-berjalan`, `/api/aset/export`, `POST /api/depresiasi/post`, `POST /api/depresiasi/otomatis`
- `GET /api/neraca/[pilar]`, `/api/neraca/kategori` (POST), `/api/neraca/kategori/[id]` (GET/PATCH/DELETE), `/api/neraca/kategori/[id]/transaksi`
- `/api/rules-kategori` (GET/POST/PUT/PATCH/DELETE)
- All parameters are validated (400 for invalid input).

**Accounting**
- Every transaction posts paired journal entries (primary + secondary) that balance; the Balance Sheet always satisfies Assets = Liabilities + Equity.
- Keyword rule-based auto-categorization (5 built-in balance-sheet rules at priority 100 + 43 legacy office categorization rules at priority 4–9 seeded idempotently).
- Straight-line monthly asset depreciation, posted automatically from the earliest complete asset's purchase month up to the current month (`Asia/Jakarta`, capped at economic life).
- Duplicate uploads are prevented with a `fingerprint`.

### Penyusutan Otomatis (Automatic Monthly Depreciation)

Penyusutan bulanan (`PenyusutanAset` + `JurnalNeraca` seimbang) diposting secara idempoten dari bulan pembelian aset lengkap paling awal sampai bulan berjalan (`Asia/Jakarta`, dibatasi umur ekonomis terakhir):

1. **Otomatis saat unggah Aset (`POST /api/upload`, `mode=save`, `type=ASET`)** bila ada aset baru atau diperbarui (respons menyertakan `penyusutanOtomatis: { bulanDiposting, galat? }`).
2. **Otomatis saat edit Aset (`PATCH /api/aset/[id]`)** bila `umurEkonomisThn`, `nilaiResidu`, `tahunPembelian`, atau `hargaBeli` berubah.
3. **Penjadwal luar (cron)** melalui `POST /api/depresiasi/otomatis` dengan header `x-cron-secret` yang cocok dengan variabel lingkungan `CRON_SECRET`.

Contoh entri `crontab` (berjalan setiap tanggal 1 pukul 00:05 WIB):

```cron
5 0 1 * * curl -fsS -X POST http://localhost:3000/api/depresiasi/otomatis -H "x-cron-secret: $CRON_SECRET"
```

## What's new in v2 compared with the old version

**Data & accounting**
- The schema was redesigned from the old schema and optimized: `CHAR(36)` IDs, `DATE` columns for dates, composite indexes matching the report queries.
- Derived values are no longer stored (the outstanding amount of receivables and payables is computed).
- The category on rules and journals is a relation to `KategoriTujuan`, not a free string.
- Journals are grouped per event (`grupId`) and guaranteed to balance; every source (income, expense, account transfer, liability, asset, depreciation) is related with cascade, so deleting a batch leaves no orphan journals.
- New `PenyusutanAset` table; asset change history uses a JSON column.
- `UploadBatch` records successful rows, failed rows, and error details.
- Retained Earnings are computed from the accumulated profit of previous periods.
- Old bug fixed: the CSV parser no longer corrupts numbers formatted like "1.500".
- The USD to IDR rate is locked at a fixed value.
- Paying a liability re-reads and validates the remaining balance inside the transaction, so concurrent payments cannot exceed it.

**Application**
- All pages rebuilt with Server Components, and Client Components only where needed.
- Aggregation is done in SQL, not in JavaScript.
- Charts use Recharts with automatic refresh.
- Shared list components (filters, summary cards, table, pagination) are reused by the data pages.
- Polished interface: shared design tokens, WCAG AA text contrast, skip link, tables with sticky headers, responsive layout without horizontal overflow. An automated axe-core audit found no violations on the pages tested at the time (Dashboard and Recording, dark and light modes).
- Automated tests (229 tests: categorization, journals, depreciation, parsers, upload, ETag, polling, formatting, list helpers, and the data and balance sheet layers).

**Process**
- Two guide skills for handling data refresh failures in `.claude/skills/` (`data-refresh-failure`, `chart-refresh-failure`).

## Known limitations

- The PDF export button and the New Upload button on the dashboard are not connected yet.
- Depreciation is calculated only on import/upload or when posted manually; it is not yet automatic every month.
- Asset and Liability uploads are additive; opening balances with a `cutoff` and replacing old batches were not carried over from the old version.
- Income with `diterima` = 0 is not journaled yet (there is no receivables account).
- The business-line filter does not affect the Balance Sheet (consolidated).
- The "Gagal memperbarui" (update failed) status on the chart does not distinguish error types, has no backoff, and has no retry button.
- There is no authentication or access control.
- Phone layouts and end-to-end click flows are not covered by automated tests.
- The running cash book and the Balance Sheet "Kas Berjalan" balance can differ, because they use different cut-off rules (to be reconciled).

## Roadmap

The order shows the suggested priority.

1. **Resilient data refresh**: distinguish network, server, and input errors; backoff for server errors; a "Retry" button; a data-age indicator. See the `data-refresh-failure` skill.
2. **PDF reports** and fully working export buttons.
3. **Automatic monthly depreciation** and period close (Retained Earnings).
4. **Advanced import**: opening balances with a cutoff, batch replacement, batch cancellation through reversing journals.
5. **"Needs category" queue** for the auto-categorization rules, with a button to create a rule from an uncategorized row.
6. **Authentication and roles** (admin, finance, viewer) and an audit trail.
7. **Testing**: end-to-end browser tests, phone-layout tests, and failure-state tests.
8. **Needs a finance team decision**: tax (VAT/income tax), bank reconciliation, receivables and payables aging reports, and an approval workflow.

## Project structure

```
app/                 pages and route handlers (App Router)
  api/               dashboard, chart, navigation, reports, upload, data and balance sheet endpoints
  components/        shared UI (dashboard, charts, upload, list components)
  pencatatan/        upload page
  pemasukan/ pengeluaran/ pindah-akun/ aset-bersih/ liabilitas/ rules-kategori/
  neraca/ aset/ ekuitas/   balance sheet pillar and category pages
lib/
  server/            domain logic: categorization, journals, depreciation, reports, upload, data and balance sheet queries
  types/             data contracts
  chart-*.ts         chart utilities that are safe to use on the client
prisma/              schema, migrations, seed
scripts/             import and verification of legacy data
tests/               unit tests (Vitest)
docs/                documentation (database schema)
.claude/skills/      guides for agents
```

Database schema documentation: [`docs/database.md`](docs/database.md).
