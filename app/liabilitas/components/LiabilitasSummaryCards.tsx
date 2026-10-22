import { toneFromBorder } from "@/app/components/list/ListSummaryCards";
import { formatRupiah } from "@/lib/format";
import type { LiabilitasMeta } from "@/lib/types/liabilitas";

interface Props {
  meta: LiabilitasMeta;
}

export default function LiabilitasSummaryCards({ meta }: Props) {
  const cards = [
    {
      title: "Total Pokok Kewajiban",
      amount: meta.totalNominal,
      sub: `${meta.total} kewajiban tercatat`,
      border: "border-line bg-surface",
      textCls: "text-fg",
    },
    {
      title: "Sudah Terbayar",
      amount: meta.totalTerbayar,
      sub: "Total angsuran & pelunasan tercatat (IDR)",
      border: "border-ok/45 bg-ok/[0.06]",
      textCls: "text-ok",
    },
    {
      title: "Sisa Pokok Hutang",
      amount: meta.totalSisa,
      sub: meta.totalSisa > 0 ? "Kewajiban aktif berjalan (IDR)" : "Semua kewajiban telah lunas",
      border: "border-warn/45 bg-warn/[0.06]",
      textCls: meta.totalSisa > 0 ? "text-warn" : "text-muted",
    },
  ];

  return (
    <section aria-label="Ringkasan Liabilitas" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {cards.map((c) => (
        <article
          key={c.title}
          data-tone={toneFromBorder(c.border)}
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
