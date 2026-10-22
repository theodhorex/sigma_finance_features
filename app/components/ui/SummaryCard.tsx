// Komponen kartu ringkasan metrik individual dengan indikator warna semantik, nilai tabular, dan tautan aksi.
import React from "react";
import Link from "next/link";

export interface SummaryCardProperties {
  title: string;
  formattedValue: string;
  description: string;
  tone?: "neutral" | "positive" | "danger" | "warning" | "information" | "violet";
  icon?: React.ReactNode;
  actionLink?: { label: string; href: string };
  className?: string;
}

const toneStyles: Record<
  NonNullable<SummaryCardProperties["tone"]>,
  { card: string; chip: string; text: string }
> = {
  neutral: {
    card: "border-line bg-surface hover:border-muted/50",
    chip: "bg-surface-2 text-muted",
    text: "text-fg",
  },
  positive: {
    card: "border-ok/45 bg-ok/[0.06] hover:border-ok/70",
    chip: "bg-ok/15 text-ok",
    text: "text-ok",
  },
  danger: {
    card: "border-bad/45 bg-bad/[0.06] hover:border-bad/70",
    chip: "bg-bad/15 text-bad",
    text: "text-bad",
  },
  warning: {
    card: "border-warn/45 bg-warn/[0.06] hover:border-warn/70",
    chip: "bg-warn/15 text-warn",
    text: "text-warn",
  },
  information: {
    card: "border-info/45 bg-info/[0.06] hover:border-info/70",
    chip: "bg-info/15 text-info",
    text: "text-info",
  },
  violet: {
    card: "border-violet/45 bg-violet/[0.06] hover:border-violet/70",
    chip: "bg-violet/15 text-violet",
    text: "text-violet",
  },
};

export function SummaryCard({
  title,
  formattedValue,
  description,
  tone = "neutral",
  icon,
  actionLink,
  className,
}: SummaryCardProperties) {
  const currentTone = toneStyles[tone];
  const containerClasses = [
    "flex min-w-0 flex-col rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] transition-colors",
    currentTone.card,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article className={containerClasses} data-tone={tone}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm leading-5 font-semibold text-fg">{title}</h3>
        {icon && (
          <span
            aria-hidden="true"
            className={`grid size-10 shrink-0 place-items-center rounded-[var(--radius-ctl)] ${currentTone.chip}`}
          >
            {icon}
          </span>
        )}
      </div>

      <p className={`mt-3 text-2xl font-bold tracking-tight tabular-nums ${currentTone.text}`}>
        {formattedValue}
      </p>

      {actionLink ? (
        <div className="mt-3 flex items-end justify-between gap-3">
          <p className="text-xs text-muted">{description}</p>
          <Link
            href={actionLink.href}
            className={`shrink-0 rounded-[var(--radius-ctl)] text-xs font-medium underline-offset-4 hover:underline ${currentTone.text}`}
          >
            {actionLink.label} <span aria-hidden="true">→</span>
          </Link>
        </div>
      ) : (
        <p className="mt-2 text-xs text-muted">{description}</p>
      )}
    </article>
  );
}
