import Link from "next/link";
import type { RecentUpload } from "@/lib/types/dashboard";
import { formatDateTime } from "@/lib/format";
import { Upload } from "./icons";
import { formatUploadStatus } from "./reportHelpers";
import { Card } from "./ui/Card";
import { CardHeader } from "./ui/CardHeader";
import { EmptyState } from "./ui/EmptyState";

const COLS = [
  { key: "income", label: "Pemasukan", cls: "text-ok" },
  { key: "expense", label: "Pengeluaran", cls: "text-bad" },
  { key: "asset", label: "Aset", cls: "text-info" },
  { key: "transfer", label: "Pindah Akun", cls: "text-warn" },
  { key: "liability", label: "Liabilitas", cls: "text-hot" },
] as const;

export default function RecentUploads({ items }: { items: RecentUpload[] }) {
  return (
    <Card aria-labelledby="riwayat">
      <CardHeader
        title="Riwayat Unggah Terakhir"
        titleIdentifier="riwayat"
        action={
          <Link href="/pencatatan" className="btn btn-primary">
            <Upload className="size-4" /> Unggah Baru
          </Link>
        }
      />
      {items.length === 0 ? (
        <EmptyState
          title="Belum ada unggahan"
          description="Belum ada riwayat berkas yang diunggah."
        />
      ) : (
        <div
          className="table-wrap table-wrap-y mt-2 rounded-b-[var(--radius-card)]"
          tabIndex={0}
          role="region"
          aria-label="Tabel riwayat unggah terakhir"
        >
          <table className="tbl tbl-fit">
            <colgroup>
              <col />
              {COLS.map((c) => (
                <col key={c.key} className="w-[6rem]" />
              ))}
              <col className="w-[10.5rem]" />
              <col className="w-[11.5rem]" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className="pl-5!">Berkas</th>
                {COLS.map((c) => (
                  <th key={c.key} scope="col" className={`num ${c.cls}`}>{c.label}</th>
                ))}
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
                      {formatUploadStatus(u.status)}
                    </span>
                  </td>
                  <td className="num pr-5! text-muted">{formatDateTime(u.uploadedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
