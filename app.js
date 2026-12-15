'use strict';
{
const API = (window.OSH_CONFIG || {}).API_URL || '';
const DEMO = !API;
const app = document.getElementById('app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const DEFAULT_CFG = {
  報名承辦單位: '○○○', 訓練單位: '○○○協會',
  課程日期: '待公布', 上課時間: '待公布', 上課地點: '待公布', 課程費用: '待公布',
  承辦人姓名: '請填寫', 承辦人電話: '00000000',
  收款銀行: '待公布', 收款帳號: '待公布', 戶名: '待公布', 開班門檻: '60'
};
let CFG = { ...DEFAULT_CFG };
let STAT = { count: 0, open: false };
const threshold = () => Number(CFG.開班門檻) || 60;

/* ---------- 狀態與草稿 ---------- */
const blank = () => ({
  mode: '', step: 0, token: '',
  person: { name: '', gender: '', idType: '身分證', idNo: '', arcExp: '', by: '', bm: '', bd: '', company: '', address: '', phone: '' },
  files: { front: '', back: '', sig: '', pay: '' }, sigAt: '',
  pay: { choice: '', time: '', last5: '' },
  group: { company: '', taxId: '', contact: '', phone: '', members: [{ name: '', phone: '' }] }
});
let S = blank();
const DRAFT = 'osh_draft_v1';
function saveDraft() {
  try { const { files, ...rest } = S; localStorage.setItem(DRAFT + (S.token || ''), JSON.stringify(rest)); } catch (e) {}
}
function loadDraft(tok) {
  try { const d = JSON.parse(localStorage.getItem(DRAFT + (tok || '')) || 'null'); if (d) S = { ...blank(), ...d, files: blank().files }; } catch (e) {}
}
function clearDraft() { try { localStorage.removeItem(DRAFT + (S.token || '')); } catch (e) {} }

/* ---------- 後端呼叫（未設定網址時為示範模式） ---------- */
async function api(action, data = {}) {
  if (DEMO) return demo(action, data);
  const r = await fetch(API, { method: 'POST', body: JSON.stringify({ action, ...data }) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || '伺服器錯誤');
  return j;
}
async function apiGet(params) {
  if (DEMO) return demo(params.action, params);
  const r = await fetch(API + '?' + new URLSearchParams(params));
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || '伺服器錯誤');
  return j;
}
const rid = n => { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; const b = crypto.getRandomValues(new Uint8Array(n)); for (const x of b) s += a[x % a.length]; return s; };
function demoDb() { try { return JSON.parse(localStorage.getItem('osh_demo') || '{"p":{},"g":{}}'); } catch (e) { return { p: {}, g: {} }; } }
function demoSave(db) { try { localStorage.setItem('osh_demo', JSON.stringify(db)); } catch (e) {} }
function demo(action, d) {
  const db = demoDb();
  const DEMO_BASE = 57;
  const icount = () => DEMO_BASE + Object.values(db.p).filter(p => p.interest).length + Object.values(db.g).filter(g => g.interest).reduce((s, g) => s + g.planned, 0);
  const iopen = () => icount() >= 60;
  if (action === 'config') return { ok: true, cfg: DEFAULT_CFG, count: icount(), open: iopen() };
  if (action === 'registerInterest') {
    const t = rid(20), id = rid(6);
    if (d.kind === 'person') {
      if (Object.values(db.p).some(p => p.interest && p.phone === d.phone)) throw new Error('這支手機已經登記過了；如果找不到專屬連結，請聯絡承辦人');
      db.p[t] = { id, name: d.name, phone: d.phone, status: '意願登記', note: '', mode: '個人', interest: true };
    } else db.g[t] = { id, company: d.company, taxId: d.taxId, contact: d.contact, phone: d.phone, planned: +d.planned, status: '意願登記', note: '', members: [], interest: true };
    demoSave(db); return { ok: true, id, token: t, count: icount(), open: iopen() };
  }
  if (action === 'submitIndividual') {
    if (!iopen()) throw new Error('目前尚未開放報名');
    const old = d.token ? db.p[d.token] : null;
    if (d.token && (!old || old.status !== '意願登記')) throw new Error('連結無效或已經報名過了');
    const t = d.token || rid(20), id = old ? old.id : rid(6);
    db.p[t] = { ...(old || {}), id, name: d.person.name, status: d.pay.choice === 'now' ? '待審核' : '待繳費', note: '', mode: '個人' }; demoSave(db);
    return { ok: true, id, token: t };
  }
  if (action === 'createGroup') {
    if (!iopen()) throw new Error('目前尚未開放報名');
    const old = d.token ? db.g[d.token] : null;
    if (d.token && (!old || old.status !== '意願登記')) throw new Error('連結無效或已經填過名單了');
    const gt = d.token || rid(20), gid = old ? old.id : rid(6);
    const members = d.group.members.map(m => { const t = rid(20); db.p[t] = { id: rid(6), name: m.name, phone: m.phone, status: '待填寫', note: '', mode: '團報', group: gt }; return { name: m.name, token: t }; });
    db.g[gt] = { ...(old || {}), id: gid, company: d.group.company, status: d.pay.choice === 'now' ? '待審核' : '待繳費', note: '', members: members.map(m => m.token) };
    demoSave(db); return { ok: true, id: gid, token: gt, members };
  }
  if (action === 'submitMember') { const p = db.p[d.token]; if (!p) throw new Error('連結無效'); p.status = '已填寫'; p.name = d.person.name; demoSave(db); return { ok: true, id: p.id }; }
  if (action === 'resubmit') {
    const p = db.p[d.token] || db.g[d.token]; if (!p) throw new Error('連結無效');
    p.status = '待審核'; p.note = ''; demoSave(db); return { ok: true };
  }
  if (action === 'status') {
    const p = db.p[d.token];
    if (p) {
      const g = p.group ? db.g[p.group] : null;
      return { ok: true, kind: 'person', id: p.id, name: p.name, status: p.status, note: p.note, mode: p.mode, company: g ? g.company : '', groupStatus: g ? g.status : '', prefill: (p.status === '待填寫' || p.status === '意願登記') ? { name: p.name, phone: p.phone } : null, cfg: DEFAULT_CFG, count: icount(), open: iopen() };
    }
    const g = db.g[d.token];
    if (g) return { ok: true, kind: 'group', id: g.id, company: g.company, status: g.status, note: g.note, members: g.members.map(t => ({ name: db.p[t].name, status: db.p[t].status, token: t })), prefill: g.status === '意願登記' ? { company: g.company, taxId: g.taxId, contact: g.contact, phone: g.phone, planned: g.planned } : null, cfg: DEFAULT_CFG, count: icount(), open: iopen() };
    throw new Error('找不到這筆報名，請確認連結是否完整');
  }
  throw new Error('未知動作');
}

/* ---------- 檢查 ---------- */
const L = 'ABCDEFGHJKLMNPQRSTUVXYWZIO';
function chk(id) {
  const a = L.indexOf(id[0]) + 10;
  const n2 = /[A-Z]/.test(id[1]) ? (L.indexOf(id[1]) + 10) % 10 : +id[1];
  const n = [Math.floor(a / 10), a % 10, n2, ...id.slice(2).split('').map(Number)];
  const w = [1, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1];
  return n.reduce((s, v, i) => s + v * w[i], 0) % 10 === 0;
}
function validId(id, type) {
  if (type === '身分證') return /^[A-Z][12]\d{8}$/.test(id) && chk(id);
  return /^[A-Z]([89]|[A-D])\d{8}$/.test(id) && chk(id);
}
function validTax(t) {
  if (!/^\d{8}$/.test(t)) return false;
  const w = [1, 2, 1, 2, 1, 2, 4, 1]; let s = 0;
  for (let i = 0; i < 8; i++) { const p = +t[i] * w[i]; s += Math.floor(p / 10) + p % 10; }
  return s % 5 === 0 || (t[6] === '7' && (s + 1) % 5 === 0);
}
const validPhone = p => /^09\d{8}$/.test(p);
function courseDate() {
  const m = String(CFG.課程日期).match(/(\d{2,4})\D+(\d{1,2})\D+(\d{1,2})/);
  if (m) { let y = +m[1]; if (y < 1000) y += 1911; return new Date(y, +m[2] - 1, +m[3]); }
  const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate());
}
function birthDate(p) {
  const y = +p.by + 1911, m = +p.bm, d = +p.bd;
  const dt = new Date(y, m - 1, d);
  return (p.by && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) ? dt : null;
}
function ageAt(b, at) { let a = at.getFullYear() - b.getFullYear(); if (at.getMonth() < b.getMonth() || (at.getMonth() === b.getMonth() && at.getDate() < b.getDate())) a--; return a; }
const roc = p => `${+p.by}/${String(p.bm).padStart(2, '0')}/${String(p.bd).padStart(2, '0')}`;
function nowRoc() { const d = new Date(); return `民國 ${d.getFullYear() - 1911} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }

/* ---------- 圖片：縮圖＋浮水印 ---------- */
async function processImage(file, wm) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, 1600 / Math.max(w, h));
    w = Math.round(w * k); h = Math.round(h * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
    if (wm) {
      const fs = Math.max(16, Math.round(Math.max(w, h) / 24)), t = '僅供職安卡申請使用';
      x.save(); x.translate(w / 2, h / 2); x.rotate(-Math.PI / 6);
      x.font = `600 ${fs}px "PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif`;
      x.fillStyle = 'rgba(50,50,50,.32)'; x.textBaseline = 'middle';
      const tw = x.measureText(t).width + fs * 1.6, step = fs * 2.6, D = Math.hypot(w, h);
      let r = 0;
      for (let yy = -D; yy < D; yy += step, r++) for (let xx = -D + (r % 2) * tw / 2; xx < D; xx += tw) x.fillText(t, xx, yy);
      x.restore();
    }
    return c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- 簽名板 ---------- */
function openSign(done) {
  const o = document.createElement('div'); o.className = 'sigpad';
  o.innerHTML = `<div class="top"><b>請在下方空白處用手指簽名</b><span>手機可以橫放，簽得比較大；轉向後需重新簽。簽完按下方「確認簽名」（電腦可按 Enter）。</span></div><canvas></canvas><div class="bot"><button class="ghost" data-a="x">取消</button><button class="ghost" data-a="r">重簽</button><button class="primary" data-a="ok">確認簽名</button></div>`;
  document.body.append(o); document.body.style.overflow = 'hidden';
  const cv = o.querySelector('canvas'); let ctx, drawn = false, last = null;
  const size = () => { const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; cv.width = r.width * d; cv.height = r.height * d; ctx = cv.getContext('2d'); ctx.scale(d, d); ctx.lineWidth = 3.2; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#111'; drawn = false; };
  size(); const ro = new ResizeObserver(size); ro.observe(cv);
  const pt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); last = pt(e); ctx.beginPath(); ctx.arc(last[0], last[1], 1.4, 0, 7); ctx.fill(); drawn = true; });
  cv.addEventListener('pointermove', e => { if (!last) return; const p = pt(e); ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...p); ctx.stroke(); last = p; });
  const up = () => { last = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const key = e => { if (e.key === 'Enter') { e.preventDefault(); o.querySelector('[data-a=ok]').click(); } if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  const close = () => { ro.disconnect(); document.removeEventListener('keydown', key); o.remove(); document.body.style.overflow = ''; };
  o.addEventListener('click', e => {
    const a = e.target.dataset.a; if (!a) return;
    if (a === 'x') close();
    if (a === 'r') size();
    if (a === 'ok') {
      if (!drawn) { alertBox('請先簽名再按確認'); return; }
      const W = cv.width, H = cv.height, px = cv.getContext('2d').getImageData(0, 0, W, H).data;
      let x0 = W, y0 = H, x1 = 0, y1 = 0;
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (px[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const pad = 16; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W, x1 + pad); y1 = Math.min(H, y1 + pad);
      const cw = x1 - x0, ch = y1 - y0, k = Math.min(1, 900 / cw), t = document.createElement('canvas');
      t.width = Math.round(cw * k); t.height = Math.round(ch * k); t.getContext('2d').drawImage(cv, x0, y0, cw, ch, 0, 0, t.width, t.height);
      close(); done(t.toDataURL('image/png'));
    }
  });
}
function alertBox(msg) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:#16191d;color:#fff;padding:12px 18px;border-radius:10px;z-index:60;font-weight:600;max-width:90vw';
  d.textContent = msg; document.body.append(d); setTimeout(() => d.remove(), 2600);
}

/* ---------- 共用片段 ---------- */
const head = (i, n, t) => `<div class="step">步驟 ${i}／${n}</div><div class="bar"><i style="width:${Math.round(i / n * 100)}%"></i></div><h1>${t}</h1>`;
const courseInfo = () => `<dl class="info"><dt>課程日期</dt><dd>${esc(CFG.課程日期)}</dd><dt>上課時間</dt><dd>${esc(CFG.上課時間)}</dd><dt>上課地點</dt><dd>${esc(CFG.上課地點)}</dd><dt>課程費用</dt><dd>${esc(CFG.課程費用)}</dd></dl>`;
const contact = () => `承辦人：${esc(CFG.承辦人姓名)}　電話：${esc(CFG.承辦人電話)}`;
const consentText = () => `
<p><b>${esc(CFG.報名承辦單位)}</b>（以下簡稱報名承辦單位）受託辦理本課程報名，並將資料提供予<b>${esc(CFG.訓練單位)}</b>（以下簡稱訓練單位）辦理訓練。依個人資料保護法第8條，告知下列事項：</p>
<ol>
<li><b>蒐集目的：</b>辦理營造作業安全訓練之報名、繳費確認、報到、上課錄影拍照、測驗、核發臺灣職安卡，並依「營造作業安全訓練實施要點」向勞動部職業安全衛生署（以下簡稱職安署）報請備查。</li>
<li><b>資料類別：</b>姓名、性別、身分證統一編號或居留證號、居留證有效期限、出生年月日、受僱單位、聯絡地址、手機號碼、身分證件影本、簽名、繳費資訊、上課錄影及照片、簽到退紀錄、測驗成績。</li>
<li><b>利用期間：</b>自蒐集日起至訓練結束後3年；法令另有規定者，從其規定。期滿即刪除或銷毀。</li>
<li><b>利用地區：</b>中華民國境內。</li>
<li><b>利用對象及方式：</b>報名承辦單位提供予訓練單位；訓練單位上傳至職安署營造作業安全訓練資料管理平臺；並供事業單位辦理工地進場查核、勞動檢查機構執行檢查。以紙本或電子方式處理。</li>
<li><b>當事人權利：</b>您得向報名承辦單位請求查詢、閱覽、製給複製本、補充或更正、停止蒐集處理利用或刪除；但依法令須保存者，不在此限。</li>
<li><b>不提供之影響：</b>未提供完整正確之資料，將無法完成報名、受訓及核發臺灣職安卡。</li>
<li><b>證件影本：</b>已加註「僅供職安卡申請使用」浮水印，不作其他用途。</li>
</ol>`;
const field = (key, label, input, hint = '') => `<div class="f" data-k="${key}"><span class="lb">${label}<em>*</em></span>${input}${hint ? `<span class="hint">${hint}</span>` : ''}<span class="err" hidden></span></div>`;
function setErr(key, msg) {
  const f = app.querySelector(`[data-k="${key}"]`); if (!f) return;
  f.classList.toggle('bad', !!msg); const e = f.querySelector('.err'); e.hidden = !msg; e.textContent = msg || '';
}
function payBox(amountText) {
  return `<dl class="info" style="margin-bottom:14px"><dt>應繳金額</dt><dd>${esc(amountText)}</dd><dt>收款銀行</dt><dd>${esc(CFG.收款銀行)}</dd><dt>收款帳號</dt><dd>${esc(CFG.收款帳號)}</dd><dt>戶名</dt><dd>${esc(CFG.戶名)}</dd></dl>`;
}
function payFields(required) {
  return field('time', '繳費日期時間', `<input type="datetime-local" id="pTime" value="${esc(S.pay.time)}">`) +
    field('last5', '匯款帳號末五碼', `<input id="pLast5" inputmode="numeric" maxlength="5" placeholder="例：12345" value="${esc(S.pay.last5)}">`, '轉帳或匯款的「轉出帳號」最後五碼') +
    `<div data-k="payimg"><b>轉帳截圖或匯款單照片${required ? '<em style="color:var(--red);font-style:normal">*</em>' : ''}</b>${upBox('pay', '轉帳截圖')}<span class="err" hidden></span></div>`;
}
function upBox(key, label) {
  const v = S.files[key];
  return `<div class="up">${v ? `<img src="${v}" alt="${label}">` : `<div class="ph">尚未上傳${label}</div>`}<label>${v ? '重新拍照／選擇' : '拍照或選擇照片'}<input type="file" accept="image/*" data-up="${key}"></label></div>`;
}
function bindUploads(after) {
  app.querySelectorAll('[data-up]').forEach(inp => inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return;
    const k = inp.dataset.up; inp.closest('.up').querySelector('label').firstChild.textContent = '處理中…';
    try { S.files[k] = await processImage(f, k !== 'pay'); } catch (e) { alertBox('這張照片無法讀取，請換一張'); }
    KEEP = true; after();
  }));
}
function readPay() {
  S.pay.time = document.getElementById('pTime')?.value || '';
  S.pay.last5 = (document.getElementById('pLast5')?.value || '').trim();
}
function checkPay() {
  let ok = true;
  if (!S.pay.time) { setErr('time', '請選擇繳費日期時間'); ok = false; } else setErr('time');
  if (!/^\d{5}$/.test(S.pay.last5)) { setErr('last5', '請輸入5位數字'); ok = false; } else setErr('last5');
  if (!S.files.pay) { setErr('payimg', '請上傳轉帳截圖'); ok = false; } else setErr('payimg');
  return ok;
}
const payTime = t => t ? t.replace('T', ' ') : '';

/* ---------- 畫面 ---------- */
let KEEP = false;
function render(html, after) {
  const y = window.scrollY;
  app.innerHTML = (DEMO ? '<div class="demo">示範模式：資料只存在這支手機，不會送出。</div>' : '') + html;
  window.scrollTo(0, KEEP ? y : 0); KEEP = false; after && after();
}

function countBox() {
  const th = threshold(), w = Math.min(100, Math.round(STAT.count / th * 100));
  return `<div class="card cnt"><div class="cnum">目前已登記 <b>${STAT.count}</b>／${th} 人</div><div class="bar big"><i style="width:${w}%"></i></div>
<p class="muted" style="margin:0">${STAT.open ? '現在開放正式報名。' : STAT.count >= th ? '人數已達門檻，正在安排開課。請先登記意願，開放報名時會通知您，再用專屬連結繼續。' : `滿 ${th} 人後安排開課並開放正式報名；請先登記意願，開放後用專屬連結繼續。`}</p></div>`;
}
function vNotice(ctx) {
  const member = ctx === true || ctx === 'member';
  const label = member ? '可以配合，繼續' : STAT.open ? '可以配合，繼續報名' : '可以配合，先登記意願';
  render(`<div class="card"><h1>報名前請先閱讀</h1>
<p>依「營造安全衛生設施標準」第11條之2，自<b>民國116年7月1日</b>起，進入營繕工程工作場所作業前，須完成<b>營造作業安全訓練</b>並取得<b>臺灣職安卡</b>。</p>
<p>依「營造作業安全訓練實施要點」：</p>
<ul><li>課程共6小時：一般安全衛生知識3小時、營造作業安全知識3小時（第12點）。</li>
<li>須本人親自報到、簽到、簽退；當天實際上課滿6小時，才能參加測驗（第8點）。</li>
<li>訓練全程錄影，並每小時拍照存證（第9點）。</li>
<li>測驗合格後核發臺灣職安卡，為手機虛擬卡，不發實體卡（第13點）。</li></ul>
<h2 style="margin-top:16px">本次課程</h2>${courseInfo()}</div>
<div class="warn"><h2>報名前，您必須同意配合以下事項</h2><ol>
<li>繳費後不退費<small>因本單位因素停課或改期者，全額退費。</small></li>
<li>全程錄影<small>上課期間全程錄影，並每小時拍照存證。</small></li>
<li>全程出席<small>須本人親自出席滿6小時，遲到、早退或代課將無法參加測驗。</small></li></ol></div>
${member ? '' : countBox()}
<div class="btns"><button class="danger" id="no">無法配合</button><button class="primary" id="yes">${label}</button></div>`, () => {
    document.getElementById('no').onclick = vEnd;
    document.getElementById('yes').onclick = () => {
      if (member) { S.step = 1; return memberFlow(); }
      if (!STAT.open) return vInterest();
      if (ctx === 'resume') { S.step = 1; saveDraft(); return S.mode === 'group' ? groupFlow() : personFlow(); }
      vMode();
    };
  });
}

/* --- 意願登記 --- */
function vInterest(kind = 'person', vals = {}) {
  const v = k => esc(vals[k] || '');
  render(`<div class="card"><h1>登記報名意願</h1>
<p>人數滿 ${threshold()} 人、確定開課後才會開放正式報名。請先留下聯絡資料，開放後用專屬連結回來填寫報名資料，已填的內容會自動帶入。</p>
${field('kind', '登記身分', `<div class="seg"><label><input type="radio" name="ik" value="person"${kind === 'person' ? ' checked' : ''}>個人</label><label><input type="radio" name="ik" value="group"${kind === 'group' ? ' checked' : ''}>團體（雇主）</label></div>`)}
${kind === 'person' ? field('iname', '姓名', `<input id="iname" autocomplete="name" placeholder="例：王大明" value="${v('iname')}">`) +
    field('iphone', '手機號碼', `<input id="iphone" type="tel" inputmode="numeric" maxlength="10" placeholder="例：0912345678" value="${v('iphone')}">`, '09開頭共10碼')
  : field('ico', '公司或工班名稱', `<input id="ico" placeholder="例：○○工程行" value="${v('ico')}">`) +
    field('itax', '統一編號', `<input id="itax" inputmode="numeric" maxlength="8" placeholder="8位數字" value="${v('itax')}">`) +
    field('icon', '聯絡人', `<input id="icon" placeholder="例：陳先生" value="${v('icon')}">`) +
    field('iphone', '聯絡電話', `<input id="iphone" type="tel" inputmode="numeric" placeholder="例：0912345678" value="${v('iphone')}">`) +
    field('iplan', '預計報名人數', `<input id="iplan" type="number" inputmode="numeric" min="1" max="200" placeholder="例：8" value="${v('iplan')}">`, '學員姓名等開放報名後再填')}
</div><div class="btns"><button class="ghost" id="back">上一步</button><button class="primary" id="next">送出登記</button></div>`, () => {
    const read = () => { const o = {}; ['iname', 'iphone', 'ico', 'itax', 'icon', 'iplan'].forEach(k => { const e = document.getElementById(k); if (e) o[k] = e.value.trim(); }); return o; };
    app.querySelectorAll('input[name=ik]').forEach(r => r.onchange = () => { KEEP = true; vInterest(r.value, read()); });
    document.getElementById('back').onclick = () => vNotice(false);
    document.getElementById('next').onclick = async () => {
      const o = read(); let ok = true; const t = (k, m) => { setErr(k, m); if (m) ok = false; };
      const ph = (o.iphone || '').replace(/\D/g, '');
      if (kind === 'person') { t('iname', o.iname ? '' : '請填寫姓名'); t('iphone', validPhone(ph) ? '' : '手機號碼須為09開頭的10碼數字'); }
      else {
        t('ico', o.ico ? '' : '請填寫名稱'); t('itax', validTax(o.itax || '') ? '' : '統一編號不正確，請再核對');
        t('icon', o.icon ? '' : '請填寫聯絡人'); t('iphone', /^0\d{8,9}$/.test(ph) ? '' : '請填寫正確的電話號碼');
        const n = Number(o.iplan); t('iplan', Number.isInteger(n) && n >= 1 && n <= 200 ? '' : '請填 1～200 的整數');
      }
      if (!ok) return;
      const b = document.getElementById('next'); b.disabled = true; b.textContent = '送出中…';
      try {
        const r = await api('registerInterest', kind === 'person' ? { kind, name: o.iname, phone: ph } : { kind, company: o.ico, taxId: o.itax, contact: o.icon, phone: ph, planned: Number(o.iplan) });
        STAT = { count: r.count, open: r.open }; vInterestDone(r, kind);
      } catch (e) { b.disabled = false; b.textContent = '送出登記'; alertBox('送出失敗：' + e.message); }
    };
  });
}
function vInterestDone(r, kind) {
  const url = location.origin + location.pathname + (kind === 'group' ? '#g-' : '#t-') + r.token;
  render(`<div class="card"><h1>已完成意願登記</h1><p>登記編號</p><p class="code">${esc(r.id)}</p>
<p><b>您的專屬連結（請截圖或加入書籤）</b></p><div class="link">${esc(url)}</div>
<div class="btns" style="margin-top:8px"><button class="ghost" id="cp">複製連結</button></div>
<p style="margin-top:12px">${r.open ? '<b>現在已開放報名，可以直接繼續。</b>' : `開放報名時會通知您，請用這個連結回來繼續填寫${kind === 'group' ? '學員名單' : '報名資料'}。`}</p>
${r.open ? `<a class="primary" style="display:grid;place-items:center;min-height:50px;border-radius:10px;text-decoration:none;color:#fff;font-weight:700" href="${esc(url)}">繼續報名</a>` : ''}
<p class="muted" style="margin-top:14px">${contact()}</p></div>${countBox()}`, () => copyBtn('cp', url));
}
function vWaiting(tok, r, kind) {
  const url = location.origin + location.pathname + (kind === 'group' ? '#g-' : '#t-') + tok;
  render(`<div class="card"><h1>已完成意願登記</h1>
<dl class="info"><dt>登記編號</dt><dd>${esc(r.id)}</dd><dt>${kind === 'group' ? '單位' : '姓名'}</dt><dd>${esc(kind === 'group' ? r.company : r.name)}</dd>${kind === 'group' ? `<dt>預計人數</dt><dd>${esc(r.prefill?.planned)}</dd>` : ''}</dl>
<p style="margin-top:12px">目前尚未開放正式報名。開放後會通知您，打開這個連結就能繼續填寫。</p>
<div class="link">${esc(url)}</div><button class="ghost" id="cp">複製連結</button></div>${countBox()}<p class="foot">${contact()}</p>`, () => copyBtn('cp', url));
}
function vEnd() {
  render(`<div class="card"><h1>無法報名</h1><p>本課程須配合「繳費後不退費、全程錄影、全程出席」，無法配合者恕無法報名。</p><p class="muted">如有疑問，請聯絡${contact()}。</p><p class="muted">您現在可以直接關閉此頁面。</p></div>`);
}
function vMode() {
  render(`<div class="card"><h1>選擇報名方式</h1><div class="choice">
<button id="m1">個人報名<small>自己填寫資料、上傳證件、簽名、繳費。</small></button>
<button id="m2">雇主團報<small>由雇主填寫公司資料與學員名單並統一繳費，每位學員再用各自的連結填資料和簽名。</small></button></div></div>
<div class="btns"><button class="ghost" id="back">上一步</button></div>`, () => {
    document.getElementById('m1').onclick = () => { S.mode = 'person'; S.step = 1; saveDraft(); personFlow(); };
    document.getElementById('m2').onclick = () => { S.mode = 'group'; S.step = 1; saveDraft(); groupFlow(); };
    document.getElementById('back').onclick = () => vNotice(false);
  });
}

/* --- 個資告知 --- */
function vPrivacy(i, n, next, back, isGroup) {
  render(`<div class="card">${head(i, n, '個人資料與繳費說明')}
<p>報名需要蒐集您的個人資料，並上傳身分證件，用途是辦理職安卡訓練與向職安署報備。請閱讀以下告知事項，後面的步驟會請您簽名同意。</p>
<div class="consent">${consentText()}</div>
<h2 style="margin-top:16px">繳費方式</h2>
<p>${isGroup ? '團報由雇主統一繳費。' : ''}請以轉帳或匯款繳費，繳費後上傳轉帳截圖或匯款單照片，也可以先送出報名、之後再補傳。</p>${payBox(CFG.課程費用 + (isGroup ? '（每人）' : ''))}</div>
<div class="btns"><button class="ghost" id="back">上一步</button><button class="primary" id="next">我已了解，下一步</button></div>`, () => {
    document.getElementById('next').onclick = next; document.getElementById('back').onclick = back;
  });
}

/* --- 個人資料 --- */
function vInfo(i, n, next, back, lockCompany) {
  const p = S.person;
  const sel = (v, opts) => opts.map(o => `<option${o === v ? ' selected' : ''}>${o}</option>`).join('');
  render(`<div class="card">${head(i, n, '申請職安卡課程個人資料')}
<p class="muted">請依證件上的資料填寫。</p>
${field('idType', '證件類型', `<div class="seg"><label><input type="radio" name="idType" value="身分證"${p.idType === '身分證' ? ' checked' : ''}>身分證</label><label><input type="radio" name="idType" value="居留證"${p.idType === '居留證' ? ' checked' : ''}>居留證</label></div>`)}
${field('name', '姓名', `<input id="name" autocomplete="name" placeholder="例：王大明" value="${esc(p.name)}">`, p.idType === '居留證' ? '請依居留證上的姓名填寫' : '須與身分證相同')}
${field('gender', '性別', `<div class="seg"><label><input type="radio" name="gender" value="男"${p.gender === '男' ? ' checked' : ''}>男</label><label><input type="radio" name="gender" value="女"${p.gender === '女' ? ' checked' : ''}>女</label></div>`)}
${field('idNo', p.idType === '居留證' ? '居留證號' : '身分證字號', `<input id="idNo" autocapitalize="characters" maxlength="10" placeholder="例：A123456789" value="${esc(p.idNo)}">`, '英文字母會自動轉成大寫')}
${p.idType === '居留證' ? field('arcExp', '居留證有效期限', `<input type="date" id="arcExp" value="${esc(p.arcExp)}">`, '居留證上的「居留期限」') : ''}
${field('birth', '出生年月日（民國）', `<div class="row3"><input id="by" inputmode="numeric" maxlength="3" placeholder="年，例：75" value="${esc(p.by)}"><input id="bm" inputmode="numeric" maxlength="2" placeholder="月" value="${esc(p.bm)}"><input id="bd" inputmode="numeric" maxlength="2" placeholder="日" value="${esc(p.bd)}"></div>`, '例：民國75年3月18日，填 75、3、18')}
${field('company', '受僱或受指揮監督單位', `<input id="company" placeholder="例：○○工程行" value="${esc(p.company)}"${lockCompany ? ' readonly' : ''}>`, lockCompany ? '由雇主團報帶入' : '您目前工作的公司或工班名稱')}
${field('address', '聯絡地址', `<input id="address" autocomplete="street-address" placeholder="例：臺北市○○區○○路○號○樓" value="${esc(p.address)}">`, '請填可收到信件的地址')}
${field('phone', '手機號碼', `<input id="phone" type="tel" inputmode="numeric" maxlength="10" placeholder="例：0912345678" value="${esc(p.phone)}">`, '09開頭共10碼，不用加 -')}
</div><div class="btns"><button class="ghost" id="back">上一步</button><button class="primary" id="next">下一步</button></div>`, () => {
    const read = () => {
      const v = id => (document.getElementById(id)?.value || '').trim();
      p.name = v('name'); p.idNo = v('idNo').toUpperCase(); p.by = v('by'); p.bm = v('bm'); p.bd = v('bd');
      if (!lockCompany) p.company = v('company');
      p.address = v('address'); p.phone = v('phone').replace(/\D/g, ''); p.arcExp = v('arcExp');
      p.gender = app.querySelector('input[name=gender]:checked')?.value || '';
      saveDraft();
    };
    app.querySelectorAll('input[name=idType]').forEach(r => r.onchange = () => { read(); p.idType = r.value; KEEP = true; vInfo(i, n, next, back, lockCompany); });
    const idEl = document.getElementById('idNo'); idEl.oninput = () => { const s = idEl.selectionStart; idEl.value = idEl.value.toUpperCase(); idEl.setSelectionRange(s, s); };
    const live = { name: () => p.name ? '' : '請填寫姓名', idNo: () => validId(p.idNo, p.idType) ? '' : `${p.idType === '居留證' ? '居留證號' : '身分證字號'}格式或檢查碼不正確，請再核對一次`, address: () => p.address.length >= 6 ? '' : '請填寫完整地址', phone: () => validPhone(p.phone) ? '' : '手機號碼須為09開頭的10碼數字', company: () => p.company ? '' : '請填寫單位名稱' };
    Object.keys(live).forEach(k => { const el = document.getElementById(k); el && el.addEventListener('blur', () => { read(); if (el.value) setErr(k, live[k]()); }); });
    document.getElementById('back').onclick = () => { read(); back(); };
    document.getElementById('next').onclick = () => {
      read(); let ok = true;
      const t = (k, m) => { setErr(k, m); if (m) ok = false; };
      Object.keys(live).forEach(k => t(k, live[k]()));
      t('gender', p.gender ? '' : '請選擇性別');
      const b = birthDate(p);
      t('birth', b ? '' : '請填寫正確的民國出生年月日');
      if (p.idType === '居留證') {
        const e = p.arcExp ? new Date(p.arcExp + 'T00:00') : null;
        t('arcExp', !e ? '請選擇居留證有效期限' : e < courseDate() ? '居留證在開課日前就到期，請先完成延期再報名' : '');
      }
      if (!ok) { app.querySelector('.bad')?.scrollIntoView({ block: 'center' }); return; }
      if (ageAt(b, courseDate()) < 18) return vMinor();
      next();
    };
  });
}
function vMinor() {
  render(`<div class="card"><h1>未滿18歲請電話聯絡</h1><p>依規定，未滿18歲的學員須以紙本簽署個資同意書，並由法定代理人（父母或監護人）共同簽名，無法在線上完成報名。</p><p>請直接聯絡承辦人，我們會協助您用紙本辦理：</p><p style="font-size:20px"><b>${esc(CFG.承辦人姓名)}</b><br><a href="tel:${esc(CFG.承辦人電話)}">${esc(CFG.承辦人電話)}</a></p></div>
<div class="btns"><button class="ghost" id="back">出生日期填錯了，回上一步</button></div>`, () => { document.getElementById('back').onclick = () => (S.mode === 'member' ? memberFlow() : personFlow()); });
}

/* --- 證件 --- */
function vIds(i, n, next, back) {
  const t = S.person.idType;
  render(`<div class="card">${head(i, n, '上傳' + t)}
<p>請上傳<b>${t}正面、反面</b>照片。系統會自動壓上「僅供職安卡申請使用」浮水印。</p>
<ul class="muted"><li>證件平放，四個角都要拍進去</li><li>避免反光、模糊，字要看得清楚</li><li>須為有效證件${t === '居留證' ? '，並可合法在臺工作' : ''}</li></ul>
<div data-k="front"><b>${t}正面</b>${upBox('front', t + '正面')}<span class="err" hidden></span></div>
<div data-k="back"><b>${t}反面</b>${upBox('back', t + '反面')}<span class="err" hidden></span></div>
</div><div class="btns"><button class="ghost" id="back">上一步</button><button class="primary" id="next">照片清楚，下一步</button></div>`, () => {
    bindUploads(() => vIds(i, n, next, back));
    document.getElementById('back').onclick = back;
    document.getElementById('next').onclick = () => {
      setErr('front', S.files.front ? '' : '請上傳正面照片'); setErr('back', S.files.back ? '' : '請上傳反面照片');
      if (S.files.front && S.files.back) next();
    };
  });
}

/* --- 同意書簽名 --- */
function vSign(i, n, next, back, nextLabel) {
  const p = S.person;
  render(`<div class="card">${head(i, n, '個人資料同意書簽名')}
<dl class="info" style="margin-bottom:12px"><dt>姓名</dt><dd>${esc(p.name)}</dd><dt>${p.idType === '居留證' ? '居留證號' : '身分證字號'}</dt><dd>${esc(p.idNo)}</dd><dt>出生年月日</dt><dd>民國 ${esc(roc(p))}</dd><dt>手機</dt><dd>${esc(p.phone)}</dd></dl>
<div class="consent">${consentText()}</div>
<p style="margin-top:12px"><b>本人已閱讀並瞭解上述告知事項，同意報名承辦單位及訓練單位於上述範圍內蒐集、處理及利用本人之個人資料。</b></p>
<div data-k="sig"><button class="sigbox" id="sig">${S.files.sig ? `<img src="${S.files.sig}" alt="簽名">` : '點這裡開啟簽名板'}</button><span class="err" hidden></span></div>
${S.files.sig ? `<p class="muted" style="margin-top:6px">簽署時間：${esc(S.sigAt)}　要重簽請再點一次簽名欄。</p>` : ''}
</div><div class="btns"><button class="ghost" id="back">上一步</button><button class="primary" id="next">${nextLabel}</button></div>`, () => {
    document.getElementById('sig').onclick = () => openSign(d => { S.files.sig = d; S.sigAt = nowRoc(); KEEP = true; vSign(i, n, next, back, nextLabel); });
    document.getElementById('back').onclick = back;
    document.getElementById('next').onclick = () => { if (!S.files.sig) return setErr('sig', '請先簽名'); next(); };
  });
}

/* --- 繳費 --- */
function vPay(i, n, next, back, amount) {
  const c = S.pay.choice;
  render(`<div class="card">${head(i, n, '繳費資訊')}${payBox(amount)}
${field('choice', '是否現在上傳繳費資料', `<div class="seg"><label><input type="radio" name="pc" value="now"${c === 'now' ? ' checked' : ''}>已繳費，現在上傳</label><label><input type="radio" name="pc" value="later"${c === 'later' ? ' checked' : ''}>稍後補傳</label></div>`)}
${c === 'now' ? payFields(true) : ''}
${c === 'later' ? '<p class="muted">送出後會給您一個專屬連結，繳費後用那個連結回來上傳。繳費資料審核通過，才算報名成功。</p>' : ''}
</div><div class="btns"><button class="ghost" id="back">上一步</button><button class="primary" id="next">送出報名</button></div>`, () => {
    app.querySelectorAll('input[name=pc]').forEach(r => r.onchange = () => { readPay(); S.pay.choice = r.value; saveDraft(); KEEP = true; vPay(i, n, next, back, amount); });
    bindUploads(() => { readPay(); vPay(i, n, next, back, amount); });
    document.getElementById('back').onclick = () => { readPay(); back(); };
    document.getElementById('next').onclick = async () => {
      readPay();
      if (!S.pay.choice) return setErr('choice', '請選擇');
      if (S.pay.choice === 'now' && !checkPay()) return;
      const b = document.getElementById('next'); b.disabled = true; b.textContent = '送出中，請稍候…';
      try { await next(); } catch (e) { b.disabled = false; b.textContent = '送出報名'; alertBox('送出失敗：' + e.message); }
    };
  });
}

/* ---------- 個人報名流程 ---------- */
function personFlow() {
  const N = 5, go = s => { S.step = s; saveDraft(); personFlow(); };
  switch (S.step) {
    case 1: return vPrivacy(1, N, () => go(2), () => S.token ? vNotice('resume') : vMode(), false);
    case 2: return vInfo(2, N, () => go(3), () => go(1), false);
    case 3: return vIds(3, N, () => go(4), () => go(2));
    case 4: return vSign(4, N, () => go(5), () => go(3), '下一步');
    case 5: return vPay(5, N, async () => {
      const r = await api('submitIndividual', { token: S.token || undefined, person: { ...S.person, birth: roc(S.person) }, files: S.files, sigAt: S.sigAt, pay: { ...S.pay, time: payTime(S.pay.time) } });
      clearDraft(); vDone(r.id, r.token, S.pay.choice === 'later'); S = blank();
    }, () => go(4), CFG.課程費用);
  }
}
function linkFor(t) { return location.origin + location.pathname + '#t-' + t; }
function copyBtn(id, text) {
  const b = document.getElementById(id); if (!b) return;
  b.onclick = async () => { try { await navigator.clipboard.writeText(text); alertBox('已複製'); } catch (e) { alertBox('無法自動複製，請長按連結複製'); } };
}
function vDone(id, token, later) {
  const url = linkFor(token);
  render(`<div class="card"><h1>${later ? '報名資料已送出' : '報名資料已送出，等待審核'}</h1>
<p>報名編號</p><p class="code">${esc(id)}</p>
<p>${later ? '<b>請記得繳費</b>，繳費後用下面的連結上傳轉帳截圖。' : '承辦人確認繳費後，會在下面的連結顯示「報名成功」。'}</p>
<p><b>您的專屬連結（請截圖或加入書籤）</b></p><div class="link">${esc(url)}</div>
<div class="btns" style="margin-top:8px"><button class="ghost" id="cp">複製連結</button><a class="ghost" style="display:grid;place-items:center;flex:1;min-height:50px;border-radius:10px;text-decoration:none;color:var(--ink);font-weight:700" href="${esc(url)}">打開連結查看狀態</a></div>
<p class="muted" style="margin-top:14px">${contact()}</p></div>`, () => copyBtn('cp', url));
}

/* ---------- 雇主團報流程 ---------- */
function groupFlow() {
  const N = 4, go = s => { S.step = s; saveDraft(); groupFlow(); };
  switch (S.step) {
    case 1: return vPrivacy(1, N, () => go(2), () => S.token ? vNotice('resume') : vMode(), true);
    case 2: return vCompany(2, N, () => go(3), () => go(1));
    case 3: return vMembers(3, N, () => go(4), () => go(2));
    case 4: {
      const fee = parseInt(String(CFG.課程費用).replace(/[^\d]/g, ''), 10), cnt = S.group.members.length;
      const amt = fee ? `${(fee * cnt).toLocaleString()} 元（${cnt} 人 × ${fee.toLocaleString()} 元）` : `${CFG.課程費用} × ${cnt} 人`;
      return vPay(4, N, async () => {
        const r = await api('createGroup', { token: S.token || undefined, group: S.group, files: { pay: S.files.pay }, pay: { ...S.pay, time: payTime(S.pay.time) } });
        clearDraft(); S = blank();
        if (location.hash === '#g-' + r.token) route(); else location.hash = 'g-' + r.token;
      }, () => go(3), amt);
    }
  }
}
function vCompany(i, n, next, back) {
  const g = S.group;
  render(`<div class="card">${head(i, n, '雇主資料')}
${field('gc', '公司或工班名稱', `<input id="gc" placeholder="例：○○工程行" value="${esc(g.company)}">`, '會帶入每位學員的「受僱單位」')}
${field('gt', '統一編號', `<input id="gt" inputmode="numeric" maxlength="8" placeholder="8位數字" value="${esc(g.taxId)}">`)}
${field('gp', '聯絡人', `<input id="gp" placeholder="例：陳先生" value="${esc(g.contact)}">`)}
${field('gm', '聯絡電話', `<input id="gm" type="tel" inputmode="numeric" placeholder="例：0912345678" value="${esc(g.phone)}">`)}
</div><div class="btns"><button class="ghost" id="back">上一步</button><button class="primary" id="next">下一步</button></div>`, () => {
    const read = () => { const v = id => document.getElementById(id).value.trim(); g.company = v('gc'); g.taxId = v('gt'); g.contact = v('gp'); g.phone = v('gm').replace(/[^\d]/g, ''); saveDraft(); };
    document.getElementById('back').onclick = () => { read(); back(); };
    document.getElementById('next').onclick = () => {
      read(); let ok = true; const t = (k, m) => { setErr(k, m); if (m) ok = false; };
      t('gc', g.company ? '' : '請填寫名稱'); t('gt', validTax(g.taxId) ? '' : '統一編號不正確，請再核對');
      t('gp', g.contact ? '' : '請填寫聯絡人'); t('gm', /^0\d{8,9}$/.test(g.phone) ? '' : '請填寫正確的電話號碼');
      if (ok) next();
    };
  });
}
function vMembers(i, n, next, back) {
  const ms = S.group.members;
  render(`<div class="card">${head(i, n, '學員名單')}
<p class="muted">只要填姓名和手機。送出後每位學員會有一個專屬連結，由學員本人填資料、上傳證件和簽名。</p>
<div id="ms">${ms.map((m, k) => `<div class="mem" data-k="m${k}"><label class="f" style="margin:0"><span class="lb">姓名</span><input data-n="${k}" value="${esc(m.name)}"></label><label class="f" style="margin:0"><span class="lb">手機</span><input data-p="${k}" type="tel" inputmode="numeric" maxlength="10" value="${esc(m.phone)}"></label><button class="ghost" data-del="${k}" aria-label="刪除第${k + 1}位"${ms.length < 2 ? ' disabled' : ''}>刪除</button><span class="err" hidden style="grid-column:1/-1"></span></div>`).join('')}</div>
<button class="ghost" id="add" style="width:100%">＋ 再加一位學員</button>
<p class="muted" style="margin-top:10px">目前 ${ms.length} 人</p>
</div><div class="btns"><button class="ghost" id="back">上一步</button><button class="primary" id="next">下一步</button></div>`, () => {
    const read = () => { app.querySelectorAll('[data-n]').forEach(e => ms[+e.dataset.n].name = e.value.trim()); app.querySelectorAll('[data-p]').forEach(e => ms[+e.dataset.p].phone = e.value.replace(/\D/g, '')); saveDraft(); };
    document.getElementById('add').onclick = () => { read(); ms.push({ name: '', phone: '' }); vMembers(i, n, next, back); app.querySelector(`[data-n="${ms.length - 1}"]`).focus(); };
    app.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { read(); ms.splice(+b.dataset.del, 1); vMembers(i, n, next, back); });
    document.getElementById('back').onclick = () => { read(); back(); };
    document.getElementById('next').onclick = () => {
      read(); let ok = true;
      const seen = new Set();
      ms.forEach((m, k) => {
        let e = !m.name ? '請填寫姓名' : !validPhone(m.phone) ? '手機須為09開頭10碼' : seen.has(m.phone) ? '手機號碼重複' : '';
        seen.add(m.phone); setErr('m' + k, e); if (e) ok = false;
      });
      if (ok) next();
    };
  });
}

/* ---------- 團報學員（專屬連結） ---------- */
function memberFlow() {
  const N = 4, go = s => { S.step = s; saveDraft(); memberFlow(); };
  switch (S.step) {
    case 1: return vPrivacy(1, N, () => go(2), () => vNotice(true), false);
    case 2: return vInfo(2, N, () => go(3), () => go(1), true);
    case 3: return vIds(3, N, () => go(4), () => go(2));
    case 4: return vSign(4, N, async () => {
      const b = document.getElementById('next'); b.disabled = true; b.textContent = '送出中，請稍候…';
      try {
        await api('submitMember', { token: S.token, person: { ...S.person, birth: roc(S.person) }, files: { front: S.files.front, back: S.files.back, sig: S.files.sig }, sigAt: S.sigAt });
        const t = S.token; clearDraft(); S = blank(); showToken(t);
      } catch (e) { b.disabled = false; b.textContent = '送出'; alertBox('送出失敗：' + e.message); }
    }, () => go(3), '送出');
  }
}

/* ---------- 狀態頁 ---------- */
const tagOf = s => s === '報名成功' ? 'ok' : s === '需補件' ? 'no' : 'wait';
async function showToken(tok) {
  render('<div class="spin">查詢中…</div>');
  let r; try { r = await apiGet({ action: 'status', token: tok }); } catch (e) { return render(`<div class="card"><h1>查不到這筆報名</h1><p>${esc(e.message)}</p><p class="muted">${contact()}</p></div>`); }
  if (r.cfg) CFG = { ...DEFAULT_CFG, ...r.cfg };
  if ('count' in r) STAT = { count: r.count, open: r.open };
  if (r.status === '意願登記') {
    const kind = r.kind === 'group' ? 'group' : 'person';
    if (!r.open) return vWaiting(tok, r, kind);
    loadDraft(tok); S.token = tok; S.mode = kind;
    const pf = r.prefill || {};
    if (kind === 'person') { if (!S.person.name) S.person.name = pf.name || ''; if (!S.person.phone) S.person.phone = pf.phone || ''; }
    else {
      const g = S.group;
      if (!g.company) Object.assign(g, { company: pf.company || '', taxId: pf.taxId || '', contact: pf.contact || '', phone: pf.phone || '' });
      if (g.members.length === 1 && !g.members[0].name) { const n = Math.min(100, Math.max(1, Number(pf.planned) || 1)); g.members = Array.from({ length: n }, () => ({ name: '', phone: '' })); }
    }
    return S.step ? (kind === 'group' ? groupFlow() : personFlow()) : vNotice('resume');
  }
  if (r.kind === 'group') return vGroupStatus(tok, r);
  if (r.status === '待填寫') {
    loadDraft(tok); S.token = tok; S.mode = 'member';
    S.person.company = r.company;
    if (!S.person.name) S.person.name = r.prefill?.name || '';
    if (!S.person.phone) S.person.phone = r.prefill?.phone || '';
    return S.step ? memberFlow() : vNotice(true);
  }
  vPersonStatus(tok, r);
}
function cert(r) {
  return `<div class="cert"><h2>報名成功</h2><p>報名編號</p><p class="code">${esc(r.id)}</p>
<dl class="info" style="margin-top:10px"><dt>姓名</dt><dd>${esc(r.name)}</dd>${r.company ? `<dt>團報單位</dt><dd>${esc(r.company)}</dd>` : ''}<dt>課程日期</dt><dd>${esc(CFG.課程日期)}</dd><dt>上課時間</dt><dd>${esc(CFG.上課時間)}</dd><dt>上課地點</dt><dd>${esc(CFG.上課地點)}</dd>${r.approvedAt ? `<dt>審核通過</dt><dd>${esc(r.approvedAt)}</dd>` : ''}</dl>
<p class="muted" style="margin-top:12px">請截圖保存此畫面作為報名憑證。上課當天請攜帶身分證件正本，本人親自報到。</p><p class="muted">${contact()}</p></div>`;
}
function vPersonStatus(tok, r) {
  let st = r.status;
  if (r.mode === '團報' && st === '已填寫') st = r.groupStatus === '報名成功' ? '報名成功' : r.groupStatus === '需補件' || r.groupStatus === '待繳費' ? '等待雇主繳費' : '待審核';
  if (st === '報名成功') return render(cert(r));
  const canPay = r.mode !== '團報' && (st === '待繳費' || st === '需補件');
  const canIds = st === '需補件';
  render(`<div class="card"><h1>報名狀態</h1>
<dl class="info"><dt>報名編號</dt><dd>${esc(r.id)}</dd><dt>姓名</dt><dd>${esc(r.name)}</dd><dt>目前狀態</dt><dd><span class="tag ${tagOf(st)}">${esc(st)}</span></dd></dl>
${st === '待審核' ? '<p style="margin-top:12px">資料已收到，承辦人確認後這裡會顯示「報名成功」。</p>' : ''}
${st === '等待雇主繳費' ? '<p style="margin-top:12px">您的資料已完成，等待雇主繳費並審核通過。</p>' : ''}
${st === '需補件' ? `<div class="warn"><h2>請補件</h2><p>${esc(r.note || '請依承辦人說明補上資料。')}</p></div>` : ''}
${st === '待繳費' ? '<p style="margin-top:12px"><b>尚未收到繳費資料。</b>繳費後請在下面上傳。</p>' : ''}</div>
${canPay ? `<div class="card"><h2>上傳繳費資料</h2>${payBox(CFG.課程費用)}${payFields(true)}</div>` : ''}
${canIds ? `<div class="card"><h2>重新上傳證件（需要時才傳）</h2><p class="muted">承辦人要求補證件時才需要上傳，沒有要求可以略過。</p><b>證件正面</b>${upBox('front', '證件正面')}<b>證件反面</b>${upBox('back', '證件反面')}</div>` : ''}
${canPay || canIds ? `<div class="btns"><button class="primary" id="send">${st === '待繳費' ? '送出繳費資料' : '送出補件'}</button></div>` : ''}
<p class="foot">${contact()}</p>`, () => {
    bindUploads(() => { readPay(); vPersonStatus(tok, r); });
    const b = document.getElementById('send'); if (!b) return;
    b.onclick = async () => {
      readPay();
      if (canPay && st === '待繳費' && !checkPay()) return;
      if (canPay && st === '需補件' && (S.pay.time || S.pay.last5 || S.files.pay) && !checkPay()) return;
      if (!S.files.pay && !S.files.front && !S.files.back) return alertBox('請至少補上一項資料');
      b.disabled = true; b.textContent = '送出中…';
      try {
        await api('resubmit', { token: tok, pay: S.files.pay ? { time: payTime(S.pay.time), last5: S.pay.last5 } : null, files: { pay: S.files.pay, front: S.files.front, back: S.files.back } });
        S = blank(); showToken(tok);
      } catch (e) { b.disabled = false; b.textContent = st === '待繳費' ? '送出繳費資料' : '送出補件'; alertBox('送出失敗：' + e.message); }
    };
  });
}
function vGroupStatus(tok, r) {
  const st = r.status, done = r.members.filter(m => m.status !== '待填寫').length;
  const canPay = st === '待繳費' || st === '需補件';
  const fee = parseInt(String(CFG.課程費用).replace(/[^\d]/g, ''), 10), cnt = r.members.length;
  const url = location.origin + location.pathname + '#g-' + tok;
  render(`<div class="card"><h1>雇主團報管理</h1>
<dl class="info"><dt>團報編號</dt><dd>${esc(r.id)}</dd><dt>單位</dt><dd>${esc(r.company)}</dd><dt>繳費審核</dt><dd><span class="tag ${tagOf(st)}">${esc(st)}</span></dd><dt>學員填寫</dt><dd>${done}／${cnt} 人完成</dd></dl>
${st === '需補件' ? `<div class="warn"><h2>請補件</h2><p>${esc(r.note || '請依承辦人說明補上資料。')}</p></div>` : ''}
<p style="margin-top:12px"><b>這是雇主專用頁面，請加入書籤。</b></p><div class="link">${esc(url)}</div><button class="ghost" id="cpg">複製這個頁面的連結</button></div>
<div class="card"><h2>學員專屬連結</h2><p class="muted">把各自的連結傳給每位學員（例如用 LINE），由學員本人填資料、上傳證件和簽名。</p>
<div class="list">${r.members.map((m, k) => `<div><span><b>${esc(m.name)}</b><br><span class="tag ${m.status === '待填寫' ? 'wait' : m.status === '需補件' ? 'no' : 'ok'}">${m.status === '待填寫' ? '尚未填寫' : m.status === '需補件' ? '需補件' : '已完成'}</span></span><button class="ghost" data-cp="${k}" style="min-height:44px;font-size:15px">複製連結</button></div>`).join('')}</div>
<button class="ghost" id="cpall" style="width:100%;margin-top:12px">複製全部學員的連結</button></div>
${canPay ? `<div class="card"><h2>上傳繳費資料</h2>${payBox(fee ? `${(fee * cnt).toLocaleString()} 元（${cnt} 人）` : CFG.課程費用 + ' × ' + cnt + ' 人')}${payFields(true)}<div class="btns"><button class="primary" id="send">送出繳費資料</button></div></div>` : ''}
<p class="foot">${contact()}</p>`, () => {
    copyBtn('cpg', url);
    app.querySelectorAll('[data-cp]').forEach(b => { const m = r.members[+b.dataset.cp]; b.onclick = async () => { try { await navigator.clipboard.writeText(`${m.name} 您好，請用這個連結填寫職安卡報名資料並簽名：${linkFor(m.token)}`); alertBox('已複製 ' + m.name + ' 的連結'); } catch (e) { alertBox('無法自動複製'); } }; });
    copyBtn('cpall', r.members.map(m => `${m.name}：${linkFor(m.token)}`).join('\n'));
    bindUploads(() => { readPay(); vGroupStatus(tok, r); });
    const b = document.getElementById('send'); if (!b) return;
    b.onclick = async () => {
      readPay(); if (!checkPay()) return;
      b.disabled = true; b.textContent = '送出中…';
      try { await api('resubmit', { token: tok, pay: { time: payTime(S.pay.time), last5: S.pay.last5 }, files: { pay: S.files.pay } }); S = blank(); showToken(tok); }
      catch (e) { b.disabled = false; b.textContent = '送出繳費資料'; alertBox('送出失敗：' + e.message); }
    };
  });
}

/* ---------- 啟動與路由 ---------- */
async function route() {
  const h = location.hash.slice(1);
  if (/^[tg]-[A-Za-z0-9]{10,}$/.test(h)) return showToken(h.slice(2));
  S = blank(); loadDraft('');
  if (STAT.open && S.mode === 'person' && S.step) return personFlow();
  if (STAT.open && S.mode === 'group' && S.step) return groupFlow();
  vNotice(false);
}
(async () => {
  try { const r = await apiGet({ action: 'config' }); CFG = { ...DEFAULT_CFG, ...r.cfg }; STAT = { count: r.count || 0, open: !!r.open }; } catch (e) {}
  window.addEventListener('hashchange', route);
  route();
})();
}
