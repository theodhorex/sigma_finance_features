import { formatDate, formatRupiah, formatUsd } from "@/lib/format";
import type { PengeluaranRow } from "@/lib/types/pengeluaran";
import ListTableWrap from "@/app/components/list/ListTableWrap";

interface Props {
  rows: PengeluaranRow[];
  monthLabel: string;
}

export default function PengeluaranTable({ rows, monthLabel }: Props) {
  return (
    <ListTableWrap
      ariaLabel={`Tabel transaksi pengeluaran periode ${monthLabel}`}
      isEmpty={rows.length === 0}
      emptyProps={{
        title: "Tidak ada transaksi pengeluaran ditemukan",
        description: "Coba sesuaikan bulan, tahun, atau filter pencarian Anda.",
      }}
    >
      <colgroup>
        <col className="w-[6.5rem]" />
        <col className="min-w-[12rem]" />
        <col className="w-[8.5rem]" />
        <col className="w-[7.5rem]" />
        <col className="w-[4.5rem]" />
        <col className="w-[9rem]" />
        <col className="w-[10rem]" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className="pl-5!">Tanggal</th>
          <th scope="col">Nama Transaksi</th>
          <th scope="col">Kategori</th>
          <th scope="col">Sumber Akun</th>
          <th scope="col">Mata Uang</th>
          <th scope="col" className="num">Nominal</th>
          <th scope="col" className="pr-5!">Catatan</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const isUsd = r.mataUang.toUpperCase() === "USD";

          return (
            <tr key={r.id}>
              <td className="pl-5! text-muted text-xs">
                {formatDate(r.tanggal)}
              </td>
              <th
                scope="row"
                className="truncate text-xs font-medium text-fg"
                title={r.nama}
              >
                {r.nama}
              </th>
              <td className="truncate text-xs" title={r.kategori || "—"}>
                <span className="badge bg-bad/10 text-bad">
                  {r.kategori || <span aria-hidden="true">—</span>}
                </span>
              </td>
              <td className="truncate text-xs text-muted" title={r.sumberAkun || "—"}>
                {r.sumberAkun || <span aria-hidden="true">—</span>}
              </td>
              <td className="text-xs">
                <span className={`badge ${isUsd ? "bg-warn/15 text-warn" : "bg-surface-2 text-muted"}`}>
                  {r.mataUang}
                </span>
              </td>
              <td className="num text-xs">
                {isUsd ? (
                  <div className="flex flex-col items-end leading-tight">
                    <span className="font-semibold text-bad">{formatUsd(r.nominal)}</span>
                    <span className="text-[10px] text-muted">≈ {formatRupiah(r.nominalIdr)}</span>
                  </div>
                ) : (
                  <span className="font-medium text-bad">{formatRupiah(r.nominal)}</span>
                )}
              </td>
              <td className="pr-5! truncate text-xs text-muted" title={r.catatan || r.project || "—"}>
                {r.catatan || r.project || <span aria-hidden="true">—</span>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </ListTableWrap>
  );
}
