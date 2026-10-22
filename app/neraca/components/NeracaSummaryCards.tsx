import ListSummaryCards, { type SummaryCardItem } from "@/app/components/list/ListSummaryCards";
import { formatNeracaSaldo, type PilarTheme } from "../lib/format";

interface NeracaSummaryCardsProps {
  total: number;
  activeCount: number;
  inactiveCount: number;
  theme: PilarTheme;
}

const PILAR_BORDER = {
  aset: "border-info/45 bg-info/[0.06]",
  liabilitas: "border-warn/45 bg-warn/[0.06]",
  ekuitas: "border-violet/45 bg-violet/[0.06]",
} as const;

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
      border: PILAR_BORDER[theme.pilar],
      textCls: theme.accentColor,
    },
    {
      title: "Kategori Aktif",
      formattedAmount: `${activeCount} Kategori`,
      sub: "Kategori tujuan yang digunakan dalam mutasi dan pembukuan",
      border: "border-ok/45 bg-ok/[0.06]",
      textCls: "text-fg",
    },
    {
      title: "Kategori Nonaktif",
      formattedAmount: `${inactiveCount} Kategori`,
      sub:
        inactiveCount > 0
          ? "Kategori yang dinonaktifkan (arsip mutasi lama tetap tersimpan)"
          : "Tidak ada kategori nonaktif saat ini",
      border: inactiveCount > 0 ? "border-warn/45 bg-warn/[0.06]" : "border-line bg-surface",
      textCls: inactiveCount > 0 ? "text-warn" : "text-muted",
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
