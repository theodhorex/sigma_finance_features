import { connection } from "next/server";
import { MONTH_NAMES } from "@/lib/format";
import { getLiabilitasList } from "@/lib/server/liabilitas";
import LiabilitasSummaryCards from "./LiabilitasSummaryCards";
import LiabilitasFilters from "./LiabilitasFilters";
import LiabilitasClientView from "./LiabilitasClientView";

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

interface Props {
  searchParams: SP;
  basePath?: string;
  lockedKategori?: string;
}

export default async function LiabilitasPageContent({
  searchParams,
  basePath = "/liabilitas",
  lockedKategori,
}: Props) {
  const sp = await searchParams;
  await connection();

  const now = new Date();
  const rawMode = one(sp.mode)?.toUpperCase();
  const mode: "OUTSTANDING" | "ORIGINATION" =
    rawMode === "ORIGINATION" ? "ORIGINATION" : "OUTSTANDING";

  const rawMonth = one(sp.month);
  const rawYear = one(sp.year);
  const month = rawMonth ? Math.min(12, Math.max(1, Number(rawMonth) || now.getMonth() + 1)) : now.getMonth() + 1;
  const year = rawYear ? Number(rawYear) || now.getFullYear() : now.getFullYear();

  const page = Math.max(1, Number(one(sp.page)) || 1);
  const limit = Math.min(100, Math.max(1, Number(one(sp.limit)) || 25));
  const q = one(sp.q) ?? "";
  const kategori = lockedKategori || one(sp.kategori) || "";
  const status = one(sp.status) ?? "";

  const queryParams = {
    mode,
    month,
    year,
    page,
    limit,
    q: q || undefined,
    kategori: kategori || undefined,
    status: status || undefined,
  };

  const data = await getLiabilitasList(queryParams);
  const periodLabel = `${MONTH_NAMES[month - 1]} ${year}`;

  return (
    <div className="space-y-6">
      {/* 3 Kartu Ringkasan (Pokok, Terbayar, Sisa) */}
      <LiabilitasSummaryCards meta={data.meta} />

      {/* Filter Bar, Mode Switcher & Ekspor */}
      <LiabilitasFilters
        mode={mode}
        month={month}
        year={year}
        q={q}
        kategori={kategori}
        status={status}
        options={data.options}
        totalFound={data.meta.total}
        basePath={basePath}
        lockedKategori={lockedKategori}
      />

      {/* Tabel, Modal Bayar, & Paginasi */}
      <LiabilitasClientView
        rows={data.rows}
        periodLabel={periodLabel}
        page={data.meta.page}
        totalPages={data.meta.totalPages}
        total={data.meta.total}
        params={queryParams}
        basePath={basePath}
      />
    </div>
  );
}
