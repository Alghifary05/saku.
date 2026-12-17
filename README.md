# saku.

Saku adalah aplikasi pencatat keuangan pribadi. Semua rekening, e-wallet, uang tunai dan kartu
kamu ada di satu tempat, lengkap dengan total saldo, transaksi, laporan, budget dan tabungan.

**Buka aplikasinya:** https://alghifary05.github.io/saku./

Saku adalah web app (PWA). Tidak perlu App Store atau Play Store: buka alamat di atas lalu
pasang ke layar utama, dan Saku terbuka layar penuh seperti aplikasi biasa.

- [Pasang di HP atau komputer](#1-pasang-saku)
- [Simpan data ke Google Sheet kamu sendiri](#2-sambungkan-ke-google-sheet-opsional)
- [Masukkan transaksi otomatis dari email](#3-transaksi-otomatis-dari-email-opsional)
- [Untuk developer](#untuk-developer)

---

## 1. Pasang Saku

| Perangkat | Caranya |
| --- | --- |
| **iPhone / iPad** | Buka alamat di **Safari** > ketuk tombol **Bagikan** (kotak dengan panah ke atas) > **Tambahkan ke Layar Utama** > **Tambah**. |
| **Android** | Buka di **Chrome** > menu **⋮** > **Instal aplikasi** (atau **Tambahkan ke layar utama**). |
| **Windows** | Buka di **Chrome** atau **Edge** > klik ikon instal di bilah alamat (atau menu > **Instal Saku**). |
| **Mac** | Di **Safari**: menu **File** > **Tambahkan ke Dock**. Di **Chrome**: klik ikon instal di bilah alamat. |

Tanpa langkah lain, data kamu tersimpan **hanya di perangkat itu** (di browser). Kalau kamu mau
data aman di cloud dan sama di semua perangkat, lanjut ke langkah 2.

## 2. Sambungkan ke Google Sheet (opsional)

Saku bisa menyimpan semua data ke Google Sheet **milikmu sendiri**. Tidak ada server Saku dan
tidak ada orang lain yang bisa melihat datamu. Cukup sekali, sekitar 5 menit, dari komputer.

1. **Buat Sheet baru.** Buka [sheets.new](https://sheets.new) dan beri nama, misalnya `Saku`.
2. **Tempel kodenya.** Di Sheet itu buka **Extensions > Apps Script**. Hapus semua kode yang ada,
   lalu salin seluruh isi file [`apps-script/Code.gs`](apps-script/Code.gs) dan tempel di sana.
   Klik ikon **Save** (disket).
3. **Jalankan `setup`.** Di bagian atas, pilih fungsi `setup` lalu klik **Run**.
   - Google akan minta izin. Klik **Review permissions**, pilih akun kamu.
   - Kalau muncul "Google hasn't verified this app", klik **Advanced** > **Go to Saku (unsafe)**.
     Ini normal: "aplikasinya" adalah kode yang baru kamu tempel sendiri, berjalan di akunmu.
   - Setelah selesai, `setup` otomatis membuat semua tab yang dibutuhkan (Transactions, Accounts,
     Inbox, Categories, Budgets, Goals, Settings). Buka **Execution log** di bawah dan salin
     **Saku key** kamu.
4. **Publikasikan sebagai web app.** Klik **Deploy > New deployment**, klik ikon roda gigi >
   **Web app**, lalu isi:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Klik **Deploy** dan salin **Web app URL** (diawali `https://script.google.com/macros/s/...`).
5. **Sambungkan Saku.** Di Saku buka **Settings > Google Sheet**, tempel URL dan key, lalu ketuk
   **Connect**. Lakukan hal yang sama di setiap perangkat yang kamu pakai.

Saku menyinkronkan data setiap kali dibuka, saat kembali ke layar, dan sebentar setelah setiap
perubahan.

> **Aman?** "Anyone" artinya web app bisa dihubungi dari internet, tapi tanpa **key** kamu,
> script menolak semua permintaan. Jangan bagikan URL dan key ke orang lain. Kalau bocor,
> hapus properti `SAKU_KEY` (Apps Script > Project Settings > Script properties), jalankan
> `setup` lagi untuk key baru, lalu sambungkan ulang Saku.

## 3. Transaksi otomatis dari email (opsional)

Saku bisa membaca email bukti pembayaran (QRIS, transfer, belanja online) dan memasukkannya
sebagai transaksi. Transaksi ini muncul dengan tanda **To review**, dan email dari bank yang namanya
sama dengan nama akun kamu (misalnya email Mandiri ke akun "Mandiri") otomatis langsung masuk ke
akun itu. Pilih salah satu cara:

### Opsi A: Apps Script (gratis, tanpa akun lain)

Di Apps Script yang sama, pilih fungsi `turnOnEmailImport` lalu klik **Run** dan beri izin Gmail.
Selesai: Sheet kamu memeriksa Gmail setiap 6 jam.

- Yang dibaca: email di kategori **Purchases** Gmail dari 7 hari terakhir. Bisa diubah di
  `EMAIL_QUERY` di bagian atas `Code.gs`, misalnya
  `from:(bankmandiri.co.id OR bca.co.id) newer_than:7d`.
- Cara bacanya memakai aturan sederhana (mencari "Rp 25.000", "Merchant: ...", dan sebagainya),
  jadi kategori belum terisi dan nama toko kadang kurang tepat. Kamu bisa merapikannya di Saku.
- Untuk berhenti: jalankan `turnOffEmailImport`.

### Opsi B: Claude (lebih pintar membaca email)

Kalau kamu punya akun Claude dengan konektor Gmail dan Google Sheets, Claude bisa membaca emailmu
sesuai jadwal, memilih kategori, dan melewati promo atau OTP. Panduan dan prompt siap pakai ada di
[`docs/claude-email-check.md`](docs/claude-email-check.md).

---

## Untuk developer

Dibuat dengan React, TypeScript dan Vite, plus `vite-plugin-pwa` untuk mode offline dan instalasi.

```bash
npm ci
npm run dev      # jalankan lokal
npm run build    # hasil build di dist/
```

Setiap push ke `main` otomatis di-build dan dipublikasikan ke GitHub Pages lewat
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

Mau pakai versi Saku kamu sendiri? Fork repo ini, buka **Settings > Pages** di fork kamu,
pilih Source: **GitHub Actions**, lalu push. Aplikasimu ada di
`https://<username>.github.io/<nama-repo>/`.

Struktur singkat:

| Path | Isi |
| --- | --- |
| `src/` | Aplikasi (halaman, komponen, penyimpanan, sinkronisasi) |
| `src/sync.ts` | Sinkronisasi dengan Google Sheet |
| `src/rates.ts` | Kurs mata uang (open.er-api.com, cadangan Frankfurter) |
| `apps-script/Code.gs` | Script untuk Google Sheet: sinkronisasi dan cek email |
| `docs/` | Panduan tambahan |
