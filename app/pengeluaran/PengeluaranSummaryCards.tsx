import ListSummaryCards, { type SummaryCardItem } from "@/app/components/list/ListSummaryCards";
import type { PengeluaranMeta } from "@/lib/types/pengeluaran";

interface Props {
  meta: PengeluaranMeta;
}

export default function PengeluaranSummaryCards({ meta }: Props) {
  const cards: SummaryCardItem[] = [
    {
      title: "Total Pengeluaran",
      amount: meta.totalNominal,
      sub: "Total pengeluaran terkonversi ke IDR",
      border: "border-bad/45 bg-bad/[0.06]",
      textCls: "text-bad",
    },
    {
      title: "Jumlah Transaksi",
      formattedAmount: `${meta.total.toLocaleString("id-ID")}x`,
      sub: "Transaksi pengeluaran terdaftar",
      border: "border-line bg-surface",
      textCls: "text-fg",
    },
  ];

  return (
    <ListSummaryCards
      cards={cards}
      ariaLabel="Ringkasan Pengeluaran"
      gridCols="sm:grid-cols-2"
    />
  );
}
