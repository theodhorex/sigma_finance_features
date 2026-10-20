import { createHash } from "node:crypto";

/** ETag kuat dari isi respons (hash SHA-1, base64url, 16 karakter). Dipakai route handler saja. */
export function makeEtag(body: string): string {
  return `"${createHash("sha1").update(body).digest("base64url").slice(0, 16)}"`;
}

/** Cocokkan header If-None-Match (daftar, "*", atau bentuk lemah W/) dengan ETag saat ini (perbandingan lemah, RFC 9110 13.1.2). */
export function etagMatches(ifNoneMatch: string | null | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  const value = ifNoneMatch.trim();
  if (value === "*") return true;
  const strip = (t: string) => t.trim().replace(/^W\//, "");
  return value.split(",").some((t) => strip(t) === strip(etag));
}
