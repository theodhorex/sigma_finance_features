// Menyimpan hasil pembacaan berkas Persediaan (Produk, BoM, Nota, Penjualan) ke database.
// Alur dua langkah: pratinjau (tebak/ambil pemetaan, belum menyimpan) -> simpan (setelah Van mengonfirmasi pemetaan, yang lalu diingat).
import { prisma } from "@/lib/prisma";
import { cocokkanNota } from "@/lib/persediaan";
import { daftarCompany } from "@/lib/company";
import { MEDAN, bacaBerkas, tebakPeta, kurang, bacaTanggal, angka, teks, norm, type Jenis } from "@/lib/persediaan-impor";

const bulatkan = (n: number) => Math.round(n * 100) / 100;

export type Pratinjau = {
  jenis: Jenis; header: string[]; peta: Record<string, string>; dikenal: boolean; kurang: string[];
  contoh: Record<string, unknown>[]; jumlahBaris: number; sidik: string;
};
export type HasilSimpan = { dibuat: number; diperbarui: number; dilewati: number; ditolak: { baris: number; alasan: string }[]; catatan: string[] };

/** Lini dari teks sel: kode atau nama lini (boleh sebagian) -> id, atau null bila tidak dikenali atau cocok ke lebih dari satu. */
export function liniDariTeks(t: string, lini: { id: string; kode: string; nama: string }[]): string | null {
  const k = norm(t);
  if (!k) return null;
  const persis = lini.filter((c) => [c.id, c.kode, c.nama].some((x) => norm(x) === k));
  const cocok = persis.length ? persis : lini.filter((c) => norm(c.nama).includes(k) || k.includes(norm(c.nama)));
  return cocok.length === 1 ? cocok[0].id : null;
}

export async function pratinjau(jenis: Jenis, isi: Buffer, namaBerkas: string): Promise<Pratinjau> {
  const t = bacaBerkas(isi, namaBerkas);
  const tersimpan = await prisma.pemetaanKolom.findUnique({ where: { jenis_sidik: { jenis, sidik: t.sidik } } });
  let peta = tersimpan ? (JSON.parse(tersimpan.peta) as Record<string, string>) : tebakPeta(jenis, t.header);
  peta = Object.fromEntries(Object.entries(peta).filter(([, h]) => t.header.includes(h)));
  return { jenis, header: t.header, peta, dikenal: !!tersimpan, kurang: kurang(jenis, peta), contoh: t.baris.slice(0, 5), jumlahBaris: t.baris.length, sidik: t.sidik };
}

export async function simpanBerkas(
  jenis: Jenis, isi: Buffer, namaBerkas: string, peta: Record<string, string>, companyBawaan: string | null,
): Promise<HasilSimpan> {
  const t = bacaBerkas(isi, namaBerkas);
  const lack = kurang(jenis, peta);
  if (lack.length) throw new Error(`Kolom wajib belum dipetakan: ${lack.join(", ")}`);
  const lini = (await daftarCompany()).filter((c) => c.aktif && c.fiturPersediaan);
  if (companyBawaan && !lini.some((c) => c.id === companyBawaan)) throw new Error("Lini ini tidak memakai fitur Persediaan (atur di Pengaturan › Lini Bisnis).");
  const ambil = (r: Record<string, unknown>, id: string) => (peta[id] ? r[peta[id]] : undefined);
  const hasil: HasilSimpan = { dibuat: 0, diperbarui: 0, dilewati: 0, ditolak: [], catatan: [] };
  const tolak = (baris: number, alasan: string) => hasil.ditolak.push({ baris, alasan });
  const companyBaris = (r: Record<string, unknown>) => {
    const dariSel = teks(ambil(r, "company"));
    if (dariSel) return liniDariTeks(dariSel, lini);
    return companyBawaan;
  };

  await prisma.$transaction(async (tx) => {
    if (jenis === "produk") {
      const diunggah = new Date();
      const diLiniLain: string[] = [];
      // undefined = kolom tidak ada di berkas (nilai lama dipertahankan); null = sel kosong.
      const isiTeks = (r: Record<string, unknown>, id: string, maks = 191) => (peta[id] ? teks(ambil(r, id)).slice(0, maks) || null : undefined);
      const isiAngka = (r: Record<string, unknown>, id: string) => {
        if (!peta[id]) return undefined;
        if (!teks(ambil(r, id))) return null;
        const v = angka(ambil(r, id));
        return Number.isFinite(v) ? bulatkan(v) : NaN;
      };
      for (const [i, r] of t.baris.entries()) {
        const no = i + 2, sku = teks(ambil(r, "sku")), nama = teks(ambil(r, "nama")).slice(0, 500), cid = companyBaris(r);
        if (!sku || !nama) { tolak(no, "SKU atau nama kosong"); continue; }
        if (!cid) { tolak(no, "Lini tidak diketahui (isi kolom Lini atau pilih lini bawaan)"); continue; }
        const tipe = teks(ambil(r, "tipe")).toUpperCase() || undefined;
        if (tipe && !["BELI", "BOM", "STANDAR"].includes(tipe)) { tolak(no, `Tipe "${tipe}" tidak dikenal (BELI/BOM/STANDAR)`); continue; }
        const angkaBaris = { biayaStandar: isiAngka(r, "biayaStandar"), hargaJual: isiAngka(r, "hargaJual"), hpp: isiAngka(r, "hpp"), stok: isiAngka(r, "stok") };
        const rusak = Object.entries(angkaBaris).find(([, v]) => Number.isNaN(v));
        if (rusak) { tolak(no, `Angka tidak terbaca di kolom ${peta[rusak[0]]}`); continue; }
        const ada = await tx.produk.findUnique({ where: { companyId_sku: { companyId: cid, sku } } });
        // Barang yang sudah milik lini lain tidak dibuat dobel, kecuali berkasnya menyebut lini secara tegas.
        if (!ada && !teks(ambil(r, "company")) && (await tx.produk.count({ where: { sku, companyId: { not: cid } } }))) { diLiniLain.push(sku); hasil.dilewati++; continue; }
        if (tipe === "STANDAR" && (angkaBaris.biayaStandar ?? ada?.biayaStandar ?? null) === null) { tolak(no, "Tipe STANDAR wajib punya Biaya standar"); continue; }
        const data = {
          nama, tipe, ...angkaBaris, satuan: isiTeks(r, "satuan") ?? undefined,
          varian: isiTeks(r, "varian", 500), kategori: isiTeks(r, "kategori"), pemasok: isiTeks(r, "pemasok", 2000), lokasi: isiTeks(r, "lokasi"),
          induk: peta.jenisVarian ? ["variable", "induk", "parent", "ya"].includes(teks(ambil(r, "jenisVarian")).toLowerCase()) : undefined,
          stokPer: peta.stok ? diunggah : undefined,
        };
        if (ada) { await tx.produk.update({ where: { id: ada.id }, data }); hasil.diperbarui++; }
        else { await tx.produk.create({ data: { companyId: cid, sku, ...data } }); hasil.dibuat++; }
      }
      if (diLiniLain.length) hasil.catatan.push(`${diLiniLain.length} SKU dilewati karena sudah milik lini lain (unggah ke lini itu untuk memperbaruinya): ${diLiniLain.slice(0, 10).join(", ")}${diLiniLain.length > 10 ? ", ..." : ""}`);
    } else if (jenis === "bom") {
      const diganti = new Set<string>();
      for (const [i, r] of t.baris.entries()) {
        const no = i + 2, cid = companyBaris(r), skuP = teks(ambil(r, "skuProduk")), skuB = teks(ambil(r, "skuBahan")), qty = angka(ambil(r, "qty"));
        if (!cid) { tolak(no, "Company tidak diketahui"); continue; }
        if (!(qty > 0)) { tolak(no, "Jumlah bahan harus lebih dari 0"); continue; }
        const [p, b] = await Promise.all([
          tx.produk.findUnique({ where: { companyId_sku: { companyId: cid, sku: skuP } } }),
          tx.produk.findUnique({ where: { companyId_sku: { companyId: cid, sku: skuB } } }),
        ]);
        if (!p) { tolak(no, `Produk jadi "${skuP}" belum ada di menu Produk`); continue; }
        if (!b) { tolak(no, `Bahan "${skuB}" belum ada di menu Produk`); continue; }
        if (p.id === b.id) { tolak(no, "Produk tidak boleh menjadi bahan dirinya sendiri"); continue; }
        if (!diganti.has(p.id)) { await tx.bomItem.deleteMany({ where: { produkId: p.id } }); diganti.add(p.id); } // berkas = resep terbaru
        const ada = await tx.bomItem.findUnique({ where: { produkId_bahanId: { produkId: p.id, bahanId: b.id } } });
        if (ada) await tx.bomItem.update({ where: { id: ada.id }, data: { qty: ada.qty.toNumber() + qty } });
        else await tx.bomItem.create({ data: { produkId: p.id, bahanId: b.id, qty } });
        hasil.dibuat++;
      }
      if (diganti.size) hasil.catatan.push(`Resep ${diganti.size} produk diganti sesuai berkas.`);
    } else if (jenis === "nota") {
      const kelompok = new Map<string, { no: number; r: Record<string, unknown> }[]>();
      for (const [i, r] of t.baris.entries()) {
        const nomor = teks(ambil(r, "nomor"));
        if (!nomor) { tolak(i + 2, "No Nota kosong"); continue; }
        (kelompok.get(nomor) ?? kelompok.set(nomor, []).get(nomor)!).push({ no: i + 2, r });
      }
      for (const [nomor, rows] of kelompok) {
        const cid = companyBaris(rows[0].r);
        const tgl = bacaTanggal(ambil(rows[0].r, "tanggal"));
        if (!cid) { tolak(rows[0].no, `Nota ${nomor}: company tidak diketahui`); continue; }
        if (!tgl) { tolak(rows[0].no, `Nota ${nomor}: tanggal tidak terbaca`); continue; }
        if (await tx.notaPembelian.findUnique({ where: { companyId_nomor: { companyId: cid, nomor } } })) { hasil.dilewati++; hasil.catatan.push(`Nota ${nomor} sudah ada, dilewati.`); continue; }
        const baris: { jenis: string; produkId: string | null; uraian: string; qty: number | null; harga: number; jumlah: number }[] = [];
        let galat: string | null = null;
        for (const { no, r } of rows) {
          const sku = teks(ambil(r, "sku")), uraian = teks(ambil(r, "uraian")), harga = angka(ambil(r, "harga"));
          const jb = teks(ambil(r, "jenisBaris")).toUpperCase();
          const barang = jb ? jb.startsWith("BARANG") : sku !== "";
          if (barang) {
            const qty = angka(ambil(r, "qty"));
            const p = await tx.produk.findUnique({ where: { companyId_sku: { companyId: cid, sku } } });
            if (!p) { galat = `baris ${no}: SKU "${sku}" belum ada di menu Produk`; break; }
            if (!(qty > 0)) { galat = `baris ${no}: Qty harus lebih dari 0`; break; }
            baris.push({ jenis: "BARANG", produkId: p.id, uraian: uraian || p.nama, qty, harga, jumlah: bulatkan(qty * harga) });
          } else baris.push({ jenis: "BIAYA", produkId: null, uraian: uraian || "Biaya tambahan", qty: null, harga, jumlah: bulatkan(harga) });
        }
        if (galat) { tolak(rows[0].no, `Nota ${nomor}: ${galat}`); continue; }
        if (!baris.some((b) => b.jenis === "BARANG")) { tolak(rows[0].no, `Nota ${nomor}: tidak ada baris BARANG`); continue; }
        const nota = await tx.notaPembelian.create({
          data: { companyId: cid, tanggal: tgl, nomor, pemasok: teks(ambil(rows[0].r, "pemasok")) || null, totalNota: bulatkan(baris.reduce((s, b) => s + b.jumlah, 0)), baris: { create: baris } },
        });
        hasil.dibuat++;
        const c = await cocokkanNota(tx, nota.id);
        hasil.catatan.push(`Nota ${nomor}: ${c.alasan}.`);
      }
    } else {
      const batch = `jual-${Date.now()}`;
      const cache = new Map<string, string | null>();
      for (const [i, r] of t.baris.entries()) {
        const no = i + 2, cid = companyBaris(r), sku = teks(ambil(r, "sku")), tgl = bacaTanggal(ambil(r, "tanggal"));
        const qty = angka(ambil(r, "qty")), harga = angka(ambil(r, "harga"));
        if (!cid) { tolak(no, "Company tidak diketahui"); continue; }
        if (!tgl) { tolak(no, "Tanggal tidak terbaca"); continue; }
        if (!sku) { tolak(no, "SKU kosong"); continue; }
        if (!(qty > 0)) { tolak(no, "Qty harus lebih dari 0"); continue; }
        const kk = `${cid}|${sku}`;
        if (!cache.has(kk)) cache.set(kk, (await tx.produk.findUnique({ where: { companyId_sku: { companyId: cid, sku } } }))?.id ?? null);
        await tx.penjualanBaris.create({
          data: { companyId: cid, tanggal: tgl, noPesanan: teks(ambil(r, "noPesanan")) || null, channel: teks(ambil(r, "channel")) || null,
            produkId: cache.get(kk) ?? null, skuMentah: sku, namaMentah: teks(ambil(r, "nama")) || null, qty, hargaSatuan: harga, jumlah: bulatkan(qty * harga), batch },
        });
        hasil.dibuat++;
      }
      const tanpa = [...cache.entries()].filter(([, v]) => v === null).map(([k]) => k.split("|")[1]);
      if (tanpa.length) hasil.catatan.push(`SKU belum ada di menu Produk (HPP belum dihitung untuk baris ini): ${tanpa.slice(0, 10).join(", ")}${tanpa.length > 10 ? ", ..." : ""}`);
      hasil.catatan.push(`Batch penjualan: ${batch}`);
    }
  }, { timeout: 120_000, maxWait: 10_000 });

  // pemetaan diingat hanya bila berkas berhasil disimpan (sekurangnya satu baris masuk)
  if (hasil.dibuat + hasil.diperbarui > 0) {
    const data = { peta: JSON.stringify(peta), nama: namaBerkas.slice(0, 190) };
    await prisma.pemetaanKolom.upsert({ where: { jenis_sidik: { jenis, sidik: t.sidik } }, create: { jenis, sidik: t.sidik, ...data }, update: data });
  }
  return hasil;
}

/** Menghapus satu batch penjualan (mis. salah unggah). */
export async function hapusBatchPenjualan(batch: string): Promise<number> {
  return (await prisma.penjualanBaris.deleteMany({ where: { batch } })).count;
}

export { MEDAN };
