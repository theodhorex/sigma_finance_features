import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { normalisasiGalat } from "@/lib/server/upload-detail";

describe("normalisasiGalat", () => {
  it("mengambil entri { baris, pesan } yang sah", () => {
    expect(normalisasiGalat([{ baris: 3, pesan: "Tanggal salah" }, { baris: "5", pesan: "x" }])).toEqual([
      { baris: 3, pesan: "Tanggal salah" }, { baris: 5, pesan: "x" },
    ]);
  });
  it("membuang entri rusak dan bukan larik", () => {
    expect(normalisasiGalat(null)).toEqual([]);
    expect(normalisasiGalat({ a: 1 })).toEqual([]);
    expect(normalisasiGalat([null, 5, { baris: 1 }, { pesan: 7 }])).toEqual([]);
    expect(normalisasiGalat([{ pesan: "tanpa baris" }])).toEqual([{ baris: 0, pesan: "tanpa baris" }]);
  });
  it("membatasi 200 entri", () => {
    expect(normalisasiGalat(Array.from({ length: 500 }, (_, i) => ({ baris: i, pesan: "p" })))).toHaveLength(200);
  });
});
