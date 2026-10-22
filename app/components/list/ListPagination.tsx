import Link from "next/link";
import { calculatePaginationWindow, buildListQueryString } from "./helpers";

export interface ListPaginationProps {
  page: number;
  totalPages: number;
  total: number;
  basePath: string;
  params: Record<string, string | number | undefined | null>;
  itemLabel?: string;
  ariaLabel?: string;
}

function buildPageHref(
  basePath: string,
  targetPage: number,
  params: Record<string, string | number | undefined | null>
): string {
  const qs = buildListQueryString({ ...params, page: targetPage });
  return `${basePath}${qs ? `?${qs}` : ""}`;
}

export default function ListPagination({
  page,
  totalPages,
  total,
  basePath,
  params,
  itemLabel = "transaksi",
  ariaLabel = "Paginasi tabel",
}: ListPaginationProps) {
  if (totalPages <= 1) return null;

  const pages = calculatePaginationWindow(page, totalPages, 5);

  return (
    <nav
      aria-label={ariaLabel}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 text-xs"
    >
      <p className="text-muted">
        Halaman {page} dari {totalPages} ({total.toLocaleString("id-ID")} {itemLabel})
      </p>

      <div className="flex items-center gap-1.5">
        {page > 1 ? (
          <Link
            href={buildPageHref(basePath, page - 1, params)}
            aria-label="Halaman sebelumnya"
            className="btn btn-ghost h-8 px-2.5 text-xs text-muted hover:text-fg"
          >
            ← Sebelumnya
          </Link>
        ) : (
          <span
            className="btn btn-ghost h-8 cursor-not-allowed opacity-40 px-2.5 text-xs text-muted"
            aria-disabled="true"
          >
            ← Sebelumnya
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
              href={buildPageHref(basePath, p, params)}
              aria-label={`Ke halaman ${p}`}
              className="btn btn-ghost size-8 p-0 text-xs text-muted hover:text-fg"
            >
              {p}
            </Link>
          );
        })}

        {page < totalPages ? (
          <Link
            href={buildPageHref(basePath, page + 1, params)}
            aria-label="Halaman berikutnya"
            className="btn btn-ghost h-8 px-2.5 text-xs text-muted hover:text-fg"
          >
            Berikutnya →
          </Link>
        ) : (
          <span
            className="btn btn-ghost h-8 cursor-not-allowed opacity-40 px-2.5 text-xs text-muted"
            aria-disabled="true"
          >
            Berikutnya →
          </span>
        )}
      </div>
    </nav>
  );
}
