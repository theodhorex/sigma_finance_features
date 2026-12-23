import { NextResponse } from "next/server";
import { penggunaSaatIni } from "@/lib/auth";

export async function GET() {
  const a = await penggunaSaatIni();
  return a ? NextResponse.json({ username: a.username, nama: a.nama, peran: a.peran }) : NextResponse.json({ error: "Belum masuk." }, { status: 401 });
}
