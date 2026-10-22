import Link from "next/link";
import type { DashboardResponse, Entity, ReportLine } from "@/lib/types/dashboard";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { Download } from "./icons";
import { balanceStatus, buildExportHref } from "./reportHelpers";
import { PdfButton } from "./PdfCard";

const TABS: { key: Entity; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "robotics", label: "Robotics" },
  { key: "store", label: "Store" },
  { key: "project", label: "Project" },
];

function Lines({ lines, tone }: { lines: ReportLine[]; tone: string }) {
  return (
    <ul>
      {lines.map((l) => (
        <li
          key={l.label}
          className="flex items-baseline justify-between gap-4 border-b border-line/60 px-1 py-2.5 text-sm transition-colors last:border-0 hover:bg-surface-2/60"
        >
          <span className="min-w-0">
            {l.label}
            {l.count !== undefined && (
              <span className="ml-2 text-[13px] text-muted tabular-nums">{l.count}x</span>
            )}
          </span>
          <span className={`shrink-0 text-right tabular-nums ${tone}`}>{formatRupiah(l.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

function Heading({ children, tone, dot }: { children: string; tone: string; dot: string }) {
  return (
    <h4
      className={`mt-5 mb-1 flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-xs font-bold tracking-widest first:mt-0 ${tone}`}
    >
      <span className={`size-2 rounded-full ${dot}`} aria-hidden="true" />
      {children}
    </h4>
  );
}

function Total({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <p className="mt-1 flex justify-between gap-4 border-t border-line px-1 pt-3 text-sm font-semibold">
      <span>{label}</span>
      <span className={`text-right tabular-nums ${tone}`}>{formatRupiah(value)}</span>
    </p>
  );
}

function BalanceBadge({
  assets,
  liabilities,
  equity,
}: {
  assets: number;
  liabilities: number;
  equity: number;
}) {
  const { balanced, difference } = balanceStatus(assets, liabilities, equity);
  return (
    <p
      role="status"
      className={`badge mt-3 max-w-full rounded-lg! whitespace-normal! ${
        balanced ? "bg-ok/15 text-ok" : "bg-bad/15 text-bad"
      }`}
    >
      <span aria-hidden="true">{balanced ? "✓" : "!"}</span>{" "}
      {balanced
        ? "Neraca Seimbang (Aset = Liabilitas + Ekuitas)"
        : `Tidak seimbang, selisih ${formatRupiah(difference)}`}
    </p>
  );
}

export default function ReportPanel({
  data,
  entity,
  tabHref,
}: {
  data: DashboardResponse;
  entity: Entity;
  tabHref: (e: Entity) => string;
}) {
  const { profitLoss: pl, balanceSheet: bs } = data;
  const btn = "btn btn-ghost";

  return (
    <section aria-labelledby="laporan" className="card">
      <h2 id="laporan" className="sr-only">Laporan keuangan</h2>
      <div className="card-head">
        <nav aria-label="Filter entitas" className="max-w-full">
          <ul className="seg">
            {TABS.map((t) => (
              <li key={t.key}>
                <Link
                  href={tabHref(t.key)}
                  scroll={false}
                  aria-current={entity === t.key ? "page" : undefined}
                  className="seg-item"
                >
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <span className="rounded-[var(--radius-ctl)] border border-line px-3 py-1 text-[13px] text-muted">
          Dibuat pada: {formatDateTime(data.generatedAt)}
        </span>
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <a
            href={buildExportHref("laba-rugi", data.period, entity)}
            download
            title="Berkas CSV: nilai dipisahkan koma"
            aria-label={`Unduh laporan laba rugi ${data.period.label} sebagai berkas CSV`}
            className={btn}
          >
            <Download className="size-4" /> Ekspor Laba Rugi (CSV)
          </a>
          <a
            href={buildExportHref("neraca", data.period, entity)}
            download
            title="Berkas CSV: nilai dipisahkan koma"
            aria-label={`Unduh laporan neraca ${data.period.label} sebagai berkas CSV`}
            className={btn}
          >
            <Download className="size-4" /> Ekspor Neraca (CSV)
          </a>
          <PdfButton
            month={data.period.month}
            year={data.period.year}
            className={btn}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 p-5 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-line p-4 sm:p-5">
          <h3 className="mb-4 text-base font-semibold">Rincian Laba Rugi</h3>
          <Heading tone="text-ok" dot="bg-ok">PENDAPATAN</Heading>
          <Lines lines={pl.revenue} tone="text-ok" />
          <Total label="Total Pendapatan" value={pl.totalRevenue} tone="text-ok" />
        </div>
        <div className="min-w-0 rounded-xl border border-line p-4 sm:p-5">
          <h3 className="mb-4 text-base font-semibold">Rincian Neraca</h3>
          <Heading tone="text-info" dot="bg-info">ASET</Heading>
          <Lines lines={bs.assets} tone="text-info" />
          <Total label="Total Aset" value={bs.totalAssets} tone="text-info" />
          <Heading tone="text-hot" dot="bg-hot">LIABILITAS</Heading>
          <Lines lines={bs.liabilities} tone="text-hot" />
          <Total label="Total Liabilitas" value={bs.totalLiabilities} tone="text-hot" />
          <Heading tone="text-violet" dot="bg-violet">EKUITAS</Heading>
          <Lines lines={bs.equity} tone="text-violet" />
          <Total label="Total Ekuitas" value={bs.totalEquity} tone="text-violet" />
          <div className="mt-4">
            <Total label="Liabilitas + Ekuitas" value={bs.liabilitiesPlusEquity} tone="text-fg" />
          </div>
          <BalanceBadge assets={bs.totalAssets} liabilities={bs.totalLiabilities} equity={bs.totalEquity} />
        </div>
      </div>
    </section>
  );
}
