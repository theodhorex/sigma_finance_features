import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

// connection() hanya berlaku di dalam lingkup permintaan Next, jadi ditiru di tes.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: vi.fn().mockResolvedValue(undefined),
}));

import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/saldo-awal/kas/route";
import { prisma } from "@/lib/prisma";
import * as saldoAwalService from "@/lib/server/saldo-awal";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: vi.fn(),
  },
}));

describe("Route /api/saldo-awal/kas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET", () => {
    it("mengembalikan 200 dan data saldo awal", async () => {
      vi.spyOn(saldoAwalService, "getSaldoKasAwal").mockResolvedValueOnce({
        nominal: 50_000_000,
        cutoff: "2026-10-01",
      });

      const res = await GET();
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json).toEqual({ nominal: 50_000_000, cutoff: "2026-10-01" });
    });

    it("mengembalikan 500 generik saat terjadi kegagalan server", async () => {
      vi.spyOn(saldoAwalService, "getSaldoKasAwal").mockRejectedValueOnce(
        new Error("Database disconnected"),
      );
      vi.spyOn(console, "error").mockImplementation(() => {});

      const res = await GET();
      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json.error).toBe("Gagal mengambil data saldo kas awal.");
    });
  });

  describe("POST", () => {
    it("berhasil menyimpan saldo kas awal dan mengembalikan success: true", async () => {
      vi.mocked(prisma.$transaction).mockImplementation(async (cb) => {
        return (cb as (tx: unknown) => Promise<unknown>)({});
      });
      vi.spyOn(saldoAwalService, "terapkanSaldoKasAwal").mockResolvedValueOnce({
        nominal: 50_000_000,
        cutoff: "2026-10-01",
      });

      const req = new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nominal: 50_000_000, cutoff: "2026-10-01" }),
      });

      const res = await POST(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json).toEqual({
        success: true,
        nominal: 50_000_000,
        cutoff: "2026-10-01",
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it("berhasil menghapus saldo kas awal dengan nominal 0", async () => {
      vi.mocked(prisma.$transaction).mockImplementation(async (cb) => {
        return (cb as (tx: unknown) => Promise<unknown>)({});
      });
      vi.spyOn(saldoAwalService, "terapkanSaldoKasAwal").mockResolvedValueOnce({
        nominal: 0,
        cutoff: null,
      });

      const req = new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nominal: 0 }),
      });

      const res = await POST(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json).toEqual({
        success: true,
        nominal: 0,
        cutoff: null,
      });
    });

    it("menolak payload tidak valid / bukan JSON dengan 400", async () => {
      const req = new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "invalid json string",
      });

      const res = await POST(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toBe("Payload harus berupa objek JSON valid.");
    });

    it("menolak nominal negatif atau bukan angka dengan 400", async () => {
      const badBodies = [{ nominal: -100 }, { nominal: "bukan-angka" }];

      for (const b of badBodies) {
        const req = new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(b),
        });

        const res = await POST(req);
        expect(res.status).toBe(400);
        const json = await res.json();
        expect(json.error).toContain("Nominal");
      }
    });

    it("menolak cutoff tidak valid (2026-02-31) dengan 400", async () => {
      const req = new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nominal: 50_000_000, cutoff: "2026-02-31" }),
      });

      const res = await POST(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toContain("cutoff");
    });

    it("mengembalikan 500 tanpa membocorkan detail internal saat transaksi gagal", async () => {
      vi.mocked(prisma.$transaction).mockRejectedValueOnce(
        new Error("Connection reset by peer: password=secret"),
      );
      vi.spyOn(console, "error").mockImplementation(() => {});

      const req = new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nominal: 50_000_000, cutoff: "2026-10-01" }),
      });

      const res = await POST(req);
      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json.error).toBe("Gagal menyimpan saldo kas awal.");
      expect(json.error).not.toContain("password");
    });
  });
});
