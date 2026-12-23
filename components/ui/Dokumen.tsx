// Blok judul laporan bergaya dokumen (sama dengan kepala halaman PDF): entitas, nama laporan, periode, satuan. Rata tengah.
// Murni presentasional; font mengikuti web, judul memakai warna merek.
export function JudulDokumen({ entitas, judul, periode, satuan = "(dalam rupiah)" }: { entitas: string; judul: string; periode: string; satuan?: string }) {
  return (
    <div className="mb-4 text-center">
      <div className="text-[15px] font-bold">{entitas}</div>
      <h2 className="mt-0.5 text-[20px] font-bold leading-tight tracking-[-0.01em] text-brand">{judul}</h2>
      <div className="mt-0.5 text-sm">{periode}</div>
      {satuan && <div className="text-xs italic text-ink-soft">{satuan}</div>}
    </div>
  );
}
