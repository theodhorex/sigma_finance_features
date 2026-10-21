import { describe, expect, it } from "vitest";
import {
  buildListQueryString,
  buildTransactionListUrl,
} from "@/app/components/list/helpers";

describe("Transaction List URL & Query Parameter Builder", () => {
  describe("Pemasukan query parameter builder", () => {
    it("generates exact parameters for default month and year", () => {
      const url = buildTransactionListUrl("/pemasukan", {
        month: 10,
        year: 2026,
      });
      expect(url).toBe("/pemasukan?month=10&year=2026");
    });

    it("generates identical query string with liniBisnis, akunTujuan, mataUang, and q", () => {
      const url = buildTransactionListUrl("/pemasukan", {
        month: 10,
        year: 2026,
        liniBisnis: "[Robotics] Online",
        akunTujuan: "Mandiri",
        mataUang: "IDR",
        q: "Ichibot",
      });
      const parsed = new URL(`http://localhost${url}`);
      expect(parsed.pathname).toBe("/pemasukan");
      expect(parsed.searchParams.get("month")).toBe("10");
      expect(parsed.searchParams.get("year")).toBe("2026");
      expect(parsed.searchParams.get("liniBisnis")).toBe("[Robotics] Online");
      expect(parsed.searchParams.get("akunTujuan")).toBe("Mandiri");
      expect(parsed.searchParams.get("mataUang")).toBe("IDR");
      expect(parsed.searchParams.get("q")).toBe("Ichibot");
      expect(parsed.searchParams.get("page")).toBeNull();
    });

    it("omits empty string or undefined filter parameters", () => {
      const url = buildTransactionListUrl("/pemasukan", {
        month: 10,
        year: 2026,
        liniBisnis: "",
        akunTujuan: undefined,
        mataUang: null,
        q: "",
      });
      expect(url).toBe("/pemasukan?month=10&year=2026");
    });
  });

  describe("Pengeluaran query parameter builder", () => {
    it("generates exact parameters with kategori, sumberAkun, mataUang, and q", () => {
      const url = buildTransactionListUrl("/pengeluaran", {
        month: 10,
        year: 2026,
        kategori: "Operasional",
        sumberAkun: "BNI",
        mataUang: "USD",
        q: "Hosting",
        page: 2,
        limit: 25,
      });
      const parsed = new URL(`http://localhost${url}`);
      expect(parsed.pathname).toBe("/pengeluaran");
      expect(parsed.searchParams.get("month")).toBe("10");
      expect(parsed.searchParams.get("year")).toBe("2026");
      expect(parsed.searchParams.get("kategori")).toBe("Operasional");
      expect(parsed.searchParams.get("sumberAkun")).toBe("BNI");
      expect(parsed.searchParams.get("mataUang")).toBe("USD");
      expect(parsed.searchParams.get("q")).toBe("Hosting");
      expect(parsed.searchParams.get("page")).toBe("2");
      expect(parsed.searchParams.get("limit")).toBe("25");
    });
  });

  describe("Pindah Akun query parameter builder", () => {
    it("generates exact parameters with dariAkun, keAkun, and q", () => {
      const url = buildTransactionListUrl("/pindah-akun", {
        month: 10,
        year: 2026,
        dariAkun: "Mandiri",
        keAkun: "BNI",
        q: "Transfer Kas",
      });
      const parsed = new URL(`http://localhost${url}`);
      expect(parsed.pathname).toBe("/pindah-akun");
      expect(parsed.searchParams.get("month")).toBe("10");
      expect(parsed.searchParams.get("year")).toBe("2026");
      expect(parsed.searchParams.get("dariAkun")).toBe("Mandiri");
      expect(parsed.searchParams.get("keAkun")).toBe("BNI");
      expect(parsed.searchParams.get("q")).toBe("Transfer Kas");
      expect(parsed.searchParams.has("mataUang")).toBe(false);
    });

    it("generates identical export URL parameters", () => {
      const exportParams = {
        month: 10,
        year: 2026,
        dariAkun: "Mandiri",
        keAkun: "BNI",
      };
      const qs = buildListQueryString(exportParams);
      expect(qs).toBe("month=10&year=2026&dariAkun=Mandiri&keAkun=BNI");
      const exportUrl = `/api/pindah-akun/export?${qs}`;
      expect(exportUrl).toBe(
        "/api/pindah-akun/export?month=10&year=2026&dariAkun=Mandiri&keAkun=BNI"
      );
    });
  });
});
