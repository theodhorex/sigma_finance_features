#!/usr/bin/env python3
"""Foto angka PT Contoh: checksum jumlah debit/kredit per bulan per akun dari seluruh jurnal.
Dipakai membuktikan migrasi multi company tidak menggeser angka.   python3 scripts/foto_angka.py [keluaran.json]
Hanya membaca database (SQL langsung, tidak lewat Prisma)."""
import hashlib, json, os, re, subprocess, sys
env = {}
for line in open(os.path.join(os.path.dirname(__file__), "..", ".env")):
    m = re.match(r'^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$', line)
    if m: env[m.group(1)] = m.group(2)
sql = "SELECT j.periode, b.akunKode, ROUND(SUM(b.debit),2), ROUND(SUM(b.kredit),2), COUNT(*) FROM JurnalBaris b JOIN Jurnal j ON j.id=b.jurnalId WHERE {w} GROUP BY j.periode, b.akunKode ORDER BY j.periode, b.akunKode"
where = "j.companyId='pt-utama'" if "--pt-utama" in sys.argv else "1=1"
out = subprocess.run(["mariadb", "-h", env["DATABASE_HOST"], "-P", env.get("DATABASE_PORT", "3306"), "-u", env["DATABASE_USER"], "-N", "-B", env["DATABASE_NAME"], "-e", sql.format(w=where)],
                     env={**os.environ, "MYSQL_PWD": env["DATABASE_PASSWORD"]}, capture_output=True, text=True, check=True).stdout
teks = out.strip().replace("\t", "|")
h = hashlib.sha256(teks.encode()).hexdigest()
print(f"baris={len(teks.splitlines())} sha256={h}")
args = [a for a in sys.argv[1:] if not a.startswith("--")]
if args: json.dump({"hash": h, "teks": teks}, open(args[0], "w"))
