import type { PemasukanQueryParams } from "@/lib/types/pemasukan";
import ListPagination from "@/app/components/list/ListPagination";

interface Props {
  page: number;
  totalPages: number;
  total: number;
  params: PemasukanQueryParams;
}

export default function PemasukanPagination({ page, totalPages, total, params }: Props) {
  return (
    <ListPagination
      page={page}
      totalPages={totalPages}
      total={total}
      basePath="/pemasukan"
      params={params as Record<string, string | number | undefined | null>}
      itemLabel="transaksi"
      ariaLabel="Paginasi tabel pemasukan"
    />
  );
}
