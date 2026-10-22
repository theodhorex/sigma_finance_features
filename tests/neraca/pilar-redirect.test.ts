import { describe, expect, it } from "vitest";
import { resolvePilarRedirect } from "@/app/neraca/lib/redirect";

describe("resolvePilarRedirect", () => {
  it("mengalihkan ketiga pilar lama ke alamat baru", () => {
    expect(resolvePilarRedirect("aset")).toBe("/aset");
    expect(resolvePilarRedirect("liabilitas")).toBe("/liabilitas/ringkasan");
    expect(resolvePilarRedirect("ekuitas")).toBe("/ekuitas");
  });

  it("meneruskan seluruh string kueri", () => {
    expect(resolvePilarRedirect("liabilitas", { month: "3", year: "2026" })).toBe(
      "/liabilitas/ringkasan?month=3&year=2026"
    );
    expect(resolvePilarRedirect("ekuitas", { includeInactive: "true", multi: ["a", "b"] })).toBe(
      "/ekuitas?includeInactive=true&multi=a&multi=b"
    );
    expect(resolvePilarRedirect("aset", "?month=1")).toBe("/aset?month=1");
  });

  it("tidak peka huruf besar dan mengembalikan null untuk pilar tidak dikenal", () => {
    expect(resolvePilarRedirect("Liabilitas")).toBe("/liabilitas/ringkasan");
    expect(resolvePilarRedirect("lainnya")).toBeNull();
    expect(resolvePilarRedirect("")).toBeNull();
    expect(resolvePilarRedirect("constructor")).toBeNull();
  });
});
