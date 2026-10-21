import { formatRupiah } from "@/lib/format";
import type { PemasukanMeta } from "@/lib/types/pemasukan";
import { SummaryCard } from "@/app/components/ui/SummaryCard";
import { SummaryCardGrid } from "@/app/components/ui/SummaryCardGrid";

interface Props {
  meta: PemasukanMeta;
}

export default function PemasukanSummaryCards({ meta }: Props) {
  return (
    <SummaryCardGrid
      accessibleLabel="Ringkasan Pemasukan"
      columns={3}
      className="gap-2.5 sm:gap-3"
    >
      <SummaryCard
        title="Total Ditagihkan"
        formattedValue={formatRupiah(meta.totalInvoiced)}
        description={`${meta.total} transaksi terdaftar`}
        tone="neutral"
        className="p-3! sm:py-3! sm:px-4! [&_h3]:text-xs [&_p.text-2xl]:text-lg [&_p.text-2xl]:mt-1 [&_p.text-xs]:mt-1"
      />
      <SummaryCard
        title="Total Diterima"
        formattedValue={formatRupiah(meta.totalDiterima)}
        description="Dana masuk terverifikasi"
        tone="positive"
        className="p-3! sm:py-3! sm:px-4! [&_h3]:text-xs [&_p.text-2xl]:text-lg [&_p.text-2xl]:mt-1 [&_p.text-xs]:mt-1"
      />
      <SummaryCard
        title="Total Sisa"
        formattedValue={formatRupiah(meta.totalSisa)}
        description={meta.totalSisa > 0 ? "Belum tertagih / terbayar" : "Semua lunas"}
        tone={meta.totalSisa > 0 ? "danger" : "neutral"}
        className="p-3! sm:py-3! sm:px-4! [&_h3]:text-xs [&_p.text-2xl]:text-lg [&_p.text-2xl]:mt-1 [&_p.text-xs]:mt-1"
      />
    </SummaryCardGrid>
  );
}
