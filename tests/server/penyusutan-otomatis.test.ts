import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { AKUN } from "@/lib/server/jurnal";
import { postPenyusutanSampaiBulanIni, updateAset } from "@/lib/server/aset";
import { siapkanUpload, simpanUpload, type KonteksUpload } from "@/lib/server/upload";
import { prisma } from "@/lib/prisma";
import { POST as postDepresiasiOtomatis } from "@/app/api/depresiasi/otomatis/route";
import type { AkunRef } from "@/lib/server/types";
import type { AsetAda } from "@/lib/server/aset-acuan";

interface AsetRowDb {
  id: string;
  namaAset: string;
  kode: string | null;
  noSeri: string | null;
  spesifikasi: string | null;
  lokasi: string | null;
  supplier: string | null;
  hargaBeli: number;
  nilaiResidu: number | null;
  umurEkonomisThn: number | null;
  tahunPembelian: Date | null;
  keterangan: string | null;
  imageUrl: string | null;
}

interface PenyusutanRowDb {
  id: string;
  asetId: string;
  tahun: number;
  bulan: number;
  nominal: number;
}

interface JurnalRowDb {
  id: string;
  grupId: string;
  tanggal: Date;
  kategoriTujuanId: string;
  nominal: number;
  posisi: "DEBIT" | "KREDIT";
  jenisEfek: "UTAMA" | "SEKUNDER";
  sumber: string;
  asetId: string | null;
  penyusutanId: string | null;
}

function buatFakeDb(initialAssets: AsetRowDb[] = []) {
  const asets: AsetRowDb[] = initialAssets.map((a) => ({ ...a }));
  let penyusutan: PenyusutanRowDb[] = [];
  let jurnal: JurnalRowDb[] = [];
  const history: Array<{ asetId: string; action: string; changes: unknown; catatan: string | null }> = [];

  const akunList: AkunRef[] = [
    { id: "kt-aset", nama: AKUN.ASET_TETAP, kategoriNeraca: "ASET", saldoNormal: "DEBIT" },
    { id: "kt-akum", nama: AKUN.AKUMULASI, kategoriNeraca: "ASET", saldoNormal: "KREDIT" },
    { id: "kt-modal", nama: AKUN.MODAL, kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT" },
  ];
  const akunByNama = new Map<string, AkunRef>(akunList.map((a) => [a.nama, a]));

  const txClient = {
    kategoriTujuan: {
      findMany: vi.fn(async () => akunList),
    },
    uploadBatch: {
      create: vi.fn(async ({ data }: { data: unknown }) => data),
      update: vi.fn(async ({ data }: { data: unknown }) => data),
    },
    aset: {
      findMany: vi.fn(async () => asets.map((a) => ({ ...a }))),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => asets.find((a) => a.id === where.id) ?? null),
      createMany: vi.fn(async ({ data }: { data: AsetRowDb[] }) => {
        for (const row of data) {
          asets.push({
            id: row.id,
            namaAset: row.namaAset,
            kode: row.kode ?? null,
            noSeri: row.noSeri ?? null,
            spesifikasi: row.spesifikasi ?? null,
            lokasi: row.lokasi ?? null,
            supplier: row.supplier ?? null,
            hargaBeli: Number(row.hargaBeli),
            nilaiResidu: row.nilaiResidu !== null && row.nilaiResidu !== undefined ? Number(row.nilaiResidu) : null,
            umurEkonomisThn: row.umurEkonomisThn ?? null,
            tahunPembelian: row.tahunPembelian ?? null,
            keterangan: row.keterangan ?? null,
            imageUrl: row.imageUrl ?? null,
          });
        }
        return { count: data.length };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<AsetRowDb> }) => {
        const idx = asets.findIndex((a) => a.id === where.id);
        if (idx === -1) throw new Error("Aset not found");
        asets[idx] = { ...asets[idx], ...data };
        return { ...asets[idx] };
      }),
    },
    asetHistory: {
      create: vi.fn(async ({ data }: { data: { asetId: string; action: string; changes: unknown; catatan: string | null } }) => {
        history.push(data);
        return data;
      }),
    },
    penyusutanAset: {
      findMany: vi.fn(async ({ where }: { where?: { tahun?: number; bulan?: number } }) =>
        penyusutan.filter(
          (p) => (where?.tahun === undefined || p.tahun === where.tahun) && (where?.bulan === undefined || p.bulan === where.bulan)
        )
      ),
      deleteMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) => {
        const before = penyusutan.length;
        penyusutan = penyusutan.filter((p) => !where.id.in.includes(p.id));
        return { count: before - penyusutan.length };
      }),
      create: vi.fn(async ({ data }: { data: PenyusutanRowDb }) => {
        penyusutan.push({ ...data });
        return data;
      }),
      createMany: vi.fn(async ({ data }: { data: PenyusutanRowDb[] }) => {
        penyusutan.push(...data.map((d) => ({ ...d })));
        return { count: data.length };
      }),
    },
    jurnalNeraca: {
      deleteMany: vi.fn(async ({ where }: { where: { penyusutanId: { in: string[] } } }) => {
        const before = jurnal.length;
        jurnal = jurnal.filter((j) => !j.penyusutanId || !where.penyusutanId.in.includes(j.penyusutanId));
        return { count: before - jurnal.length };
      }),
      createMany: vi.fn(async ({ data }: { data: JurnalRowDb[] }) => {
        jurnal.push(...data.map((d) => ({ ...d })));
        return { count: data.length };
      }),
    },
  };

  const db = {
    ...txClient,
    $transaction: vi.fn(async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient)),
  };

  return {
    db,
    akunByNama,
    getAsets: () => asets,
    getPenyusutan: () => penyusutan,
    getJurnal: () => jurnal,
    getHistory: () => history,
  };
}

describe("postPenyusutanSampaiBulanIni", () => {
  it("memposting 3 bulan berturut-turut secara idempoten (dipanggil dua kali jurnal tetap sama) dan melewati aset belum lengkap", async () => {
    const fake = buatFakeDb([
      // Aset belum lengkap (meski dibeli lebih awal, harus dilewati)
      {
        id: "aset-belum-lengkap",
        namaAset: "Alat Belum Lengkap",
        kode: "ABL-1",
        noSeri: null,
        spesifikasi: null,
        lokasi: null,
        supplier: null,
        hargaBeli: 5_000_000,
        nilaiResidu: null,
        umurEkonomisThn: null,
        tahunPembelian: new Date("2025-06-01T00:00:00.000Z"),
        keterangan: null,
        imageUrl: null,
      },
      // Aset lengkap: beli Jan 2026, harga 12.000.000, residu 0, umur 1 thn (12 bln -> 1.000.000/bln)
      {
        id: "aset-lengkap",
        namaAset: "Printer Industri",
        kode: "PRT-1",
        noSeri: null,
        spesifikasi: null,
        lokasi: null,
        supplier: null,
        hargaBeli: 12_000_000,
        nilaiResidu: 0,
        umurEkonomisThn: 1,
        tahunPembelian: new Date("2026-01-10T00:00:00.000Z"),
        keterangan: null,
        imageUrl: null,
      },
    ]);

    const hari = new Date("2026-03-15T05:00:00.000Z"); // Maret 2026 WIB

    // Panggilan pertama: Jan, Feb, Mar 2026 -> 3 bulan
    const res1 = await postPenyusutanSampaiBulanIni(fake.db as never, hari);
    expect(res1.bulanDiposting).toBe(3);
    expect(res1.postedCount).toBe(3);
    expect(res1.jurnal).toBe(6);
    expect(res1.nominal).toBe(3_000_000);

    expect(fake.getPenyusutan()).toHaveLength(3);
    expect(fake.getPenyusutan().map((p) => ({ tahun: p.tahun, bulan: p.bulan, nominal: p.nominal }))).toEqual([
      { tahun: 2026, bulan: 1, nominal: 1_000_000 },
      { tahun: 2026, bulan: 2, nominal: 1_000_000 },
      { tahun: 2026, bulan: 3, nominal: 1_000_000 },
    ]);
    expect(fake.getJurnal()).toHaveLength(6);

    // Panggilan kedua pada periode yang sama -> tidak menggandakan penyusutan maupun jurnal
    const res2 = await postPenyusutanSampaiBulanIni(fake.db as never, hari);
    expect(res2.bulanDiposting).toBe(3);
    expect(fake.getPenyusutan()).toHaveLength(3);
    expect(fake.getJurnal()).toHaveLength(6);

    // Keseimbangan jurnal: Debit Modal = Kredit Akumulasi Penyusutan = 3.000.000
    const totalDebit = fake
      .getJurnal()
      .filter((j) => j.posisi === "DEBIT")
      .reduce((s, j) => s + j.nominal, 0);
    const totalKredit = fake
      .getJurnal()
      .filter((j) => j.posisi === "KREDIT")
      .reduce((s, j) => s + j.nominal, 0);
    expect(totalDebit).toBe(3_000_000);
    expect(totalKredit).toBe(3_000_000);
  });

  it("membatasi bulan agar tidak lebih dari umur ekonomis terakhir", async () => {
    const fake = buatFakeDb([
      {
        id: "aset-1thn",
        namaAset: "Mesin Kecil",
        kode: "MK-1",
        noSeri: null,
        spesifikasi: null,
        lokasi: null,
        supplier: null,
        hargaBeli: 1_200_000,
        nilaiResidu: 0,
        umurEkonomisThn: 1, // 12 bulan (Jan..Des 2025)
        tahunPembelian: new Date("2025-01-01T00:00:00.000Z"),
        keterangan: null,
        imageUrl: null,
      },
    ]);

    // Hari berjalan di Oktober 2026 (22 bulan sejak Jan 2025, tapi umur hanya 12 bulan)
    const res = await postPenyusutanSampaiBulanIni(fake.db as never, new Date("2026-10-21T00:00:00.000Z"));
    expect(res.bulanDiposting).toBe(12);
    expect(fake.getPenyusutan()).toHaveLength(12);
    expect(res.nominal).toBe(1_200_000);
  });
});

describe("Integrasi simpanUpload ASET & updateAset dengan penyusutan otomatis", () => {
  it("unggah file Aset lengkap: penyusutan terposting otomatis, saldo Akumulasi benar, jurnal seimbang, unggah ulang tidak menggandakan", async () => {
    const fake = buatFakeDb();
    const sekarang = new Date("2026-03-20T00:00:00.000Z"); // Maret 2026

    const buatCtx = (): KonteksUpload => ({
      rules: [],
      akunByNama: fake.akunByNama,
      usdRate: 15500,
      sekarang,
      fingerprintAda: async () => new Set(),
      kodeAsetAda: async (kode) =>
        new Set(fake.getAsets().filter((a) => a.kode !== null && kode.includes(a.kode)).map((a) => a.kode as string)),
      asetAda: async () =>
        fake.getAsets().map((a): AsetAda => ({
          ...a,
          dariPengeluaran: false,
        })),
    });

    const csv = Buffer.from(
      "Nama Aset,Kode,Harga Beli,Tahun Pembelian,Umur Ekonomis (Tahun),Nilai Residu,Lokasi\n" +
        "Laptop Kerja,LK-01,12000000,10/01/2026,1,0,Kantor\n"
    );

    const siap1 = await siapkanUpload("ASET", csv, buatCtx());
    const hasil1 = await simpanUpload(fake.db as never, "aset.csv", siap1, fake.akunByNama, sekarang);

    expect(hasil1.status).toBe("PROCESSED");
    expect(hasil1.penyusutanOtomatis).toEqual({ bulanDiposting: 3 });
    expect(fake.getPenyusutan()).toHaveLength(3);

    // Saldo Akumulasi Penyusutan (KREDIT - DEBIT) = 3 * 1.000.000 = 3.000.000
    const saldoAkumulasi = fake
      .getJurnal()
      .filter((j) => j.kategoriTujuanId === "kt-akum")
      .reduce((s, j) => s + (j.posisi === "KREDIT" ? j.nominal : -j.nominal), 0);
    expect(saldoAkumulasi).toBe(3_000_000);

    // Semua jurnal seimbang
    const dr = fake.getJurnal().filter((j) => j.posisi === "DEBIT").reduce((s, j) => s + j.nominal, 0);
    const cr = fake.getJurnal().filter((j) => j.posisi === "KREDIT").reduce((s, j) => s + j.nominal, 0);
    expect(dr).toBe(cr);

    // Unggah ulang dengan pelengkapan/perubahan lokasi -> tidak menggandakan penyusutan/jurnal
    const csvUpdate = Buffer.from(
      "Nama Aset,Kode,Harga Beli,Tahun Pembelian,Umur Ekonomis (Tahun),Nilai Residu,Lokasi\n" +
        "Laptop Kerja,LK-01,12000000,10/01/2026,1,0,Studio\n"
    );
    const siap2 = await siapkanUpload("ASET", csvUpdate, buatCtx());
    const hasil2 = await simpanUpload(fake.db as never, "aset.csv", siap2, fake.akunByNama, sekarang);
    expect(hasil2.status).toBe("PROCESSED");
    expect(hasil2.penyusutanOtomatis).toEqual({ bulanDiposting: 3 });
    expect(fake.getPenyusutan()).toHaveLength(3);
  });

  it("galat penyusutan otomatis tidak menggagalkan simpanUpload dan mengembalikan galat di penyusutanOtomatis", async () => {
    const fake = buatFakeDb();
    const sekarang = new Date("2026-03-20T00:00:00.000Z");

    const ctx: KonteksUpload = {
      rules: [],
      akunByNama: fake.akunByNama,
      usdRate: 15500,
      sekarang,
      fingerprintAda: async () => new Set(),
      kodeAsetAda: async () => new Set(),
      asetAda: async () => [],
    };

    const csv = Buffer.from(
      "Nama Aset,Kode,Harga Beli,Tahun Pembelian,Umur Ekonomis (Tahun),Nilai Residu\n" +
        "Laptop Kerja,LK-01,12000000,10/01/2026,1,0\n"
    );

    const siap = await siapkanUpload("ASET", csv, ctx);

    // Buat penyusutan otomatis gagal saat membaca kategoriTujuan setelah transaksi simpan utama selesai
    fake.db.kategoriTujuan.findMany = vi.fn(async () => {
      throw new Error("Simulasi kegagalan DB penyusutan");
    });
    const spyErr = vi.spyOn(console, "error").mockImplementation(() => {});

    const hasil = await simpanUpload(fake.db as never, "aset.csv", siap, fake.akunByNama, sekarang);
    expect(hasil.status).toBe("PROCESSED");
    expect(hasil.successRows).toBe(1);
    expect(fake.getAsets()).toHaveLength(1);
    expect(hasil.penyusutanOtomatis).toEqual({
      bulanDiposting: 0,
      galat: "Simulasi kegagalan DB penyusutan",
    });

    spyErr.mockRestore();
  });

  it("updateAset memicu penyusutan otomatis saat atribut susut berubah dan tidak gagal bila penyusutan melempar galat", async () => {
    const fake = buatFakeDb([
      {
        id: "aset-peng-1",
        namaAset: "Mesin CNC",
        kode: null,
        noSeri: null,
        spesifikasi: null,
        lokasi: null,
        supplier: null,
        hargaBeli: 12_000_000,
        nilaiResidu: null,
        umurEkonomisThn: null,
        tahunPembelian: new Date("2026-08-01T00:00:00.000Z"),
        keterangan: "Dibeli lewat pengeluaran",
        imageUrl: null,
      },
    ]);

    // Lengkapi umurEkonomisThn & nilaiResidu lewat updateAset
    const row = await updateAset(
      "aset-peng-1",
      { umurEkonomisThn: 1, nilaiResidu: 0 },
      fake.db as never,
      new Date("2026-10-21T00:00:00.000Z")
    );
    expect(row.isComplete).toBe(true);
    // Agu, Sep, Okt 2026 = 3 bulan terposting otomatis
    expect(fake.getPenyusutan()).toHaveLength(3);

    // Bila penyusutan gagal pada perubahan berikutnya, updateAset tetap berhasil
    fake.db.kategoriTujuan.findMany = vi.fn(async () => {
      throw new Error("Gagal susut");
    });
    const spyErr = vi.spyOn(console, "error").mockImplementation(() => {});
    const row2 = await updateAset(
      "aset-peng-1",
      { nilaiResidu: 1_200_000 },
      fake.db as never,
      new Date("2026-10-21T00:00:00.000Z")
    );
    expect(row2.nilaiResidu).toBe(1_200_000);
    spyErr.mockRestore();
  });
});

describe("POST /api/depresiasi/otomatis", () => {
  it("mengembalikan 503 dengan pesan 'CRON_SECRET belum diatur' saat env kosong", async () => {
    const prev = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    try {
      const req = new NextRequest("http://localhost:3000/api/depresiasi/otomatis", {
        method: "POST",
        headers: { "x-cron-secret": "rahasia-123" },
      });
      const res = await postDepresiasiOtomatis(req);
      expect(res.status).toBe(503);
      const body = await res.json();
      expect(body.error).toBe("CRON_SECRET belum diatur");
    } finally {
      if (prev !== undefined) process.env.CRON_SECRET = prev;
    }
  });

  it("menolak dengan 401 bila tanpa header x-cron-secret atau rahasia salah", async () => {
    const prev = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "rahasia-super-aman-2026";
    try {
      // Tanpa header
      const reqTanpa = new NextRequest("http://localhost:3000/api/depresiasi/otomatis", {
        method: "POST",
      });
      const resTanpa = await postDepresiasiOtomatis(reqTanpa);
      expect(resTanpa.status).toBe(401);

      // Panjang berbeda
      const reqPendek = new NextRequest("http://localhost:3000/api/depresiasi/otomatis", {
        method: "POST",
        headers: { "x-cron-secret": "salah" },
      });
      const resPendek = await postDepresiasiOtomatis(reqPendek);
      expect(resPendek.status).toBe(401);

      // Panjang sama tapi isi berbeda
      const reqSamaPanjang = new NextRequest("http://localhost:3000/api/depresiasi/otomatis", {
        method: "POST",
        headers: { "x-cron-secret": "rahasia-super-aman-9999" },
      });
      const resSamaPanjang = await postDepresiasiOtomatis(reqSamaPanjang);
      expect(resSamaPanjang.status).toBe(401);
    } finally {
      if (prev === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prev;
    }
  });

  it("mengembalikan 200 dan memposting penyusutan saat x-cron-secret cocok", async () => {
    const prev = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "rahasia-super-aman-2026";
    const fake = buatFakeDb([
      {
        id: "aset-cron-1",
        namaAset: "Server Kantor",
        kode: "SRV-1",
        noSeri: null,
        spesifikasi: null,
        lokasi: null,
        supplier: null,
        hargaBeli: 12_000_000,
        nilaiResidu: 0,
        umurEkonomisThn: 1,
        tahunPembelian: new Date("2026-10-01T00:00:00.000Z"),
        keterangan: null,
        imageUrl: null,
      },
    ]);
    Object.assign(prisma, fake.db);

    try {
      const req = new NextRequest("http://localhost:3000/api/depresiasi/otomatis", {
        method: "POST",
        headers: { "x-cron-secret": "rahasia-super-aman-2026" },
      });
      const res = await postDepresiasiOtomatis(req);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.bulanDiposting).toBeGreaterThanOrEqual(1);
    } finally {
      if (prev === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prev;
    }
  });
});

