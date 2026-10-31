"use client";

import { useEffect, useState } from "react";
import type { UploadDetail } from "@/lib/types/upload-detail";
import { formatDateTime } from "@/lib/format";
import { formatUploadStatus } from "./reportHelpers";
import { Close } from "./icons";
import { ModalDialog } from "./ui/ModalDialog";

type Muat = { id: string; detail: UploadDetail | null; galat: string | null };

/** Dialog isi unggahan: baris-baris yang tersimpan dari satu berkas, per tipe, plus galat per baris. */
export function UploadDetailDialog({ uploadId, namaBerkas, onClose }: { uploadId: string | null; namaBerkas: string; onClose: () => void }) {
  const [hasil, setHasil] = useState<Muat | null>(null);

  useEffect(() => {
    if (!uploadId) return;
    let abaikan = false;
    fetch(`/api/upload/${encodeURIComponent(uploadId)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data && typeof data.error === "string" ? data.error : `Gagal memuat detail (HTTP ${res.status}).`);
        return data as UploadDetail;
      })
      .then((detail) => { if (!abaikan) setHasil({ id: uploadId, detail, galat: null }); })
      .catch((e) => { if (!abaikan) setHasil({ id: uploadId, detail: null, galat: e instanceof Error ? e.message : "Terjadi kesalahan." }); });
    return () => { abaikan = true; };
  }, [uploadId]);

  const memuat = !hasil || hasil.id !== uploadId;
  const detail = !memuat ? hasil.detail : null;

  return (
    <ModalDialog isOpen={uploadId !== null} onClose={onClose} titleIdentifier="detail-unggah-judul" maximumWidthClassName="max-w-5xl">
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h3 id="detail-unggah-judul" className="truncate text-sm font-semibold text-fg" title={namaBerkas}>Detail unggahan: {namaBerkas}</h3>
          {detail && (
            <p className="mt-0.5 text-xs text-muted">
              {formatDateTime(detail.createdAt)} · {formatUploadStatus(detail.status)} · {detail.successRows.toLocaleString("id-ID")} baris tersimpan
              {detail.failedRows > 0 && <>, <span className="text-bad">{detail.failedRows.toLocaleString("id-ID")} gagal</span></>}
            </p>
          )}
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup" className="grid size-8 shrink-0 place-items-center rounded-[10px] text-muted hover:bg-surface-2 hover:text-fg">
          <Close className="size-4" />
        </button>
      </div>

      <div className="max-h-[70vh] space-y-5 overflow-y-auto p-5">
        {memuat ? (
          <p role="status" className="py-10 text-center text-xs text-muted">Memuat isi unggahan…</p>
        ) : hasil.galat ? (
          <p role="alert" className="rounded-[10px] border border-bad/20 bg-bad/10 p-3 text-xs text-bad">{hasil.galat}</p>
        ) : detail && detail.sections.length === 0 && detail.errors.length === 0 ? (
          <p className="py-10 text-center text-xs text-muted">Tidak ada baris yang tersimpan dari unggahan ini.</p>
        ) : detail && (
          <>
            {detail.sections.map((s) => (
              <section key={s.key} aria-labelledby={`bagian-${s.key}`}>
                <h4 id={`bagian-${s.key}`} className="mb-2 text-xs font-semibold text-fg">
                  {s.label} <span className="font-normal text-muted">({s.total.toLocaleString("id-ID")} baris{s.rows.length < s.total ? `, ${s.rows.length.toLocaleString("id-ID")} pertama ditampilkan` : ""})</span>
                </h4>
                <div className="table-wrap table-wrap-y max-h-none! rounded-[10px] border border-line" tabIndex={0} role="region" aria-label={`Baris ${s.label}`}>
                  <table className="tbl">
                    <thead>
                      <tr>
                        {s.columns.map((c) => <th key={c.key} scope="col" className={c.numeric ? "num" : undefined}>{c.label}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {s.rows.map((r, i) => (
                        <tr key={i}>
                          {s.columns.map((c) => (
                            <td key={c.key} className={`whitespace-normal! break-words text-xs ${c.numeric ? "num" : ""}`}>{r[c.key] || <span className="text-muted" aria-hidden="true">—</span>}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
            {detail.errors.length > 0 && (
              <section aria-labelledby="bagian-galat">
                <h4 id="bagian-galat" className="mb-2 text-xs font-semibold text-bad">Baris yang gagal ({detail.errors.length.toLocaleString("id-ID")})</h4>
                <ul className="space-y-1 rounded-[10px] border border-bad/20 bg-bad/5 p-3 text-xs text-fg">
                  {detail.errors.map((e, i) => (
                    <li key={i}><span className="font-medium text-bad">Baris {e.baris}:</span> {e.pesan}</li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </ModalDialog>
  );
}
