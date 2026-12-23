import { NextRequest, NextResponse } from "next/server";
import { buatTemplate, type Jenis } from "@/lib/persediaan-impor";

export async function GET(req: NextRequest) {
  const jenis = req.nextUrl.searchParams.get("jenis") as Jenis;
  if (!["produk", "bom", "nota", "penjualan"].includes(jenis)) return NextResponse.json({ error: "Jenis tidak valid." }, { status: 400 });
  return new NextResponse(new Uint8Array(buatTemplate(jenis)), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="template-${jenis}.xlsx"` },
  });
}
