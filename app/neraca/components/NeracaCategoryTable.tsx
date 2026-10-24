"use client";

import Link from "next/link";
import ListTableWrap from "@/app/components/list/ListTableWrap";
import type { KategoriItem, PilarParam } from "@/lib/types/neraca";
import { formatNeracaSaldo, formatSaldoExplanation, type PilarTheme } from "../lib/format";
import {
  ArrowUpRightIcon,
  EditIcon,
  PowerOffIcon,
  PowerOnIcon,
  ShieldCheckIcon,
} from "./NeracaIcons";

interface NeracaCategoryTableProps {
  items: KategoriItem[];
  pilar: PilarParam;
  theme: PilarTheme;
  periodLabel: string;
  onEdit: (item: KategoriItem) => void;
  onToggleStatus: (item: KategoriItem) => void;
}

export default function NeracaCategoryTable({
  items,
  pilar,
  theme,
  periodLabel,
  onEdit,
  onToggleStatus,
}: NeracaCategoryTableProps) {
  return (
    <section
      aria-labelledby="tabel-kategori-heading"
      className="card overflow-hidden"
    >
      <div className="card-head flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 border-b border-line">
        <div>
          <h2 id="tabel-kategori-heading" className="card-title text-sm sm:text-base font-semibold text-fg">
            Daftar Kategori Tujuan — Pilar {theme.label}
          </h2>
          <p className="card-sub text-xs text-muted mt-0.5">
            Saldo akumulasi per kategori untuk periode {periodLabel}. Klik nama kategori untuk melihat rincian transaksi.
          </p>
        </div>
        <span className="text-xs text-muted font-medium shrink-0">
          {items.length} kategori ditampilkan
        </span>
      </div>

      <ListTableWrap
        ariaLabel={`Tabel Kategori Tujuan ${theme.label} Periode ${periodLabel}`}
        isEmpty={items.length === 0}
        emptyProps={{
          title: `Belum ada kategori tujuan ${theme.label}`,
          description: "Gunakan tombol Tambah Kategori di atas untuk membuat kategori baru.",
        }}
      >
        <colgroup>
          <col className="w-auto min-w-0" />
          <col className="w-[124px] sm:w-[140px]" />
          <col className="hidden w-[120px] sm:table-column" />
          <col className="hidden w-[80px] md:table-column" />
          <col className="hidden w-[105px] lg:table-column" />
          <col className="w-[64px] sm:w-[85px]" />
          <col className="w-[56px] sm:w-[85px]" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="pl-4! sm:pl-5!">Nama Kategori</th>
            <th scope="col" className="num">Saldo (IDR)</th>
            <th scope="col" className="hidden sm:table-cell text-center">Saldo Normal</th>
            <th scope="col" className="hidden md:table-cell text-center">Urutan</th>
            <th scope="col" className="hidden lg:table-cell text-center">Tipe</th>
            <th scope="col" className="text-center max-sm:px-1">Status</th>
            <th scope="col" className="pr-4! sm:pr-5! text-center max-sm:pl-1">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const explanation = formatSaldoExplanation(item.saldo, item.saldoNormal);
            const detailHref = `/${pilar}/${item.slug}`;

            return (
              <tr key={item.id} className={!item.isActive ? "opacity-60 bg-surface/40" : ""}>
                {/* Nama Kategori */}
                <th
                  scope="row"
                  className="pl-4! sm:pl-5! truncate text-xs font-medium text-fg max-sm:overflow-visible max-sm:whitespace-normal"
                >
                  <div className="flex flex-col min-w-0">
                    <Link
                      href={detailHref}
                      className="font-semibold text-fg hover:text-accent inline-flex items-start gap-1 group transition-colors sm:items-center sm:truncate"
                      title={`Lihat rincian transaksi ${item.nama}`}
                    >
                      <span className="break-words sm:truncate">{item.nama}</span>
                      <ArrowUpRightIcon className="mt-0.5 size-3 text-muted group-hover:text-accent shrink-0 transition-colors sm:mt-0" />
                    </Link>
                    <div className="flex items-center gap-1.5 mt-0.5 sm:hidden">
                      <span className="text-[10px] text-muted font-mono">{item.saldoNormal}</span>
                      {item.isSistem && (
                        <span className="text-[10px] text-info font-medium">· Sistem</span>
                      )}
                    </div>
                  </div>
                </th>

                {/* Saldo Nominal IDR */}
                <td className="num text-xs font-mono font-medium">
                  <span className={explanation.nominalCls}>
                    {formatNeracaSaldo(item.saldo)}
                  </span>
                  {explanation.isContra && (
                    <span
                      className="block text-[10px] text-warn font-sans"
                      title={explanation.label}
                    >
                      (Kontra)
                    </span>
                  )}
                </td>

                {/* Saldo Normal (Desktop/Tablet) */}
                <td className="hidden sm:table-cell text-center">
                  <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-surface-2 text-muted border border-line">
                    {item.saldoNormal}
                  </span>
                </td>

                {/* Urutan (Desktop) */}
                <td className="hidden md:table-cell text-center text-xs font-mono text-muted">
                  {item.urutan}
                </td>

                {/* Tipe Sistem / Custom */}
                <td className="hidden lg:table-cell text-center">
                  {item.isSistem ? (
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-info/10 text-info border border-info/20"
                      title="Kategori bawaan sistem yang tidak boleh dihapus atau dinonaktifkan"
                    >
                      <ShieldCheckIcon className="size-3" />
                      <span>Sistem</span>
                    </span>
                  ) : (
                    <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium text-muted bg-surface-2">
                      Kustom
                    </span>
                  )}
                </td>

                {/* Status Aktif / Nonaktif */}
                <td className="text-center max-sm:overflow-visible max-sm:px-1">
                  {item.isActive ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-ok/15 text-ok">
                      Aktif
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-bad/15 text-bad">
                      Nonaktif
                    </span>
                  )}
                </td>

                {/* Aksi */}
                <td className="pr-4! sm:pr-5! text-center max-sm:pl-1 max-sm:overflow-visible">
                  <div className="flex items-center justify-center gap-1">
                    {/* Tombol Ubah */}
                    {item.isSistem ? (
                      <button
                        type="button"
                        disabled
                        className="p-1 rounded text-muted/30 cursor-not-allowed"
                        title="Akun sistem tidak dapat diubah"
                        aria-label="Akun sistem tidak dapat diubah"
                      >
                        <EditIcon className="size-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="p-1 rounded text-muted hover:text-fg hover:bg-surface-2 transition-colors cursor-pointer"
                        title={`Ubah nama/urutan kategori "${item.nama}"`}
                        aria-label={`Ubah kategori ${item.nama}`}
                      >
                        <EditIcon className="size-3.5" />
                      </button>
                    )}

                    {/* Tombol Aktif / Nonaktif */}
                    {item.isSistem ? (
                      <button
                        type="button"
                        disabled
                        className="p-1 rounded text-muted/30 cursor-not-allowed"
                        title="Akun sistem tidak dapat dinonaktifkan"
                        aria-label="Akun sistem tidak dapat dinonaktifkan"
                      >
                        <PowerOffIcon className="size-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleStatus(item)}
                        className={`p-1 rounded transition-colors cursor-pointer ${
                          item.isActive
                            ? "text-muted hover:text-bad hover:bg-bad/15"
                            : "text-muted hover:text-ok hover:bg-ok/15"
                        }`}
                        title={
                          item.isActive
                            ? `Nonaktifkan kategori "${item.nama}"`
                            : `Aktifkan kembali kategori "${item.nama}"`
                        }
                        aria-label={
                          item.isActive
                            ? `Nonaktifkan kategori ${item.nama}`
                            : `Aktifkan kategori ${item.nama}`
                        }
                      >
                        {item.isActive ? (
                          <PowerOffIcon className="size-3.5" />
                        ) : (
                          <PowerOnIcon className="size-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </ListTableWrap>
    </section>
  );
}
