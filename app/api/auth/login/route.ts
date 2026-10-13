import { NextRequest, NextResponse } from "next/server";
import { checkPassword, createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { password } = body;

    if (!password || !checkPassword(password)) {
      return NextResponse.json({ error: "Password salah. Silakan coba lagi." }, { status: 401 });
    }

    const res = NextResponse.json({ success: true, message: "Login berhasil." });
    res.cookies.set(SESSION_COOKIE_NAME, createSessionToken(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 hari
      path: "/",
    });

    return res;
  } catch (error) {
    return NextResponse.json({ error: "Permintaan login tidak valid." }, { status: 400 });
  }
}
