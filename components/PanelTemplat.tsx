import { SectionCard, BarisKosong } from "@/components/ui/Shell";
import TabelPemetaan from "@/components/TabelPemetaan";

export default function PanelTemplat({ daftar }: { daftar: { id: string; jenis: string; nama: string; kolom: string }[] }) {
  return (
    <div className="space-y-6">
      <SectionCard judul="Templat" ikon="unggah">
        <ul className="space-y-1 text-sm">
          <li><a className="text-brand underline" href="/api/import/templat">Templat transaksi</a> (Masuk, Keluar, Pindah dalam satu berkas)</li>
          {(["produk", "bom", "nota", "penjualan"] as const).map((j) => <li key={j}><a className="text-brand underline" href={`/api/persediaan/template?jenis=${j}`}>Templat persediaan: {j}</a></li>)}
        </ul>
      </SectionCard>
      <SectionCard judul={`Pemetaan kolom yang diingat (${daftar.length})`} ikon="dokumen">
        {daftar.length === 0 ? <BarisKosong pesan="Belum ada. Pemetaan tersimpan setelah mengunggah berkas dengan kolom sendiri." /> : <TabelPemetaan daftar={daftar} />}
      </SectionCard>
    </div>
  );
}
