import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { listKategoriTujuanOptions, listRulesAdmin } from "@/lib/server/rules-admin";
import RulesManager from "./components/RulesManager";

export const metadata = {
  title: "Aturan Kategorisasi | SIGMA Finance",
  description: "Kelola aturan kategorisasi transaksi dan pemetaan akun neraca 2-sisi.",
};

function RulesSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Memuat aturan kategorisasi">
      <div className="skeleton h-12 w-64" />
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-4 skeleton h-[520px]" />
        <div className="xl:col-span-8 skeleton h-[520px]" />
      </div>
    </div>
  );
}

async function RulesContent() {
  await connection();
  const [rules, kategoriOptions] = await Promise.all([
    listRulesAdmin(prisma),
    listKategoriTujuanOptions(prisma),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold tracking-tight text-fg">Aturan Kategorisasi</h1>
        <p className="text-sm text-muted">
          Klasifikasikan pemasukan, pengeluaran, aset, dan liabilitas ke akun neraca utama serta efek jurnal 2-sisi.
        </p>
      </div>

      <RulesManager initialRules={rules} kategoriOptions={kategoriOptions} />
    </div>
  );
}

export default function RulesKategoriPage() {
  return (
    <Suspense fallback={<RulesSkeleton />}>
      <RulesContent />
    </Suspense>
  );
}
