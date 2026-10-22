import { buildRedirectUrl, type SearchParamsInput } from "@/app/aset/tabs";

/** Alamat tujuan untuk rute lama /neraca/<pilar> setelah tiap pilar punya halaman sendiri. */
const PILAR_REDIRECT_PATH: Record<string, string> = {
  aset: "/aset",
  liabilitas: "/liabilitas/ringkasan",
  ekuitas: "/ekuitas",
};

/** Menyusun alamat pengalihan lengkap dengan kueri; null bila pilar tidak dikenal. */
export function resolvePilarRedirect(pilar: string, searchParams?: SearchParamsInput): string | null {
  const key = (pilar ?? "").toLowerCase();
  if (!Object.hasOwn(PILAR_REDIRECT_PATH, key)) return null;
  return buildRedirectUrl(PILAR_REDIRECT_PATH[key], searchParams);
}
