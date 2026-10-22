"use client";

import { notifyChartRefresh } from "@/lib/chart-refresh";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Upload } from "./icons";
import {
  ACUAN_HINT, UPLOAD_TYPES, acuanCards, buildTemplateCsv, isAcuanType, normalizeAcuan, validateFile,
  type RingkasanAcuan, type TipeUpload,
} from "@/app/pencatatan/upload-helpers";
import { Select } from "@/app/components/ui/Select";

interface Galat { baris: number; pesan: string }
interface Preview {
  type: TipeUpload; totalRows: number; validRows: number; failedRows: number; duplicateRows: number; categorizedRows: number;
  errors: Galat[]; duplicates: Galat[]; sample: Record<string, unknown>[]; jurnalGrup: number;
  acuan: RingkasanAcuan;
}
interface Hasil {
  ok: boolean; saved: boolean; message: string;
  successRows: number; failedRows: number; duplicateRows: number; totalRows: number;
  errors: Galat[]; duplicates: Galat[];
  acuan: RingkasanAcuan;
}

const STEPS = ["Pilih berkas", "Pratinjau", "Hasil"];
const btnPrimary = "btn btn-primary";
const btnGhost = "btn btn-ghost";

function isGalatList(v: unknown): v is Galat[] {
  return Array.isArray(v) && v.every((x) => x && typeof x === "object" && typeof (x as Galat).baris === "number" && typeof (x as Galat).pesan === "string");
}
const list = (v: unknown): Galat[] => (isGalatList(v) ? v : []);
const num = (v: unknown) => (typeof v === "number" ? v : 0);

/** Panggil /api/upload; kembalikan [status, body]; tidak pernah melempar. */
async function kirim(file: File, type: TipeUpload, mode: "preview" | "save"): Promise<{ status: number; body: Record<string, unknown> }> {
  const fd = new FormData();
  fd.set("file", file);
  fd.set("type", type);
  fd.set("mode", mode);
  try {
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    let body: Record<string, unknown> = {};
    try { body = (await res.json()) as Record<string, unknown>; } catch { /* bukan JSON */ }
    return { status: res.status, body };
  } catch {
    return { status: 0, body: { error: "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi." } };
  }
}
function pesanGalat(status: number, body: Record<string, unknown>): string {
  if (typeof body.error === "string") return body.error;
  return status >= 500 || status === 0 ? "Terjadi kesalahan pada server. Coba lagi." : "Permintaan ditolak oleh server.";
}

/** Tampilan sel aman: selalu teks (React meng-escape), tidak pernah HTML. */
function sel(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "number") return Number.isInteger(v) ? v.toLocaleString("id-ID") : String(v);
  if (typeof v === "string") return /^\d{4}-\d{2}-\d{2}T00:00:00(\.000)?Z$/.test(v) ? v.slice(0, 10).split("-").reverse().join("/") : v;
  if (typeof v === "boolean") return v ? "Ya" : "Tidak";
  const s = JSON.stringify(v);
  return s.length > 80 ? `${s.slice(0, 80)}…` : s;
}

const TONE = { ok: "text-ok", info: "text-info", "": "" } as const; // kelas literal agar terdeteksi Tailwind

function CompactStat({ label, value, cls = "" }: { label: string; value: number; cls?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-[var(--radius-ctl)] border border-line bg-surface-2/60 px-3 py-1.5 text-xs">
      <dt className="text-muted">{label}:</dt>
      <dd className={`font-bold tabular-nums ${cls}`}>{value.toLocaleString("id-ID")}</dd>
    </div>
  );
}

/** Kotak peringatan (warna peringatan, bukan galat); dilipat bila lebih dari 5 baris. */
function PeringatanBox({ items }: { items: Galat[] }) {
  if (items.length === 0) return null;
  const body = (
    <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto text-sm">
      {items.map((e, i) => (
        <li key={`${e.baris}-${i}`} className="break-words"><span className="font-semibold">Baris {e.baris}:</span> <span>{e.pesan}</span></li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Perlu diperiksa" className="mt-5 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2.5">
      {items.length > 5 ? (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-warn">Perlu diperiksa ({items.length})</summary>
          {body}
        </details>
      ) : (
        <>
          <h4 className="text-sm font-semibold text-warn">Perlu diperiksa ({items.length})</h4>
          {body}
        </>
      )}
    </section>
  );
}

function IssueList({ title, items, cls }: { title: string; items: Galat[]; cls: string }) {
  if (items.length === 0) return null;
  return (
    <section aria-label={title} className="mt-5">
      <h4 className={`text-sm font-semibold ${cls}`}>{title} ({items.length}{items.length >= 100 ? "+" : ""})</h4>
      <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto rounded-lg border border-line bg-surface-2/60 p-3 text-sm">
        {items.map((e, i) => (
          <li key={`${e.baris}-${i}`}><span className="font-semibold">Baris {e.baris}:</span> <span className="text-muted">{e.pesan}</span></li>
        ))}
      </ul>
    </section>
  );
}

export default function UploadWizard() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [type, setType] = useState<TipeUpload>("PEMASUKAN");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"preview" | "save" | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [dragging, setDragging] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typeInfo = UPLOAD_TYPES.find((t) => t.value === type)!;

  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; } // jangan curi fokus saat halaman dibuka
    headingRef.current?.focus();
  }, [step]);

  function pilih(f: File | null | undefined) {
    if (!f) return;
    const msg = validateFile(f);
    if (msg) { setFile(null); setError(msg); return; }
    setError(null);
    setFile(f);
  }

  function ulang() {
    setStep(1); setFile(null); setPreview(null); setHasil(null); setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function unduhTemplate() {
    const blob = new Blob([buildTemplateCsv(type)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `template-${type.toLowerCase().replace(/_/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function lihatPratinjau() {
    if (!file || busy) return;
    setBusy("preview"); setError(null);
    const { status, body } = await kirim(file, type, "preview");
    setBusy(null);
    if (status !== 200) { setError(pesanGalat(status, body)); return; }
    setPreview({
      type, totalRows: num(body.totalRows), validRows: num(body.validRows), failedRows: num(body.failedRows),
      duplicateRows: num(body.duplicateRows), categorizedRows: num(body.categorizedRows),
      errors: list(body.errors), duplicates: list(body.duplicates), jurnalGrup: num(body.jurnalGrup),
      acuan: normalizeAcuan(body),
      sample: Array.isArray(body.sample) ? (body.sample.filter((r) => r && typeof r === "object") as Record<string, unknown>[]) : [],
    });
    setStep(2);
  }

  async function simpan() {
    if (!file || !preview || busy || preview.validRows === 0) return;
    setBusy("save"); setError(null);
    const { status, body } = await kirim(file, preview.type, "save");
    setBusy(null);
    if (status === 0 || (status >= 400 && status !== 422)) { setError(pesanGalat(status, body)); return; }
    const saved = status === 201 && body.saved !== false;
    setHasil({
      ok: saved, saved: body.saved !== false,
      message: typeof body.message === "string" ? body.message
        : saved ? "Data berhasil disimpan." : "Tidak ada data yang tersimpan. Perbaiki berkas lalu unggah ulang.",
      successRows: num(body.successRows), failedRows: num(body.failedRows ?? preview.failedRows),
      duplicateRows: num(body.duplicateRows ?? preview.duplicateRows), totalRows: num(body.totalRows ?? preview.totalRows),
      errors: list(body.errors), duplicates: list(body.duplicates),
      acuan: normalizeAcuan(body),
    });
    setStep(3);
    if (saved) notifyChartRefresh(); // segarkan grafik dashboard (tab lain) segera
    router.refresh(); // riwayat upload ikut diperbarui (batch gagal juga tercatat)
  }

  const cols = preview?.sample[0] ? Object.keys(preview.sample[0]).filter((k) => k !== "id" && k !== "fingerprint") : [];

  return (
    <section aria-labelledby="wizard-title" className="card">
      <div className="card-head">
        <h2 id="wizard-title" className="card-title">Pencatatan Data</h2>
        <ol className="flex flex-wrap gap-2 text-xs" aria-label="Langkah">
          {STEPS.map((s, i) => (
            <li
              key={s}
              aria-current={step === i + 1 ? "step" : undefined}
              className={`rounded-[var(--radius-ctl)] px-2.5 py-0.5 font-semibold ${
                step === i + 1
                  ? "bg-pill text-pill-fg"
                  : step > i + 1
                  ? "border border-ok/40 text-ok"
                  : "border border-line text-muted"
              }`}
            >
              {i + 1}. {s}
            </li>
          ))}
        </ol>
      </div>
      <div className="card-body">

      <p role="status" aria-live="polite" className="sr-only">
        {busy === "preview" ? "Membaca berkas…" : busy === "save" ? "Menyimpan data…" : ""}
      </p>
      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-bad/40 bg-bad/10 px-3 py-2.5 text-sm text-bad">{error}</p>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <h3 ref={headingRef} tabIndex={-1} className="text-base font-semibold outline-none">
            Langkah 1: pilih tipe data dan berkas
          </h3>

          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:max-w-xs">
              <label htmlFor="tipe" className="block text-xs sm:text-sm font-medium">Tipe data</label>
              <Select
                id="tipe"
                value={type}
                onChange={(e) => setType(e.target.value as TipeUpload)}
                aria-describedby={isAcuanType(type) ? "acuan-hint" : undefined}
                className="field mt-1.5"
              >
                {UPLOAD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </Select>
            </div>

            <button type="button" onClick={unduhTemplate} className={`${btnGhost} min-h-[2.5rem]`}>
              <Download className="size-4" /> Unduh templat CSV
            </button>
          </div>

          <details className="rounded-lg border border-line bg-surface-2/40 p-3 text-xs sm:text-sm">
            <summary className="cursor-pointer font-medium text-fg select-none">
              Petunjuk kolom
            </summary>
            <div className="mt-2 text-xs sm:text-sm space-y-1">
              <p className="font-medium">Kolom yang diperlukan ({typeInfo.label}), pada baris pertama:</p>
              <p className="text-muted">{typeInfo.kolom.join(", ")}</p>
            </div>
          </details>

          {isAcuanType(type) && (
            <p id="acuan-hint" className="max-w-prose text-[13px] text-muted">{ACUAN_HINT}</p>
          )}

          <label
            htmlFor="berkas"
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); pilih(e.dataTransfer.files[0]); }}
            className={`flex cursor-pointer flex-col sm:flex-row items-center gap-3 sm:gap-4 rounded-xl border-2 border-dashed px-4 py-4 text-center sm:text-left text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)] ${dragging ? "border-violet bg-violet/10" : "border-line hover:border-violet/60 hover:bg-surface-2"}`}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted">
              <Upload className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block font-medium">Seret berkas ke sini atau tekan untuk memilih</span>
              <span className="block text-[13px] text-muted mt-0.5">.csv, .xlsx, .xls — maksimum 10 MB</span>
            </div>
            <input
              ref={inputRef}
              id="berkas"
              type="file"
              accept=".csv,.xlsx,.xls"
              className="sr-only"
              onChange={(e) => pilih(e.target.files?.[0])}
            />
          </label>

          {file && (
            <p className="text-sm">
              Berkas terpilih: <span className="font-semibold break-all">{file.name}</span>{" "}
              <span className="text-muted">({(file.size / 1024).toFixed(1)} KB)</span>
            </p>
          )}

          {/* Sticky action bar */}
          <div className="sticky bottom-0 z-10 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 px-4 sm:px-6 py-3 bg-surface/95 backdrop-blur-xs border-t border-line flex flex-wrap items-center gap-3 rounded-b-[var(--radius-card)]">
            <button
              type="button"
              onClick={lihatPratinjau}
              disabled={!file || busy !== null}
              className={btnPrimary}
            >
              {busy === "preview" ? "Membaca berkas…" : "Lihat pratinjau"}
            </button>
          </div>
        </div>
      )}

      {step === 2 && preview && (
        <div>
          <h3 ref={headingRef} tabIndex={-1} className="text-base font-semibold break-words outline-none">
            Langkah 2: pratinjau {UPLOAD_TYPES.find((t) => t.value === preview.type)?.label} — {file?.name}
          </h3>
          <p className="mt-1 text-[13px] text-muted">Belum ada data yang disimpan. Periksa hasil di bawah, lalu tekan Simpan.</p>

          <dl className="mt-4 flex flex-wrap gap-2" aria-label="Ringkasan pratinjau data">
            <CompactStat label="Total baris" value={preview.totalRows} />
            <CompactStat label="Valid" value={preview.validRows} cls="text-ok" />
            <CompactStat label="Error" value={preview.failedRows} cls={preview.failedRows ? "text-bad" : ""} />
            <CompactStat label="Duplikat" value={preview.duplicateRows} cls={preview.duplicateRows ? "text-warn" : ""} />
            <CompactStat label="Terkategori otomatis" value={preview.categorizedRows} cls="text-info" />
            {acuanCards(preview.validRows, preview.acuan).map((c) => (
              <CompactStat key={c.label} label={c.label} value={c.value} cls={TONE[c.tone]} />
            ))}
          </dl>

          <PeringatanBox items={preview.acuan.peringatan} />

          <h4 className="mt-6 text-sm font-semibold">Contoh baris valid ({preview.sample.length} pertama)</h4>
          {preview.sample.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Tidak ada baris valid untuk ditampilkan.</p>
          ) : (
            <>
            <p className="scroll-hint px-0!">Geser tabel ke samping untuk melihat semua kolom →</p>
            <div className="table-wrap mt-2 rounded-lg border border-line" tabIndex={0} role="region" aria-label="Contoh baris pratinjau">
              <table className="tbl min-w-[640px]">
                <caption className="sr-only">Contoh baris hasil baca berkas</caption>
                <thead>
                  <tr>
                    {cols.map((c) => <th key={c} scope="col">{c}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {preview.sample.map((r, i) => (
                    <tr key={i}>
                      {cols.map((c) => <td key={c} className="max-w-[220px] truncate" title={sel(r[c])}>{sel(r[c])}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
          {preview.jurnalGrup > 0 && <p className="mt-2 text-[13px] text-muted">Akan membuat {preview.jurnalGrup.toLocaleString("id-ID")} grup jurnal.</p>}

          <IssueList title="Baris error" items={preview.errors} cls="text-bad" />
          <IssueList title="Baris duplikat (dilewati)" items={preview.duplicates} cls="text-warn" />

          {/* Sticky action bar */}
          <div className="sticky bottom-0 z-10 mt-6 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 px-4 sm:px-6 py-3 bg-surface/95 backdrop-blur-xs border-t border-line flex flex-wrap items-center justify-between gap-3 rounded-b-[var(--radius-card)]">
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={simpan} disabled={preview.validRows === 0 || busy !== null} className={btnPrimary}>
                {busy === "save" ? "Menyimpan…" : `Simpan ${preview.validRows.toLocaleString("id-ID")} baris`}
              </button>
              <button type="button" onClick={ulang} disabled={busy !== null} className={btnGhost}>Ganti berkas</button>
            </div>
            {preview.validRows === 0 && (
              <p className="text-xs text-muted">Tidak ada baris valid, jadi tombol Simpan dinonaktifkan.</p>
            )}
          </div>
        </div>
      )}

      {step === 3 && hasil && (
        <div>
          <h3 ref={headingRef} tabIndex={-1} className={`text-base font-semibold outline-none ${hasil.ok ? "text-ok" : "text-bad"}`}>
            Langkah 3: {hasil.ok ? "berhasil disimpan" : hasil.saved ? "gagal disimpan" : "tidak ada yang disimpan"}
          </h3>
          <p className="mt-2 text-sm">{hasil.message}</p>
          <dl className="mt-4 flex flex-wrap gap-2" aria-label="Ringkasan hasil simpan data">
            <CompactStat label="Tersimpan" value={hasil.successRows} cls="text-ok" />
            <CompactStat label="Error" value={hasil.failedRows} cls={hasil.failedRows ? "text-bad" : ""} />
            <CompactStat label="Duplikat dilewati" value={hasil.duplicateRows} cls={hasil.duplicateRows ? "text-warn" : ""} />
            <CompactStat label="Total baris" value={hasil.totalRows} />
            {acuanCards(hasil.successRows, hasil.acuan).map((c) => (
              <CompactStat key={c.label} label={c.label} value={c.value} cls={TONE[c.tone]} />
            ))}
          </dl>
          <PeringatanBox items={hasil.acuan.peringatan} />
          <IssueList title="Baris error" items={hasil.errors} cls="text-bad" />
          <IssueList title="Baris duplikat (dilewati)" items={hasil.duplicates} cls="text-warn" />

          {/* Sticky action bar */}
          <div className="sticky bottom-0 z-10 mt-6 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 px-4 sm:px-6 py-3 bg-surface/95 backdrop-blur-xs border-t border-line flex flex-wrap items-center gap-3 rounded-b-[var(--radius-card)]">
            <Link href="/" className={btnPrimary}>Lihat dashboard</Link>
            <button type="button" onClick={ulang} className={btnGhost}>Unggah berkas lain</button>
          </div>
        </div>
      )}
      </div>
    </section>
  );
}
