import type { TopExpenseCategory } from "@/lib/types/dashboard";
import { formatRupiah } from "@/lib/format";
import { Card } from "./ui/Card";
import { CardHeader } from "./ui/CardHeader";
import { EmptyState } from "./ui/EmptyState";

export default function TopExpenseCategories({ items }: { items: TopExpenseCategory[] }) {
  return (
    <Card aria-labelledby="top-kat">
      <CardHeader
        title="Top Kategori Pengeluaran"
        titleIdentifier="top-kat"
      />
      {items.length === 0 ? (
        <EmptyState
          title="Belum ada pengeluaran"
          description="Belum ada pengeluaran pada periode ini."
        />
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
                className="mt-2 ml-6 h-2 overflow-hidden rounded-[var(--radius-ctl)] bg-surface-2"
                role="progressbar"
                aria-label={`${c.name}: ${c.percentOfTop}% dari kategori terbesar`}
                aria-valuenow={c.percentOfTop}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-[var(--radius-ctl)] bg-bad transition-[width] duration-500"
                  style={{ width: `${c.percentOfTop}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
