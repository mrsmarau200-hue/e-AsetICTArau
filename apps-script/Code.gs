/**
 * e-Aset ICT MRSM Arau - backend Google Apps Script
 * Pasang: Extensions > Apps Script dalam Google Sheet data aset, tampal fail ini,
 * jalankan setup() sekali, kemudian Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone). Salin URL /exec ke API_URL dalam index.html.
 */
var SALT_APP = 'mrsm-arau-aset';
var TOKEN_HOURS = 6;
var TZ = 'Asia/Kuala_Lumpur';
// Rekod staf dikongsi dengan e-Jawatankuasa (tab STAF). Tukar ID ini jika senarai staf dipindah.
var STAF_SHEET_ID = '1plzCK_iEmpx2fkB3pvUwAQrXcTFAjqOj2jRLivRdt24';
var STAF_TAB = 'STAF';
// P3P / Nilai Sepunya: data dalam Google Sheet berasingan (bukan DB aset).
var P3P_SHEET_ID = '1OoykvucMbX3fXKSl5GTyAcSgbAnB9l2SF565VAjKQOA';
var P3P_COLS = {
  STAF: ['ID','NAMA','NO_KP','GRED','KATEGORI','PERANAN','JAWATAN','JABATAN','NO_GAJI','STATUS','DIKEMASKINI'],
  PENILAIAN: ['ID','TAHUN','PYD','PPP','PPP_KAT','PRS2','PRS2_KAT','PRS3','PRS3_KAT','TARIKH','OLEH'],
  TETAPAN: ['TAHUN','BIL_PRS2','BIL_PRS3']
};
// PRS2/PRS3 boleh lebih dari seorang: disimpan sebagai ID dipisah koma (kategori juga dipisah koma).

var COLS = {
  ASET: ['ID','NO_HARTA','NO_SIRI','JENIS','JENAMA_MODEL','MODEL_MONITOR','NO_SIRI_MONITOR','LOKASI','PENGGUNA','PEROLEHAN',
         'RUJUKAN_PEROLEHAN','TARIKH_BELI','TAMAT_JAMINAN','HARGA','PEMBEKAL','STATUS','CATATAN','TARIKH_KEMASKINI','DIKEMASKINI_OLEH','NO_GAJI',
         'HOSTNAME','ALAMAT_IP','MAC','KATEGORI'],
  SENGGARAAN: ['ID','ID_ASET','NO_SIRI','JENIS_ASET','LOKASI','TARIKH','JENIS_KERJA','TAHUN','KITARAN','SEMAKAN','KEPUTUSAN',
         'TINDAKAN','KOS','JURUTEKNIK','CATATAN','DIREKOD_OLEH','DIREKOD_PADA'],
  JADUAL_PM: ['TAHUN','KITARAN','BULAN','LOKASI','CATATAN'],
  PENGGUNA: ['ID','NAMA','PERANAN','SALT','HASH','AKTIF','MUST_CHANGE'],
  LOG: ['MASA','PENGGUNA','TINDAKAN','ID','BUTIRAN'],
  VLAN: ['VLAN_ID','NAMA','SUBNET','JULAT_IP','MASK','GATEWAY','CATATAN'],
  KATALALUAN: ['ID','ITEM','KATEGORI','IP_URL','DATA','DATA_BARU','DIKEMASKINI','OLEH']
};
COLS.PELUPUSAN = COLS.ASET.concat(['TARIKH_LUPUS','SEBAB_LUPUS','NO_RUJUKAN_LUPUS','DILUPUS_OLEH']);
var DATE_COLS = {TARIKH_BELI:1,TAMAT_JAMINAN:1,TARIKH_KEMASKINI:1,TARIKH:1,TARIKH_LUPUS:1};
var ASET_EDIT = ['NO_HARTA','NO_SIRI','JENIS','JENAMA_MODEL','MODEL_MONITOR','NO_SIRI_MONITOR','LOKASI','PENGGUNA','PEROLEHAN',
                 'RUJUKAN_PEROLEHAN','TARIKH_BELI','TAMAT_JAMINAN','HARGA','PEMBEKAL','STATUS','CATATAN','NO_GAJI',
                 'HOSTNAME','ALAMAT_IP','MAC','KATEGORI'];
// Kategori utama ikut jenis (jika KATEGORI kosong)
var KAT_MAP = {
  'Komputer Desktop':'Komputer', 'Notebook':'Komputer', 'Tablet':'Komputer',
  'Access Point':'Rangkaian', 'Switch':'Rangkaian', 'Wireless Controller':'Rangkaian', 'Firewall':'Rangkaian', 'Router':'Rangkaian',
  'Fiber (FTU/FDC)':'Rangkaian', 'Wireless Outdoor (P2P)':'Rangkaian', 'SFP Transceiver':'Rangkaian', 'UPS':'Rangkaian', 'Rak Rangkaian':'Rangkaian',
  'Server':'Server & Storan', 'Rak Server':'Server & Storan', 'Storan':'Server & Storan',
  'Pencetak':'Pencetak & Pengimbas', 'Pengimbas':'Pencetak & Pengimbas',
  'Projektor LCD':'Audio Visual', 'Skrin Projektor':'Audio Visual', 'Video Conference':'Audio Visual', 'Kamera Web':'Audio Visual'
};
function kat_(jenis) { return KAT_MAP[String(jenis || '').trim()] || 'Lain-lain'; }

/* ---------- setup ---------- */
function setup() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(COLS).forEach(function (n) {
    var sh = ss.getSheetByName(n);
    if (!sh) { sh = ss.insertSheet(n); sh.getRange(1, 1, 1, COLS[n].length).setValues([COLS[n]]).setFontWeight('bold'); sh.setFrozenRows(1); }
    else {
      var h = header_(sh);
      COLS[n].forEach(function (c) { if (h.indexOf(c) < 0) { sh.getRange(1, sh.getLastColumn() + 1).setValue(c).setFontWeight('bold'); h.push(c); } });
    }
  });
  var u = ss.getSheetByName('PENGGUNA');
  if (u.getLastRow() < 2) {
    var salt = Utilities.getUuid();
    var h = sha_(SALT_APP + ':admin:' + 'Aset#Arau2026!');
    appendObj_(u, {ID:'admin', NAMA:'Pentadbir', PERANAN:'pentadbir', SALT:salt, HASH:sha_(salt + h), AKTIF:'Y', MUST_CHANGE:'Y'});
    Logger.log('Pengguna awal: ID admin, kata laluan sementara Aset#Arau2026! (wajib tukar semasa log masuk pertama)');
  }
  var j = ss.getSheetByName('JADUAL_PM');
  if (j.getLastRow() < 2) {
    var y = new Date().getFullYear(), B = ['Jan - Feb','Mac - Apr','Mei - Jun','Jul - Ogos','Sep - Okt','Nov - Dis'];
    for (var k = 1; k <= 6; k++) appendObj_(j, {TAHUN:y, KITARAN:k, BULAN:B[k-1], LOKASI:'', CATATAN:''});
  }
  Logger.log('Staf dibaca dari e-Jawatankuasa: ' + staf_(true).length + ' orang');
  padanStaf();
  isiKategori();
  bump_();
}

/** Isi KATEGORI yang kosong ikut JENIS. */
function isiKategori() {
  ['ASET','PELUPUSAN'].forEach(function (n) {
    var sh = sheet_(n), lr = sh.getLastRow(); if (lr < 2) return;
    var h = header_(sh), cj = h.indexOf('JENIS'), ck = h.indexOf('KATEGORI'); if (cj < 0 || ck < 0) return;
    var J = sh.getRange(2, cj + 1, lr - 1, 1).getValues(), K = sh.getRange(2, ck + 1, lr - 1, 1).getValues();
    var out = K.map(function (r, i) { return [r[0] || (J[i][0] ? kat_(J[i][0]) : '')]; });
    sh.getRange(2, ck + 1, lr - 1, 1).setValues(out);
  });
}

/** Isi NO_GAJI bagi aset yang ada nama PENGGUNA sepadan dengan senarai staf. Boleh dijalankan semula bila-bila. */
function padanStaf() {
  var S = staf_(true), idx = {};
  S.forEach(function (s) { idx[normNama_(s.NAMA)] = s; });
  var n = 0;
  ['ASET','PELUPUSAN'].forEach(function (name) {
    var sh = sheet_(name), h = header_(sh), cP = h.indexOf('PENGGUNA'), cG = h.indexOf('NO_GAJI');
    if (cP < 0 || cG < 0 || sh.getLastRow() < 2) return;
    var rg = sh.getRange(2, 1, sh.getLastRow() - 1, h.length), v = rg.getValues(), ch = false;
    v.forEach(function (r) {
      if (r[cP] && !r[cG]) { var s = idx[normNama_(r[cP])]; if (s) { r[cG] = "'" + s.NO_GAJI; r[cP] = s.NAMA; n++; ch = true; } }
    });
    if (ch) rg.setValues(v);
  });
  Logger.log('Aset dipadankan dengan staf: ' + n);
  return n;
}
function normNama_(s) {
  return String(s || '').toUpperCase().replace(/\b(BINTI|BIN|BT|B|A\/L|A\/P)\b/g, ' ').replace(/[^A-Z@ ]/g, ' ').replace(/\s+/g, ' ').trim();
}
var STAF_ERR = '';
function staf_(fresh) {
  var c = CacheService.getScriptCache();
  if (!fresh) { var v = c.get('staf'); if (v) return JSON.parse(v); }
  var out = [];
  try {
    var sh = SpreadsheetApp.openById(STAF_SHEET_ID).getSheetByName(STAF_TAB);
    if (!sh) throw new Error('Tab ' + STAF_TAB + ' tidak dijumpai');
    out = read_(sh).filter(function (r) {
      return /^\d{4,}$/.test(String(r.NO_GAJI).trim()) && r.NAMA && String(r.STATUS || 'AKTIF').toUpperCase().indexOf('AKTIF') === 0;
    }).map(function (r) {
      return {NO_GAJI:String(r.NO_GAJI).trim(), NAMA:String(r.NAMA).trim(), GELARAN:r.GELARAN || '', JABATAN:r.JABATAN || '', JAWATAN:r.JAWATAN || ''};
    });
  } catch (e) { STAF_ERR = String(e && e.message || e); Logger.log('Gagal baca senarai staf: ' + e); }
  if (out.length) { try { c.put('staf', JSON.stringify(out), 600); } catch (e) {} }
  return out;
}

/* ---------- entry ---------- */
function doGet(e) {
  var cb = (e.parameter.cb || '');
  var out;
  try {
    var q = JSON.parse(e.parameter.q || '{}');
    out = route_(q);
  } catch (err) {
    out = {ok:false, error:'server', msg:String(err && err.message || err)};
  }
  var body = JSON.stringify(out);
  if (/^__cb[A-Za-z0-9_]{1,40}$/.test(cb))
    return ContentService.createTextOutput(cb + '(' + body + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

function route_(q) {
  if (q.action === 'login') return login_(q);
  var u = auth_(q.token);
  if (!u) return {ok:false, error:'auth'};
  if (q.action === 'chpw') return chpw_(u, q);
  if (u.mustChange) return {ok:false, error:'mustchange'};
  switch (q.action) {
    case 'all': return all_(u, q);
    case 'saveAset': return locked_(function () { return saveAset_(u, q.data); });
    case 'lupus': return locked_(function () { return lupus_(u, q); });
    case 'pulih': return locked_(function () { return pulih_(u, q); });
    case 'savePM': return locked_(function () { return savePM_(u, q); });
    case 'delPM': return locked_(function () { return delPM_(u, q); });
    case 'saveJadual': return locked_(function () { return saveJadual_(u, q); });
    case 'saveUser': return admin_(u) || locked_(function () { return saveUser_(u, q); });
    case 'vault': return admin_(u) || vault_(u);
    case 'vaultInit': return admin_(u) || locked_(function () { return vaultInit_(u, q); });
    case 'vaultSave': return admin_(u) || locked_(function () { return vaultSave_(u, q); });
    case 'vaultDel': return admin_(u) || locked_(function () { return vaultDel_(u, q); });
    case 'vaultStage': return admin_(u) || locked_(function () { return vaultStage_(u, q); });
    case 'vaultHint': return admin_(u) || (PropertiesService.getScriptProperties().setProperty('vHint', str_(q.hint).slice(0, 200)), {ok:true});
    case 'vaultClearImport': return admin_(u) || locked_(function () { return vaultClearImport_(u); });
    case 'vaultCommit': return admin_(u) || locked_(function () { return vaultCommit_(u, q); });
    case 'p3p': return admin_(u) || p3p_(u);
    case 'p3pSave': return admin_(u) || locked_(function () { return p3pSave_(u, q.data || {}); });
    case 'p3pDel': return admin_(u) || locked_(function () { return p3pDel_(u, q); });
    case 'p3pSet': return admin_(u) || locked_(function () { return p3pSet_(u, q.data || {}); });
    case 'p3pStaf': return admin_(u) || locked_(function () { return p3pStaf_(u, q.data || {}); });
    case 'logout': CacheService.getScriptCache().remove('t_' + q.token); return {ok:true};
  }
  return {ok:false, error:'bad'};
}

/* ---------- auth ---------- */
function login_(q) {
  var id = String(q.id || '').toLowerCase().trim(), h = String(q.h || '');
  if (!/^[a-z0-9._-]{1,30}$/.test(id) || !/^[0-9a-f]{64}$/.test(h)) return {ok:false, error:'bad'};
  var c = CacheService.getScriptCache(), fk = 'f_' + id, f = Number(c.get(fk) || 0);
  if (f >= 5) return {ok:false, error:'locked'};
  var sh = sheet_('PENGGUNA'), rows = read_(sh), u = null;
  for (var i = 0; i < rows.length; i++) if (String(rows[i].ID).toLowerCase() === id) u = rows[i];
  if (!u || u.AKTIF !== 'Y' || sha_(u.SALT + h) !== u.HASH) { c.put(fk, String(f + 1), 600); return {ok:false, error:'login'}; }
  c.remove(fk);
  var tok = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var user = {id:id, nama:u.NAMA, peranan:u.PERANAN, mustChange:u.MUST_CHANGE === 'Y'};
  c.put('t_' + tok, JSON.stringify(user), TOKEN_HOURS * 3600);
  log_(id, 'login', '', '');
  return {ok:true, token:tok, user:user};
}
function auth_(tok) {
  if (!tok || !/^[0-9a-f]{64}$/.test(tok)) return null;
  var v = CacheService.getScriptCache().get('t_' + tok);
  if (!v) return null;
  var u = JSON.parse(v); u.token = tok; return u;
}
function chpw_(u, q) {
  if (!/^[0-9a-f]{64}$/.test(String(q.h || ''))) return {ok:false, error:'bad'};
  return locked_(function () {
    var sh = sheet_('PENGGUNA'), r = findRow_(sh, 'ID', u.id);
    if (!r) return {ok:false, error:'auth'};
    var salt = Utilities.getUuid();
    setObj_(sh, r, {SALT:salt, HASH:sha_(salt + q.h), MUST_CHANGE:''});
    u.mustChange = false; var tok = u.token; delete u.token;
    CacheService.getScriptCache().put('t_' + tok, JSON.stringify(u), TOKEN_HOURS * 3600);
    log_(u.id, 'tukar kata laluan', u.id, '');
    return {ok:true, user:u};
  });
}
function admin_(u) { return u.peranan === 'pentadbir' ? null : {ok:false, error:'denied'}; }

/* ---------- read ---------- */
function all_(u, q) {
  var ver = PropertiesService.getScriptProperties().getProperty('ver') || '0';
  if (q.ver && q.ver === ver) return {ok:true, same:true, ver:ver};
  var data = {
    aset: read_(sheet_('ASET')).filter(function (r) { return r.ID; }),
    lupus: read_(sheet_('PELUPUSAN')).filter(function (r) { return r.ID; }),
    pm: read_(sheet_('SENGGARAAN')).filter(function (r) { return r.ID; }),
    jadual: read_(sheet_('JADUAL_PM')).filter(function (r) { return r.TAHUN; }),
    vlan: (function () { var v = SpreadsheetApp.getActive().getSheetByName('VLAN'); return v ? read_(v).filter(function (r) { return r.VLAN_ID !== '' || r.NAMA; }) : []; })(),
    staf: staf_(false),
    stafErr: STAF_ERR
  };
  if (u.peranan === 'pentadbir')
    data.users = read_(sheet_('PENGGUNA')).map(function (r) { return {ID:r.ID, NAMA:r.NAMA, PERANAN:r.PERANAN, AKTIF:r.AKTIF}; });
  return {ok:true, ver:ver, user:{id:u.id, nama:u.nama, peranan:u.peranan}, data:data};
}

/* ---------- aset ---------- */
function nextId_() {
  var max = 0;
  ['ASET','PELUPUSAN'].forEach(function (n) {
    var sh = sheet_(n), h = header_(sh), c = h.indexOf('ID');
    if (sh.getLastRow() < 2) return;
    sh.getRange(2, c + 1, sh.getLastRow() - 1, 1).getValues().forEach(function (v) {
      var m = /^A(\d+)$/.exec(String(v[0])); if (m) max = Math.max(max, Number(m[1]));
    });
  });
  return 'A' + ('0000' + (max + 1)).slice(-4);
}
function saveAset_(u, d) {
  if (!d) return {ok:false, error:'bad'};
  var o = {};
  ASET_EDIT.forEach(function (k) { if (k in d) o[k] = clean_(k, d[k]); });
  if (!o.JENIS && !d.ID) return {ok:false, error:'Jenis aset wajib diisi'};
  var sh = sheet_('ASET');
  var dup = dupSiri_(o.NO_SIRI, d.ID);
  if (dup) return {ok:false, error:'No siri ' + o.NO_SIRI + ' sudah ada pada aset ' + dup};
  if (o.ALAMAT_IP) {
    if (!/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(o.ALAMAT_IP) || o.ALAMAT_IP.split('.').some(function (x) { return +x > 255; }))
      return {ok:false, error:'Alamat IP tidak sah: ' + o.ALAMAT_IP};
    var dIp = dupCol_('ALAMAT_IP', o.ALAMAT_IP, d.ID);
    if (dIp) return {ok:false, error:'Alamat IP ' + o.ALAMAT_IP + ' sudah digunakan oleh aset ' + dIp};
  }
  if (o.MAC) o.MAC = o.MAC.toUpperCase().replace(/[^0-9A-F]/g, '');
  if ('KATEGORI' in o && !o.KATEGORI && o.JENIS) o.KATEGORI = kat_(o.JENIS);
  o.TARIKH_KEMASKINI = new Date(); o.DIKEMASKINI_OLEH = u.nama || u.id;
  if (d.ID) {
    var r = findRow_(sh, 'ID', d.ID);
    if (!r) return {ok:false, error:'Aset tidak dijumpai (mungkin sudah dilupus)'};
    var row = setObj_(sh, r, o); log_(u.id, 'kemaskini aset', d.ID, '');
    bump_(); return {ok:true, id:d.ID, row:row, ver:ver_()};
  }
  o.ID = nextId_(); if (!o.STATUS) o.STATUS = 'Aktif';
  var row2 = appendObj_(sh, o); log_(u.id, 'tambah aset', o.ID, o.JENIS + ' ' + (o.NO_SIRI || ''));
  bump_(); return {ok:true, id:o.ID, row:row2, ver:ver_()};
}
function dupCol_(col, val, selfId) {
  var sh = sheet_('ASET'), lr = sh.getLastRow(); if (lr < 2) return null;
  var h = header_(sh), ci = h.indexOf('ID'), cv = h.indexOf(col); if (ci < 0 || cv < 0) return null;
  var ids = sh.getRange(2, ci + 1, lr - 1, 1).getValues(), vs = sh.getRange(2, cv + 1, lr - 1, 1).getValues(), k = String(val).trim();
  for (var i = 0; i < vs.length; i++) if (String(ids[i][0]) !== String(selfId || '') && String(vs[i][0]).trim() === k) return ids[i][0];
  return null;
}
function dupSiri_(siri, selfId) {
  var k = String(siri || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (k.length < 4) return null;
  var names = ['ASET','PELUPUSAN'];
  for (var n = 0; n < names.length; n++) {
    var sh = sheet_(names[n]), lr = sh.getLastRow(); if (lr < 2) continue;
    var h = header_(sh), ci = h.indexOf('ID'), cs = h.indexOf('NO_SIRI'); if (ci < 0 || cs < 0) continue;
    var ids = sh.getRange(2, ci + 1, lr - 1, 1).getValues(), sr = sh.getRange(2, cs + 1, lr - 1, 1).getValues();
    for (var i = 0; i < sr.length; i++)
      if (String(ids[i][0]) !== String(selfId || '') && String(sr[i][0] || '').toUpperCase().replace(/[^A-Z0-9]/g, '') === k) return ids[i][0];
  }
  return null;
}
function lupus_(u, q) {
  var ids = q.ids || [q.id];
  if (!q.tarikh || !q.sebab) return {ok:false, error:'Tarikh dan sebab lupus wajib diisi'};
  var a = sheet_('ASET'), p = sheet_('PELUPUSAN'), done = [];
  ids.forEach(function (id) {
    var r = findRow_(a, 'ID', id); if (!r) return;
    var o = rowObj_(a, r);
    o.STATUS = 'Lupus'; o.TARIKH_LUPUS = parseD_(q.tarikh); o.SEBAB_LUPUS = q.sebab; o.NO_RUJUKAN_LUPUS = q.rujukan || '';
    o.DILUPUS_OLEH = u.nama || u.id; o.TARIKH_KEMASKINI = new Date(); o.DIKEMASKINI_OLEH = u.nama || u.id;
    appendObj_(p, o); a.deleteRow(r); done.push(id);
    log_(u.id, 'lupus', id, q.sebab + ' / ' + (q.rujukan || ''));
  });
  bump_(); return {ok:true, ids:done};
}
function pulih_(u, q) {
  var a = sheet_('ASET'), p = sheet_('PELUPUSAN'), r = findRow_(p, 'ID', q.id);
  if (!r) return {ok:false, error:'Rekod lupus tidak dijumpai'};
  var o = rowObj_(p, r);
  ['TARIKH_LUPUS','SEBAB_LUPUS','NO_RUJUKAN_LUPUS','DILUPUS_OLEH'].forEach(function (k) { delete o[k]; });
  o.STATUS = 'Aktif'; o.TARIKH_KEMASKINI = new Date(); o.DIKEMASKINI_OLEH = u.nama || u.id;
  if (/^L\d+$/.test(o.ID)) o.ID = nextId_();
  appendObj_(a, o); p.deleteRow(r);
  log_(u.id, 'pulih', q.id, o.ID); bump_(); return {ok:true, id:o.ID};
}

/* ---------- senggaraan ---------- */
function savePM_(u, q) {
  var rows = q.rows || []; if (!rows.length) return {ok:false, error:'Tiada rekod'};
  var sh = sheet_('SENGGARAAN'), a = sheet_('ASET'), aset = {}, n = 0;
  read_(a).forEach(function (r) { aset[r.ID] = r; });
  rows.forEach(function (d) {
    var as = aset[d.ID_ASET]; if (!as) return;
    var t = parseD_(d.TARIKH) || new Date();
    var o = {ID_ASET:as.ID, NO_SIRI:as.NO_SIRI, JENIS_ASET:as.JENIS, LOKASI:as.LOKASI, TARIKH:t,
      JENIS_KERJA:d.JENIS_KERJA || 'PM', TAHUN:t.getFullYear(), KITARAN:Math.floor(t.getMonth() / 2) + 1,
      SEMAKAN:str_(d.SEMAKAN), KEPUTUSAN:str_(d.KEPUTUSAN) || 'Baik', TINDAKAN:str_(d.TINDAKAN), KOS:num_(d.KOS),
      JURUTEKNIK:str_(d.JURUTEKNIK), CATATAN:str_(d.CATATAN), DIREKOD_OLEH:u.nama || u.id, DIREKOD_PADA:new Date()};
    if (d.ID) { var r = findRow_(sh, 'ID', d.ID); if (r) { o.ID = d.ID; setObj_(sh, r, o); n++; return; } }
    o.ID = 'S' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + ('00' + n).slice(-3);
    appendObj_(sh, o); n++;
    if (d.STATUS_ASET && d.STATUS_ASET !== as.STATUS) {
      var ar = findRow_(a, 'ID', as.ID);
      setObj_(a, ar, {STATUS:d.STATUS_ASET, TARIKH_KEMASKINI:new Date(), DIKEMASKINI_OLEH:u.nama || u.id});
    }
  });
  log_(u.id, 'rekod senggaraan', '', n + ' rekod'); bump_();
  return {ok:true, n:n};
}
function delPM_(u, q) {
  var sh = sheet_('SENGGARAAN'), r = findRow_(sh, 'ID', q.id);
  if (!r) return {ok:false, error:'Tidak dijumpai'};
  sh.deleteRow(r); log_(u.id, 'padam senggaraan', q.id, ''); bump_(); return {ok:true};
}
function saveJadual_(u, q) {
  var y = Number(q.tahun); if (!y) return {ok:false, error:'bad'};
  var sh = sheet_('JADUAL_PM'), rows = read_(sh);
  for (var i = rows.length - 1; i >= 0; i--) if (Number(rows[i].TAHUN) === y) sh.deleteRow(i + 2);
  (q.rows || []).forEach(function (d, i) {
    appendObj_(sh, {TAHUN:y, KITARAN:i + 1, BULAN:str_(d.BULAN), LOKASI:str_(d.LOKASI), CATATAN:str_(d.CATATAN)});
  });
  log_(u.id, 'jadual PM', String(y), ''); bump_(); return {ok:true};
}

/* ---------- pengguna ---------- */
function saveUser_(u, q) {
  var id = String(q.id || '').toLowerCase().trim();
  if (!/^[a-z0-9._-]{1,30}$/.test(id)) return {ok:false, error:'ID tidak sah'};
  var sh = sheet_('PENGGUNA'), r = findRow_(sh, 'ID', id), o = {};
  if (q.nama) o.NAMA = str_(q.nama);
  if (q.peranan) o.PERANAN = q.peranan === 'pentadbir' ? 'pentadbir' : 'pengguna';
  if ('aktif' in q) o.AKTIF = q.aktif ? 'Y' : '';
  if (q.h) { if (!/^[0-9a-f]{64}$/.test(q.h)) return {ok:false, error:'bad'}; o.SALT = Utilities.getUuid(); o.HASH = sha_(o.SALT + q.h); o.MUST_CHANGE = 'Y'; }
  if (id === u.id && o.AKTIF === '') return {ok:false, error:'Tidak boleh nyahaktif akaun sendiri'};
  if (r) setObj_(sh, r, o);
  else { if (!q.h) return {ok:false, error:'Kata laluan sementara wajib'}; o.ID = id; if (!('AKTIF' in o)) o.AKTIF = 'Y'; appendObj_(sh, o); }
  log_(u.id, 'pengguna', id, r ? 'kemaskini' : 'tambah'); bump_(); return {ok:true};
}

/* ---------- helpers ---------- */
function locked_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) return {ok:false, error:'server', msg:'Sibuk, cuba lagi'};
  try { return fn(); } finally { l.releaseLock(); }
}
function bump_() { var p = PropertiesService.getScriptProperties(); p.setProperty('ver', String(Number(p.getProperty('ver') || 0) + 1)); }
function ver_() { return PropertiesService.getScriptProperties().getProperty('ver') || '0'; }
function objOut_(h, v) { var o = {}; h.forEach(function (k, i) { if (k) { var x = out_(k, v[i]); o[k] = typeof x === 'string' && x.charAt(0) === "'" ? x.slice(1) : x; } }); return o; }
function sheet_(n) {
  var sh = SpreadsheetApp.getActive().getSheetByName(n);
  if (!sh) throw new Error('Tab ' + n + ' tiada. Jalankan setup().');
  return sh;
}
function header_(sh) { return sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String); }
function read_(sh) {
  var lr = sh.getLastRow(); if (lr < 2) return [];
  var v = sh.getRange(1, 1, lr, sh.getLastColumn()).getValues(), h = v[0].map(String), out = [];
  for (var i = 1; i < v.length; i++) {
    var o = {};
    for (var j = 0; j < h.length; j++) if (h[j]) o[h[j]] = out_(h[j], v[i][j]);
    out.push(o);
  }
  return out;
}
function out_(k, v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return v === null ? '' : v;
}
function rowObj_(sh, r) {
  var h = header_(sh), v = sh.getRange(r, 1, 1, h.length).getValues()[0], o = {};
  h.forEach(function (k, i) { if (k) o[k] = v[i]; }); return o;
}
function findRow_(sh, col, val) {
  var h = header_(sh), c = h.indexOf(col); if (c < 0 || sh.getLastRow() < 2) return 0;
  var v = sh.getRange(2, c + 1, sh.getLastRow() - 1, 1).getValues(), s = String(val).toLowerCase();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]).toLowerCase() === s) return i + 2;
  return 0;
}
function appendObj_(sh, o) {
  var h = header_(sh), v = h.map(function (k) { return k in o ? o[k] : ''; });
  sh.appendRow(v);
  return objOut_(h, v);
}
function setObj_(sh, r, o) {
  var h = header_(sh), row = sh.getRange(r, 1, 1, h.length), v = row.getValues()[0];
  h.forEach(function (k, i) { if (k in o) v[i] = o[k]; });
  row.setValues([v]);
  return objOut_(h, v);
}
function clean_(k, v) {
  if (DATE_COLS[k]) return parseD_(v) || '';
  if (k === 'HARGA') return num_(v);
  return str_(v);
}
function str_(v) { v = v == null ? '' : String(v).trim(); return /^[=+\-@]/.test(v) ? "'" + v : v.slice(0, 500); }
function num_(v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isNaN(n) ? '' : n; }
function parseD_(v) {
  if (!v) return null; if (v instanceof Date) return v;
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}
function sha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function log_(who, act, id, det) {
  try { appendObj_(sheet_('LOG'), {MASA:new Date(), PENGGUNA:who, TINDAKAN:act, ID:id, BUTIRAN:det}); } catch (e) {}
}


/* ---------- peti kata laluan ----------
 * Semua username/kata laluan/catatan dienkrip DALAM PELAYAR (AES-GCM, kunci PBKDF2 dari kata laluan induk).
 * Pelayan hanya simpan teks enkripsi (lajur DATA). Kata laluan induk tidak pernah dihantar ke pelayan.
 */
function vaultSheet_() {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName('KATALALUAN');
  if (!sh) { sh = ss.insertSheet('KATALALUAN'); sh.getRange(1, 1, 1, COLS.KATALALUAN.length).setValues([COLS.KATALALUAN]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function b64ok_(s) { return typeof s === 'string' && s.length < 20000 && /^[A-Za-z0-9+\/=]+$/.test(s); }
function vault_(u) {
  var p = PropertiesService.getScriptProperties();
  var rows = read_(vaultSheet_()).filter(function (r) { return r.ID; }).map(function (r) {
    return {ID:r.ID, ITEM:r.ITEM, KATEGORI:r.KATEGORI, IP_URL:r.IP_URL, DATA:r.DATA, DIKEMASKINI:r.DIKEMASKINI, OLEH:r.OLEH};
  });
  var imp = SpreadsheetApp.getActive().getSheetByName('KATALALUAN_IMPORT'), pending = [];
  if (imp) pending = read_(imp).filter(function (r) { return r.ITEM; }).map(function (r) {
    return {ITEM:String(r.ITEM), KATEGORI:String(r.KATEGORI || ''), IP_URL:String(r.IP_URL || ''), u:String(r.USERNAME || ''), p:String(r.PASSWORD || ''), n:String(r.CATATAN || '')};
  });
  return {ok:true, salt:p.getProperty('vSalt') || '', check:p.getProperty('vCheck') || '', hint:p.getProperty('vHint') || '', rows:rows, pending:pending};
}
/* Tab KATALALUAN_IMPORT (teks biasa, sementara): dienkrip oleh klien semasa peti dibuka, kemudian tab dipadam. */
function vaultClearImport_(u) {
  var ss = SpreadsheetApp.getActive(), imp = ss.getSheetByName('KATALALUAN_IMPORT');
  if (imp) { ss.deleteSheet(imp); log_(u.id, 'import kata laluan selesai, tab sementara dipadam', '', ''); }
  return {ok:true};
}
function vaultInit_(u, q) {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('vSalt')) return {ok:false, error:'Kata laluan induk sudah ditetapkan'};
  if (!b64ok_(q.salt) || !b64ok_(q.check)) return {ok:false, error:'bad'};
  p.setProperty('vSalt', q.salt); p.setProperty('vCheck', q.check); p.setProperty('vHint', str_(q.hint).slice(0, 200));
  log_(u.id, 'tetapkan kata laluan induk', '', ''); return {ok:true};
}
function vaultSave_(u, q) {
  var list = q.rows || [], sh = vaultSheet_(), out = [];
  for (var i = 0; i < list.length && i < 20; i++) {
    var d = list[i];
    if (!b64ok_(d.DATA)) return {ok:false, error:'bad'};
    var o = {ITEM:str_(d.ITEM).slice(0, 150), KATEGORI:str_(d.KATEGORI).slice(0, 60), IP_URL:str_(d.IP_URL).slice(0, 200), DATA:d.DATA, DIKEMASKINI:new Date(), OLEH:u.nama || u.id};
    if (!o.ITEM) return {ok:false, error:'Nama item wajib diisi'};
    var r = d.ID ? findRow_(sh, 'ID', d.ID) : 0;
    if (r) { o.ID = d.ID; out.push(setObj_(sh, r, o)); }
    else { o.ID = 'K' + Utilities.getUuid().slice(0, 8).toUpperCase(); out.push(appendObj_(sh, o)); }
    log_(u.id, r ? 'kemaskini kata laluan' : 'tambah kata laluan', o.ID, o.ITEM);
  }
  out.forEach(function (o) { delete o.DATA_BARU; });
  return {ok:true, rows:out};
}
function vaultDel_(u, q) {
  var sh = vaultSheet_(), r = findRow_(sh, 'ID', q.id);
  if (!r) return {ok:false, error:'Tiada rekod'};
  sh.deleteRow(r); log_(u.id, 'padam kata laluan', q.id, ''); return {ok:true};
}
/* Tukar kata laluan induk: klien hantar data dienkrip semula (berperingkat) ke DATA_BARU, kemudian commit. */
function vaultStage_(u, q) {
  var sh = vaultSheet_(), list = q.rows || [];
  for (var i = 0; i < list.length && i < 20; i++) {
    if (!b64ok_(list[i].DATA)) return {ok:false, error:'bad'};
    var r = findRow_(sh, 'ID', list[i].ID); if (r) setObj_(sh, r, {DATA_BARU:list[i].DATA});
  }
  return {ok:true};
}
function vaultCommit_(u, q) {
  if (!b64ok_(q.salt) || !b64ok_(q.check)) return {ok:false, error:'bad'};
  var sh = vaultSheet_(), lr = sh.getLastRow();
  if (lr >= 2) {
    var h = header_(sh), ci = h.indexOf('ID'), cd = h.indexOf('DATA'), cn = h.indexOf('DATA_BARU');
    var v = sh.getRange(2, 1, lr - 1, h.length).getValues();
    for (var i = 0; i < v.length; i++) if (v[i][ci] && !v[i][cn]) return {ok:false, error:'Data belum lengkap, cuba semula'};
    var nd = v.map(function (r) { return [r[cn] || r[cd]]; }), blank = v.map(function () { return ['']; });
    sh.getRange(2, cd + 1, v.length, 1).setValues(nd); sh.getRange(2, cn + 1, v.length, 1).setValues(blank);
  }
  var p = PropertiesService.getScriptProperties(); p.setProperty('vSalt', q.salt); p.setProperty('vCheck', q.check);
  if ('hint' in q) p.setProperty('vHint', str_(q.hint).slice(0, 200));
  log_(u.id, 'tukar kata laluan induk', '', ''); return {ok:true};
}

/* ---------- P3P / Nilai Sepunya (DB berasingan) ---------- */
function p3pSh_(n) {
  var ss = SpreadsheetApp.openById(P3P_SHEET_ID), sh = ss.getSheetByName(n);
  if (!sh) { sh = ss.insertSheet(n); sh.getRange(1, 1, 1, P3P_COLS[n].length).setValues([P3P_COLS[n]]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function p3pSeed_(st) {
  // Isi senarai awal daripada tab STAF e-Jawatankuasa (sekali sahaja, bila tab STAF P3P kosong).
  var src = SpreadsheetApp.openById(STAF_SHEET_ID).getSheetByName(STAF_TAB);
  if (!src) return;
  var now = new Date(), rows = read_(src).filter(function (r) {
    return r.NAMA && String(r.KATEGORI).toUpperCase() !== 'PEMEGANG' && /^\d{4,}$/.test(String(r.NO_GAJI).trim());
  }).map(function (r) {
    var gred = String(r.GRED || '').trim(), k = String(r.KATEGORI || '').toUpperCase(), jw = String(r.JAWATAN || '').toUpperCase();
    var kat = (k === 'GURU' || /^DG/i.test(gred)) ? 'Guru' : 'Staf';
    var per = k === 'PENGURUSAN' ? 'Pengurusan Tertinggi' : (jw.indexOf('KETUA JABATAN') >= 0 ? 'Ketua Jabatan' : '');
    var st = String(r.STATUS || 'AKTIF').toUpperCase().indexOf('AKTIF') === 0 ? 'Aktif' : 'Tidak Aktif';
    return [String(r.ID_STAF || ('S' + String(r.NO_GAJI).trim())), String(r.NAMA).trim(), '', gred, kat, per, r.JAWATAN || '', r.JABATAN || '', String(r.NO_GAJI).trim(), st, now];
  });
  if (rows.length) {
    st.getRange(2, 3, rows.length, 1).setNumberFormat('@'); st.getRange(2, 9, rows.length, 1).setNumberFormat('@');
    st.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  }
}
function p3p_(u) {
  var st = p3pSh_('STAF');
  if (st.getLastRow() < 2) p3pSeed_(st);
  return {ok:true, staf:read_(st).filter(function (r) { return r.ID; }), nilai:read_(p3pSh_('PENILAIAN')).filter(function (r) { return r.ID; }),
    tetapan:read_(p3pSh_('TETAPAN')).filter(function (r) { return r.TAHUN; })};
}
var P3P_KAT = {'Pengurusan Tertinggi':1, 'Ketua Jabatan':1, 'Guru':1, 'Staf':1};
function p3pBil_(y) {
  // Lalai: 2026 ke bawah 3 PRS2 + 3 PRS3, 2027 ke atas 1 + 1. Boleh ditukar dalam tab TETAPAN.
  var t = read_(p3pSh_('TETAPAN')).filter(function (r) { return Number(r.TAHUN) === y; })[0], d = y <= 2026 ? 3 : 1;
  return {prs2: t ? Number(t.BIL_PRS2) || d : d, prs3: t ? Number(t.BIL_PRS3) || d : d};
}
function p3pSet_(u, d) {
  var y = Number(d.TAHUN), a = Number(d.BIL_PRS2), b = Number(d.BIL_PRS3), sh = p3pSh_('TETAPAN');
  if (!(y >= 2020 && y <= 2100) || !(a >= 1 && a <= 5) || !(b >= 1 && b <= 5)) return {ok:false, error:'Tetapan tidak sah'};
  var o = {TAHUN:y, BIL_PRS2:a, BIL_PRS3:b}, rows = read_(sh), r = 0;
  for (var i = 0; i < rows.length; i++) if (Number(rows[i].TAHUN) === y) { r = i + 2; break; }
  if (r) setObj_(sh, r, o); else appendObj_(sh, o);
  log_(u.id, 'p3p tetapan', String(y), a + '/' + b); return {ok:true};
}
function p3pList_(v) { return (Array.isArray(v) ? v : String(v || '').split(',')).map(function (x) { return String(x).trim(); }); }
function p3pSave_(u, d) {
  var y = Number(d.TAHUN), sh = p3pSh_('PENILAIAN'), st = p3pSh_('STAF'), ids = {};
  read_(st).forEach(function (r) { ids[r.ID] = r; });
  if (!(y >= 2020 && y <= 2100)) return {ok:false, error:'Tahun tidak sah'};
  var n = p3pBil_(y), kat = function (k) { return P3P_KAT[k] ? k : ''; };
  var p2 = p3pList_(d.PRS2), k2 = p3pList_(d.PRS2_KAT), p3 = p3pList_(d.PRS3), k3 = p3pList_(d.PRS3_KAT);
  var prs2 = [], kat2 = [], prs3 = [], kat3 = [];
  p2.forEach(function (x, i) { if (x) { prs2.push(x); kat2.push(kat(k2[i])); } });
  p3.forEach(function (x, i) { if (x) { prs3.push(x); kat3.push(kat(k3[i])); } });
  if (!ids[d.PYD]) return {ok:false, error:'Pilih PYD'};
  if (!ids[d.PPP]) return {ok:false, error:'Pilih PPP'};
  if (prs2.length !== n.prs2) return {ok:false, error:'Tahun ' + y + ' perlukan ' + n.prs2 + ' PRS2'};
  if (prs3.length > n.prs3) return {ok:false, error:'Tahun ' + y + ' maksimum ' + n.prs3 + ' PRS3'};
  var all = [d.PPP].concat(prs2, prs3);
  if (all.some(function (x) { return !ids[x]; })) return {ok:false, error:'Nama penilai tidak sah'};
  if (all.indexOf(d.PYD) >= 0) return {ok:false, error:'PYD tidak boleh menilai diri sendiri'};
  if (all.length !== new Set(all).size) return {ok:false, error:'Penilai tidak boleh berulang'};
  var o = {TAHUN:y, PYD:d.PYD, PPP:d.PPP, PPP_KAT:kat(d.PPP_KAT), PRS2:prs2.join(','), PRS2_KAT:kat2.join(','), PRS3:prs3.join(','), PRS3_KAT:kat3.join(','), TARIKH:new Date(), OLEH:u.nama || u.id};
  var rows = read_(sh), r = 0;
  for (var i = 0; i < rows.length; i++) if (Number(rows[i].TAHUN) === y && rows[i].PYD === d.PYD) { r = i + 2; o.ID = rows[i].ID; break; }
  if (r) setObj_(sh, r, o);
  else { o.ID = 'N' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10); appendObj_(sh, o); }
  log_(u.id, 'p3p simpan', o.ID, y + ' ' + d.PYD);
  return {ok:true, id:o.ID, row:objOut_(header_(sh), header_(sh).map(function (k) { return k in o ? o[k] : ''; }))};
}
function p3pDel_(u, q) {
  var sh = p3pSh_('PENILAIAN'), r = findRow_(sh, 'ID', q.id);
  if (!r) return {ok:false, error:'Rekod tidak dijumpai'};
  sh.deleteRow(r); log_(u.id, 'p3p padam', q.id, ''); return {ok:true};
}
function p3pStaf_(u, d) {
  var sh = p3pSh_('STAF'), nama = str_(d.NAMA).toUpperCase(), kp = String(d.NO_KP || '').replace(/[^0-9]/g, '');
  if (!nama) return {ok:false, error:'Nama wajib diisi'};
  if (d.KATEGORI !== 'Guru' && d.KATEGORI !== 'Staf') return {ok:false, error:'Kategori tidak sah'};
  if (kp && kp.length !== 12) return {ok:false, error:'No. KP mesti 12 digit'};
  if (kp) kp = kp.slice(0, 6) + '-' + kp.slice(6, 8) + '-' + kp.slice(8);
  var rows = read_(sh);
  if (kp && rows.some(function (r) { return r.NO_KP === kp && r.ID !== d.ID; })) return {ok:false, error:'No. KP sudah wujud'};
  var o = {NAMA:nama, NO_KP:kp, GRED:str_(d.GRED).toUpperCase(), KATEGORI:d.KATEGORI, PERANAN:(d.PERANAN === 'Pengurusan Tertinggi' || d.PERANAN === 'Ketua Jabatan') ? d.PERANAN : '',
    JAWATAN:str_(d.JAWATAN), JABATAN:str_(d.JABATAN), STATUS:d.STATUS === 'Tidak Aktif' ? 'Tidak Aktif' : 'Aktif', DIKEMASKINI:new Date()};
  var r = d.ID ? findRow_(sh, 'ID', d.ID) : 0;
  if (d.ID && !r) return {ok:false, error:'Rekod tidak dijumpai'};
  sh.getRange(2, 3, Math.max(1, sh.getMaxRows() - 1), 1).setNumberFormat('@');
  if (r) { o.ID = d.ID; setObj_(sh, r, o); }
  else { var n = 0; rows.forEach(function (x) { var m = /^X(\d+)$/.exec(x.ID); if (m) n = Math.max(n, +m[1]); }); o.ID = 'X' + ('00' + (n + 1)).slice(-3); appendObj_(sh, o); }
  log_(u.id, 'p3p staf', o.ID, nama);
  return {ok:true, id:o.ID};
}
