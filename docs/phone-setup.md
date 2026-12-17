# Set up Saku on your phone

This guide is for iPhone and Android, no computer needed. Part 1 takes 1 minute. Part 2 is
optional and takes about 10 minutes the first time.

---

## Part 1: Install Saku (1 minute)

### iPhone or iPad

1. Open **Safari** (it must be Safari, not Chrome) and go to **https://alghifary05.github.io/saku./**
2. Tap the **Share** button (the square with an arrow pointing up).
3. Scroll down and tap **Add to Home Screen**, then **Add**.
4. Open Saku from your home screen from now on.

### Android

1. Open **Chrome** and go to **https://alghifary05.github.io/saku./**
2. Tap **⋮** (top right) > **Add to Home screen** > **Install**.
3. Open Saku from your home screen from now on.

**That's it.** Saku works right away and saves everything on your phone. If you only use one
phone and don't need a backup, you can stop here.

> **Without a Sheet, your data lives only on this phone.** Deleting the Saku icon, clearing
> website data or losing your phone erases it, and there is no backup. Always open Saku from the
> home screen: on iPhone, a Safari tab keeps separate data that iOS may erase after 7 days unused.
> [More about this](../README.md#if-you-dont-connect-a-google-sheet)

---

## Part 2: Back up to your own Google Sheet (optional)

Do this if you want a backup, or want the same data on several devices. Your data goes into a
Google Sheet that only you can see.

> **Before you start:** Google's script editor only works in a browser in **desktop mode**,
> not in the Google Sheets app. The steps below show you how to switch.

### Step 1: Get your own copy of the Saku Sheet

1. Open this link in your **browser** (Safari or Chrome):
   **https://docs.google.com/spreadsheets/d/1Ydj3MfNjMAoxz9ngdfgv7IYG4WQ4SOwpnUQT5D_E5b8/copy**
   - If your phone opens the Google Sheets app instead, press and hold the link and choose
     **Open in Safari** / **Open in Chrome**.
2. Sign in to Google if asked, then tap **Make a copy**.
3. You now have a Sheet called **Copy of Saku template**. It's private to you. Leave this tab open.

### Step 2: Switch the browser to desktop mode

- **iPhone (Safari):** tap **aA** in the address bar > **Request Desktop Website**.
- **Android (Chrome):** tap **⋮** > tick **Desktop site**.

The page reloads and looks like a computer screen. Pinch to zoom when things are small.

### Step 3: Turn on the Saku script

1. In your copy, tap **Extensions** (top menu) > **Apps Script**. A new tab opens with the Saku
   code already in it. If it asks, switch this tab to desktop mode too (Step 2).
2. At the top, find the box that shows a function name. Choose **setup**, then tap **Run**.
3. Google asks for permission:
   - Tap **Review permissions** and pick your Google account.
   - If you see **"Google hasn't verified this app"**, tap **Advanced** >
     **Go to Saku (unsafe)**. This is normal: the "app" is the script in your own copy.
   - Tap **Allow**.
4. Tap **Deploy** (top right) > **New deployment**.
5. Tap the **gear icon** next to "Select type" > **Web app**, and set:
   - **Execute as:** Me
   - **Who has access:** Anyone
6. Tap **Deploy**. Tap **Done** when it's finished.

### Step 4: Get your connect link

1. Still in Apps Script, tap **Deploy > Manage deployments**. Under **Web app**, tap **Copy** next
   to the **URL** (it ends in `/exec`; not the Library URL).
2. Go back to your **Sheet** tab and reload it. A **Saku** menu appears at the top.
3. Tap **Saku > Get connect link**, paste the URL, and tap **OK**.
4. Tap **Copy link** in the box that opens.

> Keep this link private. Anyone who has it can read and change your Saku data.

### Step 5: Connect Saku

1. Open **Saku from your home screen** (not from the browser).
2. Tap the **gear** (top right) > **Google Sheet**.
3. Paste the link into **Link** and tap **Connect**.

Saku says **Synced just now**. Done! Saku now saves to your Sheet every time you make a change,
and loads from it every time you open the app.

**On another phone or tablet:** do Part 1, then only Step 5 with the same link.

---

## Problems?

| What you see | What to do |
| --- | --- |
| The link opens the Google Sheets app | Press and hold the link > Open in Safari / Chrome. |
| There's no **Extensions** menu | Desktop mode is off. Do Step 2 again. |
| The Apps Script page is empty | You copied the Sheet before the code was added. Delete your copy and do Step 1 again. |
| "The key doesn't match" | Use **Saku > Get connect link** again in your own copy and copy the new link. |
| A sign-in page instead of `{"ok":false}` when you open the web app URL in Incognito | You copied a test link. Use the URL from **Deploy > Manage deployments > Web app**, or make a **New deployment** with access **Anyone**. |
| No **Saku** menu | Reload the Sheet. Run **setup** first if you haven't. |
| "Couldn't reach the script" | In Step 3.5, **Who has access** must be **Anyone**. Deploy again. |
| It's too fiddly on a phone | Do Steps 1 to 4 on any computer, send the link to yourself, then do Step 5 on your phone. |
