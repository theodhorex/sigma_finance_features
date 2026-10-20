import { MONTH_NAMES } from "@/lib/format";

const field = "field mt-1.5";

export default function PdfCard({ month, year }: { month: number; year: number }) {
  const years = Array.from({ length: 5 }, (_, i) => year - 3 + i);
  return (
    <section aria-labelledby="pdf" className="card">
      <div className="card-head">
        <div>
          <h2 id="pdf" className="card-title">Generate Laporan PDF</h2>
          <p className="card-sub">Ekspor laporan Neraca + Laba Rugi siap cetak dalam format PDF</p>
        </div>
      </div>
      {/* TODO: sambungkan ke /api/reports/pdf; sementara tanpa aksi */}
      <form className="card-body flex flex-wrap items-end gap-4">
        <label className="min-w-36 flex-1 text-sm font-medium">
          Bulan
          <select name="month" defaultValue={month} className={field}>
            {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </label>
        <label className="min-w-28 flex-1 text-sm font-medium">
          Tahun
          <select name="year" defaultValue={year} className={field}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-primary max-sm:w-full">
          Generate PDF
        </button>
      </form>
    </section>
  );
}
