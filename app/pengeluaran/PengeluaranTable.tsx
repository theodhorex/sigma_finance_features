import { formatDate, formatRupiah, formatUsd } from "@/lib/format";
import type { PengeluaranRow } from "@/lib/types/pengeluaran";
import { DataTableWrap } from "@/app/components/ui/DataTableWrap";

interface Props {
  rows: PengeluaranRow[];
  monthLabel: string;
}

export default function PengeluaranTable({ rows, monthLabel }: Props) {
  return (
    <DataTableWrap
      accessibleLabel={`Tabel transaksi pengeluaran periode ${monthLabel}`}
      scrollHintText=""
      isEmpty={rows.length === 0}
      emptyComponent={
        <div role="status" className="p-8 text-center text-sm text-muted">
          <p className="text-base font-semibold text-fg">Tidak ada transaksi pengeluaran ditemukan</p>
          <p className="mt-1 text-xs text-muted">Coba sesuaikan bulan, tahun, atau filter pencarian Anda.</p>
        </div>
      }
    >
      <thead>
        <tr>
          <th scope="col" className="hidden w-[6.5rem] pl-5! sm:table-cell">Tanggal</th>
          <th scope="col" className="pl-5! sm:pl-2">Nama Transaksi</th>
          <th scope="col" className="hidden w-[9.5rem] sm:table-cell">Kategori</th>
          <th scope="col" className="hidden w-[7.5rem] xl:table-cell">Sumber Akun</th>
          <th scope="col" className="hidden w-[6.5rem] xl:table-cell">Mata Uang</th>
          <th scope="col" className="num w-[8rem] pr-5! xl:pr-3">Nominal</th>
          <th scope="col" className="hidden w-[9.5rem] pr-5! xl:table-cell">Catatan</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const isUsd = r.mataUang.toUpperCase() === "USD";
          const secondaryMeta = [r.sumberAkun, r.catatan || r.project].filter(Boolean).join(" · ");

          return (
            <tr key={r.id}>
              <td className="hidden pl-5! text-muted text-xs sm:table-cell">
                {formatDate(r.tanggal)}
              </td>
              <th
                scope="row"
                className="truncate pl-5! text-xs font-medium text-fg sm:pl-2"
                title={r.nama}
              >
                <span className="block truncate">{r.nama}</span>
                {secondaryMeta && (
                  <span className="block truncate text-[10px] text-muted xl:hidden font-normal mt-0.5" title={secondaryMeta}>
                    {secondaryMeta}
                  </span>
                )}
              </th>
              <td className="hidden truncate text-xs sm:table-cell" title={r.kategori || "—"}>
                <span
                  className="badge max-w-full truncate inline-block align-middle bg-bad/10 text-bad"
                  title={r.kategori || undefined}
                >
                  {r.kategori || <span aria-hidden="true">—</span>}
                </span>
              </td>
              <td className="hidden xl:table-cell truncate text-xs text-muted" title={r.sumberAkun || "—"}>
                {r.sumberAkun || <span aria-hidden="true">—</span>}
              </td>
              <td className="hidden xl:table-cell text-xs">
                <span className={`badge ${isUsd ? "bg-warn/15 text-warn" : "bg-surface-2 text-muted"}`}>
                  {r.mataUang}
                </span>
              </td>
              <td className="num text-xs pr-5! xl:pr-3">
                {isUsd ? (
                  <div className="flex flex-col items-end leading-tight">
                    <span className="font-semibold text-bad">{formatUsd(r.nominal)}</span>
                    <span className="text-[10px] text-muted">≈ {formatRupiah(r.nominalIdr)}</span>
                  </div>
                ) : (
                  <span className="font-medium text-bad">{formatRupiah(r.nominal)}</span>
                )}
              </td>
              <td className="pr-5! truncate text-xs text-muted hidden xl:table-cell" title={r.catatan || r.project || "—"}>
                {r.catatan || r.project || <span aria-hidden="true">—</span>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </DataTableWrap>
  );
}
