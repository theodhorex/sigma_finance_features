// Cadangkan dan pulihkan lewat web: seluruh isi tabel + berkas unggahan dalam satu berkas .json.gz.
// Pemulihan hanya dari cadangan berversi skema sama, dilakukan dalam satu transaksi (gagal = tidak ada yang berubah),
// dan keadaan sebelum dipulihkan disimpan dulu di folder cadangan/.
import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
import { promisify } from "node:util";
import { prisma } from "@/lib/prisma";

const gzip = promisify(zlib.gzip), gunzip = promisify(zlib.gunzip);
const FOLDER_BERKAS = ["data_aset", "data_dokumen/faktur", "data_laporan"];
const LEWATI = new Set(["_prisma_migrations", "Sesi"]);

type Isi = { aplikasi: "pembukuan"; versi: string; dibuat: string; tabel: Record<string, Record<string, string | null>[]>; berkas: Record<string, string> };
type Db = Pick<typeof prisma, "$queryRawUnsafe">;

async function skema(db: Db): Promise<Map<string, string[]>> {
  const kolom = await db.$queryRawUnsafe<{ t: string; c: string }[]>(
    "SELECT CAST(TABLE_NAME AS CHAR) AS t, CAST(COLUMN_NAME AS CHAR) AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME, ORDINAL_POSITION",
  );
  const m = new Map<string, string[]>();
  for (const k of kolom) if (!LEWATI.has(k.t)) m.set(k.t, [...(m.get(k.t) ?? []), k.c]);
  return m;
}

async function versi(): Promise<string> {
  const r = await prisma.$queryRawUnsafe<{ v: string }[]>("SELECT CAST(migration_name AS CHAR) AS v FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name DESC LIMIT 1");
  return r[0]?.v ?? "";
}

export async function buatCadangan(): Promise<Buffer> {
  const isi: Isi = { aplikasi: "pembukuan", versi: await versi(), dibuat: new Date().toISOString(), tabel: {}, berkas: {} };
  await prisma.$transaction(async (tx) => {
    for (const [t, kolom] of await skema(tx)) {
      isi.tabel[t] = await tx.$queryRawUnsafe(`SELECT ${kolom.map((c) => `CAST(\`${c}\` AS CHAR) AS \`${c}\``).join(", ")} FROM \`${t}\``);
    }
  }, { timeout: 300000 });
  for (const f of FOLDER_BERKAS) {
    for (const nama of await fs.readdir(path.join(process.cwd(), f)).catch(() => [] as string[])) {
      const p = path.join(process.cwd(), f, nama);
      if ((await fs.stat(p)).isFile()) isi.berkas[`${f}/${nama}`] = (await fs.readFile(p)).toString("base64");
    }
  }
  return gzip(Buffer.from(JSON.stringify(isi)));
}

export type Hasil = { ok: true; pengaman: string } | { ok: false; error: string; status: number };
const tolak = (error: string, status = 400): Hasil => ({ ok: false, error, status });

export async function pulihkan(berkas: Buffer): Promise<Hasil> {
  let isi: Isi;
  try { isi = JSON.parse((await gunzip(berkas, { maxOutputLength: 1024 * 1024 * 1024 })).toString("utf8")) as Isi; }
  catch { return tolak("Berkas bukan cadangan yang bisa dibaca."); }
  if (isi?.aplikasi !== "pembukuan" || !isi.tabel || !isi.berkas) return tolak("Berkas bukan cadangan sistem ini.");
  const sekarang = await versi();
  if (isi.versi !== sekarang) return tolak(`Cadangan dibuat pada versi database lain (${isi.versi}); versi sekarang ${sekarang}.`, 409);
  if (!isi.tabel.Pengguna?.some((p) => p.peran === "ADMIN" && p.aktif === "1")) return tolak("Cadangan tidak memuat admin aktif; memulihkannya akan mengunci semua orang.", 409);

  const dir = path.join(process.cwd(), "cadangan");
  await fs.mkdir(dir, { recursive: true });
  const pengaman = `sebelum-pulihkan-${new Date().toISOString().replace(/[:.]/g, "-")}.json.gz`;
  await fs.writeFile(path.join(dir, pengaman), await buatCadangan(), { mode: 0o600 });

  await prisma.$transaction(async (tx) => {
    const s = await skema(tx);
    await tx.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 0");
    try {
      for (const t of s.keys()) await tx.$executeRawUnsafe(`DELETE FROM \`${t}\``);
      await tx.$executeRawUnsafe("DELETE FROM `Sesi`");
      for (const [t, kolomSah] of s) {
        // Nama tabel dan kolom diambil dari database ini, bukan dari berkas; nilai dikirim sebagai parameter.
        const rows = isi.tabel[t] ?? [];
        if (!rows.length) continue;
        const kolom = kolomSah.filter((c) => c in rows[0]);
        for (let i = 0; i < rows.length; i += 200) {
          const potong = rows.slice(i, i + 200);
          await tx.$executeRawUnsafe(
            `INSERT INTO \`${t}\` (${kolom.map((c) => `\`${c}\``).join(", ")}) VALUES ${potong.map(() => `(${kolom.map(() => "?").join(", ")})`).join(", ")}`,
            ...potong.flatMap((r) => kolom.map((c) => r[c])),
          );
        }
      }
    } finally {
      await tx.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 1");
    }
  }, { timeout: 600000, maxWait: 10000 });

  for (const [jalur, data] of Object.entries(isi.berkas)) {
    const folder = FOLDER_BERKAS.find((f) => jalur === `${f}/${path.basename(jalur)}`);
    if (!folder) continue; // hanya ke folder yang dikenal
    await fs.mkdir(path.join(process.cwd(), folder), { recursive: true });
    await fs.writeFile(path.join(process.cwd(), folder, path.basename(jalur)), Buffer.from(data, "base64"));
  }
  return { ok: true, pengaman };
}
