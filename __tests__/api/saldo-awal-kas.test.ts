import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/saldo-awal/kas/route";
import { POST as depresiasiPost } from "@/app/api/depresiasi/post/route";

const post = (url: string, body: unknown) =>
  new NextRequest(`http://localhost:3000${url}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

describe("POST/GET /api/saldo-awal/kas", () => {
  let awal: { nominal: number; cutoff: string | null };

  beforeAll(async () => {
    awal = await (await GET()).json();
  });

  // Kembalikan kondisi semula (endpoint ini mengganti saldo kas awal yang ada).
  afterAll(async () => {
    await POST(post("/api/saldo-awal/kas", { nominal: awal.nominal, cutoff: awal.cutoff?.slice(0, 10) }));
  });

  it("menolak nominal non-angka dan cutoff tidak valid", async () => {
    expect((await POST(post("/api/saldo-awal/kas", { nominal: "abc" }))).status).toBe(400);
    expect((await POST(post("/api/saldo-awal/kas", { nominal: 10, cutoff: "01-01-2099" }))).status).toBe(400);
  });

  it("menyimpan, mengganti (tidak menggandakan), dan menghapus saldo kas awal", async () => {
    await POST(post("/api/saldo-awal/kas", { nominal: 1000, cutoff: "2099-01-01" }));
    await POST(post("/api/saldo-awal/kas", { nominal: 2500, cutoff: "2099-01-01" }));
    const sesudah = await (await GET()).json();
    expect(sesudah.nominal).toBe(2500);

    await POST(post("/api/saldo-awal/kas", { nominal: 0 }));
    expect((await (await GET()).json()).nominal).toBe(0);
  });
});

describe("POST /api/depresiasi/post", () => {
  it("menolak bulan di luar 0-11 dan input kosong", async () => {
    expect((await depresiasiPost(post("/api/depresiasi/post", { year: 2099, month: 12 }))).status).toBe(400);
    expect((await depresiasiPost(post("/api/depresiasi/post", {}))).status).toBe(400);
  });
});
