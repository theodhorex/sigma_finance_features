---
name: data-refresh-failure
description: Diagnosa dan tangani kegagalan muat/perbarui data di widget klien yang polling atau refetch (status "Gagal memperbarui", data basi, loading menggantung, tidak ter-update setelah aksi).
---

# Kegagalan pembaruan data di widget

Berlaku untuk widget klien mana pun yang mengambil data berulang: polling, refetch saat fokus/online, atau dipicu aksi (mis. grafik, tabel riwayat upload, kartu ringkasan). Contoh lengkap dan spesifik: skill `chart-refresh-failure` (kode di `app/components/useChartData.ts`, `lib/chart-refresh.ts`).

## Kontrak (berlaku untuk semua widget)

Saat satu pembaruan gagal:
1. **Stale-while-error**: data terakhir yang valid tetap tampil, tidak dikosongkan dan tidak diganti spinner.
2. **Status terlihat dan sopan**: pesan Indonesia yang menyebut kejadian dan tindak lanjut, di `role="status"` (polite), tanpa kode HTTP mentah dan tanpa detail internal.
3. **Sembuh sendiri**: pembaruan berikutnya yang sukses menghapus pesan dan memajukan penanda "Diperbarui HH:MM:SS".
4. **Pemicu pemulihan**: interval, tab terlihat lagi, fokus, `online`, dan pemicu aksi; polling berhenti saat tab tersembunyi.
5. **Request tunggal yang berlaku**: request lama dibatalkan (`AbortController`) dan respons usang diabaikan.
6. **Konsol bersih**: tanpa error JS dan warning React.

## Langkah

1. **Klasifikasi.** Jalankan `bash .claude/skills/data-refresh-failure/scripts/diagnose-endpoint.sh "<URL valid>" "<URL param salah>"` dari root project. Selesai bila kelas penyebab (A-F) tertulis dengan bukti: output skrip, log server, atau tab Network.
2. **Tangani sesuai kelas.** Selesai bila penyebab hilang, bukan hanya pesannya tersembunyi.
3. **Periksa kontrak** terhadap enam butir di atas dengan reproduksi aman. Selesai bila tiap butir terbukti (browser atau tes), termasuk pemulihan setelah penyebab dihilangkan.
4. **Kunci dengan tes.** Logika murni (pemilihan retry, backoff, polling) ke vitest dengan fake timers di `tests/`. `pnpm test`, `pnpm lint`, `pnpm exec tsc --noEmit` bersih.

## Kelas penyebab

| Kelas | Tanda | Penanganan |
|---|---|---|
| A. Jaringan/server tak terjangkau | status `000`, `fetch` melempar `TypeError`, browser offline | Pulihkan server atau koneksi; event `online` memicu refetch. Tidak ada perbaikan kode kecuali kontrak 1-3 belum terpenuhi. |
| B. Input salah (4xx) | respons 400/404 dengan `{error}` | Perbaiki pemanggil (URL, parameter, route yang belum ada). Hentikan percobaan ulang otomatis: 4xx tidak sembuh sendiri. |
| C. Server/DB error (5xx) | log `[METHOD /api/...]`, skrip: MySQL tidak terjangkau | Pulihkan MySQL/MariaDB, `DATABASE_URL`, adapter di `lib/prisma.ts`. Percobaan ulang berjeda (backoff) layak untuk 5xx. |
| D. Lambat/menggantung | waktu respons mendekati interval, tidak ada respons | Batasi dengan `AbortController` + batas waktu; cari query lambat di `lib/server/`. |
| E. Respons rusak | status 200 tetapi body bukan JSON atau bentuk berbeda dari tipe di `lib/types/` | Perbaiki route atau tipe; validasi bentuk data di klien sebelum dipakai. |
| F. Kelihatan gagal, sebenarnya normal | tab tersembunyi, request dibatalkan, respons usang, 304 (browser melaporkan 200 ke JS) | Tidak ada tindakan; itu perilaku yang diinginkan. |

## Penanganan per jenis (yang direkomendasikan)

- **Cobalah lagi** hanya untuk A, C, D. Untuk B dan E, hentikan dan tampilkan pesan yang menjelaskan masalahnya.
- **Backoff**: perpanjang jeda setelah tiap kegagalan beruntun (mis. interval x2 sampai batas), kembali ke interval normal setelah satu sukses.
- **Pesan menurut jenis**: offline ("Tidak ada koneksi"), server ("Server bermasalah"), input/respons tak valid ("Data tidak dapat dibaca"). Semuanya menyebut bahwa data lama masih ditampilkan.
- **Aksi manual**: tombol "Coba lagi" dan penanda umur data setelah gangguan panjang.
- **Mutasi (upload, simpan)** berbeda dari pembacaan: jangan diulang otomatis; tampilkan hasil dan biarkan pengguna memutuskan, agar tidak menggandakan data (server memakai `fingerprint` sebagai pengaman).

## Reproduksi aman

DevTools "Offline", atau intercept request dan balas 4xx/5xx/body rusak (Playwright `page.route`, atau `fetch` yang di-mock di tes). Service MySQL dan database `finance` tetap berjalan dan utuh.
