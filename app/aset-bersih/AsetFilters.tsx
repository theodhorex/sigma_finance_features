"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AsetMetaCounts } from "@/lib/types/aset";
import ListSearchInput from "@/app/components/list/ListSearchInput";
import { CloseIcon, DownloadIcon } from "@/app/components/list/icons";
import { PostIcon } from "./AsetIcons";
import PostingPenyusutanDialog from "./PostingPenyusutanDialog";
import { Select } from "@/app/components/ui/Select";

interface Props {
  year?: number;
  status: string;
  q: string;
  counts: AsetMetaCounts;
  years: number[];
  basePath?: string;
}

export default function AsetFilters({
  year,
  status,
  q,
  counts,
  years,
  basePath = "/aset/inventaris",
}: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [isPostingOpen, setIsPostingOpen] = useState(false);

  function applyFilter(changes: {
    year?: number | null;
    status?: string;
    q?: string;
  }) {
    const nextYear = changes.year !== undefined ? changes.year : year;
    const nextStatus = changes.status !== undefined ? changes.status : status;
    const nextQ = changes.q !== undefined ? changes.q : q;

    const sp = new URLSearchParams();
    if (nextYear) sp.set("year", String(nextYear));
    if (nextStatus && nextStatus !== "ALL") sp.set("status", nextStatus);
    if (nextQ && nextQ.trim()) sp.set("q", nextQ.trim());

    startTransition(() => {
      const qs = sp.toString();
      router.push(`${basePath}${qs ? `?${qs}` : ""}`, { scroll: false });
    });
  }

  const exportUrl = (() => {
    const sp = new URLSearchParams();
    if (year) sp.set("year", String(year));
    if (status && status !== "ALL") sp.set("status", status);
    if (q.trim()) sp.set("q", q.trim());
    const qs = sp.toString();
    return `/api/aset/export${qs ? `?${qs}` : ""}`;
  })();

  const hasFilter = Boolean(year || (status && status !== "ALL") || q);

  const statusTabs = [
    { key: "ALL", label: "Semua Aset", count: counts.total },
    { key: "AKTIF", label: "Aktif Disusutkan", count: counts.aktif },
    { key: "HABIS_MANFAAT", label: "Habis Masa Manfaat", count: counts.habisManfaat },
    { key: "BELUM_LENGKAP", label: "Data Belum Lengkap", count: counts.belumLengkap },
  ];

  return (
    <>
      <section aria-label="Filter dan Operasi Aset" className="card p-3 space-y-2.5">
        {/* Baris 1: Filter Tahun, Search, Tombol Aksi */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            {/* Filter Tahun Pembelian */}
            <div className="relative">
              <Select
                id="filter-tahun-pembelian"
                aria-label="Filter Tahun Pembelian"
                value={year ?? ""}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  applyFilter({ year: val });
                }}
                className="field h-8.5 py-1 text-xs font-medium cursor-pointer"
              >
                <option value="">Semua Tahun Pembelian</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    Tahun {y}
                  </option>
                ))}
              </Select>
            </div>

            {/* Pencarian Nama Aset dengan Auto-Suggest */}
            <ListSearchInput
              id="search-nama-aset"
              label="Cari nama aset"
              placeholder="Cari nama aset..."
              value={q}
              onSearch={(val) => applyFilter({ q: val })}
              suggestUrl="/api/aset"
              suggestParams={{
                suggest: "1",
                year: year ? String(year) : undefined,
              }}
              listboxId="aset-suggest-list"
              minWidth="min-w-[190px]"
            />

            {/* Tombol Reset Filter */}
            {hasFilter && (
              <button
                type="button"
                onClick={() =>
                  applyFilter({
                    year: null,
                    status: "ALL",
                    q: "",
                  })
                }
                className="btn btn-ghost h-8.5 border-bad/30 text-xs text-bad hover:bg-bad/10 hover:text-bad"
              >
                <CloseIcon /> Reset Filter
              </button>
            )}
          </div>

          {/* Action Buttons: Posting Penyusutan & Ekspor CSV */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPostingOpen(true)}
              className="btn btn-ghost h-8.5 text-xs border-btn/30 text-btn hover:bg-btn/10"
              title="Posting penyusutan bulanan ke jurnal neraca"
            >
              <PostIcon className="size-3.5" />
              <span>Posting Penyusutan</span>
            </button>

            <a
              href={exportUrl}
              download
              className="btn btn-ghost h-8.5 text-xs border-ok/30 text-ok hover:bg-ok/10"
              title="Unduh seluruh data aset aktif ke berkas CSV"
            >
              <DownloadIcon className="size-3.5" />
              <span>Ekspor CSV</span>
            </a>
          </div>
        </div>

        {/* Baris 2: Segmented Status Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-line">
          {statusTabs.map((tab) => {
            const active = (status || "ALL") === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => applyFilter({ status: tab.key })}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-[var(--radius-ctl)] px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "bg-pill text-pill-fg shadow-xs"
                    : "bg-surface-2 text-muted hover:text-fg hover:bg-surface-2/80"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                    active ? "bg-black/20 text-pill-fg" : "bg-surface text-muted"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Dialog Konfirmasi Posting Penyusutan */}
      <PostingPenyusutanDialog
        isOpen={isPostingOpen}
        onClose={() => setIsPostingOpen(false)}
        onSuccess={() => {
          router.refresh();
        }}
      />
    </>
  );
}
