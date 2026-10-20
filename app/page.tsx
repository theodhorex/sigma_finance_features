import { Suspense } from "react";
import { connection } from "next/server";
import type { Entity } from "@/lib/types/dashboard";
import { getChart, getDashboard } from "@/lib/api";
import SummaryCards from "./components/SummaryCards";
import TopExpenseCategories from "./components/TopExpenseCategories";
import RecentUploads from "./components/RecentUploads";
import ReportPanel from "./components/ReportPanel";
import ChartCard from "./components/ChartCard";
import PdfCard from "./components/PdfCard";

const ENTITIES: Entity[] = ["all", "robotics", "store", "project"];

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Memuat dashboard">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-[148px]" />)}
      </div>
      <div className="skeleton h-72" />
      <div className="skeleton h-96" />
    </div>
  );
}

async function DashboardContent({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  await connection(); // new Date() di bawah berubah tiap request -> jangan ikut di-prerender
  const now = new Date();
  const month = Math.min(12, Math.max(1, Number(one(sp.month)) || now.getMonth() + 1));
  const year = Number(one(sp.year)) || now.getFullYear();
  const e = one(sp.entity) as Entity;
  const entity: Entity = ENTITIES.includes(e) ? e : "all";

  const [data, chart] = await Promise.all([
    getDashboard(month, year, entity),
    getChart("monthly", month, year, entity),
  ]);

  const tabHref = (t: Entity) => {
    const q = new URLSearchParams({ month: String(month), year: String(year) });
    if (t !== "all") q.set("entity", t);
    return `/?${q}`;
  };

  return (
    <div className="space-y-6">
      <SummaryCards data={data} />
      <div className="grid grid-cols-1 items-start gap-6 min-[1700px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <TopExpenseCategories items={data.topExpenseCategories} />
        <RecentUploads items={data.recentUploads} />
      </div>
      <ReportPanel data={data} entity={entity} tabHref={tabHref} />
      <ChartCard initial={chart} month={month} year={year} entity={entity} />
      <PdfCard month={month} year={year} />
    </div>
  );
}

export default function Page({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}
