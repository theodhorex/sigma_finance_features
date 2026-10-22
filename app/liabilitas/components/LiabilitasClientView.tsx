"use client";

import { useCallback, useState } from "react";
import LiabilitasTable from "./LiabilitasTable";
import BayarLiabilitasModal from "./BayarLiabilitasModal";
import { Pagination } from "@/app/components/ui/Pagination";
import { buildLiabilitasPageUrl } from "../lib/filterUrl";
import type { LiabilitasQueryParams, LiabilitasRow } from "@/lib/types/liabilitas";

interface Props {
  rows: LiabilitasRow[];
  periodLabel: string;
  page: number;
  totalPages: number;
  total: number;
  params: LiabilitasQueryParams;
  basePath?: string;
}

function CheckCircleIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function CloseIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

export default function LiabilitasClientView({
  rows,
  periodLabel,
  page,
  totalPages,
  total,
  params,
  basePath = "/liabilitas",
}: Props) {
  const [selectedRow, setSelectedRow] = useState<LiabilitasRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  function handleOpenBayar(row: LiabilitasRow) {
    setSelectedRow(row);
    setModalOpen(true);
  }

  const handleCloseBayar = useCallback(() => {
    setModalOpen(false);
    setSelectedRow(null);
  }, []);

  function handleSuccess(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }

  return (
    <div className="space-y-4">
      {/* Toast Notifikasi Berhasil */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-[var(--radius-ctl)] bg-ok/10 border border-ok/25 text-ok text-xs flex items-center justify-between animate-in fade-in duration-150"
        >
          <div className="flex items-center gap-2">
            <CheckCircleIcon className="size-4 shrink-0 text-ok" />
            <span className="font-medium">{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-muted hover:text-fg p-1 cursor-pointer"
            aria-label="Tutup notifikasi"
          >
            <CloseIcon />
          </button>
        </div>
      )}

      {/* Tabel Data Liabilitas */}
      <div className="card overflow-hidden">
        <div className="card-head">
          <div>
            <h2 className="card-title">Daftar Kewajiban & Hutang — {periodLabel}</h2>
            <p className="card-sub">
              Rincian pokok kewajiban, cicilan pembayaran, dan sisa saldo hutang
            </p>
          </div>
        </div>

        <LiabilitasTable
          rows={rows}
          periodLabel={periodLabel}
          onBayar={handleOpenBayar}
        />

        <Pagination
          currentPage={page}
          totalPages={totalPages}
          totalItems={total}
          itemLabel="kewajiban"
          accessibleLabel="Paginasi tabel liabilitas"
          createPageUrl={(targetPage) => buildLiabilitasPageUrl(basePath, params, targetPage)}
        />
      </div>

      {/* Modal Bayar Liabilitas */}
      <BayarLiabilitasModal
        isOpen={modalOpen}
        onClose={handleCloseBayar}
        onSuccess={handleSuccess}
        liabilitas={selectedRow}
      />
    </div>
  );
}
