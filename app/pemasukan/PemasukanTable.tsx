import { formatDate, formatRupiah, formatUsd } from "@/lib/format";
import type { PemasukanRow } from "@/lib/types/pemasukan";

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
  if (rows.length === 0) {
    return (
      <div className="card-body flex flex-col items-center justify-center py-16 text-center text-muted" role="status">
        <p className="text-base font-semibold text-fg">Tidak ada transaksi ditemukan</p>
        <p className="mt-1 text-xs">Coba sesuaikan bulan, tahun, atau filter pencarian Anda.</p>
      </div>
    );
  }

  return (
    <div
      className="table-wrap table-wrap-y rounded-b-[var(--radius-card)]"
      tabIndex={0}
      role="region"
      aria-label={`Tabel transaksi pemasukan periode ${monthLabel}`}
    >
      <table className="tbl tbl-fit">
        <colgroup>
          <col className="w-[6.5rem]" />
          <col className="min-w-[12rem]" />
          <col className="w-[9.5rem]" />
          <col className="w-[6.5rem]" />
          <col className="w-[4.5rem]" />
          <col className="w-[8.5rem]" />
          <col className="w-[8.5rem]" />
          <col className="w-[8rem]" />
          <col className="w-[7rem]" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="pl-5!">Tanggal</th>
            <th scope="col">Keterangan</th>
            <th scope="col">Lini Bisnis</th>
            <th scope="col">Akun Tujuan</th>
            <th scope="col">Mata Uang</th>
            <th scope="col" className="num">Total</th>
            <th scope="col" className="num">Diterima</th>
            <th scope="col" className="num">Sisa</th>
            <th scope="col" className="pr-5! text-center">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isUsd = r.mataUang.toUpperCase() === "USD";
            const st = STATUS_BADGE[r.status] ?? { label: r.status, cls: "bg-surface-2 text-muted" };

            return (
              <tr key={r.id}>
                <td className="pl-5! text-muted text-xs">
                  {formatDate(r.tanggal)}
                </td>
                <th
                  scope="row"
                  className="truncate text-xs font-medium text-fg"
                  title={r.keterangan}
                >
                  {r.keterangan}
                </th>
                <td className="truncate text-xs text-muted" title={r.liniBisnis || "—"}>
                  {r.liniBisnis || <span aria-hidden="true">—</span>}
                </td>
                <td className="truncate text-xs text-muted" title={r.akunTujuan || "—"}>
                  {r.akunTujuan || <span aria-hidden="true">—</span>}
                </td>
                <td className="text-xs">
                  <span className={`badge ${isUsd ? "bg-warn/15 text-warn" : "bg-surface-2 text-muted"}`}>
                    {r.mataUang}
                  </span>
                </td>
                <td className="num text-xs">
                  {isUsd ? (
                    <div className="flex flex-col items-end leading-tight">
                      <span className="font-semibold text-fg">{formatUsd(r.total)}</span>
                      <span className="text-[10px] text-muted">≈ {formatRupiah(r.totalIdr)}</span>
                    </div>
                  ) : (
                    <span className="font-medium text-fg">{formatRupiah(r.total)}</span>
                  )}
                </td>
                <td className="num text-xs">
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
      </table>
    </div>
  );
}
