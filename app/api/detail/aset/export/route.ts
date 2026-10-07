import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";
import { hitungDepresiasiAset } from "@/lib/depresiasi";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const year = searchParams.get("year");
    const statusFilter = searchParams.get("status");

    const where: Record<string, unknown> = {};

    if (year) {
      where.tahunPembelian = {
        gte: new Date(Number(year), 0, 1),
        lte: new Date(Number(year), 11, 31, 23, 59, 59),
      };
    }

    if (statusFilter === "BELUM_LENGKAP") {
      where.OR = [
        { tahunPembelian: null },
        { umurEkonomisThn: null },
        { nilaiResidu: null },
      ];
    }

    const rows = await prisma.aset.findMany({
      where,
      orderBy: [{ tahunPembelian: "asc" }, { namaAset: "asc" }],
    });

    const now = new Date();

    // ── Sheet 1: Master Format "Assets" (Kompatibel 100% dengan format file kantor) ──
    const sheet1Data = rows.map((a) => {
      let tglStr = "";
      if (a.tahunPembelian) {
        const d = new Date(a.tahunPembelian);
        const day = d.getDate();
        const month = d.getMonth() + 1;
        const y = d.getFullYear();
        tglStr = `${day}/${month}/${y}`;
      }

      return {
        "Nama Aset": a.namaAset,
        "Kode": a.kode || "",
        "Spesifikasi": a.spesifikasi || "",
        "Lokasi": a.lokasi || "",
        "Harga Beli": Number(a.hargaBeli),
        "Keterangan": a.keterangan || "",
        "Tahun Pembelian": tglStr,
        "Umur Ekonomis (Tahun)": a.umurEkonomisThn !== null ? a.umurEkonomisThn : "",
        "Nilai Residu": a.nilaiResidu !== null ? Number(a.nilaiResidu) : "",
        "Image URL": a.imageUrl || "",
      };
    });

    // ── Sheet 2: "Laporan Depresiasi" (Lengkap dengan kalkulasi akuntansi) ─────────────
    const sheet2Data = rows.map((a, idx) => {
      const dep = hitungDepresiasiAset(
        Number(a.hargaBeli),
        a.nilaiResidu ? Number(a.nilaiResidu) : null,
        a.umurEkonomisThn,
        a.tahunPembelian,
        now
      );

      let tglStr = "-";
      if (a.tahunPembelian) {
        const d = new Date(a.tahunPembelian);
        tglStr = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
      }

      let statusLabel = "Data Belum Lengkap";
      if (dep.status === "AKTIF") statusLabel = "Aktif Disusutkan";
      else if (dep.status === "HABIS_MANFAAT") statusLabel = "Habis Masa Manfaat";
      else if (dep.status === "BELUM_MULAI") statusLabel = "Belum Dimulai";

      return {
        "No": idx + 1,
        "Nama Aset": a.namaAset,
        "Kode": a.kode || "-",
        "Lokasi": a.lokasi || "-",
        "Harga Perolehan": Number(a.hargaBeli),
        "Tgl Beli": tglStr,
        "Umur (Thn)": a.umurEkonomisThn !== null ? a.umurEkonomisThn : "-",
        "Nilai Residu": a.nilaiResidu !== null ? Number(a.nilaiResidu) : "-",
        "Bulan Terpakai": dep.isComplete ? dep.bulanTerpakai : "-",
        "Depresiasi / Bulan": dep.isComplete ? dep.depresiasiBulanan : "-",
        "Akumulasi Depresiasi": dep.isComplete ? dep.akumulasiDepresiasi : "-",
        "Nilai Buku Saat Ini": dep.nilaiBuku,
        "Status": statusLabel,
        "Keterangan": a.keterangan || "",
      };
    });

    const wb = XLSX.utils.book_new();

    const ws1 = XLSX.utils.json_to_sheet(sheet1Data);
    ws1["!cols"] = [
      { wch: 32 }, // Nama Aset
      { wch: 12 }, // Kode
      { wch: 35 }, // Spesifikasi
      { wch: 18 }, // Lokasi
      { wch: 15 }, // Harga Beli
      { wch: 25 }, // Keterangan
      { wch: 16 }, // Tahun Pembelian
      { wch: 22 }, // Umur Ekonomis
      { wch: 15 }, // Nilai Residu
      { wch: 20 }, // Image URL
    ];
    XLSX.utils.book_append_sheet(wb, ws1, "Assets");

    const ws2 = XLSX.utils.json_to_sheet(sheet2Data);
    ws2["!cols"] = [
      { wch: 6 },  // No
      { wch: 32 }, // Nama Aset
      { wch: 12 }, // Kode
      { wch: 18 }, // Lokasi
      { wch: 16 }, // Harga Perolehan
      { wch: 14 }, // Tgl Beli
      { wch: 12 }, // Umur (Thn)
      { wch: 14 }, // Nilai Residu
      { wch: 14 }, // Bulan Terpakai
      { wch: 18 }, // Depresiasi / Bln
      { wch: 20 }, // Akumulasi Depresiasi
      { wch: 18 }, // Nilai Buku
      { wch: 20 }, // Status
      { wch: 25 }, // Keterangan
    ];
    XLSX.utils.book_append_sheet(wb, ws2, "Laporan Depresiasi");

    const fileBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const todayStr = new Date().toISOString().split("T")[0];
    const filename = `Inventaris_Aset_Sigma_Finance_${todayStr}.xlsx`;

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Error generating excel export:", error);
    return NextResponse.json(
      { error: "Gagal meng-generate file excel: " + (error instanceof Error ? error.message : "Internal error") },
      { status: 500 }
    );
  }
}
