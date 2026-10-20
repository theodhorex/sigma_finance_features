import Link from "next/link";
import type { LiabilitasQueryParams } from "@/lib/types/liabilitas";

interface Props {
  page: number;
  totalPages: number;
  total: number;
  params: LiabilitasQueryParams;
  basePath?: string;
}

function buildPageHref(targetPage: number, params: LiabilitasQueryParams, basePath: string): string {
  const sp = new URLSearchParams();
  if (params.mode && params.mode !== "OUTSTANDING") sp.set("mode", params.mode);
  if (params.month) sp.set("month", String(params.month));
  if (params.year) sp.set("year", String(params.year));
  if (params.kategori) sp.set("kategori", params.kategori);
  if (params.status) sp.set("status", params.status);
  if (params.q) sp.set("q", params.q);
  sp.set("page", String(targetPage));
  return `${basePath}?${sp.toString()}`;
}

export default function LiabilitasPagination({
  page,
  totalPages,
  total,
  params,
  basePath = "/liabilitas",
}: Props) {
  if (totalPages <= 1) return null;

  // Window 5 halaman
  const start = Math.max(1, Math.min(totalPages - 4, page - 2));
  const count = Math.min(5, totalPages);
  const pages = Array.from({ length: count }, (_, i) => start + i);

  return (
    <nav
      aria-label="Paginasi tabel liabilitas"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 text-xs"
    >
      <p className="text-muted">
        Halaman {page} dari {totalPages} ({total.toLocaleString("id-ID")} kewajiban)
      </p>

      <div className="flex items-center gap-1.5">
        {page > 1 ? (
          <Link
            href={buildPageHref(page - 1, params, basePath)}
            aria-label="Halaman sebelumnya"
            className="btn btn-ghost h-8 px-2.5 text-xs text-muted hover:text-fg"
          >
            ← Prev
          </Link>
        ) : (
          <span
            className="btn btn-ghost h-8 cursor-not-allowed opacity-40 px-2.5 text-xs text-muted"
            aria-disabled="true"
          >
            ← Prev
          </span>
        )}

        {pages.map((p) => {
          const isCurrent = p === page;
          return isCurrent ? (
            <span
              key={p}
              aria-current="page"
              className="inline-flex size-8 items-center justify-center rounded-[var(--radius-ctl)] bg-pill text-xs font-semibold text-pill-fg"
            >
              {p}
            </span>
          ) : (
            <Link
              key={p}
              href={buildPageHref(p, params, basePath)}
              aria-label={`Ke halaman ${p}`}
              className="btn btn-ghost size-8 p-0 text-xs text-muted hover:text-fg"
            >
              {p}
            </Link>
          );
        })}

        {page < totalPages ? (
          <Link
            href={buildPageHref(page + 1, params, basePath)}
            aria-label="Halaman berikutnya"
            className="btn btn-ghost h-8 px-2.5 text-xs text-muted hover:text-fg"
          >
            Next →
          </Link>
        ) : (
          <span
            className="btn btn-ghost h-8 cursor-not-allowed opacity-40 px-2.5 text-xs text-muted"
            aria-disabled="true"
          >
            Next →
          </span>
        )}
      </div>
    </nav>
  );
}
