import { describe, expect, it } from "vitest";
import { formatUploadStatus } from "@/app/components/reportHelpers";

describe("formatUploadStatus", () => {
  it("maps PROCESSED to Berhasil diproses", () => {
    expect(formatUploadStatus("PROCESSED")).toBe("Berhasil diproses");
  });

  it("maps FAILED to Gagal", () => {
    expect(formatUploadStatus("FAILED")).toBe("Gagal");
  });

  it("maps PENDING to Menunggu", () => {
    expect(formatUploadStatus("PENDING")).toBe("Menunggu");
  });

  it("returns original status when unrecognized", () => {
    expect(formatUploadStatus("UNKNOWN")).toBe("UNKNOWN");
  });
});
