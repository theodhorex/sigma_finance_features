import Link from "next/link";
import type { DashboardResponse } from "@/lib/types/dashboard";
import { formatRupiah } from "@/lib/format";
import { Box, Scale, TrendDown, TrendUp } from "./icons";

export default function SummaryCards({ data }: { data: DashboardResponse }) {
  const { summary, period } = data;
  const surplus = summary.net.status === "surplus";
  const cards = [
    { title: "Total Pemasukan", icon: <TrendUp />, tone: "ok", amount: summary.income.total, sub: `${summary.income.transactionCount} transaksi`, href: "/pemasukan" },
    { title: "Total Pengeluaran", icon: <TrendDown />, tone: "bad", amount: summary.expense.total, sub: `${summary.expense.transactionCount} transaksi`, href: "/pengeluaran" },
    { title: "Net (Laba / Rugi)", icon: <Scale />, tone: "info", amount: summary.net.total, sub: surplus ? "Surplus" : "Defisit", href: "/pencatatan" },
    { title: "Nilai Buku Aset", icon: <Box />, tone: "violet", amount: summary.assetBookValue.total, sub: `${summary.assetBookValue.assetCount} aset terdaftar`, href: "/aset-bersih" },
  ] as const;
  const style = {
    ok: { card: "border-ok/45 bg-ok/[0.06] hover:border-ok/70", chip: "bg-ok/15 text-ok", text: "text-ok" },
    bad: { card: "border-bad/45 bg-bad/[0.06] hover:border-bad/70", chip: "bg-bad/15 text-bad", text: "text-bad" },
    info: { card: "border-info/45 bg-info/[0.06] hover:border-info/70", chip: "bg-info/15 text-info", text: "text-info" },
    violet: { card: "border-violet/45 bg-violet/[0.06] hover:border-violet/70", chip: "bg-violet/15 text-violet", text: "text-violet" },
  };

  return (
    <section aria-label="Ringkasan" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((c) => {
        const t = style[c.tone];
        return (
          <article key={c.title} className={`flex min-w-0 flex-col rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] transition-colors ${t.card}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm leading-5 font-semibold">{c.title}</h2>
                <p className="text-[13px] text-muted">{period.label}</p>
              </div>
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${t.chip}`}>{c.icon}</span>
            </div>
            <p className={`mt-4 text-[1.625rem] leading-8 font-bold tracking-tight tabular-nums ${t.text}`}>{formatRupiah(c.amount)}</p>
            <div className="mt-3 flex items-end justify-between gap-3">
              <p className="text-sm text-muted">{c.sub}</p>
              <Link href={c.href} className={`shrink-0 rounded-md text-sm font-medium underline-offset-4 hover:underline ${t.text}`}>
                Lihat detail<span className="sr-only"> {c.title}</span> <span aria-hidden="true">→</span>
              </Link>
            </div>
          </article>
        );
      })}
    </section>
  );
}
