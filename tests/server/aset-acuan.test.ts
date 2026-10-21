import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AKUN } from "@/lib/server/jurnal";
import type { AsetAda } from "@/lib/server/aset-acuan";
import { siapkanUpload, type HasilSiap, type KonteksUpload } from "@/lib/server/upload";
import type { AkunRef } from "@/lib/server/types";

const d = (y: number, m: number, dd: number) => new Date(Date.UTC(y, m - 1, dd));
const ASET_TETAP: AkunRef = { id: "at", nama: AKUN.ASET_TETAP, kategoriNeraca: "ASET", saldoNormal: "DEBIT" };
const AKUMULASI: AkunRef = { id: "ak", nama: AKUN.AKUMULASI, kategoriNeraca: "ASET", saldoNormal: "KREDIT" };
const MODAL: AkunRef = { id: "m", nama: AKUN.MODAL, kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT" };

const HEAD = "Nama Aset,Kode,Harga Beli,Tahun Pembelian,Umur Ekonomis (Tahun),Nilai Residu,Lokasi\n";
const csv = (...b: string[]) => Buffer.from(HEAD + b.join(""));
const baris = (nama: string, kode = "", harga = 1000000, tgl = "10/10/2026", umur = "4", residu = "100000", lokasi = "") =>
  `${nama},${kode},${harga},${tgl},${umur},${residu},${lokasi}\n`;

type Hasil = HasilSiap;
const saldoAsetTetap = (...hs: Hasil[]) =>
  hs.flatMap((h) => h.rows.flatMap((r) => r.groups)).flatMap((g) => g.lines).filter((l) => l.akun === ASET_TETAP.nama)
    .reduce((s, l) => s + (l.posisi === "DEBIT" ? l.nominal : -l.nominal), 0);

/** Database tiruan: menyimpan baris baru dan menerapkan pembaruan seperti simpanUpload. */
function buatDb() {
  const asets: AsetAda[] = [];
  const history: { asetId: string; changes: unknown }[] = [];
  let n = 0;
  const ctx = (): KonteksUpload => ({
    rules: [], akunByNama: new Map([[ASET_TETAP.nama, ASET_TETAP], [AKUMULASI.nama, AKUMULASI], [MODAL.nama, MODAL]]),
    usdRate: 16000, sekarang: d(2026, 10, 20),
    fingerprintAda: async () => new Set(),
    kodeAsetAda: async (kode) => new Set(asets.filter((a) => a.kode !== null && kode.includes(a.kode)).map((a) => a.kode as string)),
    asetAda: async () => asets.map((a) => ({ ...a })),
  });
  const simpan = (h: Hasil) => {
    for (const r of h.rows) {
      const x = r.data as Record<string, never>;
      asets.push({ id: r.id, namaAset: x.namaAset, kode: x.kode ?? null, noSeri: x.noSeri ?? null, spesifikasi: x.spesifikasi ?? null,
        lokasi: x.lokasi ?? null, supplier: x.supplier ?? null, keterangan: x.keterangan ?? null, imageUrl: x.imageUrl ?? null,
        hargaBeli: x.hargaBeli, tahunPembelian: x.tahunPembelian ?? null, umurEkonomisThn: x.umurEkonomisThn ?? null,
        nilaiResidu: x.nilaiResidu ?? null, dariPengeluaran: false });
      n++;
    }
    for (const u of h.pembaruanAset) {
      Object.assign(asets.find((a) => a.id === u.id) as AsetAda, u.data);
      history.push({ asetId: u.id, changes: u.changes });
    }
  };
  const tambahDariPengeluaran = (a: Partial<AsetAda> & { namaAset: string; hargaBeli: number }) =>
    asets.push({ id: `peng-${asets.length}`, kode: null, noSeri: null, spesifikasi: null, lokasi: null, supplier: null, keterangan: "Dibeli lewat pengeluaran X",
      imageUrl: null, tahunPembelian: d(2026, 10, 15), umurEkonomisThn: null, nilaiResidu: null, dariPengeluaran: true, ...a });
  return { asets, history, ctx, simpan, tambahDariPengeluaran, jumlah: () => n };
}

const dummy = () => readFileSync("docs/dummy_data/dummy_aset.csv");

describe("siapkanUpload ASET sebagai acuan", () => {
  it("unggah dummy_aset.csv dua kali: tidak ada baris/saldo baru, tanpaPerubahan = 6, tanpa galat", async () => {
    const db = buatDb();
    const a = await siapkanUpload("ASET", dummy(), db.ctx());
    expect(a.rows).toHaveLength(6);
    expect(a.errors).toEqual([]);
    const saldo = saldoAsetTetap(a);
    expect(saldo).toBe(15500000 + 9800000 + 6200000 + 4500000 + 1850000 + 5400000);
    db.simpan(a);

    const b = await siapkanUpload("ASET", dummy(), db.ctx());
    expect(b.rows).toHaveLength(0);
    expect(b.errors).toEqual([]);
    expect(b).toMatchObject({ tanpaPerubahan: 6, diperbarui: 0, peringatan: [], pembaruanAset: [] });
    expect(saldoAsetTetap(a, b)).toBe(saldo);
    expect(db.asets).toHaveLength(6);
  });

  it("umur ekonomis berubah di file: diperbarui naik, 1 entri history, tanpa jurnal, harga tidak diubah", async () => {
    const db = buatDb();
    db.simpan(await siapkanUpload("ASET", csv(baris("Laptop", "K-1")), db.ctx()));
    const h = await siapkanUpload("ASET", csv(baris("Laptop", "K-1", 1000000, "10/10/2026", "5")), db.ctx());
    expect(h).toMatchObject({ diperbarui: 1, tanpaPerubahan: 0, errors: [], peringatan: [] });
    expect(h.rows).toHaveLength(0);
    expect(h.pembaruanAset).toHaveLength(1);
    expect(h.pembaruanAset[0].data).toEqual({ umurEkonomisThn: 5 });
    expect(h.pembaruanAset[0].changes).toEqual({ umurEkonomisThn: { from: 4, to: 5 } });
    db.simpan(h);
    expect(db.history).toHaveLength(1);
    expect(db.asets[0].hargaBeli).toBe(1000000);
  });

  it("harga beda: peringatan (baris, nama, kedua harga, tidak diubah), bukan galat, harga tak berubah", async () => {
    const db = buatDb();
    db.simpan(await siapkanUpload("ASET", csv(baris("Laptop", "K-1")), db.ctx()));
    const h = await siapkanUpload("ASET", csv(baris("Laptop", "K-1", 1200000)), db.ctx());
    expect(h.errors).toEqual([]);
    expect(h.peringatan).toHaveLength(1);
    expect(h.peringatan[0].baris).toBe(2);
    expect(h.peringatan[0].pesan).toMatch(/Laptop.*Rp 1\.200\.000.*Rp 1\.000\.000.*tidak diubah/);
    expect(h.tanpaPerubahan).toBe(1);
    expect(h.pembaruanAset).toEqual([]);
    expect(h.rows).toHaveLength(0);
  });

  it("aset hasil pengeluaran (Belum Lengkap) dilengkapi lewat file dengan nama + tanggal sama: diperbarui, bukan baru", async () => {
    const db = buatDb();
    db.tambahDariPengeluaran({ namaAset: "Mesin Bor", hargaBeli: 2000000 });
    const h = await siapkanUpload("ASET", csv(baris("  mesin   bor ", "", 2000000, "15/10/2026", "4", "200000")), db.ctx());
    expect(h.rows).toHaveLength(0);
    expect(h.diperbarui).toBe(1);
    expect(h.pembaruanAset[0].data).toEqual({ umurEkonomisThn: 4, nilaiResidu: 200000 });
    expect(h.peringatan).toEqual([]);
  });

  it("aset hasil pengeluaran dengan kode di file: kode terisi bila di sistem kosong", async () => {
    const db = buatDb();
    db.tambahDariPengeluaran({ namaAset: "Mesin Bor", hargaBeli: 2000000 });
    const h = await siapkanUpload("ASET", csv(baris("Mesin Bor", "MB-1", 2000000, "15/10/2026", "4", "200000")), db.ctx());
    expect(h.rows).toHaveLength(0);
    expect(h.pembaruanAset[0].data).toEqual({ kode: "MB-1", umurEkonomisThn: 4, nilaiResidu: 200000 });
  });

  it("kode di file cocok dengan kode aset di sistem walau nama berbeda: diperbarui, bukan galat", async () => {
    const db = buatDb();
    db.simpan(await siapkanUpload("ASET", csv(baris("Laptop", "K-1")), db.ctx()));
    const h = await siapkanUpload("ASET", csv(baris("Laptop Baru", "K-1", 1000000, "10/10/2026", "4", "100000", "Gudang")), db.ctx());
    expect(h.errors).toEqual([]);
    expect(h.pembaruanAset[0].data).toEqual({ lokasi: "Gudang" });
  });

  it("sel kosong di file tidak menghapus data di sistem", async () => {
    const db = buatDb();
    db.simpan(await siapkanUpload("ASET", csv(baris("Laptop", "K-1", 1000000, "10/10/2026", "4", "100000", "Kantor")), db.ctx()));
    const h = await siapkanUpload("ASET", csv(baris("Laptop", "K-1", 1000000, "10/10/2026", "", "", "")), db.ctx());
    expect(h).toMatchObject({ tanpaPerubahan: 1, diperbarui: 0 });
  });

  it("kode milik aset lain (nama + tanggal beda): aset lain tidak diubah, kode baru yang bentrok jadi galat", async () => {
    const db = buatDb();
    db.simpan(await siapkanUpload("ASET", csv(baris("Laptop", "K-1")), db.ctx()));
    db.tambahDariPengeluaran({ namaAset: "Mesin Bor", hargaBeli: 2000000 });
    // file berkode K-1 untuk Mesin Bor: kode K-1 dipakai Laptop, nama + tanggal cocok Mesin Bor -> galat
    const h = await siapkanUpload("ASET", csv(baris("Mesin Bor", "K-1", 2000000, "15/10/2026")), db.ctx());
    expect(h.rows).toHaveLength(0);
    expect(h.errors).toHaveLength(1);
    expect(h.errors[0]).toMatchObject({ baris: 2 });
    expect(h.errors[0].pesan).toContain("K-1");
  });

  it("dua baris file cocok dengan aset yang sama: baris kedua galat", async () => {
    const db = buatDb();
    db.simpan(await siapkanUpload("ASET", csv(baris("Laptop", "K-1")), db.ctx()));
    const h = await siapkanUpload("ASET", csv(baris("Laptop", "K-1"), baris("Laptop", "K-1")), db.ctx());
    expect(h.tanpaPerubahan).toBe(1);
    expect(h.errors).toHaveLength(1);
    expect(h.errors[0].baris).toBe(3);
  });

  it("aset tanpa kode: unggah ulang tidak digandakan (nama + tanggal)", async () => {
    const db = buatDb();
    db.simpan(await siapkanUpload("ASET", csv(baris("Kursi"), baris("Meja")), db.ctx()));
    const h = await siapkanUpload("ASET", csv(baris("Kursi"), baris("Meja")), db.ctx());
    expect(h.rows).toHaveLength(0);
    expect(h.tanpaPerubahan).toBe(2);
  });

  it("baris tanpa kecocokan: aset baru dengan jurnal perolehan dan jadwal seperti semula, jurnal seimbang", async () => {
    const db = buatDb();
    db.simpan(await siapkanUpload("ASET", csv(baris("Kursi")), db.ctx()));
    const h = await siapkanUpload("ASET", csv(baris("Kursi", "", 1000000, "11/10/2026"), baris("Meja", "M-1")), db.ctx());
    expect(h.rows).toHaveLength(2);
    expect(h.rows[0].penyusutan.length).toBeGreaterThan(0);
    for (const g of h.rows.flatMap((r) => r.groups)) {
      const t = (p: string) => g.lines.filter((l) => l.posisi === p).reduce((s, l) => s + l.nominal, 0);
      expect(t("DEBIT")).toBe(t("KREDIT"));
    }
  });

  it("baris baru mirip aset hasil pengeluaran (nama + harga + bulan sama, tanggal beda): peringatan, tetap dibuat", async () => {
    const db = buatDb();
    db.tambahDariPengeluaran({ namaAset: "Mesin Bor", hargaBeli: 2000000 });
    const h = await siapkanUpload("ASET", csv(baris("Mesin Bor", "MB-9", 2000000, "20/10/2026")), db.ctx());
    expect(h.rows).toHaveLength(1);
    expect(h.peringatan).toHaveLength(1);
    expect(h.peringatan[0].pesan).toContain("Mirip dengan aset Mesin Bor yang sudah ada; periksa agar tidak ganda");
  });

  it("aset hasil pengeluaran yang sudah dicocokkan baris lain tidak memicu peringatan mirip", async () => {
    const db = buatDb();
    db.tambahDariPengeluaran({ namaAset: "Mesin Bor", hargaBeli: 2000000 });
    const h = await siapkanUpload("ASET", csv(baris("Mesin Bor", "", 2000000, "15/10/2026"), baris("Mesin Bor", "", 2000000, "20/10/2026")), db.ctx());
    expect(h.rows).toHaveLength(1);
    expect(h.peringatan).toEqual([]);
  });
});
