/* Per-item reminder popup for live Listify.
   Run: node my/ideas-native/reminder.browser.test.js
   Needs playwright-core (or playwright) and Chrome. */
"use strict";
var http = require("http");
var fs = require("fs");
var path = require("path");

var ROOT = path.join(__dirname, "../..");
var PORT = 9883;
var UID = "qa-user";
var NOTE = "התראות עם צליל ורטט כשהאפליקציה סגורה פועלות באפליקציית האנדרואיד (APK).";

function types(p) {
  if (p.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (p.endsWith(".html")) return "text/html; charset=utf-8";
  if (p.endsWith(".css")) return "text/css; charset=utf-8";
  if (p.endsWith(".svg")) return "image/svg+xml";
  if (p.endsWith(".json")) return "application/json";
  if (p.endsWith(".png")) return "image/png";
  if (p.endsWith(".woff2")) return "font/woff2";
  return "application/octet-stream";
}
function serve() {
  return http.createServer(function (req, res) {
    var u = decodeURIComponent((req.url || "/").split("?")[0]);
    var file = path.normalize(path.join(ROOT, u));
    if (file.indexOf(ROOT) !== 0) { res.writeHead(403); res.end(); return; }
    fs.stat(file, function (err, st) {
      if (!err && st.isDirectory()) file = path.join(file, "index.html");
      fs.readFile(file, function (e2, buf) {
        if (e2) { res.writeHead(404); res.end("missing"); return; }
        res.writeHead(200, { "content-type": types(file), "cache-control": "no-store" });
        res.end(buf);
      });
    });
  });
}
function userScript(extra) {
  return "try{" +
    "localStorage.setItem('rg-lang','he');" +
    "localStorage.setItem('rg-account-user'," + JSON.stringify(JSON.stringify({ id: UID, email: "qa@example.com", name: "QA" })) + ");" +
    extra +
    "}catch(e){}";
}
function docScript(items) {
  var key = "rg-myideas-v1:" + UID;
  return "if(!localStorage.getItem(" + JSON.stringify(key) + ")){" +
    "localStorage.setItem(" + JSON.stringify(key) + "," + JSON.stringify(JSON.stringify({ items: items, pending: false, seeded: true })) + ");" +
    "localStorage.setItem('rg-myideas-lastsync:" + UID + "','1');}";
}
function installCloud(page, store, keys) {
  return page.route("https://fra.cloud.appwrite.io/**", function (route) {
    var req = route.request();
    var url = new URL(req.url());
    var method = req.method();
    if (url.pathname.indexOf("/tablesdb/ron/tables/userdata/rows") === -1 && url.pathname !== "/v1/account" && url.pathname !== "/v1/account/") {
      if (url.pathname.indexOf("/tablesdb/") !== -1) keys.push("OTHER " + url.pathname);
    }
    if (url.pathname === "/v1/account" || url.pathname === "/v1/account/") {
      return route.fulfill({
        status: 200, contentType: "application/json",
        body: JSON.stringify({ $id: UID, email: "qa@example.com", name: "QA", passwordUpdate: "2020-01-01T00:00:00.000+00:00" })
      });
    }
    var row = url.pathname.match(/\/rows\/([^/]+)$/);
    var body = {};
    try { body = JSON.parse(req.postData() || "{}"); } catch (e) {}
    if (body.data && body.data.key) keys.push((body.data.app || "") + ":" + body.data.key + ":" + url.pathname);
    if (url.pathname.indexOf("/rows") !== -1 && method === "POST") {
      var id = body.rowId;
      store[id] = body.data && body.data.value;
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ $id: id, value: store[id] || "" }) });
    }
    if (row && method === "GET") {
      if (!Object.prototype.hasOwnProperty.call(store, row[1])) {
        return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ message: "missing", type: "document_not_found" }) });
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ $id: row[1], value: store[row[1]] }) });
    }
    if (row && (method === "PATCH" || method === "PUT")) {
      store[row[1]] = body.data && body.data.value;
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ $id: row[1], value: store[row[1]] || "" }) });
    }
    if (method === "DELETE") return route.fulfill({ status: 204, body: "" });
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
}
function nativeScript() {
  return "window.__reminderSync=[];window.ListifyNative={isNative:function(){return true;},getAppVersion:function(){return 'test';},syncReminders:function(json){window.__reminderSync.push(String(json));}};";
}
function items() {
  return {
    milk: { id: "milk", sec: "ideas", text: "לקנות חלב ולזכור את הבקבוקים", note: "מהמכולת השכונתית", done: false, order: 1, created: 1, at: 1 },
    plain: { id: "plain", sec: "ideas", text: "לחם", done: false, order: 2, created: 2, at: 2 }
  };
}

async function main() {
  var chromium;
  try { chromium = require("playwright").chromium; }
  catch (e) { chromium = require("playwright-core").chromium; }
  var server = serve();
  await new Promise(function (resolve) { server.listen(PORT, "127.0.0.1", resolve); });
  var chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
  var browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  var failed = 0;
  function check(cond, msg) {
    if (!cond) { console.error("FAIL " + msg); failed++; }
    else console.log("ok " + msg);
  }
  try {
    var web = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    var page = await web.newPage();
    var errs = [];
    page.on("pageerror", function (err) { errs.push(String(err)); });
    await page.route("https://fra.cloud.appwrite.io/**", function (route) { route.abort(); });
    await page.addInitScript(userScript(docScript(items())));
    await page.goto("http://127.0.0.1:" + PORT + "/my/ideas-native/", { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-id="milk"] .remind');
    await page.waitForSelector('[data-id="plain"] .txt');
    var before = await page.evaluate(function () {
      var milk = document.querySelector('[data-id="milk"]');
      var plain = document.querySelector('[data-id="plain"]');
      return {
        milkOn: milk.querySelector(".remind").classList.contains("on"),
        milkDue: !!milk.querySelector(".rdue"),
        plainOn: plain.querySelector(".remind").classList.contains("on"),
        plainText: plain.querySelector(".txt").textContent,
        label: milk.querySelector(".remind").getAttribute("aria-label")
      };
    });
    check(!before.milkOn && !before.milkDue && !before.plainOn && before.plainText === "לחם", "items without a reminder stay unmarked and keep their text");
    check(before.label.indexOf("תזכורת") === 0, "the clock button is labeled תזכורת");
    var keysBefore = await page.evaluate(function () { return Object.keys(localStorage).sort(); });
    await page.click('[data-id="milk"] .remind');
    await page.waitForSelector("#sheet .r-date");
    var sheet = await page.evaluate(function (note) {
      var root = document.getElementById("sheet");
      var text = root.innerText;
      function on(key, val) {
        var b = root.querySelector('[data-k="' + key + '"][data-v="' + val + '"]');
        return b ? b.getAttribute("aria-checked") : "";
      }
      var box = root.querySelector(".sheet").getBoundingClientRect();
      return {
        text: text,
        date: root.querySelector(".r-date").value,
        time: root.querySelector(".r-time").value,
        notify: on("notify", "1"),
        notifyNo: on("notify", "0"),
        sound: on("sound", "default"),
        vibrate: on("vibrate", "1"),
        early: on("early", "none"),
        clear: !!root.querySelector('[data-s="clear"]'),
        note: text.indexOf(note) !== -1,
        cut: text.indexOf("נחתך") === -1 && text.indexOf("לחתוך") === -1,
        sw: document.documentElement.scrollWidth,
        cw: document.documentElement.clientWidth,
        left: box.left,
        right: box.right,
        iw: window.innerWidth
      };
    }, NOTE);
    var tomorrow = await page.evaluate(function () {
      var d = new Date();
      d.setDate(d.getDate() + 1);
      var p = function (n) { return (n < 10 ? "0" : "") + n; };
      return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
    });
    ["תאריך ושעה", "אפשר התראה", "כן", "לא", "צליל התראה", "ברירת מחדל", "צלצול עדין", "פעמון", "צליל רך", "שקט", "רטט", "התראה מוקדמת בנוסף", "ללא", "15 דקות לפני", "שעה לפני", "יום לפני", "שמור", "סגור"].forEach(function (word) {
      check(sheet.text.indexOf(word) !== -1, "the popup shows " + word);
    });
    check(sheet.date === tomorrow && sheet.time === "09:00", "a new reminder defaults to tomorrow 09:00 (" + sheet.date + " " + sheet.time + ")");
    check(sheet.notify === "true" && sheet.notifyNo === "false" && sheet.sound === "true" && sheet.vibrate === "true" && sheet.early === "true", "notify and vibrate default to כן, sound to default, early to none");
    check(!sheet.clear, "בטל תזמון stays hidden until a reminder exists");
    check(sheet.note, "the web popup names the Android APK for sound and vibration");
    check(sheet.cut, "the popup avoids the forbidden wording");
    check(sheet.sw <= sheet.cw + 1 && sheet.left >= -1 && sheet.right <= sheet.iw + 1, "the open popup fits a 390px screen");
    await page.screenshot({ path: "/opt/cursor/artifacts/listify-reminder-popup.png" });
    await page.fill(".r-date", "2026-11-30");
    await page.fill(".r-time", "09:00");
    await page.click('[data-k="notify"][data-v="0"]');
    await page.click('[data-k="notify"][data-v="1"]');
    await page.click('[data-k="sound"][data-v="silent"]');
    await page.click('[data-k="sound"][data-v="chime"]');
    await page.click('[data-k="vibrate"][data-v="0"]');
    await page.click('[data-k="vibrate"][data-v="1"]');
    await page.click('[data-k="early"][data-v="1h"]');
    var picked = await page.evaluate(function () {
      function on(key) {
        var b = document.querySelector('#sheet [data-k="' + key + '"][aria-checked="true"]');
        return b ? b.getAttribute("data-v") : "";
      }
      return { notify: on("notify"), sound: on("sound"), vibrate: on("vibrate"), early: on("early") };
    });
    check(picked.notify === "1" && picked.sound === "chime" && picked.vibrate === "1" && picked.early === "1h", "the popup keeps the last notify, sound, vibrate, and early choice");
    await page.click('#sheet [data-s="save"]');
    await page.waitForSelector("#sheet", { state: "detached" });
    await page.waitForSelector('[data-id="milk"] .rdue');
    var saved = await page.evaluate(function (uid) {
      var doc = JSON.parse(localStorage.getItem("rg-myideas-v1:" + uid));
      var milk = doc.items.milk, plain = doc.items.plain;
      var row = document.querySelector('[data-id="milk"]');
      var due = row.querySelector(".rdue");
      var clock = row.querySelector(".remind");
      var box = row.getBoundingClientRect();
      var built = window.RGMyIdeasRestore.buildFile(doc.items, Date.now());
      return {
        reminder: milk.reminder,
        plain: plain && plain.reminder,
        plainText: plain && plain.text,
        due: due ? due.textContent : "",
        on: clock.classList.contains("on"),
        color: getComputedStyle(clock).color,
        sw: document.documentElement.scrollWidth,
        cw: document.documentElement.clientWidth,
        left: box.left,
        right: box.right,
        iw: window.innerWidth,
        backup: JSON.stringify(built).indexOf("2026-11-30T09:00") !== -1
      };
    }, UID);
    check(saved.reminder && saved.reminder.at === "2026-11-30T09:00" && saved.reminder.notify === true && saved.reminder.sound === "chime" && saved.reminder.vibrate === true && saved.reminder.early === "1h", "the reminder object is stored on the item");
    check(saved.plain == null && saved.plainText === "לחם", "the other item is unchanged and still has no reminder");
    check(saved.due === "30/11 09:00" && saved.on && saved.color === "rgb(245, 197, 66)", "an active reminder shows a gold clock and 30/11 09:00");
    check(saved.sw <= saved.cw + 1 && saved.left >= -1 && saved.right <= saved.iw + 1, "at 390px the reminded row does not overflow");
    check(saved.backup, "backup JSON includes the reminder");
    var keysAfter = await page.evaluate(function () { return Object.keys(localStorage).sort(); });
    var extra = keysAfter.filter(function (k) { return keysBefore.indexOf(k) < 0; });
    check(extra.every(function (k) { return k.indexOf("rg-myideas-") === 0; }) && extra.join(",").indexOf("reminder") === -1, "saving a reminder adds no new storage key (" + extra.join(",") + ")");
    await page.screenshot({ path: "/opt/cursor/artifacts/listify-reminder-badge-390.png" });
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-id="milk"] .rdue');
    var reloaded = await page.evaluate(function (uid) {
      var doc = JSON.parse(localStorage.getItem("rg-myideas-v1:" + uid));
      return { at: doc.items.milk.reminder && doc.items.milk.reminder.at, due: document.querySelector('[data-id="milk"] .rdue').textContent, plain: document.querySelector('[data-id="plain"] .txt').textContent };
    }, UID);
    check(reloaded.at === "2026-11-30T09:00" && reloaded.due === "30/11 09:00" && reloaded.plain === "לחם", "the reminder is still there after reload");
    await page.click('[data-id="plain"] .ckbox');
    await page.waitForFunction(function () { return document.querySelector('[data-id="plain"] .ckbox').textContent === "✓"; });
    check(true, "an item without a reminder still toggles");
    await page.click('[data-id="milk"] .remind');
    await page.waitForSelector('#sheet [data-s="clear"]');
    var again = await page.evaluate(function () {
      return {
        date: document.querySelector(".r-date").value,
        time: document.querySelector(".r-time").value,
        sound: document.querySelector('#sheet [data-k="sound"][aria-checked="true"]').getAttribute("data-v"),
        early: document.querySelector('#sheet [data-k="early"][aria-checked="true"]').getAttribute("data-v"),
        clear: document.querySelector('#sheet [data-s="clear"]').textContent
      };
    });
    check(again.date === "2026-11-30" && again.time === "09:00" && again.sound === "chime" && again.early === "1h" && again.clear.indexOf("בטל תזמון") !== -1, "reopening shows the saved reminder and בטל תזמון");
    await page.click('#sheet [data-s="clear"]');
    await page.waitForSelector("#sheet", { state: "detached" });
    await page.waitForFunction(function () { return !document.querySelector('[data-id="milk"] .rdue'); });
    var cleared = await page.evaluate(function (uid) {
      var doc = JSON.parse(localStorage.getItem("rg-myideas-v1:" + uid));
      return { reminder: doc.items.milk.reminder, on: document.querySelector('[data-id="milk"] .remind').classList.contains("on"), text: doc.items.milk.text };
    }, UID);
    check(cleared.reminder == null && !cleared.on && cleared.text === "לקנות חלב ולזכור את הבקבוקים", "בטל תזמון removes the reminder and leaves the item");
    check(errs.length === 0, "the reminder page runs without a script error");
    if (errs.length) console.error(errs.join(" | "));
    await web.close();

    var store = {}, keys = [];
    var nat = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    var native = await nat.newPage();
    var nerr = [];
    native.on("pageerror", function (err) { nerr.push(String(err)); });
    await installCloud(native, store, keys);
    await native.addInitScript(nativeScript() + userScript(docScript(items())));
    await native.goto("http://127.0.0.1:" + PORT + "/my/ideas-native/", { waitUntil: "domcontentloaded" });
    await native.waitForFunction(function () { return window.__reminderSync && window.__reminderSync.length > 0; });
    var first = await native.evaluate(function () { return window.__reminderSync[0]; });
    check(first === "[]", "loading items syncs an empty reminder list");
    await native.waitForSelector('[data-id="milk"] .remind');
    await native.click('[data-id="milk"] .remind');
    await native.waitForSelector("#sheet .r-date");
    var hiddenNote = await native.evaluate(function () { return !document.querySelector("#sheet .rnote"); });
    check(hiddenNote, "inside the APK the web note stays hidden");
    await native.fill(".r-date", "2026-11-30");
    await native.fill(".r-time", "09:00");
    await native.click('[data-k="notify"][data-v="0"]');
    await native.click('[data-k="notify"][data-v="1"]');
    await native.click('[data-k="sound"][data-v="chime"]');
    await native.click('[data-k="sound"][data-v="silent"]');
    await native.click('[data-k="vibrate"][data-v="1"]');
    await native.click('[data-k="vibrate"][data-v="0"]');
    await native.click('[data-k="early"][data-v="15m"]');
    await native.click('#sheet [data-s="save"]');
    await native.waitForFunction(function () {
      var last = window.__reminderSync[window.__reminderSync.length - 1];
      return last && last.indexOf("milk") !== -1 && last.indexOf("silent") !== -1;
    });
    var payload = await native.evaluate(function () {
      var raw = window.__reminderSync[window.__reminderSync.length - 1];
      var row = JSON.parse(raw);
      var expect = new Date(2026, 10, 30, 9, 0, 0, 0).getTime();
      return { n: row.length, row: row[0], expect: expect, calls: window.__reminderSync.length };
    });
    var row = payload.row || {};
    check(payload.n === 1 && row.id === "milk" && row.itemId === "milk" && row.title === "לקנות חלב ולזכור את הבקבוקים" && row.listName === "רעיונות לפיתוח" && row.atEpochMs === payload.expect && row.notify === true && row.sound === "silent" && row.vibrate === false && row.early === "15m", "syncReminders gets the saved reminder (" + JSON.stringify(row) + ")");
    var cloudHit = false;
    var t0 = Date.now();
    while (Date.now() - t0 < 8000) {
      var blob = JSON.stringify(store);
      if (blob.indexOf("2026-11-30T09:00") !== -1 && blob.indexOf("silent") !== -1) { cloudHit = true; break; }
      await new Promise(function (r) { setTimeout(r, 150); });
    }
    check(cloudHit, "the reminder is included in the myideas items sync");
    check(keys.length > 0 && keys.every(function (k) { return k.indexOf("myideas:items:") === 0 || k.indexOf("myideas:history2:") === 0 || k.indexOf("prefs:all:") === 0; }), "sync still uses myideas items, history, and prefs (" + keys.filter(function (k, i, a) { return a.indexOf(k) === i; }).join(",") + ")");
    check(keys.join(" ").indexOf("OTHER ") === -1, "no other Appwrite database or table is written");
    await native.click('[data-id="milk"] .body');
    await native.waitForSelector('[data-id="milk"] [data-a="del"]');
    await native.click('[data-id="milk"] [data-a="del"]');
    await native.waitForFunction(function () {
      var last = window.__reminderSync[window.__reminderSync.length - 1];
      return last === "[]";
    });
    var left = await native.evaluate(function () { return !!document.querySelector('[data-id="plain"] .txt') && !document.querySelector('[data-id="milk"]'); });
    check(left, "deleting the reminded item drops it and keeps the other item");
    check(nerr.length === 0, "the native bridge page runs without a script error");
    if (nerr.length) console.error(nerr.join(" | "));
    await nat.close();
  } finally {
    await browser.close();
    server.close();
  }
  if (failed) { console.error(failed + " reminder check(s) failed"); process.exit(1); }
  console.log("reminder checks passed");
}

main().catch(function (err) {
  console.error(err && err.stack || err);
  process.exit(1);
});
