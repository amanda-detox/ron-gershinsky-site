/* One-time Purchasify → Listify copy. Run: node my/shopping/copy-listify.test.js */
"use strict";
var fs = require("fs");
var path = require("path");
var C = require("./copy-listify.js");
var SS = require("../ideas/rg-sync-status.js");
var failed = 0;
function assert(cond, msg) {
  if (!cond) { console.error("FAIL " + msg); failed++; }
  else console.log("ok " + msg);
}

var NOW = Date.UTC(2026, 10, 28, 12, 0, 0);
var builtins = [
  { cat: "main", pos: 2, name: "סופר" },
  { cat: "tea", pos: 0, name: "תה" }
];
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
  tea2: { id: "tea2", text: "נענע", list: "tea", price: 4, ord: 1000, qty: 2, created: 90, at: 90 },
  m1: { id: "m1", text: "עגבניות", grp: "market", note: "בשלות", price: 7.9, ord: 1000, created: 80, at: 80 },
  main1: { id: "main1", text: "חלב", note: "3%", price: 6, mark: "ok", ord: 1000, created: 70, at: 70 },
  main2: { id: "main2", text: "לחם", mark: "no", ord: 2000, created: 60, at: 60 },
  oldLive: { id: "oldLive", text: "אבק", list: "old", price: 1, at: 50 },
  oldDead: { id: "oldDead", text: "נמחק", list: "old", deleted: true, at: 40 },
  gift: { id: "gift", text: "ספר", list: "gifts", price: 30, at: 30 }
};
var keep = { id: "c:keep", type: "cat", cat: "keep", name: "להשאיר", kind: "task", pos: 0, created: 10, at: 10 };
var keepItem = { id: "keep1", sec: "keep", text: "פריט שמור", note: "נשאר", done: false, order: 1000, created: 11, at: 11 };
var localCloud = { id: "cloud1", sec: "keep", text: "ישן מקומי", done: false, order: 2000, created: 12, at: 1000 };
var cloudCloud = { id: "cloud1", sec: "keep", text: "מהענן", done: false, order: 2000, created: 12, at: 5000, _f: { text: 5000, sec: 5000, done: 5000, order: 5000, created: 5000, "~": 5000 } };
var localOnly = { id: "local1", sec: "keep", text: "רק במכשיר", done: false, order: 3000, created: 13, at: 3000 };
var local = { "c:keep": keep, keep1: keepItem, cloud1: localCloud, local1: localOnly };
var cloud = { "c:keep": keep, keep1: keepItem, cloud1: cloudCloud };
var shopI = JSON.stringify(shopItems), shopC = JSON.stringify(shopCats);
var localBefore = JSON.stringify(local), cloudBefore = JSON.stringify(cloud);

var built = C.build({
  shopItems: shopItems, shopCats: shopCats, builtins: builtins,
  local: local, cloud: cloud, now: NOW, fallbackList: "רשימה 1"
});
assert(JSON.stringify(shopItems) === shopI && JSON.stringify(shopCats) === shopC, "Purchasify maps are not changed");
assert(JSON.stringify(local) === localBefore && JSON.stringify(cloud) === cloudBefore, "Listify inputs are not changed");
assert(!built.already && built.lists === 3 && built.items === 5, "three live lists and five live items are copied");
assert(built.name === "קניות" && built.order.join(",") === "תה,שוק,סופר", "saved list order is kept and the deleted list is not");
assert(built.ideas["c:keep"] && built.ideas["c:keep"].name === "להשאיר" && JSON.stringify(built.ideas.keep1) === JSON.stringify(keepItem), "an existing Listify list and item stay byte for byte");
assert(built.ideas.local1 && built.ideas.local1.text === "רק במכשיר", "a Listify item that exists only on this device is kept");
assert(built.ideas.cloud1 && built.ideas.cloud1.text === "מהענן", "a newer cloud edit of an existing Listify item wins the merge");
assert(built.ideas[C.MARKER] && built.ideas[C.MARKER].type === "meta", "the done marker is stored in the Listify map");

var texts = [];
Object.keys(built.ideas).forEach(function (k) {
  var x = built.ideas[k];
  if (x && x.sec && x.text) texts.push(x.text);
});
assert(texts.indexOf("אבק") === -1 && texts.indexOf("נמחק") === -1 && texts.indexOf("ספר") === -1, "a tombstoned list, its items, and another category stay out");
assert(texts.indexOf("ארל גריי") !== -1 && texts.indexOf("נענע") !== -1 && texts.indexOf("עגבניות") !== -1 && texts.indexOf("חלב") !== -1 && texts.indexOf("לחם") !== -1, "notes, prices and marks are copied with the live items");

var tea, market, shop, teaItem, mint, tomato;
Object.keys(built.ideas).forEach(function (k) {
  var x = built.ideas[k];
  if (!x) return;
  if (x.type === "cat" && x.name === "תה") tea = x;
  if (x.type === "cat" && x.name === "שוק") market = x;
  if (x.type === "cat" && x.name === "סופר") shop = x;
  if (x.text === "ארל גריי") teaItem = x;
  if (x.text === "נענע") mint = x;
  if (x.text === "עגבניות") tomato = x;
});
assert(tea && tea.price === 1 && tea.check === 1 && tea.box === built.boxId, "every copied list gets a price column, and a checklist stays a checklist");
assert(market && market.price === 1 && shop && shop.price === 1 && market.box === tea.box && shop.box === tea.box, "the three lists sit in the new category");
assert(tea.pos < market.pos && market.pos < shop.pos, "list positions follow the saved order");
assert(teaItem && teaItem.note === "בלי סוכר" && teaItem.price === 12.5 && teaItem.mark === "ok" && teaItem.ck === true && teaItem.sec === tea.cat, "a checked priced item keeps its note, price and mark");
assert(mint && mint.qty === 2 && mint.price === 4 && mint.order < teaItem.order, "quantity, when the item has one, and the saved item order are kept");
assert(tomato && tomato.note === "בשלות" && tomato.price === 7.9 && tomato.sec === market.cat, "a grp list keeps its own items");

var again = C.build({
  shopItems: shopItems, shopCats: shopCats, builtins: builtins,
  local: built.ideas, cloud: {}, now: NOW + 1000, fallbackList: "רשימה 1"
});
assert(again.already && again.lists === 0 && Object.keys(again.ideas).length === Object.keys(built.ideas).length, "a second copy sees the marker and adds nothing");

var named = {
  "b:old": { id: "b:old", type: "box", box: "old", name: "קניות", pos: 0, created: 1, at: 1 },
  "c:keep": keep
};
var alt = C.build({
  shopItems: shopItems, shopCats: shopCats, builtins: builtins,
  local: named, cloud: {}, now: NOW, fallbackList: "רשימה 1"
});
assert(alt.name === C.ALT && alt.ideas["b:old"].name === "קניות" && alt.ideas["c:keep"].name === "להשאיר", "an existing category named קניות is left in place and the copy uses the other name");

var older = { "c:keep": keep, keep1: keepItem };
var afterSync = C.mergeMap(built.ideas, older, NOW + 5000);
assert(afterSync[C.MARKER] && afterSync["c:keep"].name === "להשאיר" && afterSync.keep1.text === "פריט שמור", "a later sync against an older cloud keeps the copy and the old lists");
var report = SS.dropReport(afterSync, older);
var decision = SS.needsConfirm(report, { now: NOW + 5000, lastSync: NOW, cloudUpdated: NOW, overwriteUntil: 0, differs: true });
assert(report.listsHidden === 0 && report.itemsDeleted === 0 && !decision.hold, "the merged upload does not look like a deletion, so Listify will not block or wipe it");

var freshCloud = C.mergeMap({}, built.ideas, NOW + 8000);
assert(freshCloud[C.MARKER] && freshCloud.tea1 == null && Object.keys(freshCloud).length === Object.keys(built.ideas).length, "a device whose Listify copy is empty still receives the copy from the cloud");

var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
var app = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
var sw = fs.readFileSync(path.join(__dirname, "sw.js"), "utf8");
var ver = fs.readFileSync(path.join(__dirname, "version.js"), "utf8");
assert(html.indexOf('id="menu-copy"') !== -1 && html.indexOf("העתק קניות לליסטיפיי") !== -1 && html.indexOf('data-menu="copy"') !== -1, "the temporary button is in the main menu");
assert(html.indexOf("כבר הועתק") !== -1 && html.indexOf("{lists}") !== -1 && html.indexOf("{items}") !== -1, "the Hebrew messages include the already-copied line and the counts");
assert(app.indexOf('A.set("myideas", "items"') !== -1 && app.indexOf('cache = "rg-myideas-v1:"') !== -1 && app.indexOf("APP = \"shopping\"") !== -1, "the button writes Listify's own storage and cloud row, and Purchasify's app id stays shopping");
assert(ver.indexOf('RG_MYSHOP_CACHE = "rg-myshop-v28"') !== -1 && sw.indexOf('CACHE = "rg-myshop-v28"') !== -1 && sw.indexOf("copy-listify.js?v=1") !== -1 && sw.indexOf("app.js?v=57") !== -1, "the Purchasify cache is myshop-v28");
assert(html.indexOf("נחתך") === -1 && html.indexOf("לחתוך") === -1 && app.indexOf("נחתך") === -1 && app.indexOf("לחתוך") === -1, "the new Purchasify text does not use those words");

if (failed) { console.error(failed + " failed"); process.exit(1); }
console.log("all copy checks passed");
