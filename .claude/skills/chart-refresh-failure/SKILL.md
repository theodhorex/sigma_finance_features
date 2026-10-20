---
name: chart-refresh-failure
description: Diagnosa dan tangani status "Gagal memperbarui" pada kartu Grafik Keuangan dashboard (polling, ETag, sinyal upload gagal atau grafik tidak ter-update).
---

# Gagal memperbarui grafik

Kontrak umum, kelas penyebab, dan penanganan per jenis ada di skill `data-refresh-failure`; berkas ini hanya memuat yang spesifik grafik.

Kode terkait: `app/components/useChartData.ts` (hook, state `error`), `app/components/ChartCard.tsx` (pesan `role="status"`), `lib/chart-refresh.ts` (polling 30 dtk `CHART_POLL_MS`, pause saat tab tersembunyi, sinyal upload), `app/api/dashboard/chart/route.ts` (ETag, 304, 400, 500).

## Perilaku yang benar (kontrak)

Saat satu refresh gagal, semua ini berlaku sekaligus:
1. Grafik dan angka lama tetap tampil.
2. Pesan "Gagal memperbarui, mencoba lagi otomatis. Data lama tetap ditampilkan." muncul di `role="status"`.
3. Pesan hilang pada refresh berikutnya yang sukses; "Diperbarui HH:MM:SS" maju.
4. Pemulihan terjadi dalam satu `CHART_POLL_MS` (atau seketika saat tab terlihat / fokus / online kembali) setelah penyebab hilang.
5. Konsol bebas error JS dan warning React.

## Langkah

1. **Klasifikasi.** Jalankan `bash .claude/skills/chart-refresh-failure/scripts/diagnose.sh` dari root project. Selesai bila kelas penyebab (A-E) sudah tertulis dengan bukti dari output skrip atau log server.
2. **Tangani sesuai kelas** (tabel di bawah). Selesai bila penyebab hilang, bukan hanya pesannya.
3. **Verifikasi kontrak.** Reproduksi kegagalan dengan cara aman (lihat "Reproduksi"), amati lima butir kontrak di atas, lalu pulihkan dan amati butir 3-4. Selesai bila kelimanya terbukti di browser atau tes.
4. **Kunci dengan tes** di `tests/chart/` bila perilakunya ada di logika murni (`startAutoRefresh`, ETag). `pnpm test`, `pnpm lint`, `pnpm exec tsc --noEmit` bersih.

## Kelas penyebab

| Kelas | Tanda | Penanganan |
|---|---|---|
| A. Jaringan / server mati | `diagnose.sh` kode `000`; `fetch` melempar `TypeError`; browser offline | Tidak ada perbaikan kode. Hidupkan server (`pnpm dev`) atau pulihkan koneksi; event `online` memicu refetch otomatis. |
| B. Parameter salah (400) | Pesan `Gagal memuat grafik (400)`; body `{error}` | Perbaiki pemanggil (`useChartData` / URL). Request 400 tidak sembuh dengan mengulang. |
| C. Server atau database error (500) | Log `[GET /api/dashboard/chart]`; `diagnose.sh` MySQL tidak terjangkau | Pulihkan MySQL/MariaDB, periksa `DATABASE_URL` di `.env` dan adapter di `lib/prisma.ts`. Polling berikutnya memulihkan sendiri. |
| D. Request menggantung | Tidak ada respons; pesan tidak muncul | Request lama dibatalkan oleh refresh berikutnya (`AbortController`), jadi tertahan paling lama satu interval. Cari query lambat di `lib/server/dashboard.ts`. |
| E. Terlihat gagal, sebenarnya normal | Tab tersembunyi (polling berhenti), request yang dibatalkan, respons usang diabaikan, 304 | Tidak ada tindakan; ini desain. Browser menyembunyikan 304 dari JS (dilaporkan sebagai 200). |

## Reproduksi aman

Gunakan DevTools "Offline", atau intercept request ke `/api/dashboard/chart` dan balas 500 (Playwright `page.route`, atau `fetch` yang dimock di tes). Service MySQL dan data di database `finance` tetap berjalan dan utuh.

## Celah yang diketahui (belum ditangani kode)

- Semua kegagalan diperlakukan sama; 400 ikut "mencoba lagi" tiap interval tanpa hasil (kelas B).
- Tidak ada backoff: server yang down dipanggil tiap 30 detik.
- Pesan tidak membedakan offline, server error, dan parameter salah.
- Tidak ada tombol "Coba lagi" manual dan tidak ada penanda lama data kedaluwarsa setelah gangguan panjang.
- Status gagal hanya ditinjau lewat kode, belum diuji di browser.
