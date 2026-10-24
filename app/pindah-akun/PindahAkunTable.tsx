import { formatDate, formatRupiah, formatUsd } from "@/lib/format";
import type { PindahAkunRow } from "@/lib/types/pindah-akun";
import { DataTableWrap } from "@/app/components/ui/DataTableWrap";
import { ArrowRightIcon } from "@/app/components/list/icons";

interface Props {
  rows: PindahAkunRow[];
  monthLabel: string;
}

export default function PindahAkunTable({ rows, monthLabel }: Props) {
  return (
    <DataTableWrap
      accessibleLabel={`Tabel transaksi pindah akun periode ${monthLabel}`}
      scrollHintText=""
      isEmpty={rows.length === 0}
      emptyComponent={
        <div role="status" className="p-8 text-center text-sm text-muted">
          <p className="text-base font-semibold text-fg">Tidak ada transaksi pindah akun ditemukan</p>
          <p className="mt-1 text-xs text-muted">Coba sesuaikan bulan, tahun, atau filter pencarian Anda.</p>
        </div>
      }
    >
      <thead>
        <tr>
          <th scope="col" className="w-[6.5rem] pl-5!">Tanggal</th>
          <th scope="col" className="pl-2"><span className="sm:hidden">Akun</span><span className="hidden sm:inline">Akun Asal</span></th>
          <th scope="col" className="hidden w-[3rem] text-center sm:table-cell">Arah</th>
          <th scope="col" className="hidden pl-2 sm:table-cell">Akun Tujuan</th>
          <th scope="col" className="num w-[8.5rem] pr-5! xl:pr-3">Nominal<span className="hidden sm:inline"> Transfer</span></th>
          <th scope="col" className="hidden w-[11rem] pr-5! xl:table-cell">Catatan</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const isUsdAsal = r.mataUangAsal.toUpperCase() === "USD";
          const isUsdTujuan = r.mataUangTujuan.toUpperCase() === "USD";

          return (
            <tr key={r.id}>
              <td className="pl-5! text-muted text-xs">
                {formatDate(r.tanggal)}
              </td>
              <td className="text-xs font-medium text-fg pl-2">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="truncate">{r.dariAkun}</span>
                  {isUsdAsal && (
                    <span className="badge bg-warn/15 text-warn text-[10px] shrink-0">USD</span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1 truncate text-muted sm:hidden">
                  <ArrowRightIcon className="size-3 shrink-0 text-warn/80" />
                  <span className="truncate">{r.keAkun}</span>
                  {isUsdTujuan && (
                    <span className="badge bg-warn/15 text-warn text-[10px] shrink-0">USD</span>
                  )}
                </div>
                {r.catatan && (
                  <span className="mt-0.5 block truncate text-[10px] font-normal text-muted sm:hidden" title={r.catatan}>
                    {r.catatan}
                  </span>
                )}
              </td>
              <td className="hidden text-center text-muted sm:table-cell">
                <ArrowRightIcon className="mx-auto size-3.5 text-warn/80" />
              </td>
              <td className="hidden text-xs font-medium text-fg pl-2 sm:table-cell">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="truncate">{r.keAkun}</span>
                  {isUsdTujuan && (
                    <span className="badge bg-warn/15 text-warn text-[10px] shrink-0">USD</span>
                  )}
                </div>
                {r.catatan && (
                  <span className="block truncate text-[10px] text-muted xl:hidden font-normal mt-0.5" title={r.catatan}>
                    {r.catatan}
                  </span>
                )}
              </td>
              <td className="num text-xs pr-5! xl:pr-3">
                {isUsdAsal ? (
                  <div className="flex flex-col items-end leading-tight">
                    <span className="font-semibold text-warn">{formatUsd(r.nominal)}</span>
                    <span className="text-[10px] text-muted">≈ {formatRupiah(r.nominalIdr)}</span>
                  </div>
                ) : (
                  <span className="font-medium text-warn">{formatRupiah(r.nominal)}</span>
                )}
              </td>
              <td className="pr-5! truncate text-xs text-muted hidden xl:table-cell" title={r.catatan || "—"}>
                {r.catatan || <span aria-hidden="true">—</span>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </DataTableWrap>
  );
}
