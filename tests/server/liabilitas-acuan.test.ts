import { describe, expect, it } from "vitest";
import { kunciAcuanLiabilitas } from "@/lib/server/fingerprint";
import { AKUN } from "@/lib/server/jurnal";
import { siapkanUpload, type KonteksUpload, type LiabilitasAda } from "@/lib/server/upload";
import type { AkunRef } from "@/lib/server/types";

const d = (y: number, m: number, dd: number) => new Date(Date.UTC(y, m - 1, dd));
const HU: AkunRef = { id: "hu", nama: "Hutang Usaha", kategoriNeraca: "LIABILITAS", saldoNormal: "KREDIT" };
const MODAL: AkunRef = { id: "m", nama: AKUN.MODAL, kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT" };

describe("kunciAcuanLiabilitas", () => {
  const base = { nama: "Hutang  Komponen", kategori: "Hutang Usaha", pihakPemberi: "PT A", noReferensi: "X-1" };
  it("SHA-256 heksadesimal 64 karakter, deterministik, normalisasi huruf dan spasi", () => {
    const k = kunciAcuanLiabilitas(base);
    expect(k).toMatch(/^[0-9a-f]{64}$/);
    expect(kunciAcuanLiabilitas({ ...base, nama: "hutang komponen", pihakPemberi: " pt  a " })).toBe(k);
  });
  it("berbeda bila salah satu bagian berbeda; null sama dengan kosong", () => {
    const k = kunciAcuanLiabilitas(base);
    expect(kunciAcuanLiabilitas({ ...base, noReferensi: "X-2" })).not.toBe(k);
    expect(kunciAcuanLiabilitas({ ...base, pihakPemberi: null })).toBe(kunciAcuanLiabilitas({ ...base, pihakPemberi: "" }));
  });
});

describe("siapkanUpload LIABILITAS sebagai acuan", () => {
  const db = new Map<string, LiabilitasAda>();
  const ctx = (): KonteksUpload => ({
    rules: [], akunByNama: new Map([[HU.nama, HU], [MODAL.nama, MODAL]]), usdRate: 16000, sekarang: d(2026, 10, 20),
    fingerprintAda: async () => new Set(), kodeAsetAda: async () => new Set(),
    liabilitasAda: async (kunci) => new Map(kunci.filter((k) => db.has(k)).map((k) => [k, db.get(k) as LiabilitasAda])),
  });
  const HEAD = "Tanggal,Nama,Kategori,Pihak Pemberi,No Referensi,Jatuh Tempo,Nominal,Terbayar,Catatan\n";
  const baris = (jt = "30/11/2026", terbayar = 0, nominal = 10000, ref = "R1") => `01/10/2026,Hutang A,Hutang Usaha,PT A,${ref},${jt},${nominal},${terbayar},cat\n`;
  const csv = (...b: string[]) => Buffer.from(HEAD + b.join(""));
  const simpan = (h: Awaited<ReturnType<typeof siapkanUpload>>) => {
    for (const r of h.rows) {
      db.set(r.data.kunciAcuan as string, { id: r.id, nominal: r.data.nominal as number, terbayar: r.data.terbayar as number, jatuhTempo: r.data.jatuhTempo as Date | null, bungaPersen: null, catatan: r.data.catatan as string | null });
    }
    for (const u of h.pembaruanLiabilitas) Object.assign(db.get([...db.keys()].find((k) => db.get(k)?.id === u.id) as string) as LiabilitasAda, u.data);
  };
  const saldoHutang = (h: Awaited<ReturnType<typeof siapkanUpload>>) =>
    h.rows.flatMap((r) => r.groups).flatMap((g) => g.lines).filter((l) => l.akun === HU.nama).reduce((s, l) => s + l.nominal, 0);

  it("unggah dua kali: kedua tidak menambah hutang, tanpaPerubahan = jumlah baris", async () => {
    db.clear();
    const f = csv(baris(), baris("30/11/2026", 0, 5000, "R2"));
    const a = await siapkanUpload("LIABILITAS", f, ctx());
    expect(a.rows).toHaveLength(2);
    expect(saldoHutang(a)).toBe(15000);
    for (const g of a.rows.flatMap((r) => r.groups)) {
      const t = (p: string) => g.lines.filter((l) => l.posisi === p).reduce((s, l) => s + l.nominal, 0);
      expect(t("DEBIT")).toBe(t("KREDIT"));
    }
    simpan(a);
    const b = await siapkanUpload("LIABILITAS", f, ctx());
    expect(b.rows).toHaveLength(0);
    expect(b.rows.flatMap((r) => r.groups)).toHaveLength(0);
    expect(b).toMatchObject({ tanpaPerubahan: 2, diperbarui: 0, peringatan: [], errors: [] });
  });
  it("jatuh tempo berbeda: diperbarui 1, tanpa jurnal baru, hanya data bukan uang", async () => {
    db.clear();
    simpan(await siapkanUpload("LIABILITAS", csv(baris()), ctx()));
    const h = await siapkanUpload("LIABILITAS", csv(baris("31/12/2026")), ctx());
    expect(h).toMatchObject({ diperbarui: 1, tanpaPerubahan: 0 });
    expect(h.rows).toHaveLength(0);
    expect(h.pembaruanLiabilitas[0].data).toEqual({ jatuhTempo: d(2026, 12, 31) });
  });
  it("nominal atau terbayar berbeda: peringatan, tidak ada perubahan uang", async () => {
    db.clear();
    simpan(await siapkanUpload("LIABILITAS", csv(baris("30/11/2026", 6000)), ctx()));
    const h = await siapkanUpload("LIABILITAS", csv(baris("30/11/2026", 4000, 12000)), ctx());
    expect(h.peringatan).toHaveLength(2);
    expect(h.peringatan[0]).toMatchObject({ baris: 2 });
    expect(h.peringatan[0].pesan).toContain("Hutang A");
    expect(h.peringatan[1].pesan).toMatch(/Terbayar di file Rp 4\.000, di sistem Rp 6\.000 \(tidak diubah/);
    expect(h.errors).toEqual([]);
    expect(h.tanpaPerubahan).toBe(1);
    expect(h.pembaruanLiabilitas).toEqual([]);
    expect(h.rows).toHaveLength(0);
  });
  it("baris ganda dalam satu file: baris kedua galat", async () => {
    db.clear();
    const h = await siapkanUpload("LIABILITAS", csv(baris(), baris("31/12/2026")), ctx());
    expect(h.rows).toHaveLength(1);
    expect(h.errors).toEqual([{ baris: 3, pesan: "Baris ganda di file" }]);
  });
  it("baris baru memuat kunciAcuan", async () => {
    db.clear();
    const h = await siapkanUpload("LIABILITAS", csv(baris()), ctx());
    expect(h.rows[0].data.kunciAcuan).toBe(kunciAcuanLiabilitas({ nama: "Hutang A", kategori: "Hutang Usaha", pihakPemberi: "PT A", noReferensi: "R1" }));
  });
});
