import "server-only";
import { cacheLife } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { MONTH_NAMES } from "@/lib/format";
import type {
  ChartResponse, DashboardResponse, Entity, NavigationResponse, RecentUpload, TopExpenseCategory,
} from "@/lib/types/dashboard";
import { daysInMonth, monthBounds, yearBounds } from "./dates";
import {
  hitungLabaRugi, hitungNeraca, hitungNilaiBukuAset, kondisiPemasukan, kondisiPengeluaran,
} from "./laporan";
import { getUsdIdrRate, toIdr } from "./kurs";

const n = (v: unknown) => Number(v ?? 0);

export async function getDashboard(month: number, year: number, entity: Entity): Promise<DashboardResponse> {
  const [lr, neraca, aset, uploads] = await Promise.all([
    hitungLabaRugi(year, month, entity),
    hitungNeraca(year, month),
    hitungNilaiBukuAset(year, month),
    prisma.uploadBatch.findMany({
      where: { status: { in: ["PROCESSED", "FAILED"] } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 8,
      select: {
        id: true, filename: true, status: true, createdAt: true,
        _count: { select: { pemasukan: true, pengeluaran: true, aset: true, pindahAkun: true, liabilitas: true } },
      },
    }),
  ]);

  const top: TopExpenseCategory[] = lr.expense.slice(0, 5).map((l, i) => ({
    rank: i + 1, name: l.label, count: l.count ?? 0, amount: l.amount,
    percentOfTop: lr.expense[0].amount > 0 ? Math.round((l.amount / lr.expense[0].amount) * 100) : 0,
  }));

  const recentUploads: RecentUpload[] = uploads.map((u) => {
    const c = u._count;
    const rows: RecentUpload["rows"] = {};
    if (c.pemasukan) rows.income = c.pemasukan;
    if (c.pengeluaran) rows.expense = c.pengeluaran;
    if (c.aset) rows.asset = c.aset;
    if (c.pindahAkun) rows.transfer = c.pindahAkun;
    if (c.liabilitas) rows.liability = c.liabilitas;
    return { id: u.id, fileName: u.filename, rows, status: u.status as "PROCESSED" | "FAILED", uploadedAt: u.createdAt.toISOString() };
  });

  return {
    period: { month, year, label: `${MONTH_NAMES[month - 1]} ${year}` },
    generatedAt: new Date().toISOString(),
    summary: {
      income: { total: lr.totalRevenue, transactionCount: lr.incomeCount },
      expense: { total: lr.totalExpense, transactionCount: lr.expenseCount },
      net: { total: lr.net, status: lr.net >= 0 ? "surplus" : "defisit" },
      assetBookValue: { total: aset.total, assetCount: aset.count },
    },
    topExpenseCategories: top,
    recentUploads,
    profitLoss: { revenue: lr.revenue, totalRevenue: lr.totalRevenue },
    balanceSheet: neraca,
  };
}

interface Bucket { b: number | bigint; mataUang: string; s: unknown }

export async function getChart(mode: "monthly" | "yearly", year: number, month: number, entity: Entity): Promise<ChartResponse> {
  const monthly = mode === "monthly";
  const r = monthly ? monthBounds(year, month) : yearBounds(year);
  const part = (col: string) => (monthly ? Prisma.raw(`DAY(${col})`) : Prisma.raw(`MONTH(${col})`));
  const [rate, inc, exp] = await Promise.all([
    getUsdIdrRate(),
    prisma.$queryRaw<Bucket[]>(Prisma.sql`SELECT ${part("p.tanggal")} AS b, p.mataUang, SUM(p.diterima) AS s FROM Pemasukan p WHERE ${kondisiPemasukan(r, entity)} GROUP BY b, p.mataUang`),
    prisma.$queryRaw<Bucket[]>(Prisma.sql`SELECT ${part("x.tanggal")} AS b, x.mataUang, SUM(x.nominal) AS s FROM Pengeluaran x WHERE ${kondisiPengeluaran(r, entity)} GROUP BY b, x.mataUang`),
  ]);

  const len = monthly ? daysInMonth(year, month) : 12;
  const income = new Array<number>(len).fill(0);
  const expense = new Array<number>(len).fill(0);
  for (const row of inc) income[n(row.b) - 1] += toIdr(n(row.s), row.mataUang, rate);
  for (const row of exp) expense[n(row.b) - 1] += toIdr(n(row.s), row.mataUang, rate);

  const points = Array.from({ length: len }, (_, i) => ({
    label: monthly ? String(i + 1) : MONTH_NAMES[i].slice(0, 3),
    income: Math.round(income[i]),
    expense: Math.round(expense[i]),
  }));2
  const ti = points.reduce((s, p) => s + p.income, 0);
  const te = points.reduce((s, p) => s + p.expense, 0);
  return { mode, totals: { income: ti, expense: te, net: ti - te }, points };
}

const SLUG_OVERRIDE: Record<string, string> = {
  "Akumulasi Penyusutan Aset Tetap": "akumulasi-penyusutan",
  "Laba (Rugi) Berjalan diadjust": "laba-berjalan",
};
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function getNavigation(): Promise<NavigationResponse> {
  "use cache";
  cacheLife("minutes");
  const rows = await prisma.kategoriTujuan.findMany({
    where: { isActive: true },
    orderBy: [{ urutan: "asc" }, { nama: "asc" }],
    select: { nama: true, kategoriNeraca: true },
  });
  const group = (key: "aset" | "liabilitas" | "ekuitas", label: string, pilar: "ASET" | "LIABILITAS" | "EKUITAS") => ({
    key, label,
    items: rows.filter((r) => r.kategoriNeraca === pilar).map((r) => ({ label: r.nama, href: `/${key}/${SLUG_OVERRIDE[r.nama] ?? slug(r.nama)}` })),
  });
  return { groups: [group("aset", "Aset", "ASET"), group("liabilitas", "Liabilitas", "LIABILITAS"), group("ekuitas", "Ekuitas", "EKUITAS")] };
}
