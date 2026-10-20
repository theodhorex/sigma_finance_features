import ListSummaryCards, { type SummaryCardItem } from "@/app/components/list/ListSummaryCards";
import type { PindahAkunMeta } from "@/lib/types/pindah-akun";

interface Props {
  meta: PindahAkunMeta;
  monthLabel: string;
}

export default function PindahAkunSummaryCards({ meta, monthLabel }: Props) {
  const cards: SummaryCardItem[] = [
    {
      title: "Total Mutasi Pindah Dana",
      formattedAmount: `${meta.total.toLocaleString("id-ID")} transaksi`,
      sub: `Periode ${monthLabel}`,
      border: "border-line bg-surface",
      textCls: "text-fg",
    },
    {
      title: "Total Volume Dana Dipindahkan",
      amount: meta.totalNominal,
      sub: "Pergeseran saldo internal (netral terhadap Laba/Rugi)",
      border: "border-warn/45 bg-warn/[0.06]",
      textCls: "text-warn",
    },
  ];

  return (
    <ListSummaryCards
      cards={cards}
      ariaLabel="Ringkasan Pindah Akun"
      gridCols="sm:grid-cols-2"
    />
  );
}
