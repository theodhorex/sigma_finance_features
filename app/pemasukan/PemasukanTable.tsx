import { formatDate, formatRupiah, formatUsd } from "@/lib/format";
import type { PemasukanRow } from "@/lib/types/pemasukan";
import ListTableWrap from "@/app/components/list/ListTableWrap";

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
    <ListTableWrap
      ariaLabel={`Tabel transaksi pemasukan periode ${monthLabel}`}
      isEmpty={rows.length === 0}
      emptyProps={{
        title: "Tidak ada transaksi ditemukan",
        description: "Coba sesuaikan bulan, tahun, atau filter pencarian Anda.",
      }}
    >
      <colgroup>
        <col className="hidden w-[5.5rem] sm:table-cell" />
        <col />
        <col className="hidden xl:table-cell w-[7.5rem]" />
        <col className="hidden xl:table-cell w-[6.5rem]" />
        <col className="hidden xl:table-cell w-[3.5rem]" />
        <col className="hidden w-[7.5rem] md:table-cell" />
        <col className="hidden w-[7.5rem] md:table-cell" />
        <col className="w-[7rem]" />
        <col className="w-[6.5rem]" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className="hidden pl-5! sm:table-cell">Tanggal</th>
          <th scope="col">Keterangan</th>
          <th scope="col" className="hidden xl:table-cell">Lini Bisnis</th>
          <th scope="col" className="hidden xl:table-cell">Akun Tujuan</th>
          <th scope="col" className="hidden xl:table-cell">Mata Uang</th>
          <th scope="col" className="num hidden md:table-cell">Total</th>
          <th scope="col" className="num hidden md:table-cell">Diterima</th>
          <th scope="col" className="num">Sisa</th>
          <th scope="col" className="pr-5! text-center">Status</th>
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
                className="truncate text-xs font-medium text-fg"
                title={r.keterangan}
              >
                <span className="block truncate">{r.keterangan}</span>
                {secondaryMeta && (
                  <span className="block truncate text-[10px] text-muted xl:hidden font-normal mt-0.5" title={secondaryMeta}>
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
    </ListTableWrap>
  );
}
