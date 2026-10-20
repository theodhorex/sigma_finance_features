import type { AsetMeta } from "@/lib/types/aset";
import ListSummaryCards, { type SummaryCardItem } from "@/app/components/list/ListSummaryCards";

interface Props {
  meta: AsetMeta;
}

export default function AsetSummaryCards({ meta }: Props) {
  const cards: SummaryCardItem[] = [
    {
      title: "Total Aset Tercatat",
      formattedAmount: `${meta.total.toLocaleString("id-ID")} item`,
      sub: `${meta.counts.aktif} aktif · ${meta.counts.habisManfaat} habis · ${meta.counts.belumLengkap} belum lengkap`,
      border: "border-line bg-surface",
      textCls: "text-fg",
    },
    {
      title: "Total Harga Perolehan",
      amount: meta.totalHargaBeli,
      sub: "Harga beli saat awal pengadaan aset",
      border: "border-line bg-surface",
      textCls: "text-fg",
    },
    {
      title: "Akumulasi Penyusutan",
      amount: meta.totalAkumulasiDepresiasi,
      sub: "Total beban susut sejak pengadaan",
      border: "border-warn/40 bg-warn/[0.05]",
      textCls: "text-warn",
    },
    {
      title: "Total Nilai Buku Saat Ini",
      amount: meta.totalNilaiBuku,
      sub: "Posisi aktiva tetap di neraca",
      border: "border-info/40 bg-info/[0.06]",
      textCls: "text-info",
    },
  ];

  return (
    <ListSummaryCards
      cards={cards}
      ariaLabel="Ringkasan Nilai Aset dan Penyusutan"
      gridCols="sm:grid-cols-2 lg:grid-cols-4"
    />
  );
}
