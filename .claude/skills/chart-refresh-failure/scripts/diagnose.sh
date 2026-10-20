#!/usr/bin/env bash
# Diagnosis cepat untuk status "Gagal memperbarui" pada kartu Grafik Keuangan.
# Pemakaian: bash diagnose.sh [BASE_URL]   (default http://localhost:3000, jalankan dari root project)
# Hanya membaca: tidak mengubah data, tidak mencetak password.
set -u
BASE="${1:-http://localhost:3000}"
Q="mode=monthly&year=2026&month=10&entity=all"
U="$BASE/api/dashboard/chart?$Q"

echo "== 1. Endpoint chart"
code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "$U") || code="000"
echo "GET chart             -> $code   (200 normal | 000 server tidak terjangkau | 500 server/DB error)"
etag=$(curl -sI --max-time 10 "$U" | tr -d '\r' | awk 'tolower($1)=="etag:"{print $2}')
if [ -n "$etag" ]; then
  c304=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 -H "If-None-Match: $etag" "$U")
  echo "If-None-Match         -> $c304   (harus 304)"
else
  echo "ETag                  -> tidak ada (endpoint gagal atau header hilang)"
fi
bad=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "$BASE/api/dashboard/chart?mode=bad")
echo "Param salah           -> $bad   (harus 400; klien tidak boleh mengulang request 400)"

echo "== 2. Database"
if [ -f .env ]; then
  pw=$(grep '^DATABASE_URL' .env | sed -E 's#.*://[^:]+:([^@]*)@.*#\1#')
  db=$(grep '^DATABASE_URL' .env | sed -E 's#.*/([^/?"]+)"?$#\1#')
  if MYSQL_PWD="$pw" mariadb -uroot -h127.0.0.1 "$db" -N -e "SELECT COUNT(*) FROM UploadBatch" >/dev/null 2>&1; then
    echo "MySQL ($db)           -> terjangkau"
  else
    echo "MySQL ($db)           -> TIDAK terjangkau (cek service MySQL/MariaDB dan DATABASE_URL)"
  fi
else
  echo ".env tidak ditemukan di direktori ini"
fi

echo "== 3. Ringkasan"
case "$code" in
  200) echo "Endpoint sehat. Bila UI tetap gagal, masalahnya di klien/jaringan browser: lihat Kelas A/D di SKILL.md." ;;
  400) echo "Klien mengirim parameter salah: lihat Kelas B." ;;
  000) echo "Server tidak terjangkau: lihat Kelas A (jalankan pnpm dev / cek port)." ;;
  *)   echo "Server/DB error ($code): lihat Kelas C dan log server ([GET /api/dashboard/chart])." ;;
esac
