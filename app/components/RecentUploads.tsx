import type { RecentUpload } from "@/lib/types/dashboard";
import { formatDateTime } from "@/lib/format";
import { Upload } from "./icons";

const COLS = [
  { key: "income", label: "Pemasukan", cls: "text-ok" },
  { key: "expense", label: "Pengeluaran", cls: "text-bad" },
  { key: "asset", label: "Aset", cls: "text-info" },
  { key: "transfer", label: "Pindah Akun", cls: "text-warn" },
  { key: "liability", label: "Liabilitas", cls: "text-hot" },
] as const;

export default function RecentUploads({ items }: { items: RecentUpload[] }) {
  return (
    <section aria-labelledby="riwayat" className="card">
      <div className="card-head">
        <h2 id="riwayat" className="card-title">Riwayat Upload Terakhir</h2>
        {/* TODO: hubungkan ke halaman/aksi upload */}
        <button type="button" className="btn btn-primary">
          <Upload className="size-4" /> Upload Baru
        </button>
      </div>
      {items.length === 0 ? (
        <p role="status" className="card-body text-sm text-muted">Belum ada upload.</p>
      ) : (
        <>
          <div className="table-wrap table-wrap-y mt-2 rounded-b-[var(--radius-card)]" tabIndex={0} role="region" aria-label="Tabel riwayat upload terakhir">
            <table className="tbl tbl-fit">
              <colgroup>
                <col />
                {COLS.map((c) => <col key={c.key} className="w-[6.5rem]" />)}
                <col className="w-[7rem]" />
                <col className="w-[9.5rem]" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col" className="pl-5!">File</th>
                  {COLS.map((c) => <th key={c.key} scope="col" className={`num ${c.cls}`}>{c.label}</th>)}
                  <th scope="col">Status</th>
                  <th scope="col" className="num pr-5!">Waktu</th>
                </tr>
              </thead>
              <tbody>
                {items.map((u) => (
                  <tr key={u.id}>
                    <th scope="row" className="truncate pl-5!" title={u.fileName}>{u.fileName}</th>
                    {COLS.map((c) => {
                      const n = u.rows[c.key];
                      return (
                        <td key={c.key} className={`num ${n ? `${c.cls} font-medium` : "text-muted"}`}>
                          {n ? `${n} baris` : <><span aria-hidden="true">—</span><span className="sr-only">kosong</span></>}
                        </td>
                      );
                    })}
                    <td>
                      <span className={`badge ${u.status === "PROCESSED" ? "bg-ok/15 text-ok" : "bg-bad/15 text-bad"}`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="num pr-5! text-muted">{formatDateTime(u.uploadedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
