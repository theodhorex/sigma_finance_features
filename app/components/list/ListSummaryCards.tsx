import { formatRupiah } from "@/lib/format";

export interface SummaryCardItem {
  title: string;
  amount?: number;
  formattedAmount?: string;
  sub: string;
  border?: string;
  textCls?: string;
}

/** Nada warna kartu dari kelas border-nya; dipakai tema terang untuk isian pastel (data-tone di globals.css). */
export function toneFromBorder(border?: string): string {
  if (!border) return "neutral";
  if (border.includes("border-ok")) return "positive";
  if (border.includes("border-bad")) return "danger";
  if (border.includes("border-warn")) return "warning";
  if (border.includes("border-info")) return "sky";
  if (border.includes("border-violet")) return "violet";
  return "neutral";
}

interface ListSummaryCardsProps {
  cards: SummaryCardItem[];
  ariaLabel?: string;
  gridCols?: string;
}

export default function ListSummaryCards({
  cards,
  ariaLabel = "Ringkasan",
  gridCols,
}: ListSummaryCardsProps) {
  const defaultCols = cards.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3";

  return (
    <section aria-label={ariaLabel} className={`grid grid-cols-1 gap-4 ${gridCols ?? defaultCols}`}>
      {cards.map((c) => (
        <article
          key={c.title}
          data-tone={toneFromBorder(c.border)}
          className={`flex min-w-0 flex-col rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] ${c.border ?? "border-line bg-surface"}`}
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-sm font-semibold">{c.title}</h2>
          </div>
          <p className={`mt-3 text-2xl font-bold tracking-tight tabular-nums ${c.textCls ?? "text-fg"}`}>
            {c.formattedAmount ?? (c.amount !== undefined ? formatRupiah(c.amount) : "0")}
          </p>
          <p className="mt-2 text-xs text-muted">{c.sub}</p>
        </article>
      ))}
    </section>
  );
}
