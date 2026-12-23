import { NextResponse } from "next/server";
import { akhiriSesi } from "@/lib/auth";

export async function POST() {
  await akhiriSesi();
  return NextResponse.json({ ok: true });
}
