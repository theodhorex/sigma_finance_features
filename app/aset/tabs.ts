import type { RouteTabItem } from "@/app/components/ui/RouteTabs";

export const ASET_TABS: RouteTabItem[] = [
  { href: "/aset", label: "Ringkasan" },
  { href: "/aset/kas-berjalan", label: "Kas Berjalan" },
  { href: "/aset/inventaris", label: "Inventaris dan Penyusutan" },
  { href: "/aset/aset-tetap", label: "Aset Tetap" },
  { href: "/aset/akumulasi-penyusutan", label: "Akumulasi Penyusutan" },
];

export type SearchParamsInput =
  | Record<string, string | string[] | undefined | null>
  | URLSearchParams
  | string
  | undefined
  | null;

/**
 * Menyusun URL pengalihan lengkap dengan query string dari parameter pencarian.
 */
export function buildRedirectUrl(basePath: string, searchParams?: SearchParamsInput): string {
  if (!searchParams) return basePath;

  if (typeof searchParams === "string") {
    const trimmed = searchParams.trim();
    if (!trimmed) return basePath;
    const clean = trimmed.startsWith("?") ? trimmed.slice(1) : trimmed;
    return clean ? `${basePath}?${clean}` : basePath;
  }

  if (searchParams instanceof URLSearchParams) {
    const qs = searchParams.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  const sp = new URLSearchParams();
  for (const [key, val] of Object.entries(searchParams)) {
    if (val === undefined || val === null) continue;
    if (Array.isArray(val)) {
      for (const item of val) {
        if (item !== undefined && item !== null) {
          sp.append(key, String(item));
        }
      }
    } else {
      sp.append(key, String(val));
    }
  }

  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
