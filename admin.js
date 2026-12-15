'use strict';
{
const API = (window.OSH_CONFIG || {}).API_URL || '';
const DEMO = !API;
const root = document.getElementById('root');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CFG_KEYS = ['報名承辦單位', '訓練單位', '課程日期', '上課時間', '上課地點', '課程費用', '承辦人姓名', '承辦人電話', '收款銀行', '收款帳號', '戶名', '開班門檻', '開放報名'];
const SITE = location.href.replace(/admin\.html.*$/, '');

let pw = '';
try { pw = sessionStorage.getItem('osh_pw') || ''; } catch (e) {}
let D = { people: [], groups: [], cfg: {} };
let tab = 'people', filter = '全部', q = '';
const sel = new Set();
const imgCache = new Map();

/* ---------- 後端 ---------- */
async function api(action, data = {}) {
  if (DEMO) return demoApi(action, data);
  const r = await fetch(API, { method: 'POST', body: JSON.stringify({ action, pw, ...data }) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || '伺服器錯誤');
  return j;
}
function toast(m, ms = 2600) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.append(d); setTimeout(() => d.remove(), ms); return d; }

/* ---------- 示範資料（未接後端時） ---------- */
let DEMO_DB = null;
function demoImg(label, w = 900, h = 570, wm = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = '#dbe5ee'; x.fillRect(0, 0, w, h); x.strokeStyle = '#7a8899'; x.lineWidth = 6; x.strokeRect(30, 30, w - 60, h - 60);
  x.fillStyle = '#9fb0c0'; [120, 180, 240, 340].forEach(y => x.fillRect(80, y, w * .5, 26)); x.fillRect(w - 260, 110, 170, 220);
  x.fillStyle = '#334'; x.font = '600 34px sans-serif'; x.fillText(label + '（範例）', 80, h - 70);
  if (wm) { x.save(); x.translate(w / 2, h / 2); x.rotate(-Math.PI / 6); x.font = '600 34px sans-serif'; x.fillStyle = 'rgba(50,50,50,.3)'; for (let yy = -900, r = 0; yy < 900; yy += 90, r++) for (let xx = -1100 + (r % 2) * 200; xx < 1100; xx += 400) x.fillText('僅供職安卡申請使用', xx, yy); x.restore(); }
  return c.toDataURL('image/jpeg', .8);
}
function demoSig() { const c = document.createElement('canvas'); c.width = 600; c.height = 160; const x = c.getContext('2d'); x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(20, 110); for (let i = 0; i < 14; i++) x.quadraticCurveTo(40 + i * 40, i % 2 ? 20 : 150, 60 + i * 40, 100); x.stroke(); return c.toDataURL('image/png'); }
function demoApi(action, d) {
  if (!DEMO_DB) {
    const P = (o) => Object.assign({ 報名編號: '', token: 'DEMO' + Math.random().toString(36).slice(2, 14).toUpperCase(), 建立時間: '', 報名方式: '個人', 團報編號: '', 狀態: '', 審核備註: '', 審核時間: '', 姓名: '', 性別: '', 證件類型: '身分證', 證件號碼: '', 居留證期限: '', 出生年月日: '', 受僱單位: '', 聯絡地址: '', 手機號碼: '', 證件正面: 'f', 證件反面: 'b', 簽名: 's', 簽署時間: '', 繳費方式: '', 繳費時間: '', 帳號末五碼: '', 轉帳截圖: '', 更新時間: '' }, o);
    DEMO_DB = {
      cfg: { 報名承辦單位: '○○○', 訓練單位: '○○○協會', 課程日期: '待公布', 上課時間: '待公布', 上課地點: '待公布', 課程費用: '待公布', 承辦人姓名: '請填寫', 承辦人電話: '00000000', 收款銀行: '待公布', 收款帳號: '待公布', 戶名: '待公布', 開班門檻: '60', 開放報名: '否' },
      groups: [{ 團報編號: 'D4RTY2', token: 'DEMOGROUPTOKEN0002', 建立時間: '2026/12/15 08:40:00', 公司名稱: '○○營造', 統一編號: '12345671', 聯絡人: '黃小姐', 聯絡電話: '0911222333', 人數: '25', 狀態: '意願登記', 審核備註: '', 審核時間: '', 繳費方式: '', 繳費時間: '', 帳號末五碼: '', 轉帳截圖: '', 更新時間: '', 預計人數: '25', 意願登記時間: '2026/12/15 08:40:00' },
        { 團報編號: 'G7MWK7', token: 'DEMOGROUPTOKEN0001', 建立時間: '2026/12/14 10:12:00', 公司名稱: '○○工程行', 統一編號: '12345670', 聯絡人: '陳先生', 聯絡電話: '0912000111', 人數: '2', 狀態: '待審核', 審核備註: '', 審核時間: '', 繳費方式: '已上傳', 繳費時間: '2026-12-14 10:30', 帳號末五碼: '67890', 轉帳截圖: 'p', 更新時間: '', 預計人數: '3', 意願登記時間: '2026/12/10 09:00:00' }],
      people: [
        P({ 報名編號: 'M3NB7Q', 建立時間: '2026/12/15 09:05:00', 狀態: '意願登記', 姓名: '張阿明', 手機號碼: '0966777888', 證件正面: '', 證件反面: '', 簽名: '', 意願登記時間: '2026/12/15 09:05:00' }),
        P({ 報名編號: 'SQMVJC', 意願登記時間: '2026/12/09 20:00:00', 建立時間: '2026/12/13 09:20:11', 狀態: '待審核', 姓名: '王大明', 性別: '男', 證件號碼: 'A123456789', 出生年月日: '75/03/18', 受僱單位: '○○水電行', 聯絡地址: '臺北市○○區○○路○號', 手機號碼: '0912345678', 簽署時間: '民國 115 年 12 月 13 日 09:19', 繳費方式: '已上傳', 繳費時間: '2026-12-13 09:00', 帳號末五碼: '12345', 轉帳截圖: 'p' }),
        P({ 報名編號: 'QE4MSE', 建立時間: '2026/12/14 10:12:00', 報名方式: '團報', 團報編號: 'G7MWK7', 狀態: '已填寫', 姓名: '陳小華', 性別: '女', 證件號碼: 'B234567891', 出生年月日: '82/11/02', 受僱單位: '○○工程行', 聯絡地址: '新北市○○區○○街○號', 手機號碼: '0923456789', 簽署時間: '民國 115 年 12 月 14 日 11:02' }),
        P({ 報名編號: 'K2PX8D', 建立時間: '2026/12/14 10:12:00', 報名方式: '團報', 團報編號: 'G7MWK7', 狀態: '待填寫', 姓名: '林志強', 受僱單位: '○○工程行', 手機號碼: '0934567890', 證件正面: '', 證件反面: '', 簽名: '' }),
        P({ 報名編號: 'HT9R3A', 建立時間: '2026/12/12 15:40:00', 狀態: '報名成功', 審核時間: '2026/12/12 18:00:00', 姓名: '阮文雄', 性別: '男', 證件類型: '居留證', 證件號碼: 'A800000014', 居留證期限: '2027-08-31', 出生年月日: '80/05/09', 受僱單位: '○○鋼構', 聯絡地址: '桃園市○○區○○路○號', 手機號碼: '0955111222', 簽署時間: '民國 115 年 12 月 12 日 15:39', 繳費方式: '已上傳', 繳費時間: '2026-12-12 15:00', 帳號末五碼: '55555', 轉帳截圖: 'p' })
      ]
    };
  }
  const db = DEMO_DB;
  if (action === 'adminLogin') return { ok: true };
  if (action === 'adminList') {
    const n = db.people.filter(p => p.意願登記時間 && p.報名方式 === '個人').length + db.groups.filter(g => g.意願登記時間).reduce((a, g) => a + (+g.預計人數 || 0), 0);
    return JSON.parse(JSON.stringify({ ok: true, ...db, count: n, open: db.cfg.開放報名 === '是' || (db.cfg.開放報名 === '自動' && n >= (+db.cfg.開班門檻 || 60)) }));
  }
  if (action === 'adminFile') return { ok: true, data: d.id === 's' ? demoSig() : d.id === 'p' ? demoImg('轉帳截圖', 600, 900, false) : demoImg(d.id === 'f' ? '證件正面' : '證件反面') };
  if (action === 'adminSetStatus') {
    const list = d.sheet === 'groups' ? db.groups : db.people, k = d.sheet === 'groups' ? '團報編號' : '報名編號';
    const r = list.find(x => x[k] === d.id); r.狀態 = d.status; r.審核備註 = d.status === '需補件' ? d.note : ''; r.審核時間 = '2026/12/15 12:00:00'; return { ok: true };
  }
  if (action === 'adminSaveCfg') { Object.assign(db.cfg, d.cfg); return { ok: true, cfg: db.cfg }; }
}

/* ---------- 共用 ---------- */
const grp = id => D.groups.find(g => g.團報編號 === id);
function eff(p) {
  if (p.報名方式 !== '團報' || p.狀態 !== '已填寫') return p.狀態;
  const g = grp(p.團報編號) || {};
  return g.狀態 === '報名成功' ? '報名成功' : g.狀態 === '待審核' ? '待審核' : '待雇主繳費';
}
const tagCls = s => s === '報名成功' ? 'ok' : s === '需補件' ? 'no' : (s === '待填寫' || s === '意願登記') ? '' : 'wait';
const tag = s => `<span class="tag ${tagCls(s)}">${esc(s)}</span>`;
const FILTERS = { 全部: () => true, 意願登記: s => s === '意願登記', 待審核: s => s === '待審核', 待繳費: s => s === '待繳費' || s === '待雇主繳費', 需補件: s => s === '需補件', 待填寫: s => s === '待填寫', 報名成功: s => s === '報名成功' };
const fmtPhone = p => /^09\d{8}$/.test(p) ? `${p.slice(0, 4)}-${p.slice(4, 7)}-${p.slice(7)}` : p;
const birthText = b => { const m = String(b).match(/^(\d+)\/(\d+)\/(\d+)$/); return m ? `民國 ${+m[1]} 年 ${+m[2]} 月 ${+m[3]} 日` : b; };
const noData = p => p.狀態 === '待填寫' || p.狀態 === '意願登記';
const rocTime = t => { const m = String(t).match(/^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}:\d{2})/); return m ? `${m[1] - 1911}/${m[2]}/${m[3]} ${m[4]}` : t; };
const mode = p => p.報名方式 === '團報' ? `團報（${(grp(p.團報編號) || {}).公司名稱 || ''}）` : '個人';
async function getImg(id) {
  if (!id) return '';
  if (imgCache.has(id)) return imgCache.get(id);
  const r = await api('adminFile', { id }); imgCache.set(id, r.data); return r.data;
}

/* ---------- 登入 ---------- */
function vLogin(err) {
  root.innerHTML = `<div class="card login"><h1>職安卡報名後台</h1>${DEMO ? '<div class="note">示範模式：尚未接上 Google 試算表，以下是範例資料。密碼隨便輸入即可。</div>' : ''}
<form id="lf"><label><span style="display:block;font-weight:700;margin-bottom:6px">後台密碼</span><input type="password" id="pw" autocomplete="current-password"></label>
${err ? `<p style="color:var(--red);margin:8px 0 0">${esc(err)}</p>` : ''}<button class="pri" style="width:100%;margin-top:14px;min-height:46px">登入</button></form></div>`;
  const f = document.getElementById('lf'); document.getElementById('pw').focus();
  f.onsubmit = async e => {
    e.preventDefault(); pw = document.getElementById('pw').value;
    try { await api('adminLogin'); try { sessionStorage.setItem('osh_pw', pw); } catch (x) {} load(); }
    catch (x) { vLogin(x.message); }
  };
}
function logout() { pw = ''; try { sessionStorage.removeItem('osh_pw'); } catch (e) {} vLogin(); }

async function load(keepTab) {
  if (!keepTab) root.innerHTML = '<div class="spin">讀取資料中…</div>';
  try { const r = await api('adminList'); D = r; }
  catch (e) { if (/密碼/.test(e.message)) return vLogin(e.message); root.innerHTML = `<div class="card login"><h1>讀取失敗</h1><p>${esc(e.message)}</p><button class="pri" id="rt">重試</button></div>`; document.getElementById('rt').onclick = () => load(); return; }
  draw();
}

/* ---------- 主畫面 ---------- */
function shell(inner) {
  root.innerHTML = `<header><b>職安卡報名後台</b><nav>
<button data-tab="people" class="${tab === 'people' ? 'on' : ''}">報名清單</button>
<button data-tab="groups" class="${tab === 'groups' ? 'on' : ''}">雇主團報</button>
<button data-tab="cfg" class="${tab === 'cfg' ? 'on' : ''}">課程設定</button></nav><span class="sp"></span>
<button class="out" id="rf">重新整理</button><button class="out" id="lo">登出</button></header>
<main>${DEMO ? '<div class="note">示範模式：這些是範例資料，非真實個資。接上 Google 試算表後會顯示實際報名資料。</div>' : ''}${inner}</main>
${tab === 'people' && sel.size ? `<div class="bar"><b>已選 ${sel.size} 人</b><button id="pa4">輸出 A4（列印／存 PDF）</button><button id="pxl">匯出 Excel 學員名冊</button><button id="pclr">取消選取</button></div>` : ''}`;
  root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
  document.getElementById('rf').onclick = () => load(true);
  document.getElementById('lo').onclick = logout;
  const a = document.getElementById('pa4'); if (a) a.onclick = () => printA4([...sel]);
  const x = document.getElementById('pxl'); if (x) x.onclick = () => exportXlsx([...sel]);
  const c = document.getElementById('pclr'); if (c) c.onclick = () => { sel.clear(); draw(); };
}
function draw() { tab === 'people' ? vPeople() : tab === 'groups' ? vGroups() : vCfg(); }

function vPeople() {
  const all = D.people.map(p => ({ p, s: eff(p) }));
  const count = k => all.filter(x => FILTERS[k](x.s)).length;
  const qq = q.trim().toLowerCase();
  const list = all.filter(x => FILTERS[filter](x.s) && (!qq || [x.p.姓名, x.p.報名編號, x.p.證件號碼, x.p.手機號碼, x.p.受僱單位].join(' ').toLowerCase().includes(qq)))
    .sort((a, b) => b.p.建立時間.localeCompare(a.p.建立時間));
  const allSel = list.length && list.every(x => sel.has(x.p.報名編號));
  const ip = D.people.filter(p => p.意願登記時間 && p.報名方式 === '個人'), ig = D.groups.filter(g => g.意願登記時間);
  const th = Number(D.cfg.開班門檻) || 60, igN = ig.reduce((a, g) => a + (Number(g.預計人數) || 0), 0);
  shell(`<div class="card sum"><div><div class="big">意願登記 <b>${D.count ?? ip.length + igN}</b>／${th} 人　<span class="tag ${D.open ? 'ok' : 'wait'}">${D.open ? '已開放正式報名' : (D.count >= th ? '已達門檻，等你開放' : '尚未開放')}</span></div>
<div style="color:var(--sub);font-size:14px">個人 ${ip.length} 人、團體 ${ig.length} 團共 ${igN} 人</div></div>
<div class="r"><button id="xall">匯出 Excel（學員名冊＋意願登記）</button><button id="notify">複製通知清單</button></div></div>
<div class="stats">${Object.keys(FILTERS).map(k => `<button data-f="${k}" class="${filter === k ? 'on' : ''}">${k}<b>${count(k)}</b></button>`).join('')}</div>
<div class="tools"><input type="search" id="q" placeholder="搜尋姓名、編號、證件、手機" value="${esc(q)}"></div>
<div class="wrap">${list.length ? `<table><thead><tr><th class="ck"><input type="checkbox" id="ckall" aria-label="全選" ${allSel ? 'checked' : ''}></th><th>編號</th><th>姓名</th><th>報名方式</th><th>證件號碼</th><th>手機</th><th>狀態</th><th>建立時間</th></tr></thead><tbody>
${list.map(({ p, s }) => `<tr class="row" data-id="${esc(p.報名編號)}"><td class="ck"><input type="checkbox" data-ck="${esc(p.報名編號)}" ${sel.has(p.報名編號) ? 'checked' : ''} aria-label="選取${esc(p.姓名)}"></td><td>${esc(p.報名編號)}</td><td><b>${esc(p.姓名)}</b></td><td>${esc(mode(p))}</td><td>${esc(p.證件號碼)}</td><td>${esc(p.手機號碼)}</td><td>${tag(s)}</td><td>${esc(p.建立時間.slice(0, 16))}</td></tr>`).join('')}
</tbody></table>` : '<div class="empty">沒有符合的資料</div>'}</div>`);
  root.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; draw(); });
  document.getElementById('xall').onclick = () => exportXlsx(sel.size ? [...sel] : null);
  document.getElementById('notify').onclick = async () => {
    const lines = [...ip.map(p => `${p.姓名}　${p.手機號碼}　${SITE}index.html#t-${p.token}`), ...ig.map(g => `${g.公司名稱}（${g.聯絡人}）　${g.聯絡電話}　${SITE}index.html#g-${g.token}`)];
    if (!lines.length) return toast('目前沒有意願登記資料');
    const text = lines.join('\n');
    try { await navigator.clipboard.writeText(text); toast(`已複製 ${lines.length} 筆（姓名、電話、專屬連結）`); } catch (e) { prompt('請複製以下內容', text); }
  };
  const qi = document.getElementById('q'); qi.oninput = () => { q = qi.value; const pos = qi.selectionStart; vPeople(); const n = document.getElementById('q'); n.focus(); n.setSelectionRange(pos, pos); };
  const ca = document.getElementById('ckall'); if (ca) ca.onclick = e => { e.stopPropagation(); list.forEach(x => ca.checked ? sel.add(x.p.報名編號) : sel.delete(x.p.報名編號)); draw(); };
  root.querySelectorAll('[data-ck]').forEach(c => c.onclick = e => { e.stopPropagation(); c.checked ? sel.add(c.dataset.ck) : sel.delete(c.dataset.ck); draw(); });
  root.querySelectorAll('tr.row').forEach(tr => tr.onclick = e => { if (e.target.closest('td.ck')) return; personPanel(tr.dataset.id); });
}

/* ---------- 單人詳細 ---------- */
function panel(html, after) {
  const m = document.createElement('div'); m.className = 'mask';
  m.innerHTML = `<div class="panel" role="dialog" aria-modal="true"><button class="x" data-close>關閉</button>${html}</div>`;
  document.body.append(m);
  const close = () => { m.remove(); document.removeEventListener('keydown', k); };
  const k = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', k);
  m.addEventListener('click', e => { if (e.target === m || e.target.hasAttribute('data-close')) close(); });
  after && after(m, close);
}
function imgSlot(id, cap) { return `<figure><div class="ld" data-img="${esc(id)}">${id ? '讀取中…' : '尚未上傳'}</div><figcaption>${cap}</figcaption></figure>`; }
function fillImgs(m) {
  m.querySelectorAll('[data-img]').forEach(async el => {
    const id = el.dataset.img; if (!id) return;
    try { const src = await getImg(id); const i = new Image(); i.src = src; i.alt = el.nextElementSibling?.textContent || ''; el.replaceWith(i); }
    catch (e) { el.textContent = '讀取失敗'; }
  });
}
async function setStatus(sheet, id, status, note) {
  try { await api('adminSetStatus', { sheet, id, status, note }); toast('已更新為「' + status + '」'); await load(true); return true; }
  catch (e) { toast('更新失敗：' + e.message); return false; }
}
function personPanel(id) {
  const p = D.people.find(x => x.報名編號 === id); if (!p) return;
  const s = eff(p), g = grp(p.團報編號), isG = p.報名方式 === '團報';
  const payRow = isG ? g : p;
  const link = SITE + 'index.html#t-' + p.token;
  panel(`<h1>${esc(p.姓名)}　${tag(s)}</h1>
${p.審核備註 ? `<div class="note">補件說明：${esc(p.審核備註)}</div>` : ''}
<dl class="kv"><dt>報名編號</dt><dd>${esc(p.報名編號)}</dd><dt>報名方式</dt><dd>${esc(mode(p))}</dd>
<dt>證件</dt><dd>${esc(p.證件類型)}　${esc(p.證件號碼)}</dd>${p.證件類型 === '居留證' ? `<dt>居留證期限</dt><dd>${esc(p.居留證期限)}</dd>` : ''}
<dt>性別</dt><dd>${esc(p.性別)}</dd><dt>出生年月日</dt><dd>${esc(birthText(p.出生年月日))}</dd><dt>受僱單位</dt><dd>${esc(p.受僱單位)}</dd>
<dt>聯絡地址</dt><dd>${esc(p.聯絡地址)}</dd><dt>手機</dt><dd>${esc(p.手機號碼)}</dd><dt>簽署時間</dt><dd>${esc(p.簽署時間)}</dd>
<dt>繳費</dt><dd>${payRow && payRow.繳費時間 ? `${esc(payRow.繳費時間)}　末五碼 ${esc(payRow.帳號末五碼)}${isG ? '（雇主統一繳費）' : ''}` : '尚未上傳'}</dd>
<dt>專屬連結</dt><dd><button id="cpl" style="min-height:34px">複製學員連結</button></dd></dl>
<div class="imgs">${imgSlot(p.證件正面, '證件正面')}${imgSlot(p.證件反面, '證件反面')}${imgSlot(p.簽名, '簽名')}${imgSlot(payRow ? payRow.轉帳截圖 : '', isG ? '轉帳截圖（雇主）' : '轉帳截圖')}</div>
<div class="act">
${!isG ? `<div class="r"><button class="okb" data-st="報名成功">審核通過（報名成功）</button>${s !== '待審核' ? '<button data-st="待審核">改回待審核</button>' : ''}</div>` : '<p class="muted" style="margin:0;color:var(--sub)">團報學員的繳費審核請到「雇主團報」頁處理；這裡只處理個人資料或證件的補件。</p>'}
<label><b>補件說明</b><textarea id="note" rows="2" placeholder="例：身分證反面模糊，請重新拍照上傳">${esc(p.審核備註)}</textarea></label>
<div class="r"><button class="nob" data-st="需補件">要求補件</button>${isG && p.狀態 === '需補件' ? '<button data-st="已填寫">取消補件</button>' : ''}${!noData(p) ? '<button class="pri" id="one">輸出這張 A4</button>' : ''}</div>
</div>`, (m, close) => {
    fillImgs(m);
    m.querySelector('#cpl').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('已複製學員連結'); } catch (e) { prompt('請複製這個連結', link); } };
    m.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => {
      const st = b.dataset.st, note = m.querySelector('#note').value.trim();
      if (st === '需補件' && !note) { toast('請先寫補件說明，學員會在連結裡看到'); m.querySelector('#note').focus(); return; }
      b.disabled = true; if (await setStatus('people', p.報名編號, st, note)) close(); else b.disabled = false;
    });
    const one = m.querySelector('#one'); if (one) one.onclick = () => { close(); printA4([p.報名編號]); };
  });
}

/* ---------- 雇主團報 ---------- */
function vGroups() {
  const gs = D.groups.slice().sort((a, b) => b.建立時間.localeCompare(a.建立時間));
  shell(`<div class="wrap">${gs.length ? `<table><thead><tr><th>編號</th><th>公司名稱</th><th>聯絡人</th><th>學員填寫</th><th>繳費</th><th>狀態</th><th>建立時間</th></tr></thead><tbody>
${gs.map(g => { const ms = D.people.filter(p => p.團報編號 === g.團報編號), done = ms.filter(p => p.狀態 !== '待填寫').length; return `<tr class="row" data-g="${esc(g.團報編號)}"><td>${esc(g.團報編號)}</td><td><b>${esc(g.公司名稱)}</b></td><td>${esc(g.聯絡人)} ${esc(g.聯絡電話)}</td><td>${g.狀態 === '意願登記' ? `預計 ${esc(g.預計人數)} 人` : `${done}／${ms.length}`}</td><td>${g.狀態 === '意願登記' ? '—' : g.繳費時間 ? '已上傳' : '未上傳'}</td><td>${tag(g.狀態)}</td><td>${esc(g.建立時間.slice(0, 16))}</td></tr>`; }).join('')}
</tbody></table>` : '<div class="empty">目前沒有雇主團報</div>'}</div>`);
  root.querySelectorAll('tr.row').forEach(tr => tr.onclick = () => groupPanel(tr.dataset.g));
}
function groupPanel(id) {
  const g = grp(id); if (!g) return;
  const ms = D.people.filter(p => p.團報編號 === id);
  panel(`<h1>${esc(g.公司名稱)}　${tag(g.狀態)}</h1>
${g.審核備註 ? `<div class="note">補件說明：${esc(g.審核備註)}</div>` : ''}
<dl class="kv"><dt>團報編號</dt><dd>${esc(g.團報編號)}</dd><dt>統一編號</dt><dd>${esc(g.統一編號)}</dd><dt>聯絡人</dt><dd>${esc(g.聯絡人)}　${esc(g.聯絡電話)}</dd><dt>人數</dt><dd>${esc(g.人數)}</dd>
<dt>繳費</dt><dd>${g.繳費時間 ? `${esc(g.繳費時間)}　末五碼 ${esc(g.帳號末五碼)}` : '尚未上傳'}</dd><dt>雇主連結</dt><dd><button id="cpg" style="min-height:34px">複製雇主管理連結</button></dd></dl>
<div class="imgs">${imgSlot(g.轉帳截圖, '轉帳截圖')}</div>
<h2>學員</h2><div class="wrap" style="margin-bottom:14px"><table><tbody>${ms.map(p => `<tr><td><b>${esc(p.姓名)}</b></td><td>${esc(p.手機號碼)}</td><td>${tag(p.狀態 === '已填寫' ? '已完成' : p.狀態)}</td></tr>`).join('')}</tbody></table></div>
${g.狀態 === '意願登記' ? `<div class="note">意願登記階段，預計 ${esc(g.預計人數)} 人。開放報名後，雇主用專屬連結填學員名單並繳費。</div>` : `<div class="act"><div class="r"><button class="okb" data-st="報名成功">繳費審核通過</button>${g.狀態 !== '待審核' ? '<button data-st="待審核">改回待審核</button>' : ''}</div>
<label><b>補件說明</b><textarea id="note" rows="2" placeholder="例：轉帳金額不足，請補繳差額後重新上傳">${esc(g.審核備註)}</textarea></label>
<div class="r"><button class="nob" data-st="需補件">要求雇主補件</button></div>
<p style="color:var(--sub);font-size:13px;margin:0">審核通過後，已完成填寫的學員會顯示「報名成功」；尚未填寫的學員填完後也會自動成功。</p></div>`}`, (m, close) => {
    fillImgs(m);
    m.querySelector('#cpg').onclick = async () => { const l = SITE + 'index.html#g-' + g.token; try { await navigator.clipboard.writeText(l); toast('已複製雇主連結'); } catch (e) { prompt('請複製這個連結', l); } };
    m.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => {
      const st = b.dataset.st, note = m.querySelector('#note').value.trim();
      if (st === '需補件' && !note) { toast('請先寫補件說明'); return; }
      b.disabled = true; if (await setStatus('groups', g.團報編號, st, note)) close(); else b.disabled = false;
    });
  });
}

/* ---------- 課程設定 ---------- */
function vCfg() {
  shell(`<div class="card"><h1>課程設定</h1><p style="color:var(--sub);margin-top:0">這裡的內容會顯示在報名網頁、同意書與 A4 上。課程日期請寫「115/12/24」格式，系統才能判斷年齡與居留證期限。「開放報名」選手動時，人數到門檻也不會自動開放，要你改成「已開放」才會開放；選自動則登記滿門檻就自動開放。</p>
<form id="cf"><div class="cfg">${CFG_KEYS.map(k => k === '開放報名'
    ? `<label><span>開放報名</span><select name="開放報名"><option value="否"${D.cfg[k] !== '是' && D.cfg[k] !== '自動' ? ' selected' : ''}>手動（等我開放）</option><option value="自動"${D.cfg[k] === '自動' ? ' selected' : ''}>自動（登記滿門檻就開放）</option><option value="是"${D.cfg[k] === '是' ? ' selected' : ''}>已開放（立即開放正式報名）</option></select></label>`
    : `<label><span>${k}${k === '開班門檻' ? '（人）' : ''}</span><input name="${k}" value="${esc(D.cfg[k])}"${k === '開班門檻' ? ' inputmode="numeric"' : ''}></label>`).join('')}</div>
<button class="pri" style="margin-top:16px;min-height:46px;padding:0 28px">儲存設定</button></form></div>`);
  document.getElementById('cf').onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(e.target), cfg = {}; CFG_KEYS.forEach(k => cfg[k] = fd.get(k));
    const b = e.target.querySelector('button'); b.disabled = true; b.textContent = '儲存中…';
    try { const r = await api('adminSaveCfg', { cfg }); D.cfg = r.cfg; toast('已儲存'); } catch (x) { toast('儲存失敗：' + x.message); }
    b.disabled = false; b.textContent = '儲存設定';
  };
}

/* ---------- A4 輸出 ---------- */
function consentA4(c) {
  return `<p>${esc(c.報名承辦單位)}（以下簡稱報名承辦單位）受託辦理本課程報名，並將資料提供予${esc(c.訓練單位)}（以下簡稱訓練單位）辦理訓練。依個人資料保護法第8條，告知下列事項：</p>
<ol><li><b>蒐集目的：</b>辦理營造作業安全訓練之報名、繳費確認、報到、上課錄影拍照、測驗、核發臺灣職安卡，並依「營造作業安全訓練實施要點」向勞動部職業安全衛生署（以下簡稱職安署）報請備查。</li>
<li><b>資料類別：</b>姓名、性別、身分證統一編號或居留證號、居留證有效期限、出生年月日、受僱單位、聯絡地址、手機號碼、身分證件影本、簽名、繳費資訊、上課錄影及照片、簽到退紀錄、測驗成績。</li>
<li><b>利用期間：</b>自蒐集日起至訓練結束後3年；法令另有規定者，從其規定。期滿即刪除或銷毀。</li>
<li><b>利用地區：</b>中華民國境內。</li>
<li><b>利用對象及方式：</b>報名承辦單位提供予訓練單位；訓練單位上傳至職安署營造作業安全訓練資料管理平臺；並供事業單位辦理工地進場查核、勞動檢查機構執行檢查。以紙本或電子方式處理。</li>
<li><b>當事人權利：</b>您得向報名承辦單位請求查詢、閱覽、製給複製本、補充或更正、停止蒐集處理利用或刪除；但依法令須保存者，不在此限。</li>
<li><b>不提供之影響：</b>未提供完整正確之資料，將無法完成報名、受訓及核發臺灣職安卡。</li>
<li><b>證件影本：</b>已加註「僅供職安卡申請使用」浮水印，不作其他用途。</li></ol>
<p class="decl">本人已閱讀並瞭解上述告知事項，同意報名承辦單位及訓練單位於上述範圍內蒐集、處理及利用本人之個人資料。</p>`;
}
function a4Html(p, im) {
  const c = D.cfg, t = p.證件類型 || '身分證', arc = t === '居留證';
  return `<div class="a4"><h3>營造作業安全訓練（臺灣職安卡）報名資料暨個人資料同意書</h3>
<div class="meta"><span>報名編號：${esc(p.報名編號)}</span><span>報名方式：${p.報名方式 === '團報' ? '雇主團報（' + esc((grp(p.團報編號) || {}).公司名稱 || '') + '）' : '個人'}</span><span>課程日期：${esc(c.課程日期)}</span></div>
<section><h4>身分證件影本<small>（相關可合法工作證件）</small></h4><div class="ids">
<div class="idbox">${im.f ? `<img src="${im.f}" alt="">` : ''}<span>${t}正面</span></div><div class="idbox">${im.b ? `<img src="${im.b}" alt="">` : ''}<span>${t}反面</span></div></div></section>
<section><h4>申請職安卡課程個人資料</h4><table>
<tr><td class="l">姓名</td><td>${esc(p.姓名)}</td><td class="l">性別</td><td>${esc(p.性別)}</td></tr>
<tr><td class="l">${arc ? '居留證號' : '身分證字號'}</td><td>${esc(p.證件號碼)}</td><td class="l">出生年月日</td><td>${esc(birthText(p.出生年月日))}</td></tr>
<tr><td class="l">手機號碼</td><td>${esc(fmtPhone(p.手機號碼))}</td><td class="l">受僱單位</td><td>${esc(p.受僱單位)}</td></tr>
<tr><td class="l">聯絡地址</td><td${arc ? '' : ' colspan="3"'}>${esc(p.聯絡地址)}</td>${arc ? `<td class="l">居留證期限</td><td>${esc(p.居留證期限)}</td>` : ''}</tr></table></section>
<section class="consent"><h4>個人資料蒐集、處理及利用同意書</h4>${consentA4(c)}</section>
<div class="sign"><div class="sbox"><b>立同意書人簽名</b>${im.s ? `<img src="${im.s}" alt="">` : ''}</div><div class="sbox"><b>簽署時間</b><div class="t">${esc(p.簽署時間)}</div></div></div>
<div class="foot">本文件由線上報名系統產生　報名承辦人：${esc(c.承辦人姓名)}　聯絡電話：${esc(c.承辦人電話)}</div></div>`;
}
async function printA4(ids) {
  const ps = ids.map(id => D.people.find(p => p.報名編號 === id)).filter(p => p && !noData(p));
  const skip = ids.length - ps.length;
  if (!ps.length) return toast('選取的學員都還沒填寫資料，無法輸出');
  const t = toast('準備 A4 中…', 600000);
  const out = [];
  try {
    for (let i = 0; i < ps.length; i++) {
      t.textContent = `準備 A4 中…（${i + 1}／${ps.length}）`;
      const p = ps[i];
      const [f, b, s] = await Promise.all([getImg(p.證件正面), getImg(p.證件反面), getImg(p.簽名)]);
      out.push(a4Html(p, { f, b, s }));
    }
  } catch (e) { t.remove(); return toast('讀取證件失敗：' + e.message); }
  const pr = document.getElementById('print'); pr.innerHTML = out.join('');
  await Promise.all([...pr.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
  t.remove();
  if (skip) toast(`已略過 ${skip} 位尚未填寫資料的學員`);
  setTimeout(() => window.print(), 100);
}

/* ---------- Excel 學員名冊 ---------- */
async function exportXlsx(ids) {
  if (!window.ExcelJS) return toast('Excel 元件還在載入，請稍後再按一次');
  const src = ids ? ids.map(id => D.people.find(p => p.報名編號 === id)) : D.people;
  const ps = src.filter(p => p && !noData(p)).sort((a, b) => a.建立時間.localeCompare(b.建立時間));
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('學員名冊');
  const F = '標楷體', thin = { style: 'thin', color: { argb: 'FF000000' } }, B = { top: thin, left: thin, bottom: thin, right: thin };
  ws.columns = [6, 10, 6, 14, 12, 20, 34, 13, 17, 11].map(w => ({ width: w }));
  ws.mergeCells('A1:H1'); const t = ws.getCell('A1'); t.value = '格式二 學員名冊'; t.font = { name: F, size: 14, bold: true };
  const hdr = ['序號', '姓名', '性別', '身分證字號', '出生年月日', '受僱/受指揮監督單位', '聯絡地址', '手機號碼', '繳費時間', '帳號末五碼'];
  const hr = ws.getRow(2); hr.values = hdr; hr.height = 30;
  hr.eachCell((c, n) => { c.font = { name: F, size: 11, bold: true }; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; c.border = B; if (n > 8) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7E6E6' } }; });
  ps.forEach((p, i) => {
    const pay = p.報名方式 === '團報' ? (grp(p.團報編號) || {}) : p;
    const r = ws.getRow(i + 3);
    r.values = [i + 1, p.姓名, p.性別, p.證件號碼, p.出生年月日, p.受僱單位, p.聯絡地址, p.手機號碼, pay.繳費時間 || '', pay.帳號末五碼 || ''];
    r.height = 24;
    r.eachCell({ includeEmpty: true }, (c, n) => {
      if (n > 10) return;
      c.font = { name: F, size: 11 }; c.border = B;
      c.alignment = { horizontal: n === 6 || n === 7 ? 'left' : 'center', vertical: 'middle', wrapText: true };
      if (n > 1) c.numFmt = '@';
      if (n > 8) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7E6E6' } };
    });
  });
  const last = ps.length + 2;
  const nt = ws.getCell(`I${last + 2}`); nt.value = 'I、J 欄為承辦人內部使用，不在列印範圍內'; nt.font = { name: F, size: 10, color: { argb: 'FFC00000' } };
  ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, printArea: `A1:H${last}`, printTitlesRow: '2:2', margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 } };
  ws.views = [{ state: 'frozen', ySplit: 2 }];
  interestSheet(wb, F, B);
  const buf = await wb.xlsx.writeBuffer();
  const d = new Date(), stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = `學員名冊_${stamp}.xlsx`; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`已匯出：學員名冊 ${ps.length} 人＋意願登記`);
}
function interestSheet(wb, F, B) {
  const ws = wb.addWorksheet('意願登記');
  const ip = D.people.filter(p => p.意願登記時間 && p.報名方式 === '個人').map(p => ({
    t: p.意願登記時間, type: '個人', name: p.姓名, tax: '', contact: '', phone: p.手機號碼, n: 1,
    prog: p.狀態 === '意願登記' ? '尚未填資料' : p.狀態 === '報名成功' ? '報名成功' : '已填資料', link: SITE + 'index.html#t-' + p.token }));
  const ig = D.groups.filter(g => g.意願登記時間).map(g => ({
    t: g.意願登記時間, type: '團體', name: g.公司名稱, tax: g.統一編號, contact: g.聯絡人, phone: g.聯絡電話, n: Number(g.預計人數) || 0,
    prog: g.狀態 === '意願登記' ? '尚未填名單' : g.狀態 === '報名成功' ? '報名成功' : '已填名單', link: SITE + 'index.html#g-' + g.token }));
  const rows = ip.concat(ig).sort((a, b) => a.t.localeCompare(b.t));
  const th = Number(D.cfg.開班門檻) || 60, total = rows.reduce((a, r) => a + r.n, 0);
  ws.columns = [6, 7, 18, 11, 10, 13, 7, 16, 12, 46].map(w => ({ width: w }));
  ws.mergeCells('A1:J1'); ws.getCell('A1').value = '意願登記統計'; ws.getCell('A1').font = { name: F, size: 14, bold: true };
  ws.mergeCells('A2:J2');
  ws.getCell('A2').value = `個人 ${ip.length} 人　團體 ${ig.length} 團共 ${ig.reduce((a, r) => a + r.n, 0)} 人　合計 ${total} 人／開班門檻 ${th} 人　${D.open ? '（已開放正式報名）' : '（尚未開放）'}`;
  ws.getCell('A2').font = { name: F, size: 11, bold: true };
  const hr = ws.getRow(4); hr.values = ['序號', '類型', '姓名或公司名稱', '統一編號', '聯絡人', '手機或電話', '人數', '登記時間', '目前進度', '專屬連結']; hr.height = 24;
  hr.eachCell(c => { c.font = { name: F, size: 11, bold: true }; c.alignment = { horizontal: 'center', vertical: 'middle' }; c.border = B; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF0F2' } }; });
  rows.forEach((r, i) => {
    const row = ws.getRow(i + 5);
    row.values = [i + 1, r.type, r.name, r.tax, r.contact, r.phone, r.n, rocTime(r.t), r.prog, { text: r.link, hyperlink: r.link }];
    row.eachCell({ includeEmpty: true }, (c, n) => {
      if (n > 10) return;
      c.font = n === 10 ? { name: F, size: 10, color: { argb: 'FF1155CC' }, underline: true } : { name: F, size: 11 };
      c.border = B; c.alignment = { horizontal: n === 3 || n === 10 ? 'left' : 'center', vertical: 'middle' };
      if (n === 4 || n === 6) c.numFmt = '@';
    });
  });
  ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, printTitlesRow: '4:4', margins: { left: 0.4, right: 0.4, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 } };
  ws.views = [{ state: 'frozen', ySplit: 4 }];
}

/* ---------- 啟動 ---------- */
if (pw || DEMO) { if (DEMO && !pw) vLogin(); else load(); } else vLogin();
}
