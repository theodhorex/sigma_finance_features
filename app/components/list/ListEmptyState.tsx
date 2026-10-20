import React from "react";

export interface ListEmptyStateProps {
  title?: string;
  description?: string;
  action?: React.ReactNode;
}

export default function ListEmptyState({
  title = "Tidak ada transaksi ditemukan",
  description = "Coba sesuaikan bulan, tahun, atau filter pencarian Anda.",
  action,
}: ListEmptyStateProps) {
  return (
    <div
      className="card-body flex flex-col items-center justify-center py-16 text-center text-muted"
      role="status"
    >
      <p className="text-base font-semibold text-fg">{title}</p>
      <p className="mt-1 text-xs">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
