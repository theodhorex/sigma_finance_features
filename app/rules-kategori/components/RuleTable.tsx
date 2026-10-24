"use client";

import type { RuleDetailRingkas, TipeUploadRule } from "@/lib/types/rules";
import { formatRuleSecondaryMeta } from "./rule-helpers";
import {
  ArrowRightIcon,
  Pencil,
  SearchIcon,
  Spinner,
  Trash,
} from "./RuleIcons";

interface RuleTableProps {
  rules: RuleDetailRingkas[];
  filterType: TipeUploadRule | "ALL";
  searchQuery: string;
  onFilterChange: (type: TipeUploadRule | "ALL") => void;
  onSearchChange: (q: string) => void;
  onEdit: (rule: RuleDetailRingkas) => void;
  onDeleteClick: (rule: RuleDetailRingkas) => void;
  onToggleActive: (rule: RuleDetailRingkas) => void;
  togglingId: string | null;
}

const TABS: { label: string; value: TipeUploadRule | "ALL" }[] = [
  { label: "Semua", value: "ALL" },
  { label: "Pengeluaran", value: "PENGELUARAN" },
  { label: "Pemasukan", value: "PEMASUKAN" },
  { label: "Aset", value: "ASET" },
  { label: "Liabilitas", value: "LIABILITAS" },
];

const TIPE_BADGE: Record<string, { label: string; cls: string }> = {
  PENGELUARAN: { label: "PENGELUARAN", cls: "bg-bad/15 text-bad" },
  PEMASUKAN: { label: "PEMASUKAN", cls: "bg-ok/15 text-ok" },
  ASET: { label: "ASET", cls: "bg-info/15 text-info" },
  LIABILITAS: { label: "LIABILITAS", cls: "bg-hot/15 text-hot" },
  PINDAH_AKUN: { label: "PINDAH AKUN", cls: "bg-warn/15 text-warn" },
};

const PILAR_BADGE: Record<string, { label: string; cls: string }> = {
  ASET: { label: "ASET", cls: "bg-info/15 text-info" },
  LIABILITAS: { label: "LIABILITAS", cls: "bg-hot/15 text-hot" },
  EKUITAS: { label: "EKUITAS", cls: "bg-violet/15 text-violet" },
};

export default function RuleTable({
  rules,
  filterType,
  searchQuery,
  onFilterChange,
  onSearchChange,
  onEdit,
  onDeleteClick,
  onToggleActive,
  togglingId,
}: RuleTableProps) {
  return (
    <div className="card">
      <div className="card-head flex-wrap gap-4">
        <div>
          <h2 className="card-title text-sm">Daftar Aturan Kategorisasi</h2>
          <p className="card-sub text-xs">
            {rules.length} aturan ditemukan
          </p>
        </div>

        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
          {/* Seg tabs */}
          <div className="seg" role="tablist" aria-label="Filter tipe transaksi">
            {TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={filterType === tab.value}
                onClick={() => onFilterChange(tab.value)}
                className="seg-item text-xs"
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search box */}
          <div className="relative min-w-[160px] max-w-[220px]">
            <SearchIcon className="size-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari kata kunci/kategori..."
              className="field pl-8.5 py-1 text-xs min-h-[2rem]"
              aria-label="Cari aturan kategorisasi"
            />
          </div>
        </div>
      </div>

      {rules.length === 0 ? (
        <div className="card-body text-center py-16" role="status">
          <p className="text-sm font-medium text-fg">Tidak ada aturan yang sesuai.</p>
          <p className="text-xs text-muted mt-1">
            Gunakan panel &quot;Tambah Aturan Baru&quot; di atas untuk membuat aturan baru atau ubah filter pencarian.
          </p>
        </div>
      ) : (
        <div
          className="table-wrap table-wrap-y rounded-b-[var(--radius-card)]"
          tabIndex={0}
          role="region"
          aria-label="Tabel Aturan Kategorisasi"
        >
          <table className="tbl tbl-fit w-full">
            <thead>
              <tr>
                <th scope="col" className="pl-4! text-left">Kata Kunci &amp; Tipe</th>
                <th scope="col" className="hidden sm:table-cell text-left">Akun Neraca & Label</th>
                <th scope="col" className="hidden sm:table-cell text-left">Logika Perhitungan</th>
                <th scope="col" className="hidden sm:table-cell text-left">Akun Terdampak</th>
                <th scope="col" className="num hidden sm:table-cell">Prio</th>
                <th scope="col" className="text-center w-20 sm:w-auto">Aktif</th>
                <th scope="col" className="text-center pr-4! w-16 sm:w-auto">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => {
                const tipeCfg = TIPE_BADGE[rule.type] ?? TIPE_BADGE.PENGELUARAN;
                const pilarUtamaCfg = PILAR_BADGE[rule.kategoriTujuan.kategoriNeraca] ?? PILAR_BADGE.ASET;
                const pilarTerdampakCfg = rule.kategoriTujuanTerdampak
                  ? PILAR_BADGE[rule.kategoriTujuanTerdampak.kategoriNeraca]
                  : null;
                const isToggling = togglingId === rule.id;
                const secondaryMeta = formatRuleSecondaryMeta(
                  pilarUtamaCfg.label,
                  rule.kategoriTujuan.nama,
                  rule.targetValue,
                  pilarTerdampakCfg?.label,
                  rule.kategoriTujuanTerdampak?.nama,
                  rule.priority
                );

                return (
                  <tr
                    key={rule.id}
                    className={`transition-opacity ${!rule.isActive ? "opacity-50" : ""}`}
                  >
                    {/* 1. Keyword & Tipe */}
                    <td className="pl-4!">
                      <div className="font-mono text-xs font-semibold text-fg truncate" title={rule.keyword}>
                        {rule.keyword}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className={`badge text-[10px] py-0 px-1.5 ${tipeCfg.cls}`}>
                          {tipeCfg.label}
                        </span>
                      </div>
                      <div className="text-[10px] text-muted sm:hidden mt-1 break-words">
                        {secondaryMeta}
                      </div>
                    </td>

                    {/* 2. Akun Neraca & Label */}
                    <td className="hidden sm:table-cell">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className={`badge text-[10px] py-0 px-1.5 ${pilarUtamaCfg.cls}`}>
                          {pilarUtamaCfg.label}
                        </span>
                        <ArrowRightIcon className="size-3 text-muted shrink-0" />
                        <span className="font-medium text-fg text-xs truncate" title={rule.kategoriTujuan.nama}>
                          {rule.kategoriTujuan.nama}
                        </span>
                      </div>
                      {rule.targetValue && (
                        <div className="text-[11px] text-muted truncate mt-0.5" title={rule.targetValue}>
                          Field: <span className="text-fg">{rule.targetValue}</span>
                        </div>
                      )}
                    </td>

                    {/* 3. Logika Perhitungan */}
                    <td className="hidden sm:table-cell">
                      {rule.logikaPerhitungan === "TIDAK_BERPENGARUH" ? (
                        <span className="badge text-[10px] bg-surface-2 text-muted">
                          1 Sisi (Kas/Utama)
                        </span>
                      ) : rule.logikaPerhitungan === "MENAMBAH_KATEGORI_LAIN" ? (
                        <span className="badge text-[10px] bg-ok/15 text-ok">
                          + Tambah Akun Lain
                        </span>
                      ) : (
                        <span className="badge text-[10px] bg-warn/15 text-warn">
                          - Kurang Akun Lain
                        </span>
                      )}
                    </td>

                    {/* 4. Akun Terdampak */}
                    <td className="hidden sm:table-cell">
                      {rule.kategoriTujuanTerdampak && pilarTerdampakCfg ? (
                        <div className="flex items-center gap-1.5 truncate">
                          <span className={`badge text-[10px] py-0 px-1.5 ${pilarTerdampakCfg.cls}`}>
                            {pilarTerdampakCfg.label}
                          </span>
                          <ArrowRightIcon className="size-3 text-muted shrink-0" />
                          <span className="font-medium text-fg text-xs truncate" title={rule.kategoriTujuanTerdampak.nama}>
                            {rule.kategoriTujuanTerdampak.nama}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted text-xs">—</span>
                      )}
                    </td>

                    {/* 5. Prioritas */}
                    <td className="num font-mono text-xs text-muted hidden sm:table-cell">
                      {rule.priority}
                    </td>

                    {/* 6. Toggle Aktif */}
                    <td className="text-center w-20 sm:w-auto max-sm:overflow-visible max-sm:px-1">
                      <button
                        type="button"
                        onClick={() => onToggleActive(rule)}
                        disabled={isToggling}
                        aria-label={`Ubah status aktif aturan ${rule.keyword}. Saat ini ${
                          rule.isActive ? "aktif" : "nonaktif"
                        }`}
                        className="inline-flex items-center justify-center p-1 rounded-[var(--radius-ctl)] hover:bg-surface-2 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isToggling ? (
                          <Spinner className="size-4 text-muted" />
                        ) : rule.isActive ? (
                          <span className="badge text-[10px] bg-ok/15 text-ok">
                            AKTIF
                          </span>
                        ) : (
                          <span className="badge text-[10px] bg-surface-2 text-muted">
                            OFF
                          </span>
                        )}
                      </button>
                    </td>

                    {/* 7. Aksi */}
                    <td className="text-center pr-4! w-16 sm:w-auto">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(rule)}
                          aria-label={`Ubah aturan ${rule.keyword}`}
                          className="p-1.5 rounded-[var(--radius-ctl)] text-muted hover:text-info hover:bg-info/10 transition-colors"
                          title="Ubah Aturan"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteClick(rule)}
                          aria-label={`Hapus aturan ${rule.keyword}`}
                          className="p-1.5 rounded-[var(--radius-ctl)] text-muted hover:text-bad hover:bg-bad/10 transition-colors"
                          title="Hapus Aturan"
                        >
                          <Trash className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
