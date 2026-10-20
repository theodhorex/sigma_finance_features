import type { PemasukanMeta } from "@/lib/types/pemasukan";
import ListSummaryCards, { type SummaryCardItem } from "@/app/components/list/ListSummaryCards";

interface Props {
  meta: PemasukanMeta;
}

export default function PemasukanSummaryCards({ meta }: Props) {
  const cards: SummaryCardItem[] = [
    {
      title: "Total Ditagihkan",
      amount: meta.totalInvoiced,
      sub: `${meta.total} transaksi terdaftar`,
      border: "border-line bg-surface",
      textCls: "text-fg",
    },
    {
      title: "Total Diterima",
      amount: meta.totalDiterima,
      sub: "Dana masuk terverifikasi",
      border: "border-ok/45 bg-ok/[0.06]",
      textCls: "text-ok",
    },
    {
      title: "Total Sisa",
      amount: meta.totalSisa,
      sub: meta.totalSisa > 0 ? "Belum tertagih / terbayar" : "Semua lunas",
      border: "border-bad/45 bg-bad/[0.06]",
      textCls: meta.totalSisa > 0 ? "text-bad" : "text-muted",
    },
  ];

  return <ListSummaryCards cards={cards} ariaLabel="Ringkasan Pemasukan" gridCols="sm:grid-cols-3" />;
}
