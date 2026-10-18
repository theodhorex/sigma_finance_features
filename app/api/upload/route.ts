import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  parsePemasukan,
  parsePengeluaran,
  parseAset,
  parsePindahAkun,
  parseLiabilitas,
} from "@/lib/parsers";
import {
  applyRules,
  fetchActiveRules,
  matchRuleFull,
  buildBalancedJurnalEntries,
} from "@/lib/categorize";
import {
  JenisEfek,
  KategoriTujuan,
  NeracaKategori,
  PosisiMutasi,
  SumberJurnal,
  UploadType,
} from "@prisma/client";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIMES = [
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "text/csv",
  "application/csv",
  "application/octet-stream",
];

function validateKategoriTujuanForUpload(
  nama: string,
  expectedPilar: NeracaKategori,
  kategoriMap: Map<string, KategoriTujuan>
): string | null {
  const normalized = nama.trim();
  if (
    normalized.toLowerCase() === "laba (rugi) berjalan" ||
    normalized.toLowerCase() === "laba berjalan"
  ) {
    return 'Kategori "Laba (Rugi) Berjalan" bersifat read-only dari perhitungan laba rugi dan tidak boleh dipakai pada jurnal upload.';
  }
  const kat = kategoriMap.get(normalized);
  if (!kat) {
    return `Kategori Tujuan "${normalized}" tidak ditemukan di tabel KategoriTujuan.`;
  }
  if (!kat.isActive) {
    return `Kategori Tujuan "${normalized}" sedang tidak aktif.`;
  }
  if (kat.kategoriNeraca !== expectedPilar) {
    return `Kategori Tujuan "${normalized}" berada pada pilar ${kat.kategoriNeraca}, tidak cocok dengan pilar ${expectedPilar}.`;
  }
  return null;
}

export async function POST(req: NextRequest) {
  let batchId: string | null = null;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawType = formData.get("type") as string | null;

    if (!file) {
      return NextResponse.json({ error: "File wajib diunggah." }, { status: 400 });
    }

    // F-08: Validasi ukuran file
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File terlalu besar. Maksimum ${MAX_FILE_SIZE / 1024 / 1024}MB.` },
        { status: 413 }
      );
    }

    // F-08: Validasi tipe file / ekstensi
    const ext = file.name.split(".").pop()?.toLowerCase();
    const validExt = ["xlsx", "xls", "csv"].includes(ext ?? "");
    if (!ALLOWED_MIMES.includes(file.type) && !validExt) {
      return NextResponse.json(
        { error: "Format file tidak didukung. Gunakan file Excel (.xlsx, .xls) atau CSV (.csv)." },
        { status: 415 }
      );
    }

    const normalizedInputType = rawType?.trim().toUpperCase() ?? "";
    if (
      ![
        "PEMASUKAN",
        "PENGELUARAN",
        "ASET",
        "PINDAH_AKUN",
        "TRANSFER",
        "LIABILITAS",
      ].includes(normalizedInputType)
    ) {
      return NextResponse.json(
        { error: "Tipe tidak valid. Pilih: PEMASUKAN, PENGELUARAN, ASET, PINDAH_AKUN (atau TRANSFER), atau LIABILITAS." },
        { status: 400 }
      );
    }

    const type: UploadType =
      normalizedInputType === "TRANSFER"
        ? "PINDAH_AKUN"
        : (normalizedInputType as UploadType);

    // Sanitasi nama file
    const safeFilename = file.name.replace(/[^a-zA-Z0-9._\-\s]/g, "_").slice(0, 255);

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Buat batch — status PENDING
    const batch = await prisma.uploadBatch.create({
      data: {
        filename: safeFilename,
        type,
        status: "PENDING",
      },
    });
    batchId = batch.id;

    let totalRows = 0;
    let applied = 0;

    // F-02: Bungkus operasi parsing & insert ke database dalam prisma.$transaction()
    if (type === "PEMASUKAN") {
      const rows = parsePemasukan(buffer);
      const [rules, allKategori] = await Promise.all([
        fetchActiveRules("PEMASUKAN"),
        prisma.kategoriTujuan.findMany(),
      ]);
      const kategoriMap = new Map(allKategori.map((k) => [k.nama, k]));
      totalRows = rows.length;

      const enriched: (typeof rows[0] & { id: string })[] = [];
      const allJurnalEntries: {
        tanggal: Date;
        kategoriNeraca: NeracaKategori;
        kategoriTujuan: string;
        nominal: number;
        posisi: PosisiMutasi;
        jenisEfek: JenisEfek;
        sumber: SumberJurnal;
        deskripsi: string | null;
        pemasukanId: string;
        categorizationRuleId: string | null;
      }[] = [];

      for (const r of rows) {
        const rowId = crypto.randomUUID();
        const matchedRule = matchRuleFull(r.keterangan, rules);

        let liniBisnis = r.liniBisnis;
        if (!liniBisnis || liniBisnis.trim() === "") {
          if (matchedRule) {
            applied++;
            liniBisnis = matchedRule.targetValue;
          }
        }

        enriched.push({
          ...r,
          id: rowId,
          liniBisnis,
        });

        const saldoNormalTerdampak =
          matchedRule?.kategoriTujuanTerdampak
            ? kategoriMap.get(matchedRule.kategoriTujuanTerdampak)?.saldoNormal
            : undefined;

        const nominal = r.diterima > 0 ? r.diterima : r.total;
        const jurnalList = buildBalancedJurnalEntries(
          matchedRule,
          nominal,
          r.tanggal,
          "PEMASUKAN",
          r.keterangan,
          saldoNormalTerdampak
        );

        for (const je of jurnalList) {
          const validationError = validateKategoriTujuanForUpload(
            je.kategoriTujuan,
            je.kategoriNeraca,
            kategoriMap
          );
          if (validationError) {
            await prisma.uploadBatch.update({
              where: { id: batch.id },
              data: { status: "FAILED" },
            });
            return NextResponse.json({ error: validationError }, { status: 400 });
          }

          allJurnalEntries.push({
            tanggal: je.tanggal,
            kategoriNeraca: je.kategoriNeraca,
            kategoriTujuan: je.kategoriTujuan,
            nominal: je.nominal,
            posisi: je.posisi,
            jenisEfek: je.jenisEfek,
            sumber: "PEMASUKAN",
            deskripsi: je.deskripsi ?? null,
            pemasukanId: rowId,
            categorizationRuleId: je.categorizationRuleId ?? null,
          });
        }
      }

      await prisma.$transaction(async (tx) => {
        await tx.pemasukan.createMany({
          data: enriched.map((r) => ({ ...r, uploadBatchId: batch.id })),
        });
        if (allJurnalEntries.length > 0) {
          await tx.jurnalNeraca.createMany({
            data: allJurnalEntries,
          });
        }
        await tx.uploadBatch.update({
          where: { id: batch.id },
          data: { status: "PROCESSED", totalRows },
        });
      }, { timeout: 30000 });

    } else if (type === "PENGELUARAN") {
      const rows = parsePengeluaran(buffer);
      const [rules, allKategori] = await Promise.all([
        fetchActiveRules("PENGELUARAN"),
        prisma.kategoriTujuan.findMany(),
      ]);
      const kategoriMap = new Map(allKategori.map((k) => [k.nama, k]));
      totalRows = rows.length;

      const enriched: (typeof rows[0] & { id: string })[] = [];
      const allJurnalEntries: {
        tanggal: Date;
        kategoriNeraca: NeracaKategori;
        kategoriTujuan: string;
        nominal: number;
        posisi: PosisiMutasi;
        jenisEfek: JenisEfek;
        sumber: SumberJurnal;
        deskripsi: string | null;
        pengeluaranId: string;
        categorizationRuleId: string | null;
      }[] = [];

      for (const r of rows) {
        const rowId = crypto.randomUUID();
        const matchedRule = matchRuleFull(r.nama, rules);

        let kategori = r.kategori;
        if (!kategori || kategori.trim() === "") {
          if (matchedRule) {
            applied++;
            kategori = matchedRule.targetValue;
          }
        }

        enriched.push({
          ...r,
          id: rowId,
          kategori,
        });

        const saldoNormalTerdampak =
          matchedRule?.kategoriTujuanTerdampak
            ? kategoriMap.get(matchedRule.kategoriTujuanTerdampak)?.saldoNormal
            : undefined;

        const jurnalList = buildBalancedJurnalEntries(
          matchedRule,
          r.nominal,
          r.tanggal,
          "PENGELUARAN",
          r.nama,
          saldoNormalTerdampak
        );

        for (const je of jurnalList) {
          const validationError = validateKategoriTujuanForUpload(
            je.kategoriTujuan,
            je.kategoriNeraca,
            kategoriMap
          );
          if (validationError) {
            await prisma.uploadBatch.update({
              where: { id: batch.id },
              data: { status: "FAILED" },
            });
            return NextResponse.json({ error: validationError }, { status: 400 });
          }

          allJurnalEntries.push({
            tanggal: je.tanggal,
            kategoriNeraca: je.kategoriNeraca,
            kategoriTujuan: je.kategoriTujuan,
            nominal: je.nominal,
            posisi: je.posisi,
            jenisEfek: je.jenisEfek,
            sumber: "PENGELUARAN",
            deskripsi: je.deskripsi ?? null,
            pengeluaranId: rowId,
            categorizationRuleId: je.categorizationRuleId ?? null,
          });
        }
      }

      await prisma.$transaction(async (tx) => {
        await tx.pengeluaran.createMany({
          data: enriched.map((r) => ({ ...r, uploadBatchId: batch.id })),
        });
        if (allJurnalEntries.length > 0) {
          await tx.jurnalNeraca.createMany({
            data: allJurnalEntries,
          });
        }
        await tx.uploadBatch.update({
          where: { id: batch.id },
          data: { status: "PROCESSED", totalRows },
        });
      }, { timeout: 30000 });

    } else if (type === "ASET") {
      const rows = parseAset(buffer);
      totalRows = rows.length;

      await prisma.$transaction(async (tx) => {
        await tx.aset.createMany({
          data: rows.map((r) => ({ ...r, uploadBatchId: batch.id })),
        });
        await tx.uploadBatch.update({
          where: { id: batch.id },
          data: { status: "PROCESSED", totalRows },
        });
      }, { timeout: 30000 });

    } else if (type === "PINDAH_AKUN") {
      const rows = parsePindahAkun(buffer);
      totalRows = rows.length;

      // Keputusan PO 4: Transfer dengan mataUangAsal != mataUangTujuan ditolak dengan HTTP 422
      const mismatchedRow = rows.find(
        (r) =>
          r.mataUangAsal.trim().toUpperCase() !==
          r.mataUangTujuan.trim().toUpperCase()
      );
      if (mismatchedRow) {
        await prisma.uploadBatch.update({
          where: { id: batch.id },
          data: { status: "FAILED" },
        });
        return NextResponse.json(
          {
            error: `Transfer lintas mata uang (${mismatchedRow.mataUangAsal} ke ${mismatchedRow.mataUangTujuan}) tidak diizinkan. Mata uang asal dan tujuan harus sama (IDR ke IDR).`,
          },
          { status: 422 }
        );
      }

      // Hanya menyimpan PindahAkun dan TIDAK membuat JurnalNeraca untuk transfer IDR ke IDR
      await prisma.$transaction(async (tx) => {
        await tx.pindahAkun.createMany({
          data: rows.map((r) => ({ ...r, uploadBatchId: batch.id })),
        });
        await tx.uploadBatch.update({
          where: { id: batch.id },
          data: { status: "PROCESSED", totalRows },
        });
      }, { timeout: 30000 });

    } else if (type === "LIABILITAS") {
      const rows = parseLiabilitas(buffer);
      const rules = await fetchActiveRules("LIABILITAS");
      totalRows = rows.length;

      const enriched = rows.map((r) => {
        if (!r.kategori || r.kategori.trim() === "" || r.kategori.toLowerCase() === "lainnya") {
          const matched =
            applyRules(r.nama, rules) ||
            (r.pihakPemberi ? applyRules(r.pihakPemberi, rules) : null);
          if (matched) {
            applied++;
            return { ...r, kategori: matched };
          }
        }
        return r;
      });

      await prisma.$transaction(async (tx) => {
        await tx.liabilitas.createMany({
          data: enriched.map((r) => ({ ...r, uploadBatchId: batch.id })),
        });
        await tx.uploadBatch.update({
          where: { id: batch.id },
          data: { status: "PROCESSED", totalRows },
        });
      }, { timeout: 30000 });
    }

    return NextResponse.json({
      success: true,
      batchId: batch.id,
      totalRows,
      appliedRules: applied,
      message: `${totalRows} baris berhasil diproses.${applied > 0 ? ` ${applied} baris dikategorikan otomatis.` : ""}`,
    });

  } catch (error) {
    console.error("[UPLOAD_ERROR]", error);

    // Jika terjadi kegagalan, tandai batch sebagai FAILED
    if (batchId) {
      try {
        await prisma.uploadBatch.update({
          where: { id: batchId },
          data: { status: "FAILED" },
        });
      } catch {
        // ignore update error
      }
    }

    const message = error instanceof Error ? error.message : "Terjadi kesalahan saat memproses file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
