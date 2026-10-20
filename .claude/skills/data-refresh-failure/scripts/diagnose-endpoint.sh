#!/usr/bin/env bash
# Diagnosis umum untuk endpoint yang dipolling/di-refetch oleh widget klien.
# Pemakaian: bash diagnose-endpoint.sh "<URL lengkap dengan query valid>" [URL_dengan_param_salah]
# Contoh   : bash diagnose-endpoint.sh "http://localhost:3000/api/dashboard/chart?mode=monthly&year=2026&month=10" "http://localhost:3000/api/dashboard/chart?mode=bad"
# Hanya membaca (GET); tidak mengubah data; tidak mencetak .env atau password.
set -u
URL="${1:?Isi URL endpoint sebagai argumen pertama}"
BAD="${2:-}"

echo "== 1. Respons normal"
out=$(curl -s -D - -o /tmp/.diag_body --max-time 15 -w "TIME=%{time_total}\nCODE=%{http_code}\n" "$URL" 2>&1) || true
code=$(echo "$out" | awk -F= '/^CODE=/{print $2}')
echo "status                -> ${code:-000}   (000 = tidak terjangkau)"
echo "waktu                 -> $(echo "$out" | awk -F= '/^TIME=/{print $2}') dtk   (lambat bila mendekati interval polling)"
ctype=$(echo "$out" | tr -d '\r' | awk 'tolower($1)=="content-type:"{print $2}')
echo "content-type          -> ${ctype:-?}"
cc=$(echo "$out" | tr -d '\r' | awk 'tolower($1)=="cache-control:"{print $2,$3}')
echo "cache-control         -> ${cc:-tidak ada}"
if [ "${code:-000}" = "200" ] && echo "${ctype:-}" | grep -qi json; then
  python3 -c "import json;json.load(open('/tmp/.diag_body'))" 2>/dev/null \
    && echo "body JSON             -> valid" || echo "body JSON             -> TIDAK valid (klien akan gagal saat res.json())"
fi

echo "== 2. Revalidasi (ETag)"
etag=$(echo "$out" | tr -d '\r' | awk 'tolower($1)=="etag:"{print $2}')
if [ -n "$etag" ]; then
  c=$(curl -s -o /dev/null -w "%{http_code}" --max-time 15 -H "If-None-Match: $etag" "$URL")
  echo "If-None-Match         -> $c   (harus 304)"
else
  echo "ETag                  -> tidak ada (tidak masalah bila endpoint memang tanpa ETag)"
fi

if [ -n "$BAD" ]; then
  echo "== 3. Input salah"
  b=$(curl -s -o /dev/null -w "%{http_code}" --max-time 15 "$BAD")
  echo "param salah           -> $b   (harus 4xx, bukan 5xx; klien tidak boleh mengulang 4xx)"
fi

echo "== 4. Database (opsional, bila .env ada)"
if [ -f .env ] && command -v mariadb >/dev/null; then
  pw=$(grep '^DATABASE_URL' .env | sed -E 's#.*://[^:]+:([^@]*)@.*#\1#')
  db=$(grep '^DATABASE_URL' .env | sed -E 's#.*/([^/?"]+)"?$#\1#')
  MYSQL_PWD="$pw" mariadb -uroot -h127.0.0.1 "$db" -N -e "SELECT 1" >/dev/null 2>&1 \
    && echo "MySQL ($db)           -> terjangkau" || echo "MySQL ($db)           -> TIDAK terjangkau"
else
  echo "dilewati"
fi
rm -f /tmp/.diag_body
