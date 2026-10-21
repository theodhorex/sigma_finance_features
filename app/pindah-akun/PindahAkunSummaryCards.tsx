import { formatRupiah } from "@/lib/format";
import type { PindahAkunMeta } from "@/lib/types/pindah-akun";
import { SummaryCard } from "@/app/components/ui/SummaryCard";
import { SummaryCardGrid } from "@/app/components/ui/SummaryCardGrid";

interface Props {
  meta: PindahAkunMeta;
  monthLabel: string;
}

export default function PindahAkunSummaryCards({ meta, monthLabel }: Props) {
  return (
    <SummaryCardGrid
      accessibleLabel="Ringkasan Pindah Akun"
      columns={2}
      className="gap-2.5 sm:gap-3"
    >
      <SummaryCard
        title="Total Mutasi Pindah Dana"
        formattedValue={`${meta.total.toLocaleString("id-ID")} transaksi`}
        description={`Periode ${monthLabel}`}
        tone="neutral"
        className="p-3! sm:py-3! sm:px-4! [&_h3]:text-xs [&_p.text-2xl]:text-lg [&_p.text-2xl]:mt-1 [&_p.text-xs]:mt-1"
      />
      <SummaryCard
        title="Total Volume Dana Dipindahkan"
        formattedValue={formatRupiah(meta.totalNominal)}
        description="Pergeseran saldo internal (netral terhadap Laba/Rugi)"
        tone="warning"
        className="p-3! sm:py-3! sm:px-4! [&_h3]:text-xs [&_p.text-2xl]:text-lg [&_p.text-2xl]:mt-1 [&_p.text-xs]:mt-1"
      />
    </SummaryCardGrid>
  );
}
