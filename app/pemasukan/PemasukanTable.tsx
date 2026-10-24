import { formatDate, formatRupiah, formatUsd } from "@/lib/format";
import type { PemasukanRow } from "@/lib/types/pemasukan";
import { DataTableWrap } from "@/app/components/ui/DataTableWrap";

interface Props {
  rows: PemasukanRow[];
  monthLabel: string;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  LUNAS: { label: "LUNAS", cls: "bg-ok/15 text-ok" },
  SEBAGIAN: { label: "SEBAGIAN", cls: "bg-warn/15 text-warn" },
  BELUM_LUNAS: { label: "BELUM LUNAS", cls: "bg-bad/15 text-bad" },
};

export default function PemasukanTable({ rows, monthLabel }: Props) {
  return (
    <DataTableWrap
      accessibleLabel={`Tabel transaksi pemasukan periode ${monthLabel}`}
      scrollHintText=""
      isEmpty={rows.length === 0}
      emptyComponent={
        <div role="status" className="p-8 text-center text-sm text-muted">
          <p className="text-base font-semibold text-fg">Tidak ada transaksi ditemukan</p>
          <p className="mt-1 text-xs text-muted">Coba sesuaikan bulan, tahun, atau filter pencarian Anda.</p>
        </div>
      }
    >
      <thead>
        <tr>
          <th scope="col" className="hidden w-[6.5rem] pl-5! sm:table-cell">Tanggal</th>
          <th scope="col" className="pl-5! sm:pl-2">Keterangan</th>
          <th scope="col" className="hidden w-[7.5rem] xl:table-cell">Lini Bisnis</th>
          <th scope="col" className="hidden w-[6.5rem] xl:table-cell">Akun Tujuan</th>
          <th scope="col" className="hidden w-[5rem] xl:table-cell">Mata Uang</th>
          <th scope="col" className="num hidden w-[7rem] md:table-cell xl:w-[7.5rem]">Total</th>
          <th scope="col" className="num hidden w-[7rem] md:table-cell xl:w-[7.5rem]">Diterima</th>
          <th scope="col" className="num w-[6.75rem] sm:w-[7rem]">Sisa</th>
          <th scope="col" className="w-[6.25rem] pr-5! text-center sm:w-[6.5rem]">Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const isUsd = r.mataUang.toUpperCase() === "USD";
          const st = STATUS_BADGE[r.status] ?? { label: r.status, cls: "bg-surface-2 text-muted" };
          const secondaryMeta = [r.liniBisnis, r.akunTujuan].filter(Boolean).join(" · ");

          return (
            <tr key={r.id}>
              <td className="hidden pl-5! text-muted text-xs sm:table-cell">
                {formatDate(r.tanggal)}
              </td>
              <th
                scope="row"
                className="truncate pl-5! text-xs font-medium text-fg sm:pl-2"
                title={r.keterangan}
              >
                <span className="block truncate">{r.keterangan}</span>
                <span className="block truncate text-[10px] font-normal text-muted sm:hidden mt-0.5">
                  {[formatDate(r.tanggal), secondaryMeta].filter(Boolean).join(" · ")}
                </span>
                {secondaryMeta && (
                  <span className="hidden truncate text-[10px] font-normal text-muted sm:max-xl:block mt-0.5" title={secondaryMeta}>
                    {secondaryMeta}
                  </span>
                )}
              </th>
              <td className="hidden xl:table-cell truncate text-xs text-muted" title={r.liniBisnis || "—"}>
                {r.liniBisnis || <span aria-hidden="true">—</span>}
              </td>
              <td className="hidden xl:table-cell truncate text-xs text-muted" title={r.akunTujuan || "—"}>
                {r.akunTujuan || <span aria-hidden="true">—</span>}
              </td>
              <td className="hidden xl:table-cell text-xs">
                <span className={`badge ${isUsd ? "bg-warn/15 text-warn" : "bg-surface-2 text-muted"}`}>
                  {r.mataUang}
                </span>
              </td>
              <td className="num hidden text-xs md:table-cell">
                {isUsd ? (
                  <div className="flex flex-col items-end leading-tight">
                    <span className="font-semibold text-fg">{formatUsd(r.total)}</span>
                    <span className="text-[10px] text-muted">≈ {formatRupiah(r.totalIdr)}</span>
                  </div>
                ) : (
                  <span className="font-medium text-fg">{formatRupiah(r.total)}</span>
                )}
              </td>
              <td className="num hidden text-xs md:table-cell">
                {isUsd ? (
                  <div className="flex flex-col items-end leading-tight">
                    <span className="font-semibold text-ok">{formatUsd(r.diterima)}</span>
                    <span className="text-[10px] text-muted">≈ {formatRupiah(r.diterimaIdr)}</span>
                  </div>
                ) : (
                  <span className="font-medium text-ok">{formatRupiah(r.diterima)}</span>
                )}
              </td>
              <td className="num text-xs">
                {isUsd ? (
                  <div className="flex flex-col items-end leading-tight">
                    <span className={`font-semibold ${r.sisa > 0 ? "text-bad" : "text-muted"}`}>
                      {formatUsd(r.sisa)}
                    </span>
                    <span className="text-[10px] text-muted">≈ {formatRupiah(r.sisaIdr)}</span>
                  </div>
                ) : (
                  <span className={`font-medium ${r.sisa > 0 ? "text-bad" : "text-muted"}`}>
                    {formatRupiah(r.sisa)}
                  </span>
                )}
              </td>
              <td className="pr-5! text-center">
                <span className={`badge ${st.cls}`}>{st.label}</span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </DataTableWrap>
  );
}
