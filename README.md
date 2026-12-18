# saku.

Saku is a personal money tracker. All your bank accounts, e-wallets, cash and cards in one place,
with your total balance, transactions, reports, budgets and savings goals.

**Open the app:** https://alghifary05.github.io/saku./

Saku is a web app (PWA). No App Store or Play Store needed: open the link above, add it to your
home screen, and Saku opens full screen like a regular app.

- **[📱 Easy step-by-step for iPhone and Android](docs/phone-setup.md)**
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

### If you don't connect a Google Sheet

Saku works fully without a Sheet. Just know how your data is kept:

- **It stays on that one device and browser.** Nothing is uploaded anywhere. Your phone and your
  laptop each have their own separate Saku. On iPhone, the home screen app and the Safari tab are
  also separate, so always open Saku from the home screen.
- **There is no backup.** If you delete the Saku app from your home screen, clear your browser's
  website data, reset or lose your phone, your Saku data is gone for good.
- **iPhone Safari can erase it.** If you use Saku in a Safari tab (not added to the home screen),
  iOS can delete its data after about 7 days of not opening it. The home screen app is not
  affected by this, so add Saku to your home screen.
- **There is a size limit, but it is far away.** The browser gives Saku about 5 MB, which fits
  roughly 12,000 transactions (years of normal use). Old data is never deleted to make room. If
  it ever gets full, new changes stop being saved, so connect a Sheet long before that.

If any of this worries you, connect a Sheet (step 2). It only takes a few minutes, and you can do
it any time: everything already in Saku is copied into the Sheet on the first sync.

## 2. Connect your Google Sheet (optional)

Saku starts empty. You can use it on its own, but your data then lives only in that browser.
Connect a Google Sheet **that you own** and your data is backed up and the same on every device.
There is no Saku server, and nobody else can see your data. You only do this once, and it takes
about 5 minutes on a computer.

### Step 1: Copy the Saku Sheet

**[➜ Make a copy of the Saku Sheet](https://docs.google.com/spreadsheets/d/1Ydj3MfNjMAoxz9ngdfgv7IYG4WQ4SOwpnUQT5D_E5b8/copy)**

Sign in to Google, then tap **Make a copy**. You get your own Sheet with every tab, the default
categories and the Saku script already inside. Name it something like `Saku`. Nobody else can see
your copy.

### Step 2: Turn on the script

> **The Google Sheets app on a phone has no Extensions menu**, so you can't reach the script there.
> Use a computer, or a phone browser in desktop mode (see the [phone guide](docs/phone-setup.md)).

Easiest on a computer. On a phone, follow the [phone guide](docs/phone-setup.md) (it uses the
browser's desktop mode).

1. In your copy open **Extensions > Apps Script**. The code is already there.
2. At the top, pick the `setup` function and click **Run**.
   - Google asks for permission. Click **Review permissions** and pick your account.
   - If you see "Google hasn't verified this app", click **Advanced** > **Go to Saku (unsafe)**.
     This is normal: the "app" is the Saku script in your own copy, running in your own account.
   - `setup` creates your private **Saku key**.
3. Click **Deploy > New deployment**, click the gear icon > **Web app**, and set:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Click **Deploy**.

### Step 3: Connect Saku

1. Still in Apps Script, go to **Deploy > Manage deployments**. Under **Web app**, click **Copy**
   next to the **URL** (it ends in `/exec`; not the Library URL).
2. Go back to your **Sheet** tab and reload it. A **Saku** menu appears next to Help. Click
   **Saku > Get connect link**, paste the URL, and click **OK**. Click **Copy link** in the box
   that opens. Keep this link private: it works like a password.
3. Get the link to your phone (for example, email it to yourself or use a notes app that syncs).
4. Open **Saku from your home screen**, tap the **gear** (top right) > **Google Sheet**.
5. Paste the link into **Link** and tap **Connect**. Saku shows **Synced just now**.

> On a computer or Android you can also just open the link: Saku opens and connects by itself.
> On iPhone, always paste it inside the home screen app, because the home screen app keeps its
> own data, separate from Safari.

Do this on every device you use. Saku syncs when it opens, when you come back to it, and shortly
after every change.

> **Is it safe?** "Anyone" means the web app can be reached from the internet, but without your
> **key** the script refuses every request. The connect link contains the key, so treat it like a
> password. If it leaks, delete the `SAKU_KEY` property (Apps Script > Project Settings > Script
> properties), run `setup` again for a new key, and reconnect Saku.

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

**Saku learns from your edits.** When you give the same title the same category 3 times in a row
(edit, ✓ or add it yourself), new entries with that title get that category by themselves,
imported purchases included. The same note 6 times in a row is filled in too, and renaming an
imported purchase the same way 3 times in a row (for example "XXI IM" to "XXI") renames later
ones from that shop. Choose something
else that many times and it switches. Only the exact same title counts (capital letters and
extra spaces don't matter). See and forget what it learned in **Settings > Learned**; it's kept
in the Sheet's **Rules** tab. Sheets set up before this need the new `Code.gs` pasted in (see
below) to keep the Rules tab; until then Saku keeps them on the device.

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

**Putting the script into the template (maintainer):** on a computer, open the template Sheet in
Chrome or Safari > **Extensions > Apps Script**. Delete what's in `Code.gs`, open
[`apps-script/Code.gs`](apps-script/Code.gs) on GitHub, click **Copy raw file** (the copy icon
above the code), paste, and press **Ctrl+S** / **Cmd+S**. Don't run anything there.

When `apps-script/Code.gs` changes, paste the new version into the
[template Sheet](https://docs.google.com/spreadsheets/d/1Ydj3MfNjMAoxz9ngdfgv7IYG4WQ4SOwpnUQT5D_E5b8/edit)
(Extensions > Apps Script) so new copies get it. Existing copies keep their old code until their
owner pastes the new one. Don't run `setup` in the template itself. After pasting into a connected Sheet, also open **Deploy > Manage deployments**, click the
pencil, set **Version** to **New version** and click **Deploy**, so the web app runs the new code
(the link stays the same).

Want your own copy of Saku? Fork this repo, open **Settings > Pages** in your fork, set Source to
**GitHub Actions**, and push. Your app will be at `https://<username>.github.io/<repo-name>/`.

Layout:

| Path | What's in it |
| --- | --- |
| `src/` | The app (pages, components, storage, sync) |
| `src/sync.ts` | Sync with the Google Sheet |
| `src/rates.ts` | Exchange rates (open.er-api.com, Frankfurter as fallback) |
| `apps-script/Code.gs` | The Google Sheet script: setup, sync, connect link and email check |
| `template/Saku-template.xlsx` | Same tabs as the copy-link Sheet, for importing by hand (it can't carry the script, so paste `Code.gs` yourself) |
| `docs/` | Extra guides |
