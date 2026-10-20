import type { PrismaClient } from "@prisma/client";
import type { RuleLengkap, TipeUpload } from "./types";

type Reader = Pick<PrismaClient, "categorizationRule">;

/** Muat rule aktif (opsional per tipe) lengkap dengan akun tujuan/terdampak. */
export async function muatRuleAktif(db: Reader, type?: TipeUpload): Promise<RuleLengkap[]> {
  const rows = await db.categorizationRule.findMany({
    where: { isActive: true, ...(type ? { type } : {}) },
    include: { kategoriTujuan: true, kategoriTujuanTerdampak: true },
    orderBy: [{ priority: "desc" }, { keyword: "asc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    keyword: r.keyword,
    type: r.type,
    targetValue: r.targetValue,
    priority: r.priority,
    logika: r.logikaPerhitungan,
    tujuan: pick(r.kategoriTujuan),
    terdampak: r.kategoriTujuanTerdampak ? pick(r.kategoriTujuanTerdampak) : null,
  }));
}

function pick(k: { id: string; nama: string; kategoriNeraca: "ASET" | "LIABILITAS" | "EKUITAS"; saldoNormal: "DEBIT" | "KREDIT" }) {
  return { id: k.id, nama: k.nama, kategoriNeraca: k.kategoriNeraca, saldoNormal: k.saldoNormal };
}

export async function muatAkun(db: Pick<PrismaClient, "kategoriTujuan">) {
  const rows = await db.kategoriTujuan.findMany({ where: { isActive: true } });
  return new Map(rows.map((k) => [k.nama, pick(k)]));
}
