import { formatRupiah } from "@/lib/format";
import type { PemasukanMeta } from "@/lib/types/pemasukan";

interface Props {
  meta: PemasukanMeta;
}

export default function PemasukanSummaryCards({ meta }: Props) {
  const cards = [
    {
      title: "Total Ditagihkan",
      amount: meta.totalInvoiced,
      sub: `${meta.total} transaksi terdaftar`,
      border: "border-line bg-surface",
      textCls: "text-fg",
    },
    {
      title: "Total Diterima",
      amount: meta.totalDiterima,
      sub: "Dana masuk terverifikasi",
      border: "border-ok/45 bg-ok/[0.06]",
      textCls: "text-ok",
    },
    {
      title: "Total Sisa",
      amount: meta.totalSisa,
      sub: meta.totalSisa > 0 ? "Belum tertagih / terbayar" : "Semua lunas",
      border: "border-bad/45 bg-bad/[0.06]",
      textCls: meta.totalSisa > 0 ? "text-bad" : "text-muted",
    },
  ];

  return (
    <section aria-label="Ringkasan Pemasukan" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {cards.map((c) => (
        <article
          key={c.title}
          className={`flex min-w-0 flex-col rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] ${c.border}`}
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-sm font-semibold">{c.title}</h2>
          </div>
          <p className={`mt-3 text-2xl font-bold tracking-tight tabular-nums ${c.textCls}`}>
            {formatRupiah(c.amount)}
          </p>
          <p className="mt-2 text-xs text-muted">{c.sub}</p>
        </article>
      ))}
    </section>
  );
}
