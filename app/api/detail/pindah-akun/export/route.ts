import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const year = searchParams.get("year") ? parseInt(searchParams.get("year")!, 10) : null;
    const month = searchParams.get("month") !== null && searchParams.get("month") !== ""
      ? parseInt(searchParams.get("month")!, 10)
      : null;
    const dariAkun = searchParams.get("dariAkun") || null;
    const keAkun = searchParams.get("keAkun") || null;

    const where: Record<string, unknown> = {};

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

    if (dariAkun) where.dariAkun = dariAkun;
    if (keAkun) where.keAkun = keAkun;

    const rows = await prisma.pindahAkun.findMany({
      where,
      orderBy: { tanggal: "desc" },
    });

    const excelData = rows.map((r, idx) => {
      const d = new Date(r.tanggal);
      const tglStr = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;

      return {
        "No": idx + 1,
        "Tanggal": tglStr,
        "Dari Akun": r.dariAkun,
        "Mata Uang Asal": r.mataUangAsal,
        "Ke Akun": r.keAkun,
        "Mata Uang Tujuan": r.mataUangTujuan,
        "Nominal": Number(r.nominal),
        "Catatan": r.catatan || "",
      };
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(excelData);
    ws["!cols"] = [
      { wch: 6 },
      { wch: 14 },
      { wch: 25 },
      { wch: 15 },
      { wch: 25 },
      { wch: 16 },
      { wch: 16 },
      { wch: 35 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, "Pindah Akun");

    const fileBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const todayStr = new Date().toISOString().split("T")[0];
    const filename = `Mutasi_Pindah_Akun_Sigma_Finance_${todayStr}.xlsx`;

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Error exporting pindah akun:", error);
    return NextResponse.json(
      { error: "Gagal meng-generate file excel: " + (error instanceof Error ? error.message : "Internal error") },
      { status: 500 }
    );
  }
}
