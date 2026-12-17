# Option B: Email check with Claude

Use this if you have a Claude account and want Claude to read your purchase emails instead of the
simple rules in the Apps Script. Claude is better at reading emails with unusual layouts, can pick
a category right away, and skips promotions and OTPs.

What you need:
- A Claude account that can create scheduled tasks.
- The **Gmail** and **Google Sheets** connectors connected to your Claude account
  (Claude > Settings > Connectors).
- Your Saku Sheet already set up (section 2 of the README).

> Use only one: Option A (`turnOnEmailImport()` in Apps Script) **or** this Option B.
> If both run, you won't get duplicate transactions (both check the Gmail ID and the
> `Saku/Imported` label), but there's no point running both.

## Steps

1. Open your Saku Sheet and copy its ID from the browser's address bar. The ID is the part between
   `/d/` and `/edit`, for example: `https://docs.google.com/spreadsheets/d/`**`1AbC...xyz`**`/edit`.
2. In Claude, create a new scheduled task, for example by writing:
   *"Create a scheduled task called Saku email check that runs every day at 6:00 AM, using the
   Gmail and Google Sheets connectors, with this prompt:"* and paste the prompt below.
3. Replace `PASTE_SHEET_ID_HERE` with your Sheet ID, and `Asia/Jakarta` with your time zone if it's
   different.
4. Run it once to try it. New rows appear in the **Inbox** tab, then show up in Saku as
   "To review" transactions the next time you open the app.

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
   - Rules tab, column B "Title" (skip deleted rows, and skip it if the tab doesn't exist). These are
     shop names Saku has learned a category or note for.

2. Search Gmail with: category:purchases -label:Saku/Imported newer_than:10d
   Read each matching message (all pages of results).

3. For each message that is a real completed payment, purchase, top-up or incoming transfer receipt
   (skip promotions, newsletters, OTPs, shipping notices without a new charge, and failed or
   cancelled payments), extract:
   - Date: when the payment happened, local time, as text "YYYY-MM-DD HH:mm" (use the email's date if the body has none).
   - Merchant: short shop or payee name. If it is the same shop as a Title in the Rules tab, write
     that Title exactly, letter for letter, so Saku recognises it. Otherwise write the name the
     same way every time (e.g. always "Captain Barbershop", never "CAPTAIN BARBERSHOP JKT").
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
