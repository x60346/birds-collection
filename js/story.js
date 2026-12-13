// 開場劇情的畫面工具（12-13，新手劇情.md）：對話框、教學指引圈、提示、等條件、黑幕。
// 劇情順序本身寫在 main.js 最後的「開場劇情」那段；這裡只管畫面元件，不碰遊戲資料
export function makeStory(phone, { avatar }) {
  const layer = document.createElement('div'); layer.className = 'story'; phone.append(layer);
  const k = () => phone.getBoundingClientRect().width / 390;   // 手機畫面縮放
  // 元素在手機畫面裡的位置（設計稿座標 390×844）
  const box = el => { const P = phone.getBoundingClientRect(), r = el.getBoundingClientRect(), s = k();
    return { l: (r.left - P.left) / s, t: (r.top - P.top) / s, w: r.width / s, h: r.height / s }; };
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  const until = (cond, every = 250) => new Promise(ok => { const t = setInterval(() => { if (cond()) { clearInterval(t); ok(); } }, every); if (cond()) { clearInterval(t); ok(); } });

  // 對話：一句一句點下去。who＝'ai'（AI 小鳥，有頭像）或 'me'（主角心裡話，淡色小字）。對話時整個畫面點哪裡都是下一句
  async function talk(lines) {
    const catcher = document.createElement('div'); catcher.className = 'st-catch';
    const t = document.createElement('div'); t.className = 'st-talk';
    layer.append(catcher, t);
    for (const [who, text] of lines) {
      t.className = 'st-talk ' + who;
      t.innerHTML = (who === 'ai' ? '<svg class="ava"></svg>' : '') + `<p>${text}</p><i class="more">▼</i>`;
      if (who === 'ai') avatar(t.querySelector('.ava'));
      t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
      await wait(350);   // 太快點會跳過還沒看到的句子
      await new Promise(ok => catcher.addEventListener('click', ok, { once: true }));
    }
    catcher.remove(); t.remove();
  }
  // 指引圈：圈住要點的東西，旁邊一句話。目標會動（捲動、換畫面）就跟著；看不到就藏起來。回傳 stop()
  function coach(target, text, place = 'above') {
    const ring = document.createElement('div'); ring.className = 'st-ring';
    const tip = document.createElement('div'); tip.className = 'st-tip ' + place; tip.textContent = text;
    layer.append(ring, tip);
    const put = () => {
      const el = typeof target === 'function' ? target() : target;
      const ok = el && el.isConnected && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
      ring.hidden = tip.hidden = !ok; if (!ok) return;
      const b = box(el), pad = 6;
      Object.assign(ring.style, { left: b.l - pad + 'px', top: b.t - pad + 'px', width: b.w + pad * 2 + 'px', height: b.h + pad * 2 + 'px' });
      const cx = Math.min(390 - 90, Math.max(90, b.l + b.w / 2));
      tip.style.left = cx + 'px';
      tip.style.top = (place === 'above' ? b.t - pad - 12 : b.t + b.h + pad + 12) + 'px';
    };
    put(); const t = setInterval(put, 120);
    return () => { clearInterval(t); ring.remove(); tip.remove(); };
  }
  // 指引直到條件成立
  async function guide(target, text, cond, place) { const stop = coach(target, text, place); await until(cond); stop(); }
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
  return { layer, talk, coach, guide, hint, black, until, wait, box };
}
