/* One-time copy of Purchasify's home category into Listify. This file only
   reads the maps it is given and returns a new Listify items map.
   Purchasify stores rg-my-shopping:<user> and Appwrite app "shopping" rows items + cats.
   Its home category (id shop, shown as קניות) is the lists from legacy categories and grp rows.
   Listify stores rg-myideas-v1:<user> and Appwrite app "myideas" row items.
   A Listify category is type "box". A list is type "cat" with box and price: 1.
   An item keeps sec, text, note, price, mark, ck, order, and dord.
   Marker m:shopcopy1 makes a second call append nothing. */
(function (root) {
  "use strict";
  var L = root.RGShopLists;
  if (!L && typeof require === "function") L = require("./lists.js");
  var MARKER = "m:shopcopy1";
  var NAME = "קניות";
  var ALT = "קניות (מקניותיפיי)";
  var TOMB_MS = 30 * 24 * 3600 * 1000;
  var FM_META = { id: 1, at: 1, _f: 1 };

  function own(obj) {
    var out = [], k;
    if (!obj || typeof obj !== "object") return out;
    for (k in obj) if (Object.prototype.hasOwnProperty.call(obj, k)) out.push(k);
    return out;
  }
  function copyRec(x) {
    var y = {}, k, F, f;
    for (k in x) if (Object.prototype.hasOwnProperty.call(x, k)) y[k] = x[k];
    if (y._f && typeof y._f === "object") {
      F = {};
      for (f in y._f) if (Object.prototype.hasOwnProperty.call(y._f, f)) F[f] = y._f[f];
      y._f = F;
    }
    return y;
  }
  function valid(x) { return !!(x && typeof x === "object" && typeof x.id === "string" && typeof x.at === "number"); }
  function newer(a, b) {
    if (!a) return b;
    if (!b) return a;
    if ((a.at || 0) !== (b.at || 0)) return (a.at || 0) > (b.at || 0) ? a : b;
    if (!!a.deleted !== !!b.deleted) return a.deleted ? a : b;
    return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
  }
  function fmOld(x) { var s = x._f; return !!(s && typeof s === "object" && typeof s["~"] === "number" && x.at > s["~"]); }
  function fmTime(x, f, old) {
    var s = x._f && typeof x._f === "object" ? x._f : null, has = Object.prototype.hasOwnProperty.call(x, f);
    if (old) return (has || (s && f in s)) ? x.at : -1;
    if (s && typeof s[f] === "number") return s[f];
    return has ? x.at : -1;
  }
  function fmPlain(x) {
    var o = {}, keys = own(x).filter(function (k) { return !FM_META[k]; }).sort(), i;
    for (i = 0; i < keys.length; i++) o[keys[i]] = x[keys[i]];
    return JSON.stringify(o);
  }
  /* Same field merge Listify uses, so a copy written on top of both sides is what the next sync keeps. */
  function mergeRec(a, b) {
    if (JSON.stringify(a) === JSON.stringify(b)) return copyRec(a);
    if (a.deleted || b.deleted) return copyRec(newer(a, b));
    var oa = fmOld(a), ob = fmOld(b), keys = {}, o = { id: a.id }, F = {}, list, i, f, ta, tb, src, va, vb;
    [a, b, a._f || {}, b._f || {}].forEach(function (m) { own(m).forEach(function (k) { if (!FM_META[k] && k !== "~") keys[k] = 1; }); });
    list = own(keys).sort();
    for (i = 0; i < list.length; i++) {
      f = list[i]; ta = fmTime(a, f, oa); tb = fmTime(b, f, ob);
      if (ta !== tb) src = ta > tb ? a : b;
      else { va = JSON.stringify(a[f]); vb = JSON.stringify(b[f]); src = vb === undefined ? a : va === undefined ? b : va >= vb ? a : b; }
      if (Object.prototype.hasOwnProperty.call(src, f)) o[f] = src[f];
      if (Math.max(ta, tb) >= 0) F[f] = Math.max(ta, tb);
    }
    o.at = Math.max(a.at || 0, b.at || 0);
    if (fmPlain(o) !== fmPlain(a) && fmPlain(o) !== fmPlain(b)) o.at++;
    F["~"] = o.at;
    o._f = F;
    return o;
  }
  function mergeMap(a, b, now) {
    var out = {}, cut = (typeof now === "number" ? now : Date.now()) - TOMB_MS, k;
    a = a && typeof a === "object" ? a : {};
    b = b && typeof b === "object" ? b : {};
    for (k in a) if (valid(a[k])) out[k] = copyRec(a[k]);
    for (k in b) if (valid(b[k])) out[k] = out[k] ? mergeRec(out[k], b[k]) : copyRec(b[k]);
    for (k in out) if (out[k].deleted && out[k].at < cut) delete out[k];
    return out;
  }
  function hasMarker(items) {
    var r = items && items[MARKER];
    return !!(r && typeof r === "object");
  }
  function cleanName(s) { return String(s || "").replace(/\s+/g, " ").trim().slice(0, 40); }
  function cleanText(s) { return String(s || "").replace(/\s+/g, " ").trim().slice(0, 200); }
  function cleanNote(s) { return String(s || "").replace(/[ \t\u00a0]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 2500); }
  function categoryNames(items) {
    var names = [], k, r, n;
    r = items["b:"];
    if (r && !r.deleted && !r.gone && r.type === "box" && !r.box) {
      n = cleanName(r.name);
      if (n) names.push(n);
    }
    own(items).forEach(function (key) {
      r = items[key];
      if (!r || r.deleted || r.gone || r.type !== "box" || typeof r.box !== "string" || !r.box) return;
      n = cleanName(r.name);
      if (n) names.push(n);
    });
    return names;
  }
  function nextBoxPos(items) {
    var max = -1, r, p;
    r = items["b:"];
    if (r && !r.deleted && r.type === "box" && !r.box && typeof r.pos === "number") max = r.pos;
    own(items).forEach(function (key) {
      r = items[key];
      if (!r || r.deleted || r.gone || r.type !== "box" || typeof r.box !== "string" || !r.box) return;
      p = typeof r.pos === "number" ? r.pos : 0;
      if (p > max) max = p;
    });
    return max + 1;
  }
  function maxAt(map) {
    var m = 0, k, x;
    map = map && typeof map === "object" ? map : {};
    for (k in map) { x = map[k]; if (x && typeof x.at === "number" && x.at > m) m = x.at; }
    return m;
  }
  function usedIds(items) {
    var u = {}, k, r;
    for (k in items) {
      u[k] = 1;
      r = items[k];
      if (!r || typeof r !== "object") continue;
      if (typeof r.id === "string") u[r.id] = 1;
      if (typeof r.cat === "string") u[r.cat] = 1;
      if (typeof r.box === "string") u[r.box] = 1;
      if (typeof r.sec === "string") u[r.sec] = 1;
    }
    return u;
  }
  function alloc(used, prefix, n) {
    var id = prefix + n.toString(36);
    while (used[id] || used["c:" + id] || used["b:" + id] || used["g:" + id]) id = prefix + (++n).toString(36);
    used[id] = 1;
    return id;
  }
  function stamped(rec, at) {
    var F = {}, k;
    rec.at = at;
    for (k in rec) {
      if (!Object.prototype.hasOwnProperty.call(rec, k) || k === "id" || k === "at" || k === "_f") continue;
      F[k] = at;
    }
    if (rec.type === "cat") F.gone = at;
    F["~"] = at;
    rec._f = F;
    return rec;
  }
  function listIsCheck(cats, id) {
    var r = cats && cats["c:" + id], k;
    if (r && !r.deleted && !r.gone && r.type === "cat" && r.check) return true;
    cats = cats && typeof cats === "object" ? cats : {};
    for (k in cats) {
      r = cats[k];
      if (r && !r.deleted && !r.gone && r.type === "grp" && r.grp === id && r.check) return true;
    }
    return false;
  }
  function ordOf(x) { return typeof x.ord === "number" && isFinite(x.ord) ? x.ord : (x.created || 0); }
  /* The list an item really belongs to. A grp that is still on screen wins, then the
     item's own list when that list is still on screen. A gone list is not recreated,
     and its items are not moved onto a list that only exists as a fallback. */
  function homeListId(item, visible) {
    var grp = item && typeof item.grp === "string" ? item.grp : "";
    var raw = item && typeof item.list === "string" && item.list ? item.list : "main";
    if (grp && visible[grp]) return grp;
    if (visible[raw]) return raw;
    return "";
  }
  function build(opts) {
    opts = opts || {};
    var ideas = mergeMap(opts.local, opts.cloud, opts.now);
    var shopItems = opts.shopItems && typeof opts.shopItems === "object" ? opts.shopItems : {};
    var shopCats = opts.shopCats && typeof opts.shopCats === "object" ? opts.shopCats : {};
    var beforeShopI = JSON.stringify(shopItems), beforeShopC = JSON.stringify(shopCats);
    var beforeLocal = JSON.stringify(opts.local || null), beforeCloud = JSON.stringify(opts.cloud || null);
    if (hasMarker(ideas)) {
      return { already: true, ideas: ideas, lists: 0, items: 0, name: "", order: [], marker: MARKER };
    }
    var builtins = opts.builtins || [];
    var fallback = opts.fallbackList || "רשימה 1";
    var lists = L.listsFor(shopCats, L.HOME, builtins, fallback);
    var visible = {};
    lists.forEach(function (list) { visible[list.id] = 1; });
    var names = {}, i;
    categoryNames(ideas).forEach(function (n) { names[n] = 1; });
    var catName = names[NAME] ? ALT : NAME;
    var clock = Math.max(typeof opts.now === "number" ? opts.now : Date.now(), maxAt(ideas), maxAt(shopItems), maxAt(shopCats)) + 1;
    function tick() { return clock++; }
    var used = usedIds(ideas);
    var boxId = alloc(used, "scb", clock);
    var boxAt = tick();
    var next = {};
    own(ideas).forEach(function (k) { next[k] = ideas[k]; });
    next["b:" + boxId] = stamped({
      id: "b:" + boxId, type: "box", box: boxId, name: catName, pos: nextBoxPos(ideas), created: boxAt, at: boxAt
    }, boxAt);
    var order = [], itemCount = 0;
    for (i = 0; i < lists.length; i++) {
      var list = lists[i];
      var cid = alloc(used, "scl", clock + i + 1);
      var at = tick();
      var rec = {
        id: "c:" + cid, type: "cat", cat: cid, name: cleanName(list.name) || fallback,
        kind: "task", pos: i, box: boxId, price: 1,
        created: typeof list.created === "number" ? list.created : at, at: at
      };
      if (listIsCheck(shopCats, list.id)) rec.check = 1;
      next["c:" + cid] = stamped(rec, at);
      order.push(rec.name);
      var rows = [];
      own(shopItems).forEach(function (key) {
        var x = shopItems[key];
        if (!x || x.deleted || x.type === "cat" || x.type === "grp" || x.type === "meta") return;
        if (homeListId(x, visible) !== list.id) return;
        rows.push(x);
      });
      rows.sort(function (a, b) {
        var d = ordOf(a) - ordOf(b);
        if (d) return d;
        d = (a.created || 0) - (b.created || 0);
        if (d) return d;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });
      rows.forEach(function (src, n) {
        var text = cleanText(src.text);
        if (!text) return;
        var iid = alloc(used, "sci", clock + itemCount + 1);
        var iat = tick();
        var item = {
          id: iid, sec: cid, text: text, done: false, order: (n + 1) * 1000,
          created: typeof src.created === "number" ? src.created : iat, at: iat
        };
        var note = cleanNote(src.note);
        if (note) item.note = note;
        if (typeof src.price === "number" && isFinite(src.price)) item.price = src.price;
        if (src.mark === "ok" || src.mark === "no") item.mark = src.mark;
        if (src.ck === true) item.ck = true;
        if (typeof src.dord === "number" && isFinite(src.dord)) item.dord = src.dord;
        if (typeof src.qty === "number" && isFinite(src.qty)) item.qty = src.qty;
        if (typeof src.url === "string" && /^https?:\/\//i.test(src.url)) item.url = src.url;
        next[iid] = stamped(item, iat);
        itemCount++;
      });
    }
    var mat = tick();
    next[MARKER] = stamped({
      id: MARKER, type: "meta", done: 1, lists: order.length, items: itemCount, name: catName, at: mat
    }, mat);
    if (JSON.stringify(shopItems) !== beforeShopI || JSON.stringify(shopCats) !== beforeShopC) {
      throw new Error("copy changed Purchasify data");
    }
    if (JSON.stringify(opts.local || null) !== beforeLocal || JSON.stringify(opts.cloud || null) !== beforeCloud) {
      throw new Error("copy changed Listify input");
    }
    return { already: false, ideas: next, lists: order.length, items: itemCount, name: catName, order: order, marker: MARKER, boxId: boxId };
  }

  var api = {
    MARKER: MARKER,
    NAME: NAME,
    ALT: ALT,
    hasMarker: hasMarker,
    mergeMap: mergeMap,
    mergeRec: mergeRec,
    build: build
  };
  root.RGShopCopy = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
