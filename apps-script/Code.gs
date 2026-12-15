/**
 * 職安卡課程報名系統：後端（Google Apps Script）
 * 綁定在一份 Google 試算表上。學員資料存在試算表，證件與簽名存在雲端硬碟的私人資料夾。
 * 第一次使用：在編輯器上方選擇函式「setup」，按「執行」，依畫面授權。
 */

const TZ = 'Asia/Taipei';
const SH = { people: '報名資料', groups: '雇主團報', cfg: '設定' };
const P_COLS = ['報名編號', 'token', '建立時間', '報名方式', '團報編號', '狀態', '審核備註', '審核時間',
  '姓名', '性別', '證件類型', '證件號碼', '居留證期限', '出生年月日', '受僱單位', '聯絡地址', '手機號碼',
  '證件正面', '證件反面', '簽名', '簽署時間', '繳費方式', '繳費時間', '帳號末五碼', '轉帳截圖', '更新時間', '意願登記時間'];
const G_COLS = ['團報編號', 'token', '建立時間', '公司名稱', '統一編號', '聯絡人', '聯絡電話', '人數',
  '狀態', '審核備註', '審核時間', '繳費方式', '繳費時間', '帳號末五碼', '轉帳截圖', '更新時間', '預計人數', '意願登記時間'];
const CFG_DEFAULTS = [
  ['報名承辦單位', '○○○'], ['訓練單位', '○○○協會'],
  ['課程日期', '待公布'], ['上課時間', '待公布'], ['上課地點', '待公布'], ['課程費用', '待公布'],
  ['承辦人姓名', '請填寫'], ['承辦人電話', '00000000'],
  ['收款銀行', '待公布'], ['收款帳號', '待公布'], ['戶名', '待公布'],
  ['開班門檻', '60'], ['開放報名', '否']
];

/* ---------- 初始設定（只需執行一次） ---------- */
function setup() {
  const ss = SpreadsheetApp.getActive();
  ensureSheet_(ss, SH.people, P_COLS);
  ensureSheet_(ss, SH.groups, G_COLS);
  let c = ss.getSheetByName(SH.cfg);
  if (!c) {
    c = ss.insertSheet(SH.cfg);
    c.getRange('B:B').setNumberFormat('@');
    c.getRange(1, 1, CFG_DEFAULTS.length + 1, 2).setValues([['項目', '內容']].concat(CFG_DEFAULTS));
    c.getRange('A1:B1').setFontWeight('bold'); c.setColumnWidth(1, 140); c.setColumnWidth(2, 320);
  }
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('FOLDER_ID')) {
    const f = DriveApp.createFolder('職安卡報名資料（含個資，勿分享）');
    props.setProperty('FOLDER_ID', f.getId());
  }
  const s1 = ss.getSheets()[0];
  if (s1.getName() === '工作表1' || s1.getName() === 'Sheet1') { if (s1.getLastRow() === 0) ss.deleteSheet(s1); }
  Logger.log('完成。資料夾：' + DriveApp.getFolderById(props.getProperty('FOLDER_ID')).getUrl());
}
function ensureSheet_(ss, name, cols) {
  let sh = ss.getSheetByName(name);
  if (sh) return sh;
  sh = ss.insertSheet(name);
  sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#eef0f2');
  sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
  sh.setFrozenRows(1);
  return sh;
}

/* ---------- 對外介面 ---------- */
function doGet(e) {
  try {
    const p = e.parameter || {};
    if (p.action === 'config') { const c = cfg_(); return out_({ ok: true, cfg: c, count: interestCount_(), open: isOpen_(c) }); }
    if (p.action === 'status') return out_(status_(String(p.token || '')));
    return out_({ ok: false, error: '未知動作' });
  } catch (err) { return out_({ ok: false, error: err.message }); }
}
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    lock.waitLock(20000);
    switch (d.action) {
      case 'submitIndividual': return out_(submitIndividual_(d));
      case 'createGroup': return out_(createGroup_(d));
      case 'submitMember': return out_(submitMember_(d));
      case 'resubmit': return out_(resubmit_(d));
      case 'registerInterest': return out_(registerInterest_(d));
    }
    if (String(d.action).indexOf('admin') === 0) {
      lock.releaseLock();
      adminAuth_(d);
      switch (d.action) {
        case 'adminLogin': return out_({ ok: true });
        case 'adminList': return out_(adminList_());
        case 'adminFile': return out_(adminFile_(d));
        case 'adminSetStatus': lock.waitLock(20000); return out_(adminSetStatus_(d));
        case 'adminSaveCfg': lock.waitLock(20000); return out_(adminSaveCfg_(d));
      }
    }
    return out_({ ok: false, error: '未知動作' });
  } catch (err) {
    return out_({ ok: false, error: err.message });
  } finally { try { lock.releaseLock(); } catch (x) {} }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- 報名動作 ---------- */
function submitIndividual_(d) {
  const resume = d.token ? find_(SH.people, P_COLS, String(d.token)) : null;
  if (d.token) need_(resume && resume.obj['狀態'] === '意願登記' && resume.obj['報名方式'] === '個人', '連結無效或已經報名過了');
  need_(isOpen_(cfg_()), '目前尚未開放報名');
  const p = checkPerson_(d.person, false);
  const f = d.files || {};
  need_(f.front && f.back && f.sig, '請上傳證件正反面並簽名');
  const pay = d.pay || {};
  const now = pay.choice === 'now';
  if (now) checkPay_(pay, f.pay);
  const id = resume ? resume.obj['報名編號'] : newId_(SH.people), token = resume ? resume.obj['token'] : newToken_(), t = ts_();
  const row = {
    '報名編號': id, 'token': token, '建立時間': resume ? resume.obj['建立時間'] : t, '報名方式': '個人', '狀態': now ? '待審核' : '待繳費',
    '證件正面': saveFile_(f.front, id + '_' + p.name + '_證件正面.jpg'),
    '證件反面': saveFile_(f.back, id + '_' + p.name + '_證件反面.jpg'),
    '簽名': saveFile_(f.sig, id + '_' + p.name + '_簽名.png'), '簽署時間': String(d.sigAt || t),
    '繳費方式': now ? '已上傳' : '稍後補傳', '更新時間': t
  };
  Object.assign(row, personCols_(p));
  if (now) Object.assign(row, { '繳費時間': clean_(pay.time), '帳號末五碼': pay.last5, '轉帳截圖': saveFile_(f.pay, id + '_' + p.name + '_繳費.jpg') });
  if (resume) { delete row['報名編號']; delete row['token']; delete row['建立時間']; update_(SH.people, P_COLS, resume.row, row); }
  else append_(SH.people, P_COLS, row);
  return { ok: true, id: id, token: token };
}
function createGroup_(d) {
  const resume = d.token ? find_(SH.groups, G_COLS, String(d.token)) : null;
  if (d.token) need_(resume && resume.obj['狀態'] === '意願登記', '連結無效或已經填過名單了');
  need_(isOpen_(cfg_()), '目前尚未開放報名');
  const g = d.group || {};
  need_(g.company && /^\d{8}$/.test(g.taxId) && g.contact && g.phone, '雇主資料不完整');
  const ms = (g.members || []).filter(m => m && m.name);
  need_(ms.length > 0 && ms.length <= 200, '學員名單不正確');
  ms.forEach(m => need_(/^09\d{8}$/.test(String(m.phone)), m.name + ' 的手機號碼不正確'));
  const pay = d.pay || {}, now = pay.choice === 'now', f = d.files || {};
  if (now) checkPay_(pay, f.pay);
  const gid = resume ? resume.obj['團報編號'] : newId_(SH.groups), gtoken = resume ? resume.obj['token'] : newToken_(), t = ts_();
  const grow = {
    '團報編號': gid, 'token': gtoken, '建立時間': resume ? resume.obj['建立時間'] : t, '公司名稱': clean_(g.company), '統一編號': g.taxId,
    '聯絡人': clean_(g.contact), '聯絡電話': clean_(g.phone), '人數': String(ms.length),
    '狀態': now ? '待審核' : '待繳費', '繳費方式': now ? '已上傳' : '稍後補傳', '更新時間': t
  };
  if (now) Object.assign(grow, { '繳費時間': clean_(pay.time), '帳號末五碼': pay.last5, '轉帳截圖': saveFile_(f.pay, gid + '_' + g.company + '_繳費.jpg') });
  if (resume) { delete grow['團報編號']; delete grow['token']; delete grow['建立時間']; update_(SH.groups, G_COLS, resume.row, grow); }
  else append_(SH.groups, G_COLS, grow);
  const out = ms.map(m => {
    const tk = newToken_();
    append_(SH.people, P_COLS, {
      '報名編號': newId_(SH.people), 'token': tk, '建立時間': t, '報名方式': '團報', '團報編號': gid, '狀態': '待填寫',
      '姓名': clean_(m.name), '手機號碼': String(m.phone), '受僱單位': clean_(g.company), '更新時間': t
    });
    return { name: clean_(m.name), token: tk };
  });
  return { ok: true, id: gid, token: gtoken, members: out };
}
function submitMember_(d) {
  const r = find_(SH.people, P_COLS, String(d.token || ''));
  need_(r && r.obj['報名方式'] === '團報', '連結無效');
  need_(r.obj['狀態'] === '待填寫' || r.obj['狀態'] === '需補件', '這份資料已經送出過了');
  const p = checkPerson_(d.person, true);
  const f = d.files || {};
  need_(f.front && f.back && f.sig, '請上傳證件正反面並簽名');
  const id = r.obj['報名編號'], t = ts_();
  const upd = personCols_(p);
  delete upd['受僱單位'];
  Object.assign(upd, {
    '狀態': '已填寫',
    '證件正面': saveFile_(f.front, id + '_' + p.name + '_證件正面.jpg'),
    '證件反面': saveFile_(f.back, id + '_' + p.name + '_證件反面.jpg'),
    '簽名': saveFile_(f.sig, id + '_' + p.name + '_簽名.png'), '簽署時間': String(d.sigAt || t), '更新時間': t
  });
  update_(SH.people, P_COLS, r.row, upd);
  return { ok: true, id: id };
}
function resubmit_(d) {
  const tok = String(d.token || ''), f = d.files || {}, t = ts_();
  let r = find_(SH.people, P_COLS, tok), sheet = SH.people, cols = P_COLS, isGroup = false;
  if (!r) { r = find_(SH.groups, G_COLS, tok); sheet = SH.groups; cols = G_COLS; isGroup = true; }
  need_(r, '連結無效');
  const st = r.obj['狀態'];
  need_(st === '待繳費' || st === '需補件', '目前不需要補件');
  const id = r.obj[isGroup ? '團報編號' : '報名編號'], nm = r.obj[isGroup ? '公司名稱' : '姓名'];
  const upd = { '更新時間': t, '審核備註': '' };
  if (f.pay) {
    checkPay_(d.pay || {}, f.pay);
    need_(isGroup || r.obj['報名方式'] === '個人', '團報學員不需繳費');
    Object.assign(upd, { '繳費方式': '已上傳', '繳費時間': clean_(d.pay.time), '帳號末五碼': d.pay.last5, '轉帳截圖': saveFile_(f.pay, id + '_' + nm + '_繳費_' + t.replace(/\D/g, '') + '.jpg') });
  }
  if (!isGroup && f.front) upd['證件正面'] = saveFile_(f.front, id + '_' + nm + '_證件正面_補.jpg');
  if (!isGroup && f.back) upd['證件反面'] = saveFile_(f.back, id + '_' + nm + '_證件反面_補.jpg');
  need_(Object.keys(upd).length > 2, '沒有收到任何資料');
  if (st === '待繳費') need_(f.pay, '請上傳繳費資料');
  upd['狀態'] = (!isGroup && r.obj['報名方式'] === '團報') ? '已填寫' : '待審核';
  update_(sheet, cols, r.row, upd);
  return { ok: true };
}

/* ---------- 意願登記 ---------- */
function interestCount_() {
  let n = 0;
  rows_(SH.people, P_COLS).forEach(r => { if (r['意願登記時間'] && r['報名方式'] === '個人') n += 1; });
  rows_(SH.groups, G_COLS).forEach(r => { if (r['意願登記時間']) n += Number(r['預計人數']) || 0; });
  return n;
}
// 開放報名：「是」立即開放；「自動」登記滿門檻自動開放；其他（否）等承辦人手動開放
function isOpen_(c) {
  if (c['開放報名'] === '是') return true;
  return c['開放報名'] === '自動' && interestCount_() >= (Number(c['開班門檻']) || 60);
}
function setCfg_(k, v) {
  const sh = sheet_(SH.cfg), vals = sh.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) if (String(vals[i][0]) === k) { sh.getRange(i + 1, 2).setValue(v); return; }
  sh.appendRow([k, v]);
}
function registerInterest_(d) {
  const t = ts_();
  let token, id;
  if (d.kind === 'person') {
    const name = clean_(d.name), phone = clean_(d.phone);
    need_(name, '請填寫姓名');
    need_(/^09\d{8}$/.test(phone), '手機號碼不正確');
    need_(!rows_(SH.people, P_COLS).some(r => r['意願登記時間'] && r['手機號碼'] === phone), '這支手機已經登記過了；如果找不到專屬連結，請聯絡承辦人');
    id = newId_(SH.people); token = newToken_();
    append_(SH.people, P_COLS, { '報名編號': id, 'token': token, '建立時間': t, '報名方式': '個人', '狀態': '意願登記', '姓名': name, '手機號碼': phone, '更新時間': t, '意願登記時間': t });
  } else if (d.kind === 'group') {
    const company = clean_(d.company), tax = clean_(d.taxId), contact = clean_(d.contact), phone = clean_(d.phone), n = Number(d.planned);
    need_(company && contact, '請填寫公司名稱與聯絡人');
    need_(/^\d{8}$/.test(tax), '統一編號不正確');
    need_(/^0\d{8,9}$/.test(phone), '聯絡電話不正確');
    need_(Number.isInteger(n) && n >= 1 && n <= 200, '預計人數須為 1～200');
    id = newId_(SH.groups); token = newToken_();
    append_(SH.groups, G_COLS, { '團報編號': id, 'token': token, '建立時間': t, '公司名稱': company, '統一編號': tax, '聯絡人': contact, '聯絡電話': phone, '人數': String(n), '狀態': '意願登記', '更新時間': t, '預計人數': String(n), '意願登記時間': t });
  } else throw new Error('請選擇個人或團體');
  const c = cfg_(), count = interestCount_(), open = isOpen_(c);
  if (open && c['開放報名'] === '自動') setCfg_('開放報名', '是');
  return { ok: true, id: id, token: token, count: count, open: open };
}

/* ---------- 狀態查詢 ---------- */
function status_(tok) {
  need_(/^[A-Za-z0-9]{16,40}$/.test(tok), '連結格式不正確');
  const c = cfg_();
  const r = find_(SH.people, P_COLS, tok);
  if (r) {
    const o = r.obj;
    let g = null;
    if (o['團報編號']) { const gr = findBy_(SH.groups, G_COLS, '團報編號', o['團報編號']); g = gr && gr.obj; }
    return {
      ok: true, kind: 'person', id: o['報名編號'], name: o['姓名'], status: o['狀態'], note: o['審核備註'],
      approvedAt: o['狀態'] === '報名成功' ? o['審核時間'] : (g && g['狀態'] === '報名成功' ? g['審核時間'] : ''),
      mode: o['報名方式'], company: g ? g['公司名稱'] : '', groupStatus: g ? g['狀態'] : '',
      prefill: (o['狀態'] === '待填寫' || o['狀態'] === '意願登記') ? { name: o['姓名'], phone: o['手機號碼'] } : null,
      cfg: c, count: interestCount_(), open: isOpen_(c)
    };
  }
  const gr = find_(SH.groups, G_COLS, tok);
  need_(gr, '找不到這筆報名，請確認連結是否完整');
  const go = gr.obj;
  const members = rows_(SH.people, P_COLS).filter(x => x['團報編號'] === go['團報編號'])
    .map(x => ({ name: x['姓名'], status: x['狀態'], token: x['token'] }));
  return {
    ok: true, kind: 'group', id: go['團報編號'], company: go['公司名稱'], status: go['狀態'], note: go['審核備註'], members: members,
    prefill: go['狀態'] === '意願登記' ? { company: go['公司名稱'], taxId: go['統一編號'], contact: go['聯絡人'], phone: go['聯絡電話'], planned: go['預計人數'] } : null,
    cfg: c, count: interestCount_(), open: isOpen_(c)
  };
}

/* ---------- 檢查 ---------- */
function need_(cond, msg) { if (!cond) throw new Error(msg); }
const L_ = 'ABCDEFGHJKLMNPQRSTUVXYWZIO';
function chk_(id) {
  const a = L_.indexOf(id[0]) + 10;
  const n2 = /[A-Z]/.test(id[1]) ? (L_.indexOf(id[1]) + 10) % 10 : +id[1];
  const n = [Math.floor(a / 10), a % 10, n2].concat(id.slice(2).split('').map(Number));
  const w = [1, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1];
  return n.reduce((s, v, i) => s + v * w[i], 0) % 10 === 0;
}
function checkPerson_(p, member) {
  p = p || {};
  const o = {};
  ['name', 'gender', 'idType', 'idNo', 'arcExp', 'birth', 'company', 'address', 'phone'].forEach(k => o[k] = clean_(p[k]));
  o.idNo = o.idNo.toUpperCase();
  need_(o.name, '請填寫姓名');
  need_(o.gender === '男' || o.gender === '女', '請選擇性別');
  need_(o.idType === '身分證' || o.idType === '居留證', '請選擇證件類型');
  const re = o.idType === '身分證' ? /^[A-Z][12]\d{8}$/ : /^[A-Z]([89]|[A-D])\d{8}$/;
  need_(re.test(o.idNo) && chk_(o.idNo), '證件號碼不正確');
  if (o.idType === '居留證') need_(/^\d{4}-\d{2}-\d{2}$/.test(o.arcExp), '請填寫居留證期限');
  need_(/^\d{1,3}\/\d{2}\/\d{2}$/.test(o.birth), '出生年月日格式不正確');
  need_(member || o.company, '請填寫受僱單位');
  need_(o.address.length >= 6, '請填寫完整地址');
  need_(/^09\d{8}$/.test(o.phone), '手機號碼不正確');
  return o;
}
function personCols_(o) {
  return {
    '姓名': o.name, '性別': o.gender, '證件類型': o.idType, '證件號碼': o.idNo,
    '居留證期限': o.idType === '居留證' ? o.arcExp : '', '出生年月日': o.birth,
    '受僱單位': o.company, '聯絡地址': o.address, '手機號碼': o.phone
  };
}
function checkPay_(pay, img) {
  need_(pay.time, '請填寫繳費時間');
  need_(/^\d{5}$/.test(String(pay.last5 || '')), '帳號末五碼須為5位數字');
  need_(img, '請上傳轉帳截圖');
}
function clean_(v) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, '').replace(/^[=+\-@]+/, '').trim().slice(0, 200); }

/* ---------- 試算表工具 ---------- */
function sheet_(name) { return SpreadsheetApp.getActive().getSheetByName(name); }
function rows_(name, cols) {
  const v = sheet_(name).getDataRange().getValues();
  const h = v[0];
  return v.slice(1).map(r => { const o = {}; h.forEach((k, i) => o[k] = String(r[i])); return o; });
}
function findBy_(name, cols, key, val) {
  if (!val) return null;
  const sh = sheet_(name), v = sh.getDataRange().getValues(), h = v[0], ci = h.indexOf(key);
  for (let i = 1; i < v.length; i++) if (String(v[i][ci]) === val) { const o = {}; h.forEach((k, j) => o[k] = String(v[i][j])); return { row: i + 1, obj: o }; }
  return null;
}
function find_(name, cols, tok) { return findBy_(name, cols, 'token', tok); }
function append_(name, cols, obj) { sheet_(name).appendRow(cols.map(c => obj[c] == null ? '' : String(obj[c]))); }
function update_(name, cols, row, obj) {
  const sh = sheet_(name), h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  Object.keys(obj).forEach(k => { const i = h.indexOf(k); if (i >= 0) sh.getRange(row, i + 1).setValue(String(obj[k])); });
}
function cfg_() {
  const o = {};
  CFG_DEFAULTS.forEach(r => o[r[0]] = r[1]);
  const sh = sheet_(SH.cfg);
  if (sh) sh.getDataRange().getValues().slice(1).forEach(r => { if (r[0]) o[String(r[0])] = r[1] instanceof Date ? Utilities.formatDate(r[1], TZ, 'yyyy/MM/dd') : String(r[1]); });
  return o;
}
function ts_() { return Utilities.formatDate(new Date(), TZ, 'yyyy/MM/dd HH:mm:ss'); }
function newToken_() { return Utilities.getUuid().replace(/-/g, '').toUpperCase(); }
function newId_(name) {
  const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const ids = new Set(rows_(name, []).map(r => r['報名編號'] || r['團報編號']));
  for (;;) { let s = ''; for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)]; if (!ids.has(s)) return s; }
}

/* ---------- 後台 ---------- */
function adminAuth_(d) {
  const pw = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  need_(pw, '尚未設定後台密碼，請依部署說明在「指令碼屬性」新增 ADMIN_PASSWORD');
  const cache = CacheService.getScriptCache(), fails = Number(cache.get('adminFails') || 0);
  need_(fails < 5, '密碼錯誤次數過多，請10分鐘後再試');
  if (String(d.pw || '') !== pw) { cache.put('adminFails', String(fails + 1), 600); throw new Error('密碼錯誤'); }
}
function adminList_() {
  const c = cfg_();
  return { ok: true, people: rows_(SH.people, P_COLS), groups: rows_(SH.groups, G_COLS), cfg: c, count: interestCount_(), open: isOpen_(c) };
}
function adminFile_(d) {
  const id = String(d.id || '');
  need_(/^[A-Za-z0-9_-]{10,}$/.test(id), '檔案編號不正確');
  const folderId = PropertiesService.getScriptProperties().getProperty('FOLDER_ID');
  const f = DriveApp.getFileById(id), ps = f.getParents();
  let inside = false;
  while (ps.hasNext()) if (ps.next().getId() === folderId) inside = true;
  need_(inside, '只能讀取報名資料夾內的檔案');
  const b = f.getBlob();
  return { ok: true, data: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
}
const ADMIN_STATUS = ['報名成功', '需補件', '待審核', '待繳費', '已填寫', '待填寫', '意願登記'];
function adminSetStatus_(d) {
  const isG = d.sheet === 'groups', name = isG ? SH.groups : SH.people, cols = isG ? G_COLS : P_COLS;
  const r = findBy_(name, cols, isG ? '團報編號' : '報名編號', String(d.id || ''));
  need_(r, '找不到這筆資料');
  need_(ADMIN_STATUS.indexOf(d.status) >= 0, '狀態不正確');
  if (d.status === '需補件') need_(clean_(d.note), '請寫下要學員補什麼');
  const t = ts_();
  update_(name, cols, r.row, { '狀態': d.status, '審核備註': d.status === '需補件' ? clean_(d.note) : '', '審核時間': t, '更新時間': t });
  return { ok: true, at: t };
}
function adminSaveCfg_(d) {
  const sh = sheet_(SH.cfg), v = sh.getDataRange().getValues(), keys = CFG_DEFAULTS.map(r => r[0]);
  Object.keys(d.cfg || {}).forEach(k => {
    if (keys.indexOf(k) < 0) return;
    const val = clean_(d.cfg[k]);
    let row = -1;
    for (let i = 1; i < v.length; i++) if (String(v[i][0]) === k) row = i + 1;
    if (row < 0) { sh.appendRow([k, val]); } else sh.getRange(row, 2).setValue(val);
  });
  return { ok: true, cfg: cfg_() };
}

/* ---------- 雲端硬碟 ---------- */
function saveFile_(dataUrl, name) {
  const m = String(dataUrl || '').match(/^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/);
  need_(m, '檔案格式不正確');
  need_(m[2].length < 12 * 1024 * 1024, '檔案太大');
  const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name.replace(/[\\/:*?"<>|]/g, '_')));
  return file.getId();
}
