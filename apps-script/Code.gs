/**
 * Saku sync script. Lives inside your own "Saku" Google Sheet (Extensions > Apps Script).
 * The Saku app sends its changes here and gets the whole Sheet back. No API keys:
 * it runs as you, and only someone with both the web app link and your Saku key can use it.
 *
 * Setup (full steps in the README):
 * 1. Run setup() once. It makes the tabs Saku needs and writes your key in the log.
 * 2. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 * 3. Reload the Sheet and use the new Saku menu > Get connect link. Paste your web app URL
 *    (Deploy > Manage deployments > Web app > URL) and copy the link it shows into
 *    Saku > Settings > Google Sheet.
 * 4. Optional: run turnOnEmailImport() to add purchase emails from your Gmail automatically.
 */

/** Where Saku lives. Change this if you host your own copy. */
var APP_URL = 'https://alghifary05.github.io/saku./';

var TABLES = {
  accounts: 'Accounts',
  transactions: 'Transactions',
  categories: 'Categories',
  goals: 'Goals',
  budgets: 'Budgets',
  rules: 'Rules',
};

/** The columns of every tab. setup() creates any tab that is missing with these headers. */
var HEADERS = {
  Transactions: ['ID', 'Date', 'Title', 'Amount', 'Currency', 'Account', 'Category', 'Type', 'To account', 'Note', 'Source', 'Reviewed', 'Gmail ID', 'Updated', 'Deleted', 'Data'],
  Accounts: ['ID', 'Name', 'Type', 'Currency', 'Balance', 'In total', 'Updated', 'Deleted', 'Data'],
  Inbox: ['Gmail ID', 'Date', 'Merchant', 'Amount', 'Currency', 'Type', 'Category', 'Account', 'Sender', 'Note', 'Status', 'Added'],
  Categories: ['ID', 'Name', 'Updated', 'Deleted', 'Data'],
  Budgets: ['ID', 'Name', 'Updated', 'Deleted', 'Data'],
  Goals: ['ID', 'Name', 'Updated', 'Deleted', 'Data'],
  /** What Saku learned from your edits: after 3 times the same category or new title (6 for a note), it fills it in. */
  Rules: ['ID', 'Title', 'Category', 'Note', 'Learning', 'Updated', 'Deleted', 'Data', 'Rename to'],
  Settings: ['Key', 'Value', 'Updated'],
};

/** The account a new Sheet starts with. */
var DEFAULT_ACCOUNTS = [
  {"id": "cash", "name": "Cash", "type": "cash", "currency": "IDR", "balance": 0, "color": "#2E9E4F", "icon": "cash", "includeInTotal": true},
];

/** Categories a new Sheet starts with. Edit them in Saku afterwards (Settings > Categories). */
var DEFAULT_CATEGORIES = [
  {"id": "food", "name": "Food & Drinks", "kind": "expense", "icon": "utensils", "color": "#D2572B"},
  {"id": "coffee", "name": "Coffee & Snacks", "kind": "expense", "icon": "coffee", "color": "#D2572B", "parent": "food"},
  {"id": "transport", "name": "Transport", "kind": "expense", "icon": "bus", "color": "#2479B5"},
  {"id": "fuel", "name": "Fuel", "kind": "expense", "icon": "fuel", "color": "#2479B5", "parent": "transport"},
  {"id": "ride-hailing", "name": "Ride-hailing", "kind": "expense", "icon": "bike", "color": "#2479B5", "parent": "transport"},
  {"id": "shopping", "name": "Shopping", "kind": "expense", "icon": "bag", "color": "#7A4BC4"},
  {"id": "bills", "name": "Bills & Utilities", "kind": "expense", "icon": "receipt", "color": "#0E8F7E"},
  {"id": "electricity", "name": "Electricity", "kind": "expense", "icon": "zap", "color": "#0E8F7E", "parent": "bills"},
  {"id": "internet", "name": "Internet & Phone", "kind": "expense", "icon": "wifi", "color": "#0E8F7E", "parent": "bills"},
  {"id": "entertainment", "name": "Entertainment", "kind": "expense", "icon": "movie", "color": "#7A4BC4"},
  {"id": "subscriptions", "name": "Subscriptions", "kind": "expense", "icon": "tv", "color": "#7A4BC4", "parent": "entertainment"},
  {"id": "health", "name": "Health", "kind": "expense", "icon": "health", "color": "#C23B5A"},
  {"id": "education", "name": "Education", "kind": "expense", "icon": "school", "color": "#2E9E4F"},
  {"id": "family", "name": "Family", "kind": "expense", "icon": "family", "color": "#1F5FBF"},
  {"id": "charity", "name": "Charity & Donations", "kind": "expense", "icon": "hand-heart", "color": "#2E9E4F"},
  {"id": "admin", "name": "Admin Fees", "kind": "expense", "icon": "percent", "color": "#4A5268"},
  {"id": "other-expense", "name": "Other", "kind": "expense", "icon": "other", "color": "#4A5268"},
  {"id": "salary", "name": "Salary", "kind": "income", "icon": "briefcase", "color": "#2E9E4F", "payday": true},
  {"id": "bonus", "name": "Bonus", "kind": "income", "icon": "growth", "color": "#0E8F7E"},
  {"id": "business", "name": "Business", "kind": "income", "icon": "store", "color": "#1F5FBF"},
  {"id": "gifts", "name": "Gifts", "kind": "income", "icon": "gift", "color": "#7A4BC4"},
  {"id": "other-income", "name": "Other", "kind": "income", "icon": "other", "color": "#4A5268"},
];

/* ---------- Email import settings (change these if you like) ---------- */

/** Which emails count as purchases. Uses Gmail search words. */
var EMAIL_QUERY = 'category:purchases newer_than:7d';
/** Gmail label that marks an email as already added, so it is never added twice. */
var EMAIL_LABEL = 'Saku/Imported';
/** Words that mean money came IN (refunds, transfers received). Everything else is spending. */
var INCOME_WORDS = /(refund|cashback|received|incoming|dana masuk|uang masuk|diterima|terima transfer|pengembalian)/i;

/* ---------- Setup ---------- */

/** Run once. Makes the tabs Saku needs and gives you your Saku key. Safe to run again. */
function setup() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(HEADERS).forEach(function (name) {
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  });
  // A new Sheet starts with the default categories.
  var cats = ss.getSheetByName('Categories');
  if (cats.getLastRow() <= 1) {
    var now = Date.now();
    var rows = DEFAULT_CATEGORIES.map(function (c) { return [c.id, c.name, now, '', JSON.stringify(c)]; });
    cats.getRange(2, 1, rows.length, 5).setValues(rows);
  }
  var accts = ss.getSheetByName('Accounts');
  if (accts.getLastRow() <= 1) {
    var t = Date.now();
    var arows = DEFAULT_ACCOUNTS.map(function (a) { return [a.id, a.name, a.type, a.currency, a.balance, a.includeInTotal, t, '', JSON.stringify(a)]; });
    accts.getRange(2, 1, arows.length, 9).setValues(arows);
  }
  // Remove the empty "Sheet1" a new spreadsheet starts with.
  var blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(blank);

  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('SAKU_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '');
    props.setProperty('SAKU_KEY', key);
  }
  Logger.log('Your Saku key: ' + key);
  Logger.log('Next: Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone). Then reload the Sheet and use Saku menu > Get connect link.');
}

/** Adds a "Saku" menu to the Sheet, so connecting needs no code editor. */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Saku')
    .addItem('Get connect link', 'showConnectLink')
    .addToUi();
}

/** Builds the connect link from the web app URL and this Sheet's key. */
function connectLinkFor(url) {
  var key = PropertiesService.getScriptProperties().getProperty('SAKU_KEY');
  if (!key) throw new Error('Run setup() first (Extensions > Apps Script > pick setup > Run).');
  url = String(url || '').trim();
  if (!/^https:\/\/script\.google\.com\/.*\/exec$/.test(url)) {
    throw new Error('That is not a web app URL. Copy it from Deploy > Manage deployments > Web app > URL. It ends in /exec.');
  }
  return APP_URL + '#connect=' + encodeURIComponent(url) + '&key=' + encodeURIComponent(key);
}

/**
 * Saku menu > Get connect link. Asks for the web app URL (Deploy > Manage deployments > Web app > URL)
 * and shows the connect link to paste into Saku > Settings > Google Sheet.
 * Keep the link private: anyone with it can read and change your Saku data.
 */
function showConnectLink() {
  var ui = SpreadsheetApp.getUi();
  var answer = ui.prompt(
    'Connect Saku',
    'Paste your Web app URL (Extensions > Apps Script > Deploy > Manage deployments > Web app > URL, ends in /exec):',
    ui.ButtonSet.OK_CANCEL
  );
  if (answer.getSelectedButton() !== ui.Button.OK) return;
  var link;
  try {
    link = connectLinkFor(answer.getResponseText());
  } catch (err) {
    ui.alert(err.message);
    return;
  }
  PropertiesService.getScriptProperties().setProperty('SAKU_URL', answer.getResponseText().trim());
  var html = HtmlService.createHtmlOutput(
    '<div style="font-family:Arial,sans-serif;font-size:14px">' +
      '<p>Copy this link and paste it in Saku: <b>Settings &gt; Google Sheet &gt; Link</b>, then tap <b>Connect</b>.</p>' +
      '<textarea id="l" readonly style="width:100%;height:110px;font-size:12px">' + link + '</textarea>' +
      '<p><button onclick="var t=document.getElementById(\'l\');t.select();document.execCommand(\'copy\');this.textContent=\'Copied\'">Copy link</button></p>' +
      '<p style="color:#a00">Keep it private: anyone with this link can read and change your Saku data.</p>' +
    '</div>'
  ).setWidth(460).setHeight(300);
  ui.showModalDialog(html, 'Your Saku connect link');
}

/**
 * Same as the Saku menu, from the code editor. Google gives the editor a test URL that asks
 * for sign-in, so this only works after the menu has saved your real web app URL once.
 */
function getConnectLink() {
  var url = PropertiesService.getScriptProperties().getProperty('SAKU_URL');
  if (!url) throw new Error('Open your Sheet and use the Saku menu > Get connect link instead.');
  var link = connectLinkFor(url);
  Logger.log('Connect link (paste it in Saku > Settings > Google Sheet):\n' + link);
  return link;
}

/** Optional. Checks Gmail for purchase emails every 6 hours and adds them to the Inbox tab. */
function turnOnEmailImport() {
  turnOffEmailImport();
  ScriptApp.newTrigger('checkEmail').timeBased().everyHours(6).create();
  checkEmail();
  Logger.log('Email import is on. Saku checks your Gmail every 6 hours.');
}

/** Stops the automatic email check. */
function turnOffEmailImport() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'checkEmail') ScriptApp.deleteTrigger(t);
  });
}

/* ---------- Web app (what Saku talks to) ---------- */

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function checkKey(key) {
  var real = PropertiesService.getScriptProperties().getProperty('SAKU_KEY');
  return real && key === real;
}

function doGet(e) {
  return json({ ok: checkKey(e.parameter.key) });
}

function doPost(e) {
  var body = JSON.parse(e.postData.contents);
  if (!checkKey(body.key)) return json({ ok: false, error: 'wrong-key' });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.getActive();
    var push = body.push || {};
    var out = { ok: true, tables: {}, settings: [], inbox: [] };
    Object.keys(TABLES).forEach(function (t) {
      var sheet = ensureSheet(ss, TABLES[t]);
      if (push[t] && push[t].length) upsert(sheet, push[t]);
      out.tables[t] = readTable(sheet);
    });
    var settings = ss.getSheetByName('Settings');
    if (push.settings && push.settings.length) upsertSettings(settings, push.settings);
    out.settings = readSettings(settings);
    var inbox = ss.getSheetByName('Inbox');
    if (body.inboxDone && body.inboxDone.length) markInbox(inbox, body.inboxDone);
    out.inbox = readInbox(inbox);
    return json(out);
  } finally {
    lock.releaseLock();
  }
}

/** A tab Saku needs, made with its headers if it's missing (e.g. Rules, added after your Sheet was set up). */
function ensureSheet(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (sheet) {
    // Columns added in a later version go on the end, so older Sheets keep working.
    var have = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0].map(String);
    var missing = HEADERS[name].filter(function (h) { return have.indexOf(h) < 0; });
    if (missing.length && sheet.getLastColumn() > 0) {
      sheet.getRange(1, sheet.getLastColumn() + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
    }
    return sheet;
  }
  sheet = ss.insertSheet(name);
  sheet.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  return sheet;
}

/** Every row as an object keyed by its header. */
function rows(sheet) {
  var values = sheet.getDataRange().getValues();
  var head = values[0].map(String);
  return { head: head, values: values };
}

function upsert(sheet, items) {
  var r = rows(sheet);
  var head = r.head;
  var values = r.values;
  var col = {};
  head.forEach(function (h, i) { col[h] = i; });
  var at = {};
  for (var i = 1; i < values.length; i++) at[String(values[i][col.ID])] = i;
  items.forEach(function (item) {
    var idx = at[item.id];
    if (idx !== undefined && Number(values[idx][col.Updated]) >= item.updated) return;
    var row = idx !== undefined ? values[idx] : head.map(function () { return ''; });
    row[col.ID] = item.id;
    row[col.Updated] = item.updated;
    row[col.Deleted] = item.deleted ? true : '';
    row[col.Data] = item.deleted ? '' : JSON.stringify(item.data);
    var view = item.view || {};
    Object.keys(view).forEach(function (h) {
      if (col[h] !== undefined) row[col[h]] = view[h];
    });
    if (idx === undefined) {
      at[item.id] = values.length;
      values.push(row);
    }
  });
  if (values.length > 1) sheet.getRange(1, 1, values.length, head.length).setValues(values);
}

function readTable(sheet) {
  var r = rows(sheet);
  var col = {};
  r.head.forEach(function (h, i) { col[h] = i; });
  var out = [];
  for (var i = 1; i < r.values.length; i++) {
    var v = r.values[i];
    if (!v[col.ID]) continue;
    var deleted = v[col.Deleted] === true || String(v[col.Deleted]).toUpperCase() === 'TRUE';
    var data = null;
    if (!deleted) {
      try { data = JSON.parse(v[col.Data]); } catch (err) { continue; }
    }
    out.push({ id: String(v[col.ID]), updated: Number(v[col.Updated]) || 0, deleted: deleted, data: data });
  }
  return out;
}

function upsertSettings(sheet, items) {
  var r = rows(sheet);
  var values = r.values;
  items.forEach(function (item) {
    for (var i = 1; i < values.length; i++) {
      if (values[i][0] === item.key) {
        if (Number(values[i][2]) < item.updated) values[i] = [item.key, item.value, item.updated];
        return;
      }
    }
    values.push([item.key, item.value, item.updated]);
  });
  sheet.getRange(1, 1, values.length, 3).setValues(values);
}

function readSettings(sheet) {
  var values = sheet.getDataRange().getValues();
  var out = [];
  for (var i = 1; i < values.length; i++) if (values[i][0]) out.push({ key: String(values[i][0]), value: values[i][1], updated: Number(values[i][2]) || 0 });
  return out;
}

/** Purchases the email check added that Saku hasn't taken in yet. */
function readInbox(sheet) {
  var r = rows(sheet);
  var out = [];
  for (var i = 1; i < r.values.length; i++) {
    var o = {};
    r.head.forEach(function (h, j) {
      var v = r.values[i][j];
      o[h] = v instanceof Date ? v.getTime() : v;
    });
    var status = String(o.Status || '').toLowerCase();
    if (o['Gmail ID'] && (status === '' || status === 'new')) out.push(o);
  }
  return out;
}

function markInbox(sheet, ids) {
  var r = rows(sheet);
  var idCol = r.head.indexOf('Gmail ID');
  var stCol = r.head.indexOf('Status');
  var want = {};
  ids.forEach(function (id) { want[id] = true; });
  for (var i = 1; i < r.values.length; i++) {
    if (want[String(r.values[i][idCol])]) sheet.getRange(i + 1, stCol + 1).setValue('Imported');
  }
}

/* ---------- Email import ---------- */

/**
 * Looks for purchase emails and adds each one to the Inbox tab once.
 * Saku picks them up on its next sync, matches the bank to an account by name
 * (a Mandiri email goes to the "Mandiri" account) and shows them as "To review".
 */
function checkEmail() {
  var ss = SpreadsheetApp.getActive();
  var inbox = ss.getSheetByName('Inbox');
  if (!inbox) throw new Error('Run setup() first.');
  var label = GmailApp.getUserLabelByName(EMAIL_LABEL) || GmailApp.createLabel(EMAIL_LABEL);
  var known = {};
  var idCol = HEADERS.Inbox.indexOf('Gmail ID');
  inbox.getDataRange().getValues().forEach(function (row) { known[String(row[idCol])] = true; });
  var tz = Session.getScriptTimeZone();
  var now = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm');

  var threads = GmailApp.search(EMAIL_QUERY + ' -label:' + EMAIL_LABEL.replace(/\//g, '-'), 0, 50);
  var added = 0;
  threads.forEach(function (thread) {
    thread.getMessages().forEach(function (msg) {
      var id = msg.getId();
      if (known[id]) return;
      var found = readPurchase(msg);
      if (!found) return;
      inbox.appendRow([
        id,
        Utilities.formatDate(msg.getDate(), tz, 'yyyy-MM-dd HH:mm'),
        found.merchant,
        found.amount,
        found.currency,
        found.income ? 'Income' : 'Expense',
        '',
        '',
        senderAddress(msg.getFrom()),
        msg.getSubject().slice(0, 120),
        'New',
        now,
      ]);
      known[id] = true;
      added++;
    });
    thread.addLabel(label);
  });
  Logger.log('Added ' + added + ' purchase email(s) to the Inbox tab.');
}

/** Finds the amount, currency and shop in one email. Returns null when it has no amount. */
function readPurchase(msg) {
  var text = (msg.getSubject() + '\n' + msg.getPlainBody()).replace(/\s+/g, ' ');
  var m = /(Rp\.?|IDR|USD|US\$|\$|EUR|€)\s?([0-9][0-9.,]*)/i.exec(text);
  if (!m) return null;
  var sym = m[1].toUpperCase();
  var currency = sym.indexOf('RP') === 0 || sym === 'IDR' ? 'IDR' : sym === 'EUR' || sym === '€' ? 'EUR' : 'USD';
  var amount = parseAmount(m[2], currency);
  if (!amount) return null;
  return { amount: amount, currency: currency, merchant: merchantOf(msg, text), income: INCOME_WORDS.test(text) };
}

/** "400.000", "400,000.00", "12.50" and "1.234,56" all become plain numbers. */
function parseAmount(raw, currency) {
  var s = raw.replace(/[.,]+$/, '');
  var lastDot = s.lastIndexOf('.');
  var lastComma = s.lastIndexOf(',');
  var dec = Math.max(lastDot, lastComma);
  var decimals = dec >= 0 ? s.length - dec - 1 : 0;
  // A separator followed by 1 or 2 digits is a decimal point; followed by 3 it groups thousands.
  var hasDecimal = dec >= 0 && decimals > 0 && decimals <= 2;
  var whole = hasDecimal ? s.slice(0, dec) : s;
  var frac = hasDecimal ? s.slice(dec + 1) : '';
  var n = Number(whole.replace(/[.,]/g, '') + (frac ? '.' + frac : ''));
  if (currency === 'IDR') n = Math.round(n);
  return isFinite(n) && n > 0 ? n : 0;
}

/** Best guess at the shop name: "Merchant: X", "at X", "to X", otherwise the sender's name. */
function merchantOf(msg, text) {
  var m = /(?:nama merchant|merchant|penerima|recipient|toko)\s*[:\-]\s*([^:|]{2,40})/i.exec(text) ||
    /\b(?:at|to|di|ke)\s+([A-Z][A-Za-z0-9&'.\- ]{2,40})/.exec(text);
  if (m) return m[1].trim().replace(/\s+(on|pada|for|sebesar|amount|tanggal|nominal|jumlah)\b.*$/i, '').trim();
  var from = msg.getFrom().replace(/<.*>/, '').replace(/"/g, '').trim();
  return from || 'Purchase';
}

function senderAddress(from) {
  var m = /<([^>]+)>/.exec(from);
  return m ? m[1] : from;
}
