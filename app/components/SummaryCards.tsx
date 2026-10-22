import type { DashboardResponse } from "@/lib/types/dashboard";
import { formatRupiah } from "@/lib/format";
import { Box, Scale, TrendDown, TrendUp } from "./icons";
import { SummaryCard, type SummaryCardProperties } from "./ui/SummaryCard";
import { SummaryCardGrid } from "./ui/SummaryCardGrid";

interface SummaryCardItem {
  title: string;
  icon: React.ReactNode;
  tone: NonNullable<SummaryCardProperties["tone"]>;
  amount: number;
  sub: string;
  href: string;
}

export default function SummaryCards({ data }: { data: DashboardResponse }) {
  const { summary } = data;
  const surplus = summary.net.status === "surplus";

  const cards: SummaryCardItem[] = [
    {
      title: "Total Pemasukan",
      icon: <TrendUp className="size-5" />,
      tone: "positive",
      amount: summary.income.total,
      sub: `${summary.income.transactionCount} transaksi`,
      href: "/pemasukan",
    },
    {
      title: "Total Pengeluaran",
      icon: <TrendDown className="size-5" />,
      tone: "danger",
      amount: summary.expense.total,
      sub: `${summary.expense.transactionCount} transaksi`,
      href: "/pengeluaran",
    },
    {
      title: "Bersih (Laba / Rugi)",
      icon: <Scale className="size-5" />,
      tone: "information",
      amount: summary.net.total,
      sub: surplus ? "Surplus" : "Defisit",
      href: "/pencatatan",
    },
    {
      title: "Nilai Buku Aset",
      icon: <Box className="size-5" />,
      tone: "violet",
      amount: summary.assetBookValue.total,
      sub: `${summary.assetBookValue.assetCount} aset terdaftar`,
      href: "/aset-bersih",
    },
  ];

  return (
    <SummaryCardGrid accessibleLabel="Ringkasan" columns={4}>
      {cards.map((c) => (
        <SummaryCard
          key={c.title}
          title={c.title}
          formattedValue={formatRupiah(c.amount)}
          description={c.sub}
          tone={c.tone}
          icon={c.icon}
          actionLink={{ label: "Lihat detail", href: c.href }}
          className="!p-3.5"
        />
      ))}
    </SummaryCardGrid>
  );
}
