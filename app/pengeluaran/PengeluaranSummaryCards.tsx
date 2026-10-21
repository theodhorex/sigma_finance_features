import { formatRupiah } from "@/lib/format";
import type { PengeluaranMeta } from "@/lib/types/pengeluaran";
import { SummaryCard } from "@/app/components/ui/SummaryCard";
import { SummaryCardGrid } from "@/app/components/ui/SummaryCardGrid";

interface Props {
  meta: PengeluaranMeta;
}

export default function PengeluaranSummaryCards({ meta }: Props) {
  return (
    <SummaryCardGrid
      accessibleLabel="Ringkasan Pengeluaran"
      columns={2}
      className="gap-2.5 sm:gap-3"
    >
      <SummaryCard
        title="Total Pengeluaran"
        formattedValue={formatRupiah(meta.totalNominal)}
        description="Total pengeluaran terkonversi ke IDR"
        tone="danger"
        className="p-3! sm:py-3! sm:px-4! [&_h3]:text-xs [&_p.text-2xl]:text-lg [&_p.text-2xl]:mt-1 [&_p.text-xs]:mt-1"
      />
      <SummaryCard
        title="Jumlah Transaksi"
        formattedValue={`${meta.total.toLocaleString("id-ID")}x`}
        description="Transaksi pengeluaran terdaftar"
        tone="neutral"
        className="p-3! sm:py-3! sm:px-4! [&_h3]:text-xs [&_p.text-2xl]:text-lg [&_p.text-2xl]:mt-1 [&_p.text-xs]:mt-1"
      />
    </SummaryCardGrid>
  );
}
