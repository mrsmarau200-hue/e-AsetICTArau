"use strict";
/* ====== TETAPAN: tampal URL Web App Apps Script (/exec) di sini ====== */
var API_URL = "https://script.google.com/macros/s/AKfycbx1VXJc-HK8hlY3P74UPq1phum8q7x5DlOre5WU8nHixfWW075rx4d8klEeh0hyRIMLoQ/exec";
var SALT = "mrsm-arau-aset";

var $ = function (id) { return document.getElementById(id); };
var TOKEN = "", USER = null, VER = "", DB = {aset: [], lupus: [], pm: [], jadual: [], users: [], staf: [], vlan: []};
try { TOKEN = sessionStorage.getItem("tok") || ""; } catch (e) {}
var BULAN = ["Jan - Feb", "Mac - Apr", "Mei - Jun", "Jul - Ogos", "Sep - Okt", "Nov - Dis"];
var CK = {
  pc: ["Keadaan fizikal", "Cuci habuk / kipas", "Boot & sistem operasi", "Kemas kini OS", "Antivirus", "Sambungan rangkaian", "Papan kekunci, tetikus & monitor"],
  lcd: ["Keadaan fizikal", "Cuci penapis (filter)", "Lampu / kecerahan", "Paparan & warna", "Kabel HDMI / VGA", "Alat kawalan jauh"],
  prn: ["Keadaan fizikal", "Cuci dalaman", "Toner / dakwat", "Cetakan ujian", "Sambungan rangkaian / USB"],
  net: ["Keadaan fizikal & LED", "Kabel & penyambung", "Firmware", "Suhu & pengudaraan", "Ujian sambungan"],
  lain: ["Keadaan fizikal", "Fungsi", "Kebersihan"]
};
var CKN = {pc: "Komputer", lcd: "Projektor", prn: "Pencetak", net: "Rangkaian & server", lain: "Lain-lain"};
function grp(j) {
  j = String(j || "").toLowerCase();
  if (/desktop|notebook|tablet|komputer|laptop/.test(j)) return "pc";
  if (/projektor|skrin/.test(j)) return "lcd";
  if (/pencetak|printer/.test(j)) return "prn";
  if (/access|switch|server|firewall|fiber|rak|wireless|router/.test(j)) return "net";
  return "lain";
}

/* ---------- util ---------- */
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]; }); }
function toast(m) { var t = $("toast"); t.textContent = m; t.classList.remove("hide"); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.add("hide"); }, 3500); }
function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
function fd(s) { if (!s) return ""; var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? m[3] + "/" + m[2] + "/" + m[1] : esc(s); }
function rm(n) { return n === "" || n == null || isNaN(Number(n)) ? "" : Number(n).toLocaleString("ms-MY", {minimumFractionDigits: 2, maximumFractionDigits: 2}); }
function kit(s) { var m = /^(\d{4})-(\d{2})/.exec(s || ""); return m ? {y: +m[1], k: Math.floor((+m[2] - 1) / 2) + 1} : null; }
function curKit() { var d = new Date(); return {y: d.getFullYear(), k: Math.floor(d.getMonth() / 2) + 1}; }
function uniq(a) { return Array.from(new Set(a.filter(function (x) { return x !== "" && x != null; }))).sort(function (a, b) { return String(a).localeCompare(String(b), "ms"); }); }
function opts(sel, arr, all, keep) { var v = keep ? sel.value : ""; sel.innerHTML = (all ? '<option value="">' + all + "</option>" : "") + arr.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + "</option>"; }).join(""); if (v && arr.indexOf(v) >= 0) sel.value = v; }
function stTag(s) { return '<span class="tag ' + (s === "Rosak" ? "t-bad" : s === "Lupus" ? "t-mut" : s === "Proses Lupus" ? "t-amb" : "t-ok") + '">' + esc(s || "Aktif") + "</span>"; }
function kpTag(s) { return '<span class="tag ' + (s === "Rosak" ? "t-bad" : s === "Ada masalah" ? "t-amb" : "t-ok") + '">' + esc(s) + "</span>"; }
function tahunList() { var y = new Date().getFullYear(), s = [y, y - 1, y + 1]; DB.pm.forEach(function (p) { if (p.TAHUN) s.push(+p.TAHUN); }); DB.jadual.forEach(function (j) { s.push(+j.TAHUN); }); return uniq(s).sort(function (a, b) { return b - a; }); }
async function sha(s) { var b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(b)).map(function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }

/* ---------- API (JSONP, sama seperti e-Kenderaan) ---------- */
var cbn = 0;
/* fetch tanpa kuki: elak masalah bila banyak akaun Google log masuk dalam pelayar
   (JSONP hantar kuki Google dan Apps Script redirect ke /u/1/ lalu gagal). */
function api(body) {
  if (API_URL.indexOf("PASTE") === 0) return Promise.reject(new Error("Alamat API belum ditetapkan dalam app.js"));
  var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 30000);
  return fetch(API_URL + "?q=" + encodeURIComponent(JSON.stringify(body)), {method: "GET", credentials: "omit", redirect: "follow", cache: "no-store", signal: ctl.signal})
    .then(function (r) { clearTimeout(t); if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
    .then(function (s) { try { return JSON.parse(s); } catch (e) { throw new Error("jawapan bukan JSON"); } })
    .catch(function (e) { clearTimeout(t); return apiJsonp(body).catch(function () { throw new Error(e.name === "AbortError" ? "tiada jawapan" : (e.message || "rangkaian")); }); });
}
function apiJsonp(body) {
  return new Promise(function (res, rej) {
    if (API_URL.indexOf("PASTE") === 0) return rej(new Error("Alamat API belum ditetapkan dalam app.js"));
    var name = "__cb" + Date.now().toString(36) + (cbn++), sc = document.createElement("script"), done = false;
    var t = setTimeout(function () { if (!done) { fin(); rej(new Error("tiada jawapan")); } }, 30000);
    function fin() { done = true; clearTimeout(t); try { delete window[name]; } catch (e) { window[name] = undefined; } if (sc.parentNode) sc.parentNode.removeChild(sc); }
    window[name] = function (j) { if (!done) { fin(); res(j); } };
    sc.onerror = function () { if (!done) { fin(); rej(new Error("rangkaian")); } };
    sc.src = API_URL + "?cb=" + name + "&q=" + encodeURIComponent(JSON.stringify(body));
    document.head.appendChild(sc);
  });
}
async function call(action, data) {
  var j = await api(Object.assign({action: action, token: TOKEN}, data || {}));
  if (j && j.error === "auth") { logout(true); throw new Error("Sesi tamat. Sila log masuk semula."); }
  if (!j || !j.ok) throw new Error((j && (j.msg || j.error)) || "Ralat pelayan");
  return j;
}
async function load(force) {
  var j = await call("all", {ver: force ? "" : VER});
  if (!j.same) { VER = j.ver; DB = Object.assign({aset: [], lupus: [], pm: [], jadual: [], users: [], staf: [], vlan: []}, j.data); USER = j.user || USER; render(); }
}

/* ---------- login ---------- */
var pendPw = null;
$("lgo").onclick = async function () {
  var id = $("lid").value.trim().toLowerCase(), pw = $("lpw").value, e = $("lerr"); e.textContent = "";
  if (!/^[a-z0-9._-]{1,30}$/.test(id) || !pw) { e.textContent = "ID atau kata laluan salah."; return; }
  this.disabled = true;
  try {
    var j = await api({action: "login", id: id, h: await sha(SALT + ":" + id + ":" + pw)});
    if (j && j.ok) {
      TOKEN = j.token; USER = j.user; try { sessionStorage.setItem("tok", TOKEN); } catch (x) {}
      $("lpw").value = "";
      if (USER.mustChange) { pendPw = id; show("vPw"); } else enter();
    } else e.textContent = j && j.error === "locked" ? "Terlalu banyak percubaan. Cuba lagi selepas 10 minit." : j && j.error === "server" ? "Ralat pelayan: " + (j.msg || "") : "ID atau kata laluan salah.";
  } catch (x) { e.textContent = x.message.indexOf("API") >= 0 ? x.message : "Tidak dapat menghubungi pelayan (" + x.message + "). Cuba Ctrl+F5 atau semak sambungan internet."; }
  this.disabled = false;
};
$("lpw").onkeydown = function (ev) { if (ev.key === "Enter") $("lgo").click(); };
$("npok").onclick = async function () {
  var a = $("np1").value, b = $("np2").value, e = $("nperr"); e.textContent = "";
  if (a !== b) { e.textContent = "Kata laluan tidak sama."; return; }
  if (a.length < 10 || !/[a-z]/.test(a) || !/[A-Z]/.test(a) || !/\d/.test(a)) { e.textContent = "Kata laluan terlalu lemah."; return; }
  try { var j = await call("chpw", {h: await sha(SALT + ":" + pendPw + ":" + a)}); USER = j.user; $("np1").value = $("np2").value = ""; enter(); }
  catch (x) { e.textContent = x.message; }
};
function show(id) { ["vLogin", "vPw", "vApp"].forEach(function (v) { $(v).classList.toggle("hide", v !== id); }); $("hout").classList.toggle("hide", id === "vLogin"); }
function enter() { show("vApp"); go("dash"); load(true).catch(function (e) { toast(e.message); }); }
function logout(lost) {
  if (TOKEN && !lost) api({action: "logout", token: TOKEN}).catch(function () {});
  TOKEN = ""; USER = null; VER = ""; P3.ok = false; P3.err = 0; P3.built = ""; P3.tetapan = []; P3.staf = []; P3.nilai = []; P3.edit = null; KL.key = null; KL.dec = {}; KL.loaded = false; KL.rows = []; try { sessionStorage.removeItem("tok"); } catch (e) {}
  show("vLogin"); if (lost) toast("Sesi tamat. Sila log masuk semula.");
}
$("hout").onclick = $("sout").onclick = function () { logout(false); };

var KAT_MAP = {
  "Komputer Desktop":"Komputer", "Notebook":"Komputer", "Tablet":"Komputer",
  "Access Point":"Rangkaian", "Switch":"Rangkaian", "Wireless Controller":"Rangkaian", "Firewall":"Rangkaian", "Router":"Rangkaian",
  "Fiber (FTU/FDC)":"Rangkaian", "Wireless Outdoor (P2P)":"Rangkaian", "SFP Transceiver":"Rangkaian", "UPS":"Rangkaian", "Rak Rangkaian":"Rangkaian",
  "Server":"Server & Storan", "Rak Server":"Server & Storan", "Storan":"Server & Storan",
  "Pencetak":"Pencetak & Pengimbas", "Pengimbas":"Pencetak & Pengimbas",
  "Projektor LCD":"Audio Visual", "Skrin Projektor":"Audio Visual", "Video Conference":"Audio Visual", "Kamera Web":"Audio Visual"
};
var KATS = ["Komputer", "Rangkaian", "Server & Storan", "Pencetak & Pengimbas", "Audio Visual", "Lain-lain"];
function kat(a) { return a.KATEGORI || KAT_MAP[String(a.JENIS || "").trim()] || "Lain-lain"; }

/* ---------- navigasi ---------- */
var VIEW = "dash";
function go(v) {
  VIEW = v;
  ["dash", "aset", "pm", "ip", "lupus", "lap", "p3p", "sku", "kl", "usr"].forEach(function (x) { $("v-" + x).classList.toggle("hide", x !== v); });
  $("nav").querySelectorAll("a").forEach(function (a) { a.classList.toggle("on", a.dataset.v === v); });
  var on = $("nav").querySelector('a[data-v="' + v + '"]'), g = on && on.closest(".grp"); if (g) g.classList.remove("shut");
  if (window.innerWidth < 900) $("nav").querySelectorAll(".grp").forEach(function (x) { if (x !== g) x.classList.add("shut"); });
  render();
}
$("nav").onclick = function (e) { var h = e.target.closest(".grp>b"); if (h) { h.parentNode.classList.toggle("shut"); return; } var a = e.target.closest("a"); if (a) go(a.dataset.v); };
document.addEventListener("visibilitychange", function () { if (!document.hidden && TOKEN && USER && !USER.mustChange) load(false).catch(function () {}); });

function render() {
  if (!USER) return;
  $("navMyp").classList.toggle("hide", USER.peranan !== "pentadbir"); $("navAdm").classList.toggle("hide", USER.peranan !== "pentadbir");
  var J = uniq(DB.aset.map(function (a) { return a.JENIS; })), L = uniq(DB.aset.map(function (a) { return a.LOKASI; }));
  var ak = $("ak").value; opts($("ak"), KATS.filter(function (k) { return DB.aset.some(function (a) { return kat(a) === k; }); }), "Semua kategori", 1);
  opts($("aj"), ak ? uniq(DB.aset.filter(function (a) { return kat(a) === $("ak").value; }).map(function (a) { return a.JENIS; })) : J, "Semua jenis", 1); opts($("al"), L, "Semua lokasi", 1); opts($("r1L"), L, "Semua lokasi", 1);
  $("lJ").innerHTML = J.map(function (x) { return '<option value="' + esc(x) + '">'; }).join("");
  $("lL").innerHTML = L.map(function (x) { return '<option value="' + esc(x) + '">'; }).join("");
  var Y = tahunList();
  ["jY", "rY", "r3Y", "r4Y", "r5Y"].forEach(function (id) { var s = $(id), v = s.value; opts(s, Y.map(String)); s.value = v || String(curKit().y); });
  var LY = uniq(DB.lupus.map(function (l) { return (l.TARIKH_LUPUS || "").slice(0, 4); })).reverse();
  opts($("ly"), LY, "Semua tahun", 1); opts($("r6Y"), LY, "Semua tahun", 1);
  if (!$("rK").options.length) { $("rK").innerHTML = '<option value="">Semua kitaran</option>' + BULAN.map(function (b, i) { return '<option value="' + (i + 1) + '">Kitaran ' + (i + 1) + " (" + b + ")</option>"; }).join(""); $("r3K").innerHTML = BULAN.map(function (b, i) { return '<option value="' + (i + 1) + '">Kitaran ' + (i + 1) + " (" + b + ")</option>"; }).join(""); $("r3K").value = String(curKit().k); }
  if (VIEW === "dash") rDash();
  if (VIEW === "aset") rAset();
  if (VIEW === "pm") rPM();
  if (VIEW === "ip") rIP();
  if (VIEW === "lupus") rLupus();
  if (VIEW === "usr") rUsr();
  if (VIEW === "kl") rKl();
  if (VIEW === "p3p") rP3p();
}

/* ---------- PM helpers ---------- */
var lastPM = {};
function idxPM() { lastPM = {}; DB.pm.forEach(function (p) { var o = lastPM[p.ID_ASET]; if (!o || p.TARIKH > o.TARIKH) lastPM[p.ID_ASET] = p; }); }
function pmIn(y, k) { var s = {}; DB.pm.forEach(function (p) { if (+p.TAHUN === y && (!k || +p.KITARAN === k)) s[p.ID_ASET] = p; }); return s; }
function jadual(y) { var r = []; for (var k = 1; k <= 6; k++) { var j = DB.jadual.find(function (x) { return +x.TAHUN === y && +x.KITARAN === k; }) || {}; r.push({k: k, BULAN: j.BULAN || BULAN[k - 1], LOKASI: j.LOKASI || "", CATATAN: j.CATATAN || ""}); } return r; }
function splitL(s) { return String(s || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean); }
function inLok(a, l) { return String(a.LOKASI || "").toLowerCase() === l.toLowerCase(); }

/* ---------- papan pemuka ---------- */
function rDash() {
  idxPM();
  var A = DB.aset, c = curKit(), pk = pmIn(c.y, c.k), py = pmIn(c.y);
  $("wel").textContent = "Selamat datang, " + (USER.nama || USER.id);
  var nilai = A.reduce(function (s, a) { return s + (Number(a.HARGA) || 0); }, 0);
  $("stats").innerHTML = [["Aset aktif", A.filter(function (a) { return a.STATUS !== "Rosak" && a.STATUS !== "Proses Lupus"; }).length, "var(--ac)"], ["Aset rosak", A.filter(function (a) { return a.STATUS === "Rosak"; }).length, "#d9534f"], ["Proses lupus", A.filter(function (a) { return a.STATUS === "Proses Lupus"; }).length, "#e0a23a"], ["Telah dilupus", DB.lupus.length, "#7c8a80"], ["Aset di-PM tahun " + c.y, Object.keys(py).length, "#3b82c4"], ["Nilai perolehan (RM)", Math.round(nilai).toLocaleString("ms-MY"), "#f5b335"]]
    .map(function (x) { return '<div class="st" style="--c:' + x[2] + '"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>"; }).join("");
  var j = jadual(c.y)[c.k - 1], L = splitL(j.LOKASI);
  $("kitT").textContent = "Kitaran PM semasa: Kitaran " + c.k + " (" + j.BULAN + " " + c.y + ")";
  if (!L.length) $("kitB").innerHTML = '<p class="small">Lokasi untuk kitaran ini belum ditetapkan. Isi dalam menu Senggaraan (PM) &gt; Jadual PM tahunan.</p>' + (Object.keys(pk).length ? '<p class="small">' + Object.keys(pk).length + " aset sudah di-PM dalam kitaran ini.</p>" : "");
  else $("kitB").innerHTML = L.map(function (l) { var as = A.filter(function (a) { return inLok(a, l); }), d = as.filter(function (a) { return pk[a.ID]; }).length; return hb(l, d, as.length, d + "/" + as.length + " siap"); }).join("");
  var bj = {}; A.forEach(function (a) { var k = kat(a); bj[k] = (bj[k] || 0) + 1; });
  var mx = Math.max.apply(null, Object.values(bj).concat(1));
  $("byJ").innerHTML = Object.keys(bj).sort(function (a, b) { return bj[b] - bj[a]; }).map(function (k) { return hb(k, bj[k], mx, bj[k]); }).join("");
  var bl = {}; A.forEach(function (a) { if (a.LOKASI) bl[a.LOKASI] = (bl[a.LOKASI] || 0) + 1; });
  var ks = Object.keys(bl).sort(function (a, b) { return bl[b] - bl[a]; }).slice(0, 10), ml = bl[ks[0]] || 1;
  $("byL").innerHTML = ks.map(function (k) { return hb(k, bl[k], ml, bl[k]); }).join("");
  var now = new Date(), lim = new Date(now.getTime() + 90 * 864e5), tn = today(), tl = lim.toISOString().slice(0, 10);
  var w = A.filter(function (a) { return a.TAMAT_JAMINAN && a.TAMAT_JAMINAN >= tn && a.TAMAT_JAMINAN <= tl; });
  $("warr").innerHTML = w.length ? w.map(function (a) { return esc(a.JENIS + " " + a.JENAMA_MODEL + " (" + (a.NO_SIRI || a.ID) + ") di " + (a.LOKASI || "-")) + " tamat " + fd(a.TAMAT_JAMINAN); }).join("<br>") : "Tiada.";
}
function hb(t, v, m, lbl) { return '<div class="hb"><div class="t"><span>' + esc(t) + "</span><b>" + esc(lbl) + '</b></div><div class="tr"><i style="width:' + Math.round(100 * v / (m || 1)) + '%"></i></div></div>'; }

/* ---------- senarai aset ---------- */
var aLim = 100;
function aFilter() {
  var q = $("aq").value.trim().toLowerCase(), k = $("ak").value, j = $("aj").value, l = $("al").value, s = $("as").value;
  return DB.aset.filter(function (a) {
    if (k && kat(a) !== k) return false; if (j && a.JENIS !== j) return false; if (l && a.LOKASI !== l) return false; if (s && (a.STATUS || "Aktif") !== s) return false;
    if (!q) return true;
    return [a.ID, a.NO_SIRI, a.NO_HARTA, a.JENAMA_MODEL, a.LOKASI, a.PENGGUNA, a.NO_GAJI, a.NO_SIRI_MONITOR, a.CATATAN, a.HOSTNAME, a.ALAMAT_IP, a.MAC].join(" ").toLowerCase().indexOf(q) >= 0;
  });
}
function rAset() {
  idxPM();
  var R = aFilter();
  $("aCnt").textContent = R.length + " aset";
  $("aBody").innerHTML = R.slice(0, aLim).map(function (a) {
    var p = lastPM[a.ID];
    return '<tr class="ck" data-id="' + esc(a.ID) + '"><td>' + esc(a.ID) + "</td><td>" + esc(a.JENIS) + "</td><td>" + esc(a.JENAMA_MODEL) + (a.ALAMAT_IP ? '<div class="small">IP ' + esc(a.ALAMAT_IP) + "</div>" : "") + "</td><td>" + esc(a.NO_SIRI) + "</td><td>" + esc(a.NO_HARTA) + "</td><td>" + esc(a.LOKASI) + (a.PENGGUNA ? '<div class="small">' + esc(a.PENGGUNA) + "</div>" : "") + "</td><td>" + (p ? fd(p.TARIKH) : '<span class="small">-</span>') + "</td><td>" + stTag(a.STATUS) + "</td></tr>";
  }).join("") || '<tr><td colspan="8" class="small">Tiada aset.</td></tr>';
  $("aMore").classList.toggle("hide", R.length <= aLim);
}
["aq", "aj", "al", "as"].forEach(function (id) { $(id)[id === "aq" ? "oninput" : "onchange"] = function () { aLim = 100; rAset(); }; });
$("ak").onchange = function () { aLim = 100; $("aj").value = ""; render(); };
$("aMore").onclick = function () { aLim += 200; rAset(); };
$("aBody").onclick = function (e) { var tr = e.target.closest("tr[data-id]"); if (tr) openAset(tr.dataset.id); };
$("aAdd").onclick = function () { openAset(null); };
document.querySelectorAll("[data-close]").forEach(function (b) { b.onclick = function () { $(b.dataset.close).classList.add("hide"); }; });

var F = ["JENIS", "JENAMA_MODEL", "NO_SIRI", "NO_HARTA", "MODEL_MONITOR", "NO_SIRI_MONITOR", "LOKASI", "PENGGUNA", "NO_GAJI", "PEROLEHAN", "RUJUKAN_PEROLEHAN", "TARIKH_BELI", "TAMAT_JAMINAN", "HARGA", "PEMBEKAL", "STATUS", "CATATAN", "HOSTNAME", "ALAMAT_IP", "MAC", "KATEGORI"];
function normN(s) { return String(s || "").toUpperCase().replace(/\b(BINTI|BIN|BT|B|A\/L|A\/P)\b/g, " ").replace(/[^A-Z@ ]/g, " ").replace(/\s+/g, " ").trim(); }
function cariStaf(v, gaji) {
  var S = DB.staf || [], g = String(gaji || "").trim(), d = String(v || "").replace(/\D/g, "");
  return (g && S.find(function (s) { return String(s.NO_GAJI) === g; })) || (d.length >= 4 && d === String(v).trim() && S.find(function (s) { return String(s.NO_GAJI) === d; })) || (v && S.find(function (s) { return normN(s.NAMA) === normN(v); })) || null;
}
function stafMsg() {
  if ((DB.staf || []).length) return "Tiada dalam rekod staf (disimpan sebagai teks).";
  if (DB.stafErr === undefined) return "Rekod staf belum dimuatkan: Apps Script belum dikemaskini (Deploy > New version).";
  return "Rekod staf gagal dibaca" + (DB.stafErr ? ": " + DB.stafErr : "") + ". Jalankan setup dalam Apps Script dan tekan Allow.";
}
function stafInfo(e) {
  var v = $("fPENGGUNA").value.trim(), s = cariStaf(v, "");
  if (s) { if ((!e || e.type !== "input") && $("fPENGGUNA").value !== s.NAMA) $("fPENGGUNA").value = s.NAMA; $("fNO_GAJI").value = s.NO_GAJI; $("fStaf").innerHTML = '<span class="tag t-ok">Staf</span> ' + esc([s.JAWATAN, s.JABATAN, "No. gaji " + s.NO_GAJI].filter(Boolean).join(" · ")); }
  else { $("fNO_GAJI").value = ""; $("fStaf").textContent = v ? stafMsg() : ""; }
}
var sugI = -1, sugL = [];
function sugShow() {
  var q = normN($("fPENGGUNA").value), d = $("fPENGGUNA").value.replace(/\D/g, ""), w = q.split(" ").filter(Boolean), box = $("fSug");
  sugL = (!w.length && !d) ? [] : (DB.staf || []).filter(function (s) { var n = normN(s.NAMA); return (w.length && w.every(function (x) { return n.indexOf(x) >= 0; })) || (d.length >= 3 && String(s.NO_GAJI).indexOf(d) === 0); }).slice(0, 10);
  sugI = -1;
  if (!sugL.length || (sugL.length === 1 && sugL[0].NAMA === $("fPENGGUNA").value)) { box.classList.add("hide"); return; }
  box.innerHTML = sugL.map(function (s, i) { return '<div data-i="' + i + '">' + esc((s.GELARAN ? s.GELARAN + " " : "") + s.NAMA) + "<small>" + esc([s.JAWATAN, s.JABATAN, s.NO_GAJI].filter(Boolean).join(" · ")) + "</small></div>"; }).join("");
  box.classList.remove("hide");
}
function sugPick(i) { var s = sugL[i]; if (!s) return; $("fPENGGUNA").value = s.NAMA; $("fSug").classList.add("hide"); stafInfo(); }
$("fPENGGUNA").oninput = function (e) { stafInfo(e); sugShow(); };
$("fPENGGUNA").onchange = stafInfo;
$("fPENGGUNA").onfocus = sugShow;
$("fPENGGUNA").onblur = function () { setTimeout(function () { $("fSug").classList.add("hide"); }, 150); };
$("fPENGGUNA").onkeydown = function (e) {
  var box = $("fSug"); if (box.classList.contains("hide")) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sugI = (sugI + (e.key === "ArrowDown" ? 1 : -1) + sugL.length) % sugL.length; [].forEach.call(box.children, function (c, i) { c.classList.toggle("on", i === sugI); }); }
  else if (e.key === "Enter") { e.preventDefault(); sugPick(sugI < 0 ? 0 : sugI); }
  else if (e.key === "Escape") box.classList.add("hide");
};
$("fSug").onmousedown = function (e) { var t = e.target.closest("[data-i]"); if (t) { e.preventDefault(); sugPick(+t.dataset.i); } };
var curA = null;
function openAset(id) {
  curA = id ? DB.aset.find(function (a) { return a.ID === id; }) : null;
  $("dAh").textContent = curA ? curA.ID + " · " + (curA.JENIS || "") : "Tambah Aset";
  F.forEach(function (k) { $("f" + k).value = curA ? (curA[k] == null ? "" : curA[k]) : k === "PEROLEHAN" ? "Beli" : k === "STATUS" ? "Aktif" : ""; });
  $("dAv").innerHTML = curA ? '<p class="small">Dikemaskini ' + fd(curA.TARIKH_KEMASKINI) + " oleh " + esc(curA.DIKEMASKINI_OLEH || "-") + "</p>" : "";
  $("fMsg").textContent = ""; stafInfo();
  ["fPM", "fLupus", "dAh2"].forEach(function (x) { $(x).classList.toggle("hide", !curA); });
  if (curA) {
    var H = DB.pm.filter(function (p) { return p.ID_ASET === curA.ID; }).sort(function (a, b) { return a.TARIKH < b.TARIKH ? 1 : -1; });
    $("dAhist").innerHTML = H.map(function (p) { return "<tr><td>" + fd(p.TARIKH) + "</td><td>" + esc(p.JENIS_KERJA) + "</td><td>" + kpTag(p.KEPUTUSAN) + '</td><td class="small">' + esc(p.SEMAKAN) + "</td><td>" + esc([p.TINDAKAN, p.CATATAN].filter(Boolean).join(" · ")) + (p.JURUTEKNIK ? '<div class="small">' + esc(p.JURUTEKNIK) + "</div>" : "") + "</td><td>" + rm(p.KOS) + "</td></tr>"; }).join("") || '<tr><td colspan="6" class="small">Belum ada rekod.</td></tr>';
  }
  $("dA").classList.remove("hide"); $("dA").scrollTop = 0;
}
$("fSave").onclick = async function () {
  var d = {}; F.forEach(function (k) { d[k] = $("f" + k).value.trim(); });
  if (!d.JENIS) { $("fMsg").textContent = "Jenis aset wajib diisi."; return; }
  if (curA) d.ID = curA.ID;
  this.disabled = true; $("fMsg").textContent = "";
  try {
    var j = await call("saveAset", {data: d});
    if (j.row && j.row.ID) {
      var ix = DB.aset.findIndex(function (a) { return a.ID === j.row.ID; });
      if (ix >= 0) DB.aset[ix] = j.row; else DB.aset.push(j.row);
      if (j.ver) VER = j.ver; render();
    } else await load(true);
    toast("Aset " + j.id + " disimpan."); openAset(j.id);
  }
  catch (e) { $("fMsg").textContent = e.message; }
  this.disabled = false;
};
$("fLupus").onclick = function () { lupusIds = [curA.ID]; $("dLi").textContent = curA.ID + " · " + curA.JENIS + " " + (curA.JENAMA_MODEL || "") + " · No siri " + (curA.NO_SIRI || "-"); $("lT").value = today(); $("lS").value = "Rosak tidak boleh dibaiki"; $("lS2").value = ""; $("lS2").classList.add("hide"); $("lR").value = ""; $("lMsg").textContent = ""; $("dL").classList.remove("hide"); };
$("fPM").onclick = function () { openPM1(curA); };


/* ---------- rangkaian & IP ---------- */
function ipN(s) { var m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(String(s || "").trim()); return m ? ((+m[1] * 256 + +m[2]) * 256 + +m[3]) * 256 + +m[4] : -1; }
function maskB(m) { var x = /\/(\d+)/.exec(String(m || "")); if (x) return +x[1]; var n = ipN(String(m || "").split(" ")[0]); if (n < 0) return -1; var b = 0; while (b < 32 && (n & (0x80000000 >>> b)) >>> 0) b++; return b; }
function vlanOf(ip) {
  var n = ipN(ip); if (n < 0) return null;
  return (DB.vlan || []).find(function (v) { var s = ipN(v.SUBNET), b = maskB(v.MASK); if (s < 0 || b < 0) return false; var sz = Math.pow(2, 32 - b); return n >= s && n < s + sz; }) || null;
}
function vLbl(v) { return v ? "VLAN " + v.VLAN_ID + " " + v.NAMA : "Luar skim VLAN"; }
function ipList() { return DB.aset.filter(function (a) { return a.ALAMAT_IP; }).sort(function (a, b) { return ipN(a.ALAMAT_IP) - ipN(b.ALAMAT_IP); }); }
function ipDup() { var c = {}; DB.aset.forEach(function (a) { if (a.ALAMAT_IP) c[a.ALAMAT_IP] = (c[a.ALAMAT_IP] || 0) + 1; }); return c; }
var iLim = 150;
function iFilter() {
  var q = $("iq").value.trim().toLowerCase(), v = $("iv").value, j = $("ij").value;
  return ipList().filter(function (a) {
    if (j && a.JENIS !== j) return false;
    if (v && vLbl(vlanOf(a.ALAMAT_IP)) !== v) return false;
    return !q || [a.ALAMAT_IP, a.HOSTNAME, a.MAC, a.LOKASI, a.NO_SIRI, a.JENAMA_MODEL, a.CATATAN, a.ID].join(" ").toLowerCase().indexOf(q) >= 0;
  });
}
function rIP() {
  var L = ipList(), cnt = {};
  L.forEach(function (a) { var k = vLbl(vlanOf(a.ALAMAT_IP)); cnt[k] = (cnt[k] || 0) + 1; });
  $("vBody").innerHTML = (DB.vlan || []).map(function (v) { return "<tr><td>" + esc(v.VLAN_ID) + "</td><td>" + esc(v.NAMA) + "</td><td>" + esc(v.SUBNET) + "</td><td>" + esc(v.JULAT_IP) + "</td><td>" + esc(v.MASK) + "</td><td>" + esc(v.GATEWAY) + "</td><td>" + (cnt[vLbl(v)] || 0) + "</td></tr>"; }).join("") || '<tr><td colspan="7" class="small">Tiada rekod VLAN. Isi tab VLAN dalam Google Sheet.</td></tr>';
  var vs = (DB.vlan || []).map(vLbl).filter(function (k) { return cnt[k]; }); if (cnt["Luar skim VLAN"]) vs.push("Luar skim VLAN");
  var keep = $("iv").value, keepJ = $("ij").value;
  opts($("iv"), vs, "Semua subnet", 1); $("iv").value = keep;
  opts($("ij"), uniq(L.map(function (a) { return a.JENIS; })), "Semua jenis", 1); $("ij").value = keepJ;
  var R = iFilter(), D = ipDup();
  $("iCnt").textContent = R.length + " alamat IP" + (Object.keys(D).some(function (k) { return D[k] > 1; }) ? " · ada IP berganda (merah)" : "");
  $("iBody").innerHTML = R.slice(0, iLim).map(function (a) {
    return '<tr class="ck" data-id="' + esc(a.ID) + '"' + (D[a.ALAMAT_IP] > 1 ? ' style="background:#fde8e8"' : "") + "><td><b>" + esc(a.ALAMAT_IP) + "</b></td><td>" + esc(a.HOSTNAME) + "</td><td>" + esc(a.MAC) + "</td><td>" + esc(a.JENIS) + '<div class="small">' + esc(a.JENAMA_MODEL) + "</div></td><td>" + esc(a.NO_SIRI) + "</td><td>" + esc(a.LOKASI) + "</td></tr>";
  }).join("") || '<tr><td colspan="6" class="small">Tiada aset dengan alamat IP.</td></tr>';
  $("iMore").classList.toggle("hide", R.length <= iLim);
}
["iq", "iv", "ij"].forEach(function (id) { $(id)[id === "iq" ? "oninput" : "onchange"] = function () { iLim = 150; rIP(); }; });
$("iMore").onclick = function () { iLim += 300; rIP(); };
$("iBody").onclick = function (e) { var tr = e.target.closest("tr[data-id]"); if (tr) openAset(tr.dataset.id); };
$("iPrn").onclick = function () { doPrint("ipF"); };
$("iXls").onclick = function () { doXls("ipF"); };


/* ---------- peti kata laluan (enkripsi dalam pelayar) ---------- */
var KL = {key: null, salt: "", check: "", rows: [], dec: {}, loaded: false, t: null, edit: null, pending: [], hint: ""};
var KL_ITER = 310000, KL_CHECK = "e-aset-mrsm-arau-ok";
function b64(u8) { var s = ""; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }
function unb64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function klKey(pw, saltB64) {
  var base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name: "PBKDF2", salt: unb64(saltB64), iterations: KL_ITER, hash: "SHA-256"}, base, {name: "AES-GCM", length: 256}, false, ["encrypt", "decrypt"]);
}
async function klEnc(key, obj) {
  var iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({name: "AES-GCM", iv: iv}, key, new TextEncoder().encode(JSON.stringify(obj))));
  var out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return b64(out);
}
async function klDec(key, s) { var u = unb64(s); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: u.slice(0, 12)}, key, u.slice(12)))); }
function klTouch() { clearTimeout(KL.t); KL.t = setTimeout(function () { klLock(); toast("Peti kata laluan dikunci (tiada aktiviti 10 minit)."); }, 600000); }
function klLock() { KL.key = null; KL.dec = {}; clearTimeout(KL.t); if (VIEW === "kl") rKl(); }
async function klFetch() { var j = await call("vault"); KL.salt = j.salt; KL.check = j.check; KL.rows = j.rows || []; KL.pending = j.pending || []; KL.hint = j.hint || ""; KL.loaded = true; }
async function rKl() {
  if (!USER || USER.peranan !== "pentadbir") return;
  if (!KL.loaded) { $("klMsg").textContent = "Memuatkan..."; try { await klFetch(); $("klMsg").textContent = ""; } catch (e) { $("klMsg").textContent = e.message; return; } }
  var first = !KL.salt;
  $("klLock").classList.toggle("hide", !!KL.key); $("klBody").classList.toggle("hide", !KL.key);
  if (!KL.key) {
    $("klLockT").textContent = first ? "Tetapkan kata laluan induk" : "Buka peti kata laluan";
    $("klLockP").innerHTML = first ? "Kata laluan induk ini digunakan untuk mengenkrip semua kata laluan dalam pelayar. Ia <b>tidak disimpan di mana-mana</b>. Ia berbeza dengan kata laluan log masuk admin: kata laluan admin boleh di-reset, tetapi jika kata laluan induk terlupa, semua rekod dalam peti ini <b>tidak boleh dipulihkan</b>. Gunakan sekurang-kurangnya 10 aksara." : "Masukkan kata laluan induk. Semua kata laluan dienkrip dalam pelayar ini. Google Sheet hanya simpan teks yang telah dienkrip.";
    $("klM2w").classList.toggle("hide", !first); $("klHw").classList.toggle("hide", !first);
    $("klHint").classList.toggle("hide", first || !KL.hint); $("klHint").textContent = "Petunjuk: " + KL.hint; $("klOpen").textContent = first ? "Tetapkan & buka" : "Buka";
    return;
  }
  klTouch();
  var K = uniq(KL.rows.map(function (r) { return r.KATEGORI; }));
  opts($("klk"), K, "Semua kategori", 1);
  $("lKl").innerHTML = K.map(function (x) { return '<option value="' + esc(x) + '">'; }).join("");
  var q = $("klq").value.trim().toLowerCase(), k = $("klk").value;
  var R = KL.rows.filter(function (r) { var d = KL.dec[r.ID] || {}; return (!k || r.KATEGORI === k) && (!q || [r.ITEM, r.KATEGORI, r.IP_URL, d.u, d.n].join(" ").toLowerCase().indexOf(q) >= 0); })
    .sort(function (a, b) { return (String(a.KATEGORI) + a.ITEM).localeCompare(String(b.KATEGORI) + b.ITEM); });
  $("klCnt").textContent = R.length + " rekod";
  var lastK = null;
  $("klT").innerHTML = R.map(function (r) {
    var d = KL.dec[r.ID] || {}, hd = "";
    if (r.KATEGORI !== lastK) { lastK = r.KATEGORI; hd = '<tr><td colspan="6" style="background:#f1f5f2;font-weight:700">' + esc(r.KATEGORI || "Lain-lain") + "</td></tr>"; }
    return hd + '<tr data-id="' + esc(r.ID) + '"><td><b>' + esc(r.ITEM) + "</b>" + (d.err ? '<div class="small" style="color:#c00">Gagal nyahsulit</div>' : "") + "</td><td>" + esc(r.IP_URL) + '</td><td>' + esc(d.u) + (d.u ? ' <button class="b2" data-c="u" style="padding:2px 8px">Salin</button>' : "") +
      '</td><td><span class="pw" style="font-family:monospace">' + (d.p ? "••••••••" : "") + "</span>" + (d.p ? ' <button class="b2" data-s="1" style="padding:2px 8px">Tunjuk</button> <button class="b2" data-c="p" style="padding:2px 8px">Salin</button>' : "") +
      '</td><td class="small">' + esc(d.n) + '</td><td><button class="b2" data-e="1" style="padding:2px 8px">Ubah</button></td></tr>';
  }).join("") || '<tr><td colspan="6" class="small">Tiada rekod.</td></tr>';
}
$("klOpen").onclick = async function () {
  var p1 = $("klM1").value, m = $("klMsg"), btn = this; m.textContent = "";
  if (!p1) return;
  btn.disabled = true;
  try {
    if (!KL.salt) {
      if (p1.length < 10) throw new Error("Kata laluan induk sekurang-kurangnya 10 aksara.");
      if (p1 !== $("klM2").value) throw new Error("Kata laluan induk tidak sama.");
      var hint = $("klH").value.trim(); hintOk(hint, p1);
      var salt = b64(crypto.getRandomValues(new Uint8Array(16))), key = await klKey(p1, salt), check = await klEnc(key, KL_CHECK);
      await call("vaultInit", {salt: salt, check: check, hint: hint}); KL.hint = hint; KL.salt = salt; KL.check = check; KL.key = key;
    } else {
      m.textContent = "Membuka...";
      var k2 = await klKey(p1, KL.salt);
      try { if (await klDec(k2, KL.check) !== KL_CHECK) throw 0; } catch (e) { throw new Error("Kata laluan induk salah."); }
      KL.key = k2;
    }
    await klFetch(); await klDecAll();
    if (KL.pending.length) {
      m.textContent = "Mengenkrip " + KL.pending.length + " rekod baharu...";
      var rows = [], plain = [];
      for (var i = 0; i < KL.pending.length; i++) { var x = KL.pending[i], pl = {u: x.u, p: x.p, n: x.n}; rows.push({ITEM: x.ITEM, KATEGORI: x.KATEGORI, IP_URL: x.IP_URL, DATA: await klEnc(KL.key, pl)}); plain.push(pl); }
      klMerge(await klSaveRows(rows), plain); await call("vaultClearImport"); toast(rows.length + " rekod dienkrip dan disimpan."); KL.pending = [];
    }
    $("klM1").value = ""; $("klM2").value = ""; m.textContent = "";
  } catch (e) { m.textContent = e.message; }
  btn.disabled = false; rKl();
};
$("klM1").onkeydown = function (e) { if (e.key === "Enter") $("klOpen").click(); };
async function klDecAll() { KL.dec = {}; for (var i = 0; i < KL.rows.length; i++) { var r = KL.rows[i]; try { KL.dec[r.ID] = await klDec(KL.key, r.DATA); } catch (e) { KL.dec[r.ID] = {err: 1}; } } }
$("klLockB").onclick = klLock;
function hintOk(h, pw) { var a = h.toLowerCase().replace(/\s/g, ""), b = pw.toLowerCase(); if (h && (a.indexOf(b) >= 0 || (b.length >= 4 && a.indexOf(b.slice(0, Math.ceil(b.length * 0.6))) >= 0))) throw new Error("Petunjuk terlalu hampir dengan kata laluan induk. Tulis sesuatu yang cuma hang faham."); }
$("klHintB").onclick = async function () {
  var h = prompt("Petunjuk kata laluan induk (jangan tulis kata laluan itu sendiri):", KL.hint); if (h === null) return;
  if (!KL.key) return; h = h.trim();
  try { await call("vaultHint", {hint: h}); KL.hint = h; toast("Petunjuk disimpan."); } catch (e) { toast(e.message); }
};
["klq", "klk"].forEach(function (id) { $(id)[id === "klq" ? "oninput" : "onchange"] = rKl; });
function klPanel(id) { ["klF", "klI", "klR"].forEach(function (x) { $(x).classList.toggle("hide", x !== id); }); }
function klOpenF(r) {
  KL.edit = r || null; var d = r ? KL.dec[r.ID] || {} : {};
  $("klFh").textContent = r ? "Ubah: " + r.ITEM : "Tambah";
  $("kItem").value = r ? r.ITEM : ""; $("kKat").value = r ? r.KATEGORI : ""; $("kIp").value = r ? r.IP_URL : "";
  $("kUser").value = d.u || ""; $("kPass").value = d.p || ""; $("kNote").value = d.n || ""; $("kMsg").textContent = "";
  $("kDel").classList.toggle("hide", !r); klPanel("klF"); $("kItem").focus();
}
$("klAdd").onclick = function () { klOpenF(null); };
$("kCan").onclick = $("kImpCan").onclick = $("kRCan").onclick = function () { klPanel(null); };
async function klSaveRows(list) {
  var out = [];
  for (var i = 0; i < list.length; i += 4) { var j = await call("vaultSave", {rows: list.slice(i, i + 4)}); out = out.concat(j.rows); }
  return out;
}
function klMerge(saved, plain) {
  saved.forEach(function (r, i) { var ix = KL.rows.findIndex(function (x) { return x.ID === r.ID; }); if (ix >= 0) KL.rows[ix] = r; else KL.rows.push(r); KL.dec[r.ID] = plain[i]; });
}
$("kSave").onclick = async function () {
  if (!KL.key) return;
  var item = $("kItem").value.trim(); if (!item) { $("kMsg").textContent = "Nama item wajib diisi."; return; }
  var plain = {u: $("kUser").value, p: $("kPass").value, n: $("kNote").value.trim()};
  this.disabled = true;
  try {
    var row = {ID: KL.edit ? KL.edit.ID : "", ITEM: item, KATEGORI: $("kKat").value.trim(), IP_URL: $("kIp").value.trim(), DATA: await klEnc(KL.key, plain)};
    klMerge(await klSaveRows([row]), [plain]); klPanel(null); toast("Disimpan."); rKl();
  } catch (e) { $("kMsg").textContent = e.message; }
  this.disabled = false;
};
$("kDel").onclick = async function () {
  if (!KL.edit || !confirm("Padam rekod " + KL.edit.ITEM + "?")) return;
  try { await call("vaultDel", {id: KL.edit.ID}); KL.rows = KL.rows.filter(function (r) { return r.ID !== KL.edit.ID; }); klPanel(null); rKl(); }
  catch (e) { $("kMsg").textContent = e.message; }
};
$("klImp").onclick = function () { $("kImpT").value = ""; $("kImpMsg").textContent = ""; klPanel("klI"); };
$("kImpGo").onclick = async function () {
  var lines = $("kImpT").value.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l && l.charAt(0) !== "#"; });
  if (!lines.length) return;
  var m = $("kImpMsg"), rows = [], plain = [], btn = this; btn.disabled = true;
  try {
    for (var i = 0; i < lines.length; i++) {
      var c = lines[i].split(lines[i].indexOf("\t") >= 0 ? "\t" : "|").map(function (x) { return x.trim(); });
      if (!c[0]) throw new Error("Baris " + (i + 1) + ": item kosong.");
      var pl = {u: c[3] || "", p: c[4] || "", n: c.slice(5).join(" | ")};
      rows.push({ITEM: c[0], KATEGORI: c[1] || "", IP_URL: c[2] || "", DATA: await klEnc(KL.key, pl)}); plain.push(pl);
    }
    m.textContent = "Menyimpan " + rows.length + " rekod...";
    klMerge(await klSaveRows(rows), plain); $("kImpT").value = ""; klPanel(null); toast(rows.length + " rekod diimport."); rKl();
  } catch (e) { m.textContent = e.message; }
  btn.disabled = false;
};
$("klRekey").onclick = function () { $("kR1").value = $("kR2").value = ""; $("kRH").value = KL.hint; $("kRMsg").textContent = ""; klPanel("klR"); };
$("kRGo").onclick = async function () {
  var p1 = $("kR1").value, m = $("kRMsg"), btn = this;
  if (p1.length < 10) { m.textContent = "Sekurang-kurangnya 10 aksara."; return; }
  if (p1 !== $("kR2").value) { m.textContent = "Kata laluan induk tidak sama."; return; }
  if (KL.rows.some(function (r) { return (KL.dec[r.ID] || {}).err; })) { m.textContent = "Ada rekod yang gagal dinyahsulit. Betulkan dulu."; return; }
  var nh = $("kRH").value.trim(); try { hintOk(nh, p1); } catch (e) { m.textContent = e.message; return; }
  btn.disabled = true;
  try {
    var salt = b64(crypto.getRandomValues(new Uint8Array(16))), key = await klKey(p1, salt), st = [];
    for (var i = 0; i < KL.rows.length; i++) st.push({ID: KL.rows[i].ID, DATA: await klEnc(key, KL.dec[KL.rows[i].ID])});
    for (var j = 0; j < st.length; j += 4) { m.textContent = "Mengenkrip semula " + Math.min(j + 4, st.length) + "/" + st.length + "..."; await call("vaultStage", {rows: st.slice(j, j + 4)}); }
    var check = await klEnc(key, KL_CHECK);
    await call("vaultCommit", {salt: salt, check: check, hint: nh}); KL.hint = nh;
    KL.key = key; KL.salt = salt; KL.check = check; await klFetch(); await klDecAll(); klPanel(null); toast("Kata laluan induk ditukar."); rKl();
  } catch (e) { m.textContent = e.message; }
  btn.disabled = false;
};
function klCopy(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Disalin. Papan klip dikosongkan dalam 30 saat."); setTimeout(function () { navigator.clipboard.writeText("").catch(function () {}); }, 30000); }, function () { prompt("Salin:", t); }); }
$("klT").onclick = function (e) {
  var tr = e.target.closest("tr[data-id]"); if (!tr) return; klTouch();
  var r = KL.rows.find(function (x) { return x.ID === tr.dataset.id; }), d = KL.dec[r.ID] || {}, b = e.target.closest("button"); if (!b) return;
  if (b.dataset.c) klCopy(b.dataset.c === "u" ? d.u : d.p);
  else if (b.dataset.s) { var s = tr.querySelector(".pw"), on = b.textContent === "Tunjuk"; s.textContent = on ? d.p : "••••••••"; b.textContent = on ? "Sorok" : "Tunjuk"; }
  else if (b.dataset.e) klOpenF(r);
};

/* ---------- lupus / pulih ---------- */
var lupusIds = [];
$("lS").onchange = function () { $("lS2").classList.toggle("hide", this.value !== "Lain-lain"); };
$("lOk").onclick = async function () {
  var sebab = $("lS").value === "Lain-lain" ? $("lS2").value.trim() : $("lS").value;
  if (!$("lT").value || !sebab) { $("lMsg").textContent = "Tarikh dan sebab wajib diisi."; return; }
  this.disabled = true;
  try { await call("lupus", {ids: lupusIds, tarikh: $("lT").value, sebab: sebab, rujukan: $("lR").value.trim()}); await load(true); $("dL").classList.add("hide"); $("dA").classList.add("hide"); toast("Aset dipindah ke senarai Pelupusan."); }
  catch (e) { $("lMsg").textContent = e.message; }
  this.disabled = false;
};
function lFilter() {
  var q = $("lq").value.trim().toLowerCase(), y = $("ly").value;
  return DB.lupus.filter(function (a) { if (y && (a.TARIKH_LUPUS || "").slice(0, 4) !== y) return false; return !q || [a.ID, a.NO_SIRI, a.NO_HARTA, a.JENAMA_MODEL, a.JENIS, a.SEBAB_LUPUS, a.NO_RUJUKAN_LUPUS, a.LOKASI].join(" ").toLowerCase().indexOf(q) >= 0; });
}
function rLupus() {
  var R = lFilter(); $("lCnt").textContent = R.length + " rekod";
  $("lBody").innerHTML = R.map(function (a) { return "<tr><td>" + esc(a.ID) + "</td><td>" + esc(a.JENIS) + "</td><td>" + esc(a.JENAMA_MODEL) + "</td><td>" + esc(a.NO_SIRI) + "</td><td>" + esc(a.NO_HARTA) + "</td><td>" + fd(a.TARIKH_LUPUS) + "</td><td>" + esc(a.SEBAB_LUPUS) + "</td><td>" + esc(a.NO_RUJUKAN_LUPUS) + '</td><td><button class="b2 sm" data-pulih="' + esc(a.ID) + '">Pulihkan</button></td></tr>'; }).join("") || '<tr><td colspan="9" class="small">Tiada rekod.</td></tr>';
}
$("lq").oninput = $("ly").onchange = rLupus;
$("lBody").onclick = async function (e) {
  var b = e.target.closest("[data-pulih]"); if (!b) return;
  if (!confirm("Pulihkan aset " + b.dataset.pulih + " ke senarai aktif?")) return;
  b.disabled = true;
  try { var j = await call("pulih", {id: b.dataset.pulih}); await load(true); toast("Dipulihkan sebagai " + j.id + "."); } catch (x) { toast(x.message); b.disabled = false; }
};

/* ---------- PM ---------- */
function ckHtml(groups, pre) {
  return groups.map(function (g) { return '<label>Senarai semak: ' + CKN[g] + '</label><div class="ckl">' + CK[g].map(function (c, i) { return '<label><input type="checkbox" checked data-g="' + g + '" data-i="' + i + '" class="' + pre + '"> ' + esc(c) + "</label>"; }).join("") + "</div>"; }).join("");
}
function ckText(g, pre) {
  var r = []; document.querySelectorAll("." + pre + '[data-g="' + g + '"]').forEach(function (c) { r.push(CK[g][+c.dataset.i] + (c.checked ? " ✓" : " ✗")); }); return r.join("; ");
}
function rPM() {
  idxPM();
  var c = curKit(), L = uniq(DB.aset.map(function (a) { return a.LOKASI; })), plan = splitL(jadual(c.y)[c.k - 1].LOKASI);
  var pl = plan.filter(function (p) { return L.some(function (l) { return l.toLowerCase() === p.toLowerCase(); }); });
  var sel = $("pL"), v = sel.value;
  sel.innerHTML = '<option value="">Pilih lokasi...</option>' + (pl.length ? '<optgroup label="Dirancang kitaran ini">' + pl.map(function (x) { return "<option>" + esc(x) + "</option>"; }).join("") + "</optgroup>" : "") + '<optgroup label="Semua lokasi">' + L.map(function (x) { return "<option>" + esc(x) + "</option>"; }).join("") + "</optgroup>";
  sel.value = v; if (!$("pD").value) $("pD").value = today();
  pmRows();
  var y = +$("jY").value || c.y;
  $("jBody").innerHTML = jadual(y).map(function (j) { return '<div class="row" style="grid-template-columns:150px 1fr;align-items:end"><div><label>Kitaran ' + j.k + "</label><b>" + esc(j.BULAN) + '</b></div><div><input data-jk="' + j.k + '" list="lL" value="' + esc(j.LOKASI) + '" placeholder="cth: Makmal Komputer 1"></div></div>'; }).join("");
  var ry = +$("rY").value || c.y, rk = +$("rK").value || 0;
  var R = DB.pm.filter(function (p) { return +p.TAHUN === ry && (!rk || +p.KITARAN === rk); }).sort(function (a, b) { return a.TARIKH < b.TARIKH ? 1 : -1; });
  var amap = {}; DB.aset.concat(DB.lupus).forEach(function (a) { amap[a.ID] = a; });
  $("rBody").innerHTML = R.slice(0, 300).map(function (p) { var a = amap[p.ID_ASET] || {}; return "<tr><td>" + fd(p.TARIKH) + "</td><td>" + esc(p.ID_ASET + " · " + (a.JENAMA_MODEL || p.JENIS_ASET || "")) + '<div class="small">' + esc(p.NO_SIRI) + "</div></td><td>" + esc(p.LOKASI) + "</td><td>" + esc(p.JENIS_KERJA) + "</td><td>" + kpTag(p.KEPUTUSAN) + "</td><td>" + esc([p.TINDAKAN, p.CATATAN].filter(Boolean).join(" · ")) + '</td><td><button class="b2 sm red" data-delpm="' + esc(p.ID) + '">Padam</button></td></tr>'; }).join("") || '<tr><td colspan="7" class="small">Tiada rekod.</td></tr>';
}
function pmRows() {
  var l = $("pL").value, d = $("pD").value || today(), k = kit(d) || curKit(), pk = pmIn(k.y, k.k);
  var q = $("pQ").value.trim().toLowerCase(), cari = q.length >= 2;
  var A = (l || cari) ? DB.aset.filter(function (a) {
    if (l && !inLok(a, l)) return false;
    return !cari || [a.ID, a.NO_SIRI, a.NO_HARTA, a.NO_SIRI_MONITOR, a.PENGGUNA, a.JENAMA_MODEL, a.JENIS, a.HOSTNAME].join(" ").toLowerCase().indexOf(q) >= 0;
  }) : [];
  if (cari && !l) A = A.slice(0, 50);
  var G = uniq(A.map(function (a) { return grp(a.JENIS); }));
  $("pCk").innerHTML = A.length ? ckHtml(G, "pck") : "";
  $("pBody").innerHTML = A.map(function (a) {
    var p = pk[a.ID];
    return '<tr><td><input type="checkbox" style="width:auto" data-pa="' + esc(a.ID) + '"' + (p || (cari && !l && A.length > 1) ? "" : " checked") + "></td><td>" + esc(a.ID + " · " + a.JENIS + " " + (a.JENAMA_MODEL || "")) + '<div class="small">' + esc([a.NO_SIRI, a.NO_HARTA, (cari && !l) ? a.LOKASI : "", a.PENGGUNA].filter(Boolean).join(" · ")) + (a.STATUS === "Rosak" ? " · Rosak" : "") + "</div></td><td>" + (p ? '<span class="tag t-ok">Sudah ' + fd(p.TARIKH) + "</span>" : '<span class="tag t-amb">Belum</span>') + '</td><td><select data-pk="' + esc(a.ID) + '" style="min-width:120px"><option>Baik</option><option>Ada masalah</option><option>Rosak</option></select></td><td><input data-pc="' + esc(a.ID) + '" placeholder="Pilihan"></td></tr>';
  }).join("") || '<tr><td colspan="5" class="small">' + (cari ? "Tiada aset sepadan dengan carian." : l ? "Tiada aset aktif di lokasi ini." : "Pilih lokasi atau cari aset dahulu.") + "</td></tr>";
  $("pAll").checked = false; $("pMsg").textContent = "";
}
$("pL").onchange = $("pD").onchange = pmRows;
$("pQb").onclick = pmRows;
$("pQ").onkeydown = function (e) { if (e.key === "Enter") pmRows(); };
$("pQ").oninput = function () { if (!this.value.trim()) pmRows(); };
$("pAll").onchange = function () { var v = this.checked; document.querySelectorAll("[data-pa]").forEach(function (c) { c.checked = v; }); };
$("pSave").onclick = async function () {
  var ids = Array.from(document.querySelectorAll("[data-pa]:checked")).map(function (c) { return c.dataset.pa; });
  if (!ids.length) { $("pMsg").textContent = "Tanda sekurang-kurangnya satu aset."; return; }
  var amap = {}; DB.aset.forEach(function (a) { amap[a.ID] = a; });
  var rows = ids.map(function (id) {
    var a = amap[id], kp = document.querySelector('[data-pk="' + CSS.escape(id) + '"]').value, ct = document.querySelector('[data-pc="' + CSS.escape(id) + '"]').value.trim();
    return {ID_ASET: id, TARIKH: $("pD").value || today(), JENIS_KERJA: $("pJ").value, SEMAKAN: ckText(grp(a.JENIS), "pck"), KEPUTUSAN: kp, CATATAN: ct, JURUTEKNIK: $("pT").value.trim(), STATUS_ASET: kp === "Rosak" ? "Rosak" : ""};
  });
  this.disabled = true; $("pMsg").textContent = "Menyimpan 0/" + rows.length + "...";
  try {
    for (var i = 0; i < rows.length; i += 6) { await call("savePM", {rows: rows.slice(i, i + 6)}); $("pMsg").textContent = "Menyimpan " + Math.min(i + 6, rows.length) + "/" + rows.length + "..."; }
    await load(true); toast(rows.length + " rekod PM disimpan."); $("pMsg").textContent = "";
  } catch (e) { $("pMsg").textContent = e.message + " (sebahagian rekod mungkin sudah disimpan, semak senarai di bawah)"; await load(true).catch(function () {}); }
  this.disabled = false;
};
$("jY").onchange = $("rY").onchange = $("rK").onchange = rPM;
$("jSave").onclick = async function () {
  var y = +$("jY").value, rows = []; for (var k = 1; k <= 6; k++) rows.push({BULAN: BULAN[k - 1], LOKASI: document.querySelector('[data-jk="' + k + '"]').value.trim()});
  this.disabled = true; $("jMsg").textContent = "";
  try { await call("saveJadual", {tahun: y, rows: rows}); await load(true); toast("Jadual PM " + y + " disimpan."); } catch (e) { $("jMsg").textContent = e.message; }
  this.disabled = false;
};
$("rBody").onclick = async function (e) {
  var b = e.target.closest("[data-delpm]"); if (!b || !confirm("Padam rekod senggaraan ini?")) return;
  try { await call("delPM", {id: b.dataset.delpm}); await load(true); toast("Rekod dipadam."); } catch (x) { toast(x.message); }
};
var pmA = null;
function openPM1(a) {
  pmA = a; $("dPi").textContent = a.ID + " · " + a.JENIS + " " + (a.JENAMA_MODEL || "") + " · " + (a.LOKASI || "");
  $("sD").value = today(); $("sJ").value = "PM"; $("sK").value = "Baik"; $("sS").value = a.STATUS || "Aktif";
  ["sTd", "sKo", "sJt", "sC"].forEach(function (x) { $(x).value = ""; }); $("sMsg").textContent = "";
  $("sCk").innerHTML = ckHtml([grp(a.JENIS)], "sck"); $("dP").classList.remove("hide");
}
$("sK").onchange = function () { if (this.value === "Rosak") $("sS").value = "Rosak"; };
$("sOk").onclick = async function () {
  var a = pmA; this.disabled = true;
  try {
    await call("savePM", {rows: [{ID_ASET: a.ID, TARIKH: $("sD").value || today(), JENIS_KERJA: $("sJ").value, SEMAKAN: ckText(grp(a.JENIS), "sck"), KEPUTUSAN: $("sK").value, TINDAKAN: $("sTd").value.trim(), KOS: $("sKo").value, JURUTEKNIK: $("sJt").value.trim(), CATATAN: $("sC").value.trim(), STATUS_ASET: $("sS").value}]});
    await load(true); $("dP").classList.add("hide"); toast("Rekod senggaraan disimpan."); openAset(a.ID);
    if ($("sK").value === "Rosak" && confirm("Aset ini rosak. Isytihar lupus sekarang?")) $("fLupus").click();
  } catch (e) { $("sMsg").textContent = e.message; }
  this.disabled = false;
};

/* ---------- pengguna ---------- */
var editU = null;
function rUsr() {
  $("uBody").innerHTML = (DB.users || []).map(function (u) { return "<tr><td>" + esc(u.ID) + "</td><td>" + esc(u.NAMA) + "</td><td>" + esc(u.PERANAN) + "</td><td>" + (u.AKTIF === "Y" ? '<span class="tag t-ok">Aktif</span>' : '<span class="tag t-mut">Tidak aktif</span>') + '</td><td><button class="b2 sm" data-eu="' + esc(u.ID) + '">Edit</button> <button class="b2 sm" data-tu="' + esc(u.ID) + '">' + (u.AKTIF === "Y" ? "Nyahaktif" : "Aktifkan") + "</button></td></tr>"; }).join("");
}
function uReset() { editU = null; $("uHd").textContent = "Tambah Pengguna"; $("uId").disabled = false; ["uId", "uNm", "uPw"].forEach(function (x) { $(x).value = ""; }); $("uRl").value = "pengguna"; $("uCan").classList.add("hide"); }
$("uCan").onclick = uReset;
$("uBody").onclick = async function (e) {
  var b = e.target.closest("button"); if (!b) return;
  var u = DB.users.find(function (x) { return x.ID === (b.dataset.eu || b.dataset.tu); });
  if (b.dataset.eu) { editU = u; $("uHd").textContent = "Edit " + u.ID; $("uId").value = u.ID; $("uId").disabled = true; $("uNm").value = u.NAMA; $("uRl").value = u.PERANAN; $("uPw").value = ""; $("uCan").classList.remove("hide"); return; }
  try { await call("saveUser", {id: u.ID, aktif: u.AKTIF !== "Y"}); await load(true); } catch (x) { toast(x.message); }
};
$("uSave").onclick = async function () {
  var id = $("uId").value.trim().toLowerCase(), pw = $("uPw").value, d = {id: id, nama: $("uNm").value.trim(), peranan: $("uRl").value};
  $("uMsg").textContent = "";
  if (!/^[a-z0-9._-]{1,30}$/.test(id)) { $("uMsg").textContent = "ID hanya huruf kecil, nombor, titik, sengkang."; return; }
  if (!editU && !pw) { $("uMsg").textContent = "Kata laluan sementara wajib."; return; }
  if (pw) { if (pw.length < 8) { $("uMsg").textContent = "Kata laluan sementara sekurang-kurangnya 8 aksara."; return; } d.h = await sha(SALT + ":" + id + ":" + pw); }
  try { await call("saveUser", d); await load(true); uReset(); toast("Pengguna disimpan."); } catch (x) { $("uMsg").textContent = x.message; }
};

/* ---------- P3P / Nilai Sepunya (Google Sheet berasingan) ---------- */
var P3 = {staf: [], nilai: [], tetapan: [], ok: false, busy: false, err: 0, tab: "rek", edit: null, sEdit: null, built: ""};
var P3KAT = ["Pengurusan Tertinggi", "Ketua Jabatan", "Guru", "Staf"];
var P3NM = {PPP: "Pegawai Penilai Pertama (PPP)", PRS2: "Pegawai Rakan Sekerja (PRS2)", PRS3: "Pegawai Bawah Seliaan (PRS3)"};
function p3S(id) { return P3.staf.find(function (s) { return s.ID === id; }); }
function p3Nm(id, g) { var s = p3S(id); return s ? s.NAMA + (g && s.GRED ? " (" + s.GRED + ")" : "") : (id || ""); }
function p3L(v) { return String(v == null ? "" : v).split(",").map(function (x) { return x.trim(); }); }
function p3Ids(n, r) { return p3L(n[r]).filter(Boolean); }
function p3All(n) { return [n.PPP].concat(p3Ids(n, "PRS2"), p3Ids(n, "PRS3")).filter(Boolean); }
function p3Y() { return +$("p3Y").value || new Date().getFullYear(); }
function p3Bil(y) { var t = P3.tetapan.find(function (x) { return +x.TAHUN === y; }), d = y <= 2026 ? 3 : 1; return {prs2: t && +t.BIL_PRS2 || d, prs3: t && +t.BIL_PRS3 || d}; }
function p3Slots() { var b = p3Bil(p3Y()), o = [{r: "PPP", i: 0}]; for (var i = 0; i < b.prs2; i++) o.push({r: "PRS2", i: i}); for (i = 0; i < b.prs3; i++) o.push({r: "PRS3", i: i}); return o; }
function p3Aktif() { return P3.staf.filter(function (s) { return s.STATUS !== "Tidak Aktif"; }); }
function p3Ikut(k) { return p3Aktif().filter(function (s) { return !k ? true : (k === "Pengurusan Tertinggi" || k === "Ketua Jabatan") ? s.PERANAN === k : s.KATEGORI === k; }).sort(function (a, b) { return a.NAMA.localeCompare(b.NAMA, "ms"); }); }
function p3Rek() { var y = p3Y(); return P3.nilai.filter(function (n) { return +n.TAHUN === y; }); }
async function p3Load() {
  if (P3.busy) return; P3.busy = true; $("p3Info").textContent = "Memuatkan data P3P...";
  try { var j = await call("p3p"); P3.staf = j.staf || []; P3.nilai = j.nilai || []; P3.tetapan = j.tetapan || []; P3.ok = true; P3.built = ""; $("p3Info").textContent = "Data P3P disimpan dalam Google Sheet berasingan."; }
  catch (e) { P3.err = 1; $("p3Info").textContent = e.message === "bad" ? "Apps Script belum dikemas kini. Tampal Code.gs baharu dan Deploy > New version, kemudian tekan Muat semula." : "Gagal muat: " + e.message + ". Tekan Muat semula."; }
  P3.busy = false; if (VIEW === "p3p") rP3p();
}
function rP3p() {
  var y0 = new Date().getFullYear(); if (!$("p3Y").options.length) { opts($("p3Y"), [y0 + 1, y0, y0 - 1].map(String)); $("p3Y").value = String(y0); }
  if (!P3.ok) { if (!P3.busy && !P3.err) p3Load(); return; }
  var ys = uniq([y0, y0 - 1, y0 + 1].concat(P3.nilai.map(function (n) { return +n.TAHUN; }))).sort(function (a, b) { return b - a; });
  var yv = $("p3Y").value; opts($("p3Y"), ys.map(String)); $("p3Y").value = yv || String(y0);
  var b = p3Bil(p3Y()); $("p3B2").value = String(b.prs2); $("p3B3").value = String(b.prs3);
  $("p3Tabs").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x.dataset.t === P3.tab); });
  $("p3T-rek").classList.toggle("hide", P3.tab !== "rek"); $("p3T-stf").classList.toggle("hide", P3.tab !== "stf");
  var A = p3Aktif(), R = p3Rek(), done = {}; R.forEach(function (n) { done[n.PYD] = 1; });
  var sel = A.filter(function (s) { return done[s.ID]; }).length;
  $("p3Stats").innerHTML = [["Jumlah staf aktif", A.length, "var(--ac)", ""], ["Jumlah guru", A.filter(function (s) { return s.KATEGORI === "Guru"; }).length, "#3b82c4", ""], ["Jumlah staf sokongan", A.filter(function (s) { return s.KATEGORI === "Staf"; }).length, "#7c8a80", ""], ["Selesai " + p3Y(), sel, "#1f9d55", "ok"], ["Belum selesai (klik)", A.length - sel, "#d9534f", "bl"]]
    .map(function (x) { return '<div class="st' + (x[3] ? " ck" : "") + '" data-s="' + x[3] + '" style="--c:' + x[2] + '"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>"; }).join("");
  p3Build(); p3Form(); p3Tbl(); p3Stat(); p3Staf();
}
function p3Build() {
  var b = p3Bil(p3Y()), key = p3Y() + "/" + b.prs2 + "/" + b.prs3; if (P3.built === key) return;
  var keep = {}; $("p3Pen").querySelectorAll("select").forEach(function (s) { keep[s.id] = s.value; });
  $("p3Pen").innerHTML = p3Slots().map(function (x) { var k = x.r + x.i, lbl = x.r === "PPP" ? "PPP" : x.r + " (" + (x.i + 1) + ")";
    return '<div class="pk"><b>' + lbl + '</b><div><label>Kategori</label><select id="p3K_' + k + '" class="p3k">' + P3KAT.map(function (c) { return "<option>" + c + "</option>"; }).join("") + '</select></div><div><label>' + P3NM[x.r] + (x.r === "PRS3" ? " (jika ada)" : " *") + '</label><select id="p3N_' + k + '" class="p3n"></select></div></div>'; }).join("");
  p3Slots().forEach(function (x) { var k = x.r + x.i; $("p3K_" + k).value = keep["p3K_" + k] || (x.r === "PPP" ? "Ketua Jabatan" : "Guru"); });
  P3.built = key; p3Form();
  p3Slots().forEach(function (x) { var k = x.r + x.i; if (keep["p3N_" + k]) $("p3N_" + k).value = keep["p3N_" + k]; });
}
function p3Opt(sel, list, blank, mark) {
  var v = sel.value;
  sel.innerHTML = '<option value="">' + blank + "</option>" + list.map(function (s) { return '<option value="' + esc(s.ID) + '">' + esc(s.NAMA + (s.GRED ? " (" + s.GRED + ")" : "") + (mark && mark[s.ID] ? "  ✓ ada rekod" : "")) + "</option>"; }).join("");
  if (v && list.some(function (s) { return s.ID === v; })) sel.value = v;
}
function p3Form() {
  var done = {}; p3Rek().forEach(function (n) { done[n.PYD] = 1; });
  var ed = P3.edit && p3S(P3.edit.PYD), L = p3Ikut($("p3PK").value); if (ed && L.indexOf(ed) < 0) L.unshift(ed);
  p3Opt($("p3PYD"), L, "— Pilih PYD —", done);
  var S = p3Slots(), val = S.map(function (x) { var e = $("p3N_" + x.r + x.i); return e ? e.value : ""; });
  S.forEach(function (x, i) { var e = $("p3N_" + x.r + x.i); if (!e) return;
    var ex = [$("p3PYD").value].concat(val.filter(function (v, j) { return j !== i; })).filter(Boolean);
    p3Opt(e, p3Ikut($("p3K_" + x.r + x.i).value).filter(function (s) { return ex.indexOf(s.ID) < 0; }), x.r === "PRS3" ? "— Tiada —" : "— Pilih nama —"); });
  $("p3FH").textContent = P3.edit ? "Kemas kini rekod: " + p3Nm(P3.edit.PYD) : "Daftar PYD dan Penilai";
}
function p3Fill(n) {
  P3.edit = n; $("p3PK").value = ""; P3.built = ""; $("p3Pen").innerHTML = ""; p3Build();
  var S = p3Slots(), ids = {PPP: [n.PPP], PRS2: p3L(n.PRS2), PRS3: p3L(n.PRS3)}, kat = {PPP: [n.PPP_KAT], PRS2: p3L(n.PRS2_KAT), PRS3: p3L(n.PRS3_KAT)};
  S.forEach(function (x) { var id = ids[x.r][x.i], s = p3S(id); $("p3K_" + x.r + x.i).value = kat[x.r][x.i] || (s ? (s.PERANAN || s.KATEGORI) : x.r === "PPP" ? "Ketua Jabatan" : "Guru"); $("p3N_" + x.r + x.i).value = ""; });
  p3Form(); $("p3PYD").value = n.PYD; p3Form();
  S.forEach(function (x) { $("p3N_" + x.r + x.i).value = ids[x.r][x.i] || ""; }); p3Form();
  $("p3Msg").textContent = ""; $("p3FH").scrollIntoView({behavior: "smooth", block: "center"});
}
function p3Reset() { P3.edit = null; $("p3PYD").value = ""; $("p3Pen").querySelectorAll(".p3n").forEach(function (s) { s.value = ""; }); }
function p3Clear() { p3Reset(); $("p3Msg").textContent = ""; p3Form(); }
function p3Rows() {
  var q = $("p3q").value.trim().toLowerCase();
  return p3Rek().map(function (n) { var s = p3S(n.PYD) || {}; return {n: n, nm: s.NAMA || n.PYD}; })
    .filter(function (r) { if (!q) return true; var t = [r.nm, (p3S(r.n.PYD) || {}).NO_KP].concat(p3All(r.n).map(function (id) { return p3Nm(id); })).join(" ").toLowerCase(); return t.indexOf(q) >= 0; })
    .sort(function (a, b) { return a.nm.localeCompare(b.nm, "ms"); });
}
function p3Cell(ids, kats) {
  ids = p3L(ids); kats = p3L(kats); var o = ids.map(function (id, i) { if (!id) return ""; var s = p3S(id) || {}; return '<div style="margin-bottom:4px">' + esc(s.NAMA || id) + '<div class="small">' + esc([s.GRED, kats[i]].filter(Boolean).join(" · ")) + "</div></div>"; }).join("");
  return o || '<span class="small">—</span>';
}
function p3Tbl() {
  var R = p3Rows();
  $("p3B").innerHTML = R.map(function (r, i) { var n = r.n, s = p3S(n.PYD) || {};
    return "<tr><td>" + (i + 1) + "</td><td><b>" + esc(r.nm) + '</b><div class="small">' + esc([s.GRED, s.NO_KP].filter(Boolean).join(" · ")) + "</div></td><td>" + p3Cell(n.PPP, n.PPP_KAT) + "</td><td>" + p3Cell(n.PRS2, n.PRS2_KAT) + "</td><td>" + p3Cell(n.PRS3, n.PRS3_KAT) + "</td><td>" + fd(n.TARIKH) + '</td><td style="white-space:nowrap"><button class="b2 sm" data-e="' + esc(n.ID) + '">Edit</button> <button class="b2 sm red" data-d="' + esc(n.ID) + '">Padam</button></td></tr>'; }).join("") || '<tr><td colspan="7" class="small">Belum ada rekod bagi tahun ini.</td></tr>';
}
function p3Count(skip) {
  var c = {}; p3Rek().forEach(function (n) { if (skip && n.ID === skip) return; [["PPP", 0], ["PRS2", 1], ["PRS3", 2]].forEach(function (x) { p3Ids(n, x[0]).forEach(function (id) { c[id] = c[id] || [0, 0, 0]; c[id][x[1]]++; }); }); });
  return Object.keys(c).map(function (id) { var v = c[id]; return {id: id, v: v, t: v[0] + v[1] + v[2]}; }).sort(function (a, b) { return b.t - a.t || p3Nm(a.id).localeCompare(p3Nm(b.id), "ms"); });
}
function p3Stat() {
  $("p3SB").innerHTML = p3Count().map(function (r) { return "<tr><td>" + esc(p3Nm(r.id, 1)) + "</td><td>" + r.v[0] + "</td><td>" + r.v[1] + "</td><td>" + r.v[2] + "</td><td><b>" + r.t + "</b></td><td>" + (r.t >= 5 ? '<span class="tag t-bad">Amaran: ' + r.t + " lantikan</span>" : r.t >= 4 ? '<span class="tag t-amb">Hampir had</span>' : "") + "</td></tr>"; }).join("") || '<tr><td colspan="6" class="small">Tiada lantikan lagi.</td></tr>';
}
function p3Belum() {
  var done = {}; p3Rek().forEach(function (n) { done[n.PYD] = 1; });
  var L = p3Aktif().filter(function (s) { return !done[s.ID]; }).sort(function (a, b) { return a.NAMA.localeCompare(b.NAMA, "ms"); });
  $("p3BlH").textContent = "Belum selesai " + p3Y() + " (" + L.length + " orang)";
  $("p3BlB").innerHTML = L.map(function (s, i) { return "<tr><td>" + (i + 1) + "</td><td>" + esc(s.NAMA) + "</td><td>" + esc(s.GRED) + "</td><td>" + esc(s.KATEGORI) + "</td><td>" + esc(s.JABATAN) + '</td><td><button class="b2 sm" data-p="' + esc(s.ID) + '">Daftar</button></td></tr>'; }).join("") || '<tr><td colspan="6" class="small">Semua sudah selesai.</td></tr>';
  $("p3Bl").classList.remove("hide");
}
function p3Staf() {
  var q = $("p3sq").value.trim().toLowerCase(), k = $("p3sK").value, st = $("p3sS").value;
  var L = P3.staf.filter(function (s) { return (!k || s.KATEGORI === k) && (!st || (s.STATUS || "Aktif") === st) && (!q || [s.NAMA, s.NO_KP, s.GRED, s.JABATAN, s.JAWATAN, s.PERANAN].join(" ").toLowerCase().indexOf(q) >= 0); }).sort(function (a, b) { return a.NAMA.localeCompare(b.NAMA, "ms"); });
  $("p3sB").innerHTML = L.map(function (s) { var ak = s.STATUS !== "Tidak Aktif"; return "<tr><td>" + esc(s.NAMA) + "</td><td>" + (s.NO_KP ? esc(s.NO_KP) : '<span class="small">belum diisi</span>') + "</td><td>" + esc(s.GRED) + "</td><td>" + esc(s.KATEGORI) + "</td><td>" + esc(s.PERANAN) + "</td><td>" + esc(s.JABATAN) + "</td><td>" + (ak ? '<span class="tag t-ok">Aktif</span>' : '<span class="tag t-mut">Tidak aktif</span>') + '</td><td style="white-space:nowrap"><button class="b2 sm" data-se="' + esc(s.ID) + '">Edit</button> <button class="b2 sm" data-st="' + esc(s.ID) + '">' + (ak ? "Nyahaktif" : "Aktifkan") + "</button></td></tr>"; }).join("") || '<tr><td colspan="8" class="small">Tiada rekod.</td></tr>';
  $("p3sCnt").textContent = L.length + " orang";
}
function p3sReset() { P3.sEdit = null; $("p3SH").textContent = "Tambah staf / guru"; ["p3sNama", "p3sKp", "p3sGred", "p3sJw", "p3sJb"].forEach(function (x) { $(x).value = ""; }); $("p3sKat").value = "Guru"; $("p3sPer").value = ""; $("p3sSt").value = "Aktif"; $("p3sCan").classList.add("hide"); $("p3sMsg").textContent = ""; }
function p3sData(s) { return {ID: s.ID, NAMA: s.NAMA, NO_KP: s.NO_KP, GRED: s.GRED, KATEGORI: s.KATEGORI, PERANAN: s.PERANAN, JAWATAN: s.JAWATAN, JABATAN: s.JABATAN, STATUS: s.STATUS}; }
$("p3Y").onchange = function () { p3Reset(); $("p3Msg").textContent = ""; $("p3Bl").classList.add("hide"); rP3p(); };
$("p3Re").onclick = function () { P3.ok = false; P3.err = 0; p3Load(); };
$("p3SetB").onclick = async function () {
  var y = p3Y(), d = {TAHUN: y, BIL_PRS2: +$("p3B2").value, BIL_PRS3: +$("p3B3").value};
  try { await call("p3pSet", {data: d}); P3.tetapan = P3.tetapan.filter(function (t) { return +t.TAHUN !== y; }).concat([d]); rP3p(); toast("Tetapan " + y + ": " + d.BIL_PRS2 + " PRS2, maksimum " + d.BIL_PRS3 + " PRS3."); } catch (x) { toast(x.message); }
};
$("p3Tabs").onclick = function (e) { var b = e.target.closest("button"); if (b) { P3.tab = b.dataset.t; rP3p(); } };
$("p3Stats").onclick = function (e) { var c = e.target.closest(".st"); if (c && c.dataset.s === "bl") p3Belum(); if (c && c.dataset.s === "ok") { P3.tab = "rek"; rP3p(); $("p3B").scrollIntoView({behavior: "smooth"}); } };
$("p3BlX").onclick = function () { $("p3Bl").classList.add("hide"); };
$("p3BlB").onclick = function (e) { var b = e.target.closest("[data-p]"); if (!b) return; P3.tab = "rek"; p3Reset(); $("p3PK").value = ""; rP3p(); $("p3PYD").value = b.dataset.p; p3Form(); $("p3FH").scrollIntoView({behavior: "smooth", block: "center"}); };
$("p3PK").onchange = p3Form; $("p3PYD").onchange = p3Form; $("p3Pen").onchange = p3Form;
$("p3Clr").onclick = p3Clear;
$("p3q").oninput = p3Tbl;
$("p3Save").onclick = async function () {
  var S = p3Slots(), g = function (r, p) { return S.filter(function (x) { return x.r === r; }).map(function (x) { return $(p + x.r + x.i).value; }); };
  var d = {TAHUN: p3Y(), PYD: $("p3PYD").value, PPP: $("p3N_PPP0").value, PPP_KAT: $("p3K_PPP0").value, PRS2: g("PRS2", "p3N_"), PRS2_KAT: g("PRS2", "p3K_"), PRS3: g("PRS3", "p3N_"), PRS3_KAT: g("PRS3", "p3K_")}, m = $("p3Msg");
  m.className = "msg";
  if (!d.PYD) { m.textContent = "Pilih nama PYD."; return; }
  if (!d.PPP) { m.textContent = "PPP wajib dipilih."; return; }
  if (d.PRS2.some(function (x) { return !x; })) { m.textContent = "Tahun " + d.TAHUN + " perlukan " + d.PRS2.length + " PRS2. Sila lengkapkan semua."; return; }
  var p = [d.PPP].concat(d.PRS2, d.PRS3).filter(Boolean);
  if (p.length !== new Set(p).size) { m.textContent = "Penilai yang sama tidak boleh dipilih lebih dari sekali."; return; }
  var ada = p3Rek().find(function (n) { return n.PYD === d.PYD; });
  if (ada && (!P3.edit || P3.edit.ID !== ada.ID) && !confirm(p3Nm(d.PYD) + " sudah ada rekod tahun " + d.TAHUN + ". Ganti dengan penilai baharu?")) return;
  var cnt = p3Count(ada && ada.ID), over = p.filter(function (id) { var c = cnt.find(function (r) { return r.id === id; }); return (c ? c.t : 0) + 1 >= 5; });
  if (over.length && !confirm("Amaran: " + over.map(function (id) { return p3Nm(id); }).join(", ") + " akan mencapai 5 lantikan atau lebih. Teruskan?")) return;
  $("p3Save").disabled = true; m.textContent = "Menyimpan...";
  try {
    var j = await call("p3pSave", {data: d}), ix = P3.nilai.findIndex(function (n) { return n.ID === j.id; });
    if (ix >= 0) P3.nilai[ix] = j.row; else P3.nilai.push(j.row);
    m.className = "msg ok"; m.textContent = "Rekod " + p3Nm(d.PYD) + " disimpan."; p3Reset(); rP3p();
  } catch (e) { m.textContent = e.message; }
  $("p3Save").disabled = false;
};
$("p3B").onclick = async function (e) {
  var b = e.target.closest("button"); if (!b) return;
  var n = P3.nilai.find(function (x) { return x.ID === (b.dataset.e || b.dataset.d); }); if (!n) return;
  if (b.dataset.e) return p3Fill(n);
  if (!confirm("Padam rekod penilaian " + p3Nm(n.PYD) + " (" + n.TAHUN + ")?")) return;
  try { await call("p3pDel", {id: n.ID}); P3.nilai = P3.nilai.filter(function (x) { return x.ID !== n.ID; }); if (P3.edit && P3.edit.ID === n.ID) p3Clear(); rP3p(); toast("Rekod dipadam."); } catch (x) { toast(x.message); }
};
function p3Report() {
  var R = p3Rows(), y = p3Y(), b = p3Bil(y), nk = function (id) { var s = p3S(id); return s ? s.NAMA + (s.GRED ? " (" + s.GRED + ")" : "") : ""; };
  var n2 = Math.max.apply(null, [b.prs2].concat(R.map(function (r) { return p3Ids(r.n, "PRS2").length; }))), n3 = Math.max.apply(null, [b.prs3].concat(R.map(function (r) { return p3Ids(r.n, "PRS3").length; })));
  var xh = ["Bil", "PYD", "No. KP PYD", "Gred PYD", "PPP"], i;
  for (i = 1; i <= n2; i++) xh.push(n2 > 1 ? "PRS2 (" + i + ")" : "PRS2"); for (i = 1; i <= n3; i++) xh.push(n3 > 1 ? "PRS3 (" + i + ")" : "PRS3");
  var lst = function (ids) { ids = ids.map(nk); return {h: ids.length ? ids.map(function (x, k) { return (ids.length > 1 ? (k + 1) + ". " : "") + esc(x); }).join("<br>") : "-"}; };
  return {title: "SENARAI PENILAI P3P NILAI SEPUNYA TAHUN " + y, sub: "Jumlah PYD: " + R.length, xh: xh,
    xr: R.map(function (r, k) { var n = r.n, s = p3S(n.PYD) || {}, a = p3Ids(n, "PRS2"), c = p3Ids(n, "PRS3"), row = [k + 1, r.nm, s.NO_KP || "", s.GRED || "", nk(n.PPP)];
      for (var j = 0; j < n2; j++) row.push(nk(a[j])); for (j = 0; j < n3; j++) row.push(nk(c[j])); return row; }),
    html: tbl(["Bil", "PYD", "PPP", "PRS2", "PRS3"], R.map(function (r, k) { var n = r.n, s = p3S(n.PYD) || {}; return [k + 1, {h: "<b>" + esc(r.nm) + "</b>" + (s.NO_KP || s.GRED ? "<br>" + esc([s.GRED, s.NO_KP].filter(Boolean).join(" · ")) : "")}, nk(n.PPP), lst(p3Ids(n, "PRS2")), lst(p3Ids(n, "PRS3"))]; }))};
}
$("p3Prn").onclick = function () { var r = p3Report(); preview(paper(r.title, r.sub, r.html)); };
$("p3Xls").onclick = function () { doXls(p3Report()); };
$("p3sq").oninput = p3Staf; $("p3sK").onchange = p3Staf; $("p3sS").onchange = p3Staf;
$("p3sCan").onclick = p3sReset;
$("p3sB").onclick = async function (e) {
  var b = e.target.closest("button"); if (!b) return;
  var s = p3S(b.dataset.se || b.dataset.st); if (!s) return;
  if (b.dataset.se) { P3.sEdit = s; $("p3SH").textContent = "Edit: " + s.NAMA; $("p3sNama").value = s.NAMA; $("p3sKp").value = s.NO_KP || ""; $("p3sGred").value = s.GRED || ""; $("p3sKat").value = s.KATEGORI || "Guru"; $("p3sPer").value = s.PERANAN || ""; $("p3sSt").value = s.STATUS || "Aktif"; $("p3sJw").value = s.JAWATAN || ""; $("p3sJb").value = s.JABATAN || ""; $("p3sCan").classList.remove("hide"); $("p3sMsg").textContent = ""; $("p3SH").scrollIntoView({behavior: "smooth", block: "center"}); return; }
  var d = p3sData(s); d.STATUS = s.STATUS === "Tidak Aktif" ? "Aktif" : "Tidak Aktif";
  try { await call("p3pStaf", {data: d}); s.STATUS = d.STATUS; rP3p(); } catch (x) { toast(x.message); }
};
$("p3sSave").onclick = async function () {
  var m = $("p3sMsg"), kp = $("p3sKp").value.replace(/\D/g, "");
  var d = {ID: P3.sEdit ? P3.sEdit.ID : "", NAMA: $("p3sNama").value.trim(), NO_KP: kp, GRED: $("p3sGred").value.trim(), KATEGORI: $("p3sKat").value, PERANAN: $("p3sPer").value, JAWATAN: $("p3sJw").value.trim(), JABATAN: $("p3sJb").value.trim(), STATUS: $("p3sSt").value};
  m.className = "msg";
  if (!d.NAMA) { m.textContent = "Nama wajib diisi."; return; }
  if (kp && kp.length !== 12) { m.textContent = "No. KP mesti 12 digit."; return; }
  $("p3sSave").disabled = true;
  try {
    var j = await call("p3pStaf", {data: d}), o = {ID: j.id, NAMA: d.NAMA.toUpperCase(), NO_KP: kp ? kp.slice(0, 6) + "-" + kp.slice(6, 8) + "-" + kp.slice(8) : "", GRED: d.GRED.toUpperCase(), KATEGORI: d.KATEGORI, PERANAN: d.PERANAN, JAWATAN: d.JAWATAN, JABATAN: d.JABATAN, STATUS: d.STATUS};
    var ix = P3.staf.findIndex(function (s) { return s.ID === j.id; }); if (ix >= 0) P3.staf[ix] = Object.assign(P3.staf[ix], o); else P3.staf.push(o);
    p3sReset(); rP3p(); toast("Rekod " + o.NAMA + " disimpan.");
  } catch (x) { m.textContent = x.message; }
  $("p3sSave").disabled = false;
};

/* ---------- laporan / cetak / Excel ---------- */
function paper(title, sub, body, sign) {
  return '<div class="paper"><div class="kp"><img src="logo.png" alt=""><div><b>MAKTAB RENDAH SAINS MARA ARAU</b>Unit Teknologi Maklumat</div></div><div class="tt">' + esc(title) + '</div><div class="sub">' + esc(sub || "") + "</div>" + body +
    (sign === false ? "" : '<div class="sg"><div><span></span>Disediakan oleh:<br>Nama:<br>Jawatan:<br>Tarikh:</div><div><span></span>Disahkan oleh:<br>Nama:<br>Jawatan:<br>Tarikh:</div></div>') +
    '<div class="ft">Dijana oleh Portal ICT MRSM Arau pada ' + fd(today()) + "</div></div>";
}
function tbl(head, rows) { return "<table><thead><tr>" + head.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + (c && c.h ? c.h : esc(c)) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>"; }
function preview(html) { $("pvB").innerHTML = html; $("pv").classList.remove("hide"); $("pv").scrollTop = 0; }
$("pvX").onclick = function () { $("pv").classList.add("hide"); };
$("pvP").onclick = function () { window.print(); };

var AH = ["Bil", "ID", "Jenis", "Jenama & Model", "No Siri", "No Harta", "Lokasi", "Pengguna", "Tarikh Beli", "Harga (RM)", "Status"];
function aRow(a, i) { return [i + 1, a.ID, a.JENIS, a.JENAMA_MODEL, a.NO_SIRI, a.NO_HARTA, a.LOKASI, a.PENGGUNA, fd(a.TARIKH_BELI), rm(a.HARGA), a.STATUS || "Aktif"]; }
var LH = ["Bil", "ID", "Jenis", "Jenama & Model", "No Siri", "No Harta", "Lokasi asal", "Tarikh Lupus", "Sebab", "No Rujukan"];
function lRow(a, i) { return [i + 1, a.ID, a.JENIS, a.JENAMA_MODEL, a.NO_SIRI, a.NO_HARTA, a.LOKASI, fd(a.TARIKH_LUPUS), a.SEBAB_LUPUS, a.NO_RUJUKAN_LUPUS]; }
function byLok(A) { var g = {}; A.forEach(function (a) { var k = a.LOKASI || "(Tiada lokasi)"; (g[k] = g[k] || []).push(a); }); return Object.keys(g).sort(function (a, b) { return a.localeCompare(b, "ms"); }).map(function (k) { return [k, g[k]]; }); }

function report(t) {
  var c = curKit();
  if (t === "aset" || t === "asetF") {
    var A = t === "asetF" ? aFilter() : DB.aset.filter(function (a) { return !$("r1L").value || a.LOKASI === $("r1L").value; });
    var body = byLok(A).map(function (g) { return "<h3>" + esc(g[0]) + " (" + g[1].length + " aset)</h3>" + tbl(AH, g[1].map(aRow)); }).join("");
    return {title: "SENARAI ASET ICT" + (t === "aset" && $("r1L").value ? " - " + $("r1L").value.toUpperCase() : ""), sub: "Jumlah: " + A.length + " aset", body: body, xh: AH, xr: A.map(aRow)};
  }
  if (t === "lupus" || t === "lupusF") {
    var y = t === "lupus" ? $("r6Y").value : "", L = t === "lupusF" ? lFilter() : DB.lupus.filter(function (a) { return !y || (a.TARIKH_LUPUS || "").slice(0, 4) === y; });
    return {title: "SENARAI ASET ICT DILUPUS" + (y ? " TAHUN " + y : ""), sub: "Jumlah: " + L.length + " aset", body: tbl(LH, L.map(lRow)), xh: LH, xr: L.map(lRow)};
  }
  if (t === "ip" || t === "ipF") {
    var IL = t === "ipF" ? iFilter() : ipList(), IH = ["Bil", "Alamat IP", "Subnet / VLAN", "Hostname", "MAC", "Jenis", "Jenama & Model", "No Siri", "Lokasi", "ID"];
    var IR = IL.map(function (a, i) { return [i + 1, a.ALAMAT_IP, vLbl(vlanOf(a.ALAMAT_IP)), a.HOSTNAME, a.MAC, a.JENIS, a.JENAMA_MODEL, a.NO_SIRI, a.LOKASI, a.ID]; });
    return {title: "SENARAI ALAMAT IP ASET ICT", sub: "Jumlah: " + IL.length + " alamat IP", body: tbl(IH, IR), xh: IH, xr: IR};
  }
  if (t === "peng") {
    var P2 = DB.aset.filter(function (a) { return a.PENGGUNA; }), g2 = {};
    P2.forEach(function (a) { var s = cariStaf(a.PENGGUNA, a.NO_GAJI), k = s ? s.NAMA : a.PENGGUNA; (g2[k] = g2[k] || {s: s, a: []}).a.push(a); });
    var GH = ["Bil", "Pengguna", "No. Gaji", "Jawatan", "Jabatan", "ID", "Jenis", "Jenama & Model", "No Siri", "No Harta"], GR = [], n2 = 0;
    Object.keys(g2).sort().forEach(function (k) { var s = g2[k].s || {}; g2[k].a.forEach(function (a) { GR.push([++n2, k, s.NO_GAJI || "", s.JAWATAN || "", s.JABATAN || "", a.ID, a.JENIS, a.JENAMA_MODEL, a.NO_SIRI, a.NO_HARTA]); }); });
    return {title: "SENARAI ASET ICT IKUT PENGGUNA", sub: n2 + " aset diserahkan kepada " + Object.keys(g2).length + " pengguna", body: tbl(GH, GR), xh: GH, xr: GR};
  }
  if (t === "ring") {
    var J = {}, add = function (a) { var k = kat(a) + "\u0001" + (a.JENIS || "-"); return J[k] = J[k] || {a: 0, r: 0, p: 0, l: 0, n: 0}; };
    DB.aset.forEach(function (a) { var x = add(a); x[a.STATUS === "Rosak" ? "r" : a.STATUS === "Proses Lupus" ? "p" : "a"]++; x.n += Number(a.HARGA) || 0; });
    DB.lupus.forEach(function (a) { add(a).l++; });
    var H = ["Kategori", "Jenis", "Aktif", "Rosak", "Proses lupus", "Jumlah dalam simpanan", "Dilupus", "Nilai perolehan aset dalam simpanan (RM)"], tot = [0, 0, 0, 0, 0, 0], R = [];
    KATS.forEach(function (kt) {
      var ks = Object.keys(J).filter(function (k) { return k.split("\u0001")[0] === kt; }).sort(); if (!ks.length) return;
      var st = [0, 0, 0, 0, 0, 0];
      ks.forEach(function (k) { var x = J[k]; x.p = x.p || 0; [x.a, x.r, x.p, x.a + x.r + x.p, x.l, x.n].forEach(function (v, i) { st[i] += v; tot[i] += v; }); R.push([kt, k.split("\u0001")[1], x.a, x.r, x.p, x.a + x.r + x.p, x.l, rm(x.n)]); });
      R.push([{h: "<b>" + esc(kt) + "</b>", t: kt}, {h: "<b>Jumlah</b>", t: "Jumlah"}, st[0], st[1], st[2], st[3], st[4], rm(st[5])]);
    });
    R.push([{h: "<b>JUMLAH KESELURUHAN</b>", t: "JUMLAH KESELURUHAN"}, "", tot[0], tot[1], tot[2], tot[3], tot[4], rm(tot[5])]);
    return {title: "RINGKASAN ASET ICT", sub: "Sehingga " + fd(today()), body: tbl(H, R), xh: H, xr: R.map(function (r) { return r.map(function (c) { return c && c.h ? c.t : c; }); })};
  }
  if (t === "pm") {
    var py = +$("r3Y").value, pk = +$("r3K").value, amap = {}; DB.aset.concat(DB.lupus).forEach(function (a) { amap[a.ID] = a; });
    var P = DB.pm.filter(function (p) { return +p.TAHUN === py && +p.KITARAN === pk; }).sort(function (a, b) { return (a.LOKASI + a.TARIKH).localeCompare(b.LOKASI + b.TARIKH); });
    var PH = ["Bil", "Tarikh", "ID", "Jenis", "Jenama & Model", "No Siri", "Lokasi", "Kerja", "Semakan", "Keputusan", "Tindakan / Catatan", "Juruteknik"];
    var PR = P.map(function (p, i) { var a = amap[p.ID_ASET] || {}; return [i + 1, fd(p.TARIKH), p.ID_ASET, p.JENIS_ASET, a.JENAMA_MODEL || "", p.NO_SIRI, p.LOKASI, p.JENIS_KERJA, p.SEMAKAN, p.KEPUTUSAN, [p.TINDAKAN, p.CATATAN].filter(Boolean).join(" · "), p.JURUTEKNIK]; });
    var kp = {}; P.forEach(function (p) { kp[p.KEPUTUSAN] = (kp[p.KEPUTUSAN] || 0) + 1; });
    return {title: "LAPORAN SENGGARAAN PENCEGAHAN (PM) ASET ICT", sub: "Kitaran " + pk + " (" + BULAN[pk - 1] + ") " + py + " · Lokasi dirancang: " + (jadual(py)[pk - 1].LOKASI || "-") + " · " + P.length + " rekod (" + Object.keys(kp).map(function (k) { return k + ": " + kp[k]; }).join(", ") + ")", body: tbl(PH, PR), xh: PH, xr: PR};
  }
  if (t === "skt") {
    var sy = +$("r4Y").value, SH = ["Kitaran", "Bulan", "Lokasi dirancang", "Bil. aset dirancang", "Bil. aset di-PM", "Peratus", "Tarikh siap", "Status"], done = 0;
    var SR = jadual(sy).map(function (j) {
      var L = splitL(j.LOKASI), pk = pmIn(sy, j.k), as = DB.aset.filter(function (a) { return L.some(function (l) { return inLok(a, l); }); });
      var n = Object.keys(pk).length, d = as.filter(function (a) { return pk[a.ID]; }).length, plan = as.length;
      var last = Object.values(pk).map(function (p) { return p.TARIKH; }).sort().pop() || "";
      var ok = plan ? d >= plan : n > 0; if (ok) done++;
      return [j.k, j.BULAN + " " + sy, j.LOKASI || "-", plan || "-", plan ? d : n, plan ? Math.round(100 * d / plan) + "%" : "-", fd(last), ok ? "Siap" : n ? "Sebahagian" : "Belum"];
    });
    return {title: "LAPORAN PELAKSANAAN SENGGARAAN PENCEGAHAN (PM) ASET ICT TAHUN " + sy, sub: "Sasaran SKT: 6 kitaran setahun · Kitaran siap: " + done + " / 6", body: tbl(SH, SR), xh: SH, xr: SR};
  }
  if (t === "proses") {
    var PS = DB.aset.filter(function (a) { return a.STATUS === "Proses Lupus"; }).sort(function (a, b) { return (a.JENIS + a.ID).localeCompare(b.JENIS + b.ID); });
    var PSH = ["Bil", "ID", "Kategori", "Jenis", "Jenama & Model", "No Siri", "No Harta", "Lokasi", "Tarikh Beli", "Catatan"];
    var PSR = PS.map(function (a, i) { return [i + 1, a.ID, kat(a), a.JENIS, a.JENAMA_MODEL, a.NO_SIRI, a.NO_HARTA, a.LOKASI, a.TARIKH_BELI ? fd(a.TARIKH_BELI) : "", a.CATATAN]; });
    return {title: "SENARAI ASET ICT DALAM PROSES PELUPUSAN", sub: "Jumlah: " + PS.length + " aset", body: tbl(PSH, PSR), xh: PSH, xr: PSR};
  }
  if (t === "belum") {
    var by = +$("r5Y").value, pyr = pmIn(by), B = DB.aset.filter(function (a) { return !pyr[a.ID]; });
    var body2 = byLok(B).map(function (g) { return "<h3>" + esc(g[0]) + " (" + g[1].length + ")</h3>" + tbl(AH, g[1].map(aRow)); }).join("");
    return {title: "SENARAI ASET ICT BELUM DI-PM TAHUN " + by, sub: B.length + " daripada " + DB.aset.length + " aset", body: body2, xh: AH, xr: B.map(aRow)};
  }
}
function doPrint(t) { var r = report(t); preview(paper(r.title, r.sub, r.body)); }
function loadXLSX() { return window.XLSX ? Promise.resolve() : new Promise(function (res, rej) { var s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
async function doXls(t) {
  var r = typeof t === "string" ? report(t) : t, name = r.title.replace(/[^A-Za-z0-9 ]/g, "").replace(/\s+/g, "_").slice(0, 60) + ".xlsx";
  try {
    await loadXLSX();
    var ws = XLSX.utils.aoa_to_sheet([[r.title], [r.sub], []].concat([r.xh], r.xr)), wb = XLSX.utils.book_new();
    ws["!cols"] = r.xh.map(function (h, i) { var m = h.length; r.xr.forEach(function (x) { m = Math.max(m, String(x[i] == null ? "" : x[i]).length); }); return {wch: Math.min(50, m + 2)}; });
    XLSX.utils.book_append_sheet(wb, ws, "Laporan"); XLSX.writeFile(wb, name);
  } catch (e) {
    var csv = [r.xh].concat(r.xr).map(function (row) { return row.map(function (c) { c = String(c == null ? "" : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], {type: "text/csv"})); a.download = name.replace(/xlsx$/, "csv"); a.click();
  }
}
$("v-lap").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; if (b.dataset.r) doPrint(b.dataset.r); if (b.dataset.x) doXls(b.dataset.x); };
$("aPrn").onclick = function () { doPrint("asetF"); }; $("aXls").onclick = function () { doXls("asetF"); };
$("lPrn").onclick = function () { doPrint("lupusF"); }; $("lXls").onclick = function () { doXls("lupusF"); };

/* ---------- mula ---------- */
if (TOKEN) { show("vApp"); call("all", {}).then(function (j) { VER = j.ver; DB = Object.assign(DB, j.data); USER = j.user; go("dash"); }).catch(function (e) { if (TOKEN) { toast(e.message); } else show("vLogin"); }); }
else show("vLogin");
