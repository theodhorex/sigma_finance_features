import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getNeracaPilar, parsePilar } from "@/lib/server/neraca";
import type { PilarParam } from "@/lib/types/neraca";
import { isValidPilar } from "../lib/validation";
import NeracaClientContainer from "./NeracaClientContainer";

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export function NeracaSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Memuat data neraca pilar">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-[120px] rounded-[var(--radius-card)]" />
        ))}
      </div>
      <div className="skeleton h-[56px] rounded-[var(--radius-card)]" />
      <div className="skeleton h-[420px] rounded-[var(--radius-card)]" />
    </div>
  );
}

async function NeracaContent({
  pilar,
  searchParams,
  basePath,
}: {
  pilar: PilarParam;
  searchParams: SP;
  basePath?: string;
}) {
  const pilarEnum = parsePilar(pilar);
  if (!pilarEnum) {
    notFound();
  }

  const sp = await searchParams;
  await connection();
  const now = new Date();

  const rawMonth = one(sp.month);
  const rawYear = one(sp.year);
  const month = rawMonth
    ? Math.min(12, Math.max(1, Number(rawMonth) || now.getMonth() + 1))
    : now.getMonth() + 1;
  const year = rawYear ? Number(rawYear) || now.getFullYear() : now.getFullYear();
  const showInactive = one(sp.includeInactive) === "true";

  const data = await getNeracaPilar(pilarEnum, {
    month,
    year,
    includeInactive: true,
  });

  return (
    <NeracaClientContainer
      initialData={data}
      pilar={pilar}
      month={month}
      year={year}
      initialShowInactive={showInactive}
      basePath={basePath}
    />
  );
}

export default async function PilarPage({
  pilar,
  searchParams,
  basePath,
}: {
  pilar: string;
  searchParams: SP;
  basePath?: string;
}) {
  if (!isValidPilar(pilar)) {
    notFound();
  }

  return (
    <Suspense fallback={<NeracaSkeleton />}>
      <NeracaContent pilar={pilar} searchParams={searchParams} basePath={basePath} />
    </Suspense>
  );
}
