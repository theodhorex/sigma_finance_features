# -*- coding: utf-8 -*-
"""Desain PDF laporan keuangan.
Bedanya: kop (logo, nama, alamat, kontak) dan footer dibaca dari pengaturan, bukan tertulis di kode.
Kertas Letter, font Lexend (judul) dan Arial/Liberation (isi), palet biru, tabel gaya akuntansi, watermark DRAF."""
import os
from decimal import Decimal, ROUND_HALF_UP
from reportlab.lib.pagesizes import letter, landscape
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_RIGHT, TA_CENTER, TA_LEFT, TA_JUSTIFY
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle,
                                PageBreak, KeepTogether, LongTable)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader

ASET = os.path.join(os.path.dirname(os.path.abspath(__file__)), "aset")

def _liberation(f):
    for d in ("/usr/share/fonts/liberation", "/usr/share/fonts/truetype/liberation", "/usr/share/fonts/liberation-fonts", "/usr/share/fonts/TTF"):
        p = f"{d}/LiberationSans-{f}.ttf"
        if os.path.exists(p):
            return p
    raise FileNotFoundError("Font Liberation Sans tidak ditemukan (pasang paket ttf-liberation).")


BIRU, BIRU_TUA, BIRU_MUDA, BIRU_PUCAT, ABU, GARIS = "#1155cc", "#0b5394", "#9fc5e8", "#cfe2f3", "#efefef", "#c9c9c9"
C = lambda h: colors.HexColor(h)

pdfmetrics.registerFont(TTFont("Lexend", ASET + "/Lexend-regular.ttf"))
pdfmetrics.registerFont(TTFont("Lexend-Bold", ASET + "/Lexend-bold.ttf"))
for n, f in (("Arial", "Regular"), ("Arial-Bold", "Bold"), ("Arial-Italic", "Italic"), ("Arial-BoldItalic", "BoldItalic")):
    pdfmetrics.registerFont(TTFont(n, _liberation(f)))   # metrik sama dengan Arial
pdfmetrics.registerFontFamily("Arial", normal="Arial", bold="Arial-Bold", italic="Arial-Italic", boldItalic="Arial-BoldItalic")
pdfmetrics.registerFontFamily("Lexend", normal="Lexend", bold="Lexend-Bold", italic="Lexend", boldItalic="Lexend-Bold")

# ------------------------------------------------------------------ gaya teks
def ps(name, **kw):
    base = dict(fontName="Arial", fontSize=9, leading=12.5, textColor=colors.black, alignment=TA_JUSTIFY, spaceAfter=4)
    base.update(kw)
    return ParagraphStyle(name, **base)

ST = dict(
    body=ps("body"), kecil=ps("kecil", fontSize=8, leading=10.5),
    judul=ps("judul", fontName="Lexend-Bold", fontSize=17, leading=22, textColor=C(BIRU), alignment=TA_CENTER, spaceAfter=6),
    h2=ps("h2", fontName="Arial-Bold", fontSize=10, leading=13, alignment=TA_LEFT, spaceBefore=8, spaceAfter=3),
    sel=ps("sel", fontSize=8, leading=10, alignment=TA_LEFT, spaceAfter=0),
    selb=ps("selb", fontName="Arial-Bold", fontSize=8, leading=10, alignment=TA_LEFT, spaceAfter=0),
    selr=ps("selr", fontSize=8, leading=10, alignment=TA_RIGHT, spaceAfter=0),
    selrb=ps("selrb", fontName="Arial-Bold", fontSize=8, leading=10, alignment=TA_RIGHT, spaceAfter=0),
    selc=ps("selc", fontName="Lexend-Bold", fontSize=7.5, leading=10, alignment=TA_CENTER, spaceAfter=0),
    hdr=ps("hdr", fontName="Lexend-Bold", fontSize=8, leading=10, alignment=TA_CENTER, spaceAfter=0),
    hdrw=ps("hdrw", fontName="Lexend-Bold", fontSize=8, leading=10, alignment=TA_CENTER, textColor=colors.white, spaceAfter=0),
    bullet=ps("bullet", leftIndent=14, firstLineIndent=-10, spaceAfter=2),
)

# ------------------------------------------------------------------ angka
def rd(x):
    return int(Decimal(str(x)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))

def f0(x, strip_zero=True):
    if x is None:
        return ""
    n = rd(x)
    if n == 0 and strip_zero:
        return "-"
    s = f"{abs(n):,}".replace(",", ".")
    return f"({s})" if n < 0 else s

def f2(x):
    if x is None:
        return ""
    s = f"{abs(x):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"({s})" if x < 0 else s

def rp(x, dec=False):
    return "Rp" + (f2(x) if dec else f0(x, strip_zero=False))

# ------------------------------------------------------------------ halaman (kop + footer + watermark)
KOP = dict(nama="", alamat="", kontak="", logo="", footer="Dokumen draf, belum diaudit", draf=True)

def _bagi_nama(nama):
    """Nama perusahaan satu baris bila pendek; bila panjang dibagi dua baris di spasi terdekat dengan tengah."""
    if len(nama) <= 18 or " " not in nama:
        return [nama]
    tengah = len(nama) / 2
    pos = min((i for i, ch in enumerate(nama) if ch == " "), key=lambda i: abs(i - tengah))
    return [nama[:pos], nama[pos + 1:]]

def _bagi_teks(teks, lebar=58):
    import textwrap
    return textwrap.wrap(teks or "", lebar)[:2]

def buat_halaman(landscape_mode):
    pagesize = landscape(letter) if landscape_mode else letter
    W, H = pagesize
    mx = inch if not landscape_mode else 0.7 * inch

    def dekor(c, doc):
        c.saveState()
        if KOP["draf"]:        # watermark hanya untuk dokumen belum final (bulan belum dikunci)
            c.saveState()
            c.translate(W / 2, H / 2 - 20); c.rotate(38)
            c.setFillColor(colors.Color(0.07, 0.33, 0.8, alpha=0.06))
            c.setFont("Lexend-Bold", 120)
            c.drawCentredString(0, 0, "DRAF")
            c.restoreState()
        # kop: kiri = logo + nama perusahaan, kanan = alamat & kontak (rata kanan)
        cy = H - 0.80 * inch
        lh = 0.50 * inch
        x = mx
        if KOP["logo"] and os.path.exists(KOP["logo"]):
            iw, ih = ImageReader(KOP["logo"]).getSize()
            lw = min(lh * iw / ih, 1.1 * inch)
            lh2 = lw * ih / iw
            c.drawImage(KOP["logo"], mx, cy - lh2 / 2, width=lw, height=lh2, mask="auto")
            x = mx + lw + 0.14 * inch
        c.setFillColor(colors.black)
        c.setFont("Arial-Bold", 15)
        baris = _bagi_nama(KOP["nama"])
        if len(baris) == 1:
            c.drawString(x, cy - 0.07 * inch, baris[0])
        else:
            c.drawString(x, cy + 0.03 * inch, baris[0]); c.drawString(x, cy - 0.17 * inch, baris[1])
        xr = W - mx
        c.setFillColor(C(BIRU)); c.setFont("Arial-Bold", 7.5)
        c.drawRightString(xr, cy + 0.30 * inch, "ALAMAT")
        c.setFillColor(colors.HexColor("#333333")); c.setFont("Arial", 8)
        for i, t in enumerate(_bagi_teks(KOP["alamat"])):
            c.drawRightString(xr, cy + (0.18 - 0.12 * i) * inch, t)
        c.setFillColor(C(BIRU)); c.setFont("Arial-Bold", 7.5)
        c.drawRightString(xr, cy - 0.09 * inch, "KONTAK")
        c.setFillColor(colors.HexColor("#333333")); c.setFont("Arial", 8)
        c.drawRightString(xr, cy - 0.21 * inch, KOP["kontak"] or "")
        c.setStrokeColor(colors.HexColor("#c9d3e3")); c.setLineWidth(0.8)
        c.line(mx, H - 1.27 * inch, W - mx, H - 1.27 * inch)
        c.setStrokeColor(C(BIRU)); c.setLineWidth(2.4); c.setLineCap(0)
        c.line(mx, H - 1.27 * inch, mx + 1.1 * inch, H - 1.27 * inch)
        # footer
        c.setFillColor(colors.HexColor("#555555"))
        c.line(mx, 0.78 * inch, W - mx, 0.78 * inch)
        c.setFont("Arial", 8)
        c.drawString(mx, 0.55 * inch, f"{KOP['nama']}  |  {KOP['footer']}")
        c.setFillColor(C(BIRU))
        c.drawRightString(W - mx, 0.55 * inch, f"Halaman {doc.page}")
        c.restoreState()

    frame = Frame(mx, 0.95 * inch, W - 2 * mx, H - 0.95 * inch - 1.4 * inch, leftPadding=0, rightPadding=0,
                  topPadding=0, bottomPadding=0, id="f")
    return pagesize, PageTemplate(id="p", frames=[frame], onPage=dekor), W - 2 * mx

def doc_baru(path, landscape_mode):
    pagesize, tpl, lebar = buat_halaman(landscape_mode)
    d = BaseDocTemplate(path, pagesize=pagesize, pageTemplates=[tpl], title=os.path.basename(path)[:-4],
                        author=KOP["nama"], leftMargin=0, rightMargin=0, topMargin=0, bottomMargin=0)
    return d, lebar

def P(t, s="body"):
    return Paragraph(t, ST[s] if isinstance(s, str) else s)

def judul_laporan(teks, pasangan, lebar):
    """Blok judul rata tengah: entitas, nama laporan, periode, satuan (gaya laporan akuntansi)."""
    d = dict(pasangan)
    ent = d.get("Entitas", "")
    per = f"Per tanggal {d['Per tanggal']}" if "Per tanggal" in d else (f"Periode {d['Periode']}" if "Periode" in d else "")
    mu = d.get("Mata uang", "")
    satuan = "(dalam rupiah)" if "Rupiah" in mu else (f"({mu})" if mu else "")
    c = lambda n, **k: ps(n, alignment=TA_CENTER, spaceAfter=0, **k)
    out = [Spacer(1, 2)]
    if ent:
        out.append(Paragraph(ent, c("je", fontName="Arial-Bold", fontSize=10.5, leading=14)))
    out.append(Paragraph(teks, c("jt", fontName="Lexend-Bold", fontSize=14, leading=19, textColor=C(BIRU))))
    if per:
        out.append(Paragraph(per, c("jp", fontSize=9, leading=12.5)))
    if satuan:
        out.append(Paragraph(f"<i>{satuan}</i>", c("js", fontSize=8, leading=11, textColor=colors.HexColor("#555555"))))
    out.append(Spacer(1, 8))
    return out

HITAM = colors.HexColor("#222222")

def _kurung(v):
    return v if v in ("", "-") or v.startswith("(") else f"({v})"

def tabel_statement(baris, lebar, kolom_lebar, header, num_cols, size="sel", pad=2.3, lr=5, kurung_biaya=False):
    """Gaya laporan akuntansi (tanpa kotak/warna): baris rinci menjorok, kolom rinci + kolom jumlah,
    garis tunggal di bawah angka yang dijumlahkan, garis ganda di bawah total akhir.
    baris: list (jenis, label, catatan, [nilai...]); jenis: sec|line|sub|tot|sp."""
    GARIS_T = 0.6
    ps_l = lambda n, **k: ps(n, fontSize=8.3, leading=10.6, alignment=TA_LEFT, spaceAfter=0, **k)
    ps_r = lambda n, **k: ps(n, fontSize=8.3, leading=10.6, alignment=TA_RIGHT, spaceAfter=0, **k)
    dua = (num_cols == 1)
    if dua:
        w = [lebar * 0.54, lebar * 0.10, lebar * 0.18, lebar * 0.18]
        ncol = 4
        hdr = [Paragraph(header[0], ps("h1", fontName="Lexend-Bold", fontSize=8, leading=10, alignment=TA_LEFT, spaceAfter=0)),
               Paragraph(header[1], ps("h2c", fontName="Lexend-Bold", fontSize=8, leading=10, alignment=TA_CENTER, spaceAfter=0)),
               Paragraph(header[2], ps("h3", fontName="Lexend-Bold", fontSize=8, leading=10, alignment=TA_RIGHT, spaceAfter=0)), "", ]
    else:
        w = kolom_lebar
        ncol = len(header)
        hdr = [Paragraph(header[0], ps("h1", fontName="Lexend-Bold", fontSize=8, leading=10, alignment=TA_LEFT, spaceAfter=0))] + \
              [Paragraph(h, ps("hn", fontName="Lexend-Bold", fontSize=7.5, leading=9.5, alignment=TA_RIGHT, spaceAfter=0)) for h in header[1:]]
    data = [hdr]
    cmds = [("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
            ("TOPPADDING", (0, 0), (-1, -1), pad), ("BOTTOMPADDING", (0, 0), (-1, -1), pad),
            ("LEFTPADDING", (0, 0), (-1, -1), lr), ("RIGHTPADDING", (0, 0), (-1, -1), lr + (2 if dua else 0)),
            ("LINEABOVE", (0, 0), (-1, 0), GARIS_T, HITAM), ("LINEBELOW", (0, 0), (-1, 0), GARIS_T, HITAM),
            ("TOPPADDING", (0, 0), (-1, 0), 5), ("BOTTOMPADDING", (0, 0), (-1, 0), 5)]
    if dua:
        cmds.append(("SPAN", (2, 0), (3, 0)))
    # kolom tujuan tiap baris rinci (dua kolom): rinci jika diikuti jumlah ("sub" atau "TOTAL ..."), selain itu kolom jumlah
    tujuan = {}
    for i, (j, lab, cat, vals) in enumerate(baris):
        if j != "line":
            continue
        k = i + 1
        while k < len(baris) and baris[k][0] == "line":
            k += 1
        nxt = baris[k] if k < len(baris) else None
        rinci = nxt is not None and (nxt[0] == "sub" or (nxt[0] == "tot" and nxt[1].upper().startswith("TOTAL ")))
        tujuan[i] = 2 if rinci else 3
    kol_prev = None     # (indeks baris data, kolom) angka terakhir sebelum baris jumlah
    for i, (jenis, label, cat, vals) in enumerate(baris):
        r = len(data)
        bold = jenis in ("sec", "sub", "tot")
        if jenis == "sec":
            lab = Paragraph(label, ps_l("sec", fontName="Arial-Bold"))
        elif jenis == "line":
            lab = Paragraph(label, ps_l("li", leftIndent=12))
        elif jenis == "sub":
            lab = Paragraph(label, ps_l("su", fontName="Arial-Bold", leftIndent=12))
        elif jenis == "sp":
            lab = Paragraph("", ps("spc", fontSize=2, leading=3, spaceAfter=0))
        else:
            lab = Paragraph(label, ps_l("to", fontName="Arial-Bold"))
        catp = Paragraph(cat or "", ps("c", fontSize=8.3, leading=10.6, alignment=TA_CENTER, spaceAfter=0)) if jenis != "sp" else ""
        stl = ps_r("rb", fontName="Arial-Bold") if bold else ps_r("rn")
        if dua:
            v = vals[0] if vals else ""
            if kurung_biaya and jenis == "sub" and (label.startswith("Total HPP") or label.startswith("Total Beban")):
                v = _kurung(v)
            row = [lab, catp, "", ""]
            if jenis in ("line",):
                row[tujuan[i]] = Paragraph(v, stl)
            elif jenis in ("sub", "tot"):
                row[3] = Paragraph(v, stl)
            data.append(row)
            if jenis in ("sub", "tot") and kol_prev is not None:
                # garis tunggal di bawah angka yang dijumlahkan (kolom rinci atau kolom jumlah)
                cmds.append(("LINEBELOW", (kol_prev[1], kol_prev[0]), (kol_prev[1], kol_prev[0]), 0.5, HITAM))
            if jenis == "tot":
                ganda = label.upper().startswith(("TOTAL ASET", "TOTAL LIABILITAS DAN", "LABA (RUGI) BERSIH", "LABA BERSIH"))
                if ganda:
                    cmds.append(("LINEBELOW", (3, r), (3, r), 0.5, HITAM, 1, None, 0, 2, 1.4))   # garis ganda
            if jenis == "line":
                kol_prev = (r, tujuan[i])
            elif jenis in ("sub", "tot"):
                kol_prev = (r, 3)
            else:
                kol_prev = None if jenis in ("sec", "sp") else kol_prev
        else:
            row = [lab] + [Paragraph(v, stl) for v in vals]
            data.append(row)
            if jenis in ("sub", "tot"):
                cmds.append(("LINEABOVE", (1, r), (-1, r), 0.5, HITAM))
            if jenis == "tot":
                cmds.append(("LINEBELOW", (1, r), (-1, r), 0.5, HITAM, 1, None, 0, 2, 1.4))
        if jenis == "sp":
            cmds += [("TOPPADDING", (0, r), (-1, r), 2), ("BOTTOMPADDING", (0, r), (-1, r), 2)]
        if jenis == "sec":
            cmds += [("TOPPADDING", (0, r), (-1, r), pad + 3)]
    cmds.append(("LINEBELOW", (0, len(data) - 1), (-1, len(data) - 1), GARIS_T, HITAM))
    t = Table(data, colWidths=w, repeatRows=1)
    t.setStyle(TableStyle(cmds))
    return t

def tabel_akuntansi(header, rows, widths, aligns, size=7.5, total=False, grup_garis=None, indent_kredit_kol=None, tebal_baris=None):
    """Gaya laporan akuntansi (sama dengan Laporan Laba Rugi per Lini): tanpa kotak dan warna,
    garis hitam di atas dan bawah header, garis tunggal di atas total dan garis ganda di bawahnya.
    Dipakai untuk tabel debit/kredit (Neraca Saldo, Jurnal Umum, Buku Besar)."""
    al = {"L": TA_LEFT, "R": TA_RIGHT, "C": TA_CENTER}
    hs = lambda a: ps("ha", fontName="Lexend-Bold", fontSize=size, leading=size + 2, alignment=a, spaceAfter=0)
    data = [[Paragraph(h, hs(al[a] if a != "L" else TA_LEFT)) for h, a in zip(header, aligns)]]
    tebal_baris = tebal_baris or set()
    for i, r in enumerate(rows):
        tebal = (total and i == len(rows) - 1) or i in tebal_baris or str(r[0]).strip().lower().startswith("total")
        data.append([Paragraph(str(c), ps("ta", fontName="Arial-Bold" if tebal else "Arial", fontSize=size, leading=size + 1.8,
                                          alignment=al[a], spaceAfter=0, leftIndent=(8 if (indent_kredit_kol is not None and j == indent_kredit_kol[0]
                                                                                           and indent_kredit_kol[1](r)) else 0)))
                     for j, (c, a) in enumerate(zip(r, aligns))])
    t = LongTable(data, colWidths=widths, repeatRows=1)
    cmds = [("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 1.8), ("BOTTOMPADDING", (0, 0), (-1, -1), 1.8),
            ("LEFTPADDING", (0, 0), (-1, -1), 4), ("RIGHTPADDING", (0, 0), (-1, -1), 4),
            ("LINEABOVE", (0, 0), (-1, 0), 0.6, HITAM), ("LINEBELOW", (0, 0), (-1, 0), 0.6, HITAM),
            ("TOPPADDING", (0, 0), (-1, 0), 4), ("BOTTOMPADDING", (0, 0), (-1, 0), 4)]
    n = len(data) - 1
    if total:
        cmds += [("LINEABOVE", (2 if len(header) > 3 else 1, n), (-1, n), 0.5, HITAM),
                 ("LINEBELOW", (2 if len(header) > 3 else 1, n), (-1, n), 0.5, HITAM, 1, None, 0, 2, 1.4)]
    for i in (grup_garis or []):
        if i < n:
            cmds.append(("LINEBELOW", (0, i), (-1, i), 0.25, C("#bdbdbd")))
    cmds.append(("LINEBELOW", (0, n), (-1, n), 0.6, HITAM))
    t.setStyle(TableStyle(cmds))
    return t
