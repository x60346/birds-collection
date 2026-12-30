// 12-21 使用者：「畫面放大／拍照功能與相冊」。這裡只放跟遊戲規則無關的兩件事：
// ① snapPhone：把手機畫面（#phone）照現在看到的樣子畫成一張圖
//    做法：複製畫面 → 圖片都換成內嵌的資料、canvas 的內容貼成背景、正在動的東西停在現在那一格
//    → 包進 SVG 的 foreignObject → 畫到 canvas。蓋著 data-nosnap 的（相機按鈕、取景框）不會拍進去
// ② album：相簿存在手機的 IndexedDB（照片太大，不放存檔；清掉網站資料才會不見）

const XHTML = 'http://www.w3.org/1999/xhtml';
const DEF = /^(defs|symbol|clippath|mask|pattern|lineargradient|radialgradient|filter|marker|stop|fe[a-z]+)$/i;   // 被別人用 url(#…) 指到的，藏著也要留
const dataCache = new Map();
const blobData = b => new Promise((ok, bad) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = bad; f.readAsDataURL(b); });
function toData(url) {
  if (!url || /^(data:|#)/.test(url)) return Promise.resolve(url);
  const abs = new URL(url, location.href).href;
  if (!dataCache.has(abs)) dataCache.set(abs, fetch(abs).then(r => r.blob()).then(blobData).catch(() => ''));
  return dataCache.get(abs);
}
// 字串裡的 url(…) 都換成資料（base＝相對路徑從哪裡算）
async function inlineUrls(text, base) {
  const urls = [...new Set([...text.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)].map(m => m[2]).filter(u => !/^(data:|#)/.test(u)))];
  const map = new Map(await Promise.all(urls.map(async u => [u, await toData(new URL(u, base).href)])));
  return text.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, u) => map.has(u) ? `url("${map.get(u)}")` : m);
}
let cssText = null;
async function pageCss() {
  if (cssText) return cssText;
  const parts = await Promise.all([...document.querySelectorAll('link[rel="stylesheet"], style')].map(async el => {
    if (el.tagName === 'STYLE') return inlineUrls(el.textContent, location.href);
    const t = await fetch(el.href).then(r => r.text()).catch(() => '');
    return inlineUrls(t, el.href);
  }));
  // 照片是一張靜止的圖：裡面的動畫會從第一格開始畫（大廳的淡入＝全透明，拍出來整片不見）。
  // 遊戲的樣式包進 @layer，後面那條沒包的規則一定贏過它；正在動的東西，copy() 已經把現在那一格寫在 style 上
  return (cssText = `@layer game {\n${parts.join('\n')}\n}\n*, ::before, ::after { animation: none; transition: none; }`);
}

// 複製一個元素（連同裡面）：jobs 收集要等的圖片
function copy(el, jobs, inDef) {
  if (el.nodeType === 3) return el.cloneNode();
  if (el.nodeType !== 1 || el.hasAttribute('data-nosnap') || /^(SCRIPT|NOSCRIPT)$/.test(el.tagName)) return null;
  const tag = el.localName, def = inDef || DEF.test(tag), cs = getComputedStyle(el);
  if (!def && cs.display === 'none') return null;
  if (tag === 'canvas' && cs.visibility === 'hidden') return null;
  const c = el.cloneNode(false);
  if (tag === 'canvas') {   // 空的 canvas 留著（大小、樣式規則都一樣），內容貼成背景
    try { c.style.background = `url("${el.toDataURL()}") 0 0 / 100% 100% no-repeat`; } catch (e) { /* 畫不出來就空著 */ }
  } else if (tag === 'img') {
    c.removeAttribute('srcset'); c.removeAttribute('loading');
    jobs.push(toData(el.currentSrc || el.src).then(d => c.setAttribute('src', d)));
  } else if (tag === 'image' || tag === 'use') {
    const h = el.getAttribute('href') || el.getAttribute('xlink:href');
    if (h && !h.startsWith('#')) jobs.push(toData(h).then(d => { c.removeAttribute('xlink:href'); c.setAttribute('href', d); }));
  }
  const st = c.getAttribute && c.getAttribute('style');
  if (st && /url\(/.test(st) && tag !== 'canvas') jobs.push(Promise.resolve().then(() => inlineUrls(c.getAttribute('style'), location.href)).then(t => c.setAttribute('style', t)));   // 等整個複製完再換：下面還會補上捲動的位置（12-30 艙房的牆有花紋，拍出來跑到左邊）
  // 正在動的（呼吸、晃、閃）：停在現在這一格。動到的屬性照現在算出來的值寫死
  const anims = el.getAnimations ? el.getAnimations() : [];
  if (anims.length) {
    const props = new Set();
    for (const a of anims) for (const k of (a.effect && a.effect.getKeyframes ? a.effect.getKeyframes() : [])) for (const p of Object.keys(k)) if (!/^(offset|easing|composite|computedOffset)$/.test(p)) props.add(p);
    for (const p of props) { const v = cs[p]; if (v != null && v !== '') c.style[p] = v; }
    c.style.animation = 'none'; c.style.transition = 'none';
  }
  // 捲動過的框：複製出來會回到最左上，改成把裡面的東西往回推
  const sl = el.scrollLeft || 0, sTop = el.scrollTop || 0;
  for (const ch of el.childNodes) {
    const cc = copy(ch, jobs, def); if (!cc) continue;
    if ((sl || sTop) && cc.nodeType === 1) cc.style.translate = `${-sl}px ${-sTop}px`;
    c.append(cc);
  }
  return c;
}

const wait = ms => new Promise(ok => setTimeout(ok, ms));
const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
// rect：要拍的範圍（手機設計稿座標 390×844）；scale：輸出放大幾倍；回傳 canvas
export async function snapPhone(phone, rect, scale = 2) {
  const jobs = [], root = document.createElementNS(XHTML, 'div');
  const bs = getComputedStyle(document.body);
  root.setAttribute('style', (document.documentElement.getAttribute('style') || '') + `;width:390px;height:844px;font-family:${bs.fontFamily};color:${bs.color};`);
  const style = document.createElementNS(XHTML, 'style'); style.textContent = await pageCss(); root.append(style);
  for (const s of document.querySelectorAll('body > svg')) { const c = copy(s, jobs, true); if (c) root.append(c); }   // 圖示定義（<use> 會用到）
  const ph = copy(phone, jobs, false);
  Object.assign(ph.style, { position: 'relative', left: '0', top: '0', transform: 'none', margin: '0' });
  root.append(ph);
  await Promise.all(jobs);
  const W = rect.w, H = rect.h, OW = Math.round(W * scale), OH = Math.round(H * scale);
  const xml = new XMLSerializer().serializeToString(root);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${OW}" height="${OH}" viewBox="${rect.x} ${rect.y} ${W} ${H}"><foreignObject x="0" y="0" width="390" height="844">${xml}</foreignObject></svg>`;
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const out = document.createElement('canvas'); out.width = OW; out.height = OH;
  const x = out.getContext('2d');
  const draw = () => { x.fillStyle = getComputedStyle(phone).backgroundColor || '#fff'; x.fillRect(0, 0, OW, OH); x.drawImage(img, 0, 0, OW, OH); };
  draw();
  if (safari) for (let i = 0; i < 2; i++) { await wait(120); draw(); }   // Safari 第一次畫時，裡面的圖常常還沒解好
  return out;
}
export const toJpeg = (c, q = .9) => new Promise((ok, bad) => c.toBlob(b => b ? ok(b) : bad(new Error('照片存不起來')), 'image/jpeg', q));
export function shrinkTo(c, w) {
  const o = document.createElement('canvas'); o.width = w; o.height = Math.round(c.height * w / c.width);
  const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o;
}

// ---------- 相簿：{ id, at, place, w, h, img（Blob）, thumb（Blob） } ----------
const DB = 'birds-album', STORE = 'photos';
let dbp = null;
const open = () => dbp || (dbp = new Promise((ok, bad) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
  r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; bad(r.error); };
}));
async function run(mode, f) {
  const d = await open();
  return new Promise((ok, bad) => {
    const t = d.transaction(STORE, mode), req = f(t.objectStore(STORE));
    t.oncomplete = () => ok(req.result); t.onerror = t.onabort = () => bad(t.error || new Error('相簿打不開'));
  });
}
export const album = {
  add: p => run('readwrite', s => s.add(p)),
  all: async () => (await run('readonly', s => s.getAll())).sort((a, b) => b.at - a.at),   // 新拍的在前面
  del: id => run('readwrite', s => s.delete(id)),
  clear: () => run('readwrite', s => s.clear()),   // 12-24 使用者：重設存檔要連照片一起清
};
