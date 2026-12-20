// 開場劇情的畫面工具（12-13，新手劇情.md）：對話框、教學指引圈、提示、拖曳箭頭、等條件、黑幕。
// 劇情順序本身寫在 main.js 最後的「開場劇情」那段；這裡只管畫面元件，不碰遊戲資料
export function makeStory(phone, { avatar, clear }) {   // clear(el)：圈到東西時，把蓋在上面的跳窗關掉（main.js 給）
  const layer = document.createElement('div'); layer.className = 'story'; phone.append(layer);
  const k = () => phone.getBoundingClientRect().width / 390;   // 手機畫面縮放
  // 元素在手機畫面裡的位置（設計稿座標 390×844）
  const box = el => { const P = phone.getBoundingClientRect(), r = el.getBoundingClientRect(), s = k();
    return { l: (r.left - P.left) / s, t: (r.top - P.top) / s, w: r.width / s, h: r.height / s }; };
  // 12-16 使用者：要圈的東西在畫面外（房間、星球、清單捲走了）就捲過來，不然教學把四周擋住，玩家滑不回去
  let revealAt = 0;
  const reveal = el => {
    if (performance.now() - revealAt < 700) return;   // 正在捲，等它捲完
    for (let p = el.parentElement; p && p !== phone; p = p.parentElement) {
      const cs = getComputedStyle(p);
      const sx = p.scrollWidth > p.clientWidth + 1 && /auto|scroll/.test(cs.overflowX), sy = p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(cs.overflowY);
      if (!sx && !sy) continue;
      const b = box(el), w = box(p), to = {};
      if (sx && (b.l < w.l + 8 || b.l + b.w > w.l + w.w - 8)) to.left = p.scrollLeft + b.l + b.w / 2 - (w.l + w.w / 2);
      if (sy && (b.t < w.t + 8 || b.t + b.h > w.t + w.h - 8)) to.top = p.scrollTop + b.t + b.h / 2 - (w.t + w.h / 2);
      if ('left' in to || 'top' in to) { p.scrollTo({ ...to, behavior: 'smooth' }); revealAt = performance.now(); return; }
    }
  };
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  const until = (cond, every = 250) => new Promise(ok => { if (cond()) return ok(); const t = setInterval(() => { if (cond()) { clearInterval(t); ok(); } }, every); });
  const block = () => { const b = document.createElement('div'); b.className = 'st-block'; layer.append(b); return b; };

  // 12-15 第三版：\n 換行；「・」開頭的行是條列；AI 句子裡的（……）是小聲嘀咕（小字淡色）
  const fmt = (who, text) => text.split('\n').map(l => {
    const h = who === 'ai' ? l.replace(/（[^（）]*）/g, m => `<small class="aside">${m}</small>`) : l;
    return l.startsWith('・') ? `<span class="li">${h.slice(1)}</span>` : `<span class="ln">${h}</span>`;
  }).join('');
  // 對話：一句一句點下去。who＝'ai'（AI 小鳥，有頭像）、'me'（主角說的話）、'think'（主角心裡話，淡色小字）。對話時整個畫面點哪裡都是下一句
  // 第三格（可省）＝語氣：'muse'＝AI 若有所思（頭像轉開、字慢慢出來；12-19 燈塔的記號）
  async function talk(lines) {
    let last = null;   // 最後一下點在哪（回傳給呼叫的人：例如 AI 說「在螢幕裡」時玩家直接點螢幕）
    const catcher = document.createElement('div'); catcher.className = 'st-catch';
    const t = document.createElement('div'); t.className = 'st-talk';
    layer.append(catcher, t);
    for (const [who, text, mood] of lines) {
      t.className = 'st-talk ' + who + (mood ? ' ' + mood : '');
      t.innerHTML = (who === 'ai' ? '<svg class="ava"></svg>' : '') + `<p>${fmt(who, text)}</p><i class="more">▼</i>`;
      if (who === 'ai') avatar(t.querySelector('.ava'));
      t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
      await wait(350);   // 太快點會跳過還沒看到的句子
      last = await new Promise(ok => catcher.addEventListener('click', ok, { once: true }));
    }
    catcher.remove(); t.remove();
    return last;
  }
  // 12-17 使用者：AI 問一句、玩家選（例：太空站「要進去了嗎？」）。回傳選了第幾個；點選項以外的地方＝最後一個（不要）
  async function ask(text, choices) {
    const catcher = document.createElement('div'); catcher.className = 'st-catch';
    const t = document.createElement('div'); t.className = 'st-talk ai ask';
    t.innerHTML = `<svg class="ava"></svg><p>${fmt('ai', text)}</p><div class="st-opts sb-acts">${choices.map((c, i) => `<button class="fx-btn${i ? ' ghost' : ''}" data-i="${i}">${c}</button>`).join('')}</div>`;
    avatar(t.querySelector('.ava'));
    layer.append(catcher, t); void t.offsetWidth; t.classList.add('in');
    await wait(350);
    const i = await new Promise(ok => {
      t.querySelector('.st-opts').addEventListener('click', e => { const b = e.target.closest('button'); if (b) ok(+b.dataset.i); });
      catcher.addEventListener('click', () => ok(choices.length - 1), { once: true });
    });
    catcher.remove(); t.remove();
    return i;
  }
  // 指引圈：圈住要點的東西，旁邊一句話。目標會動（捲動、換畫面）就跟著。回傳 stop()
  // lock＝只能點圈起來的地方（12-14 使用者：教學時玩家會到處亂按，跑到奇怪的地方）；四塊透明板擋住圈外。目標看不到時不擋，免得卡死
  // showRing＝false：不畫圈（例如整個實驗室都能點，只擋住別的地方）
  function coach(target, text, place = 'above', lock = true, showRing = true) {
    const ring = document.createElement('div'); ring.className = 'st-ring';
    const tip = document.createElement('div'); tip.className = 'st-tip ' + place; tip.textContent = text; tip.hidden = !text;
    layer.append(ring, tip);
    const walls = lock ? [block(), block(), block(), block()] : [];
    let shown = false;
    const put = () => {
      const el = typeof target === 'function' ? target() : target;
      const ok = el && el.isConnected && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
      ring.hidden = !ok || !showRing; tip.hidden = !ok || !text; for (const w of walls) w.hidden = !ok;
      if (!ok) { shown = false; return; }
      // 12-19 使用者：教學時要把多餘的跳窗關掉（手錶開著時溫溫來了，「現在！」圈在手錶後面，× 又被擋住，卡住）→ 圈到的那一刻先清掉
      if (!shown) { shown = true; if (clear) clear(el); }
      reveal(el);
      const b = box(el);
      // .btn 下面有 4px 的立體邊，圈要連它一起圈，上下才會一樣寬
      const pad = 6, L = b.l - pad, T = b.t - pad, R = b.l + b.w + pad, B = b.t + b.h + pad + (el.matches('.btn') ? 4 : 0);
      Object.assign(ring.style, { left: L + 'px', top: T + 'px', width: R - L + 'px', height: B - T + 'px' });
      if (walls.length) [[0, 0, 390, T], [0, B, 390, 844 - B], [0, T, L, B - T], [R, T, 390 - R, B - T]].forEach(([x, y, w, h], i) =>
        Object.assign(walls[i].style, { left: x + 'px', top: y + 'px', width: Math.max(0, w) + 'px', height: Math.max(0, h) + 'px' }));
      const tx = Math.min(390 - 90, Math.max(90, b.l + b.w / 2));
      tip.style.left = tx + 'px'; const h = tip.offsetWidth / 2 - 14; tip.style.setProperty('--ax', Math.max(-h, Math.min(h, b.l + b.w / 2 - tx)) + 'px');   // 小尖角對準圈的中間（提示被擠到邊邊時也一樣）
      tip.style.top = (place === 'above' ? T - 12 : B + 12) + 'px';
    };
    put(); const t = setInterval(put, 120);
    return () => { clearInterval(t); ring.remove(); tip.remove(); walls.forEach(w => w.remove()); };
  }
  // 指引直到條件成立
  async function guide(target, text, cond, place, lock = true, showRing = true) { const stop = coach(target, text, place, lock, showRing); await until(cond); stop(); }
  // 整個畫面先擋住（等東西的時候不讓玩家跑掉）。回傳解除
  function lockAll() { const b = block(); Object.assign(b.style, { left: 0, top: 0, width: '390px', height: '844px' }); phone.classList.add('locked'); return () => { b.remove(); phone.classList.remove('locked'); }; }   // 12-16：導覽列跟著變暗
  // 拖曳示意：從 from（元素）到 to（手機畫面座標 [x, y]）一條虛線箭頭，一顆手指圓點沿著線一直滑過去。回傳 stop()
  function dragHint(from, to) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'st-drag'); svg.setAttribute('viewBox', '0 0 390 844');
    layer.append(svg);
    const draw = () => {
      const el = typeof from === 'function' ? from() : from; if (!el || !el.isConnected) { svg.innerHTML = ''; return; }
      const b = box(el), x1 = b.l + b.w / 2, y1 = b.t + b.h / 2, [x2, y2] = to, mx = (x1 + x2) / 2 - 40, my = Math.min(y1, y2) - 30;
      const d = `M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}`;
      if (svg.dataset.d === d) return; svg.dataset.d = d;
      svg.innerHTML = `<path class="line" d="${d}"/><circle class="goal" cx="${x2}" cy="${y2}" r="16"/><circle class="dot" r="11"><animateMotion dur="1.6s" repeatCount="indefinite" path="${d}" keyPoints="0;1;1" keyTimes="0;.75;1" calcMode="linear"/></circle>`;
    };
    draw(); const t = setInterval(draw, 200);
    return () => { clearInterval(t); svg.remove(); };
  }
  // 沒有目標的提示（畫面中間偏下的一條字）
  function hint(text) { const h = document.createElement('div'); h.className = 'st-hint'; h.textContent = text; layer.append(h); return () => h.remove(); }
  // 黑幕淡入淡出
  async function black(on, ms = 700) {
    let c = layer.querySelector('.st-black');
    if (!c) { c = document.createElement('div'); c.className = 'st-black'; layer.append(c); void c.offsetWidth; }
    c.style.transitionDuration = ms + 'ms'; c.classList.toggle('on', on);
    await wait(ms);
    if (!on) c.remove();
  }
  return { layer, talk, ask, coach, guide, lockAll, dragHint, hint, black, until, wait, box };
}
