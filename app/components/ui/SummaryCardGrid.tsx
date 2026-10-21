// Komponen tata letak kisi responsif untuk menampilkan kumpulan kartu ringkasan metrik.
import React from "react";

export interface SummaryCardGridProperties {
  accessibleLabel: string;
  columns?: 2 | 3 | 4;
  children?: React.ReactNode;
  className?: string;
}

const columnClasses: Record<NonNullable<SummaryCardGridProperties["columns"]>, string> = {
  2: "grid grid-cols-1 gap-4 sm:grid-cols-2",
  3: "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4",
};

export function SummaryCardGrid({
  accessibleLabel,
  columns = 4,
  children,
  className,
}: SummaryCardGridProperties) {
  const combinedClassName = [columnClasses[columns], className]
    .filter(Boolean)
    .join(" ");

  return (
    <section aria-label={accessibleLabel} className={combinedClassName}>
      {children}
    </section>
  );
}
