import { formatRupiah } from "@/lib/format";
import type { LaporanPdfData, LaporanPdfLabaRugi, LaporanPdfNeraca } from "@/lib/types/laporan-pdf";
import type { ReportLine } from "@/lib/types/dashboard";

/** Escape karakter berbahaya untuk mencegah XSS pada HTML cetak. */
export function escapeHtml(str: string | null | undefined): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Format tanggal generate dalam bahasa Indonesia: "21 Oktober 2026, 02.20". */
export function formatGeneratedDate(isoString?: string): string {
  const d = isoString ? new Date(isoString) : new Date();
  if (Number.isNaN(d.getTime())) return "—";
  const datePart = d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
  const timePart = d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
  return `${datePart}, ${timePart}`;
}

function renderRows(lines: ReportLine[] | undefined, emptyText: string): string {
  if (!lines || lines.length === 0) {
    return `<tr><td colspan="2" style="color:#999;font-style:italic">${escapeHtml(emptyText)}</td></tr>`;
  }
  return lines
    .map(
      (line) =>
        `<tr><td>${escapeHtml(line.label)}${
          line.count !== undefined ? ` <span style="font-size:9pt;color:#666">(${line.count}x)</span>` : ""
        }</td><td class="amount${line.amount < 0 ? " red" : ""}">${formatRupiah(line.amount)}</td></tr>`
    )
    .join("");
}

/** Blok dua kolom: Neraca (kiri) dan Laporan Laba Rugi (kanan) untuk satu periode. */
function renderLaporanBlock(neraca: LaporanPdfNeraca, labaRugi: LaporanPdfLabaRugi): string {
  const asetRows = renderRows(neraca.assets, "Belum ada data aset");
  const liabilitasRows = renderRows(neraca.liabilities, "Belum ada data liabilitas");
  const ekuitasRows = renderRows(neraca.equity, "Belum ada data ekuitas");

  const pendapatanRows = renderRows(labaRugi.revenue, "Belum ada data pendapatan");
  const bebanRows = renderRows(labaRugi.expense, "Belum ada data beban");

  const balanceStatusHtml = neraca.isBalanced
    ? `<tr><td colspan="2" class="balance-status balanced">✓ Neraca Seimbang (Aset = Liabilitas + Ekuitas)</td></tr>`
    : `<tr><td colspan="2" class="balance-status unbalanced">⚠ Neraca Tidak Seimbang</td></tr>`;

  return `<div class="two-col">
  <!-- NERACA -->
  <div class="section">
    <h3>Neraca (Laporan Posisi Keuangan)</h3>
    <table>
      <tr class="subheader"><td colspan="2">ASET</td></tr>
      ${asetRows}
      <tr class="total-row"><td>Total Aset</td><td class="amount">${formatRupiah(neraca.totalAssets)}</td></tr>

      <tr style="height:12px"></tr>
      <tr class="subheader"><td colspan="2">LIABILITAS</td></tr>
      ${liabilitasRows}
      <tr class="total-row"><td>Total Liabilitas</td><td class="amount">${formatRupiah(neraca.totalLiabilities)}</td></tr>

      <tr style="height:12px"></tr>
      <tr class="subheader"><td colspan="2">EKUITAS</td></tr>
      ${ekuitasRows}
      <tr class="total-row"><td>Total Ekuitas</td><td class="amount">${formatRupiah(neraca.totalEquity)}</td></tr>

      <tr style="height:8px"></tr>
      <tr class="grand-total"><td>TOTAL LIABILITAS DAN EKUITAS</td><td class="amount">${formatRupiah(neraca.liabilitiesPlusEquity)}</td></tr>
      ${balanceStatusHtml}
    </table>
  </div>

  <!-- LABA RUGI -->
  <div class="section">
    <h3>Laporan Laba Rugi</h3>
    <table>
      <tr class="subheader"><td colspan="2">PENDAPATAN</td></tr>
      ${pendapatanRows}
      <tr class="total-row"><td>Total Pendapatan</td><td class="amount green">${formatRupiah(labaRugi.totalRevenue)}</td></tr>

      <tr style="height:12px"></tr>
      <tr class="subheader"><td colspan="2">BEBAN</td></tr>
      ${bebanRows}
      <tr class="total-row"><td>Total Beban</td><td class="amount red">${formatRupiah(labaRugi.totalExpense)}</td></tr>

      <tr style="height:8px"></tr>
      <tr class="grand-total ${labaRugi.net >= 0 ? "green" : "red"}">
        <td>LABA BERSIH</td>
        <td class="amount">${formatRupiah(labaRugi.net)}</td>
      </tr>
    </table>
  </div>
</div>`;
}

/**
 * Fungsi murni untuk menghasilkan string HTML dokumen laporan keuangan siap cetak.
 * Meniru tata letak SIGMA ICHIBOT dengan Neraca & Laba Rugi, footer tanda tangan,
 * dan auto-print browser.
 */
export function buildLaporanHtml(data: LaporanPdfData): string {
  const { period, neraca, labaRugi, generatedAt } = data;
  const tglGenerate = formatGeneratedDate(generatedAt);

  const bulanan = data.bulanan ?? [];
  const bulananHtml = bulanan
    .map(
      (b) => `<div class="month-page">
<div class="month-title">Rincian Bulan ${escapeHtml(b.label)}</div>
${renderLaporanBlock(b.neraca, b.labaRugi)}
</div>`
    )
    .join("\n");
  const ringkasanTitle = bulanan.length
    ? `<div class="month-title year-title">Rincian Satu Tahun Penuh (${escapeHtml(String(period.year))})</div>`
    : "";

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
  table .subheader td { font-weight: 600; font-size: 10pt; text-transform: uppercase; letter-spacing: 0.3px; color: #444; background: #f5f5f5; padding: 5px 6px; text-align: left !important; border-radius: 2px; }
  table .total-row td { font-weight: 700; border-top: 1px solid #999; padding-top: 7px; }
  table .grand-total td { font-weight: 800; font-size: 12pt; border-top: 2.5px double #111; padding-top: 8px; margin-top: 4px; }
  table .green { color: #16a34a; }
  table .red { color: #dc2626; }
  table .amount { font-variant-numeric: tabular-nums; }
  table .balance-status { font-size: 9pt; padding-top: 6px; text-align: right; }
  table .balance-status.balanced { color: #16a34a; font-weight: 600; }
  table .balance-status.unbalanced { color: #dc2626; font-weight: 600; }
  .footer { margin-top: 60px; display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; text-align: center; font-size: 10pt; }
  .footer .sign-area { border-top: 1px solid #999; padding-top: 60px; margin-top: 8px; }
  .month-title { font-size: 13pt; font-weight: 700; margin-bottom: 14px; padding: 6px 10px; background: #f0f0f0; border-left: 4px solid #111; }
  .month-page { break-after: page; page-break-after: always; }
  .year-page { break-before: page; page-break-before: always; }
  @page { margin: 12mm; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
<div class="header">
  <h1>SIGMA ICHIBOT</h1>
  <h2>Laporan Keuangan</h2>
  <div class="period">Periode: ${escapeHtml(period.label)}</div>
  <div class="generated-at">Dibuat pada: ${escapeHtml(tglGenerate)}</div>
</div>

${bulananHtml}

<div class="year-page">
${ringkasanTitle}
${renderLaporanBlock(neraca, labaRugi)}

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
  Laporan ini dibuat secara otomatis oleh SIGMA ICHIBOT pada ${escapeHtml(tglGenerate)}
</div>
</div>

<script>
  window.onload = () => window.print();
</script>
</body>
</html>`;
}
