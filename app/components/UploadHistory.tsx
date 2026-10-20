import { connection } from "next/server";
import { getUploadHistory } from "@/lib/server/upload-history";
import { formatDateTime } from "@/lib/format";
import { UPLOAD_TYPES } from "@/app/pencatatan/upload-helpers";

const STATUS: Record<string, { label: string; cls: string }> = {
  PROCESSED: { label: "BERHASIL", cls: "bg-ok/15 text-ok" },
  FAILED: { label: "GAGAL", cls: "bg-bad/15 text-bad" },
  PENDING: { label: "MENUNGGU", cls: "bg-warn/15 text-warn" },
};

export default async function UploadHistory() {
  await connection();
  const items = await getUploadHistory(20);
  return (
    <section aria-labelledby="riwayat-upload" className="card">
      <div className="card-head"><h2 id="riwayat-upload" className="card-title">Riwayat Upload</h2></div>
      {items.length === 0 ? (
        <p className="card-body text-sm text-muted" role="status">Belum ada upload.</p>
      ) : (
        <>
        <p className="scroll-hint">Geser tabel ke samping untuk melihat semua kolom →</p>
        <div className="table-wrap mt-2 rounded-b-[var(--radius-card)]" tabIndex={0} role="region" aria-label="Tabel riwayat upload">
          <table className="tbl min-w-[720px]">
            <caption className="sr-only">20 upload terbaru</caption>
            <thead>
              <tr>
                <th scope="col" className="pl-5!">File</th>
                <th scope="col">Tipe</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">Total</th>
                <th scope="col" className="num">Tersimpan</th>
                <th scope="col" className="num">Gagal</th>
                <th scope="col" className="num pr-5!">Waktu</th>
              </tr>
            </thead>
            <tbody>
              {items.map((u) => {
                const st = STATUS[u.status] ?? STATUS.PENDING;
                return (
                  <tr key={u.id}>
                    <th scope="row" className="max-w-[240px] truncate pl-5!" title={u.filename}>{u.filename}</th>
                    <td>{UPLOAD_TYPES.find((t) => t.value === u.type)?.label ?? u.type}</td>
                    <td><span className={`badge ${st.cls}`}>{st.label}</span></td>
                    <td className="num">{u.totalRows.toLocaleString("id-ID")}</td>
                    <td className="num">{u.successRows.toLocaleString("id-ID")}</td>
                    <td className={`num ${u.failedRows ? "text-bad" : "text-muted"}`}>{u.failedRows.toLocaleString("id-ID")}</td>
                    <td className="num pr-5! text-muted">{formatDateTime(u.createdAt)}</td>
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
