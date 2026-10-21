// Komponen pembungkus tabel data dengan penanganan luapan horizontal, indikator bayangan gulir, dan status kosong/memuat.
import React from "react";

export interface DataTableWrapProperties {
  accessibleLabel?: string;
  maxHeightClassName?: string;
  scrollHintText?: string;
  isEmpty?: boolean;
  emptyComponent?: React.ReactNode;
  isLoading?: boolean;
  loadingComponent?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

export function DataTableWrap({
  accessibleLabel = "Tabel data",
  maxHeightClassName,
  scrollHintText = "Geser ke samping untuk melihat seluruh kolom tabel",
  isEmpty = false,
  emptyComponent,
  isLoading = false,
  loadingComponent,
  className,
  children,
}: DataTableWrapProperties) {
  if (isLoading) {
    if (loadingComponent) {
      return <>{loadingComponent}</>;
    }
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Memuat data tabel..."
        className="p-8 text-center"
      >
        <div className="skeleton h-32 w-full rounded-[var(--radius-ctl)]" />
      </div>
    );
  }

  if (isEmpty) {
    if (emptyComponent) {
      return <>{emptyComponent}</>;
    }
    return (
      <div role="status" className="p-8 text-center text-sm text-muted">
        Tidak ada data untuk ditampilkan.
      </div>
    );
  }

  const isTableElement =
    React.isValidElement(children) && children.type === "table";

  const wrapperClasses = [
    "table-wrap table-wrap-y rounded-b-[var(--radius-card)]",
    maxHeightClassName,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      {scrollHintText ? <p className="scroll-hint">{scrollHintText}</p> : null}
      <div
        className={wrapperClasses}
        tabIndex={0}
        role="region"
        aria-label={accessibleLabel}
      >
        {isTableElement ? (
          children
        ) : (
          <table className="tbl tbl-fit">{children}</table>
        )}
      </div>
    </>
  );
}
