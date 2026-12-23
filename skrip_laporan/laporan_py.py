#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Pembuat berkas Buku Besar (dan pembantu desain yang dipakai render.py).

  python laporan_py.py xlsx-buku-besar  data.json keluaran.xlsx
  python laporan_py.py pdf-buku-besar   data.json keluaran.pdf

data.json ditulis oleh web (lib/generate.ts). Desain PDF: desain_pdf.py. Butuh: openpyxl, reportlab.
"""
import json, os, sys, datetime as dt
import openpyxl
from openpyxl.styles import Font, Alignment, Border, Side
from openpyxl.drawing.image import Image as XlImage

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)

BULAN = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]

def tgl(s):
    return dt.date.fromisoformat(s[:10])


# ------------------------------------------------------------------ PDF
def siapkan_desain(data):
    import desain_pdf as D
    pr = data["parameter"]
    D.KOP.update(nama=pr["perusahaan"], alamat=pr["alamat"], kontak=pr["kontak"], footer=pr["footer"], draf=pr.get("draf", True))
    logo = data.get("logo")
    if logo and os.path.exists(logo):
        D.KOP["logo"] = logo
    else:
        D.KOP["logo"] = ""  # tanpa logo unggahan: kop tulisan
    return D


def label_periode(pr):
    a, b = tgl(pr["awal"]), tgl(pr["akhir"])
    if (a.year, a.month) == (b.year, b.month):
        return f"{a.day} – {b.day} {BULAN[b.month]} {b.year}", f"{b.day} {BULAN[b.month]} {b.year}"
    return f"{a.day} {BULAN[a.month]} {a.year} – {b.day} {BULAN[b.month]} {b.year}", f"{b.day} {BULAN[b.month]} {b.year}"


def blok_ttd(D, lebar, pr):
    """Kolom tanda tangan: Penyusun (kiri) dan Direktur Utama (kanan). Tanggal = hari terakhir bulan laporan."""
    from reportlab.platypus import Table, TableStyle, Paragraph, Spacer, KeepTogether
    from reportlab.lib.styles import ParagraphStyle
    akhir = tgl(pr["akhir"])
    sel = D.ST["sel"]
    sel_r = ParagraphStyle("sel_r2", parent=sel, alignment=2)
    esc = lambda t: str(t).replace("&", "&amp;").replace("<", "&lt;")
    t = Table([[Paragraph("<br/>Disusun dan diperiksa oleh,", sel),
                Paragraph(f"{esc(pr['kota'])}, {akhir.day} {BULAN[akhir.month]} {akhir.year}<br/>Disetujui oleh,", sel_r)],
               [Spacer(1, 24), Spacer(1, 24)],
               [Paragraph(f"<b>{esc(pr['penyusun'])}</b><br/>{esc(pr['jabatanPenyusun'])}", sel),
                Paragraph(f"<b>{esc(pr['direktur'])}</b><br/>{esc(pr['jabatanDirektur'])}", sel_r)]],
              colWidths=[lebar * 0.5, lebar * 0.5])
    t.setStyle(TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                           ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
    return KeepTogether([Spacer(1, 14), t])


def pdf_buku_besar(data, keluar):
    D = siapkan_desain(data)
    from reportlab.platypus import Paragraph
    pr = data["parameter"]
    per, _ = label_periode(pr)
    doc, L = D.doc_baru(keluar, True)
    s = D.judul_laporan("BUKU BESAR", [("Entitas", pr["entitas"]), ("Periode", per), ("Mata uang", "Rupiah (Rp)")], L)
    esc = lambda t: str(t).replace("&", "&amp;").replace("<", "&lt;")
    awal = tgl(pr["awal"]).strftime("%d/%m/%Y")
    for a in data["bukuBesar"]:
        rows = [[awal, "", "Saldo awal", "", "", D.f2(a["saldoAwal"])]]
        for b in a["baris"]:
            rows.append([tgl(b["tgl"]).strftime("%d/%m/%Y"), b["no"], b["ket"], D.f2(b["debit"]) if b["debit"] else "", D.f2(b["kredit"]) if b["kredit"] else "", D.f2(b["saldo"])])
        rows.append(["", "", "Saldo akhir", "", "", D.f2(a["saldoAkhir"])])
        head = Paragraph(f"<b>{esc(a['kode'])}  {esc(a['nama'])}</b>",
                         D.ps("bb", fontName="Arial-Bold", fontSize=9, leading=12, alignment=0, spaceBefore=6, spaceAfter=2, keepWithNext=1))
        s += [head, D.tabel_akuntansi(["Tanggal", "No Jurnal", "Keterangan", "Debit", "Kredit", "Saldo"], rows,
                                      [L * 0.09, L * 0.08, L * 0.45, L * 0.12, L * 0.12, L * 0.14], ["L", "L", "L", "R", "R", "R"], size=7, total=True)]
    s.append(blok_ttd(D, L, pr))
    doc.build(s)


# ------------------------------------------------------------------ xlsx Buku Besar (semua akun)
def xlsx_buku_besar(data, keluar):
    pr = data["parameter"]
    BIRU = "1B56C4"
    ft = lambda b=False, size=9, color="000000", it=False: Font(name="Arial", size=size, bold=b, color=color, italic=it)
    thin = Side(style="thin", color="000000")
    hair = Side(style="thin", color="BFBFBF")
    thick = Side(style="thick", color=BIRU)
    dbl = Side(style="double", color="000000")
    NF = '#,##0.00;(#,##0.00);"-"'
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Buku Besar"
    ws.sheet_view.showGridLines = False
    for col, w in zip("ABCDEF", (12, 13, 62, 18, 18, 20)):
        ws.column_dimensions[col].width = w
    logo = data.get("logo")
    nama_col = 1
    if logo and os.path.exists(logo):
        try:
            im = XlImage(logo)
            h = 52
            im.width, im.height = int(im.width * h / im.height), h
            ws.add_image(im, "A1")
            nama_col = 2
        except Exception:
            pass
    ws.cell(1, nama_col, pr["perusahaan"]).font = ft(True, 16)
    ws.merge_cells(start_row=1, start_column=nama_col, end_row=3, end_column=3)
    ws.cell(1, nama_col).alignment = Alignment(vertical="center")
    for r, v, bold in ((1, "ALAMAT", True), (2, pr["alamat"], False), (3, "KONTAK", True), (4, pr["kontak"], False)):
        ws.merge_cells(start_row=r, start_column=4, end_row=r, end_column=6)
        c = ws.cell(r, 4, v)
        c.font = ft(bold, 8, BIRU if bold else "404040")
        c.alignment = Alignment(horizontal="right", vertical="center", wrap_text=True)
    ws.row_dimensions[2].height = 30
    for c in range(1, 7):
        ws.cell(4, c).border = Border(bottom=thick)
    per, pertgl = label_periode(pr)
    for r, v, f_ in ((6, pr["entitas"], ft(True, 11)), (7, "BUKU BESAR", ft(True, 14, BIRU)), (8, f"Periode {per}", ft(size=10)), (9, "(dalam rupiah)", ft(it=True, color="595959"))):
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
        ws.cell(r, 1, v).font = f_
        ws.cell(r, 1).alignment = Alignment(horizontal="center")
    r = 11
    awal = tgl(pr["awal"])
    for a in data["bukuBesar"]:
        ws.cell(r, 1, f"{a['kode']}  {a['nama']}").font = ft(True, 10)
        r += 1
        for i, t in enumerate(["Tanggal", "No Jurnal", "Keterangan", "Debit", "Kredit", "Saldo"]):
            c = ws.cell(r, 1 + i, t)
            c.font = ft(True)
            c.border = Border(top=thin, bottom=thin)
            c.alignment = Alignment(horizontal="right" if i >= 3 else "left")
        r += 1
        ws.cell(r, 1, awal).number_format = "dd/mm/yyyy"
        ws.cell(r, 3, "Saldo awal").font = ft()
        ws.cell(r, 6, a["saldoAwal"]).number_format = NF
        awal_row = r
        r += 1
        for b in a["baris"]:
            ws.cell(r, 1, tgl(b["tgl"])).number_format = "dd/mm/yyyy"
            ws.cell(r, 2, b["no"])
            ws.cell(r, 3, b["ket"]).data_type = "s"
            ws.cell(r, 3).alignment = Alignment(wrap_text=True, vertical="top")
            ws.cell(r, 4, b["debit"] or None).number_format = NF
            ws.cell(r, 5, b["kredit"] or None).number_format = NF
            # saldo = rumus (saldo sebelumnya +/- mutasi) menurut sifat normal akun, supaya tetap hidup bila ada koreksi di Excel
            tanda = "+" if a["normal"] == "D" else "-"
            tanda2 = "-" if a["normal"] == "D" else "+"
            ws.cell(r, 6, f"=F{r-1}{tanda}N(D{r}){tanda2}N(E{r})").number_format = NF
            r += 1
        ws.cell(r, 3, "Saldo akhir").font = ft(True)
        c = ws.cell(r, 6, f"=F{r-1}")
        c.number_format = NF
        c.font = ft(True)
        for col in range(3, 7):
            ws.cell(r, col).border = Border(top=thin, bottom=dbl)
        for rr in range(awal_row, r + 1):
            for col in range(1, 7):
                cc = ws.cell(rr, col)
                if cc.font == Font():
                    cc.font = ft()
                elif cc.font.name != "Arial":
                    cc.font = ft()
        r += 2
    r += 1
    akhir = tgl(pr["akhir"])
    ws.cell(r, 1, "Disusun dan diperiksa oleh,").font = ft()
    ws.cell(r, 5, f"{pr['kota']}, {akhir.day} {BULAN[akhir.month]} {akhir.year}").font = ft()
    ws.cell(r + 1, 5, "Disetujui oleh,").font = ft()
    ws.cell(r + 4, 1, pr["penyusun"]).font = ft(True)
    ws.cell(r + 5, 1, pr["jabatanPenyusun"]).font = ft()
    ws.cell(r + 4, 5, pr["direktur"]).font = ft(True)
    ws.cell(r + 5, 5, pr["jabatanDirektur"]).font = ft()
    ws.page_setup.orientation = "landscape"
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.oddFooter.left.text = f"{pr['perusahaan']}  |  {pr['footer']}"
    ws.oddFooter.right.text = "Halaman &P"
    wb.save(keluar)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    perintah, jalur, keluar = sys.argv[1:]
    with open(jalur, encoding="utf-8") as f:
        data = json.load(f)
    {"xlsx-buku-besar": xlsx_buku_besar, "pdf-buku-besar": pdf_buku_besar}[perintah](data, keluar)
    print("selesai", keluar)
