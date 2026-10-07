import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hitungDepresiasiAset } from "@/lib/depresiasi";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const year = searchParams.get("year") ? parseInt(searchParams.get("year")!) : null;
  const statusFilter = searchParams.get("status") ?? "ALL"; // ALL | AKTIF | HABIS_MANFAAT | BELUM_LENGKAP
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const limit = Math.min(100, parseInt(searchParams.get("limit") ?? "25"));
  const skip = (page - 1) * limit;
  const q = searchParams.get("q") ?? "";
  const isSuggest = searchParams.get("suggest") === "1";

  const baseWhere: Record<string, unknown> = {};

  if (year) {
    baseWhere.tahunPembelian = {
      gte: new Date(year, 0, 1),
      lte: new Date(year, 11, 31, 23, 59, 59),
    };
  }

  if (q) {
    baseWhere.namaAset = { contains: q };
  }

  const where: Record<string, unknown> = { ...baseWhere };

  if (statusFilter === "BELUM_LENGKAP") {
    where.OR = [
      { tahunPembelian: null },
      { umurEkonomisThn: null },
      { nilaiResidu: null },
    ];
  } else if (statusFilter === "AKTIF" || statusFilter === "HABIS_MANFAAT") {
    where.tahunPembelian = { not: null };
    where.umurEkonomisThn = { not: null };
    where.nilaiResidu = { not: null };
  }

  // Mode suggest untuk autocomplete
  if (isSuggest && q) {
    const suggestions = await prisma.aset.findMany({
      where: baseWhere,
      select: { namaAset: true },
      distinct: ["namaAset"],
      orderBy: { namaAset: "asc" },
      take: 8,
    });
    return NextResponse.json({ suggestions: suggestions.map((r) => r.namaAset) });
  }

  const [allBase, allMatching, rows, total] = await Promise.all([
    prisma.aset.findMany({
      where: baseWhere,
      select: {
        hargaBeli: true,
        nilaiResidu: true,
        umurEkonomisThn: true,
        tahunPembelian: true,
      },
    }),
    prisma.aset.findMany({
      where,
      select: {
        hargaBeli: true,
        nilaiResidu: true,
        umurEkonomisThn: true,
        tahunPembelian: true,
      },
    }),
    prisma.aset.findMany({
      where,
      orderBy: [{ namaAset: "asc" }, { kode: "asc" }],
      skip,
      take: limit,
    }),
    prisma.aset.count({ where }),
  ]);

  const now = new Date();

  // Hitung total tab counts dari base (tidak terpengaruh statusFilter yang sedang aktif)
  let countBelumLengkap = 0;
  let countAktif = 0;
  let countHabisManfaat = 0;

  for (const a of allBase) {
    const dep = hitungDepresiasiAset(
      Number(a.hargaBeli),
      a.nilaiResidu ? Number(a.nilaiResidu) : null,
      a.umurEkonomisThn,
      a.tahunPembelian,
      now
    );
    if (dep.status === "BELUM_LENGKAP") countBelumLengkap++;
    else if (dep.status === "AKTIF") countAktif++;
    else if (dep.status === "HABIS_MANFAAT") countHabisManfaat++;
  }

  // Hitung total agregat kartu ringkasan untuk data yang sedang difilter saat ini
  let totalNilaiBuku = 0;
  let totalHargaBeli = 0;
  let totalAkumulasiDepresiasi = 0;

  for (const a of allMatching) {
    const dep = hitungDepresiasiAset(
      Number(a.hargaBeli),
      a.nilaiResidu ? Number(a.nilaiResidu) : null,
      a.umurEkonomisThn,
      a.tahunPembelian,
      now
    );
    totalHargaBeli += Number(a.hargaBeli);
    totalNilaiBuku += dep.nilaiBuku;
    totalAkumulasiDepresiasi += dep.akumulasiDepresiasi;
  }

  const enriched = rows.map((a) => {
    const dep = hitungDepresiasiAset(
      Number(a.hargaBeli),
      a.nilaiResidu ? Number(a.nilaiResidu) : null,
      a.umurEkonomisThn,
      a.tahunPembelian,
      now
    );

    return {
      id: a.id,
      namaAset: a.namaAset,
      kode: a.kode,
      spesifikasi: a.spesifikasi,
      lokasi: a.lokasi,
      hargaBeli: Number(a.hargaBeli),
      nilaiResidu: a.nilaiResidu ? Number(a.nilaiResidu) : null,
      umurEkonomisThn: a.umurEkonomisThn,
      tahunPembelian: a.tahunPembelian ? a.tahunPembelian.toISOString() : null,
      keterangan: a.keterangan,
      imageUrl: a.imageUrl,
      depresiasiTahunan: dep.depresiasiTahunan,
      depresiasiBulanan: dep.depresiasiBulanan,
      bulanTerpakai: dep.bulanTerpakai,
      akumulasiDepresiasi: dep.akumulasiDepresiasi,
      nilaiBuku: dep.nilaiBuku,
      persenPenyusutan: dep.persenPenyusutan,
      status: dep.status,
      isComplete: dep.isComplete,
    };
  });

  // Jika ada filter khusus AKTIF atau HABIS_MANFAAT yang dihitung runtime
  const filteredData = (statusFilter === "AKTIF" || statusFilter === "HABIS_MANFAAT")
    ? enriched.filter((item) => item.status === statusFilter)
    : enriched;

  return NextResponse.json({
    data: filteredData,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalNilaiBuku,
      totalHargaBeli,
      totalAkumulasiDepresiasi,
      counts: {
        total: allBase.length,
        aktif: countAktif,
        habisManfaat: countHabisManfaat,
        belumLengkap: countBelumLengkap,
      },
    },
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      id,
      namaAset,
      kode,
      spesifikasi,
      lokasi,
      hargaBeli,
      tahunPembelian,
      umurEkonomisThn,
      nilaiResidu,
      keterangan,
      catatanEdit,
    } = body;

    if (!id) {
      return NextResponse.json({ error: "ID aset wajib diisi" }, { status: 400 });
    }

    const current = await prisma.aset.findUnique({ where: { id } });
    if (!current) {
      return NextResponse.json({ error: "Aset tidak ditemukan" }, { status: 404 });
    }

    const newHargaBeli =
      hargaBeli !== undefined && hargaBeli !== null
        ? Number(hargaBeli)
        : Number(current.hargaBeli);
    const newUmur =
      umurEkonomisThn !== undefined && umurEkonomisThn !== "" && umurEkonomisThn !== null
        ? Number(umurEkonomisThn)
        : null;
    const newResidu =
      nilaiResidu !== undefined && nilaiResidu !== "" && nilaiResidu !== null
        ? Number(nilaiResidu)
        : null;
    const newTahunPembelian = tahunPembelian ? new Date(tahunPembelian) : null;
    const newNamaAset =
      namaAset !== undefined ? String(namaAset).trim() : current.namaAset;
    const newKode =
      kode !== undefined ? (kode ? String(kode).trim() : null) : current.kode;
    const newSpesifikasi =
      spesifikasi !== undefined
        ? spesifikasi
          ? String(spesifikasi).trim()
          : null
        : current.spesifikasi;
    const newLokasi =
      lokasi !== undefined ? (lokasi ? String(lokasi).trim() : null) : current.lokasi;
    const newKeterangan =
      keterangan !== undefined
        ? keterangan
          ? String(keterangan).trim()
          : null
        : current.keterangan;

    // Catat deteksi perubahan
    const changes: Record<string, { from: unknown; to: unknown }> = {};

    if (newNamaAset !== current.namaAset) {
      changes.namaAset = { from: current.namaAset, to: newNamaAset };
    }
    if (newKode !== current.kode) {
      changes.kode = { from: current.kode, to: newKode };
    }
    if (newSpesifikasi !== current.spesifikasi) {
      changes.spesifikasi = { from: current.spesifikasi, to: newSpesifikasi };
    }
    if (newLokasi !== current.lokasi) {
      changes.lokasi = { from: current.lokasi, to: newLokasi };
    }
    if (newHargaBeli !== Number(current.hargaBeli)) {
      changes.hargaBeli = { from: Number(current.hargaBeli), to: newHargaBeli };
    }
    if (newUmur !== current.umurEkonomisThn) {
      changes.umurEkonomisThn = { from: current.umurEkonomisThn, to: newUmur };
    }
    const currentResiduNum = current.nilaiResidu ? Number(current.nilaiResidu) : null;
    if (newResidu !== currentResiduNum) {
      changes.nilaiResidu = { from: currentResiduNum, to: newResidu };
    }
    const currentTglStr = current.tahunPembelian
      ? current.tahunPembelian.toISOString().split("T")[0]
      : null;
    const newTglStr = newTahunPembelian
      ? newTahunPembelian.toISOString().split("T")[0]
      : null;
    if (newTglStr !== currentTglStr) {
      changes.tahunPembelian = { from: currentTglStr, to: newTglStr };
    }
    if (newKeterangan !== current.keterangan) {
      changes.keterangan = { from: current.keterangan, to: newKeterangan };
    }

    const hasChanges = Object.keys(changes).length > 0;

    const updated = await prisma.$transaction(async (tx) => {
      const asetUpdated = await tx.aset.update({
        where: { id },
        data: {
          namaAset: newNamaAset,
          kode: newKode,
          spesifikasi: newSpesifikasi,
          lokasi: newLokasi,
          hargaBeli: newHargaBeli,
          tahunPembelian: newTahunPembelian,
          umurEkonomisThn: newUmur,
          nilaiResidu: newResidu,
          keterangan: newKeterangan,
        },
      });

      if (hasChanges) {
        await tx.asetHistory.create({
          data: {
            asetId: id,
            action: "UPDATE",
            changes: JSON.stringify(changes),
            catatan: catatanEdit ? String(catatanEdit).trim() : null,
          },
        });
      }

      return asetUpdated;
    });

    const now = new Date();
    const dep = hitungDepresiasiAset(
      Number(updated.hargaBeli),
      updated.nilaiResidu ? Number(updated.nilaiResidu) : null,
      updated.umurEkonomisThn,
      updated.tahunPembelian,
      now
    );

    return NextResponse.json({
      success: true,
      message: "Data aset berhasil diperbarui",
      data: {
        id: updated.id,
        namaAset: updated.namaAset,
        kode: updated.kode,
        spesifikasi: updated.spesifikasi,
        lokasi: updated.lokasi,
        hargaBeli: Number(updated.hargaBeli),
        nilaiResidu: updated.nilaiResidu ? Number(updated.nilaiResidu) : null,
        umurEkonomisThn: updated.umurEkonomisThn,
        tahunPembelian: updated.tahunPembelian
          ? updated.tahunPembelian.toISOString()
          : null,
        keterangan: updated.keterangan,
        imageUrl: updated.imageUrl,
        depresiasiTahunan: dep.depresiasiTahunan,
        depresiasiBulanan: dep.depresiasiBulanan,
        bulanTerpakai: dep.bulanTerpakai,
        akumulasiDepresiasi: dep.akumulasiDepresiasi,
        nilaiBuku: dep.nilaiBuku,
        persenPenyusutan: dep.persenPenyusutan,
        status: dep.status,
        isComplete: dep.isComplete,
      },
    });
  } catch (error) {
    console.error("Error updating aset:", error);
    return NextResponse.json(
      {
        error:
          "Gagal memperbarui data aset: " +
          (error instanceof Error ? error.message : "Internal error"),
      },
      { status: 500 }
    );
  }
}

