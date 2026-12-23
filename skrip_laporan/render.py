#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Merender dokumen laporan generik (lib/dokumen-laporan.ts) ke xlsx atau pdf.

  python render.py xlsx data.json keluaran.xlsx
  python render.py pdf  data.json keluaran.pdf

data.json = {"parameter": {...identitas & periode...}, "logo": "jalur atau kosong", "dokumen": [{sheet, judul, periode, blok:[...]}]}
Tidak ada nama perusahaan, akun, atau lini yang tertulis di sini.
"""
import json, os, re, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from laporan_py import siapkan_desain, blok_ttd, tgl, BULAN  # noqa: E402

BIRU = "1B56C4"


def render_xlsx(data, keluar):
    import openpyxl
    from openpyxl.styles import Font, Alignment, Border, Side
    from openpyxl.utils import get_column_letter
    pr = data["parameter"]
    thin, dbl = Side(style="thin", color="000000"), Side(style="double", color="000000")
    ft = lambda b=False, size=9, color="000000", it=False: Font(name="Arial", size=size, bold=b, color=color, italic=it)
    NF = '#,##0.00;(#,##0.00);"-"'
    wb = openpyxl.Workbook()
    wb.remove(wb.active)
    for d in data["dokumen"]:
        ws = wb.create_sheet(re.sub(r"[\\/*?:\[\]]", " ", d["sheet"])[:31])
        ws.sheet_view.showGridLines = False
        tabel = [b for b in d["blok"] if b["t"] == "tabel"]
        ncol = max([len(t["kolom"]) for t in tabel] or [1])
        utama = max(tabel, key=lambda t: len(t["kolom"])) if tabel else None
        total = 130 if ncol > 5 else 95
        lebar = [max(9, round(k["lebar"] * total)) for k in utama["kolom"]] if utama else [100]
        for i, w in enumerate(lebar):
            ws.column_dimensions[get_column_letter(i + 1)].width = w
        r = 1
        for teks, f_ in ((pr["perusahaan"], ft(True, 12)), (d["judul"], ft(True, 13, BIRU)), (d["periode"], ft(size=10)), ("(dalam rupiah)", ft(it=True, color="595959"))):
            c = ws.cell(r, 1, teks)
            c.font = f_
            c.alignment = Alignment(horizontal="center")
            if ncol > 1:
                ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=ncol)
            r += 1
        r += 1
        for b in d["blok"]:
            if b["t"] in ("h", "p"):
                c = ws.cell(r, 1, b["teks"])
                c.data_type = "s"
                c.font = ft(b["t"] == "h", 10 if b["t"] == "h" else 9)
                c.alignment = Alignment(wrap_text=True, vertical="top")
                if ncol > 1:
                    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=ncol)
                if b["t"] == "p":
                    ws.row_dimensions[r].height = 13 * max(1, -(-len(b["teks"]) // max(40, int(sum(lebar) * 1.05))))
                r += 1
                continue
            kolom = b["kolom"]
            # Tabel dengan kolom lebih sedikit dari lembar: kolom terakhirnya tetap di kolom paling kanan.
            posisi = list(range(1, len(kolom))) + [ncol] if len(kolom) < ncol else list(range(1, len(kolom) + 1))
            for i, k in enumerate(kolom):
                c = ws.cell(r, posisi[i], k["label"])
                c.font = ft(True)
                c.alignment = Alignment(horizontal={"R": "right", "C": "center"}.get(k.get("rata"), "left"), vertical="bottom", wrap_text=True)
            for col in range(1, ncol + 1):
                ws.cell(r, col).border = Border(top=thin, bottom=thin)
            r += 1
            for baris in b["baris"]:
                j = baris["jenis"]
                for i, v in enumerate(baris["nilai"]):
                    if v is None or v == "":
                        continue
                    c = ws.cell(r, posisi[i], v)
                    if isinstance(v, str):
                        c.data_type = "s"          # teks dari pengguna tidak pernah dibaca sebagai rumus
                    angka = isinstance(v, (int, float)) and kolom[i].get("rata") == "R"
                    if angka:
                        c.number_format = NF
                    c.font = ft(j != "line")
                    c.alignment = Alignment(horizontal={"R": "right", "C": "center"}.get(kolom[i].get("rata"), "left"), vertical="top",
                                            indent=1 if (i == 0 and j == "line") else 0, wrap_text=not angka and len(kolom) <= 8)
                if j in ("sub", "tot"):
                    for i in range(1, len(kolom)):
                        if kolom[i].get("rata") == "R":
                            ws.cell(r, posisi[i]).border = Border(top=thin, bottom=dbl if j == "tot" else None)
                r += 1
            r += 1
        akhir = tgl(pr["akhir"])
        kanan = max(1, ncol - 1)
        ws.cell(r + 1, 1, "Disusun dan diperiksa oleh,").font = ft()
        ws.cell(r + 1, kanan if ncol > 1 else 1, f"{pr['kota']}, {akhir.day} {BULAN[akhir.month]} {akhir.year}").font = ft()
        if ncol > 1:
            ws.cell(r + 2, kanan, "Disetujui oleh,").font = ft()
            ws.cell(r + 5, kanan, pr["direktur"]).font = ft(True)
            ws.cell(r + 6, kanan, pr["jabatanDirektur"]).font = ft()
        ws.cell(r + 5, 1, pr["penyusun"]).font = ft(True)
        ws.cell(r + 6, 1, pr["jabatanPenyusun"]).font = ft()
        ws.page_setup.orientation = "landscape" if ncol > 5 else "portrait"
        ws.page_setup.fitToWidth = 1
        ws.page_setup.fitToHeight = 0
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.oddFooter.left.text = f"{pr['perusahaan']}  |  {pr['footer']}".replace("&", "&&")
        ws.oddFooter.right.text = "Halaman &P"
    wb.save(keluar)


def render_pdf(data, keluar):
    D = siapkan_desain(data)
    from reportlab.platypus import Paragraph, Table, TableStyle, PageBreak, Spacer
    from reportlab.lib import colors
    pr = data["parameter"]
    dokumen = [d for d in data["dokumen"] if not d.get("tanpaPdf")]
    lanskap = any(b["t"] == "tabel" and len(b["kolom"]) > 6 for d in dokumen for b in d["blok"])
    doc, L = D.doc_baru(keluar, lanskap)
    esc = lambda t: str(t).replace("&", "&amp;").replace("<", "&lt;")
    hitam = colors.HexColor("#222222")
    al = {"L": 0, "C": 1, "R": 2}
    s = []
    for n, d in enumerate(dokumen):
        if n:
            s.append(PageBreak())
        s += D.judul_laporan(esc(d["judul"]), [("Entitas", esc(pr["entitas"])), ("Periode" if not d["periode"].startswith("Per tanggal") else "Per tanggal", esc(re.sub(r"^(Periode|Per tanggal) ", "", d["periode"]))), ("Mata uang", "Rupiah (Rp)")], L)
        for b in d["blok"]:
            if b["t"] == "h":
                s.append(Paragraph(esc(b["teks"]), D.ST["h2"]))
                continue
            if b["t"] == "p":
                s.append(Paragraph(esc(b["teks"]), D.ST["kecil"]))
                continue
            kolom = b["kolom"]
            banyak = len(kolom)
            size = 8 if banyak <= 4 else 7 if banyak <= 8 else 6
            gaya = lambda nama, rata, tebal, indent=0: D.ps(nama, fontName="Arial-Bold" if tebal else "Arial", fontSize=size, leading=size + 2, alignment=al[rata], spaceAfter=0, leftIndent=indent)
            isi = [[Paragraph(f"<b>{esc(k['label'])}</b>", gaya("kh", k.get("rata", "L"), True)) for k in kolom]]
            cmds = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 3),
                    ("TOPPADDING", (0, 0), (-1, -1), 1.6), ("BOTTOMPADDING", (0, 0), (-1, -1), 1.6),
                    ("LINEABOVE", (0, 0), (-1, 0), 0.6, hitam), ("LINEBELOW", (0, 0), (-1, 0), 0.6, hitam)]
            for baris in b["baris"]:
                j = baris["jenis"]
                row = []
                for i, v in enumerate(baris["nilai"]):
                    rata = kolom[i].get("rata", "L")
                    if v is None:
                        teks = ""
                    elif isinstance(v, (int, float)) and rata == "R":
                        teks = D.f0(v)
                    else:
                        teks = esc(v)
                    row.append(Paragraph(teks, gaya("kb", rata, j != "line", 8 if (i == 0 and j == "line") else 0)))
                isi.append(row)
                k = len(isi) - 1
                if j in ("sub", "tot"):
                    for i in range(1, banyak):
                        if kolom[i].get("rata") == "R":
                            cmds.append(("LINEABOVE", (i, k), (i, k), 0.5, hitam))
                            if j == "tot":
                                cmds.append(("LINEBELOW", (i, k), (i, k), 0.5, hitam, 1, None, 0, 2, 1.4))
            cmds.append(("LINEBELOW", (0, len(isi) - 1), (-1, len(isi) - 1), 0.6, hitam))
            jml = sum(k["lebar"] for k in kolom)
            t = Table(isi, colWidths=[L * k["lebar"] / jml for k in kolom], repeatRows=1)
            t.setStyle(TableStyle(cmds))
            s += [Spacer(1, 3), t, Spacer(1, 5)]
    s.append(blok_ttd(D, L, pr))
    doc.build(s)


if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[1] not in ("xlsx", "pdf"):
        raise SystemExit(__doc__)
    perintah, jalur, keluar = sys.argv[1:]
    with open(jalur, encoding="utf-8") as f:
        data = json.load(f)
    (render_xlsx if perintah == "xlsx" else render_pdf)(data, keluar)
    print("selesai", keluar)
