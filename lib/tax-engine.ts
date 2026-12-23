// Mesin pajak: faktur pajak per lini -> jurnal PPN. Tiap lini punya NPWP/PKP sendiri, jadi setoran PPN dihitung per lini.
// Lini utama membayar PPN masukan dari rekening yang dipilih di faktur; lini lain dari akun kasnya.
// PPN keluaran: Dr Piutang, atau Dr Uang Muka bila terkait proyek yang belum selesai.
import type { Prisma, PrismaClient } from "@prisma/client";
import type { JurnalSpec } from "@/lib/jurnal-tipe";
import type { PetaPeran } from "@/lib/peran";
import type { Lini } from "@/lib/company";
import { rentang } from "@/lib/periode";

type Tx = Prisma.TransactionClient | PrismaClient;
const bulatkan = (n: number) => Math.round(n * 100) / 100;
const akhirBulan = (bulan: string) => new Date(rentang(bulan).berikut.getTime() - 86400000);

export type RekeningPembayar = Map<string, { akunKode: string | null }>;

/** Jurnal PPN satu lini untuk satu masa pajak. `rekening` dipakai lini utama (akun kas menurut rekening pembayar). */
export async function jurnalFaktur(tx: Tx, lini: Pick<Lini, "id" | "utama" | "fiturPpn" | "fiturProyek">, bulan: string, P: PetaPeran, rekening?: RekeningPembayar): Promise<JurnalSpec[]> {
  if (!lini.fiturPpn) return [];
  const companyId = lini.id;
  const faktur = await tx.faktur.findMany({ where: { companyId, masaPajak: bulan }, include: { proyek: true }, orderBy: [{ tanggal: "asc" }, { nomor: "asc" }] });
  const akhir = akhirBulan(bulan).getTime();
  const specs: JurnalSpec[] = [];
  let urut = 0;
  for (const f of faktur) {
    const ppn = bulatkan(Number(f.ppn));
    if (ppn <= 0) continue;
    if (f.jenis === "KELUARAN") {
      if ((f.kode ?? "").startsWith("03")) continue; // PPN dipungut pembeli: tidak dijurnal
      const adaProyek = lini.fiturProyek && (!!f.proyekId || !!f.catatan?.startsWith("proyek:"));
      const selesai = !!f.proyek?.tanggalSelesai && f.proyek.tanggalSelesai.getTime() <= akhir;
      const diUangMuka = adaProyek && !selesai;
      specs.push({ tanggal: f.tanggal, uraian: `PPN keluaran ${f.nomor} ${f.pihak}`, sumber: "FAKTUR_KELUARAN", sumberId: f.id, urutDalamSumber: ++urut,
        baris: [{ akunKode: P(diUangMuka ? "UANG_MUKA" : "PIUTANG", companyId), debit: ppn, kredit: 0, proyekId: diUangMuka ? f.proyekId : null }, { akunKode: P("UTANG_PPN", companyId), debit: 0, kredit: ppn }] });
    } else {
      let kas: string;
      if (lini.utama) {
        const rek = rekening?.get((f.dibayarDari ?? "").trim().toLowerCase());
        if (!rek?.akunKode) continue; // rekening pembayar belum dikenal: ditahan (tampil di Cek)
        kas = rek.akunKode;
      } else kas = P("KAS", companyId);
      specs.push({ tanggal: f.tanggal, uraian: `PPN masukan ${f.nomor} ${f.pihak}`, sumber: "FAKTUR_MASUKAN", sumberId: f.id, urutDalamSumber: ++urut,
        baris: [{ akunKode: P("UTANG_PPN", companyId), debit: ppn, kredit: 0 }, { akunKode: kas, debit: 0, kredit: ppn }] });
    }
  }
  return specs;
}
