/* Android viewport check for the one-time Purchasify → Listify copy.
   Run: node my/shopping/copy-browser.test.js
   Uses the repo's Playwright Chrome. No live account is contacted. */
"use strict";
var http = require("http");
var fs = require("fs");
var path = require("path");
var chromium = require("../../tests/node_modules/playwright-core").chromium;

var ROOT = path.join(__dirname, "../..");
var PORT = 9881;
var UID = "qa-copy-user";
var OUT = "/opt/cursor/artifacts";

function h32(s, seed) {
  var h = (0x811c9dc5 ^ Math.imul(seed, 0x9e3779b1)) >>> 0;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return ("00000000" + (h >>> 0).toString(16)).slice(-8);
}
function rowId(uid, app, key) {
  var s = uid + "\u0001" + app + "\u0001" + key;
  return ("r" + h32(s, 1) + h32(s, 2) + h32(s, 3) + h32(s, 4)).slice(0, 32);
}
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

var shopCats = {
  "c:main": { id: "c:main", type: "cat", cat: "main", name: "סופר", pos: 2, at: 10 },
  "c:tea": { id: "c:tea", type: "cat", cat: "tea", name: "תה", pos: 0, check: 1, at: 11 },
  "g:market": { id: "g:market", type: "grp", cat: "shop", grp: "market", name: "שוק", pos: 1, at: 12 },
  "c:old": { id: "c:old", type: "cat", cat: "old", name: "ישן", pos: 3, gone: 1, at: 13 },
  "h:shop": { id: "h:shop", type: "meta", listord: 1, at: 14 },
  "c:gifts": { id: "c:gifts", type: "cat", cat: "gifts", name: "מתנות", real: 1, pos: 5, at: 15 }
};
var shopItems = {
  tea1: { id: "tea1", text: "ארל גריי", list: "tea", note: "בלי סוכר", price: 12.5, mark: "ok", ck: true, ord: 2000, created: 100, at: 100 },
  tea2: { id: "tea2", text: "נענע", list: "tea", price: 4, ord: 1000, created: 90, at: 90 },
  m1: { id: "m1", text: "עגבניות", grp: "market", note: "בשלות", price: 7.9, ord: 1000, created: 80, at: 80 },
  main1: { id: "main1", text: "חלב", note: "3%", price: 6, mark: "ok", ord: 1000, created: 70, at: 70 },
  main2: { id: "main2", text: "לחם", mark: "no", ord: 2000, created: 60, at: 60 },
  oldLive: { id: "oldLive", text: "אבק", list: "old", price: 1, at: 50 },
  oldDead: { id: "oldDead", text: "נמחק", list: "old", deleted: true, at: 40 },
  gift: { id: "gift", text: "ספר", list: "gifts", price: 30, note: "לא בקניות", at: 30 }
};
var keep = { id: "c:keep", type: "cat", cat: "keep", name: "להשאיר", kind: "task", pos: 0, price: 1, created: 10, at: 10, _f: { name: 10, price: 10, gone: 10, "~": 10 } };
var keepItem = { id: "keep1", sec: "keep", text: "פריט שמור", note: "נשאר", done: false, order: 1000, created: 11, at: 11 };
var localCloud = { id: "cloud1", sec: "keep", text: "ישן מקומי", done: false, order: 2000, created: 12, at: 1000 };
var cloudCloud = { id: "cloud1", sec: "keep", text: "מהענן", done: false, order: 2000, created: 12, at: 5000, _f: { text: 5000, sec: 5000, done: 5000, order: 5000, created: 5000, "~": 5000 } };
var localOnly = { id: "local1", sec: "keep", text: "רק במכשיר", done: false, order: 3000, created: 13, at: 3000 };
var localIdeas = { "c:keep": keep, keep1: keepItem, cloud1: localCloud, local1: localOnly };
var cloudIdeas = { "c:keep": keep, keep1: keepItem, cloud1: cloudCloud };

var store = {};
store[rowId(UID, "shopping", "items")] = JSON.stringify({ v: 1, items: shopItems });
store[rowId(UID, "shopping", "cats")] = JSON.stringify({ v: 1, cats: shopCats });
store[rowId(UID, "myideas", "items")] = JSON.stringify({ v: 1, seeded: true, items: cloudIdeas });

function ideasCloud() {
  var id, v;
  for (id in store) {
    try { v = JSON.parse(store[id]); } catch (e) { continue; }
    if (v && v.items && (v.items["m:shopcopy1"] || v.items.keep1 || v.items.cloud1)) return v;
  }
  return null;
}

function seedScript() {
  var shop = JSON.stringify({ items: shopItems, cats: shopCats, pending: false });
  var ideas = JSON.stringify({ items: localIdeas, pending: false, seeded: true });
  var base = JSON.stringify(localIdeas);
  return "try{localStorage.setItem('rg-lang','he');" +
    "localStorage.setItem('rg-account-user'," + JSON.stringify(JSON.stringify({ id: UID, email: "qa@example.com", name: "QA" })) + ");" +
    "if(!localStorage.getItem('rg-copy-seeded')){" +
    "localStorage.setItem('rg-my-shopping:" + UID + "'," + JSON.stringify(shop) + ");" +
    "localStorage.setItem('rg-myideas-v1:" + UID + "'," + JSON.stringify(ideas) + ");" +
    "localStorage.setItem('rg-myideas-base:" + UID + "'," + JSON.stringify(base) + ");" +
    "localStorage.setItem('rg-copy-seeded','1');}}" +
    "catch(e){}";
}

function installCloud(page) {
  return page.route("https://fra.cloud.appwrite.io/**", function (route) {
    var req = route.request();
    var url = new URL(req.url());
    var method = req.method();
    if (url.pathname === "/v1/account" || url.pathname === "/v1/account/") {
      return route.fulfill({
        status: 200, contentType: "application/json",
        body: JSON.stringify({ $id: UID, email: "qa@example.com", name: "QA", passwordUpdate: "2020-01-01T00:00:00.000+00:00" })
      });
    }
    var row = url.pathname.match(/\/rows\/([^/]+)$/);
    if (url.pathname.indexOf("/rows") !== -1 && method === "POST") {
      var created = {};
      try { created = JSON.parse(req.postData() || "{}"); } catch (e) {}
      var id = created.rowId;
      store[id] = created.data && created.data.value;
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ $id: id, value: store[id] || "" }) });
    }
    if (row && method === "GET") {
      if (!Object.prototype.hasOwnProperty.call(store, row[1])) {
        return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ message: "missing", type: "document_not_found" }) });
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ $id: row[1], value: store[row[1]] }) });
    }
    if (row && (method === "PATCH" || method === "PUT")) {
      var patched = {};
      try { patched = JSON.parse(req.postData() || "{}"); } catch (e2) {}
      store[row[1]] = patched.data && patched.data.value;
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ $id: row[1], value: store[row[1]] || "" }) });
    }
    if (method === "DELETE") return route.fulfill({ status: 204, body: "" });
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
}

async function shot(page, name) {
  try { fs.mkdirSync(OUT, { recursive: true }); } catch (e) {}
  await page.screenshot({ path: path.join(OUT, name), fullPage: false });
}

async function main() {
  var failed = 0;
  function check(cond, msg) {
    if (!cond) { console.error("FAIL " + msg); failed++; }
    else console.log("ok " + msg);
  }
  var server = serve();
  await new Promise(function (resolve) { server.listen(PORT, "127.0.0.1", resolve); });
  var chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
  var browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  var context = await browser.newContext({
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
    serviceWorkers: "block",
    locale: "he-IL"
  });
  var page = await context.newPage();
  var errors = [];
  page.on("pageerror", function (err) { errors.push(String(err)); });
  await installCloud(page);
  await page.addInitScript(seedScript());
  try {
    await page.goto("http://127.0.0.1:" + PORT + "/my/shopping/", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(function () { return document.body && document.body.innerText.indexOf("חלב") !== -1; }, null, { timeout: 15000 });
    check((await page.locator("#build").textContent()) === "myshop-v28", "Purchasify shows myshop-v28");
    await page.click("#lst-btn");
    var listNames = (await page.locator("#lst-list").innerText()).replace(/\s+/g, " ");
    check(listNames.indexOf("תה") !== -1 && listNames.indexOf("שוק") !== -1 && listNames.indexOf("סופר") !== -1 && listNames.indexOf("ישן") === -1, "Purchasify shows the three lists in the home category and hides the deleted list");
    await page.keyboard.press("Escape");
    await page.waitForFunction(function () { var p = document.getElementById("lst-panel"); return p && p.hidden; });
    var before = await page.evaluate(function (uid) {
      return localStorage.getItem("rg-my-shopping:" + uid);
    }, UID);
    await page.click("#menu-btn");
    var copyBtn = page.locator("#menu-copy");
    await copyBtn.waitFor({ state: "visible" });
    var box = await copyBtn.boundingBox();
    check(!!box && box.y >= 0 && box.y + box.height <= 800 && box.x >= 0 && box.x + box.width <= 360, "the copy button is on the Android screen, in the menu");
    check((await copyBtn.innerText()).indexOf("העתק קניות לליסטיפיי") !== -1, "the button label is the temporary Hebrew label");
    await shot(page, "purchasify-copy-menu.png");
    page.once("dialog", function (d) { return d.dismiss(); });
    await copyBtn.click();
    await page.waitForTimeout(400);
    check(await page.evaluate(function (uid) { return localStorage.getItem("rg-my-shopping-tolistify:" + uid); }, UID) !== "1", "cancelling the question does not mark the copy done");
    await page.click("#menu-btn");
    page.once("dialog", function (d) {
      if (d.message().indexOf("ליסטיפיי") === -1) throw new Error("unexpected confirm: " + d.message());
      return d.accept();
    });
    await page.locator("#menu-copy").click();
    await page.waitForFunction(function () {
      var el = document.querySelector("#toast .tmsg");
      return el && el.textContent.indexOf("הועתק לליסטיפיי: 3 רשימות, 5 פריטים") !== -1;
    }, null, { timeout: 10000 });
    check(true, "the success message counts 3 lists and 5 items");
    await shot(page, "purchasify-copy-done.png");
    var after = await page.evaluate(function (uid) { return localStorage.getItem("rg-my-shopping:" + uid); }, UID);
    check(after === before, "Purchasify storage is unchanged by the copy");
    var copied = await page.evaluate(function (uid) {
      var doc = JSON.parse(localStorage.getItem("rg-myideas-v1:" + uid) || "{}");
      var names = [], texts = [], prices = 0, k, x;
      for (k in doc.items) {
        x = doc.items[k];
        if (x && x.type === "cat" && x.box) names.push(x.name);
        if (x && x.text) texts.push(x.text);
        if (x && x.type === "cat" && x.price === 1 && x.box) prices++;
      }
      return { names: names.join(","), texts: texts.join("|"), prices: prices, marker: !!(doc.items && doc.items["m:shopcopy1"]), flag: localStorage.getItem("rg-my-shopping-tolistify:" + uid) };
    }, UID);
    check(copied.marker && copied.flag === "1" && copied.prices === 3 && copied.names.split(",").sort().join(",") === "סופר,שוק,תה", "Listify storage gained the category, three priced lists, and the marker");
    check(copied.texts.indexOf("בלי סוכר") === -1 && copied.texts.indexOf("ארל גריי") !== -1 && copied.texts.indexOf("עגבניות") !== -1 && copied.texts.indexOf("מהענן") !== -1 && copied.texts.indexOf("רק במכשיר") !== -1 && copied.texts.indexOf("אבק") === -1 && copied.texts.indexOf("ספר") === -1, "items, the cloud edit, and the local-only Listify item survived; the deleted list did not");
    var cloudNow = ideasCloud();
    check(!!(cloudNow && cloudNow.items && cloudNow.items["m:shopcopy1"]), "the copy was written to Listify's cloud row");

    await page.click("#menu-btn");
    var sawDialog = false;
    page.once("dialog", function (d) { sawDialog = true; return d.dismiss(); });
    await page.locator("#menu-copy").click();
    await page.waitForFunction(function () {
      var el = document.querySelector("#toast .tmsg");
      return el && el.textContent === "כבר הועתק";
    }, null, { timeout: 5000 });
    check(!sawDialog, "a second tap does not ask again and does not write");

    await page.goto("http://127.0.0.1:" + PORT + "/my/ideas/", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(function () { return document.getElementById("build") && document.getElementById("build").textContent === "myideas-v65" && document.getElementById("box-picker"); }, null, { timeout: 15000 });
    await page.click("#box-picker");
    await page.locator("#bmenu").waitFor({ state: "visible" });
    check((await page.locator("#bmenu").innerText()).indexOf("קניות") !== -1 && (await page.locator("#bmenu").innerText()).indexOf("כללי") !== -1, "Listify shows the new category beside the one that was already there");
    await page.locator("#bmenu button.pm-name", { hasText: "קניות" }).click();
    await page.waitForFunction(function () { return document.getElementById("box-name") && document.getElementById("box-name").textContent === "קניות"; });
    await page.click("#picker");
    var ideaLists = (await page.locator("#pmenu").innerText()).replace(/\s+/g, " ");
    check(ideaLists.indexOf("תה") !== -1 && ideaLists.indexOf("שוק") !== -1 && ideaLists.indexOf("סופר") !== -1 && ideaLists.indexOf("ישן") === -1, "the three lists are in the new category, in the saved set, without the deleted list");
    await page.locator("#pmenu button.pm-name", { hasText: "תה" }).click();
    await page.waitForFunction(function () { return document.body.innerText.indexOf("נענע") !== -1 && document.body.innerText.indexOf("ארל גריי") !== -1; });
    check((await page.locator("li", { hasText: "ארל גריי" }).innerText()).indexOf("בלי סוכר") !== -1, "the tea item shows its note");
    check(await page.locator("li", { hasText: "ארל גריי" }).locator(".ckbox").innerText() === "✓", "the checked tea item stays checked");
    check((await page.locator("li", { hasText: "נענע" }).locator("input.pin").inputValue()) === "4", "the tea list has a price column");
    await page.click("#picker");
    await page.locator("#pmenu button.pm-name", { hasText: "שוק" }).click();
    await page.waitForFunction(function () { return document.body.innerText.indexOf("עגבניות") !== -1 && document.body.innerText.indexOf("בשלות") !== -1; });
    var pin = page.locator("li", { hasText: "עגבניות" }).locator("input.pin");
    check((await pin.inputValue()) === "7.9", "the market price was copied");
    await pin.fill("9.5");
    await pin.press("Enter");
    await page.waitForFunction(function (uid) {
      var doc = JSON.parse(localStorage.getItem("rg-myideas-v1:" + uid) || "{}");
      var k, x;
      for (k in doc.items) { x = doc.items[k]; if (x && x.text === "עגבניות" && x.price === 9.5) return true; }
      return false;
    }, UID, { timeout: 8000 });
    check(true, "editing the price is saved in Listify");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(function () { return document.body.innerText.indexOf("עגבניות") !== -1; }, null, { timeout: 15000 });
    check((await page.locator("li", { hasText: "עגבניות" }).locator("input.pin").inputValue()) === "9.5", "the edited price is still there after reload");
    await shot(page, "listify-shopping-prices.png");

    var hostileId = rowId(UID, "myideas", "items");
    var hostile = {
      v: 1, seeded: true,
      items: {
        "c:keep": keep, keep1: keepItem, cloud1: cloudCloud, local1: localOnly,
        after1: { id: "after1", sec: "keep", text: "אחרי", done: false, order: 4000, created: Date.now(), at: Date.now() }
      }
    };
    store[hostileId] = JSON.stringify(hostile);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(function () {
      return document.getElementById("box-name") && document.body.innerText.indexOf("עגבניות") !== -1;
    }, null, { timeout: 15000 });
    check((await page.locator("#box-name").textContent()) === "קניות", "a simulated older cloud sync does not remove the new category");
    check((await page.locator("li", { hasText: "עגבניות" }).locator("input.pin").inputValue()) === "9.5", "the price edit survives that sync");
    await page.click("#box-picker");
    await page.locator("#bmenu button.pm-name", { hasText: "כללי" }).click();
    await page.waitForFunction(function () { var m = document.getElementById("bmenu"); return m && m.hidden; });
    await page.click("#picker");
    await page.locator("#pmenu button.pm-name", { hasText: "להשאיר" }).click();
    await page.waitForFunction(function () { return document.body.innerText.indexOf("אחרי") !== -1 && document.body.innerText.indexOf("פריט שמור") !== -1 && document.body.innerText.indexOf("מהענן") !== -1; }, null, { timeout: 10000 });
    check(true, "the sync also kept the older Listify items and the new cloud item");
    var restored = false;
    var t0 = Date.now();
    while (Date.now() - t0 < 8000) {
      var again = ideasCloud();
      if (again && again.items && again.items["m:shopcopy1"] && again.items.after1) { restored = true; break; }
      await page.waitForTimeout(200);
    }
    check(restored, "Listify uploaded the merged copy, so the next sync still has it");

    await page.goto("http://127.0.0.1:" + PORT + "/my/shopping/", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(function () { return document.body.innerText.indexOf("חלב") !== -1; }, null, { timeout: 15000 });
    var back = await page.evaluate(function (uid) { return localStorage.getItem("rg-my-shopping:" + uid); }, UID);
    check(back === before, "returning to Purchasify still shows the original stored lists");
    await page.click("#lst-btn");
    var namesAgain = (await page.locator("#lst-list").innerText()).replace(/\s+/g, " ");
    check(namesAgain.indexOf("ישן") === -1 && namesAgain.indexOf("תה") !== -1, "Purchasify's deleted list is still deleted");
    check(errors.length === 0, "no page errors: " + errors.join(" | "));
  } catch (err) {
    console.error("FAIL " + (err && err.stack || err));
    failed++;
    try { await shot(page, "copy-browser-failed.png"); } catch (e2) {}
  }
  await browser.close();
  server.close();
  if (failed) { console.error(failed + " failed"); process.exit(1); }
  console.log("android copy check passed");
}

main();
