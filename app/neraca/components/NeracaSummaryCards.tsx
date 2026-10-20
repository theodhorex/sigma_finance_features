import ListSummaryCards, { type SummaryCardItem } from "@/app/components/list/ListSummaryCards";
import { formatNeracaSaldo, type PilarTheme } from "../lib/format";

interface NeracaSummaryCardsProps {
  total: number;
  activeCount: number;
  inactiveCount: number;
  theme: PilarTheme;
}

export default function NeracaSummaryCards({
  total,
  activeCount,
  inactiveCount,
  theme,
}: NeracaSummaryCardsProps) {
  const cards: SummaryCardItem[] = [
    {
      title: `Total Saldo Pilar ${theme.label}`,
      amount: total,
      formattedAmount: formatNeracaSaldo(total),
      sub: `Akumulasi seluruh kategori aktif ${theme.label.toLowerCase()}`,
      border: "border-line bg-surface",
      textCls: theme.accentColor,
    },
    {
      title: "Kategori Aktif",
      formattedAmount: `${activeCount} Kategori`,
      sub: "Kategori tujuan yang digunakan dalam mutasi dan pembukuan",
      border: "border-line bg-surface",
      textCls: "text-fg",
    },
    {
      title: "Kategori Nonaktif",
      formattedAmount: `${inactiveCount} Kategori`,
      sub:
        inactiveCount > 0
          ? "Kategori yang dinonaktifkan (arsip mutasi lama tetap tersimpan)"
          : "Tidak ada kategori nonaktif saat ini",
      border: "border-line bg-surface",
      textCls: inactiveCount > 0 ? "text-amber-400" : "text-muted",
    },
  ];

  return (
    <ListSummaryCards
      cards={cards}
      ariaLabel={`Ringkasan Pilar ${theme.label}`}
      gridCols="sm:grid-cols-3"
    />
  );
}
