import { connection } from "next/server";
import { getUploadHistory } from "@/lib/server/upload-history";
import { formatDateTime } from "@/lib/format";
import { UPLOAD_TYPES, formatUploadMeta } from "@/app/pencatatan/upload-helpers";
import { formatUploadStatus } from "@/app/components/reportHelpers";

const STATUS_STYLE: Record<string, string> = {
  PROCESSED: "bg-ok/15 text-ok",
  FAILED: "bg-bad/15 text-bad",
  PENDING: "bg-warn/15 text-warn",
};

export default async function UploadHistory() {
  await connection();
  const items = await getUploadHistory(20);
  return (
    <section aria-labelledby="riwayat-unggah" className="card">
      <div className="card-head"><h2 id="riwayat-unggah" className="card-title">Riwayat Unggah</h2></div>
      {items.length === 0 ? (
        <p className="card-body text-sm text-muted" role="status">Belum ada unggahan.</p>
      ) : (
        <>
        <p className="scroll-hint hidden sm:block">Geser tabel ke samping untuk melihat semua kolom →</p>
        <div className="table-wrap mt-2 rounded-b-[var(--radius-card)]" tabIndex={0} role="region" aria-label="Tabel riwayat unggah">
          <table className="tbl w-full sm:min-w-[720px]">
            <caption className="sr-only">20 unggahan terbaru</caption>
            <thead>
              <tr>
                <th scope="col" className="pl-4! sm:pl-5!">Berkas</th>
                <th scope="col" className="hidden sm:table-cell">Tipe</th>
                <th scope="col" className="text-right sm:text-left pr-4! sm:pr-0">Status</th>
                <th scope="col" className="num hidden sm:table-cell">Total</th>
                <th scope="col" className="num hidden sm:table-cell">Tersimpan</th>
                <th scope="col" className="num hidden sm:table-cell">Gagal</th>
                <th scope="col" className="num pr-5! hidden sm:table-cell">Waktu</th>
              </tr>
            </thead>
            <tbody>
              {items.map((u) => {
                const statusLabel = formatUploadStatus(u.status);
                const statusCls = STATUS_STYLE[u.status] ?? "bg-surface-2 text-muted";
                const tipeLabel = UPLOAD_TYPES.find((t) => t.value === u.type)?.label ?? u.type;
                const waktuFormatted = formatDateTime(u.createdAt);
                const secondaryMeta = formatUploadMeta(
                  tipeLabel,
                  waktuFormatted,
                  u.totalRows,
                  u.successRows,
                  u.failedRows
                );

                return (
                  <tr key={u.id}>
                    <th
                      scope="row"
                      className="max-w-[200px] sm:max-w-[240px] truncate pl-4! sm:pl-5! text-xs font-medium text-fg"
                      title={u.filename}
                    >
                      <span className="block truncate">{u.filename}</span>
                      <span className="block truncate text-[10px] font-normal text-muted sm:hidden mt-0.5">
                        {secondaryMeta}
                      </span>
                    </th>
                    <td className="hidden sm:table-cell text-xs">{tipeLabel}</td>
                    <td className="text-right pr-4! sm:text-left sm:pr-0">
                      <span className={`badge text-[10px] sm:text-xs ${statusCls}`}>{statusLabel}</span>
                    </td>
                    <td className="num hidden sm:table-cell text-xs">{u.totalRows.toLocaleString("id-ID")}</td>
                    <td className="num hidden sm:table-cell text-xs">{u.successRows.toLocaleString("id-ID")}</td>
                    <td className={`num hidden sm:table-cell text-xs ${u.failedRows ? "text-bad" : "text-muted"}`}>
                      {u.failedRows.toLocaleString("id-ID")}
                    </td>
                    <td className="num pr-5! hidden sm:table-cell text-xs text-muted">{waktuFormatted}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
    </section>
  );
}
