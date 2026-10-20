import type { PrismaClient } from "@prisma/client";
import type {
  RuleInputPayload,
  RuleValidationResult,
  RuleValidationSuccess,
  RuleDetail,
  KategoriTujuanRef,
  TipeUploadRule,
  LogikaRule,
} from "@/lib/types/rules";

export const VALID_UPLOAD_TYPES: readonly TipeUploadRule[] = [
  "PEMASUKAN",
  "PENGELUARAN",
  "ASET",
  "LIABILITAS",
  "PINDAH_AKUN",
] as const;

export const VALID_LOGIKA: readonly LogikaRule[] = [
  "TIDAK_BERPENGARUH",
  "MENAMBAH_KATEGORI_LAIN",
  "MENGURANGI_KATEGORI_LAIN",
] as const;

export function isReadOnlyLabaBerjalan(nama: string): boolean {
  const normalized = nama.trim().toLowerCase();
  return (
    normalized.includes("laba (rugi) berjalan") ||
    normalized.includes("laba berjalan")
  );
}

type DbClient = Pick<PrismaClient, "categorizationRule" | "kategoriTujuan">;

export async function validateRuleInput(
  body: unknown,
  db: Pick<PrismaClient, "kategoriTujuan">,
): Promise<RuleValidationResult> {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Payload harus berupa objek JSON valid.", status: 400 };
  }

  const p = body as Partial<RuleInputPayload>;

  // 1. Keyword
  if (!p.keyword || typeof p.keyword !== "string" || !p.keyword.trim()) {
    return { ok: false, error: "Keyword wajib diisi.", status: 400 };
  }
  const keyword = p.keyword.trim();
  if (keyword.length > 191) {
    return { ok: false, error: "Keyword maksimal 191 karakter.", status: 400 };
  }

  // 2. Tipe
  if (!p.type || !VALID_UPLOAD_TYPES.includes(p.type as TipeUploadRule)) {
    return {
      ok: false,
      error: `Tipe transaksi tidak valid. Pilih salah satu: ${VALID_UPLOAD_TYPES.join(", ")}.`,
      status: 400,
    };
  }
  const type = p.type as TipeUploadRule;

  // 3. Kategori Tujuan Utama
  if (!p.kategoriTujuanId || typeof p.kategoriTujuanId !== "string" || !p.kategoriTujuanId.trim()) {
    return { ok: false, error: "Kategori Tujuan Utama wajib dipilih.", status: 400 };
  }
  const kategoriTujuanId = p.kategoriTujuanId.trim();

  const katUtama = await db.kategoriTujuan.findUnique({
    where: { id: kategoriTujuanId },
  });

  if (!katUtama) {
    return { ok: false, error: "Kategori Tujuan Utama tidak ditemukan.", status: 400 };
  }
  if (!katUtama.isActive) {
    return {
      ok: false,
      error: `Kategori Tujuan "${katUtama.nama}" sedang tidak aktif dan tidak dapat digunakan.`,
      status: 400,
    };
  }
  if (isReadOnlyLabaBerjalan(katUtama.nama)) {
    return {
      ok: false,
      error: `Kategori "${katUtama.nama}" bersifat read-only dan tidak boleh digunakan pada aturan kategorisasi.`,
      status: 400,
    };
  }

  // 4. Logika Perhitungan
  const logikaPerhitungan: LogikaRule =
    p.logikaPerhitungan && VALID_LOGIKA.includes(p.logikaPerhitungan as LogikaRule)
      ? (p.logikaPerhitungan as LogikaRule)
      : "TIDAK_BERPENGARUH";

  let kategoriTujuanTerdampakId: string | null = null;
  let terdampakNama: string | null = null;

  if (logikaPerhitungan !== "TIDAK_BERPENGARUH") {
    if (!p.kategoriTujuanTerdampakId || typeof p.kategoriTujuanTerdampakId !== "string" || !p.kategoriTujuanTerdampakId.trim()) {
      return {
        ok: false,
        error: "Kategori Tujuan Terdampak wajib dipilih jika logika perhitungan bukan Tidak Berpengaruh.",
        status: 400,
      };
    }
    const terdampakId = p.kategoriTujuanTerdampakId.trim();

    if (terdampakId === kategoriTujuanId) {
      return {
        ok: false,
        error: "Kategori Tujuan Terdampak tidak boleh sama dengan Kategori Tujuan Utama.",
        status: 400,
      };
    }

    const katTerdampak = await db.kategoriTujuan.findUnique({
      where: { id: terdampakId },
    });

    if (!katTerdampak) {
      return { ok: false, error: "Kategori Tujuan Terdampak tidak ditemukan.", status: 400 };
    }
    if (!katTerdampak.isActive) {
      return {
        ok: false,
        error: `Kategori Tujuan Terdampak "${katTerdampak.nama}" sedang tidak aktif dan tidak dapat digunakan.`,
        status: 400,
      };
    }
    if (isReadOnlyLabaBerjalan(katTerdampak.nama)) {
      return {
        ok: false,
        error: `Kategori Terdampak "${katTerdampak.nama}" bersifat read-only dan tidak boleh digunakan.`,
        status: 400,
      };
    }

    kategoriTujuanTerdampakId = katTerdampak.id;
    terdampakNama = katTerdampak.nama;
  }

  // 5. Target Value (field kategori/lini bisnis)
  let targetValue = typeof p.targetValue === "string" ? p.targetValue.trim() : "";
  if (!targetValue) {
    targetValue = (logikaPerhitungan !== "TIDAK_BERPENGARUH" && terdampakNama ? terdampakNama : katUtama.nama);
  }
  if (targetValue.length > 191) {
    return { ok: false, error: "Label field kategori/lini bisnis maksimal 191 karakter.", status: 400 };
  }

  // 6. Priority
  const parsedPriority = Number.parseInt(String(p.priority ?? "0"), 10);
  const priority = Number.isNaN(parsedPriority) ? 0 : Math.max(0, Math.min(999, parsedPriority));

  // 7. IsActive
  const isActive = typeof p.isActive === "boolean" ? p.isActive : true;

  return {
    ok: true,
    data: {
      keyword,
      type,
      targetValue,
      kategoriTujuanId,
      logikaPerhitungan,
      kategoriTujuanTerdampakId,
      priority,
      isActive,
    },
  };
}

export async function listRulesAdmin(
  db: DbClient,
  filter?: { type?: TipeUploadRule | "ALL"; search?: string },
): Promise<RuleDetail[]> {
  const whereClause: {
    type?: TipeUploadRule;
    OR?: Array<{ keyword?: { contains: string }; targetValue?: { contains: string } }>;
  } = {};

  if (filter?.type && filter.type !== "ALL" && VALID_UPLOAD_TYPES.includes(filter.type as TipeUploadRule)) {
    whereClause.type = filter.type as TipeUploadRule;
  }

  if (filter?.search && filter.search.trim()) {
    const q = filter.search.trim();
    whereClause.OR = [
      { keyword: { contains: q } },
      { targetValue: { contains: q } },
    ];
  }

  const rows = await db.categorizationRule.findMany({
    where: whereClause,
    include: {
      kategoriTujuan: true,
      kategoriTujuanTerdampak: true,
    },
    orderBy: [
      { priority: "desc" },
      { keyword: "asc" },
    ],
  });

  return rows.map((r) => ({
    id: r.id,
    keyword: r.keyword,
    type: r.type,
    targetValue: r.targetValue,
    kategoriTujuanId: r.kategoriTujuanId,
    kategoriTujuan: {
      id: r.kategoriTujuan.id,
      nama: r.kategoriTujuan.nama,
      kategoriNeraca: r.kategoriTujuan.kategoriNeraca,
      saldoNormal: r.kategoriTujuan.saldoNormal,
      urutan: r.kategoriTujuan.urutan,
      isActive: r.kategoriTujuan.isActive,
    },
    logikaPerhitungan: r.logikaPerhitungan,
    kategoriTujuanTerdampakId: r.kategoriTujuanTerdampakId,
    kategoriTujuanTerdampak: r.kategoriTujuanTerdampak
      ? {
          id: r.kategoriTujuanTerdampak.id,
          nama: r.kategoriTujuanTerdampak.nama,
          kategoriNeraca: r.kategoriTujuanTerdampak.kategoriNeraca,
          saldoNormal: r.kategoriTujuanTerdampak.saldoNormal,
          urutan: r.kategoriTujuanTerdampak.urutan,
          isActive: r.kategoriTujuanTerdampak.isActive,
        }
      : null,
    priority: r.priority,
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function listKategoriTujuanOptions(
  db: Pick<PrismaClient, "kategoriTujuan">,
): Promise<KategoriTujuanRef[]> {
  const rows = await db.kategoriTujuan.findMany({
    where: { isActive: true },
    orderBy: [
      { kategoriNeraca: "asc" },
      { urutan: "asc" },
      { nama: "asc" },
    ],
  });

  return rows
    .filter((k) => !isReadOnlyLabaBerjalan(k.nama))
    .map((k) => ({
      id: k.id,
      nama: k.nama,
      kategoriNeraca: k.kategoriNeraca,
      saldoNormal: k.saldoNormal,
      urutan: k.urutan,
      isActive: k.isActive,
    }));
}

export async function createRuleAdmin(
  db: DbClient,
  data: RuleValidationSuccess["data"],
) {
  return db.categorizationRule.create({
    data: {
      keyword: data.keyword,
      type: data.type,
      targetValue: data.targetValue,
      kategoriTujuanId: data.kategoriTujuanId,
      logikaPerhitungan: data.logikaPerhitungan,
      kategoriTujuanTerdampakId: data.kategoriTujuanTerdampakId,
      priority: data.priority,
      isActive: data.isActive,
    },
    include: {
      kategoriTujuan: true,
      kategoriTujuanTerdampak: true,
    },
  });
}

export async function updateRuleAdmin(
  db: DbClient,
  id: string,
  data: RuleValidationSuccess["data"],
) {
  const existing = await db.categorizationRule.findUnique({ where: { id } });
  if (!existing) return null;

  return db.categorizationRule.update({
    where: { id },
    data: {
      keyword: data.keyword,
      type: data.type,
      targetValue: data.targetValue,
      kategoriTujuanId: data.kategoriTujuanId,
      logikaPerhitungan: data.logikaPerhitungan,
      kategoriTujuanTerdampakId: data.kategoriTujuanTerdampakId,
      priority: data.priority,
      isActive: data.isActive,
    },
    include: {
      kategoriTujuan: true,
      kategoriTujuanTerdampak: true,
    },
  });
}

export async function deleteRuleAdmin(db: DbClient, id: string) {
  const existing = await db.categorizationRule.findUnique({ where: { id } });
  if (!existing) return false;

  await db.categorizationRule.delete({ where: { id } });
  return true;
}

export async function toggleRuleActiveAdmin(db: DbClient, id: string, isActive: boolean) {
  const existing = await db.categorizationRule.findUnique({ where: { id } });
  if (!existing) return null;

  return db.categorizationRule.update({
    where: { id },
    data: { isActive },
    include: {
      kategoriTujuan: true,
      kategoriTujuanTerdampak: true,
    },
  });
}
