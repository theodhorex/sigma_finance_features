"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AsetRow, AssetStatus } from "@/lib/types/aset";
import { formatDate, formatRupiah } from "@/lib/format";
import ListTableWrap from "@/app/components/list/ListTableWrap";
import { HistoryIcon, PencilIcon } from "./AsetIcons";
import EditAsetModal from "./EditAsetModal";
import AsetHistoryModal from "./AsetHistoryModal";

interface Props {
  rows: AsetRow[];
}

const STATUS_BADGE_MAP: Record<AssetStatus, { label: string; cls: string }> = {
  AKTIF: { label: "Aktif", cls: "bg-ok/15 text-ok" },
  HABIS_MANFAAT: { label: "Habis", cls: "bg-violet/15 text-violet" },
  BELUM_LENGKAP: { label: "Belum Lengkap", cls: "bg-warn/15 text-warn" },
  BELUM_MULAI: { label: "Belum Mulai", cls: "bg-info/15 text-info" },
};

export default function AsetTable({ rows }: Props) {
  const router = useRouter();
  const [editingAset, setEditingAset] = useState<AsetRow | null>(null);
  const [historyAset, setHistoryAset] = useState<AsetRow | null>(null);

  return (
    <>
      <ListTableWrap
        ariaLabel="Tabel Inventaris dan Penyusutan Aset Tetap"
        isEmpty={rows.length === 0}
        emptyProps={{
          title: "Tidak ada data aset ditemukan",
          description: "Coba sesuaikan filter tahun, status, atau kata kunci pencarian Anda.",
        }}
      >
        <colgroup>
          <col />
          <col className="hidden xl:table-cell w-[7.5rem]" />
          <col className="hidden xl:table-cell w-[6.5rem]" />
          <col className="hidden w-[7.5rem] md:table-cell" />
          <col className="hidden xl:table-cell w-[8.5rem]" />
          <col className="w-[7.5rem]" />
          <col className="hidden w-[8.5rem] sm:table-cell" />
          <col className="w-[5.5rem]" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="pl-5!">Nama Aset</th>
            <th scope="col" className="hidden xl:table-cell">Kode &amp; Lokasi</th>
            <th scope="col" className="hidden xl:table-cell">Tahun Beli</th>
            <th scope="col" className="num hidden md:table-cell">Harga Beli</th>
            <th scope="col" className="num hidden xl:table-cell">Akum. Susut</th>
            <th scope="col" className="num">Nilai Buku</th>
            <th scope="col" className="hidden text-center sm:table-cell">Status &amp; Susut</th>
            <th scope="col" className="pr-5! text-center">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const st = STATUS_BADGE_MAP[r.status] ?? {
              label: r.status,
              cls: "bg-surface-2 text-muted",
            };
            const secondaryMeta = [
              r.kode,
              r.lokasi,
              r.tahunPembelian ? formatDate(r.tahunPembelian) : "",
            ]
              .filter(Boolean)
              .join(" · ");

            return (
              <tr key={r.id}>
                {/* Nama Aset & Spesifikasi */}
                <th
                  scope="row"
                  className="pl-5! truncate text-xs font-medium text-fg"
                  title={r.namaAset}
                >
                  <span className="block truncate">{r.namaAset}</span>
                  {secondaryMeta && (
                    <span
                      className="block truncate text-[10px] text-muted xl:hidden font-normal mt-0.5"
                      title={secondaryMeta}
                    >
                      {secondaryMeta}
                    </span>
                  )}
                  {r.spesifikasi && (
                    <span
                      className="hidden xl:block truncate text-[10px] text-muted font-normal mt-0.5"
                      title={r.spesifikasi}
                    >
                      {r.spesifikasi}
                    </span>
                  )}
                </th>

                {/* Kode & Lokasi (Desktop xl) */}
                <td className="hidden xl:table-cell truncate text-xs text-muted" title={r.kode || "—"}>
                  <span className="font-mono text-fg font-medium">{r.kode || "—"}</span>
                  {r.lokasi && (
                    <span className="block truncate text-[10px] text-muted mt-0.5" title={r.lokasi}>
                      {r.lokasi}
                    </span>
                  )}
                </td>

                {/* Tahun Beli (Desktop xl) */}
                <td className="hidden xl:table-cell text-xs text-muted">
                  {r.tahunPembelian ? (
                    <div>
                      <span>{formatDate(r.tahunPembelian)}</span>
                      {r.umurEkonomisThn !== null && (
                        <span className="block text-[10px] text-muted mt-0.5">
                          {r.umurEkonomisThn} thn ({r.bulanTerpakai} bln)
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-warn text-[11px]">—</span>
                  )}
                </td>

                {/* Harga Beli */}
                <td className="num hidden text-xs font-medium text-fg md:table-cell">
                  {formatRupiah(r.hargaBeli)}
                </td>

                {/* Akumulasi Depresiasi (Desktop xl) */}
                <td className="num text-xs hidden xl:table-cell">
                  {r.isComplete ? (
                    <span className="font-medium text-warn">
                      {formatRupiah(r.akumulasiDepresiasi)}
                    </span>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>

                {/* Nilai Buku */}
                <td className="num text-xs font-bold text-info">
                  {formatRupiah(r.nilaiBuku)}
                </td>

                {/* Status & % Susut */}
                <td className="hidden text-center text-xs sm:table-cell">
                  <div className="flex flex-col items-center gap-1">
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                    {r.isComplete && (
                      <div className="w-16 bg-surface-2 rounded-full h-1 overflow-hidden" title={`${r.persenPenyusutan}% tersusutkan`}>
                        <div
                          className={`h-full rounded-full transition-all ${
                            r.status === "HABIS_MANFAAT" ? "bg-violet" : "bg-ok"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, r.persenPenyusutan))}%` }}
                        />
                      </div>
                    )}
                  </div>
                </td>

                {/* Aksi */}
                <td className="pr-5! text-center text-xs">
                  <div className="inline-flex items-center justify-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingAset(r)}
                      aria-label={`Ubah aset ${r.namaAset}`}
                      title={r.status === "BELUM_LENGKAP" ? "Lengkapi Data Aset" : "Ubah Aset"}
                      className={`grid size-7 place-items-center rounded-lg transition-colors ${
                        r.status === "BELUM_LENGKAP"
                          ? "bg-warn/15 text-warn hover:bg-warn/25"
                          : "text-muted hover:bg-surface-2 hover:text-fg"
                      }`}
                    >
                      <PencilIcon className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryAset(r)}
                      aria-label={`Riwayat perubahan aset ${r.namaAset}`}
                      title="Lihat Jejak Riwayat Perubahan"
                      className="grid size-7 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-info transition-colors"
                    >
                      <HistoryIcon className="size-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </ListTableWrap>

      {/* Modal Edit / Lengkapi Data Aset */}
      <EditAsetModal
        isOpen={Boolean(editingAset)}
        onClose={() => setEditingAset(null)}
        aset={editingAset}
        onSuccess={() => {
          router.refresh();
        }}
      />

      {/* Modal Riwayat Perubahan Aset */}
      <AsetHistoryModal
        isOpen={Boolean(historyAset)}
        onClose={() => setHistoryAset(null)}
        aset={historyAset}
      />
    </>
  );
}
