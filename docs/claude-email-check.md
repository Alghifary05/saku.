# Opsi B: Cek email pakai Claude

Pakai cara ini kalau kamu punya akun Claude dan mau Claude yang membaca email pembelian kamu,
bukan aturan sederhana di Apps Script. Claude lebih pintar membaca email yang formatnya aneh,
bisa langsung memilih kategori, dan melewati email promo atau OTP.

Yang kamu butuhkan:
- Akun Claude yang bisa membuat scheduled task (tugas terjadwal).
- Konektor **Gmail** dan **Google Sheets** tersambung ke akun Claude kamu
  (Claude > Settings > Connectors).
- Sheet Saku kamu sudah jadi (langkah 1–4 di README).

> Pakai salah satu saja: Opsi A (`turnOnEmailImport()` di Apps Script) **atau** Opsi B ini.
> Kalau dua-duanya jalan, tidak akan ada transaksi dobel (keduanya cek Gmail ID dan label
> `Saku/Imported`), tapi tidak ada gunanya juga.

## Langkah

1. Buka Sheet Saku kamu dan salin ID-nya dari alamat browser. ID adalah bagian di antara
   `/d/` dan `/edit`, contoh: `https://docs.google.com/spreadsheets/d/`**`1AbC...xyz`**`/edit`.
2. Di Claude, buat scheduled task baru, misalnya dengan menulis:
   *"Buat scheduled task bernama Saku email check, jalan setiap hari jam 06:00, pakai konektor
   Gmail dan Google Sheets, dengan prompt berikut:"* lalu tempel prompt di bawah.
3. Ganti `PASTE_SHEET_ID_HERE` dengan ID Sheet kamu, dan `Asia/Jakarta` dengan zona waktu kamu
   kalau berbeda.
4. Jalankan sekali untuk mencoba. Baris baru akan muncul di tab **Inbox**, lalu masuk ke Saku
   sebagai transaksi "To review" waktu aplikasi dibuka.

## Prompt

```text
You are the Saku email check. Saku is my personal money tracker. Its data lives in the Google Sheet
with spreadsheet ID PASTE_SHEET_ID_HERE (time zone Asia/Jakarta). Your job: copy new purchase emails
into the Sheet's "Inbox" tab, using the Gmail and Google Sheets connectors. Work quickly and cheaply;
this is simple extraction. Do NOT send, reply to, delete or archive any email, and never change any
tab other than Inbox.

1. Read context from the Sheet:
   - Accounts tab, column B "Name" (skip rows where column H "Deleted" is TRUE). These are my account names.
   - Categories tab, column B "Name" (skip deleted rows). These are my categories.
   - Inbox tab, column A "Gmail ID": every message ID already added. Never add one of these again.

2. Search Gmail with: category:purchases -label:Saku/Imported newer_than:10d
   Read each matching message (all pages of results).

3. For each message that is a real completed payment, purchase, top-up or incoming transfer receipt
   (skip promotions, newsletters, OTPs, shipping notices without a new charge, and failed or
   cancelled payments), extract:
   - Date: when the payment happened, local time, as text "YYYY-MM-DD HH:mm" (use the email's date if the body has none).
   - Merchant: short shop or payee name.
   - Amount: the total actually paid, as a plain positive number with no symbols or thousands
     separators (Rp158.500 becomes 158500; $11.99 becomes 11.99).
   - Currency: IDR, USD or EUR (ISO code).
   - Type: "Expense" for money out, "Income" for money received.
   - Category: the best match from the Categories list, written exactly as it appears there. Empty if nothing fits.
   - Account: if the email comes from a bank or e-wallet whose name matches one of my account names
     (e.g. an email from Bank Mandiri matches "Mandiri"), write that account name exactly as listed.
     Otherwise leave it empty. Never invent an account name.
   - Sender: the From header.
   - Note: anything short and useful (e.g. "QRIS", "3 items"), or empty.
   If one email holds several separate payments, add one row per payment and give extra rows the ID
   "<message id>-2", "-3", and so on.

4. Append one row per payment to Inbox, columns A to L in this order: Gmail ID, Date, Merchant, Amount,
   Currency, Type, Category, Account, Sender, Note, Status = "New", Added = current local time
   "YYYY-MM-DD HH:mm". Append; never overwrite existing rows.

5. Apply the Gmail label "Saku/Imported" (create it if it doesn't exist) to every message you
   processed, including ones you skipped, so they are not read again.

6. Finish with a one-line summary: how many purchases were added, how many were matched to an
   account, and anything you couldn't read.
```
