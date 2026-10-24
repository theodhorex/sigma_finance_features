import { Suspense } from "react";
import { connection } from "next/server";
import type { Entity } from "@/lib/types/dashboard";
import { getChart, getDashboard } from "@/lib/api";
import SummaryCards from "./components/SummaryCards";
import TopExpenseCategories from "./components/TopExpenseCategories";
import RecentUploads from "./components/RecentUploads";
import ReportPanel from "./components/ReportPanel";
import ChartCard from "./components/ChartCard";
import PeriodPicker from "./components/PeriodPicker";
import { buildPeriodHref, normalizeMonth, normalizeYear } from "./components/periodHelpers";

const ENTITIES: Entity[] = ["all", "robotics", "store", "project"];

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Memuat Dashboard">
      <div className="skeleton h-[68px]" />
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
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const month = normalizeMonth(one(sp.month), currentMonth);
  const year = normalizeYear(one(sp.year), currentYear);
  const e = one(sp.entity) as Entity;
  const entity: Entity = ENTITIES.includes(e) ? e : "all";

  const [data, chart] = await Promise.all([
    getDashboard(month, year, entity),
    getChart("monthly", month, year, entity),
  ]);

  const tabHref = (t: Entity) =>
    buildPeriodHref("/", { month, year }, { entity: t !== "all" ? t : undefined });

  return (
    <div className="space-y-6">
      <PeriodPicker
        month={month}
        year={year}
        currentMonth={currentMonth}
        currentYear={currentYear}
        entity={entity}
      />
      <SummaryCards data={data} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <ChartCard key={`chart-${month}-${year}`} initial={chart} month={month} year={year} entity={entity} />
        <TopExpenseCategories items={data.topExpenseCategories} />
      </div>
      <RecentUploads items={data.recentUploads} />
      <ReportPanel data={data} entity={entity} tabHref={tabHref} />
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
