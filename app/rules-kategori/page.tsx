import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { listKategoriTujuanOptions, listRulesAdmin } from "@/lib/server/rules-admin";
import type { KategoriTujuanRingkas, RuleDetailRingkas } from "@/lib/types/rules";
import RulesManager from "./components/RulesManager";

export const metadata = {
  title: "Aturan Kategorisasi | SIGMA Finance",
  description: "Kelola aturan kategorisasi transaksi dan pemetaan akun neraca 2-sisi.",
};

function RulesSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Memuat aturan kategorisasi">
      <div className="skeleton h-12 w-64" />
      <div className="skeleton h-14 w-full" />
      <div className="skeleton h-[520px] w-full" />
    </div>
  );
}

async function RulesContent() {
  await connection();
  const [rules, kategoriOptions] = await Promise.all([
    listRulesAdmin(prisma),
    listKategoriTujuanOptions(prisma),
  ]);

  // Pangkas field yang tidak dipakai UI (createdAt, updatedAt, saldoNormal, urutan, isActive pada ref kategori)
  // sebelum melintasi batas server-ke-klien: berkurangi ukuran HTML/payload RSC tanpa mengubah tampilan maupun perilaku.
  const rulesRingkas: RuleDetailRingkas[] = rules.map((r) => ({
    id: r.id,
    keyword: r.keyword,
    type: r.type,
    targetValue: r.targetValue,
    kategoriTujuanId: r.kategoriTujuanId,
    kategoriTujuan: {
      id: r.kategoriTujuan.id,
      nama: r.kategoriTujuan.nama,
      kategoriNeraca: r.kategoriTujuan.kategoriNeraca,
    },
    logikaPerhitungan: r.logikaPerhitungan,
    kategoriTujuanTerdampakId: r.kategoriTujuanTerdampakId,
    kategoriTujuanTerdampak: r.kategoriTujuanTerdampak
      ? {
          id: r.kategoriTujuanTerdampak.id,
          nama: r.kategoriTujuanTerdampak.nama,
          kategoriNeraca: r.kategoriTujuanTerdampak.kategoriNeraca,
        }
      : null,
    priority: r.priority,
    isActive: r.isActive,
  }));
  const kategoriRingkas: KategoriTujuanRingkas[] = kategoriOptions.map((k) => ({
    id: k.id,
    nama: k.nama,
    kategoriNeraca: k.kategoriNeraca,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold tracking-tight text-fg">Aturan Kategorisasi</h1>
        <p className="text-sm text-muted">
          Klasifikasikan pemasukan, pengeluaran, aset, dan liabilitas ke akun neraca utama serta efek jurnal 2-sisi.
        </p>
      </div>

      <RulesManager initialRules={rulesRingkas} kategoriOptions={kategoriRingkas} />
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
