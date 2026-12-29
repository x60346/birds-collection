// 主畫面上的主角和 AI 小鳥（12-28 使用者：Q 版、幾組動作、每次回主畫面隨機出現在各處；各部位分開，像小小的 spine）
// 主角＝GPT 照母版畫的整隻姿勢（12-29），切成一塊一塊放進 me.webp：手和腿各是一條，換動作就換一張圖、不折；嘴巴照 GPT 畫的 6 種描，手上的東西、小記號是程式畫的
// 加一組動作＝在 SCENES 加一列：放哪裡（at，船的原圖座標）、每一刻的姿勢（pose）、AI 小鳥可以做什麼（ai）
export const HX = u => u * .4257 - 3.8, HY = v => v * .4257 + 128.5;   // 船的原圖座標 → 主畫面（390 寬）
const INK = '#623a47', LINE = '#967063', HOLO = '#7ff0dc';
// me.webp 每一塊：[圖集 x, y, 寬, 高, 放在哪 x, y, 轉的中心 x, y]。後四個的單位是「母版的點」（圖集是它的 1/4），五種姿勢各有自己的座標：
// 站著（沒有字頭）、s 坐著、b 背影、n 打瞌睡、c 蹲著。切圖和這張表由 版面示意-1228/切圖/bake.js 產生
const PART = {
  head: [381, 0, 124, 113, 132, 48, 415, 470], tail: [456, 312, 28, 29, 208, 448, 306, 474], body: [258, 231, 68, 73, 276, 460, 415, 740],
  coatB: [87, 231, 73, 75, 264, 464, 415, 740], lapel: [336, 312, 16, 33, 436, 488, 415, 740], near: [327, 231, 31, 58, 232, 476, 332, 505],
  far: [359, 231, 28, 56, 468, 472, 488, 502], up: [94, 312, 45, 42, 468, 384, 503, 500], reach: [382, 312, 43, 31, 456, 476, 471, 520],
  legN: [170, 312, 37, 41, 296, 684, 362, 745], legF: [269, 312, 38, 38, 388, 684, 478, 745], sHead: [127, 0, 126, 114, 64, 20, 335, 466],
  sTail: [0, 361, 30, 28, 124, 408, 230, 440], sBody: [161, 231, 96, 74, 128, 452, 335, 640], sNear: [0, 312, 42, 48, 184, 444, 245, 480],
  sFar: [140, 312, 29, 42, 360, 452, 410, 480], sLegN: [388, 231, 43, 54, 240, 604, 320, 640], sLegF: [432, 231, 42, 52, 336, 600, 420, 630],
  bHead: [0, 117, 127, 113, 48, 28, 290, 460], bTail: [308, 312, 27, 35, 188, 420, 252, 436], bBody: [128, 117, 87, 95, 104, 448, 262, 740],
  bHands: [292, 117, 67, 94, 140, 452, 262, 740], bPoint: [216, 117, 75, 95, 124, 448, 262, 740], point: [208, 312, 60, 39, 328, 400, 334, 496],
  nHead: [254, 0, 126, 114, 100, 36, 400, 480], nTail: [426, 312, 29, 30, 156, 436, 262, 470], nBody: [360, 117, 128, 94, 152, 452, 410, 725],
  cHead: [0, 0, 126, 116, 184, 28, 400, 480], cTail: [353, 312, 28, 32, 192, 376, 276, 440], cBody: [0, 231, 86, 80, 172, 436, 390, 735],
  cArm: [43, 312, 50, 46, 448, 476, 482, 505] };
const Q = 4, K = .0622;   // 圖集 → 母版的點、母版的點 → 主畫面
export const BOX = { w: 92, h: 92, x: 46, y: 80 }, AIB = { w: 72, h: 72, x: 36, y: 44 }, PX = 1.5;   // 兩張小畫布和原點（主角的腳、小鳥的腳）
const wave = (t, s, a = 1) => Math.sin(t * s) * a, mix = (a, b, k) => a + (b - a) * k, ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
const beat = (t, every, len, ramp = .35) => { const u = t % every; return ease(u / ramp) * ease((len - u) / ramp); };   // 每 every 秒做一次、一次 len 秒：0→1→0

// ---------- 主角 ----------
let atlas = null;
export const ready = new Promise(ok => { const im = new Image(); im.onload = () => { atlas = im; ok(); }; im.src = 'art/hub/me.webp'; });
// 貼一塊：r＝轉多少、dx dy＝挪多少、m＝-1 左右對過來
function bit(x, n, r = 0, dx = 0, dy = 0, m = 1) { const [a, b, w, h, ox, oy, px, py] = PART[n]; x.save(); x.translate(px + dx, py + dy); x.rotate(r); x.scale(m, 1); x.drawImage(atlas, a, b, w, h, ox - px, oy - py, w * Q, h * Q); x.restore(); }
// 嘴巴（原點＝嘴的中間，寬約 97，畫的時候縮成一半）
const MOUTH = {
  smile: x => { x.moveTo(-48, -11); x.bezierCurveTo(-26, 20, 26, 20, 48, -13); }, flat: x => { x.moveTo(-35, 0); x.lineTo(35, 0); },
  open: x => { x.moveTo(-47, -20); x.quadraticCurveTo(0, -14, 47, -20); x.bezierCurveTo(44, 10, 24, 26, 0, 26); x.bezierCurveTo(-24, 26, -44, 10, -47, -20); x.closePath(); },
  o: x => x.ellipse(0, 0, 22, 27, 0, 0, 7), yawn: x => x.ellipse(0, 0, 44, 26, 0, 0, 7),
  sip: x => { x.moveTo(-19, -7); x.lineTo(19, -7); x.bezierCurveTo(17, 5, 9, 9, 0, 9); x.bezierCurveTo(-9, 9, -17, 5, -19, -7); x.closePath(); } };
// 頭：[圖, 馬尾, 嘴巴在哪 x, y, 斜多少, 頭頂 x, y]；頭頂＝小鳥停的地方
const HEADS = { front: ['head', 'tail', 450, 458, -.07, 372, 84], down: ['sHead', 'sTail', 381, 437, -.12, 312, 62], back: ['bHead', 'bTail', 0, 0, 0, 304, 62], nap: ['nHead', 'nTail', 443, 451, -.2, 344, 76], crouch: ['cHead', 'cTail', 491, 457.5, -.12, 436, 70] };
// 姿勢＝{ foot 腳的位置、list 由後往前畫、head 頭 }。list 的一項：'塊'、['塊', 轉, 挪x, 挪y, 對過來]、或自己畫的函式；頭畫在 list 上面，over 再畫在頭上面
function headAt(x, { kind = 'front', r = 0, dx = 0, dy = 0, m = 'smile', tail = 0 }) {
  const [h, tl, mx, my, mr] = HEADS[kind], [, , , , , , px, py] = PART[h]; x.save(); x.translate(px + dx, py + dy); x.rotate(r); x.translate(-px, -py);
  if (kind !== 'back') bit(x, tl, tail); bit(x, h); if (kind === 'back') bit(x, tl, tail);
  else { x.translate(mx, my); x.rotate(mr); x.scale(.54, .54); x.beginPath(); x.lineWidth = 16; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#966a58'; x.fillStyle = '#e6a29a'; MOUTH[m](x); if (m !== 'smile' && m !== 'flat') x.fill(); x.stroke(); }
  x.restore();
}
// 頭頂離腳多遠（主畫面的單位）
export function topOf({ foot, head }) { const { kind = 'front', r = 0, dx = 0, dy = 0 } = head, H = HEADS[kind], [, , , , , , px, py] = PART[H[0]], a = H[5] - px, b = H[6] - py; return [(px + dx + a * Math.cos(r) - b * Math.sin(r) - foot[0]) * K, (py + dy + a * Math.sin(r) + b * Math.cos(r) - foot[1]) * K]; }
export function drawMe(x, P, t, flip = 0) {
  const [sw = 11, sx = 0] = P.shade || []; x.save(); if (flip) x.scale(-1, 1);
  if (sw) { x.fillStyle = 'rgba(58,60,120,.2)'; x.beginPath(); x.ellipse(sx, -1, sw, sw * .3, 0, 0, 7); x.fill(); }
  x.scale(K, K); x.translate(-P.foot[0], -P.foot[1]);
  for (const p of [...P.list, 'HEAD', ...(P.over || [])]) { if (p === 'HEAD') headAt(x, P.head); else if (typeof p === 'function') p(x, t); else if (typeof p === 'string') bit(x, p); else bit(x, ...p); }
  x.restore(); for (const [ch, px, py, pt, col, every] of P.puffs || []) puff(x, ch, flip ? -px : px, py, pt, col, every);
}
// 冒出來的小記號：♪ ♥ ! ? z …
function puff(x, ch, px, py, t, col = '#fff', every = 2.2) { const k = (t % every) / every; if (k > .72) return; const a = Math.min(1, k * 8, (.72 - k) * 8); x.save(); x.globalAlpha = a; x.translate(px + Math.sin(k * 7) * 2, py - k * 12); x.font = '900 11px "Noto Sans TC", sans-serif'; x.textAlign = 'center'; x.lineWidth = 3; x.lineJoin = 'round'; x.strokeStyle = INK; x.strokeText(ch, 0, 0); x.fillStyle = col; x.fillText(ch, 0, 0); x.restore(); }
// 手上的東西（單位＝母版的點，線跟主角一樣粗）
const pen = (x, w = 8.5) => { x.lineWidth = w; x.strokeStyle = LINE; x.lineJoin = x.lineCap = 'round'; }, poly = (x, pts, col) => { x.beginPath(); pts.forEach(p => x.lineTo(...p)); x.closePath(); x.fillStyle = col; x.fill(); x.stroke(); };
const PROP = {
  board: (px, py, r, w = 0) => x => { x.save(); x.translate(px, py); x.rotate(r); pen(x); x.fillStyle = '#c9a98f'; x.beginPath(); x.roundRect(-56, -66, 112, 124, 12); x.fill(); x.stroke(); x.fillStyle = '#fffaf0'; x.fillRect(-42, -48, 84, 92); pen(x, 5); x.strokeStyle = '#b9a7c9'; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-30, -30 + i * 19); x.lineTo(i === 2 ? -30 + 60 * w : 28, -30 + i * 19); x.stroke(); } x.restore(); },
  book: (px, py, f) => x => { x.save(); x.translate(px, py); pen(x); poly(x, [[0, 24], [-84, 5], [-84, -93], [0, -74], [84, -93], [84, 5]], '#e5879f'); for (const s of [-67, 67]) poly(x, [[0, 0], [s, -19], [s, -97], [0, -78]], '#fffaf0');
    pen(x, 4); x.globalAlpha = .4; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(s * 14, -65 + i * 15); x.lineTo(s * 55, -76 + i * 15); x.stroke(); } x.globalAlpha = 1; if (f > .02 && f < .98) { const e = 67 * Math.cos(Math.PI * f), u = Math.sin(Math.PI * f); pen(x); poly(x, [[0, 0], [e, -19 - u * 26], [e, -97 - u * 28], [0, -78]], '#fff4e2'); } x.restore(); },
  plan: (px, py, r) => (x, t) => { x.save(); x.translate(px, py); x.rotate(r); x.globalAlpha = .92; x.fillStyle = 'rgba(56,86,130,.88)'; x.strokeStyle = HOLO; x.lineWidth = 14; x.beginPath(); x.roundRect(-122, -70, 244, 140, 20); x.fill(); x.stroke(); x.lineWidth = 11; x.lineJoin = 'round'; x.beginPath(); x.moveTo(-52, 46); x.lineTo(-52, -6); x.lineTo(0, -46); x.lineTo(52, -6); x.lineTo(52, 46); x.closePath(); x.moveTo(17, 14); x.arc(0, 14, 17, 0, 7); x.stroke(); x.globalAlpha = .45; x.fillStyle = HOLO; x.fillRect(-114, -60 + t * 50 % 114, 228, 9); x.restore(); },
  pencil: (px, py) => x => { x.save(); x.translate(px, py); x.rotate(-.7); pen(x); x.fillStyle = '#ffd98a'; x.beginPath(); x.roundRect(-8, -64, 16, 96, 5); x.fill(); x.stroke(); x.restore(); },
  mug: (px, py, hot = 1) => (x, t) => { x.save(); x.translate(px, py); x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 13; x.lineCap = 'round'; if (hot) for (const s of [-18, 18]) { x.beginPath(); for (let i = 0; i <= 6; i++) x.lineTo(s + Math.sin(i + t * 3 + s) * 9, -60 - i * 14); x.stroke(); } pen(x); x.beginPath(); x.arc(44, 0, 22, -1.4, 1.4); x.stroke(); x.fillStyle = '#ffd98a'; x.beginPath(); x.roundRect(-44, -42, 88, 84, 20); x.fill(); x.stroke(); x.restore(); },
};
// 站著：n 近的手轉多少、a 遠的手、far／near 換哪一張手、coat 換哪一件、b 呼吸、fn／ff 兩隻腳挪多少、mid 拿的東西（在手的下面）
function stand({ n = 0, a = 0, far = 'far', near = 'near', coat = 'body', b = 0, fn = [0, 0], ff = [0, 0], mid, grip, hx = 0, hy = 0, ...o }) {
  const hold = near === 'sNear' ? [82, 22] : [0, 0], arm = (p, r) => p && [p, r, hold[0], hold[1] + b];
  return { foot: [415, 832], list: [['legF', 0, ...ff], ['legN', 0, ...fn], far === 'far' && arm(far, a), [coat, 0, 0, b], mid, far !== 'far' && arm(far, a), (far === 'up' || far === 'reach') && ['lapel', 0, 0, b], grip, arm(near, n)].filter(Boolean), ...o, head: { ...o.head, dx: (o.head.kind === 'down' ? 80 : 0) + hx, dy: (o.head.kind === 'down' ? 35 : 0) + b + hy } };
}
// 坐著：mid 拿的東西，n／a 手轉、hold 手抬高，front＝手在臉前面（只有下巴以下，袖子不蓋到頭髮），kn／kf 腿晃
const sit = ({ n = 0, a = 0, kn = 0, kf = 0, b = 0, hold = 0, mid, front, r = 0, m, look = 0, tail = 0, ...o }) => { const hands = [mid, ['sFar', a, 0, b - hold], ['sNear', n, 0, b - hold]]; return { foot: [345, 812], shade: [13, 0], list: [['sBody', 0, 0, b], ['sLegF', kf], ['sLegN', kn], ...hands], over: front ? [mid, x => { x.save(); x.beginPath(); x.rect(0, 496, 784, 400); x.clip(); hands.slice(1).forEach(h => bit(x, ...h)); x.restore(); }] : [], head: { kind: 'down', r, dy: 20 + b - look * 12, m, tail }, ...o }; };
// ---------- 14 組動作 ----------
// at＝腳的位置；face＝-1 左右對過來；when＝這個地方現在能不能去；to＝走到哪裡再走回來（speed 多快）；mask＝擋在前面的東西；ai＝小鳥一起做的事（ride 停在頭上、circle 繞圈飛、near 停在旁邊 [x, y]）；bird＝第一隻鳥站哪裡
const step = (t, s, w, k) => { const c = t * w, m = s.moving ? 1 : 0, u = Math.sin(c), up = v => -Math.max(0, v) * 22 * k * m; return { m, u, fn: [u * 11 * k * m, up(Math.cos(c))], ff: [-u * 11 * k * m, up(-Math.cos(c))], b: m ? -Math.abs(u) * 9 * k : wave(t, 2, 4), tail: u * .1 * m }; };
export const SCENES = [
  { id: 'walk', name: '在房間散步', at: [300, 868], to: [560, 852], pose: (t, s) => { const w = step(t, s, 8.4, 1); return stand({ ...w, n: -w.u * .13 * w.m, a: (w.u + 1) * .05 * w.m, head: { r: w.u * .025 * w.m, m: w.m ? 'smile' : 'flat', tail: w.tail } }); }, ai: ['ride', 'follow'] },
  { id: 'stroll', name: '背著手散步', at: [560, 856], to: [330, 872], speed: 7, pose: (t, s) => { const w = step(t, s, 5.8, .8); return stand({ ...w, coat: 'coatB', far: '', near: '', head: { r: w.m ? w.u * .03 : wave(t, 1.4, .05), m: beat(t, 7, 2) > .5 ? 'open' : 'smile', tail: w.tail } }); }, ai: ['ride', 'follow', 'circle'], near: [430, 846] },
  { id: 'crouch', name: '蹲著跟鳥鳥玩', at: [455, 880], face: -1, bird: [388, 884], pose: t => { const b = beat(t, 3.4, 1.8); return { foot: [390, 735], shade: [12, 0], list: [['cArm', b * wave(t, 9, .1)], 'cBody'], head: { kind: 'crouch', r: .02 + b * wave(t, 4.5, .03), dy: wave(t, 2, 4), m: b > .5 ? 'open' : 'smile', tail: wave(t, 2, .06) }, puffs: b > .05 ? [['♥', 21, -26, t % 3.4, '#ffb3c6', 2.4]] : [] }; }, ai: ['ride', 'near'], near: [530, 868] },
  { id: 'nap', name: '靠著牆打瞌睡', at: [578, 766], face: -1, pose: t => { const u = t % 7, d = u < 6 ? ease(u / 6) : 1 - ease((u - 6) / .4); return { foot: [410, 725], shade: [15, 4], list: ['nBody'], head: { kind: 'nap', r: d * .07, dy: d * 6, m: u > .7 && u < 2.6 ? 'yawn' : 'flat', tail: -d * .05 }, puffs: [['z', -21, -46, t, '#d6fff7', 2.6], ['z', -27, -53, t + 1.1, '#d6fff7', 2.6]] }; }, ai: ['rideSleep'] },
  { id: 'read', name: '坐在台階上看書', at: [572, 712], face: -1, pose: t => { const l = beat(t, 7, 1.6), u = t % 7, f = u > 3.4 && u < 4.1 ? (u - 3.4) / .7 : 0, b = wave(t, 1.8, 3); return sit({ b, n: f ? -Math.sin(f * 3.14) * .05 : 0, mid: PROP.book(354, 594 + b, f), r: .045 - l * .07, look: l, m: l > .5 ? 'open' : 'smile', kn: wave(t, 1.5, .015), tail: wave(t, 1.8, .05) }); }, ai: ['ride', 'near'], near: [500, 742] },
  { id: 'map', name: '背著手看星圖', when: c => c.open('bridge'), at: [598, 622], pose: t => ({ foot: [275, 802], list: [['bHands', 0, 0, wave(t, 1.8, 2)]], head: { kind: 'back', r: wave(t, .9, .045), dy: wave(t, 1.8, 4), tail: wave(t, 1.8, .08) } }), ai: ['sing', 'circle'], near: [702, 474] },
  { id: 'point', name: '指著星圖', when: c => c.open('bridge'), at: [598, 622], pose: t => { const p = beat(t, 4.6, 3), on = p > .02, h = { kind: 'back', r: p * .035, dy: wave(t, 1.8, 4), tail: wave(t, 1.8, .08) }; return { foot: on ? [285, 802] : [275, 802], list: [on ? 'bPoint' : 'bBody'], over: on ? [['point', (1 - p) * .8 + p * wave(t, 6, .04)]] : [], head: h, puffs: p > .3 ? [['！', 19, -44, t % 4.6, '#ffe59a', 3]] : [] }; }, ai: ['sing', 'circle'], near: [702, 474] },
  { id: 'pilot', name: '坐在駕駛座', when: c => c.open('bridge'), at: [688, 604], mask: [[640, 560], [645, 541], [650, 531], [657, 526], [665, 525], [670, 531], [690, 540], [703, 545], [712, 552], [717, 574], [722, 592], [730, 594], [730, 660], [640, 660]], pose: t => ({ foot: [285, 822], shade: [0], list: ['bBody'], head: { kind: 'back', r: wave(t, .9, .06), dy: wave(t, 1.7, 6), tail: wave(t, 1.8, .08) } }), ai: ['sing', 'ride'], near: [770, 528], w: c => c.travel ? 3 : 1 },
  { id: 'dome', name: '看苗長大了沒', when: c => c.open('plant'), at: [588, 842], pose: t => { const b = beat(t, 4.4, 1.8); return stand({ b: wave(t, 2, 4), far: 'reach', a: -b * .08 + b * wave(t, 6, .04), head: { r: .02 + b * .05, m: b > .4 ? 'o' : 'smile', tail: wave(t, 2, .05) }, puffs: b > .1 ? [['♪', -15, -46, t % 4.4, '#ffe59a', 2.2]] : [] }); }, ai: ['near', 'circle', 'ride'], near: [718, 640] },
  { id: 'lab', name: '看培養缸寫紀錄', when: c => c.open('lab'), at: [250, 1020], face: -1, pose: t => { const u = beat(t, 5.6, 2), w = u > .3 ? 1 : (t % 5.6 - 2) / 3.6, b = wave(t, 2, 3); return stand({ b, far: 'sFar', near: 'sNear', n: u > .3 ? 0 : wave(t, 11, .03), mid: PROP.board(434, 618 + b, -.05, w), grip: u > .3 ? null : PROP.pencil(414 + wave(t, 11, 5), 606 + b), hy: -u * 14, head: { kind: 'down', r: .04 - u * .08, m: u > .5 ? 'o' : 'flat', tail: wave(t, 2, .05) } }); }, ai: ['near', 'ride'], near: [209, 838] },
  { id: 'plan', name: '研究設計圖', when: c => c.open('shop'), at: [600, 868], pose: t => { const q = beat(t, 5, 2.2), r = wave(t, 1.3, .03) + q * .06, b = wave(t, 2, 3); return stand({ b, far: 'sFar', near: 'sNear', mid: PROP.plan(440, 566 + b, r), hy: -q * 12, head: { kind: 'down', r: .04 + q * .07, m: q > .5 ? 'flat' : 'smile', tail: wave(t, 2, .05) }, puffs: q > .1 ? [['？', 18, -42, t % 5, '#ffe59a', 2.4]] : [] }); }, ai: ['near', 'circle', 'ride'], near: [520, 858] },
  { id: 'stairs', name: '坐在樓梯上看星球', when: c => c.docked && c.open('out'), at: [664, 1226], pose: t => { const s = beat(t, 5.4, 2, .5), b = wave(t, 1.7, 3); return sit({ b, shade: [0], front: s > .2, n: -s * .34, a: s * .16, hold: s * 26, mid: PROP.mug(354 + s * 22, 566 + b - s * 62, s < .2), r: .02 - s * .05, look: 1 - s * .4, m: s > .6 ? 'sip' : 'smile', kn: wave(t, 1.5, .02), kf: wave(t, 1.5, -.02), tail: wave(t, 1.7, .06) }); }, ai: ['near', 'ride'], near: [716, 1238], w: () => 1.4 },
  { id: 'hello', name: '跟你揮手', at: [420, 880], pose: t => { const h = beat(t, 4.6, 2.8), on = h > .02; return stand({ b: wave(t, 2, 4), far: on ? 'up' : 'far', a: on ? (1 - h) * .9 + h * wave(t, 11, .13) : 0, head: { r: h * wave(t, 5.5, .035), m: h > .4 ? 'open' : 'smile', tail: h * wave(t, 5.5, .08) } }); }, ai: ['ride', 'hop', 'circle'], near: [500, 868] },
  { id: 'stretch', name: '伸懶腰', at: [330, 818], pose: t => { const s = beat(t, 6, 3.4, .7), on = s > .02, b = wave(t, 2, 4) * (1 - s) - s * 10, w = s * wave(t, 2.2, .05); return stand({ b, far: on ? 'up' : 'far', a: on ? mix(1.1, .42, s) + w : 0, near: on ? '' : 'near', head: { r: w * .8, m: s > .5 ? 'yawn' : 'smile', tail: w }, over: on ? [['up', -mix(1.1, .42, s) + w, -165, 5 + b, -1]] : [] }); }, ai: ['near', 'hop'], near: [410, 806] },
];
// 小鳥自己玩的地方：[名字, 位置, 可以做的事, 條件]
export const SOLO = [
  // 船外的地方離主角遠，隨時都能去
  ['椅背上', [690, 530], ['perch', 'sing', 'sleep'], c => c.open('bridge')], ['培養缸上', [209, 838], ['perch', 'sleep', 'flipped'], c => c.open('lab')], ['種植罩上', [718, 640], ['perch', 'sing', 'hop']], ['列印機上', [612, 872], ['perch', 'sleep', 'hop'], c => c.open('shop')],
  ['書架上', [440, 658], ['perch', 'sing', 'sleep']], ['運輸艙上', [150, 236], ['perch', 'sing', 'sleep'], c => c.open('station') && !c.going], ['船外兜風', [250, 420], ['tour']], ['機翼上', [70, 742], ['perch', 'hop', 'sing']], ['船尾', [300, 1106], ['perch', 'sleep', 'hop']] ];

// ---------- AI 小鳥（像素圖由 main.js 給：圖案和顏色是玩家選的）----------
const AI = {   // t → { x, y 離停的地方多遠, pose, flip, rot, puff }
  perch: t => ({ y: -Math.abs(wave(t, 2.4, .8)), pose: t % 5 > 4.2 ? 'happy' : 'awake', flip: t % 9 > 5 }),
  near: t => ({ y: -Math.abs(wave(t, 2.4, .8)), pose: t % 6 > 4.6 ? 'happy' : 'awake', flip: 1 }),
  sing: t => ({ y: -Math.abs(wave(t, 5, 2)), pose: Math.sin(t * 5) > 0 ? 'sing' : 'awake', rot: wave(t, 2.5, .12), puff: ['♪', '#ffe59a', 1.7], flip: t % 8 > 4 }),
  hop: t => ({ x: wave(t, 1.1, 6), y: -Math.abs(wave(t, 6, 5)), pose: 'happy', flip: Math.cos(t * 1.1) < 0 }),
  sleep: t => ({ y: wave(t, 1.5, .4), pose: 'sleep', puff: ['z', '#d6fff7', 2.8] }),
  flipped: t => ({ y: -21 + wave(t, 2, 1.4), pose: Math.floor(t * 7) % 2 ? 'up' : 'down', rot: Math.PI + wave(t, 2, .14), puff: ['！', '#ffb3c6', 3.2] }),
  circle: t => ({ x: Math.cos(t * 1.5) * 24, y: -26 + Math.sin(t * 1.5) * 8, pose: Math.floor(t * 7) % 2 ? 'up' : 'down', flip: Math.sin(t * 1.5) > 0 }),
  tour: t => { const a = t * .32; return { x: 88 + Math.cos(a + 3) * 150, y: 60 + Math.sin(a + 3) * 92 + wave(t, 3, 3), pose: Math.floor(t * 7) % 2 ? 'up' : 'down', flip: Math.sin(a + 3) > 0 }; },
  follow: t => ({ x: -20, y: -34 + wave(t, 3, 3), pose: Math.floor(t * 7) % 2 ? 'up' : 'down' }),
  ride: t => ({ pose: t % 6 > 4.8 ? 'happy' : 'awake' }), rideSleep: () => ({ pose: 'sleep' }), dot: t => ({ y: -12 + wave(t, 2, 3), pose: 'awake' }) };

// layer＝放畫布的那層；aiPic(pose) → [一列一列的格子, 顏色表]
export function makeCast(layer, aiPic) {
  const dpr = Math.min(3, window.devicePixelRatio || 1), mk = B => { const c = document.createElement('canvas'); c.width = B.w * dpr; c.height = B.h * dpr; c.style.width = B.w + 'px'; c.style.height = B.h + 'px'; return c; }, me = mk(BOX), ai = mk(AIB), mx = me.getContext('2d'), ax = ai.getContext('2d');
  let S = null, act = '', spot = [0, 0], t0 = 0, timer = 0, W = null, lastMe = '', lastAi = '';
  const pick = (list, w = () => 1) => { let r = Math.random() * list.reduce((s, x) => s + w(x), 0); return list.find(x => (r -= w(x)) < 0) || list[list.length - 1]; };
  const place = (c, B, x, y) => { c.style.left = (x - B.x).toFixed(1) + 'px'; c.style.top = (y - B.y).toFixed(1) + 'px'; };
  function frame() {
    if (!S || !atlas) return; const t = (performance.now() - t0) / 1000, base = [HX(S.at[0]), HY(S.at[1])], st = { moving: false }; let flip = S.face === -1 ? 1 : 0;
    if (S.to) { const len = HX(S.to[0]) - base[0], go = Math.abs(len) / (S.speed || 11), back = len < 0 ? 1 : 0, wait = 2.2, u = (t + W) % (2 * (go + wait)), k = u < go ? u / go : u < go + wait ? 1 : u < 2 * go + wait ? 1 - (u - go - wait) / go : 0; st.moving = u < go || (u > go + wait && u < 2 * go + wait); flip = u >= go + wait * .6 && u < 2 * go + wait * 1.6 ? 1 - back : back; base[0] += len * k; base[1] += (HY(S.to[1]) - base[1]) * k; }
    const P = S.pose(t, st);
    mx.setTransform(dpr, 0, 0, dpr, 0, 0); mx.clearRect(0, 0, BOX.w, BOX.h); mx.save(); mx.translate(BOX.x, BOX.y); drawMe(mx, P, t, flip); mx.restore();
    if (S.mask) { mx.save(); mx.globalCompositeOperation = 'destination-out'; mx.beginPath(); for (const [u, v] of S.mask) mx.lineTo(HX(u) - base[0] + BOX.x, HY(v) - base[1] + BOX.y); mx.fill(); mx.restore(); }
    place(me, BOX, ...base);
    const A = { x: 0, y: 0, rot: 0, flip: 0, ...AI[act](t) }, on = act.startsWith('ride'), s = flip ? -1 : 1; let bx, by;
    if (on) { const [hx, hy] = topOf(P), r = P.head.r || 0; bx = base[0] + hx * s; by = base[1] + hy; A.rot = r * s; A.flip = flip; }
    else if (act === 'follow') { bx = base[0] + A.x * s; by = base[1] + A.y; A.flip = flip; } else { bx = HX(spot[0]) + A.x; by = HY(spot[1]) + A.y; }
    ax.setTransform(dpr, 0, 0, dpr, 0, 0); ax.clearRect(0, 0, AIB.w, AIB.h); ax.save(); ax.translate(AIB.x, AIB.y); ax.save(); ax.rotate(A.rot); if (A.flip) ax.scale(-1, 1);
    const [rows, pal] = aiPic(A.pose); ax.shadowColor = pal.a; ax.shadowBlur = 5 * dpr; ax.globalAlpha = .94; const g = off(rows, pal); ax.drawImage(g, -7 * PX, -12 * PX, 14 * PX, 13 * PX); ax.restore(); if (A.puff) puff(ax, A.puff[0], 11, -17, t, A.puff[1], A.puff[2]); ax.restore();
    place(ai, AIB, bx, by);
  }
  const cache = new Map(), off = (rows, pal) => { const k = rows.join('') + pal.a; let c = cache.get(k); if (!c) { c = document.createElement('canvas'); c.width = 14 * 8; c.height = 13 * 8; const x = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i * 8, y * 8, 8, 8); } })); if (cache.size > 40) cache.clear(); cache.set(k, c); } return c; };
  // c：{ docked, travel, going, open(系統), dot 還是光點, force 指定哪一組（看動作用）} → 這次的位置；spot＝小鳥停的地方（房間的鳥要讓開）
  function enter(c) {
    const can = SCENES.filter(s => (!s.when || s.when(c)) && s.id !== lastMe); S = SCENES.find(s => s.id === c.force) || pick(can, s => s.w ? s.w(c) : 1); lastMe = S.id; W = Math.random() * 20; t0 = performance.now();
    if (c.dot) { act = 'dot'; spot = S.near || [S.at[0] + 70, S.at[1]]; }
    else if (c.act || c.force || Math.random() < .65) { act = c.act || pick(S.ai); spot = S.near || S.at; if (!S.near && !act.startsWith('ride') && act !== 'follow') spot = [S.at[0] + 70, S.at[1] - 20]; }
    else { const o = pick(SOLO.filter(q => q[0] !== lastAi && (!q[3] || q[3](c)) && Math.hypot(q[1][0] - S.at[0], q[1][1] - S.at[1] + 60) > 90)); lastAi = o[0]; act = pick(o[2]); spot = o[1]; }
    me.style.zIndex = S.at[1] | 0; ai.style.zIndex = 2000;
    me.dataset.scene = S.id; ai.dataset.act = act; layer.append(me, ai); stop();
    ready.then(() => { if (!S) return; frame(); if (!c.calm) timer = timer || setInterval(() => { if (!document.hidden) frame(); }, 66); });
    return { ...S, spot: /^(ride|follow|tour)/.test(act) ? null : spot };
  }
  const stop = () => { clearInterval(timer); timer = 0; };
  return { enter, leave() { stop(); S = null; me.remove(); ai.remove(); } };
}
