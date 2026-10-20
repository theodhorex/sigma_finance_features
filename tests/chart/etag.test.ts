import { describe, expect, it } from "vitest";
import { etagMatches, makeEtag } from "@/lib/chart-etag";

describe("makeEtag", () => {
  it("sama untuk isi sama, beda untuk isi beda", () => {
    expect(makeEtag('{"a":1}')).toBe(makeEtag('{"a":1}'));
    expect(makeEtag('{"a":1}')).not.toBe(makeEtag('{"a":2}'));
  });
  it("berbentuk string bertanda kutip", () => {
    expect(makeEtag("x")).toMatch(/^"[A-Za-z0-9_-]{16}"$/);
  });
});

describe("etagMatches", () => {
  const e = makeEtag("isi");
  it("cocok persis", () => expect(etagMatches(e, e)).toBe(true));
  it("cocok bentuk lemah W/", () => expect(etagMatches(`W/${e}`, e)).toBe(true));
  it("cocok di dalam daftar", () => expect(etagMatches(`"zzz", ${e}`, e)).toBe(true));
  it("cocok untuk *", () => expect(etagMatches("*", e)).toBe(true));
  it("tidak cocok bila beda", () => expect(etagMatches('"lain"', e)).toBe(false));
  it("tidak cocok bila header kosong/null", () => {
    expect(etagMatches(null, e)).toBe(false);
    expect(etagMatches("", e)).toBe(false);
  });
});
