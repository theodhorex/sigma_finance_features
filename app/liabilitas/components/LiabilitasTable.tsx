import { formatDate, formatRupiah, formatUsd } from "@/lib/format";
import { isOverdue } from "../lib/format";
import type { LiabilitasRow } from "@/lib/types/liabilitas";

interface Props {
  rows: LiabilitasRow[];
  periodLabel: string;
  onBayar: (row: LiabilitasRow) => void;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  LUNAS: { label: "LUNAS", cls: "bg-ok/15 text-ok" },
  SEBAGIAN: { label: "SEBAGIAN", cls: "bg-warn/15 text-warn" },
  BELUM_LUNAS: { label: "BELUM LUNAS", cls: "bg-bad/15 text-bad" },
};

function CreditCardIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  );
}

function CheckIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export default function LiabilitasTable({ rows, periodLabel, onBayar }: Props) {
  if (rows.length === 0) {
    return (
      <div
        className="card-body flex flex-col items-center justify-center py-16 text-center text-muted"
        role="status"
        aria-live="polite"
      >
        <p className="text-base font-semibold text-fg">Tidak ada data liabilitas ditemukan</p>
        <p className="mt-1 text-xs">
          Coba sesuaikan bulan, tahun, kategori, atau filter pencarian Anda.
        </p>
      </div>
    );
  }

  return (
    <div
      className="table-wrap table-wrap-y rounded-b-[var(--radius-card)]"
      tabIndex={0}
      role="region"
      aria-label={`Tabel daftar liabilitas periode ${periodLabel}`}
    >
      <table className="tbl tbl-fit">
        <colgroup>
          <col className="hidden w-[6.5rem] sm:table-column" />
          <col />
          <col className="hidden w-[7.5rem] min-[1440px]:table-column" />
          <col className="hidden w-[6.5rem] min-[1536px]:table-column" />
          <col className="hidden w-[7.5rem] min-[1440px]:table-column" />
          <col className="hidden w-[8rem] min-[1280px]:table-column" />
          <col className="hidden w-[8rem] min-[1280px]:table-column" />
          <col className="w-[6.5rem] sm:w-[8rem]" />
          <col className="hidden w-[7.5rem] sm:table-column" />
          <col className="w-[5.5rem] sm:w-[6.5rem]" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="hidden pl-5! sm:table-cell">Tanggal</th>
            <th scope="col" className="pl-5! sm:pl-3!">Nama Kewajiban</th>
            <th scope="col" className="hidden min-[1440px]:table-cell">Kategori</th>
            <th scope="col" className="hidden min-[1536px]:table-cell">Kreditor</th>
            <th scope="col" className="hidden min-[1440px]:table-cell">Jatuh Tempo</th>
            <th scope="col" className="num hidden min-[1280px]:table-cell">Pokok</th>
            <th scope="col" className="num hidden min-[1280px]:table-cell">Terbayar</th>
            <th scope="col" className="num">Sisa</th>
            <th scope="col" className="hidden text-center sm:table-cell">Status</th>
            <th scope="col" className="pr-5! text-center">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isUsd = r.mataUang.toUpperCase() === "USD";
            const st = STATUS_BADGE[r.status] ?? { label: r.status, cls: "bg-surface-2 text-muted" };
            const overdue = isOverdue(r.jatuhTempo, r.status);

            return (
              <tr key={r.id}>
                <td className="hidden pl-5! text-muted text-xs sm:table-cell">
                  {formatDate(r.tanggal)}
                </td>
                <th
                  scope="row"
                  className="truncate pl-5! text-xs font-medium text-fg max-sm:whitespace-normal max-sm:break-words sm:pl-3!"
                  title={`${r.nama}${r.catatan ? ` (${r.catatan})` : ""}`}
                >
                  <span>{r.nama}</span>
                  {r.catatan && (
                    <span className="block text-[10px] text-muted max-sm:whitespace-normal sm:truncate">{r.catatan}</span>
                  )}
                </th>
                <td className="hidden truncate text-xs text-muted min-[1440px]:table-cell" title={r.kategori}>
                  {r.kategori}
                </td>
                <td className="hidden truncate text-xs text-muted min-[1536px]:table-cell" title={r.pihakPemberi || "—"}>
                  {r.pihakPemberi || <span aria-hidden="true">—</span>}
                </td>
                <td className="hidden text-xs min-[1440px]:table-cell">
                  {r.jatuhTempo ? (
                    <div className="flex flex-col">
                      <span className={overdue ? "text-bad font-semibold" : "text-muted"}>
                        {formatDate(r.jatuhTempo)}
                      </span>
                      {overdue && (
                        <span className="text-[10px] font-bold text-bad">Lewat</span>
                      )}
                    </div>
                  ) : (
                    <span className="text-muted" aria-hidden="true">—</span>
                  )}
                </td>
                <td className="num hidden text-xs min-[1280px]:table-cell">
                  {isUsd ? (
                    <div className="flex flex-col items-end leading-tight">
                      <span className="font-semibold text-fg">{formatUsd(r.nominal)}</span>
                      <span className="text-[10px] text-muted">≈ {formatRupiah(r.nominalIdr)}</span>
                    </div>
                  ) : (
                    <span className="font-medium text-fg">{formatRupiah(r.nominal)}</span>
                  )}
                </td>
                <td className="num hidden text-xs min-[1280px]:table-cell">
                  {isUsd ? (
                    <div className="flex flex-col items-end leading-tight">
                      <span className="font-semibold text-ok">{formatUsd(r.terbayar)}</span>
                      <span className="text-[10px] text-muted">≈ {formatRupiah(r.terbayarIdr)}</span>
                    </div>
                  ) : (
                    <span className="font-medium text-ok">{formatRupiah(r.terbayar)}</span>
                  )}
                </td>
                <td className="num text-xs">
                  {isUsd ? (
                    <div className="flex flex-col items-end leading-tight">
                      <span className={`font-semibold ${r.sisa > 0 ? "text-warn" : "text-muted"}`}>
                        {formatUsd(r.sisa)}
                      </span>
                      <span className="text-[10px] text-muted">≈ {formatRupiah(r.sisaIdr)}</span>
                    </div>
                  ) : (
                    <span className={`font-medium ${r.sisa > 0 ? "text-warn" : "text-muted"}`}>
                      {formatRupiah(r.sisa)}
                    </span>
                  )}
                </td>
                <td className="hidden text-center sm:table-cell">
                  <span className={`badge ${st.cls}`}>{st.label}</span>
                </td>
                <td className="pr-5! text-center">
                  {r.status !== "LUNAS" ? (
                    <button
                      type="button"
                      onClick={() => onBayar(r)}
                      aria-label={`Bayar ${r.nama}`}
                      className="btn btn-ghost h-7 px-2 text-[11px] font-semibold text-warn border-warn/30 bg-warn/10 hover:bg-warn/20 transition-colors inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CreditCardIcon className="size-3" />
                      <span>Bayar</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ok">
                      <CheckIcon className="size-3" />
                      <span>Lunas</span>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
