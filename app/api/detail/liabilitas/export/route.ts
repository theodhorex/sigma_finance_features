import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";
import { LiabilitasStatus } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = (searchParams.get("mode") || "OUTSTANDING").toUpperCase();
    const yearParam = searchParams.get("year");
    const monthParam = searchParams.get("month");
    const year = yearParam !== null && yearParam !== "" ? parseInt(yearParam, 10) : null;
    const month =
      monthParam !== null && monthParam !== "" && monthParam !== "ALL"
        ? parseInt(monthParam, 10)
        : null;
    const kategori = searchParams.get("kategori") || null;
    const statusParam = searchParams.get("status") || null;
    const q = searchParams.get("q") ?? "";

    const where: Record<string, unknown> = {};

    if (mode === "ORIGINATION") {
      if (year !== null) {
        if (month !== null) {
          where.tanggal = {
            gte: new Date(year, month, 1),
            lte: new Date(year, month + 1, 0, 23, 59, 59, 999),
          };
        } else {
          where.tanggal = {
            gte: new Date(year, 0, 1),
            lte: new Date(year, 11, 31, 23, 59, 59, 999),
          };
        }
      }
    } else {
      // OUTSTANDING mode (default) - Hutang aktif bersaldo sisa per akhir periode
      where.sisa = { gt: 0 };
      if (year !== null) {
        const targetDate =
          month !== null
            ? new Date(year, month + 1, 0, 23, 59, 59, 999)
            : new Date(year, 11, 31, 23, 59, 59, 999);
        where.tanggal = { lte: targetDate };
      }
    }

    if (kategori) where.kategori = kategori;
    if (statusParam && Object.values(LiabilitasStatus).includes(statusParam as LiabilitasStatus)) {
      where.status = statusParam as LiabilitasStatus;
      if (statusParam === LiabilitasStatus.LUNAS && mode === "OUTSTANDING") {
        delete where.sisa;
      }
    }

    if (q) {
      where.OR = [
        { nama: { contains: q } },
        { pihakPemberi: { contains: q } },
        { catatan: { contains: q } },
        { kategori: { contains: q } },
      ];
    }

    const rows = await prisma.liabilitas.findMany({
      where,
      orderBy: [{ jatuhTempo: { sort: "asc", nulls: "last" } }, { tanggal: "desc" }],
    });

    const excelData = rows.map((r, idx) => {
      const d = new Date(r.tanggal);
      const tglStr = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
      const jtStr = r.jatuhTempo
        ? `${r.jatuhTempo.getDate()}/${r.jatuhTempo.getMonth() + 1}/${r.jatuhTempo.getFullYear()}`
        : "-";

      return {
        "No": idx + 1,
        "Tanggal": tglStr,
        "Nama Kewajiban": r.nama,
        "Kategori": r.kategori,
        "Kreditor / Pihak Ketiga": r.pihakPemberi || "-",
        "Jatuh Tempo": jtStr,
        "Mata Uang": r.mataUang,
        "Nominal (Pokok)": Number(r.nominal),
        "Terbayar": Number(r.terbayar),
        "Sisa Hutang": Number(r.sisa),
        "Status": r.status,
        "Catatan": r.catatan || "",
      };
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(excelData);
    ws["!cols"] = [
      { wch: 6 },
      { wch: 14 },
      { wch: 28 },
      { wch: 20 },
      { wch: 24 },
      { wch: 14 },
      { wch: 10 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
      { wch: 14 },
      { wch: 30 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Liabilitas");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const monthLabel = month !== null ? String(month + 1).padStart(2, "0") : "Semua";
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Liabilitas_${mode}_${year || "Semua"}_${monthLabel}.xlsx"`,
      },
    });
  } catch (error) {
    console.error("Error exporting liabilitas:", error);
    return NextResponse.json({ error: "Gagal mengekspor data liabilitas." }, { status: 500 });
  }
}
