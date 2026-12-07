/* Sandbox install rules. Run: node sandbox-shared/rg-install.test.js */
"use strict";
var fs = require("fs");
var path = require("path");
var RG = require("./rg-install.js");
var failed = 0;
function assert(cond, msg) {
  if (!cond) { console.error("FAIL " + msg); failed++; }
  else console.log("ok " + msg);
}
var root = path.join(__dirname, "..");

var prompted = RG.plan({ lang: "he", appName: "ליסטיפיי", platform: "android", standalone: false, hasPrompt: true, installed: false });
assert(prompted.action === "prompt" && prompted.show && prompted.text === "", "a real Chrome prompt is used and no menu instructions are shown");

var inside = RG.plan({ lang: "he", appName: "ליסטיפיי", platform: "android", standalone: true, hasPrompt: false, installed: false });
assert(inside.action === "hint" && inside.show && inside.openInBrowser, "inside an installed app the button stays and asks to open Chrome");
assert(inside.text.indexOf("היליפיי") >= 0 && inside.text.indexOf("טווח") >= 0, "the in-app hint names the parent app and its scope");
assert(inside.text.indexOf("תפריט הדפדפן (⋮) ובוחרים") < 0, "the in-app hint is not the old menu-only line");

var menu = RG.plan({ lang: "he", appName: "קניותיפיי", platform: "android", standalone: false, hasPrompt: false, installed: false, underMyHub: true });
assert(menu.action === "hint" && menu.text.indexOf("כבר קיימת") >= 0, "the browser hint explains why the menu says the app already exists");
assert(menu.text.indexOf("לא עושה כלום") >= 0 && menu.text.indexOf("נתוני האתר") >= 0, "the browser hint explains a silent Open and clearing site data");
assert(menu.text.indexOf("הפרטי שלי") >= 0, "Purchasify also mentions the private-hub scope");
assert(menu.openInBrowser === false, "a normal Chrome tab does not need the escape link");

var ideasHub = RG.plan({ lang: "he", appName: "ליסטיפיי", platform: "android", standalone: false, hasPrompt: false, installed: false });
assert(ideasHub.text.indexOf("הפרטי שלי") < 0, "Listify sandbox is not under my/ so the hub line stays off");

var CURRENT = process.env.BASE_URL || "https://amanda-detox.github.io/ron-gershinsky-site/";
if (CURRENT.charAt(CURRENT.length - 1) !== "/") CURRENT += "/";
var FUTURE = "https://healifyclub.github.io/";
function scopePathOf(base) {
  var p = new URL(base).pathname;
  if (p.charAt(0) !== "/") p = "/" + p;
  if (p.charAt(p.length - 1) !== "/") p += "/";
  return p;
}
[scopePathOf(CURRENT), "/"].forEach(function (scopePath) {
  var desk = RG.plan({ lang: "en", appName: "Listify", platform: "desktop", standalone: false, hasPrompt: false, installed: false, scopePath: scopePath });
  assert(desk.text.indexOf("address bar") >= 0 && desk.text.indexOf("(" + scopePath + ")") >= 0, "desktop hint names the address-bar icon and scope " + scopePath);
  var he = RG.plan({ lang: "he", appName: "ליסטיפיי", platform: "android", standalone: false, hasPrompt: false, installed: false, scopePath: scopePath });
  assert(he.text.indexOf("(" + scopePath + ")") >= 0, "the Hebrew hint names scope " + scopePath);
});

var ios = RG.plan({ lang: "he", appName: "ליסטיפיי", platform: "ios", standalone: false, hasPrompt: false, installed: false });
assert(ios.text.indexOf("Safari") >= 0 && ios.text.indexOf("Chrome באייפון לא מתקין") >= 0, "iPhone instructions stay on Safari");

var done = RG.plan({ lang: "he", appName: "ליסטיפיי", installed: true, hasPrompt: true });
assert(done.show === false && done.action === "none", "after install the button is hidden even if a prompt was stored");

[new URL("ideas-sandbox/", CURRENT).href, new URL("ideas-sandbox/", FUTURE).href].forEach(function (pageUrl) {
  var intent = RG.openHref(pageUrl, { platform: "android", standalone: true });
  var u = new URL(pageUrl);
  assert(intent.indexOf("intent://" + u.host + u.pathname) === 0 && intent.indexOf("package=com.android.chrome") >= 0, "Android standalone opens " + pageUrl + " in Chrome");
  var plain = RG.openHref(pageUrl + "#x", { platform: "android", standalone: false });
  assert(plain === pageUrl, "a Chrome tab keeps a normal https link for " + pageUrl);
});

function quotedFiles(swRel) {
  var src = fs.readFileSync(path.join(root, swRel), "utf8");
  var block = src.split("var FILES = [")[1].split("];")[0];
  return block.match(/"([^"]+)"/g).map(function (s) { return s.slice(1, -1); });
}
function assertCached(swRel) {
  var dir = path.dirname(path.join(root, swRel));
  quotedFiles(swRel).forEach(function (file) {
    var bare = file.split("?")[0];
    var abs = path.resolve(dir, bare);
    var ok = fs.existsSync(abs);
    assert(ok, swRel + " caches a real file: " + file);
  });
}
assert(fs.readFileSync(path.join(root, "ideas-sandbox/version.js"), "utf8").indexOf("rg-sbx-ideas-v40") >= 0, "Listify sandbox cache is v40");
assert(fs.readFileSync(path.join(root, "my/shopping-sandbox/sw.js"), "utf8").indexOf("rg-sbx-shopping-v13") >= 0, "Purchasify sandbox cache is v13");
assert(fs.readFileSync(path.join(root, "content-sandbox/sw.js"), "utf8").indexOf("rg-sbx-content-v2") >= 0, "content sandbox cache is v2");
assertCached("ideas-sandbox/sw.js");
assertCached("my/shopping-sandbox/sw.js");
assertCached("content-sandbox/sw.js");

var ideasHtml = fs.readFileSync(path.join(root, "ideas-sandbox/index.html"), "utf8");
var shopHtml = fs.readFileSync(path.join(root, "my/shopping-sandbox/index.html"), "utf8");
var contentHtml = fs.readFileSync(path.join(root, "content-sandbox/index.html"), "utf8");
assert(ideasHtml.indexOf("rg-sbx-ideas-inst") >= 0, "Listify dismiss key is unchanged");
assert(shopHtml.indexOf("rg-sbx-shopping-inst") >= 0, "Purchasify dismiss key is unchanged");
assert(ideasHtml.indexOf("sandbox-shared/rg-install.js?v=2") >= 0 && shopHtml.indexOf("sandbox-shared/rg-install.js?v=2") >= 0, "both apps load the shared install helper");
assert(ideasHtml.indexOf("beforeinstallprompt") >= 0 && contentHtml.indexOf("RGInstall.attach") >= 0, "the prompt is captured and the button is attached");
assert(fs.readFileSync(path.join(root, "index.html"), "utf8").indexOf("content-sandbox") < 0, "the live home page does not link the content sandbox");

function within(scopeHref, targetHref) {
  var scope = new URL(scopeHref);
  var target = new URL(targetHref);
  if (scope.origin !== target.origin) return false;
  var sp = scope.pathname;
  if (sp.charAt(sp.length - 1) !== "/") sp += "/";
  return target.pathname === scope.pathname || target.pathname.indexOf(sp) === 0;
}
function manifestAt(rel, manifestUrl) {
  var m = JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
  var id = new URL(m.id, manifestUrl).href;
  var start = new URL(m.start_url, manifestUrl).href;
  var scope = new URL(m.scope, manifestUrl).href;
  assert(m.prefer_related_applications !== true, rel + " does not prefer another app over itself");
  assert(within(scope, start), rel + " start_url is inside its scope");
  assert(within(scope, id), rel + " id is inside its scope");
  var hostRoot = new URL("/", manifestUrl).href;
  assert(id !== hostRoot + "listify/" && id !== hostRoot + "purchasify/", rel + " id is not a short public id at " + manifestUrl);
  return { id: id, start: start, scope: scope };
}
[CURRENT, FUTURE].forEach(function (base) {
  var ideas = manifestAt("ideas-sandbox/manifest.json", new URL("ideas-sandbox/manifest.json", base).href);
  var shop = manifestAt("my/shopping-sandbox/manifest.json", new URL("my/shopping-sandbox/manifest.json", base).href);
  var content = manifestAt("content-sandbox/manifest.json", new URL("content-sandbox/manifest.json", base).href);
  assert(ideas.id !== shop.id && ideas.id !== content.id && shop.id !== content.id, "sandbox ids are distinct at " + base);
  var liveRoot = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  var parentScope = new URL(liveRoot.scope, new URL("manifest.json", base).href).href;
  assert(parentScope === new URL("index.html", base).href, "the home scope is only index.html at " + base);
  assert(!within(parentScope, ideas.start) && !within(parentScope, shop.start) && !within(parentScope, content.start), "the home scope does not cover these sandboxes at " + base);
  var liveIdeas = manifestAt("my/ideas/manifest.json", new URL("my/ideas/manifest.json", base).href);
  var liveShop = manifestAt("my/shopping/manifest.json", new URL("my/shopping/manifest.json", base).href);
  assert(liveIdeas.id !== ideas.id && liveShop.id !== shop.id, "sandbox ids do not collide with live Listify and Purchasify at " + base);
  assert(liveIdeas.id === new URL("my/ideas/", base).href, "live Listify id resolves under " + base);
  assert(liveShop.id === new URL("my/shopping/", base).href, "live Purchasify id resolves under " + base);
  var hub = JSON.parse(fs.readFileSync(path.join(root, "my/manifest.json"), "utf8"));
  assert(new URL(hub.scope, new URL("my/manifest.json", base).href).href === new URL("my/index.html", base).href, "the private hub scope stays on my/index.html at " + base);
});

if (failed) { console.error(failed + " failed"); process.exit(1); }
console.log("all install checks passed");
