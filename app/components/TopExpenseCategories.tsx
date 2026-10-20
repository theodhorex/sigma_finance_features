import type { TopExpenseCategory } from "@/lib/types/dashboard";
import { formatRupiah } from "@/lib/format";

export default function TopExpenseCategories({ items }: { items: TopExpenseCategory[] }) {
  return (
    <section aria-labelledby="top-kat" className="card">
      <div className="card-head">
        <h2 id="top-kat" className="card-title">Top Kategori Pengeluaran</h2>
      </div>
      {items.length === 0 ? (
        <p role="status" className="card-body text-sm text-muted">Belum ada pengeluaran pada periode ini.</p>
      ) : (
      <ol className="card-body space-y-5">
        {items.map((c) => (
          <li key={c.rank}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="w-4 shrink-0 text-muted tabular-nums" aria-hidden="true">{c.rank}.</span>
                <span className="min-w-0 truncate font-medium" title={c.name}>{c.name}</span>
                <span className="shrink-0 text-[13px] text-muted tabular-nums">{c.count}x</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-bad">{formatRupiah(c.amount)}</span>
            </div>
            <div
              className="mt-2 ml-6 h-2 overflow-hidden rounded-full bg-surface-2"
              role="progressbar"
              aria-label={`${c.name}: ${c.percentOfTop}% dari kategori terbesar`}
              aria-valuenow={c.percentOfTop}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full rounded-full bg-bad transition-[width] duration-500" style={{ width: `${c.percentOfTop}%` }} />
            </div>
          </li>
        ))}
      </ol>
      )}
    </section>
  );
}
