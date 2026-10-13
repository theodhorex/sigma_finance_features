"use client";

import { useState } from "react";
import { Calendar, FileDown, Loader2 } from "lucide-react";

interface PdfRow { label: string; count?: number; total: number; }

interface LaporanPdfData {
  generatedAt?: string;
  period: { label: string };
  neraca: {
    asetRingkasan?: {
      totalUnit: number;
      totalHargaBeli: number;
      totalAkumulasiPenyusutan: number;
      nilaiBuku: number;
    };
    totalAset: number;
    liabilitas: { kategori: string; total: number }[];
    totalLiabilitas: number;
    ekuitas: { labaRugiBerjalan: number; modalPemilik: number };
    totalEkuitas: number;
  };
  labaRugi: {
    pendapatan: PdfRow[];
    totalPendapatan: number;
    beban: PdfRow[];
    totalBeban: number;
    labaBersih: number;
  };
}

function rp(val: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(val);
}

function escapeHtml(str: string | null | undefined): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatGeneratedDate(isoString: string) {
  const d = new Date(isoString);
  const datePart = d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timePart = d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart}, ${timePart}`;
}

// Generate PDF via browser print (no extra lib needed beyond CSS)
function generatePDFHtml(data: LaporanPdfData): string {
  const { period, neraca, labaRugi, generatedAt } = data;
  const tglGenerate = generatedAt ? formatGeneratedDate(generatedAt) : formatGeneratedDate(new Date().toISOString());

  const liabilitasRows = neraca.liabilitas && neraca.liabilitas.length > 0
    ? neraca.liabilitas.map(l => `
      <tr><td>${escapeHtml(l.kategori)}</td><td class="amount">${rp(l.total)}</td></tr>`).join("")
    : '<tr><td colspan="2" style="color:#999;font-style:italic">Tidak ada liabilitas aktif</td></tr>';

  const pendapatanRows = labaRugi.pendapatan.map(r => `
    <tr><td>${escapeHtml(r.label)}</td><td class="amount">${rp(r.total)}</td></tr>`).join("");

  const bebanRows = labaRugi.beban.map(r => `
    <tr><td>${escapeHtml(r.label)}</td><td class="amount">${rp(r.total)}</td></tr>`).join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8"/>
<title>Laporan Keuangan - ${escapeHtml(period.label)}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11pt; color: #111; background: #fff; padding: 32px 40px; }
  .header { text-align: center; margin-bottom: 36px; border-bottom: 2px solid #111; padding-bottom: 16px; }
  .header h1 { font-size: 16pt; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
  .header h2 { font-size: 12pt; font-weight: 600; margin-top: 4px; color: #333; }
  .header .period { font-size: 11pt; color: #555; margin-top: 2px; }
  .header .generated-at { font-size: 9.5pt; color: #666; margin-top: 4px; font-style: italic; }
  .section { margin-bottom: 32px; }
  .section h3 { font-size: 12pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #ccc; padding-bottom: 6px; margin-bottom: 12px; }
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 32px; }
  table { width: 100%; border-collapse: collapse; }
  table tr td { padding: 5px 4px; font-size: 10.5pt; }
  table tr td:last-child { text-align: right; }
  table .subheader td { font-weight: 600; font-size: 10pt; text-transform: uppercase; letter-spacing: 0.3px; color: #444; background: #f5f5f5; padding: 5px 6px; border-radius: 2px; }
  table .total-row td { font-weight: 700; border-top: 1px solid #999; padding-top: 7px; }
  table .grand-total td { font-weight: 800; font-size: 12pt; border-top: 2.5px double #111; padding-top: 8px; margin-top: 4px; }
  table .green { color: #16a34a; }
  table .red { color: #dc2626; }
  table .amount { font-variant-numeric: tabular-nums; }
  .footer { margin-top: 60px; display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; text-align: center; font-size: 10pt; }
  .footer .sign-area { border-top: 1px solid #999; padding-top: 60px; margin-top: 8px; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
<div class="header">
  <h1>SIGMA ICHIBOT</h1>
  <h2>Laporan Keuangan</h2>
  <div class="period">Periode: ${escapeHtml(period.label)}</div>
  <div class="generated-at">Tanggal Generate: ${escapeHtml(tglGenerate)}</div>
</div>

<div class="two-col">
  <!-- NERACA -->
  <div class="section">
    <h3>Neraca (Laporan Posisi Keuangan)</h3>
    <table>
      <tr class="subheader"><td colspan="2">ASET</td></tr>
      <tr>
        <td>Aset Tetap (Harga Perolehan)</td>
        <td class="amount">${rp(neraca.asetRingkasan?.totalHargaBeli ?? neraca.totalAset)}</td>
      </tr>
      <tr>
        <td>Akumulasi Penyusutan Aset Tetap</td>
        <td class="amount red">-${rp(neraca.asetRingkasan?.totalAkumulasiPenyusutan ?? 0)}</td>
      </tr>
      <tr style="font-weight:600">
        <td style="padding-left:8px;">Nilai Buku Bersih (${neraca.asetRingkasan?.totalUnit ?? 0} unit aset)</td>
        <td class="amount">${rp(neraca.totalAset)}</td>
      </tr>
      <tr class="total-row"><td>Total Aset</td><td class="amount">${rp(neraca.totalAset)}</td></tr>

      <tr style="height:12px"></tr>
      <tr class="subheader"><td colspan="2">LIABILITAS</td></tr>
      ${liabilitasRows}
      <tr class="total-row"><td>Total Liabilitas</td><td class="amount">${rp(neraca.totalLiabilitas)}</td></tr>

      <tr style="height:12px"></tr>
      <tr class="subheader"><td colspan="2">EKUITAS</td></tr>
      <tr><td>Modal Pemilik</td><td class="amount">${rp(neraca.ekuitas.modalPemilik)}</td></tr>
      <tr><td>Laba (Rugi) Berjalan</td><td class="amount ${neraca.ekuitas.labaRugiBerjalan >= 0 ? "green" : "red"}">${rp(neraca.ekuitas.labaRugiBerjalan)}</td></tr>
      <tr class="total-row"><td>Total Ekuitas</td><td class="amount">${rp(neraca.totalEkuitas)}</td></tr>

      <tr style="height:8px"></tr>
      <tr class="grand-total"><td>TOTAL LIABILITAS DAN EKUITAS</td><td class="amount">${rp(neraca.totalLiabilitas + neraca.totalEkuitas)}</td></tr>
    </table>
  </div>

  <!-- LABA RUGI -->
  <div class="section">
    <h3>Laporan Laba Rugi</h3>
    <table>
      <tr class="subheader"><td colspan="2">PENDAPATAN</td></tr>
      ${pendapatanRows || '<tr><td colspan="2" style="color:#999;font-style:italic">Tidak ada data</td></tr>'}
      <tr class="total-row"><td>Total Pendapatan</td><td class="amount green">${rp(labaRugi.totalPendapatan)}</td></tr>

      <tr style="height:12px"></tr>
      <tr class="subheader"><td colspan="2">BEBAN</td></tr>
      ${bebanRows || '<tr><td colspan="2" style="color:#999;font-style:italic">Tidak ada data</td></tr>'}
      <tr class="total-row"><td>Total Beban</td><td class="amount red">${rp(labaRugi.totalBeban)}</td></tr>

      <tr style="height:8px"></tr>
      <tr class="grand-total ${labaRugi.labaBersih >= 0 ? "green" : "red"}">
        <td>LABA BERSIH</td>
        <td class="amount">${rp(labaRugi.labaBersih)}</td>
      </tr>
    </table>
  </div>
</div>

<div class="footer">
  <div>
    <div>Dibuat oleh,</div>
    <div class="sign-area">( _____________________ )</div>
  </div>
  <div>
    <div>Diperiksa oleh,</div>
    <div class="sign-area">( _____________________ )</div>
  </div>
  <div>
    <div>Disetujui oleh,</div>
    <div class="sign-area">( _____________________ )</div>
  </div>
</div>

<div style="margin-top: 32px; text-align: right; font-size: 8.5pt; color: #888; border-top: 1px dashed #ddd; padding-top: 8px;">
  Laporan ini digenerate secara otomatis oleh SIGMA ICHIBOT pada ${escapeHtml(tglGenerate)}
</div>

<script>
  window.onload = () => window.print();
</script>
</body>
</html>`;
}

// ─── Component ────────────────────────────────────────────

const MONTHS = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const YEARS = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

export default function PdfGenerator() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [loading, setLoading] = useState(false);
  const [lastGeneratedAt, setLastGeneratedAt] = useState<string | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/laporan-pdf?year=${year}&month=${month}`);
      if (!res.ok) throw new Error("Gagal mengambil data.");
      const data: LaporanPdfData = await res.json();
      setLastGeneratedAt(data.generatedAt || new Date().toISOString());
      const html = generatePDFHtml(data);
      const win = window.open("", "_blank");
      if (win) {
        win.document.write(html);
        win.document.close();
      }
    } catch {
      alert("Gagal generate laporan. Pastikan sudah ada data.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-5 mt-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-white flex items-center gap-2">
            <FileDown className="w-4 h-4 text-purple-400" />
            Generate Laporan PDF
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Export laporan Neraca + Laba Rugi siap cetak dalam format PDF
          </p>
          {lastGeneratedAt && (
            <p className="text-[11px] text-gray-400 mt-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span>
                Terakhir digenerate:{" "}
                <span className="text-gray-200 font-medium">
                  {formatGeneratedDate(lastGeneratedAt)}
                </span>
              </span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Month */}
          <select
            value={month}
            onChange={(e) => setMonth(parseInt(e.target.value))}
            className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-purple-500 cursor-pointer"
          >
            {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>

          {/* Year */}
          <select
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value))}
            className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-purple-500 cursor-pointer"
          >
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>

          {/* Generate button */}
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg transition-colors"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Memproses...</>
            ) : (
              <><FileDown className="w-4 h-4" /> Generate PDF</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
