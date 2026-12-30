// 艙房的樣子（使用者 12-30）：四間功能一樣，樣子不同（A-02 宇宙、A-03 叢林星的溫泉溫室、A-04 潮汐星的海玻璃房），整理好就亮起來；還沒整理的那幾間蓋一層「為什麼不能住」。只管畫，規則在 core.js ROOMS
const uri = s => `url("data:image/svg+xml,${encodeURIComponent(s).replace(/[()]/g, c => c === '(' ? '%28' : '%29')}")`;   // 括號也要換：拍照（snap.js）會找 url(…)，圖裡面的 url(#…) 不能被當成檔案
const L = '#6b4a5f';
// 四間是同一艘船，A-02～A-04 的底圖是 GPT 畫的（使用者 12-30）：整個房間都有自己的主題，看得出是哪顆星球；中間的牆留著掛東西。會動的、關燈後還亮的由程式疊上去。
// 座標是整個房間 700×844：牆 10～536、地板 540～844；一開始看得到中間 155～545，舷窗中心 252,227、螢幕 391～515 × 155～240
const f1 = v => +v.toFixed(1);
// 底圖放的位置 at [左, 上, 寬, 高]（對到牆和地板的交界）；onPic：原圖的點 (x, y) → 房間座標
const onPic = ([l, t, w, h], W, H) => (x, y) => [f1(x * w / W + l), f1(y * h / H + t)];
const oval = (x, y, rx, ry) => `M${f1(x - rx)} ${y}a${rx} ${ry} 0 1 1 ${2 * rx} 0a${rx} ${ry} 0 1 1 ${-2 * rx} 0`;
const curve = pts => pts.map((p, i) => { if (!i) return 'M' + p; const o = pts[i - 2] || pts[i - 1], q = pts[i - 1], n = pts[i + 1] || p, k = (a, b, c, d) => f1(a + (b - c) / d); return `C${k(q[0], p[0], o[0], 6)} ${k(q[1], p[1], o[1], 6)} ${k(p[0], q[0], n[0], 6)} ${k(p[1], q[1], n[1], 6)} ${p}`; }).join('');   // 順順地經過每一點
const flash = (at, list) => list.map(([x, y, s, c], i) => { const [a, b] = at(x, y); return `<i class="flare" style="left:${a}px;top:${b}px;--s:${s}px;--c:${c};animation-delay:${-(i * 2.7 % 5).toFixed(1)}s"></i>`; }).join('');   // 圖上的星星輪流閃：[原圖 x, y, 大小, 顏色]
// 圖上的燈一明一滅；剛整理好時照順序一盞一盞亮。[原圖 x, y, 大小, 顏色, 關燈後還亮嗎]
const lamps = (at, list) => list.map(([x, y, s, c, stay], i) => { const [a, b] = at(x, y); return `<i class="cell${stay ? '' : ' day'}" style="--i:${i * 2};left:${a}px;top:${b}px"><i class="lamp" style="--s:${s}px;--c:${c};animation-delay:${-(i * 1.9 % 6).toFixed(1)}s"></i></i>`; }).join('');
// 關燈後還亮著的地方（白色＝看得到；邊邊是軟的）
const soft = '<filter id="b" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="5"/></filter><radialGradient id="s"><stop offset=".3" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>';
const shine = (at, list) => soft + list.map(([x, y, rx, ry, o = 1]) => { const [a, b] = at(x, y); return `<ellipse cx="${a}" cy="${b}" rx="${rx}" ry="${ry}" fill="url(#s)" opacity="${o}"/>`; }).join('');
const GOLD = '#ffe9a8', ROSE = '#ffc2ec', SEA = '#b4fff0', WHITE = '#fff', PEACH = '#ffd59a';

// ---- A-02 觀星艙：整面圓頂投影著宇宙 ----
const DOME = 'M0 121C90 40 220 8 350 8S610 40 700 126V488C560 508 450 512 350 512S140 508 0 490Z', STAR = [0, -8, 700, 852];   // 圓頂裡面（流星、星塵不會跑到框外）
function cosmos() {
  const at = onPic(STAR, 1145, 1374);
  return {
    night: `<path d="${DOME}" fill="#fff"/>`,
    veil: `<defs><linearGradient id="raOff" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f8ccb"/><stop offset="1" stop-color="#c9bfe9"/></linearGradient></defs><path d="${DOME}" fill="url(#raOff)"/><path d="M0 557Q350 531 700 557V844H0Z" fill="#b3aee0" opacity=".86"/>`,   // 投影還沒開：光滑的圓頂
    move: `<div class="cosmos" style="clip-path:path('${DOME}')"><i class="sky-dust"></i><i class="sky-core"></i>${flash(at, [[346, 142, 54, ROSE], [120, 378, 58, GOLD], [383, 556, 68, GOLD], [818, 108, 48, SEA], [326, 312, 40, SEA], [42, 469, 40, WHITE], [1099, 359, 44, WHITE], [729, 655, 36, WHITE], [627, 674, 38, WHITE], [451, 724, 36, WHITE], [789, 569, 40, WHITE], [505, 793, 36, GOLD], [235, 597, 36, GOLD], [462, 68, 40, SEA]])}<i class="meteor"></i><i class="meteor late"></i></div>`
      + flash(at, [[58, 1129, 46, GOLD], [1040, 1144, 50, GOLD], [893, 1270, 52, GOLD], [783, 1058, 36, SEA], [415, 1146, 34, WHITE], [361, 1018, 34, ROSE], [570, 1031, 90, GOLD]]),
  };
}

// ---- A-03 溫泉溫室（叢林星）：燈籠花、冒煙的溫泉、小瀑布；關燈只剩溫泉的光和螢火 ----
const SPRING = [-39, -1, 739, 852], onSpring = onPic(SPRING, 1168, 1346);
const FLY = [[96, 300], [168, 452], [214, 380], [300, 470], [326, 300], [420, 250], [470, 340], [602, 330], [648, 420], [120, 560], [560, 575], [400, 610]];
function spring(met) {
  const buds = [[178, 738], [132, 800], [408, 764], [562, 692], [594, 800], [1070, 818], [755, 268]];   // 地上的小花
  return {
    night: `<path d="M371 476V442A119 132 0 0 1 609 442V470L590 498Q490 512 384 502L366 494Z" fill="#fff" filter="url(#b)"/>` + shine(onSpring, [[836, 720, 200, 190, .5], [820, 930, 170, 80, .45], [198, 275, 70, 70, .3], [982, 226, 80, 80, .3], ...buds.map(([x, y]) => [x, y, 40, 40, .75])]),
    move: '<i class="spa-glow"></i>' + lamps(onSpring, [[198, 275, 190, PEACH], [138, 442, 140, PEACH], [357, 422, 100, PEACH], [420, 322, 100, PEACH], [493, 214, 100, PEACH], [884, 320, 110, PEACH], [982, 226, 210, PEACH], [949, 384, 80, PEACH], [1096, 524, 110, PEACH], ...buds.map(([x, y]) => [x, y, 70, GOLD, 1])])
      + '<i class="spa-fall"></i>' + [0, 1].map(i => `<i class="spa-ring" style="animation-delay:${-i * 2}s"></i>`).join('')
      + (met ? '<img class="spa-guest" src="art/alien-nap.webp" alt="">' : '')
      + [[392, 96, 0], [446, 120, 3.1], [500, 104, 5.4], [420, 130, 7.6]].map(([x, s, t]) => `<i class="spa-steam" style="left:${x}px;--s:${s}px;animation-delay:${-t}s"></i>`).join('')
      + FLY.map(([x, y], i) => `<i class="spa-fly" style="left:${x}px;top:${y}px;--x:${(i * 37 % 50) - 25}px;--y:${-20 - i * 23 % 40}px;animation-duration:${7 + i * 1.7 % 5}s;animation-delay:${-i * 1.3}s"></i>`).join(''),
  };
}

// ---- A-04 海玻璃房（潮汐星）：海玻璃拼的浪、兩個月亮、天花板的燈塔燈；關燈後浪一波一波發光 ----
const GLASS = [-18, 0, 737, 885], onGlass = onPic(GLASS, 1145, 1374);
const CREST = [[-20, 562], [40, 557], [100, 585], [160, 648], [210, 676], [270, 690], [330, 674], [395, 660], [450, 676], [500, 704], [545, 716], [600, 696], [655, 686], [715, 698], [785, 712], [850, 680], [915, 652], [985, 655], [1035, 606], [1085, 576], [1165, 566]].map(p => onGlass(...p));
const WAVE = curve(CREST) + 'V522H-31Z', LOW = curve([[-20, 720], [70, 736], [140, 742], [230, 790], [290, 772], [370, 748], [460, 792], [530, 770], [600, 762], [690, 800], [770, 730], [850, 760], [930, 796], [1010, 770], [1080, 740], [1165, 756]].map(p => onGlass(...p)));
const GEMS = [[68, 648, 70, SEA], [136, 652, 44, SEA], [90, 706, 50, ROSE], [205, 750, 64, SEA], [160, 780, 54, ROSE], [320, 722, 44, SEA], [410, 690, 54, ROSE], [430, 748, 70, SEA], [540, 788, 56, SEA], [634, 788, 60, SEA], [664, 712, 44, SEA], [710, 742, 60, SEA], [808, 768, 64, ROSE], [868, 700, 54, SEA], [886, 778, 60, ROSE], [942, 736, 60, SEA], [1034, 698, 72, SEA], [1104, 654, 80, SEA], [1110, 762, 60, ROSE]];
const seaglass = () => ({
  night: `<path d="${WAVE}" fill="#fff" filter="url(#b)"/><circle cx="${onGlass(782, 634)[0]}" cy="${onGlass(782, 634)[1]}" r="114" fill="#fff" opacity=".94"/><circle cx="${onGlass(392, 560)[0]}" cy="${onGlass(392, 560)[1]}" r="26" fill="#fff" opacity=".94"/>` + shine(onGlass, [[782, 634, 185, 185, .5], [392, 560, 52, 52, .5], [200, 310, 74, 92], [908, 262, 54, 70], [1054, 366, 60, 80], [576, 900, 460, 90, .6]]),
  move: `<svg class="sweep" viewBox="0 0 700 560"><defs><radialGradient id="raBeam" gradientUnits="userSpaceOnUse" cx="353" cy="86" r="430"><stop offset="0" stop-color="#fff3c9" stop-opacity=".75"/><stop offset=".5" stop-color="#ffe9c4" stop-opacity=".3"/><stop offset="1" stop-color="#ffe9c4" stop-opacity="0"/></radialGradient><filter id="raSoft"><feGaussianBlur stdDeviation="7"/></filter></defs><path d="M343 92L262 540H444L363 92Z" fill="url(#raBeam)" filter="url(#raSoft)"/></svg>`
    + lamps(onGlass, [[392, 560, 130, WHITE, 1], [782, 634, 420, '#ffeedd', 1], [576, 120, 220, PEACH], [200, 300, 170, ROSE, 1], [908, 258, 120, ROSE, 1], [1054, 360, 140, PEACH, 1]])
    + `<div class="cosmos" style="clip-path:path('${WAVE}')"><i class="wave-run"></i></div>` + flash(onGlass, [...GEMS, [60, 460, 40, WHITE], [306, 226, 44, SEA], [844, 190, 40, SEA], [1100, 474, 36, SEA], [260, 925, 44, SEA], [172, 1130, 48, GOLD], [812, 890, 44, GOLD], [907, 1130, 48, GOLD], [1064, 1112, 40, ROSE]]),
});

// 每間一行：w 牆（上、中、下）、f 地板（後、前）＝底圖還沒載好時看到的顏色，beam 光線的顏色、pic＋at 底圖、art 疊上去的、line 光會沿著跑的線。A-01 的寫在 css .world 和 index.html
const LOOK = [null,
  { w: ['#4a3f9e', '#7a6ad0', '#d9a8e6'], f: ['#a9a2ea', '#9d97e4'], beam: '#fff3c4', pic: 'star', at: STAR, art: cosmos, line: [oval(348.8, 637, 199, 36.6), oval(349.7, 653, 387, 75)] },
  { w: ['#2f7a78', '#d5dcd6', '#d9e2d6'], f: ['#bcd3c2', '#bfd8c6'], beam: '#c8fff2', pic: 'spring', at: SPRING, art: spring, line: ['M361 470V442A129 144 0 0 1 619 442V470', curve([[180, 425], [300, 372], [440, 340], [575, 328], [720, 340], [850, 372], [965, 425]].map(p => onSpring(...p)))] },
  { w: ['#5a6fc4', '#a79be2', '#f5bcd6'], f: ['#e6bcd6', '#f0c4d2'], beam: '#e4fffb', pic: 'seaglass', at: GLASS, art: seaglass, line: [curve(CREST), LOW] },
];
let first;   // A-01 原本的電路
// 底圖先載好、留著，換房間時直接把這幾張放進去：重新做一張就要重載，慢手機會先看到空房間（12-30）。每間兩張一樣的：平常看的、關燈後只露出發光那一塊的
const pics = {};
const roomPics = k => pics[k.pic] ??= [0, 1].map(() => { const i = new Image(), [l, t, w, h] = k.at; i.alt = ''; i.decoding = 'sync'; i.style.cssText = `left:${l}px;top:${t}px;width:${w}px;height:${h}px`; i.src = `art/room/${k.pic}.webp`; return i; });
const loaded = k => Promise.all(roomPics(k).map(i => i.decode())).catch(() => { delete pics[k.pic]; });   // 沒載到：下次再試
export function loadRooms() { for (const k of LOOK) if (k && !pics[k.pic]) loaded(k); }
export const roomReady = r => LOOK[r] ? Promise.race([loaded(LOOK[r]), new Promise(go => setTimeout(go, 4000))]) : null;   // 換房間前等底圖好；網路太慢就不等了，先看到顏色
export function dressRoom(world, r, met) {   // met＝認識溫溫了（才會來泡溫泉）
  const k = LOOK[r], [art, glow, tr] = ['#roomArt', '#roomGlow', '#traces'].map(q => world.querySelector(q)), a = k && k.art(met); first ??= tr.innerHTML;
  const vars = k && { '--w1': k.w[0], '--w2': k.w[1], '--w3': k.w[2], '--w-pat': 'none', '--skirt': `linear-gradient(${k.w})`, '--ceil': `linear-gradient(${k.w})`, '--f1': k.f[0], '--f2': k.f[1], '--f-pat': 'none', '--beam': k.beam };
  for (const n of ['--w1', '--w2', '--w3', '--w-pat', '--skirt', '--ceil', '--f1', '--f2', '--f-pat', '--beam']) if (k) world.style.setProperty(n, vars[n]); else world.style.removeProperty(n);
  world.classList.toggle('has-pic', !!k);
  const mask = k && uri(`<svg xmlns="http://www.w3.org/2000/svg" width="700" height="844" viewBox="0 0 700 844">${a.night}</svg>`).replace(/"/g, '&quot;');   // night：關燈後還亮著的地方，再疊一張只露出那一塊的
  art.innerHTML = k ? '<div class="room-pic"></div>' + (a.veil ? `<svg class="room-veil" viewBox="0 0 700 844">${a.veil}</svg>` : '') : '';
  glow.innerHTML = k ? `<div class="room-pic by-night" style="-webkit-mask:${mask};mask:${mask}"></div>` + a.move : '';
  if (k) roomPics(k).forEach((i, n) => [art, glow][n].firstChild.append(i));
  tr.classList.toggle('bare', !!k); tr.innerHTML = k ? k.line.map(d => `<path d="${d}"/>`).join('') : first;
}

// ---------- 還沒整理的艙房：蓋在房間上面的那一層（手機畫面的座標 390×844；舷窗中心 97,227，地板從 540 開始）----------
const box = (x, y, w, h, c, d) => `<g transform="translate(${x} ${y})"><ellipse cx="${w / 2 + 5}" cy="${h + 3}" rx="${w / 2 + 8}" ry="8" fill="#6a5aa8" opacity=".22"/><rect width="${w}" height="${h}" rx="9" fill="${c}" stroke="${L}" stroke-width="2.6"/><path d="M3 ${h - 12}H${w - 3}V${h - 9}Q${w - 3} ${h - 3} ${w - 9} ${h - 3}H9Q3 ${h - 3} 3 ${h - 9}Z" fill="${d}"/><rect x="${w / 2 - 9}" y="1.5" width="18" height="${h - 3}" fill="${d}" opacity=".6"/><path d="M8 7H${w * .42}" stroke="#fff" stroke-width="3.4" stroke-linecap="round" opacity=".7"/></g>`;
const web = (x, y, sx) => `<g transform="translate(${x} ${y}) scale(${sx} 1)" fill="none" stroke="#fff" stroke-width="1.8" opacity=".9"><path d="M0 0L96 15M0 0L72 59M0 0L17 94"/><path d="M44 7Q42 22 33 27Q22 30 8 44M76 12Q71 37 57 47Q37 54 14 76"/></g>`;
const JUNK = box(22, 552, 92, 72, '#e9dcc8', '#d3bfa6') + box(82, 606, 70, 54, '#ffd6de', '#eeb3c1') + box(286, 574, 84, 78, '#d9e6fb', '#b9cbee');
const CRACK = 'M44 196L74 208 64 232 98 226 90 256 118 248 112 284M74 208L98 182M98 226L130 212 152 200M118 248L144 262';
const SHUT = {
  dust: `<g class="junk">${JUNK}</g>`,
  dark: `<g class="junk">${JUNK}</g><g class="night"><path d="M0 0H390V844H0ZM39 227a58 58 0 1 0 116 0a58 58 0 1 0 -116 0Z" fill="#1c1a48" opacity=".8" fill-rule="evenodd"/><path d="M62 274L96 700H300L142 262Z" fill="url(#beam)"/><linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa5ff" stop-opacity=".2"/><stop offset="1" stop-color="#9aa5ff" stop-opacity="0"/></linearGradient></g>
    <g class="gen" transform="translate(145 410)"><circle cx="50" cy="50" r="124" fill="url(#genGlow)" opacity=".3"/><rect width="100" height="104" rx="18" fill="#efeafd" stroke="${L}" stroke-width="2.6"/><rect x="4.500" y="90" width="91" height="9" rx="4.500" fill="#cfc3f2"/><circle cx="50" cy="45" r="32" fill="#403f74" stroke="${L}" stroke-width="2.4"/><circle cx="50" cy="45" r="25" fill="none" stroke="#7ff0dc" stroke-width="2.4" stroke-dasharray="5 5.500" opacity=".7"/><circle class="fill" cx="50" cy="45" r="25" fill="none" stroke="#7ff0dc" stroke-width="7" stroke-linecap="round" pathLength="100" transform="rotate(-90 50 45)"/><g class="lamps"><rect x="27" y="82" width="12" height="5" rx="2.500"/><rect x="44" y="82" width="12" height="5" rx="2.500"/><rect x="61" y="82" width="12" height="5" rx="2.500"/></g></g><radialGradient id="genGlow"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
  crack: `<g class="junk">${JUNK}</g><g class="crack"><path d="${CRACK}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><path d="${CRACK}" fill="none" stroke="#8fe0ff" stroke-width="1.500" stroke-linejoin="round" transform="translate(2.200 2.200)"/></g>`,
};
export const shutArt = why => `<svg class="shut-art" viewBox="0 0 390 844">${SHUT[why]}</svg>`;
// 灰塵：畫在畫布上，手指擦掉（原寬高的一半，省一點）
export function dustOn(cv) {
  const x = cv.getContext('2d', { willReadFrequently: true }), W = cv.width, H = cv.height, puff = (n, r0, r1, c) => { for (let i = 0; i < n; i++) { x.globalAlpha = .12 + Math.random() * .4; x.fillStyle = c; x.beginPath(); x.ellipse(Math.random() * W, Math.random() * H, r0 + Math.random() * r1, (r0 + Math.random() * r1) * .6, 0, 0, 7); x.fill(); } };
  x.globalAlpha = .68; x.fillStyle = '#b9aba4'; x.fillRect(0, 0, W, H); x.filter = 'blur(9px)'; puff(34, 14, 30, '#e2d8cf'); x.filter = 'blur(3px)'; puff(46, 3, 8, '#efe6dd'); x.filter = 'none'; puff(170, .5, 1.5, '#fbf5ee');
  x.globalAlpha = .8; x.fillStyle = '#ddd1c7'; for (const [a, b, r] of [[34, 276, 27], [58, 303, 20], [164, 287, 25], [100, 345, 46]]) { x.beginPath(); x.ellipse(a, b, r, r * .17, 0, 0, 7); x.fill(); }   // 箱子上、地上積得特別厚
  x.globalAlpha = 1; return x;
}
export const COBWEB = `<svg class="shut-art web" viewBox="0 0 390 844">${web(0, 114, 1)}${web(390, 114, -1)}</svg>`;
export const DUSTER = `<svg class="duster" viewBox="-60 -40 120 200"><g transform="rotate(24)"><rect x="-5" y="30" width="10" height="112" rx="5" fill="#a99ae0" stroke="${L}" stroke-width="2.6"/><rect x="-2" y="42" width="3" height="90" rx="1.500" fill="#fff" opacity=".6"/>${[-46, 46, -24, 24, 0].map((a, i) => `<g transform="rotate(${a} 0 34)"><path d="M0 40C-17 22 -15 -10 0 -24C15 -10 17 22 0 40Z" fill="${['#8fdccb', '#8fdccb', '#ffe59a', '#ffe59a', '#ffb3c6'][i]}" stroke="${L}" stroke-width="2.4"/><path d="M0 34V-12" stroke="#fff" stroke-width="2" opacity=".75"/></g>`).join('')}<rect x="-10" y="26" width="20" height="14" rx="5" fill="#fff" stroke="${L}" stroke-width="2.4"/></g></svg>`;
