# saku.

Saku is a personal money tracker. All your bank accounts, e-wallets, cash and cards in one place,
with your total balance, transactions, reports, budgets and savings goals.

**Open the app:** https://alghifary05.github.io/saku./

Saku is a web app (PWA). No App Store or Play Store needed: open the link above, add it to your
home screen, and Saku opens full screen like a regular app.

- [Install on your phone or computer](#1-install-saku)
- [Save your data to your own Google Sheet](#2-connect-your-google-sheet-optional)
- [Add transactions from your email automatically](#3-automatic-transactions-from-email-optional)
- [For developers](#for-developers)

---

## 1. Install Saku

| Device | How |
| --- | --- |
| **iPhone / iPad** | Open the link in **Safari** > tap **Share** (square with an up arrow) > **Add to Home Screen** > **Add**. |
| **Android** | Open it in **Chrome** > **⋮** menu > **Install app** (or **Add to Home screen**). |
| **Windows** | Open it in **Chrome** or **Edge** > click the install icon in the address bar (or menu > **Install Saku**). |
| **Mac** | In **Safari**: **File** > **Add to Dock**. In **Chrome**: click the install icon in the address bar. |

Without anything else, your data is saved **only on that device** (in the browser). If you want it
backed up and the same on all your devices, continue with step 2.

## 2. Connect your Google Sheet (optional)

Saku can keep all your data in a Google Sheet **that you own**. There is no Saku server, and nobody
else can see your data. You only do this once. It takes about 5 minutes on a computer.

1. **Make a new Sheet.** Go to [sheets.new](https://sheets.new) and name it, for example `Saku`.
2. **Paste the code.** In that Sheet open **Extensions > Apps Script**. Delete any code that's
   there, then copy everything in [`apps-script/Code.gs`](apps-script/Code.gs) and paste it in.
   Click **Save** (the disk icon).
3. **Run `setup`.** At the top, pick the `setup` function and click **Run**.
   - Google asks for permission. Click **Review permissions** and pick your account.
   - If you see "Google hasn't verified this app", click **Advanced** > **Go to Saku (unsafe)**.
     This is normal: the "app" is the code you just pasted, running in your own account.
   - `setup` creates every tab Saku needs (Transactions, Accounts, Inbox, Categories, Budgets,
     Goals, Settings). Open the **Execution log** at the bottom and copy your **Saku key**.
4. **Publish it as a web app.** Click **Deploy > New deployment**, click the gear icon >
   **Web app**, and set:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Click **Deploy** and copy the **Web app URL** (it starts with `https://script.google.com/macros/s/...`).
5. **Connect Saku.** In Saku open **Settings > Google Sheet**, paste the URL and key, and tap
   **Connect**. Do the same on every device you use.

Saku syncs when it opens, when you come back to it, and shortly after every change.

> **Is it safe?** "Anyone" means the web app can be reached from the internet, but without your
> **key** the script refuses every request. Don't share the URL and key. If they leak, delete the
> `SAKU_KEY` property (Apps Script > Project Settings > Script properties), run `setup` again for
> a new key, and reconnect Saku.

## 3. Automatic transactions from email (optional)

Saku can read payment receipt emails (QRIS, transfers, online shopping) and add them as
transactions. They show up marked **To review**, and emails from a bank with the same name as one
of your accounts (for example a Mandiri email and your "Mandiri" account) go straight into that
account. Pick one way:

### Option A: Apps Script (free, nothing else needed)

In the same Apps Script, pick the `turnOnEmailImport` function, click **Run**, and allow Gmail
access. Done: your Sheet checks Gmail every 6 hours.

- What it reads: emails in Gmail's **Purchases** category from the last 7 days. You can change
  this in `EMAIL_QUERY` at the top of `Code.gs`, for example
  `from:(bankmandiri.co.id OR bca.co.id) newer_than:7d`.
- It reads emails with simple rules (looking for "Rp 25.000", "Merchant: ..." and so on), so it
  doesn't fill in categories and shop names are sometimes off. You can tidy them up in Saku.
- To stop it: run `turnOffEmailImport`.

### Option B: Claude (smarter at reading emails)

If you have a Claude account with the Gmail and Google Sheets connectors, Claude can read your
emails on a schedule, pick categories, and skip promotions and OTPs. The guide and a ready-to-use
prompt are in [`docs/claude-email-check.md`](docs/claude-email-check.md).

---

## For developers

Built with React, TypeScript and Vite, plus `vite-plugin-pwa` for offline use and installing.

```bash
npm ci
npm run dev      # run locally
npm run build    # build into dist/
```

Every push to `main` is built and published to GitHub Pages by
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

Want your own copy of Saku? Fork this repo, open **Settings > Pages** in your fork, set Source to
**GitHub Actions**, and push. Your app will be at `https://<username>.github.io/<repo-name>/`.

Layout:

| Path | What's in it |
| --- | --- |
| `src/` | The app (pages, components, storage, sync) |
| `src/sync.ts` | Sync with the Google Sheet |
| `src/rates.ts` | Exchange rates (open.er-api.com, Frankfurter as fallback) |
| `apps-script/Code.gs` | The Google Sheet script: sync and email check |
| `docs/` | Extra guides |
