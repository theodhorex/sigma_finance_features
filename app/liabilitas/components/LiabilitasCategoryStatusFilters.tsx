"use client";

import React from "react";
import { SelectField } from "@/app/components/ui/SelectField";

const STATUS_OPTIONS = [
  { value: "BELUM_LUNAS", label: "Belum Lunas" },
  { value: "SEBAGIAN", label: "Sebagian" },
  { value: "LUNAS", label: "Lunas" },
];

interface Props {
  kategori: string;
  status: string;
  kategoriOptions: string[];
  lockedKategori?: string;
  onKategoriChange: (value: string) => void;
  onStatusChange: (value: string) => void;
}

/** Filter kategori (atau penanda kategori terkunci pada halaman kategori) dan filter status. */
export default function LiabilitasCategoryStatusFilters({
  kategori,
  status,
  kategoriOptions,
  lockedKategori,
  onKategoriChange,
  onStatusChange,
}: Props) {
  return (
    <>
      {!lockedKategori ? (
        <SelectField
          id="filter-kategori-liabilitas"
          accessibleLabel="Filter Kategori"
          emptyOptionLabel="Semua Kategori"
          options={kategoriOptions.map((item) => ({ value: item, label: item }))}
          value={kategori}
          onChange={(e) => onKategoriChange(e.target.value)}
          wrapperClassName="min-w-40"
          className={kategori ? "border-warn text-warn font-semibold" : ""}
        />
      ) : (
        <div className="inline-flex items-center gap-1.5 rounded-[var(--radius-ctl)] border border-line bg-surface-2 px-3 py-1.5 text-xs font-medium text-fg">
          <span className="text-muted">Kategori:</span>
          <span className="font-semibold text-warn">{lockedKategori}</span>
        </div>
      )}

      <SelectField
        id="filter-status-liabilitas"
        accessibleLabel="Filter Status"
        emptyOptionLabel="Semua Status"
        options={STATUS_OPTIONS}
        value={status}
        onChange={(e) => onStatusChange(e.target.value)}
        wrapperClassName="min-w-36"
        className={status ? "border-info text-info font-semibold" : ""}
      />
    </>
  );
}
