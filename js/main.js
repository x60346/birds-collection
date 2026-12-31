// 鸚鵡蒐集：房間畫面（把 core.js 的規則畫出來）
import * as G from './core.js?v=20261231b';
import { makeStory } from './story.js?v=20261231b';
import { birdFrames, flyFrames, surfFrames, sleepFrames, frontFrames, snuggleFrames, hangFrames, loadArt, BIRD_ART, dropSharp, posesOf } from './art.js?v=20261231b';
import { snapPhone, toJpeg, shrinkTo, album } from './snap.js?v=20261231b';
import { makeCast, HX, HY } from './cast.js?v=20261231b';
import { dressRoom, loadRooms, roomReady, shutArt, dustOn, COBWEB, DUSTER } from './cabins.js?v=20261231b';

const $ = id => document.getElementById(id);
const phone = $('phone');

// ---------- 星空（12-12 使用者：星星要像真的宇宙） ----------
// 照真實星空：位置隨機、有疏有密；暗星很多、亮星很少（每亮一級少約 3 倍）；大多白和藍白，少數淡黃、淡橘；
// 一條斜斜的淡銀河，帶裡暗星比較密。畫成一塊可以無縫接起來的 SVG 圖（W×H），舷窗和控制台玻璃共用（CSS --starfield）
(function starfield() {
  const W = 420, H = 320, out = [];
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;   // 固定亂數：每次打開長一樣
  const pickCol = () => { const r = rnd(); return r < .45 ? '#ffffff' : r < .75 ? '#dfe8ff' : r < .9 ? '#fff1c9' : '#ffd9b8'; };
  // 銀河：從左下角到右上角（剛好接得起來）；d＝離銀河中線多遠（0～1）
  const band = (x, y) => { let best = 1e9; for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { const px = x + ox, py = y + oy; best = Math.min(best, Math.abs(px * H + py * W - W * H) / Math.hypot(W, H)); } return best; };
  const put = (x, y, s) => { for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { const X = x + ox, Y = y + oy; if (X > -12 && X < W + 12 && Y > -12 && Y < H + 12) out.push(s(X.toFixed(1), Y.toFixed(1))); } };
  const star = (r, op, glow) => { const x = rnd() * W, y = rnd() * H, c = pickCol();
    put(x, y, (X, Y) => (glow ? `<circle cx="${X}" cy="${Y}" r="${r * 3}" fill="${c}" opacity=".18"/>` : '') + `<circle cx="${X}" cy="${Y}" r="${r}" fill="${c}" opacity="${op}"/>`); };
  for (let i = 0; i < 170; i++) star(.45 + rnd() * .3, (.35 + rnd() * .4).toFixed(2));            // 很暗的
  for (let i = 0; i < 260; i++) { const x = rnd() * W, y = rnd() * H, d = band(x, y);            // 銀河裡多的暗星（離中線越近越多）
    if (rnd() < Math.exp(-(d * d) / 900)) put(x, y, (X, Y) => `<circle cx="${X}" cy="${Y}" r="${(.4 + rnd() * .3).toFixed(2)}" fill="#eef2ff" opacity="${(.3 + rnd() * .35).toFixed(2)}"/>`); }
  for (let i = 0; i < 45; i++) star(.8 + rnd() * .3, (.7 + rnd() * .3).toFixed(2));                // 普通
  for (let i = 0; i < 12; i++) star(1.2 + rnd() * .3, 1, true);                                    // 亮
  for (let i = 0; i < 3; i++) { const x = rnd() * W, y = rnd() * H, c = pickCol();                  // 最亮的幾顆：小十字光芒，慢慢閃
    put(x, y, (X, Y) => `<g transform="translate(${X} ${Y})" fill="${c}"><circle r="6" opacity=".16"/><path d="M0-6 .55-.55 6 0 .55 .55 0 6-.55 .55-6 0-.55-.55z"/><circle r="1.6"/>` +
      `<animate attributeName="opacity" values="1;.55;1" dur="${(3 + rnd() * 3).toFixed(1)}s" repeatCount="indefinite"/></g>`); }
  const glow = [-1, 0, 1].map(k => `<line x1="${k * W}" y1="${H}" x2="${W + k * W}" y2="0"/>`).join('');   // 銀河本身：很淡的一條光
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter></defs>` +
    `<g stroke="#b9c4ff" stroke-width="46" opacity=".16" filter="url(#b)">${glow}</g>${out.join('')}</svg>`;
  document.documentElement.style.setProperty('--starfield', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
})();

// ---------- 時間（?debug 可以快轉，方便測試放置） ----------
const DEV = new URLSearchParams(location.search).has('debug');
const OFFSET_KEY = 'birds-collection-dev-offset';
let offset = DEV ? Number(localStorage.getItem(OFFSET_KEY) || 0) : 0;
const now = () => Date.now() + offset;

// ---------- 房間自由擺放的範圍（房間座標：中間 390 寬那塊左上角＝0,0；整個房間 x 從 -155 到 545）----------
// 12-30 使用者：艙房有四間，每間都能佈置，畫面一次看一間（roomNo＝第幾間，換間用 setRoom）
let roomNo = 0, shutOn = false;   // shutOn＝這間還沒整理（蓋著灰塵、暗著、窗戶裂了）
const furnHere = () => state.room.furniture.filter(f => G.furnRoom(f) === roomNo);
// 規則在 doc/系統/房間與家具.md：牆上家具整個在牆面，不能重疊、不能蓋到舷窗和螢幕；
// 地上家具只算底盤（12-29 使用者）：底盤整個在地板上、底盤不互相重疊就能放，上半身可以遮到後面
const ROOM = { l: -155, r: 545 }, WALL = { top: 110, bottom: 540 }, FLOOR = { top: 540, bottom: 770 }, GRID = 10;   // 540＝牆和地板的接縫（css --floor-h）；770 以下是按鈕
const BANS = [[20, 150, 175, 305], [235, 155, 370, 235]];   // 牆上家具不能蓋到的：舷窗、溫度螢幕
const BASE_DEPTH = .3;   // 底盤的深＝寬的幾倍（家具圖都是從同一個斜上方看，量過盤子和台子的橢圓）
const BIRD_ROOM = { w: 70, h: 52 };   // 碰撞時每個站點上方多算一隻鳥的空間，鳥才不會疊到別的家具
// 家具的樣子：每個位子鳥腳踩的點。
// 沒有 img（棚架）：相對格子的 dx,dy。有 img：用原圖像素標（ix,iy），size＝畫面寬，anchor＝原圖哪一點對齊格子（預設底部中間）。
// play＝這個位子的玩法（能不能玩看 core.js FURNITURE.rules，不合的只站著）：
//   nest 鑽窩（門洞形狀）、swing 跟鞦韆晃／倒掛（pivot 掛勾、bell 鈴鐺、hang 橫桿下緣）、climb 爬梯子（rungs 由上到下）、
//   eat 低頭吃（seeds 種子殼飛出來的地方）、bath 泡在水裡（腳點＝水面）。量法寫在 家具規劃.md
// solid＝圖不透明部分的外框（原圖像素，量好的），碰撞用長方形算（使用者 12-11 指定）
// base＝地上家具底盤的左右（原圖像素，量貼地的那一圈），碰撞只算這裡（使用者 12-29）
const ART = {
  perch:   { box: { w: 140, h: 16 }, birds: [{ dx: -34, dy: 1, w: 64, faceR: true, walk: [[-56, 1], [-45, 1], [-34, 1], [-23, 1], [-12, 1]] },   // 各走自己那半邊，不會撞在一起
                                            { dx: 34, dy: 1, w: 64, faceR: false, walk: [[12, 1], [23, 1], [34, 1], [45, 1], [56, 1]] }] },
  cupcake: { src: 'art/02-cupcake-house.webp', img: { w: 1312, h: 1141 }, size: 230, solid: [199, 61, 1050, 1095], base: [290, 1000],
    birds: [{ ix: 925, iy: 388, w: 72, faceR: false,                                                // 屋頂奶油上；walk＝可以走的路（奶油上緣往下約 28px，量過）
              walk: [[300, 478], [370, 410], [440, 345], [520, 273], [800, 292], [860, 331], [925, 388], [985, 458]], leap: [3, 4] },   // 3↔4 中間是櫻桃：跳過去
            { ix: 485, iy: 1015, w: 64, faceR: false, play: 'nest', // 門洞裡面深色的部分（量過，不含門框線和左邊木頭側面），底下切在前面的墊料，鳥看起來坐在墊料裡
              nest: [[486, 915], [486, 860], [492, 825], [503, 798], [520, 774], [543, 756], [568, 745], [592, 742], [618, 747], [642, 760], [662, 782], [676, 810], [684, 845], [687, 880], [687, 915]] }] },   // 門口站棍 ↔ 窩裡
  swing:   { src: 'art/03-donut-swing.webp', img: { w: 1312, h: 1199 }, size: 130, anchor: [650, 822], solid: [210, 18, 1080, 1098], mount: [660, 45], pivot: [660, 25], bell: [1000, 985],
    birds: [{ ix: 650, iy: 822, w: 62, faceR: false, play: 'swing', hang: 872 }] },
  teacup:  { src: 'art/04-teacup-bowl.webp', img: { w: 1536, h: 956 }, size: 200, anchor: [758, 893], solid: [270, 42, 1246, 907], base: [300, 1220],
    birds: [{ ix: 350, iy: 512, w: 60, faceR: true, play: 'eat', seeds: [500, 540] },             // 盤緣左邊，面向鬆餅
            { ix: 1165, iy: 510, w: 58, faceR: false, play: 'eat', seeds: [1000, 640] }] },        // 盤緣右邊，面向藍莓
  ladder:  { src: 'art/05-biscuit-ladder.webp', img: { w: 1024, h: 1536 }, size: 140, anchor: [482, 802], solid: [127, 65, 826, 1405],
    birds: [{ ix: 432, iy: 1030, w: 58, faceR: false, play: 'climb', rungs: [[585, 356], [525, 574], [482, 802], [432, 1030]] }] },
  rack:    { box: { w: 120, h: 92 }, html: '<span class="tube" style="--c:#f7a8bb;--h:30px"></span><span class="tube" style="--c:#7ff0dc;--h:40px;animation-delay:-1s"></span><span class="tube" style="--c:#ffe59a;--h:22px"></span>', birds: [{ dx: -31, dy: 1, w: 56, faceR: true }, { dx: 31, dy: 1, w: 56, faceR: false }] },   // 12-31 站在上緣兩邊
  bath:    { src: 'art/06-jelly-bath.webp', img: { w: 1536, h: 950 }, size: 240, anchor: [760, 895], solid: [219, 67, 1302, 908], base: [290, 1245],
    birds: [{ ix: 345, iy: 378, w: 62, faceR: true,                                                 // 盆邊；walk＝沿前面的盆緣走（盆緣中線，量過）
              walk: [[345, 378], [380, 430], [460, 507], [580, 540], [700, 554], [820, 555], [940, 543], [1060, 513], [1130, 480]] },
            { ix: 760, iy: 450, w: 58, faceR: false, play: 'bath' }] },                              // 盆裡（腳點＝水面）
  // 12-19 小樣：潮汐星、雪晶星的家具（ai-art/62～76 去光暈、切邊後的像素量；腳點＝上緣往下約 12～20px，雪上的多沉一點）
  driftwood: { src: 'art/80-driftwood.webp', img: { w: 1069, h: 1227 }, size: 260, solid: [4, 4, 1064, 1222], base: [175, 820],
    birds: [{ ix: 920, iy: 244, w: 62, faceR: false, walk: [[860, 246], [920, 244], [970, 228]] },                  // 右上粗枝（繩圈右邊）
            { ix: 250, iy: 589, w: 62, faceR: true, walk: [[100, 572], [170, 587], [250, 589], [330, 584]] },     // 左邊粗枝
            { ix: 780, iy: 566, w: 56, faceR: true }] },                                                         // 右邊細枝（只有小鳥）
  netbridge: { src: 'art/81-netbridge.webp', img: { w: 1912, h: 720 }, size: 320, solid: [4, 4, 1907, 715],      // 三片踏板：各走半邊，中間那片跳過去
    birds: [{ ix: 480, iy: 500, w: 58, faceR: true, walk: [[400, 492], [480, 500], [560, 510], [620, 518], [860, 592]], leap: [3, 4] },
            { ix: 1440, iy: 500, w: 58, faceR: false, walk: [[1050, 592], [1300, 518], [1360, 510], [1440, 500], [1520, 492]], leap: [0, 1] }] },
  hammock:   { src: 'art/82-hammock.webp', img: { w: 1016, h: 1205 }, size: 170, solid: [4, 4, 1011, 1200],
    birds: [{ ix: 330, iy: 990, w: 58, faceR: true },                                                           // 前面的橫桿
            { ix: 640, iy: 976, w: 58, faceR: false, play: 'sit' }] },                                          // 窩在軟墊裡（腳點＝橫桿上緣，以下不畫）
  coconut:   { src: 'art/83-coconut.webp', img: { w: 1043, h: 1149 }, size: 230, solid: [4, 4, 1038, 1144], base: [63, 971],
    birds: [{ ix: 700, iy: 188, w: 62, faceR: false },                                                          // 右邊葉子屋頂
            { ix: 410, iy: 902, w: 62, faceR: true, play: 'nest', nest: [[259, 888], [253, 819], [253, 749], [262, 694], [287, 644], [326, 605], [376, 580], [431, 571], [486, 580], [536, 605], [575, 644], [600, 694], [609, 749], [609, 819], [603, 888]] }] },   // 門口棍子 ↔ 大洞口（大鳥）
  seaball:   { src: 'art/84-seaball.webp', img: { w: 582, h: 1213 }, size: 90, solid: [4, 4, 577, 1208],
    birds: [{ ix: 390, iy: 468, w: 54, faceR: false, play: 'eat', seeds: [300, 620] }] },                       // 站在球上面啄紙捲
  pinestand: { src: 'art/85-pinestand.webp', img: { w: 868, h: 1193 }, size: 240, solid: [4, 4, 863, 1188], base: [94, 786],
    birds: [{ ix: 260, iy: 62, w: 62, faceR: true, walk: [[180, 85], [260, 62], [330, 54]] },                    // 頂端平台（積雪上）左半
            { ix: 620, iy: 46, w: 62, faceR: false, walk: [[560, 38], [620, 46], [690, 74]] },                   // 右半
            { ix: 140, iy: 570, w: 58, faceR: false },                                                          // 左邊樹枝
            { ix: 740, iy: 722, w: 58, faceR: true }] },                                                        // 右下樹枝
  sled:      { src: 'art/86-sled.webp', img: { w: 982, h: 1253 }, size: 160, solid: [4, 4, 977, 1248], pivot: [478, 84], bell: [447, 1173],
    birds: [{ ix: 430, iy: 893, w: 60, faceR: false, play: 'swing', hang: 1000 }] },                            // 雪橇座位（大鳥才會盪）
  chime:     { src: 'art/87-chime.webp', img: { w: 882, h: 1183 }, size: 150, solid: [4, 4, 877, 1178],
    birds: [{ ix: 340, iy: 450, w: 54, faceR: true, walk: [[300, 456], [340, 450], [380, 459]] },                // 橫桿上的雪
            { ix: 580, iy: 533, w: 54, faceR: false, walk: [[540, 535], [580, 533], [620, 492]] }] },
  cabin:     { src: 'art/88-cabin.webp', img: { w: 1155, h: 1113 }, size: 250, solid: [4, 4, 1150, 1108], base: [58, 1106],
    birds: [{ ix: 500, iy: 137, w: 62, faceR: false, walk: [[400, 172], [460, 150], [530, 136], [590, 134]] },   // 雪屋頂
            { ix: 545, iy: 976, w: 62, faceR: false, play: 'nest', nest: [[293, 966], [287, 865], [287, 763], [295, 710], [320, 662], [358, 624], [406, 599], [459, 591], [512, 599], [560, 624], [598, 662], [623, 710], [631, 763], [631, 865], [625, 966]] }] },  // 門口棍子 ↔ 屋裡（大鳥）
  pinebox:   { src: 'art/89-pinebox.webp', img: { w: 1104, h: 852 }, size: 200, solid: [4, 4, 1099, 847], base: [40, 1064],
    birds: [{ ix: 330, iy: 468, w: 60, faceR: true, play: 'eat', seeds: [430, 380] },                            // 前面的圓木上，低頭翻松果
            { ix: 790, iy: 468, w: 60, faceR: false, play: 'eat', seeds: [690, 400] }] },
  // 月塵星的家具（12-30 換成 GPT 圖 ai-art/159～163，座標照圖重量）
  moonswing: { src: 'art/90-moonswing.webp', img: { w: 513, h: 720 }, size: 160, solid: [4, 4, 509, 716], pivot: [257, 50], bell: [252, 690],
    birds: [{ ix: 252, iy: 506, w: 60, faceR: false, play: 'swing', hang: 636 }] },                           // 月牙裡的軟墊（大鳥才會盪）
  starladder: { src: 'art/91-starladder.webp', img: { w: 366, h: 800 }, size: 112, solid: [4, 4, 362, 796],
    birds: [{ ix: 183, iy: 624, w: 56, faceR: false, play: 'climb', rungs: [[183, 252], [183, 376], [183, 501], [183, 624]] }] },   // 星星踏板的上緣，由上到下
  puffbasket: { src: 'art/92-puffbasket.webp', img: { w: 482, h: 760 }, size: 165, solid: [4, 4, 478, 756],
    birds: [{ ix: 158, iy: 566, w: 56, faceR: true },                                                             // 前面的木頭橫桿
            { ix: 296, iy: 560, w: 56, faceR: false, play: 'sit' }] },                                          // 窩在花裡的軟墊（腳點＝橫桿上緣）
  cactus:    { src: 'art/93-cactus.webp', img: { w: 422, h: 1000 }, size: 130, solid: [4, 4, 418, 996], base: [104, 304],
    birds: [{ ix: 206, iy: 70, w: 62, faceR: false },                                                             // 頂端的花上面
            { ix: 72, iy: 524, w: 56, faceR: true },                                                              // 左手
            { ix: 340, iy: 314, w: 56, faceR: false }] },                                                         // 右手
  glassdome: { src: 'art/94-glassdome.webp', img: { w: 500, h: 425 }, size: 170, solid: [4, 4, 496, 421], base: [10, 490],
    birds: [{ ix: 362, iy: 126, w: 58, faceR: true },                                                             // 圓頂的右肩（星星旁邊）
            { ix: 244, iy: 372, w: 56, faceR: true, play: 'nest', nest: [[152, 371], [130, 340], [121, 300], [123, 258], [135, 222], [156, 192], [186, 171], [216, 162], [244, 160], [272, 162], [302, 171], [332, 192], [353, 222], [365, 258], [367, 300], [358, 340], [336, 371]] }] },   // 拱門 ↔ 裡面
};
// 一打開就先把家具圖都載進來（手機上打開設計室、圖鑑時才不會等圖慢慢出來）
for (const a of Object.values(ART)) if (a.src) new Image().src = a.src;
// 12-15 使用者：圖片還沒載好前放統一的黑影，框的大小先固定，載好再換掉（介面才不會跳動變形）
const PH_BIRD = '<i class="ph"><svg viewBox="0 0 24 24"><circle cx="8" cy="9" r="4"/><ellipse cx="12" cy="15" rx="7" ry="5.5"/><path d="M3.5 9l-2.5 1 2.5 1z"/></svg></i>';
function birdPic(box, species, w, colors) {   // box 裡先放黑影；鳥畫好後換成鳥（失敗就留著黑影）
  box.insertAdjacentHTML('afterbegin', PH_BIRD); const ph = box.firstElementChild;
  birdFrames(species, w, colors).then(fr => ph.replaceWith(cloneCanvas(fr.open, 'open'))).catch(() => {});
}
// 12-19 觀測紀錄（研究目標，不是家具）：一張資料卡，上面是小星圖和有兩個月亮的星球
const OBS_SVG = (w, h, kind) => `<svg width="${w}" height="${h}" viewBox="0 0 100 115"><rect x="10" y="8" width="80" height="99" rx="9" fill="#eaf6f8" stroke="#7aa6b8" stroke-width="3"/><rect x="18" y="16" width="64" height="58" rx="5" fill="#34506f"/><g fill="#fff" opacity=".85"><circle cx="26" cy="24" r="1.3"/><circle cx="74" cy="64" r="1.3"/><circle cx="30" cy="62" r="1"/><circle cx="62" cy="22" r="1"/></g><ellipse cx="48" cy="46" rx="27" ry="9" fill="none" stroke="#9fe3d8" stroke-width="1.6" stroke-dasharray="3 3"/>${OBS_PIC[kind]}<rect x="18" y="82" width="64" height="5" rx="2.5" fill="#b9d3dc"/><rect x="18" y="92" width="42" height="5" rx="2.5" fill="#b9d3dc"/></svg>`;
const OBS_PIC = {   // 12-19 燈塔的觀測紀錄：雪白的星球＋極光；小木屋的：只讀得到一半的星球；航線殘片：斷斷續續的航線
  obsSnow: '<path d="M24 32q12 -10 24 -2q12 8 26 -2" fill="none" stroke="#a6f0c6" stroke-width="3" stroke-linecap="round" opacity=".8"/><path d="M26 38q12 -8 24 -1q12 6 24 -2" fill="none" stroke="#c9b6f2" stroke-width="2" stroke-linecap="round" opacity=".7"/><circle cx="48" cy="48" r="12" fill="#eef6ff" stroke="#bcd6f2" stroke-width="2"/><path d="M42 44l2 3l-2 3M54 46l-2 3l2 3" fill="none" stroke="#9cc4ea" stroke-width="1.6" stroke-linecap="round"/>',
  obsTide: '<circle cx="48" cy="46" r="12" fill="#8fd3e8" stroke="#d8f4fb" stroke-width="2"/><path d="M38 49q10 5 20 0" fill="none" stroke="#5fb3cf" stroke-width="2" stroke-linecap="round"/><circle cx="69" cy="30" r="4" fill="#f5e7b8"/><circle cx="75" cy="39" r="2.6" fill="#f5e7b8"/>',
  obsFour: '<path d="M48 34a12 12 0 0 0 0 24z" fill="#ecd29c" stroke="#fff3cf" stroke-width="2"/><path d="M48 34a12 12 0 0 1 0 24" fill="none" stroke="#9fe3d8" stroke-width="1.6" stroke-dasharray="2.4 2.4"/><text x="58" y="50" font-size="11" font-weight="800" fill="#9fe3d8">?</text>',
  obsRoute: '<path d="M24 62Q34 40 46 50T70 30" fill="none" stroke="#ffe08a" stroke-width="2.4" stroke-dasharray="5 4" stroke-linecap="round"/><circle cx="24" cy="62" r="4" fill="#b6e7a6"/><circle cx="46" cy="50" r="3.4" fill="#8fd3e8"/><circle cx="58" cy="40" r="3.4" fill="#eef6ff"/><circle cx="70" cy="30" r="5" fill="#ecd29c" stroke="#fff3cf" stroke-width="1.6"/>',
};
const thumbOf = (id, w = 76, h = Math.round(w * 1.15)) => OBS_PIC[id] ? OBS_SVG(w, h, id) : id === 'perch' ? '<div class="mini-shelf"></div>' : id === 'rack' ? '<div class="rack mini">' + ART.rack.html + '</div>' : ART[id] ? `<img class="thumb" src="${ART[id].src}" alt="" onload="this.classList.add('ok')" style="width:${w}px;max-height:${h}px;aspect-ratio:${ART[id].img.w}/${ART[id].img.h};object-fit:contain">` : '';

// 進度清空（12-12、12-14 使用者要求）：每台裝置第一次打開這一版時清掉舊存檔，只清一次。之後要再清就換 RESET_TAG
const RESET_TAG = '20261214c', RESET_KEY = 'birds-collection-reset';
if (localStorage.getItem(RESET_KEY) !== RESET_TAG) {
  for (const k of [G.SAVE_KEY, G.SAVE_KEY + '-broken', 'birds-roster-seen', 'birds-photo-tip', 'birds-holo-look']) localStorage.removeItem(k);
  album.clear().catch(() => {});   // 12-24：照片也一起清（同 DEV 的重設存檔）
  localStorage.setItem(RESET_KEY, RESET_TAG);
}

// ---------- 存檔 ----------
function load() {
  const raw = localStorage.getItem(G.SAVE_KEY);
  if (raw) {
    const r = G.deserialize(raw);
    if (r.ok) return r.state;
    localStorage.setItem(G.SAVE_KEY + '-broken', raw);      // 壞掉的先留著，不要直接丟
    setTimeout(() => toast('存檔讀不到，從頭開始囉（' + r.reason + '）'), 500);
  }
  return G.newSave(now());   // 12-13：開局房間沒有家具（開場劇情裡自己印棚架）
}
let state = load();
if (G.storyAt(state, 'dex')) { document.getElementById('phone').classList.replace('in-room', 'in-hub'); Object.assign(document.getElementById('hubShade').style, { background: '#efeafd', opacity: 1 }); }   // 12-28 打開遊戲先看到主畫面（圖都好了 runStory 再拉開）
// 測試用（網址要加 ?debug）（12-11）：網址加 ?caique → 蛋糕屋上一隻白腹凱克、棚架上一隻黑頭凱克（方便看怪動作）
if ((false && new URLSearchParams(location.search).has('caique'))) {
  const t = Date.now();
  for (const [sp, id] of [['caique', 'cupcake'], ['bhcaique', 'perch']]) {   // 白腹凱克在蛋糕屋、黑頭凱克在棚架
    let b = state.birds.find(x => x.species === sp);
    if (!b) { b = { uid: state.nextUid++, species: sp, colors: { ...G.DEFAULT_COLORS }, bornAt: t }; state.birds.push(b); state.seen[sp] = t; }
    b.stay = 1;
    const f = state.room.furniture.find(x => x.id === id);
    if (f && !state.visitors.some(v => v.birdUid === b.uid)) state.visitors = state.visitors.filter(v => !(v.furnitureUid === f.uid && v.spot === 0)).concat({ uid: state.nextUid++, species: sp, birdUid: b.uid, furnitureUid: f.uid, spot: 0, arrivedAt: t, moveAt: t + 48 * G.HOUR }); }
}
// 測試用（網址要加 ?debug）（12-12）：網址加 ?love → 棚架上放兩隻愛情鳥（小鸚＋隨機一種）；?snug → 愛情鳥一有機會就貼貼（看貼貼用）
// ?tiel、?sun（12-13）→ 棚架上放兩隻玄鳳／金太陽（原色＋隨機花色），配 &front 看 45 度圖
const SNUG_ALL = (DEV && new URLSearchParams(location.search).has('snug')), PAIR = DEV && ['tiel', 'sun'].find(k => new URLSearchParams(location.search).has(k));
if ((DEV && new URLSearchParams(location.search).has('love')) || PAIR) {
  const t = Date.now(), f = state.room.furniture.find(x => x.id === 'perch'), two = PAIR ? [PAIR, PAIR] : ['love', ['love', 'fischer', 'masked'][Math.floor(Math.random() * 3)]];
  if (f) two.forEach((sp, spot) => {
    const b = { uid: state.nextUid++, species: sp, colors: PAIR && spot ? G.rollColors(state, sp) : { ...G.DEFAULT_COLORS }, bornAt: t, stay: 1 }; state.birds.push(b); state.seen[sp] = state.seen[sp] || t;
    state.visitors = state.visitors.filter(v => !(v.furnitureUid === f.uid && v.spot === spot))
      .concat({ uid: state.nextUid++, species: sp, birdUid: b.uid, furnitureUid: f.uid, spot, arrivedAt: t, moveAt: t + 48 * G.HOUR });
  });
}
// 測試用（網址要加 ?debug）（12-13）：網址加 ?hang → 牆上的試管架換成甜甜圈鞦韆（房間沒有鞦韆時），放一隻小太陽，一直倒掛（看倒掛圖用）
const HANG_ALL = (false && new URLSearchParams(location.search).has('hang'));
if (HANG_ALL) {
  const t = Date.now();
  let f = state.room.furniture.find(x => x.id === 'swing');
  if (!f) { f = state.room.furniture.find(x => x.id === 'rack'); if (f) { f.id = 'swing'; state.owned.rack--; state.owned.swing = (state.owned.swing || 0) + 1; } }
  let b = state.birds.find(x => x.species === 'gcc');
  if (!b) { b = { uid: state.nextUid++, species: 'gcc', colors: { ...G.DEFAULT_COLORS }, bornAt: t }; state.birds.push(b); }
  state.seen.gcc = state.seen.gcc || t; b.stay = 1;
  if (f) state.visitors = state.visitors.filter(v => !(v.furnitureUid === f.uid && v.spot === 0) && v.birdUid !== b.uid)
    .concat({ uid: state.nextUid++, species: 'gcc', birdUid: b.uid, furnitureUid: f.uid, spot: 0, arrivedAt: t, moveAt: t + 48 * G.HOUR });
}
// 測試用（網址要加 ?debug）（12-12）：網址加 ?sunsleep → 蛋糕屋屋頂放一隻金太陽、一直睡（仰躺）；?sleep → 每隻鳥一來就睡、不會醒（看睡覺圖用）
const SUN_SLEEP = (false && new URLSearchParams(location.search).has('sunsleep')), SLEEP_ALL = (DEV && new URLSearchParams(location.search).has('sleep')), FRONT_ALL = (DEV && new URLSearchParams(location.search).has('front'));
if (SUN_SLEEP) {
  const t = Date.now(), f = state.room.furniture.find(x => x.id === 'cupcake');
  let b = state.birds.find(x => x.species === 'sun');
  if (!b) { b = { uid: state.nextUid++, species: 'sun', colors: { ...G.DEFAULT_COLORS }, bornAt: t }; state.birds.push(b); }
  state.seen.sun = state.seen.sun || t; b.stay = 1;
  if (f) state.visitors = state.visitors.filter(v => !(v.furnitureUid === f.uid && v.spot === 0) && v.birdUid !== b.uid)
    .concat({ uid: state.nextUid++, species: 'sun', birdUid: b.uid, furnitureUid: f.uid, spot: 0, arrivedAt: t, moveAt: t + 48 * G.HOUR });
}
// 仰躺圖（art/22-sun-sleep-back.webp，1024 寬，讀進來放大回原圖 1536×1024，跟站姿圖同比例）：腳根以上切成兩張腳的圖層；cut＝腳根那段肚子的上緣（量過）、pivot＝腳根
const LIE = { src: 'art/22-sun-sleep-back.webp', feet: [
  { x0: 655, x1: 792, cut: [[660, 393], [770, 407]], pivot: [715, 402] },
  { x0: 830, x1: 978, cut: [[830, 433], [920, 508]], pivot: [872, 468] }] };
// 仰躺圖切好的圖層（原圖像素）：身體一張、兩隻腳各一張；每種花色只算一次（loadArt 換好色、放大回原圖大小）
const lieArt = new Map();
function loadLie(colors) {
  const key = colors && (colors.kind || colors.mods) ? JSON.stringify(colors) : '';
  if (!lieArt.has(key)) lieArt.set(key, (async () => {
    const img = await loadArt(LIE.src, 'sun', colors);
    const W0 = 1536, H0 = 1024, full = document.createElement('canvas'); full.width = W0; full.height = H0;
    const fx = full.getContext('2d'); fx.imageSmoothingQuality = 'high'; fx.drawImage(img, 0, 0, W0, H0);
    const im = fx.getImageData(0, 0, W0, H0), d = im.data;
    const feet = LIE.feet.map(F => { const c = document.createElement('canvas'); c.width = W0; c.height = H0; return { F, c, im: c.getContext('2d').createImageData(W0, H0) }; });
    let X0 = 1e9, Y0 = 1e9, X1 = 0, Y1 = 0;
    for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
      const i = (y * W0 + x) * 4; if (d[i + 3] > 128) { X0 = Math.min(X0, x); X1 = Math.max(X1, x); Y0 = Math.min(Y0, y); Y1 = Math.max(Y1, y); }
      if (!d[i + 3]) continue;
      for (const ft of feet) { const { x0, x1, cut: [[ax, ay], [bx, by]] } = ft.F;
        if (x < x0 || x > x1 || y >= ay + (by - ay) * (x - ax) / (bx - ax)) continue;   // 腳根線以上才是腳
        for (let k = 0; k < 4; k++) ft.im.data[i + k] = d[i + k]; d[i + 3] = 0; }
    }
    fx.putImageData(im, 0, 0); for (const ft of feet) ft.c.getContext('2d').putImageData(ft.im, 0, 0);
    return { full, feet, box: [X0, Y0, X1, Y1] };
  })());
  return lieArt.get(key);
}
// 金太陽睡在蛋糕屋頂：躺在櫻桃右邊奶油平的那段（walk[4]），跟站姿圖同一個比例；放在鳥層，平常藏著
async function lieEl(b, colors) {
  const { full, feet, box: [X0, Y0, X1, Y1] } = await loadLie(colors);
  const k = b.w / 1536, dpr = Math.min(3, devicePixelRatio || 1), W = (X1 - X0) * k, H = (Y1 - Y0) * k;
  const layer = (src, cls) => { const c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); if (cls) c.className = cls;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, X0, Y0, X1 - X0, Y1 - Y0, 0, 0, c.width, c.height);
    Object.assign(c.style, { left: 0, top: 0, width: W + 'px', height: H + 'px' }); return c; };
  const lie = document.createElement('div'); lie.className = 'lie';
  const [cx, by] = b.p.walk[LIE_AT];
  Object.assign(lie.style, { left: (cx - W / 2) + 'px', top: (by - H * .97) + 'px', width: W + 'px', height: H + 'px' });
  lie.append(layer(full));
  for (const ft of feet) { const c = layer(ft.c, 'toe'); c.style.transformOrigin = ((ft.F.pivot[0] - X0) * k) + 'px ' + ((ft.F.pivot[1] - Y0) * k) + 'px'; lie.append(c); }
  return lie;
}
const LIE_AT = 4;
// 睡覺：有睡覺圖就換圖（CSS .has-sleep）；金太陽在蛋糕屋頂改成仰躺（鳥藏起來，躺的圖放在屋頂上）
function fallAsleep(b) {
  b.el.classList.add('sleep');
  if (b.lie && b.mode === 'stand') { b.walkI = LIE_AT; layoutBird(b); b.wrap.hidden = true; b.lie.hidden = false; }   // 用 hidden 不用 visibility：閉眼圖自己設了 visible，會透出來
}
// 轉過來看鏡頭（虎皮正面或歪頭、玄鳳 45 度）：有兩種樣子就隨機挑一種，ms 毫秒後轉回側面。期間不走、不轉身（walking 擋住其他動作）
function lookFront(b, ms) {
  b.walking = true; b.el.dataset.fv = Math.floor(Math.random() * b.frontN); b.el.classList.add('front');
  if (ms < 1e8) later(b, () => { b.el.classList.remove('front'); b.walking = false; flash(b.el, 'hop', 640); }, ms);
}
function wakeUp(b) {
  b.el.classList.remove('sleep');
  if (b.lie && !b.lie.hidden) { b.lie.hidden = true; b.wrap.hidden = false; }
  flash(b.el, 'hop', 640);   // 醒來跳一下（12-13：原本用飛來的動畫，會從透明開始、消失一下）
}
let resetting = false;   // 重設存檔中：重新整理前不要再把舊進度存回去（12-14 修：按了重設卻沒清掉）
const save = () => { if (resetting) return; try { localStorage.setItem(G.SAVE_KEY, G.serialize(state)); } catch { toast('存不了檔……瀏覽器空間滿了嗎？'); } };

// ---------- 小提示 ----------
let toastTimer;
// 12-23 使用者：同時發生但性質不一樣的拆開（「失敗了……但材料都還在」→ 再跳「獲得羽毛×3！」）→ toast(第一則, 下一則…)：一則淡出再接下一則；中途有新的 toast 就不接了
// 12-23 拿到東西的提示共用一個寫法：動詞＋名稱×數量！名字一律從資料拿（新星球、改名都不用一句一句改）
const geneLabel = k => '基因「' + G.GENES[k].name + '」';
const gotMsg = (name, n, verb = '拿到') => verb + name + '×' + n + '！';
const dexMsg = id => '外星動物圖鑑多了「' + G.ALIENS[id].name + '」！';
// 12-23 劇情檢查 F07：主角幫第一隻小鳥取了名字（stPalms）→ 名單、明信片上這一隻寫「小毛球」，其他鳥照舊寫花色。
// 第一隻＝船上最早孵出來的那隻（送走了也算它，不會換人）；名字是從資料推出來的，不改存檔
function birdName(b) {
  const first = Math.min(...state.birds.map(x => x.uid), ...(state.departed || []).map(x => x.uid));
  return b.species === 'budgie' && b.uid === first && G.storyAt(state, 'print') ? '小毛球' : G.colorName(b.species, b.colors);
}
// 12-23 小安 #5：卡片、提示只寫一個稱呼：小毛球叫名字，其他鳥寫種類（卡片不寫花色，12-16）
const callName = b => birdName(b) === '小毛球' ? '小毛球' : G.SPECIES[b.species].short;
// 12-28 點了就直接過去的通知（蛋孵好、可以收成、運輸艙回來）：換地方要先回主畫面，這個可以少點一下
function notice(text, go) {
  toast(text); const el = $('toast'); el.classList.add('go'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 5000);
  el.onclick = () => { el.classList.remove('show'); el.onclick = null; go(); };
}
function toast(text, ...more) {
  const el = $('toast'), next = more.filter(Boolean); el.classList.remove('go'); el.onclick = null; el.querySelector('span').textContent = text; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.classList.remove('show'); if (next.length) toastTimer = setTimeout(() => toast(...next), 400); }, next.length ? 2000 : 2600);
}

// ---------- 畫面縮放：390×844 的設計稿放大縮小到手機 ----------
function fit() {
  const k = Math.min(innerWidth / 390, innerHeight / 844);
  phone.style.position = 'absolute'; phone.style.left = '50%'; phone.style.top = '50%';
  phone.style.transform = `translate(-50%, -50%) scale(${k})`;
}
addEventListener('resize', fit); fit();

// ---------- 房間左右滑：一開始在中間；邊緣箭頭提示還能滑；電腦上可以用滑鼠拖 ----------
const scroller = $('scroller');
// 能左右滑的畫面（船艙、太空站大廳）：還能滑的那邊顯示箭頭；點箭頭往那邊滑一段（12-16 GPT 試玩：箭頭看起來像按鈕，點了卻沒反應）
function edgeNav(sc, L, R) {
  const f = () => { L.classList.toggle('show', sc.scrollLeft > 8); R.classList.toggle('show', sc.scrollLeft < sc.scrollWidth - sc.clientWidth - 8); };
  sc.addEventListener('scroll', f, { passive: true });
  L.onclick = () => sc.scrollTo({ left: sc.scrollLeft - 180, behavior: 'smooth' });
  R.onclick = () => sc.scrollTo({ left: sc.scrollLeft + 180, behavior: 'smooth' });
  return f;
}
const edges = edgeNav(scroller, $('edgeL'), $('edgeR'));
scroller.scrollLeft = 155; edges();
{
  let drag = null;
  scroller.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') drag = { x: e.clientX, left: scroller.scrollLeft, moved: false }; });
  addEventListener('pointermove', e => { if (!drag || carry) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 4) drag.moved = true; const k = phone.getBoundingClientRect().width / 390; scroller.scrollLeft = drag.left - dx / k; });
  addEventListener('pointerup', () => { if (drag && drag.moved) { const stop = ev => { ev.stopPropagation(); ev.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, { capture: true }), 0); } drag = null; });
}

// ---------- 12-21 畫面放大、拍照、相簿 ----------
// 使用者：「1.畫面放大 2.拍照 / 想要能縮放畫面看小鳥的細節 / 並增加拍照功能與相冊」
// （有鳥的畫面都能放大；拍照模式；相簿放在房間的牆上螢幕；照片可以存到手機）
// 放大：場景那層（.world／.pworld／.lb-world）用 scale 放大、外面的捲動框跟著變大，移動就用原本的捲動（手指滑、慣性都一樣）。
// 停下來後，看得到的鳥重畫成細的版本（art.js 的 x）；縮回原大小再換回來
const Z_MAX = 3;
let zoom = 1, zSc = null, zEl = null, zSharpT = 0, pinch = null, snapping = false, shooting = false, zQuiet = 0;
// 12-22 使用者：「縮放時ai小鳥就不要特別飛過來了，拍照也是，這兩個狀態下ai小鳥原本在什麼地方，就維持在那裡」「ai小鳥會變小」
// → 放大、拍照時 AI 小鳥不換地方（不飛進畫面、不讓位、不找地方停），大小和位置跟著放大倍率；剛縮回來那一下的捲動也不算
const holoStay = () => !!zEl || snapping || performance.now() < zQuiet;
function zScene() {   // 現在這個畫面能放大的：[捲動框, 場景那層]
  if (view === 'room') return shutOn ? null : [scroller, scroller.firstElementChild];
  if (view !== 'planet') return null;
  const sc = $('lobby').hidden ? $('pscroll') : $('lbScroll');
  return [sc, sc.firstElementChild];
}
const pk = () => phone.getBoundingClientRect().width / 390;
// 放大 z 倍，場景上的 (wx, wy) 這一點放在捲動框的 (lx, ly)
function zPlace(sc, el, z, wx, wy, lx, ly) {
  const on = z > 1.001;
  el.style.transformOrigin = on ? '0 0' : ''; el.style.transform = on ? `scale(${z})` : ''; el.style.transition = on ? 'none' : '';
  sc.classList.toggle('zoomed', on); sc.style.setProperty('--z', on ? z : 1);   // --z：星球上的 AI 小鳥（不在放大的那層裡）跟著放大
  if (on) aiSide.classList.remove('open'); else if (zEl) zQuiet = performance.now() + 700;
  sc.scrollLeft = wx * z - lx; sc.scrollTop = on ? wy * z - ly : 0;
  if (on) { zoom = z; zSc = sc; zEl = el; } else { if (zEl) unsharp(zEl); zoom = 1; zSc = zEl = null; }
  zoomUi();
}
function zCheck() { if (zEl) { const s = zScene(); if (!s || s[1] !== zEl) zoomOff(); } }   // 放大的那層已經不是現在看到的（開關大廳）：先縮回去
function zoomAt(z, cx, cy) {   // 以螢幕上的 (cx, cy) 為中心縮放
  zCheck();
  const s = zEl ? [zSc, zEl] : zScene(); if (!s) return;
  const [sc, el] = s, R = sc.getBoundingClientRect(), k = pk(), lx = (cx - R.left) / k, ly = (cy - R.top) / k;
  zPlace(sc, el, Math.min(Z_MAX, Math.max(1, z)), (sc.scrollLeft + lx) / zoom, (sc.scrollTop + ly) / zoom, lx, ly);
}
function zoomOff() { if (zEl) zPlace(zSc, zEl, 1, (zSc.scrollLeft + zSc.clientWidth / 2) / zoom, 0, zSc.clientWidth / 2, 0); }
function zoomHome() {   // 「還原」：慢慢縮回去
  if (!zEl) return;
  const R = zSc.getBoundingClientRect(), cx = R.left + R.width / 2, cy = R.top + R.height / 2, from = zoom, t0 = performance.now();
  const step = t => { if (!zEl) return; const p = Math.min(1, (t - t0) / 260); zoomAt(from + (1 - from) * (1 - (1 - p) ** 3), cx, cy); if (p < 1) requestAnimationFrame(step); else zoomOff(); };
  requestAnimationFrame(step);
}
const zoomOk = () => !arranging && !carry && !storyBusy && !ST.layer.childElementCount && !$('lobby').classList.contains('zoom') && !!zScene();
const tMid = t => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2], tGap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1;
for (const sc of [scroller, $('pscroll'), $('lbScroll')]) {
  sc.addEventListener('touchstart', e => {   // 兩根手指：縮放（同時也能移動）
    if (e.touches.length !== 2 || !zoomOk()) return;
    e.preventDefault(); zCheck(); if (press) { clearTimeout(press.timer); press = null; }
    const [cx, cy] = tMid(e.touches), [s, el] = zEl ? [zSc, zEl] : zScene(), R = s.getBoundingClientRect(), k = pk();
    pinch = { s, el, z0: zoom, d0: tGap(e.touches), wx: (s.scrollLeft + (cx - R.left) / k) / zoom, wy: (s.scrollTop + (cy - R.top) / k) / zoom };
  }, { passive: false });
  sc.addEventListener('touchmove', e => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    const [cx, cy] = tMid(e.touches), R = pinch.s.getBoundingClientRect(), k = pk();
    zPlace(pinch.s, pinch.el, Math.min(Z_MAX, Math.max(1, pinch.z0 * tGap(e.touches) / pinch.d0)), pinch.wx, pinch.wy, (cx - R.left) / k, (cy - R.top) / k);
  }, { passive: false });
  const end = e => { if (pinch && e.touches.length < 2) { pinch = null; if (zoom < 1.08) zoomOff(); else sharpSoon(); } };
  sc.addEventListener('touchend', end); sc.addEventListener('touchcancel', end);
  sc.addEventListener('wheel', e => {   // 電腦：觸控板捏、ctrl＋滾輪
    if (!e.ctrlKey || !zoomOk()) return;
    e.preventDefault(); zoomAt(zoom * Math.exp(-e.deltaY / 300), e.clientX, e.clientY);
    if (zoom < 1.03) zoomOff(); else sharpSoon();
  }, { passive: false });
  sc.addEventListener('scroll', () => { if (zSc === sc) sharpSoon(); }, { passive: true });
  sc.addEventListener('gesturestart', e => e.preventDefault());   // iPhone：不要整頁跟著放大
}
const SHARP = { birdFrames, flyFrames, surfFrames, sleepFrames, frontFrames, hangFrames, snuggleFrames };
async function redraw(c, x) {   // 照 art.js 記的畫法，用 x 倍重畫同一張（顯示大小不變，只是更細）
  if (!c._re || (c._x || 1) === x) return;
  const o = await SHARP[c._re.fn](...c._re.args, x).catch(() => null), src = o && c._re.path.reduce((v, p) => v && v[p], o);
  if (!src) return;
  c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c._x = x;
}
function sharpSoon() { clearTimeout(zSharpT); zSharpT = setTimeout(sharpen, 220); }
async function sharpen() {
  const el = zEl; if (!el) return;
  const x = Math.min(3, Math.ceil(zoom * 2) / 2), P = phone.getBoundingClientRect();
  for (const host of el.querySelectorAll('.bird')) {   // 看得到的鳥：各種姿勢一起換（眨眼、睡覺換圖時才不會突然變糊）
    const r = host.getBoundingClientRect();
    if (!r.width || r.right < P.left || r.left > P.right || r.bottom < P.top || r.top > P.bottom) continue;
    for (const c of host.querySelectorAll('canvas')) { await redraw(c, x); if (zEl !== el) return; }
  }
}
function unsharp(el) { Promise.all([...el.querySelectorAll('canvas')].filter(c => (c._x || 1) > 1).map(c => redraw(c, 1))).then(dropSharp); }

// 拍照模式：按鈕、選單、提示都收起來，只留場景；拍到的＝現在看到的（data-nosnap 的不會拍進去）
const camOk = () => !!G.isOpen(state, 'roster') && (view === 'room' || view === 'planet') && !arranging && !storyBusy && !ST.layer.childElementCount;
function zoomUi() {
  zCheck();
  $('zoomBack').hidden = !zEl;
  $('camBtn').hidden = snapping || !camOk();
  if (snapping) { const s = zScene(); if (s) { const P = phone.getBoundingClientRect(), R = s[0].getBoundingClientRect(), k = pk();
    Object.assign($('snapFrame').style, { left: (R.left - P.left) / k + 'px', top: (R.top - P.top) / k + 'px', width: R.width / k + 'px', height: R.height / k + 'px' }); } }
}
function snapOn() {
  if (!camOk()) return;
  snapping = true; phone.classList.add('snap'); $('snapUi').hidden = false; aiSide.classList.remove('open'); zoomUi();
  const tip = $('snapTip'); tip.classList.remove('gone'); clearTimeout(tip.t); tip.t = setTimeout(() => tip.classList.add('gone'), 2600);
  album.all().then(l => showLast(l[0] && l[0].thumb), () => {});   // 右下角放最新一張（重開遊戲、刪過照片也對）
}
function snapOff() { if (!snapping) return; snapping = false; phone.classList.remove('snap'); $('snapUi').hidden = true; zoomUi(); }
$('camBtn').onclick = snapOn; $('snapClose').onclick = snapOff; $('zoomBack').onclick = zoomHome;
phone.addEventListener('click', e => { if (snapping && !e.target.closest('#snapUi, #zoomBack, #photoView')) { e.stopPropagation(); e.preventDefault(); } }, true);   // 拍照時點場景不會開東西
const placeName = () => view === 'room' ? '房間' + (state.rooms.length ? ' ' + G.ROOMS[roomNo].no : '') : !$('lobby').hidden ? '太空站' : pName(state.docked || G.STATION_HOME);
const stamp = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
let lastUrl = null;
function showLast(thumb) {
  const b = $('snapLast'); if (lastUrl) URL.revokeObjectURL(lastUrl); lastUrl = thumb ? URL.createObjectURL(thumb) : null;
  b.style.backgroundImage = lastUrl ? `url("${lastUrl}")` : ''; b.hidden = !lastUrl;
}
$('snapShot').onclick = async () => {
  const s = zScene(); if (shooting || !s) return;
  shooting = true; $('snapShot').classList.add('busy'); flash($('snapFlash'), 'on', 450);
  try {
    const P = phone.getBoundingClientRect(), R = s[0].getBoundingClientRect(), k = pk();
    const c = await snapPhone(phone, { x: (R.left - P.left) / k, y: (R.top - P.top) / k, w: R.width / k, h: R.height / k }, 2);
    const [img, thumb] = await Promise.all([toJpeg(c, .9), toJpeg(shrinkTo(c, 240), .8)]);
    await album.add({ at: Date.now(), place: placeName(), w: c.width, h: c.height, img, thumb }); albumN++;
    showLast(thumb); flash($('snapLast'), 'pop', 500);
    if (!localStorage.getItem('birds-photo-tip')) { localStorage.setItem('birds-photo-tip', '1'); toast('照片放進相簿囉！'); }
  } catch (e) { console.warn(e); toast('沒拍到耶，再拍一次吧（' + ((e && e.name) || '錯誤') + '）'); }
  shooting = false; $('snapShot').classList.remove('busy');
};
$('snapLast').onclick = async () => { albumList = await album.all().catch(() => []); if (albumList.length) openPhoto(0); };

// 相簿（牆上螢幕的第三頁）＋放大看
let albumList = [], albumN = 0, thumbUrls = [], pvAt = 0, pvUrl = null;
async function renderAlbum() {
  const list = await album.all().catch(() => null), grid = $('dgrid');
  if (dexTab !== 'album') return;
  thumbUrls.forEach(u => URL.revokeObjectURL(u)); thumbUrls = [];
  albumList = list || []; albumN = albumList.length; $('dexStatus').textContent = '> ' + albumN + ' PHOTOS';
  grid.innerHTML = '';
  if (!list) { grid.innerHTML = '<div class="dempty">相簿打不開</div>'; return; }
  if (!albumN) { grid.innerHTML = '<div class="dempty">在房間按「拍照」，拍第一張吧</div>'; return; }
  albumList.forEach((p, i) => {
    const u = URL.createObjectURL(p.thumb), card = document.createElement('button'); thumbUrls.push(u);
    card.className = 'dcard photo'; card.innerHTML = `<div class="pic"><img src="${u}" alt=""></div><div class="nm">${p.place}<br>${stamp(p.at)}</div>`;
    card.onclick = () => openPhoto(i); grid.append(card);
  });
}
function openPhoto(i) { pvAt = i; $('photoView').hidden = false; showPhoto(); }
function showPhoto() {
  const p = albumList[pvAt]; if (!p) return closePhoto();
  if (pvUrl) URL.revokeObjectURL(pvUrl); pvUrl = URL.createObjectURL(p.img);
  $('pvImg').src = pvUrl; $('pvMeta').textContent = p.place + '・' + stamp(p.at);
  $('pvPrev').disabled = pvAt <= 0; $('pvNext').disabled = pvAt >= albumList.length - 1;
  pvSure(false);
}
function pvSure(on) { const d = $('pvDel'); clearTimeout(d.t); d.classList.toggle('sure', on); if (on) d.t = setTimeout(() => d.classList.remove('sure'), 3000); }
function closePhoto() { $('photoView').hidden = true; if (pvUrl) { URL.revokeObjectURL(pvUrl); pvUrl = null; } $('pvImg').removeAttribute('src'); }
$('pvPrev').onclick = () => { pvAt--; showPhoto(); };
$('pvNext').onclick = () => { pvAt++; showPhoto(); };
$('pvClose').onclick = closePhoto;
$('pvDel').onclick = async () => {   // 按兩下才刪（第一下垃圾桶變粉紅、上面浮出「再按一下刪除」）
  const p = albumList[pvAt]; if (!p) return;
  if (!$('pvDel').classList.contains('sure')) return pvSure(true);
  pvSure(false);
  try { await album.del(p.id); } catch (e) { return toast('刪不掉耶，再試一次'); }
  albumList.splice(pvAt, 1); albumN = albumList.length;
  if (view === 'dex' && dexTab === 'album') renderDex();
  if (!albumN) return closePhoto();
  pvAt = Math.min(pvAt, albumN - 1); showPhoto();
};
$('pvSave').onclick = () => {   // iPhone：分享選單（裡面有「儲存影像」）；其他：直接下載
  const p = albumList[pvAt]; if (!p) return;
  const d = new Date(p.at), n = x => String(x).padStart(2, '0');
  const name = `birds-${d.getFullYear()}${n(d.getMonth() + 1)}${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}.jpg`, file = new File([p.img], name, { type: 'image/jpeg' });
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') toast('存不起來耶，再試一次'); }); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; phone.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

// ---------- 家具 ----------
// 家具 f＝{ id, x, y, flip }。有圖的：原圖像素 → 房間座標（anchor 對齊 x,y；翻轉就左右鏡像）。
// 回傳 rect＝整件的長方形（圖的外框＋每個站點上方鳥的空間；牆上家具用它算碰撞）、base＝底盤的長方形（只有地上家具有，用它算碰撞）
function geo(f) {
  const A = ART[f.id]; if (!A) return null;
  const m = f.flip ? -1 : 1, grow = (r, x, y) => { r.l = Math.min(r.l, x - BIRD_ROOM.w / 2); r.r = Math.max(r.r, x + BIRD_ROOM.w / 2); r.t = Math.min(r.t, y - BIRD_ROOM.h); };
  if (!A.img) {   // 棚架：x,y＝頂面中間
    const rect = { l: f.x - A.box.w / 2, t: f.y, r: f.x + A.box.w / 2, b: f.y + A.box.h };
    for (const p of A.birds) grow(rect, f.x + p.dx * m, f.y + p.dy);
    return { A, m, rect, body: { ...rect, t: f.y } };
  }
  const s = A.size / A.img.w, [ax, ay] = A.anchor || [A.img.w / 2, A.img.h];
  const X = ix => f.x + (ix - ax) * s * m, Y = iy => f.y + (iy - ay) * s, S = A.solid;
  const body = { l: Math.min(X(S[0]), X(S[2])), r: Math.max(X(S[0]), X(S[2])), t: Y(S[1]), b: Y(S[3]) }, rect = { ...body };
  for (const p of A.birds) grow(rect, X(p.ix), Y(p.iy));
  const base = A.base && { l: Math.min(X(A.base[0]), X(A.base[1])), r: Math.max(X(A.base[0]), X(A.base[1])), t: body.b - (A.base[1] - A.base[0]) * s * BASE_DEPTH, b: body.b };
  return { A, m, s, X, Y, rect, body, base, left: Math.min(X(0), X(A.img.w)), top: Y(0) };
}
const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
// 這個位置能不能放（不能就回傳 true）；ignore＝自己（移動時不跟自己比）
function blocked(f, ignore) {
  const g = geo(f); if (!g) return true;
  const r = g.rect, q = g.base, others = state.room.furniture.filter(o => o.uid !== ignore && o !== f && ART[o.id] && G.furnRoom(o) === G.furnRoom(f)).map(geo);
  if (r.l < ROOM.l || r.r > ROOM.r) return true;   // 左右超出房間會被切掉
  if (q) return q.t < FLOOR.top || q.b > FLOOR.bottom || others.some(o => o.base && hit(q, o.base));
  if (r.t < WALL.top || g.body.b > WALL.bottom || BANS.some(([l, t, rr, b]) => hit(r, { l, t, r: rr, b }))) return true;
  return others.some(o => !o.base && hit(r, o.rect));
}
// 讀檔時：重疊或放錯地方的（舊格子換過來的）挪到最近能放的地方
function settleFurniture() {
  const done = []; let moved = false;
  for (const f of state.room.furniture) {
    const others = state.room.furniture; state.room.furniture = done;
    if (blocked(f)) {
      let best = null;
      for (let y = WALL.top; y <= FLOOR.bottom; y += GRID) for (let x = ROOM.l; x <= ROOM.r; x += GRID) {
        const d = (x - f.x) ** 2 + (y - f.y) ** 2;
        if ((!best || d < best.d) && !blocked({ ...f, x, y })) best = { x, y, d };
      }
      if (best) { f.x = best.x; f.y = best.y; moved = true; }
    }
    state.room.furniture = others; done.push(f);
  }
  if (moved) save();
}
const depthOf = f => G.FURNITURE[f.id].place === 'wall' ? 0 : f.y;   // 前後順序：牆上的最後面，地上的越靠前越上面；鳥跟站著的家具同一個數字（同一層裡比，css #play）
const zOrder = list => [...list].sort((a, b) => (G.FURNITURE[a.id].place === 'floor') - (G.FURNITURE[b.id].place === 'floor') || a.y - b.y);   // 牆上在後，地上越前面（越低）越上面
function furnitureEl(f) {
  const g = geo(f), { A } = g, d = document.createElement('div'); d.dataset.uid = f.uid; d.style.zIndex = depthOf(f);
  if (A.html) { d.className = 'rack'; d.innerHTML = A.html; d.style.left = g.rect.l + 'px'; d.style.top = f.y + 'px'; }
  else if (!A.img) { d.className = 'shelf'; d.style.left = g.rect.l + 'px'; d.style.top = f.y + 'px'; }
  else {
    d.className = 'thing f-' + f.id + ' at-' + G.FURNITURE[f.id].place + (f.flip ? ' flip' : ''); d.innerHTML = `<img src="${A.src}" alt="">`;
    d.style.width = A.img.w * g.s + 'px'; d.style.left = g.left + 'px'; d.style.top = g.top + 'px';
    if (A.pivot) d.style.transformOrigin = `${g.X(A.pivot[0]) - g.left}px ${A.pivot[1] * g.s}px`;   // 鞦韆從掛勾晃
    if (A.mount) { const m = document.createElement('i'); m.className = 'mount'; m.style.left = g.X(A.mount[0]) - g.left + 'px'; m.style.top = A.mount[1] * g.s + 'px'; d.append(m); }   // 掛座就在晃的中心，跟著晃也看不出來
  }
  return d;
}
// 點到誰（回傳鳥或家具的元素）：前後兩排會互相遮，圖的四角又是透明的 → 點在前面那件透明的地方，算後面露出來的那一件（或那隻鳥）。都透明就算最前面那件
const MASK = {};   // 家具 id → 縮小的透明度圖
function solidAt(el, e) {
  const f = state.room.furniture.find(x => x.uid === +el.dataset.uid), A = f && ART[f.id], im = el.querySelector('img'); if (!A || !A.base || !im || !im.complete || !im.naturalWidth) return true;
  const w = 64, h = Math.round(64 * A.img.h / A.img.w);
  if (!MASK[f.id]) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); MASK[f.id] = x.getImageData(0, 0, w, h).data; }
  const r = im.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height, px = Math.floor((f.flip ? 1 - u : u) * w), py = Math.floor(v * h);
  return px >= 0 && py >= 0 && px < w && py < h && MASK[f.id][(py * w + px) * 4 + 3] > 40;
}
function pick(e) {
  const mine = t => t && t.closest('.bird, #furniture > [data-uid]');
  if (!e.clientX && !e.clientY) return mine(e.target);   // 程式點的，沒有位置
  const all = [...new Set(document.elementsFromPoint(e.clientX, e.clientY).map(mine).filter(Boolean))];
  return all.find(el => el.classList.contains('bird') || solidAt(el, e)) || all[0] || mine(e.target);
}
function renderFurniture() {
  const box = $('furniture'); box.innerHTML = ''; drawCircuit();
  for (const f of zOrder(furnHere())) if (ART[f.id]) box.append(furnitureEl(f));
  if (arranging) renderArrange();
}
// 鳥站在家具 f 的第幾個位子（房間座標），連同這個位子的玩法要用到的點；家具翻轉時鳥的面向也跟著翻
const BIRD_W = 62;   // 12-28 每個位子的鳥一樣大（原本 54～72 不一樣，飛過去會忽大忽小）
function perchOf(f, spot) {
  const g = f && geo(f), p = g && (g.A.birds[spot] || g.A.birds[0]); if (!p) return null;
  const { A, m } = g, faceR = m < 0 ? !p.faceR : p.faceR, base = { faceR, fuid: f.uid, id: f.id, z: depthOf(f) };
  if (!A.img) return { ...base, x: f.x + p.dx * m, y: f.y + p.dy, walk: p.walk && p.walk.map(([dx, dy]) => [f.x + dx * m, f.y + dy]) };
  const P = q => q && [g.X(q[0]), g.Y(q[1])];
  return { ...base, x: g.X(p.ix), y: g.Y(p.iy), flip: m < 0, play: p.play,
    walk: p.walk && p.walk.map(P), leap: p.leap, nest: p.nest && p.nest.map(P), rungs: p.rungs && p.rungs.map(P), seeds: P(p.seeds), hangY: p.hang && g.Y(p.hang), bell: P(A.bell), pivot: P(A.pivot) };
}
// 羽毛的位置：放在家具旁邊（鳥一直換地方，放腳下會蓋住牠）；同一件家具的合成一堆。房間還沒有鳥能玩的家具時，放在 A-01 地板中間
const dropRoom = d => { const f = state.room.furniture.find(x => x.uid === d.furnitureUid); return f ? G.furnRoom(f) : 0; };   // 這堆羽毛在哪一間
const dropSpotOf = furnitureUid => {
  const f = state.room.furniture.find(x => x.uid === furnitureUid), g = f && geo(f); if (!g) return furnitureUid == null ? { left: 236, top: 682 } : null;
  return G.FURNITURE[f.id].place === 'wall' ? { left: f.flip ? g.body.l - 50 : g.body.r - 30, top: g.body.t - 52, on: true } : { left: f.flip ? g.body.l - 50 : g.body.r - 30, top: g.body.b - 56 };   // 牆上：放在家具上面的右端（不要像掉下去）；地上：放在右邊（蛋糕屋門口的站棍在左邊）。翻轉就換邊
};

// ---------- 鳥在哪裡玩（12-28 使用者：室內、戶外的鳥一樣會動，會飛到別的家具、地上）----------
// 兩個場景用同一套動作：room＝艙房、out＝停靠的星球。戶外也用房間的大小算、畫（線條才會一起變細），整層再縮成 OUT_K 倍（.out-birds）
const OUT_K = .56;
const planetNow = () => state.docked || G.STATION_HOME;
// 星球畫面的座標（780×748）：三塊空地、沒有家具時特產堆在哪、鳥在地上能走的範圍 [左, 右, 最後面, 最前面]
const SLOT_XY = { jungle: [[450, 612], [656, 532], [262, 448]], tide: [[362, 518], [502, 568], [650, 500]], snow: [[362, 500], [502, 566], [650, 520]], dune: [[362, 500], [502, 566], [650, 520]] };   // 最寬的家具 140；左邊那塊要避開 AI 小鳥（x 249～287）
const PILE_XY = { jungle: [420, 596], tide: [430, 560], snow: [420, 540], dune: [420, 540] };
const GROUND = { room: [-125, 515, 590, 752], jungle: [345, 585, 610, 690], tide: [285, 590, 560, 684], snow: [250, 590, 450, 684], dune: [250, 590, 450, 684] };
const slotXY = i => i < 0 ? PILE_XY[planetNow()] : SLOT_XY[planetNow()][i];
const outItem = i => { const it = G.landOf(state, planetNow()).slots[i]; if (!it || !ART[it.id]) return null; const [x, y] = slotXY(i); return { uid: 'out' + i, id: it.id, x: x / OUT_K, y: (y + 12) / OUT_K }; };
const SC = {
  room: { key: 'room', box: $('birds'), tap: $('play'), birds: () => shutOn ? [] : state.visitors.filter(v => G.visitRoom(state, v) === roomNo), at: v => v.furnitureUid, seen: () => view === 'room', items: furnHere, item: uid => state.room.furniture.find(f => f.uid === uid),
    ground: () => GROUND.room, furn: uid => $('furniture').querySelector(`[data-uid="${uid}"]`), point: e => toRoom(e), near: 44 },
  out: { key: 'out', box: $('outBirds'), tap: $('outBirds'), birds: () => G.outdoorVisitors(state), at: v => v.slot, seen: () => view === 'planet' && $('lobby').hidden, items: () => [0, 1, 2].map(outItem).filter(Boolean), item: outItem,
    ground: () => GROUND[planetNow()].map(n => n / OUT_K), furn: uid => $('pLayer').querySelector(`[data-uid="${uid}"]`), near: 78,
    point: e => { const r = $('outBirds').getBoundingClientRect(), k = r.width / $('outBirds').offsetWidth; return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; } },
};
const spotKey = (sc, v) => (sc.item(sc.at(v)) ? sc.at(v) + ':' + v.spot : '');   // 站在哪個位子；在地上＝''
// visitor 站的點；在地上的：核心給 0～1 的 gx、gy，這裡換成地板上的位置。不疊在家具上：站在家具前面，或露得出來的後面；離別的鳥遠一點
function pointOf(sc, v) {
  const f = sc.item(sc.at(v)), p = perchOf(f, v.spot); if (p) return { ...p, play: p.play && G.canPlay(v.species, f.id, v.spot) ? p.play : null };   // 體型不合：只站著
  const [l, r, t, b] = sc.ground(), W = r - l, bodies = sc.items().filter(i => ART[i.id] && G.FURNITURE[i.id].place === 'floor').map(i => ({ ...geo(i).body, y: i.y }));
  const near = (x, q) => x > q.l - 26 && x < q.r + 26, front = x => bodies.reduce((y, q) => near(x, q) ? Math.max(y, q.y + 6) : y, 0);
  const onFurn = (x, y) => bodies.some(q => near(x, q) && y > q.t && y < q.y + 6);   // 這一點在某件家具的圖裡（站在上面，或整隻被擋住）
  const others = [...birdEls.values()].filter(o => o.sc === sc && o.p.ground && o.birdUid !== v.birdUid).map(o => o.p); let best = null;
  for (let i = 0; i < 14; i++) {
    const x = l + ((v.gx ?? .5) * W + i * 71) % W, y0 = t + ((v.gy ?? .5) + i * .37) % 1 * (b - t), y = onFurn(x, y0) ? front(x) : y0; if (y > b && best) continue;
    const gap = y > b ? 0 : others.reduce((n, o) => Math.min(n, Math.hypot(o.x - x, (o.y - y) * 2)), 999);
    if (!best || gap > best.gap) best = { x, y: Math.min(y, b), gap }; if (gap > 74) break;
  }
  const { x, y } = best, walk = [[x, y]]; for (const s of [-1, 1]) for (let i = 1; i < 3; i++) { const q = x + s * i * 20; if (q < l || q > r || onFurn(q, y)) break; if (s < 0) walk.unshift([q, y]); else walk.push([q, y]); }
  return { x, y, z: y, faceR: Math.random() < .5, fuid: null, ground: true, walk: walk.length > 1 ? walk : null };
}

// ---------- 鳥 ----------
const SINK = new Set(['bath', 'sit']);   // 身體沉下去、腳點以下不畫的玩法（浴盆、吊床）
// 每隻鳥外面包一層 wrap（跟鞦韆一起晃用）；el 是鳥本身（呼吸、眨眼、跳）
const birdEls = new Map();   // visitor uid → { sc, birdUid, wrap, el, p, mode, … }
const birdOf = birdUid => [...birdEls.values()].find(b => b.birdUid === birdUid);
// 牠換地方就不算了的計時（走到一半、貼貼到一半被叫走）
const later = (b, f, ms) => { const g = b.gen; return setTimeout(() => { if (b.gen === g && b.el.isConnected) f(); }, ms); };
// 站到 p：手上的事先停掉
function standAt(b, p, key) {
  b.gen++; b.p = p; b.key = key; b.mode = SINK.has(p.play) ? p.play : 'stand'; b.rung = p.rungs ? p.rungs.length - 1 : 0; b.faceR = null; b.nudge = 0; b.walking = false;
  b.walkI = p.walk ? Math.max(0, p.walk.findIndex(q => Math.abs(q[0] - p.x) < 1 && Math.abs(q[1] - p.y) < 1)) : 0;
  b.wrap.style.zIndex = Math.round(p.z); b.wrap.style.transformOrigin = p.pivot ? `${p.pivot[0]}px ${p.pivot[1]}px` : '';
  b.wrap.classList.remove('aloft', 'swinging'); b.wrap.hidden = false; if (b.lie) { b.lie.remove(); b.lie = null; }
  b.el.classList.remove('sleep', 'front', 'walking', 'leaping', 'marching', 'surfing', 'happy', 'snug', 'hugged', 'climbing', 'gone-out', 'nest-out', 'flying'); b.el.style.transition = '';
}
async function addBird(sc, v, fresh) {
  const A = BIRD_ART[v.species] || BIRD_ART.tiel, w = Math.round(BIRD_W * A.scale * (G.SPECIES[v.species].size || 1));   // 品種大小不同（品種資料.md）
  const wrap = document.createElement('div'); wrap.className = 'bwrap';
  const el = document.createElement('div');
  el.className = 'bird'; el.dataset.vuid = v.uid;   // 點、長按時找回是哪一隻
  el.style.width = w + 'px';
  el.style.setProperty('--foot', (A.foot.x * 100) + '% ' + (A.foot.y * 100) + '%');   // 呼吸、跳、轉身都以腳為中心
  el.innerHTML = '<div class="body"></div>';
  wrap.append(el);
  const own = state.birds.find(x => x.uid === v.birdUid) || {}, colors = own.colors; wrap.classList.toggle('lit-bird', !!own.glow);   // 12-31 月光果孵的：關燈時（晚上會自動關）全身發光（css）
  const b = { sc, uid: v.uid, birdUid: v.birdUid, colors, wrap, el, A, w, species: v.species, ratio: 0, gen: 0,
    nextBlink: performance.now() + 1000 + Math.random() * 3000, nextAct: performance.now() + 3000 + Math.random() * 4000 };
  standAt(b, pointOf(sc, v), spotKey(sc, v)); birdEls.set(v.uid, b);
  sc.box.append(wrap);
  try {
    const fr = await birdFrames(v.species, w, colors);
    b.ratio = fr.ratio; layoutBird(b);
    fr.open.className = 'open'; fr.closed.className = 'closed';
    const body = el.querySelector('.body');
    body.append(cloneCanvas(fr.open, 'open'), cloneCanvas(fr.closed, 'closed'));
    if (fresh) { flash(el, 'arrive', 650); dipShelf(b, 550); }
    const sf = await surfFrames(v.species, w, colors);                 // 凱克：頭貼地滑行的姿勢圖（平常藏著）
    if (sf) { const d = document.createElement('div'); d.className = 'surf'; Object.assign(d.style, { left: sf.left + 'px', top: sf.top + 'px', width: sf.w + 'px', transformOrigin: sf.originX + '% ' + sf.originY + '%' }); b.surfHead = sf.head;
      d.append(cloneCanvas(sf.open, 's-open'), cloneCanvas(sf.happy, 's-happy')); body.append(d); b.quirks = true; }   // 不叫 open／closed：眨眼的規則才不會蓋到
    const zz = await sleepFrames(v.species, w, colors);   // 睡覺圖（平常藏著，睡著才換上）
    if (zz) { const d = document.createElement('div'); d.className = 'sleepimg'; Object.assign(d.style, { left: zz.left + 'px', top: zz.top + 'px', width: zz.w + 'px' });
      d.append(cloneCanvas(zz.img, '')); body.append(d); el.classList.add('has-sleep'); }
    const ff = await frontFrames(v.species, w, colors);   // 正面圖（虎皮正面、歪頭兩種；玄鳳 45 度一種，平常藏著）
    if (ff) { const d = document.createElement('div'); d.className = 'frontimg'; Object.assign(d.style, { left: ff.left + 'px', top: ff.top + 'px', width: ff.w + 'px' });
      ff.views.forEach((f, i) => { const vw = document.createElement('div'); vw.className = 'fv' + i; vw.append(cloneCanvas(f.open, 'f-open'), cloneCanvas(f.closed, 'f-closed')); d.append(vw); });
      body.append(d); b.front = true; b.frontN = ff.views.length; }
    const sn = await snuggleFrames(v.species, w, colors);   // 愛情鳥貼貼圖（三種眼睛）＋站姿笑眼（平常藏著）
    if (sn) { const d = document.createElement('div'); d.className = 'snugimg'; Object.assign(d.style, { left: sn.left + 'px', top: sn.top + 'px', width: sn.w + 'px' });
      for (const k of ['smile', 'open', 'sleep']) d.append(cloneCanvas(sn.eyes[k], 'sn-' + k));
      body.append(d, cloneCanvas(fr.smile, 'smile')); b.snug = true; b.reach = sn.reach; }
    await equip(b);
    if (SLEEP_ALL || (SUN_SLEEP && b.lie)) { b.stayAsleep = true; if (b.mode === 'stand') fallAsleep(b); }
    if (FRONT_ALL && b.front && b.mode === 'stand') lookFront(b, 1e9);
    if (HANG_ALL && b.p.play === 'swing') { b.mode = 'hang'; layoutBird(b); }
  } catch (e) { toast(e.message); }
}
// 某件家具才用得到的圖，站上去才載：鞦韆的倒掛（小太陽）、蛋糕屋頂的仰躺（金太陽，只有那裡夠平）
async function equip(b) {
  const p = b.p;
  if (p.play === 'swing' && !b.hangReady) {
    b.hangReady = true; const hg = await hangFrames(b.species, b.w, b.colors);
    if (hg) { const d = document.createElement('div'); d.className = 'hangimg'; Object.assign(d.style, { left: hg.left + 'px', top: hg.top + 'px', width: hg.w + 'px', transformOrigin: hg.origin });
      d.append(cloneCanvas(hg.open, 'h-open'), cloneCanvas(hg.closed, 'h-closed')); b.el.querySelector('.body').append(d); b.el.classList.add('has-hang'); }
  }
  if (b.species === 'sun' && p.id === 'cupcake' && p.walk && p.walk.length > LIE_AT && !b.lie) {
    const lie = await lieEl(b, b.colors); if (b.p !== p || b.lie) return;   // 等圖的時候飛走了
    b.lie = lie; lie.hidden = true; lie.style.zIndex = b.wrap.style.zIndex; b.sc.box.append(lie);
  }
}
async function wings(b) {   // 飛行的兩格圖（第一次飛才載）
  if (b.wings) return; b.wings = true;
  const f = await flyFrames(b.species, b.w, b.colors).catch(() => null); if (f) b.el.append(flyEl(f, b.w, b.species));
}
// 飛到 visitor v 說的地方。畫面看不到的時候直接換過去
async function birdGo(b, v) {
  const at = () => { const s = getComputedStyle(b.el); return [parseFloat(s.left), parseFloat(s.top)]; };
  const show = b.ratio && b.sc.seen() && !document.hidden, from = show && at();
  birdEls.delete(b.uid); b.uid = v.uid; b.el.dataset.vuid = v.uid; birdEls.set(v.uid, b);
  standAt(b, pointOf(b.sc, v), spotKey(b.sc, v)); equip(b).catch(() => {});
  if (!show) { b.wrap.classList.remove('carried'); if (b.ratio) layoutBird(b); return; }
  const mode = b.mode; b.mode = 'stand'; layoutBird(b);   // 飛的時候先當成站姿（窩裡、水裡的位置落地才換）
  const to = [parseFloat(b.el.style.left), parseFloat(b.el.style.top)], d = Math.hypot(to[0] - from[0], to[1] - from[1]), ms = Math.min(1500, 480 + d * 1.7);
  b.walking = true; b.wrap.classList.add('aloft'); b.faceR = to[0] > from[0]; layoutBird(b);   // 朝要飛去的方向，落地再轉回原本的
  b.el.style.left = from[0] + 'px'; b.el.style.top = from[1] + 'px';
  const g = b.gen; await wings(b); if (b.gen !== g) return;
  void b.el.offsetWidth; b.el.classList.add('flying');
  b.el.style.transition = `left ${ms}ms ease-in-out, top ${ms}ms cubic-bezier(.35, -.5, .6, 1)`;
  b.el.style.left = to[0] + 'px'; b.el.style.top = to[1] + 'px';
  later(b, () => { b.wrap.classList.remove('carried', 'aloft'); b.el.classList.remove('flying'); b.el.style.transition = ''; b.faceR = null; b.mode = mode; b.walking = false; layoutBird(b); flash(b.el, 'hop', 640); dipShelf(b, 200); b.nextAct = performance.now() + 2500 + Math.random() * 4000; }, ms + 30);
}
// 離開這個場景（到外面去、回船上、送走）：往上飛走
async function flyOff(b) {
  birdEls.delete(b.uid);
  const gone = () => { b.wrap.remove(); if (b.lie) b.lie.remove(); };
  if (!b.ratio || !b.sc.seen() || document.hidden) return gone();
  const [x, y] = [parseFloat(getComputedStyle(b.el).left), parseFloat(getComputedStyle(b.el).top)];
  standAt(b, b.p, b.key); b.walking = true; b.faceR = Math.random() < .5; layoutBird(b); b.el.style.left = x + 'px'; b.el.style.top = y + 'px'; b.wrap.classList.add('aloft');
  await wings(b); void b.el.offsetWidth; b.el.classList.add('flying');
  b.el.style.transition = 'left .9s ease-in, top .9s ease-in, opacity .35s .55s';
  b.el.style.left = x + (b.faceR ? 190 : -190) + 'px'; b.el.style.top = y - 260 + 'px'; b.el.style.opacity = 0;
  setTimeout(gone, 950);
}
// 依 mode 擺鳥：
//   stand 腳踩在點上（爬梯子時點換成目前那一格）；hang 倒掛（腳抓橫桿下緣，上下翻；有倒掛圖的鳥換成倒掛圖）；
//   nest 眼睛放在門洞裡、只露在門洞形狀裡；bath 身體沉進水裡，水面以下不畫
function layoutBird(b) {
  const { el, p, A, w } = b, h = w * b.ratio;
  el.classList.toggle('in-nest', b.mode === 'nest'); el.classList.toggle('hang', b.mode === 'hang');
  el.classList.toggle('face-r', b.mode !== 'nest' && !!(b.faceR ?? p.faceR));
  if (b.mode === 'nest') {
    const xs = p.nest.map(q => q[0]), ys = p.nest.map(q => q[1]), N = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    const ex = A.eye.x / 1536, ey = A.eye.y / (1536 * b.ratio);   // 鳥圖都是 1536 寬
    const left = (N.x0 + N.x1) / 2 - w * ex, H = N.y1 - N.y0, above = (A.eye.y - A.headTop) / 1536 * w * .9;   // 眼睛到頭頂（冠羽）多高
    const top = N.y0 + Math.min(.85 * H, Math.max(.45 * H, above)) - h * ey;   // 頭頂貼近門洞上緣，小鳥不會沉太深
    el.style.left = left + 'px'; el.style.top = top + 'px';
    el.style.clipPath = 'polygon(' + p.nest.map(([x, y]) => (x - left).toFixed(1) + 'px ' + (y - top).toFixed(1) + 'px').join(',') + ')';   // 只露在門洞裡
    return;
  }
  const [x, y] = b.mode === 'hang' ? [p.x, p.hangY] : p.rungs ? p.rungs[b.rung] : p.walk ? p.walk[b.walkI] : [p.x, p.y];
  const sink = SINK.has(b.mode) ? h * .12 : 0;   // 泡在水裡、窩在吊床裡：往下沉一點
  const top = y + sink - h * A.foot.y;
  el.style.left = (x - w * A.foot.x + (b.nudge || 0)) + 'px'; el.style.top = top + 'px';   // nudge＝貼貼時往旁邊挪一點
  el.style.clipPath = SINK.has(b.mode) ? `inset(0 0 ${(top + h - y).toFixed(1)}px 0)` : '';
}
const flash = (el, cls, ms) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); };
// 小特效：種子殼、水花、音符，從 (x,y) 往外飛
function spawn(b, x, y, cls, n, spread = 22) {
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i'); s.className = 'fx ' + cls;
    s.style.left = x + 'px'; s.style.top = y + 'px';
    s.style.setProperty('--dx', ((Math.random() - .5) * 2 * spread).toFixed(0) + 'px');
    s.style.setProperty('--dy', (-8 - Math.random() * spread).toFixed(0) + 'px');
    s.style.animationDelay = (i * 60) + 'ms';
    if (cls === 'fx-note') s.textContent = '♪';
    b.sc.box.append(s); setTimeout(() => s.remove(), 1200 + i * 60);
  }
}
// 門口站棍 → 鑽進窩：先往門口跳、淡出，再從墊料裡冒出頭
function intoNest(b) {
  flash(b.el, 'hop', 640);
  later(b, () => { b.el.classList.add('gone-out'); }, 380);
  later(b, () => { b.el.classList.remove('gone-out'); b.mode = 'nest'; layoutBird(b); flash(b.el, 'nest-in', 700); }, 700);
}
// 窩裡 → 出來站棍：頭縮回去，再跳出來
function outOfNest(b) {
  b.el.classList.add('nest-out');
  later(b, () => { b.el.classList.remove('nest-out', 'sleep'); b.mode = 'stand'; layoutBird(b); flash(b.el, 'arrive', 600); }, 450);
}
// 鞦韆：家具和鳥一起從掛勾晃，晃到鈴鐺冒音符
function swingIt(b) {
  const fe = b.sc.furn(b.p.fuid);
  if (fe) flash(fe, 'swinging', 2600);
  flash(b.wrap, 'swinging', 2600);
  if (b.p.bell) later(b, () => spawn(b, b.p.bell[0], b.p.bell[1] - 6, 'fx-note', 2, 16), 350);
}
// 低頭吃：頭往前點兩下，種子殼從碗裡飛出來
function peck(b) {
  if (b.p.seeds && !SINK.has(b.mode)) { b.faceR = b.p.seeds[0] > b.p.x; layoutBird(b); }   // 先轉向食物再吃（不然轉身後會背對碗吃空氣）
  flash(b.el, 'peck', 900);
  if (b.p.seeds) later(b, () => spawn(b, b.p.seeds[0], b.p.seeds[1], 'fx-seed', 3, 18), 280);
}
// 洗澡：在水裡左右甩、蓬起來，水花往外噴
function splash(b) {
  flash(b.el, 'splash', 1200);
  spawn(b, b.p.x, b.p.y - 4, 'fx-drop', 7, 30);
}
// 每個玩法下一步做什麼（r＝0～1 隨機）；回傳 false＝這次不玩，照一般的跳、轉身
const PLAY = {
  nest(b, r) {
    if (b.mode === 'stand') { if (r < .4) intoNest(b); else return false; }
    else if (b.el.classList.contains('sleep')) { if (r < .5) { b.el.classList.remove('sleep'); flash(b.el, 'peek', 1400); } }
    else if (r < .3) outOfNest(b);
    else if (r < .6) b.el.classList.add('sleep');
    else flash(b.el, 'peek', 1400);
  },
  swing(b, r) {
    if (b.mode === 'hang') { if (r < .45 && !HANG_ALL) { b.mode = 'stand'; layoutBird(b); flash(b.el, 'arrive', 600); } else swingIt(b); return; }
    if (r < .45) swingIt(b);
    else if (r < .65) { b.mode = 'hang'; layoutBird(b); swingIt(b); }
    else return false;
  },
  climb(b) {   // 一格一格往上爬（往右上；梯子翻轉就往左上），到頂跳回最下面
    const last = b.p.rungs.length - 1, up = !b.p.flip;
    if (b.rung > 0) { b.rung--; b.faceR = up; } else { b.rung = last; b.faceR = !up; }
    b.el.classList.add('climbing'); flash(b.el, 'hop', 640); layoutBird(b);
    later(b, () => b.el.classList.remove('climbing'), 700);
  },
  eat(b, r) { if (r < .6) peck(b); else return false; },
  bath(b, r) { if (r < .55) splash(b); else if (r < .8) peck(b); else return false; },
  sit(b, r) { if (r < .35) b.el.classList.toggle('sleep'); else if (r < .6) peck(b); else return false; },   // 12-19 吊床：打瞌睡、整理羽毛
};
// 沿著家具上的路走幾步（一步一步、面向走的方向；leap 那段用跳的）
function walkAlong(b) {
  const n = b.p.walk.length, to = Math.floor(Math.random() * n);
  if (to === b.walkI) return false;
  b.walking = true;
  const step = () => {
    if (!b.el.isConnected || b.walkI === to) { b.walking = false; b.el.classList.remove('walking', 'leaping'); return; }
    const next = b.walkI + Math.sign(to - b.walkI), leap = b.p.leap && b.p.leap.includes(b.walkI) && b.p.leap.includes(next);
    b.faceR = b.p.walk[next][0] > b.p.walk[b.walkI][0];
    b.el.classList.toggle('leaping', leap); b.el.classList.add('walking');
    b.walkI = next; layoutBird(b);
    if (leap) flash(b.el, 'hop', 640); else flash(b.el, 'step', 420);
    later(b, step, leap ? 700 : 460);
  };
  step();
}
// ---------- 凱克的怪動作（12-11 使用者：踢正步、頭貼地滑行） ----------
// 路徑上一段連續、不用跳的範圍（滑行不能滑過要跳的地方）
function flatRange(b) {
  const n = b.p.walk.length, cut = i => b.p.leap && b.p.leap.includes(i) && b.p.leap.includes(i + 1);
  let lo = b.walkI, hi = b.walkI;
  while (lo > 0 && !cut(lo - 1)) lo--;
  while (hi < n - 1 && !cut(hi)) hi++;
  return [lo, hi];
}
// 沿路走到 to（每一步呼叫 onStep，走完呼叫 done）；沒有路就原地做 n 下
function stepTo(b, to, ms, onStep, done) {
  const go = () => {
    if (!b.el.isConnected || b.walkI === to) { done(); return; }
    const next = b.walkI + Math.sign(to - b.walkI);
    b.faceR = b.p.walk[next][0] > b.p.walk[b.walkI][0];
    b.walkI = next; layoutBird(b); onStep();
    later(b, go, ms);
  };
  go();
}
// 踢正步：腳打直、一步一頓地走，身體前後點頭（沒路可走就原地踏 4 步）
function march(b) {
  b.walking = true; b.el.classList.add('marching');
  const end = () => { b.el.classList.remove('marching', 'walking'); b.walking = false; };
  const stomp = () => flash(b.el, 'stomp', 300);
  if (!b.p.walk) { for (let i = 1; i <= 4; i++) later(b, stomp, i * 320); later(b, end, 1600); return; }
  const [lo, hi] = flatRange(b), to = b.walkI - lo > hi - b.walkI ? lo : hi;   // 往比較遠的那頭走
  b.el.classList.add('walking');
  stepTo(b, to, 330, stomp, () => later(b, end, 200));
}
// 滑行圖很長：在圓弧的屋頂上要跟著坡度斜，頭和腳才都貼著（12-11 使用者：蛋糕上滑行時腳沒踩到）。
// 算頭那一端（腳往前 head 像素）在路上的高度，整張圖以腳為中心轉過去；路的兩端外面照最後一段的坡度延伸
function surfTilt(b, lo, hi) {
  if (!b.p.walk) return 0;
  const pts = b.p.walk.slice(lo, hi + 1), [fx, fy] = b.p.walk[b.walkI], d = b.surfHead * (b.faceR ? 1 : -1), hx = fx + d;
  const yAt = x => { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      if ((x - x0) * (x - x1) <= 0 && x0 !== x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
    const [a, c] = x < pts[0][0] ? [pts[0], pts[1]] : [pts[pts.length - 2], pts[pts.length - 1]];
    return !c || a[0] === c[0] ? fy : a[1] + (c[1] - a[1]) * (x - a[0]) / (c[0] - a[0]); };
  return Math.max(-12, Math.min(12, -Math.atan((yAt(hx) - fy) / Math.abs(d)) * 180 / Math.PI));   // 最多斜 12 度，再斜看起來像摔下去
}
// 能不能滑：沒有路（原地蹭）或路夠平（每段坡度都在 20 度內）才滑；蛋糕屋頂那種圓弧只踢正步
function canSurf(b) {
  if (!b.p.walk) return true;
  const [lo, hi] = flatRange(b); if (hi === lo) return true;
  for (let i = lo; i < hi; i++) { const [x0, y0] = b.p.walk[i], [x1, y1] = b.p.walk[i + 1]; if (Math.abs(y1 - y0) > Math.abs(x1 - x0) * .36) return false; }
  return true;
}
// 頭貼地滑行：換成滑行圖，沿路滑過去，滑的時候偶爾瞇眼；沒路就原地蹭一下
function surf(b) {
  b.walking = true;
  const [lo, hi] = b.p.walk ? flatRange(b) : [0, 0], to = !b.p.walk ? b.walkI : b.walkI - lo > hi - b.walkI ? lo : hi;
  b.el.classList.add('surfing', 'walking');
  const tilt = () => b.el.style.setProperty('--tilt', surfTilt(b, lo, hi).toFixed(1) + 'deg'); tilt();
  const g = b.gen, happy = setInterval(() => b.gen === g ? b.el.classList.toggle('happy', Math.random() < .35) : clearInterval(happy), 450);
  const end = () => { clearInterval(happy); b.el.classList.remove('surfing', 'walking', 'happy'); b.walking = false; flash(b.el, 'hop', 640); };
  if (!b.p.walk || to === b.walkI) { later(b, end, 1600); return; }
  later(b, () => stepTo(b, to, 380, tilt, () => later(b, end, 500)), 350);   // 先趴下再滑
}
const QUIRKS = { march, surf };
// ---------- 愛情鳥貼貼（12-12 使用者） ----------
// 兩隻小鸚／牡丹站在同一件家具、都站著沒事：偶爾一起走到靠近的那頭靠在一起，過 8～15 秒分開。三種：
//   兩隻都貼（臉頰貼臉頰）；一隻貼、一隻被貼（被貼的面向牠，或背對讓牠靠在背上）。每隻的眼睛隨機：笑眼、張開、閉著。
// 貼貼圖臉朝左；兩隻要隔多遠照圖量（原圖像素）：都貼＝兩邊臉頰各疊 45；面向＝臉頰再往外 195；背對＝245
const EYES = ['smile', 'open', 'sleep'], pickEye = () => EYES[Math.floor(Math.random() * 3)];
function snugPartner(b) {
  for (const o of birdEls.values()) if (o !== b && o.snug && o.ratio && b.p.fuid != null && o.p.fuid === b.p.fuid && o.p.walk && o.mode === 'stand' && !o.walking && !o.el.classList.contains('sleep')) return o;
  return null;
}
function snuggle(b) {
  const o = b.p.walk && snugPartner(b); if (!o) return false;
  const [L, R] = b.p.walk[b.walkI][0] < o.p.walk[o.walkI][0] ? [b, o] : [o, b];
  const inner = (q, toR) => q.p.walk.reduce((best, pt, i) => (toR ? pt[0] > q.p.walk[best][0] : pt[0] < q.p.walk[best][0]) ? i : best, 0);   // 靠對方那一頭
  const kind = Math.random() < .4 ? 'both' : 'one', hugger = Math.random() < .5 ? L : R, away = Math.random() < .5;
  L.walking = R.walking = true;
  let n = 2;
  for (const q of [L, R]) later(q, () => { if (n > 0) q.walking = false; }, 6000);   // 對方走到一半飛走了：不等了
  const arrive = () => { if (--n) return;
    const k = (L.w + R.w) / 2 / 1536, xL = L.p.walk[L.walkI][0], xR = R.p.walk[R.walkI][0], mid = (xL + xR) / 2;
    const D = kind === 'both' ? L.reach + R.reach - 90 * k : hugger.reach + (away ? 245 : 195) * k;
    L.nudge = mid - D / 2 - xL; R.nudge = mid + D / 2 - xR;
    for (const q of [L, R]) {
      const isHug = kind === 'both' || q === hugger, toward = isHug || !away;   // 被貼的背對：臉朝外
      q.faceR = q === L ? toward : !toward;
      q.el.dataset.eye = pickEye(); q.el.classList.add(isHug ? 'snug' : 'hugged');
      layoutBird(q); flash(q.el, 'step', 420);
    }
    const ms = 8000 + Math.random() * 7000;
    for (const q of [L, R]) later(q, () => { q.el.classList.remove('snug', 'hugged'); q.nudge = 0; layoutBird(q); flash(q.el, 'hop', 640); q.walking = false; }, ms);
  };
  for (const [q, toR] of [[L, true], [R, false]]) { q.el.classList.add('walking'); stepTo(q, inner(q, toR), 460, () => flash(q.el, 'step', 420), () => { q.el.classList.remove('walking'); arrive(); }); }
  return true;
}
function cloneCanvas(src, cls) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.className = cls; c._re = src._re; return c; }   // _re：放大時重畫用

// 畫面上的鳥跟著核心走：新來的飛進來、離開的飛走、換地方的飛過去。正在走路、貼貼、睡覺的等牠做完再飛（now＝不等，玩家自己放的）
const busy = b => b.walking || b.el.classList.contains('sleep');
function syncBirds(fresh, noWait) {
  for (const sc of Object.values(SC)) {
    const here = new Map(sc.birds().map(v => [v.birdUid, v])), move = [];
    for (const b of [...birdEls.values()].filter(b => b.sc === sc)) { const v = here.get(b.birdUid); if (!v) { flyOff(b); continue; } here.delete(b.birdUid); if (v.uid !== b.uid) move.push([b, v]); }
    const wait = ([b]) => sc.seen() && !noWait && busy(b), want = new Set([...here.values(), ...move.filter(x => !wait(x)).map(x => x[1])].map(v => spotKey(sc, v)));
    for (const x of move) if (!wait(x) || (x[0].key && want.has(x[0].key))) birdGo(...x);   // 有人要來牠站的位子，就不等了
    for (const v of here.values()) addBird(sc, v, fresh && sc.seen());
  }
}

// ---------- 摸鳥、帶鳥（12-16 使用者） ----------
// 點一下：有正面／45 度圖的鳥（虎皮、玄鳳、金太陽）轉過來看你，有時啾一聲；其他的鳥跳一下、啾一聲；睡著的會醒
// 長按：鳥跳到手指上跟著走，空著的家具位子出現圈圈；在圈圈上放開就坐上去，其他地方放開就飛回原處
const CHIRPS = ['啾！', '啾啾', '啾？'];
function chirp(b, text) {
  const s = document.createElement('i'); s.className = 'fx fx-chirp'; s.textContent = text || CHIRPS[Math.floor(Math.random() * CHIRPS.length)];
  s.style.left = (parseFloat(b.el.style.left) + b.w / 2) + 'px'; s.style.top = (parseFloat(b.el.style.top) + b.A.headTop / 1536 * b.w - 4) + 'px';
  s.style.setProperty('--dx', '0px'); s.style.setProperty('--dy', '-14px');
  b.sc.box.append(s); setTimeout(() => s.remove(), 1000);
}
function pokeBird(b) {
  freeAct('pet');
  if (b.el.classList.contains('sleep')) { if (!b.stayAsleep) wakeUp(b); return; }
  if (b.front && b.mode === 'stand' && !b.walking) { lookFront(b, 2600); if (Math.random() < .5) setTimeout(() => chirp(b), 300); return; }
  if (!b.walking) flash(b.el, 'hop', 640);
  chirp(b);
}
// 空著、這隻鳥站得上去的家具位子
const freeSpots = b => G.openSpots(state, b.sc.key, b.species).map(o => { const p = perchOf(b.sc.item(o.at), o.spot); return p && { at: o.at, k: o.spot, x: p.x, y: p.y }; }).filter(Boolean);
let press = null, carry = null, onBird = false;   // onBird＝這次按下去的是鳥
const LONG_PRESS = 420;
for (const { tap: box } of Object.values(SC)) {
  box.addEventListener('pointerdown', e => {
    const el = pick(e)?.closest('.bird'); onBird = !!el; if (!el || arranging || carry || snapping) return;
    const b = birdEls.get(+el.dataset.vuid); if (!b || !b.ratio || b.wrap.classList.contains('aloft')) return;
    press = { b, sx: e.clientX, sy: e.clientY };
    press.timer = setTimeout(() => { press = null; startCarry(b, e); }, LONG_PRESS);
  });
  box.addEventListener('contextmenu', e => { if (pick(e)?.closest('.bird')) e.preventDefault(); });   // 手機長按不要跳出選單
  box.addEventListener('click', e => { if (e.detail && onBird) e.stopImmediatePropagation(); }, true);   // 按下去的是鳥：放開時不要連底下的家具一起點（帶到家具上放開也是）。detail 0＝程式點的
}
addEventListener('pointermove', e => {
  if (press && Math.hypot(e.clientX - press.sx, e.clientY - press.sy) > 8) { clearTimeout(press.timer); press = null; }   // 手指在滑房間，不是要摸鳥
  if (carry) moveCarry(e);
});
addEventListener('pointerup', e => {
  if (press) { clearTimeout(press.timer); const b = press.b; press = null; pokeBird(b); }
  if (carry) endCarry(e);
});
addEventListener('pointercancel', () => { if (press) { clearTimeout(press.timer); press = null; } if (carry) endCarry(null); });
addEventListener('dragstart', e => e.preventDefault());   // 不要變成瀏覽器的「拖圖片」：會把帶鳥、拖家具中斷
addEventListener('touchmove', e => { if (carry) e.preventDefault(); }, { passive: false });   // 帶著鳥的時候房間不要跟著滑
function startCarry(b, e) {
  if (!birdEls.has(b.uid) || !b.sc.seen() || arranging || !(b.sc === SC.out ? G.isOpen(state, 'outdoor') : G.storyAt(state, 'seat'))) return pokeBird(b);
  if (b.el.classList.contains('sleep')) wakeUp(b);
  standAt(b, b.p, b.key); b.walking = true; b.mode = 'stand'; layoutBird(b);
  carry = { b, spots: freeSpots(b), at: null, x: 0, y: 0 };
  carry.rings = carry.spots.map(s => { const r = document.createElement('i'); r.className = 'perch-ring'; r.style.left = s.x + 'px'; r.style.top = s.y + 'px'; b.sc.box.append(r); return r; });
  b.wrap.classList.add('carried');
  moveCarry(e); flash(b.el, 'hop', 640); wings(b);
}
function moveCarry(e, c = carry) {
  const b = c.b, [x, y] = b.sc.point(e), h = b.w * b.ratio;
  c.x = x; c.y = y - 12;   // 腳踩在手指上面一點，手指才不會蓋住鳥
  b.el.style.left = (c.x - b.w * b.A.foot.x) + 'px'; b.el.style.top = (c.y - h * b.A.foot.y) + 'px';
  let best = null, bd = b.sc.near;
  c.spots.forEach((s, i) => { const d = Math.hypot(s.x - c.x, s.y - c.y); if (d < bd) { bd = d; best = i; } });
  c.at = best; c.rings.forEach((r, i) => r.classList.toggle('on', i === best));
}
// 放開：在圈圈上就停過去（房間＝留在房間、戶外＝先在那裡玩），其他地方飛回原處
function endCarry(e) {
  const c = carry; carry = null; if (e) moveCarry(e, c);
  c.rings.forEach(r => r.remove());
  const b = c.b, s = c.at != null && c.spots[c.at], out = b.sc === SC.out;
  if (s) {
    const r = out ? G.seatOutdoor(state, b.birdUid, s.at, s.k, now()) : G.seatBird(state, b.birdUid, s.at, s.k, now());
    if (r.ok) { freeAct('seat'); afterSeat(); if (G.likesFurn(b.species, b.sc.item(s.at).id)) setTimeout(() => favPop(b.birdUid), 1000); return; }
    toast(r.reason);
  }
  const v = b.sc.birds().find(o => o.birdUid === b.birdUid); if (v) birdGo(b, v); else flyOff(b);
}

// 呼吸用 CSS；眨眼、跳、轉身用隨機計時（動作小樣 v4 的節奏）；有玩法的位子先看要不要玩
setInterval(() => {
  const t = performance.now();
  for (const b of birdEls.values()) {
    if (!b.ratio || !b.sc.seen()) continue;   // 圖還沒好、畫面看不到
    if (b.el.classList.contains('sleep') && b.mode !== 'nest') {   // 在家具上睡：每次有 3 成機會醒來（平均睡半分鐘左右）
      if (t > b.nextAct) { if (!b.stayAsleep && Math.random() < .3) wakeUp(b); b.nextAct = t + 5000 + Math.random() * 6000; }
      continue;
    }
    if (b.p.play && !b.walking && t > b.nextAct && PLAY[b.p.play](b, Math.random()) !== false) b.nextAct = t + 4000 + Math.random() * 5000;
    if (b.el.classList.contains('sleep')) continue;
    if (t > b.nextBlink) {
      b.el.classList.add('blink'); setTimeout(() => b.el.classList.remove('blink'), 160);
      if (Math.random() < .25) setTimeout(() => { b.el.classList.add('blink'); setTimeout(() => b.el.classList.remove('blink'), 160); }, 320);
      b.nextBlink = t + 2500 + Math.random() * 3500;
    }
    if (t > b.nextAct && !b.walking) {
      const r = Math.random();
      if (b.mode === 'stand' && !b.p.play && Math.random() < .08) fallAsleep(b);   // 偶爾打瞌睡（有玩法的位子不睡：鞦韆、梯子、窩門口、碗、水盆）
      else if (b.snug && b.mode === 'stand' && !b.p.play && (SNUG_ALL || r < .3) && snuggle(b)) {}   // 愛情鳥：同一件家具有同類就常常貼貼
      else if (b.front && b.mode === 'stand' && !b.p.play && r < .3) lookFront(b, 4000 + Math.random() * 5000);   // 虎皮、玄鳳：常常轉過來看人
      else if (b.quirks && b.mode === 'stand' && r < .35) (r < .17 || !canSurf(b) ? march : surf)(b);   // 凱克：常常踢正步或滑行
      else if (b.p.walk && b.mode === 'stand' && r < .45) walkAlong(b);
      else if (r < .7) { b.faceR = !(b.faceR ?? b.p.faceR); layoutBird(b); }
      else { flash(b.el, 'hop', 640); dipShelf(b, 480); }
      b.nextAct = t + 5000 + Math.random() * 6000;
    }
  }
}, 100);

// ---------- 羽毛（留在鳥站過的地方；1～10 一支、11～20 兩支、21 以上三支） ----------
const pileOf = n => n <= 10 ? 'f1' : n <= 20 ? 'f2' : 'f3';
function renderDrops() {
  const groups = new Map();
  for (const d of state.drops) if (dropRoom(d) === roomNo) { const k = String(d.furnitureUid), g = groups.get(k) || { n: 0, at: d.furnitureUid }; g.n += d.feathers; groups.set(k, g); }
  const box = $('drops');
  for (const el of [...box.children]) if (!el.classList.contains('gone') && !groups.has(el.dataset.spot)) el.remove();
  for (const [spot, g] of groups) {
    const at = dropSpotOf(g.at); if (!at) continue;
    let el = box.querySelector(`[data-spot="${spot}"]:not(.gone)`);
    if (!el) {
      el = document.createElement('button'); el.className = 'fdrop'; el.dataset.spot = spot; el.setAttribute('aria-label', '收羽毛');
      el.style.left = at.left + 'px'; el.style.top = at.top + 'px'; el.classList.toggle('onshelf', !!at.on);
      el.onclick = () => collect(el);
      box.append(el);
    }
    const pile = pileOf(g.n);
    if (el.dataset.pile !== pile) { el.dataset.pile = pile; el.innerHTML = `<svg class="sway" width="80" height="65" viewBox="0 0 64 52"><use href="#${pile}"/></svg>`; }
  }
  renderRoomTag();
}
function collect(el) {
  const spot = el.dataset.spot, t = now();
  let got = 0;
  for (const d of state.drops.filter(x => String(x.furnitureUid) === spot)) { const r = G.collectDrop(state, d.uid, t); if (r.ok) got += r.feathers; }
  if (!got) return;
  const p = document.createElement('div'); p.className = 'plusN'; p.textContent = '+' + got;
  p.style.left = (el.offsetLeft + 22) + 'px'; p.style.top = (el.offsetTop - 4) + 'px';
  phone.append(p); setTimeout(() => p.remove(), 900);
  el.classList.add('gone'); setTimeout(() => el.remove(), 300);
  save(); renderHud(); renderRoomTag();
}

// ---------- 點家具 → 選哪隻鳥來這裡玩（12-15；12-28 使用者改規則）----------
// 房間（seatAt＝{ out: false, id: 家具 uid }）：選了的鳥留在房間（之後會自己換家具），拿下來就自由了
// 戶外（{ out: true, id: 第幾塊空地 }）：選了的鳥先飛過來玩，過一陣子換地方
// 12-16 使用者：上半是家具本身（位子上有＋），下半選鳥；改的先記在 seatDraft，按「完成」才算，「取消」全部不算
let seatAt = null, seatI = 0, seatDraft = [], seatOrig = [], seatF = 'all';
const seatSpec = () => {
  if (!seatAt) return null;
  if (seatAt.out) {
    const i = seatAt.id, it = G.landOf(state, planetNow()).slots[i]; if (!it || !G.isOpen(state, 'outdoor')) return null;
    return { out: true, fid: it.id, who: k => G.outdoorVisitors(state).find(v => v.slot === i && v.spot === k), info: '選好的鳥會飛過來玩',
      seat: (u, k) => G.seatOutdoor(state, u, i, k, now()), off: () => {}, ok: b => G.canVisit(planetNow(), b) };
  }
  const f = state.room.furniture.find(x => x.uid === seatAt.id); if (!f) return null;
  return { fid: f.id, who: k => state.visitors.find(v => v.furnitureUid === f.uid && v.spot === k && G.stayOf(state, v.birdUid)), info: '選好的鳥會留在房間',   // 自由的鳥站的位子算空的
    seat: (u, k) => G.seatBird(state, u, f.uid, k, now()), off: u => G.freeBird(state, u, now()), ok: () => true, flip: f.flip };
};
function openSeat(at) {
  freeAct('furn');
  seatAt = at; const sp = seatSpec(); if (!sp) { seatAt = null; return; }
  const n = G.FURNITURE[sp.fid].spots ?? 1; if (!n) { seatAt = null; return toast('這是我的專屬位子啦！'); }
  seatOrig = [...Array(n).keys()].map(i => { const v = sp.who(i); return v ? v.birdUid : null; });
  seatDraft = [...seatOrig]; seatI = Math.max(0, seatDraft.indexOf(null)); seatF = 'all';
  $('seatPick').hidden = false; renderSeat();
}
// 上半：家具縮在框裡，每個位子一個圈（空的＋、有鳥就畫鳥），點圈選要放哪個位子
function seatStage(sp) {
  const st = $('seatRow'); st.innerHTML = '';
  const f0 = { id: sp.fid, x: 0, y: 0, uid: -1, flip: sp.flip }, g = geo(f0); if (!g) return;
  const r = g.rect, w = r.r - r.l, h = r.b - r.t, W = st.clientWidth || 300, H = st.clientHeight || 170;
  const k = Math.min((W - 40) / w, (H - 24) / h, 1.4), L = (W - w * k) / 2, T = (H - h * k) / 2 + 6;
  const world = document.createElement('div'); world.className = 'seat-world';
  world.style.cssText = `left:${L}px;top:${T}px;width:${w}px;height:${h}px;transform:scale(${k})`;
  const fe = furnitureEl(f0); fe.style.translate = `${-r.l}px ${-r.t}px`; world.append(fe); st.append(world);
  g.A.birds.slice(0, seatDraft.length).forEach((p, i) => {
    const x = g.A.img ? g.X(p.ix) : p.dx * g.m, y = g.A.img ? g.Y(p.iy) : p.dy;
    const u = seatDraft[i], b = u != null && state.birds.find(x => x.uid === u);
    const s = document.createElement('button'); s.className = 'seat-spot' + (i === seatI ? ' on' : '') + (b ? ' has' : '');
    s.style.left = L + (x - r.l) * k + 'px'; s.style.top = T + (y - r.t) * k + 'px';
    s.setAttribute('aria-label', b ? G.SPECIES[b.species].short : '空位子');
    const undo = b && !(sp.out && seatOrig[i] === b.uid);   // 戶外本來就在這裡玩的鳥：沒有「拿下來」（牠是自由的）
    s.innerHTML = b ? `<span class="pic"></span>${undo ? '<i class="seat-x" aria-label="拿下來">×</i>' : ''}` : '<i class="seat-plus">＋</i>';
    if (b) birdPic(s.querySelector('.pic'), b.species, 104, b.colors);
    s.onclick = e => { if (b && e.target.closest('.seat-x')) seatDraft[i] = null; seatI = i; renderSeat(); };
    st.append(s);
  });
}
// 12-16 使用者：鳥卡片只寫鳥名、在哪件家具（不在家具上就空著）；在這件家具上的角落打勾
function seatLoc(b, F) {
  if (seatDraft.includes(b.uid)) return F.name;
  if (seatOrig.includes(b.uid)) return '';
  return whereIs(b);
}
// 現在在哪裡玩：在家具上寫家具名，整理好別間之後加門牌（A-02・棚架）；戶外的加「戶外・」，跟房間同名的家具才分得出來（12-16）
function whereIs(b) {
  const v = state.visitors.find(v => v.birdUid === b.uid), f = v && state.room.furniture.find(x => x.uid === v.furnitureUid); if (v) return state.rooms.length ? (f ? '' : '在 ') + G.ROOMS[G.visitRoom(state, v)].no + (f ? '・' + G.FURNITURE[f.id].name : '') : f ? G.FURNITURE[f.id].name : '在房間';
  const o = outV(b.uid), it = o && outItem(o.slot); return !o ? '' : it ? '戶外・' + G.FURNITURE[it.id].name : '在戶外';
}
// 12-22 AI 玩家試玩：送走留在房間的鳥，羽毛越來越少也不知道為什麼 → 送之前提醒
const stayWarn = b => b.stay ? '房間掉的羽毛會變少' : '';
function renderSeat() {
  const sp = seatSpec(); if (!sp) { $('seatPick').hidden = true; seatAt = null; return; }
  const F = G.FURNITURE[sp.fid];
  $('seatName').textContent = F.name;
  $('seatInfo').textContent = sp.info;
  $('seatTake').hidden = !seatAt.out;
  seatStage(sp);
  for (const x of $('seatFilter').children) x.classList.toggle('on', x.dataset.f === seatF);
  const grid = $('seatGrid'); grid.innerHTML = '';
  const all = state.birds.filter(b => G.birdLoc(b) === 'ship');
  if (!all.length) { grid.innerHTML = '<div class="dempty">太空船上沒有鳥鳥</div>'; return; }
  const list = seatF === 'free' ? all.filter(b => !b.stay && !seatDraft.includes(b.uid)) : all;
  if (!list.length) { grid.innerHTML = '<div class="dempty">大家都留在房間</div>'; return; }
  for (const b of [...list].reverse()) {
    const fits = G.canStand(b.species, sp.fid, seatI), ok = fits && sp.ok(b), here = seatDraft.includes(b.uid);
    const fav = state.favFound[b.species] && G.likesFurn(b.species, sp.fid);   // 放上去冒過愛心才知道
    const k = podCard(b, 'tap' + (here ? ' here' : '') + (ok ? '' : ' no'));
    k.querySelector('em').textContent = seatLoc(b, F) || '\u00a0';
    if (fav) k.insertAdjacentHTML('beforeend', '<i class="seat-fav" aria-label="喜歡這裡">♥</i>');
    k.onclick = () => {
      if (!fits) return toast('位子太小，牠站不上去啦'); if (!ok) return toast(...G.visitNo(planetNow()));
      const at = seatDraft.indexOf(b.uid);
      if (at === seatI) seatDraft[seatI] = null;   // 再點一次＝拿下來
      else { if (at >= 0) seatDraft[at] = null; seatDraft[seatI] = b.uid; const nx = seatDraft.indexOf(null); if (nx >= 0) seatI = nx; }
      renderSeat();
    };
    grid.append(k);
  }
}
function afterSeat() { save(); syncBirds(true, true); renderDrops(); renderPlanet(); renderHud(); }
const closeSeat = () => { $('seatPick').hidden = true; seatAt = null; };
for (const x of $('seatFilter').children) x.onclick = () => { seatF = x.dataset.f; renderSeat(); };
$('seatCancel').onclick = closeSeat;
$('seatClose').onclick = () => {   // 完成：拿下來的放牠自由，新選的飛過來
  const sp = seatSpec(); if (!sp) return closeSeat();
  let n = 0, err = '';
  for (const u of seatOrig) if (u != null && !seatDraft.includes(u)) { sp.off(u); n++; }
  seatDraft.forEach((u, i) => { if (u != null && seatOrig[i] !== u) { const r = sp.seat(u, i); if (r.ok) n++; else err = r.reason; } });
  closeSeat(); if (n) { afterSeat(); freeAct('seat'); } if (err) toast(err);
  const loves = seatDraft.filter((u, i) => u != null && seatOrig[i] !== u && G.likesFurn((state.birds.find(b => b.uid === u) || {}).species, sp.fid));
  if (loves.length) setTimeout(() => loves.forEach(favPop), 1700);   // 等鳥飛到家具上
};
// 12-16 使用者：鳥坐上喜歡的家具，頭上冒愛心；冒過的品種才記下來（選位子卡片的愛心、圖鑑「喜歡」）
function favPop(u) {
  const b = state.birds.find(x => x.uid === u), e = birdOf(u); if (!b || !e || !e.sc.seen()) return;
  const r = e.el.getBoundingClientRect(); if (!r.width) return; const x = r.left + r.width / 2, y = r.top + 6;
  popAt('fav-pop', '♥', x, y, 1800);
  if (!state.favFound[b.species]) { state.favFound[b.species] = 1; save(); }
  favTalk(b);
}
// 12-24 使用者：第一次把鳥放到喜歡的家具上，聊一下（玩得更開心、來找大家喜歡什麼）；開場教學還沒完、正在演別的劇情，就等下一次冒愛心
const FAV_TALK = (n, t) => [['me', `咦，${n}頭上冒出愛心了。`], ['ai', `${n}好像很喜歡這種${t}耶！\n在喜歡的家具上，玩得更開心了。`],
  ['me', '那其他鳥鳥，喜歡什麼家具呢？'], ['ai', '我們來找找看吧！\n找到了，我幫你記在圖鑑裡。']];
const storyShown = () => [...ST.layer.children].some(e => !e.matches('.fav-pop, .st-pop'));   // 愛心、心裡話這種冒一下的字不算
async function favTalk(b) {
  if (state.story.favTalk || state.story.step !== 'free' || storyBusy || storyShown()) return;
  storyBusy = true;
  try { await ST.wait(1100); if (storyShown()) return;
    state.story.favTalk = 1; save();
    await ST.talk(FAV_TALK(callName(b), G.FURN_TYPES[G.SPECIES[b.species].favType].name));
  } finally { storyBusy = false; }
}
$('seatTake').onclick = () => {   // 戶外：收回家具（旁邊的特產直接收，上面的鳥自己換地方）
  if (!seatAt || !seatAt.out) return;
  const r = G.clearSlot(state, seatAt.id, now()); if (!r.ok) return r.reason && toast(r.reason);
  const pl = planetNow(); closeSeat(); afterSeat();
  toast('收回囉！', r.goods && `獲得${G.goodsName(pl)}×${r.goods}` + (r.seeds ? `、${G.seedName(pl)}×${r.seeds}` : '') + '！', r.plan && birdPlanMsg());
};
$('play').addEventListener('click', e => { if (arranging || !G.storyAt(state, 'seat')) return; const el = pick(e); if (el && el.matches('[data-uid]')) openSeat({ out: false, id: Number(el.dataset.uid) }); });

// ---------- 上方羽毛數、食物剩多久 ----------
function fmtLeft(ms) { const m = Math.ceil(ms / 60000); return m >= 60 ? Math.floor(m / 60) + 'h' : m + 'm'; }
function renderHud() {
  $('feathers').textContent = state.feathers.toLocaleString(); renderMonitor();
  const t = now(), foods = G.activeFoods(state, t);
  let best = null;
  for (const f of foods) { const left = f.placedAt + G.FOODS[f.id].lasts - t; if (!best || left > best.left) best = { left, total: G.FOODS[f.id].lasts }; }
  const pct = best ? Math.max(3, best.left / best.total * 100) : 0;
  $('foodRing').style.background = `conic-gradient(var(--mint-d) 0 ${pct}%, ${best ? '#e3e0f3' : '#fde3ea'} ${pct}% 100%)`;
  $('foodLeft').textContent = best ? fmtLeft(best.left) : '食物';
  renderRate();
}

// ---------- 產出速度：點了展開加成清單（照加成種類列，0 的不列）----------
// 12-28 使用者：果實不放在上面了，「要看產出速度點羽毛一起顯示就好」→ 哪一頁點羽毛都一樣：羽毛一段、停靠星球的果實一段。太空站的在大廳左上
const FEATHER_S = '<svg viewBox="0 0 16 16"><use href="#feather" width="16" height="16" fill="#e4ddf0"/></svg>';
const RATE_BIRD = '<svg viewBox="0 0 24 24"><circle cx="8" cy="9" r="4"/><ellipse cx="12" cy="15" rx="7" ry="5.5"/><path d="M3.5 9l-2.5 1 2.5 1z"/></svg>';   // 跟太空站數鳥的圖案一樣
const RATE_HEART = '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="#f7a8bb"/></svg>';
let rateOpen = null;   // 'top'＝上面的羽毛、'station'＝太空站
function rateRow(r, food, w) {
  const [label, ic] = { seat: [w === 'out' ? '外面的鳥' : '房間的鳥', RATE_BIRD], live: ['住在這裡', RATE_BIRD], fav: ['喜歡的家具', RATE_HEART], food: ['喜歡的食物', food ? matIcon(food) : ''], rare: ['★★ 以上', '★★'], fluff: ['羽毛蓬蓬', matIcon('snow')] }[r.k];
  return `<div class="rate-row"><span class="ri">${ic}</span><span class="rn">${label}<small>${r.n} 隻</small></span><b>${r.k === 'seat' || r.k === 'live' ? r.plus : '+' + r.plus}</b></div>`;
}
function rateSec(w) {   // w：room 房間的羽毛、out 戶外的果實、station 太空站的羽毛
  const out = w === 'out', pl = planetNow(), r = G.dropRates(state, w, now()), name = out ? G.goodsName(pl) + '×' + (state.goods[pl] || 0) : '羽毛';
  const full = w === 'room' ? G.feathersOut(state) >= G.placeCap(r.total) : out && G.goodsOut(state, pl) >= G.placeCap(r.total);
  const none = w === 'station' ? '還沒有鳥住在這裡' : w === 'room' ? '把鳥放到房間的家具上，就會開始掉羽毛' : nobodyOut() || '自由活動的鳥，會自己出來玩';
  const notes = r.rows.length ? [full && (out ? G.goodsName(pl) : '羽毛') + '堆滿了，收起來才會再掉', out && cantOut() && G.visitRule(pl)] : [none];
  return `<section><h5><span class="ri">${out ? matIcon(pl) : FEATHER_S}</span>${name}<b>${r.total}<small>/時</small></b></h5>` + r.rows.map(x => rateRow(x, r.food, w)).join('') + notes.filter(Boolean).map(x => `<p>${x}</p>`).join('') + '</section>';
}
function renderRate() {
  $('rateSb').innerHTML = FEATHER_S + `<b>${G.dropRates(state, 'station', now()).total}</b><small>/時</small>`;
  for (const [k, el, box] of [['top', $('fPill'), $('ratePop')], ['station', $('rateSb'), $('rateSb').parentNode]]) {
    let card = box.querySelector('.rate-card'); const on = rateOpen === k;
    el.classList.toggle('open', on);
    if (!on) { if (card) card.remove(); continue; }
    if (!card) { card = document.createElement('div'); card.className = 'rate-card'; box.append(card); }
    card.innerHTML = k === 'station' ? rateSec('station') : rateSec('room') + (G.isOpen(state, 'outdoor') && state.docked ? rateSec('out') : '');   // 航行中鳥都在船上，沒有果實
  }
}
const rateTap = k => e => { if (e.target.closest('.plus') || (k === 'top' && !G.isOpen(state, 'edit'))) return; e.stopPropagation(); rateOpen = rateOpen === k ? null : k; renderRate(); };
$('fPill').onclick = rateTap('top'); $('rateSb').onclick = rateTap('station');
document.addEventListener('click', e => { if (rateOpen && !e.target.closest('.pill-col, #fPill, .rate-pop')) { rateOpen = null; renderRate(); } }, true);

// ---------- 12-17 房間的食物（使用者）：一次一種、可以提早換；沒放＝滋養丸。食物之後可能 50 種 → 跟加料同一種跳窗 ----------
let rfSel = null;
const rfLikers = k => state.visitors.filter(v => G.likesFood(v.species, k));
const rfCur = () => G.foodAt(state, now()) || G.BASIC_FOOD;
const rfWhy = k => { const F = G.FOODS[k];
  if (F.goods && (state.goods[k] || 0) < F.goods) return '沒有' + F.name + '了';
  return state.feathers < F.price ? '羽毛不夠' : ''; };
function renderRoomFood() {
  const cur = rfCur();
  const cell = k => { const F = G.FOODS[k], n = F.basic ? '∞' : F.goods ? (state.goods[k] || 0) : `<svg width="10" height="10"><use href="#feather" width="10" height="10" fill="#e4ddf0"/></svg>${F.price}`;
    return `<button class="gene${rfWhy(k) ? ' out' : ''}" data-k="${k}"><span class="ic">${matIcon(k, true)}</span>${F.name}<span class="n">${n}</span></button>`; };
  const f = G.activeFoods(state, now()).at(-1);
  $('rfNow').innerHTML = `<span class="ic">${matIcon(cur)}</span>盤子上：<b>${G.FOODS[cur].name}</b>${f ? `<small>還有 ${fmtLeft(f.placedAt + G.FOODS[f.id].lasts - now())}</small>` : '<small>沒放食物時就是這個</small>'}`;
  const list = G.foodsHave(state, G.ROOM_FOODS), liked = list.filter(k => rfLikers(k).length), rest = list.filter(k => !liked.includes(k));   // 12-19 沒拿過的食物不列
  const secs = liked.length ? [['房間的鳥喜歡', liked], ['其他', rest]].filter(([, l]) => l.length) : [['', rest]];
  $('rfList').innerHTML = secs.map(([h, l]) => (h ? `<div class="gsec">${h}</div>` : '') + `<div class="ggrid">${l.map(cell).join('')}</div>`).join('');
  for (const el of $('rfList').querySelectorAll('.gene')) el.onclick = () => { rfSel = el.dataset.k; rfInfo(); };
  $('rfList').scrollTop = 0; rfInfo();
}
function rfInfo() {
  for (const el of $('rfList').querySelectorAll('.gene')) el.classList.toggle('sel', el.dataset.k === rfSel);
  const k = rfSel, F = G.FOODS[k], cur = rfCur(), n = rfLikers(k).length;
  const why = rfWhy(k) || (F.basic && k === cur ? '現在就是' + F.name : '');
  const body = F.basic ? F.intro
    : `${F.tags.map(x => `<span class="fd-tag">${x}</span>`).join('')}吃 ${F.lasts / G.HOUR} 小時・喜歡的鳥羽毛 +${G.SEAT.foodPlus}/時${n ? `<br>房間的鳥有 ${n} 隻喜歡` : ''}`;
  $('rfInfo').innerHTML = `<b>${F.name}</b>${body}${why ? `<span class="why">${why}</span>` : ''}`;
  $('rfGo').disabled = !!why;
  $('rfGo').textContent = F.basic ? '換回' + F.name : k === cur ? '換一盤新的' : '放上去';
}
$('foodBtn').onclick = () => {
  const cur = rfCur();
  rfSel = G.ROOM_FOODS.find(k => k !== cur && rfLikers(k).length && !rfWhy(k)) || cur;   // 先選房間的鳥喜歡、放得了的
  renderRoomFood(); $('roomFood').hidden = false;
};
$('rfGo').onclick = () => {
  const r = G.placeFood(state, rfSel, now());
  if (!r.ok) { toast(r.reason); return; }
  $('roomFood').hidden = true; save(); renderHud(); toast(G.FOODS[rfSel].basic ? '換回' + G.FOODS[rfSel].name + '囉' : G.FOODS[rfSel].name + '放好囉！');
};
$('rfClose').onclick = () => { $('roomFood').hidden = true; };
$('roomFood').onclick = e => { if (e.target === $('roomFood')) $('roomFood').hidden = true; };
for (const b of document.querySelectorAll('[data-soon]')) b.onclick = () => toast('還在準備中喔');

// ---------- 擺設（自由擺放，規則在 房間擺放.md）----------
// 按「擺設」：房間縮小整個看完，下面是家具盒。從盒子拖進房間擺；點家具＝選起來（旁邊有翻轉、收起）；拖著移動；
// 拖回家具盒＝收起。綠色能放、紅色放不下，放手就退回去（不跳文字）。按「完成」放大回原本的房間
let arranging = false, selected = null, adrag = null, savedScroll = 155;
const editBtn = $('editBtn'), world = document.querySelector('.world'), tray = $('tray');
editBtn.onclick = () => setArranging(true);
$('arrDone').onclick = () => setArranging(false);
function setArranging(on) {
  if (arranging === on) return;
  if (on) { snapOff(); zoomOff(); }
  arranging = on; selected = null;
  if (on) { savedScroll = scroller.scrollLeft; $('roomFood').hidden = true; }
  phone.classList.toggle('arranging', on);
  scroller.scrollLeft = on ? 0 : savedScroll;
  renderFurniture(); renderArrange(); edges();
  if (!on) renderDrops();   // 家具可能動過：羽毛重新放
}
// ---------- 換房間（12-30 使用者）：四間都能佈置，鳥自己在各間飛來飛去。牌子寫現在哪一間，兩邊的小箭頭換上一間、下一間（繞一圈）；還沒整理的也能去看看、在那裡整理 ----------
const roomStep = r => (r + G.ROOMS.length) % G.ROOMS.length;
const roomWay = r => roomStep(r - roomNo) > G.ROOMS.length / 2 ? $('roomPrev') : $('roomNext');   // 去那一間按哪一邊比較近
function renderRoomTag() {
  $('roomTag').textContent = 'CABIN ' + G.ROOMS[roomNo].no; if (phone.classList.toggle('has-rooms', G.isOpen(state, 'cabin') || state.rooms.length > 0)) loadRooms();
  const has = new Set(state.drops.map(dropRoom).filter(r => r !== roomNo).map(roomWay)); for (const b of [$('roomPrev'), $('roomNext')]) b.classList.toggle('has', has.has(b));   // 那邊有羽毛可以收
}
for (const [id, d] of [['roomPrev', -1], ['roomNext', 1]]) $(id).onclick = () => pageFade('#efeafd', () => { setRoom(roomStep(roomNo + d)); if (shutOn && !storyBusy) { storyBusy = true; shutTalk().finally(() => storyBusy = false); } }, roomReady(roomStep(roomNo + d)));
// 教學：帶到第 r 間（隔兩間就按兩次）
async function guideRoom(r, lock) {
  while (view === 'room' && roomNo !== r) { const from = roomNo; await ST.guide(roomWay(r), '去 ' + G.ROOMS[r].no + ' 看看', () => roomNo !== from || view !== 'room', 'below', lock); await ST.wait(450); }
}
function setRoom(r) {
  if (r === roomNo) return;
  snapOff(); zoomOff(); roomNo = r; aiSide.classList.remove('open'); $('roomFood').hidden = true; dressRoom(world, r, G.alienCaught(state)); drawRoom();
}
function drawRoom() {   // 家具、鳥、羽毛整個換成這一間的（鳥直接在位子上，不飛進飛出）
  shutOn = !G.roomOpen(state, roomNo); world.classList.toggle('unlit', shutOn); renderShut(); scroller.scrollLeft = 155;
  for (const b of [...birdEls.values()]) if (b.sc === SC.room) { birdEls.delete(b.uid); b.gen++; b.wrap.remove(); if (b.lie) b.lie.remove(); }
  Object.assign(HB, { ...SILL, mode: 'perch' });
  renderFurniture(); renderDrops(); syncBirds(false);
}
// ---------- 整理空艙房（12-30 使用者選「每間壞的地方不一樣，用的東西也不一樣」）：ROOMS 的 why → 說的話、按鈕、怎麼整理 ----------
const CLEAN = {
  dust:  { see: '灰塵好厚喔……', how: '鳥鳥掉的羽毛，\n剛好可以綁一支撢子！', find: '', go: '做羽毛撢子', run: runDust },
  dark:  { see: '這間沒電耶，好暗。', how: '叢林果的能量很高，\n放進去就會亮了！', find: '要找能量很高的東西才行。', go: '放進叢林果', run: runDark },
  crack: { see: '窗戶裂了……', how: '把海玻璃熔一熔，\n就能補起來！', find: '要找能補玻璃的東西才行。', go: '補窗戶', run: runCrack },
};
const costKnown = r => G.ROOMS[r].cost === 'feathers' || G.ROOMS[r].cost in state.goods;   // 還沒看過的特產不寫名字
const costIcon = r => G.ROOMS[r].cost === 'feathers' ? FEATHER(20) : matIcon(G.ROOMS[r].cost);
function renderShut() {
  const el = $('shut'); phone.classList.toggle('shut-on', shutOn); el.hidden = !shutOn; if (!shutOn) { el.innerHTML = ''; return; }
  const why = G.ROOMS[roomNo].why;
  if (el.dataset.r !== String(roomNo) || !el.firstChild) {
    el.dataset.r = roomNo; el.innerHTML = shutArt(why) + (why === 'dust' ? '<canvas width="195" height="422"></canvas>' + COBWEB : '') + '<button class="btn shut-go"></button>';
    if (why === 'dust') dustOn(el.querySelector('canvas'));
    el.querySelector('.shut-go').onclick = cleanUp;
  }
  const { n } = G.ROOMS[roomNo], ok = G.canClean(state, roomNo), know = costKnown(roomNo), name = know ? G.costName(roomNo) : '？', b = el.querySelector('.shut-go');
  b.classList.toggle('off', !ok); b.innerHTML = `<span>${know ? CLEAN[why].go : '還不能整理'}</span><small>${know ? costIcon(roomNo) : ''}${name}${ok || !know ? '×' + n : ' ' + G.roomHave(state, roomNo) + '/' + n}</small>`;
}
// AI 說這間怎麼了：每間說一次；用的東西一開始沒看過，之後看過了再說一次
async function shutTalk() {
  const know = costKnown(roomNo) ? 2 : 1, said = state.story.shutSaid || (state.story.shutSaid = {}), C = CLEAN[G.ROOMS[roomNo].why]; if (said[roomNo] === know) return;
  said[roomNo] = know; save(); await ST.talk([['ai', C.see], ['ai', know === 2 ? C.how : C.find]]);
}
async function cleanUp() {
  const r = roomNo, R = G.ROOMS[r], known = costKnown(r); if (storyBusy) return;
  if (!G.canClean(state, r)) return toast(!known ? '還不知道要用什麼耶……' : G.costName(r) + '不夠耶，' + (R.cost === 'feathers' ? '等鳥鳥再掉一點吧' : pName(R.cost) + '的鳥鳥會撿回來'));
  if (!G.cleanRoom(state, r, now()).ok) return;
  const first = !state.story.roomsTold; state.story.roomsTold = 1; state.story.cabinLater = 0; storyBusy = true; phone.classList.add('shut-run'); save(); renderHud();   // 東西一放進去就算整理好了（中途關掉遊戲也不會白花）
  try {
    const el = $('shut'); el.querySelector('.shut-go').remove();
    await CLEAN[R.why].run(el);
    el.classList.add('done'); world.classList.remove('unlit'); await ST.wait(1900); el.classList.remove('done');   // 雜物收掉，牆上和地上的光亮起來（星圖、燈籠花、海玻璃）
    toast('現在可以住 ' + state.cabin + ' 隻囉！'); if (roomNo !== r || view !== 'room') return;   // 整理到一半離開了
    drawRoom(); await ST.wait(300);
    const v = state.visitors.find(v => v.furnitureUid == null); if (v) { G.holdBird(state, v.birdUid, now(), 2 * G.MIN, { gx: .5, gy: .05, r }); save(); syncBirds(true); await ST.wait(1500); }   // 馬上有一隻飛進來看看（只找地上的，正在家具上玩的不搶）
    await ST.talk([['ai', '好寬敞！又可以孵蛋囉。'], ...(first ? [['ai', '想擺什麼都可以，\n鳥鳥也會自己飛過來玩喔！']] : [])]);
  } finally { phone.classList.remove('shut-run'); storyBusy = false; applyGates(); }
}
// 灰塵：拿著撢子擦掉
async function runDust(el) {
  const cv = el.querySelector('canvas'); el.insertAdjacentHTML('beforeend', DUSTER); const d = el.querySelector('.duster'); let px = 0, py = 0;
  const move = e => { const [x, y] = [e.clientX, e.clientY], P = phone.getBoundingClientRect(), k = P.width / 390, X = (x - P.left) / k, Y = (y - P.top) / k; d.style.translate = `${X - 60}px ${Y - 40}px`;
    if (e.buttons && Math.hypot(X - px, Y - py) > 46) { px = X; py = Y; const f = document.createElement('i'); f.className = 'dust-puff'; f.style.left = X + (Math.random() - .5) * 50 + 'px'; f.style.top = Y + (Math.random() - .5) * 40 + 'px'; el.append(f); setTimeout(() => f.remove(), 700); } };
  cv.addEventListener('pointerdown', move); cv.addEventListener('pointermove', move);
  const stop = ST.hint('手指擦一擦，把灰塵掃掉');
  await wipeAway(cv, cv, cv.getContext('2d'), 36, .55);
  stop(); cv.style.opacity = 0; el.classList.add('swept'); await ST.wait(700);
}
// 沒電、窗戶裂了：東西一個一個飛過去（to＝飛到哪裡，手機畫面座標）
async function feed(el, [x, y], each) {
  const ic = costIcon(roomNo);
  await Promise.all([0, 1, 2, 3, 4, 5].map(async i => { const f = document.createElement('span'); f.className = 'shut-fly'; f.innerHTML = ic; el.append(f); const a = (i - 2.5) * 26;
    await f.animate([{ translate: `${195 + a}px 700px`, scale: .4, opacity: 0 }, { translate: `${195 + a * 1.8}px 620px`, scale: 1.25, opacity: 1, offset: .35 }, { translate: `${x}px ${y}px`, scale: .5, opacity: 1 }], { duration: 900, delay: i * 170, easing: 'cubic-bezier(.4,.1,.6,1)', fill: 'backwards' }).finished; f.remove(); each(i + 1); }));
}
async function runDark(el) {
  await feed(el, [195, 436], n => el.style.setProperty('--fill', n / 6)); await ST.wait(350);
  el.classList.add('lit'); await ST.wait(1300);
}
async function runCrack(el) {
  await feed(el, [97, 227], n => el.style.setProperty('--melt', n / 6)); await ST.wait(250);
  el.classList.add('mended'); await ST.wait(1300);
}
// 家具動過：房間的鳥跟著重新站好
function rebuildBirds() {
  for (const b of birdEls.values()) { const v = b.sc === SC.room && SC.room.birds().find(v => v.birdUid === b.birdUid); if (!v) continue;
    standAt(b, pointOf(b.sc, v), spotKey(b.sc, v)); equip(b).catch(() => {}); if (b.ratio) layoutBird(b); }
  syncBirds(false);
}
// 拖家具時，上面的鳥先藏起來
function hideBirdsOn(uid) { for (const b of birdEls.values()) b.wrap.style.visibility = uid != null && b.p.fuid === uid ? 'hidden' : '';
}
// 指標位置 → 房間座標（手機縮放、擺設縮小都算進去）
const toRoom = e => { const r = world.getBoundingClientRect(), k = r.width / 700; return [(e.clientX - r.left) / k - 155, (e.clientY - r.top) / k]; };
const snap = v => Math.round(v / GRID) * GRID;
const overTray = e => e.clientY > tray.getBoundingClientRect().top;
const elOf = uid => $('furniture').querySelector(`[data-uid="${uid}"]`);
function renderArrange() {
  for (const x of world.querySelectorAll('.arr-box, .arr-base, .arr-sel')) x.remove();
  $('arrTools').classList.remove('show');
  if (!arranging) return;
  { const n = G.placedCount(state, null, roomNo), el = $('capN'); el.textContent = (state.rooms.length ? G.ROOMS[roomNo].no + ' ' : '') + '家具 ' + n + '/' + G.ROOM_CAP; el.classList.toggle('full', n >= G.ROOM_CAP); }   // 牆上加地上合起來算
  for (const d of $('furniture').children) d.onpointerdown = e => startMove(e, Number((pick(e) || d).dataset.uid));
  renderTray();
  const f = state.room.furniture.find(x => x.uid === selected); if (!f) return;
  const r = geo(f).rect, sb = document.createElement('div'); sb.className = 'arr-sel';
  Object.assign(sb.style, { left: r.l + 155 - 6 + 'px', top: r.t - 6 + 'px', width: r.r - r.l + 12 + 'px', height: r.b - r.t + 12 + 'px' });
  world.append(sb);
  const t = $('arrTools'), right = r.r + 14 + 72 < ROOM.r;   // 右邊放不下就放左邊
  t.style.left = (right ? r.r + 14 : r.l - 86) + 155 + 'px'; t.style.top = Math.max(WALL.top - 10, r.t - 10) + 'px'; t.classList.add('show');
  world.append(t);
}
function renderTray() {
  const box = $('trayGrid'); box.innerHTML = '';
  const ids = Object.keys(ART).filter(id => G.spareFurniture(state, id) > 0);
  for (const id of ids) {
    const place = G.FURNITURE[id].place, full = G.placedCount(state, null, roomNo) >= G.ROOM_CAP;
    const c = document.createElement('div'); c.className = 'tcard' + (full ? ' off' : '');
    c.innerHTML = `<span class="where w-${place}">${place === 'wall' ? '牆上' : '地上'}</span><span class="n">${G.spareFurniture(state, id)}</span><div class="pic">${thumbOf(id, 78, 58)}</div><b>${G.FURNITURE[id].name}</b>`;
    c.onpointerdown = e => full ? toast('放不下更多家具囉') : startNew(e, id);
    box.append(c);
  }
  if (!ids.length) {
    box.innerHTML = '<div class="tempty">家具都擺出來了<button class="buy plain">去設計室印</button></div>';
    box.querySelector('button').onclick = () => { shopTab = 'furn'; showView('shop'); };
  }
}
$('arrFlip').onpointerdown = $('arrPut').onpointerdown = e => e.stopPropagation();
$('arrFlip').onclick = () => {
  const f = state.room.furniture.find(x => x.uid === selected); if (!f) return;
  const to = { x: f.x, y: f.y, flip: !f.flip };
  if (blocked({ ...f, ...to }, f.uid)) return;   // 翻了會撞到就不翻
  G.moveFurniture(state, f.uid, to); save(); renderFurniture(); rebuildBirds();
};
$('arrPut').onclick = () => { if (selected) unplace(selected); };
world.addEventListener('pointerdown', e => { if (arranging && !e.target.closest('#furniture, #arrTools')) { selected = null; renderArrange(); } });
function startMove(e, uid) {
  e.stopPropagation(); e.preventDefault();
  const f = state.room.furniture.find(x => x.uid === uid), [wx, wy] = toRoom(e);
  adrag = { f: { ...f }, uid, dx: f.x - wx, dy: f.y - wy, sx: e.clientX, sy: e.clientY, moved: false };
  selected = uid; renderArrange();
}
function startNew(e, id) {
  e.preventDefault();
  const place = G.FURNITURE[id].place;
  adrag = { f: { uid: -1, id, r: roomNo, x: 200, y: place === 'wall' ? 400 : 700 }, uid: null, dx: 0, dy: place === 'wall' ? 0 : -10, moved: true, fresh: true };
  selected = null; renderArrange();
  const el = furnitureEl(adrag.f); el.dataset.uid = 'new'; $('furniture').append(el);
  dragMove(e);
}
function dragMove(e) {
  if (!adrag) return;
  if (!adrag.moved && Math.hypot(e.clientX - adrag.sx, e.clientY - adrag.sy) < 6) return;
  if (!adrag.moved) { adrag.moved = true; $('arrTools').classList.remove('show'); world.querySelector('.arr-sel')?.remove(); hideBirdsOn(adrag.uid); }
  phone.classList.add('arr-dragging');
  const [wx, wy] = toRoom(e), f = adrag.f;
  f.x = snap(wx + adrag.dx); f.y = snap(wy + adrag.dy);
  const h = geo(f).base; if (h) f.y += Math.max(0, Math.ceil((FLOOR.top - h.t) / GRID) * GRID) - Math.max(0, Math.ceil((h.b - FLOOR.bottom) / GRID) * GRID);   // 地上的拖過頭：停在地板最後面、最前面，不會整片變紅
  const bad = blocked(f, adrag.uid), g = geo(f), q = g.base || g.rect, ot = overTray(e);
  const old = elOf(adrag.uid ?? 'new'), el = furnitureEl(f); el.dataset.uid = adrag.uid ?? 'new';
  el.classList.add('lift'); el.classList.toggle('bad', bad); el.style.zIndex = 1800; el.style.visibility = ot ? 'hidden' : '';
  old ? old.replaceWith(el) : $('furniture').append(el); $('furniture').append(el);   // 拖的時候在最上面
  let box = world.querySelector('.arr-box'); if (!box) { box = document.createElement('div'); box.className = 'arr-box'; world.append(box); }
  const at = b => ({ left: b.l + 155 + 'px', top: b.t + 'px', width: b.r - b.l + 'px', height: b.b - b.t + 'px' });
  Object.assign(box.style, at(q), { visibility: ot ? 'hidden' : '' });
  if (g.base && !world.querySelector('.arr-base')) for (const o of furnHere()) { const b = o.uid !== adrag.uid && ART[o.id] && geo(o).base; if (!b) continue; const s = document.createElement('div'); s.className = 'arr-base'; Object.assign(s.style, at(b)); world.append(s); }   // 其他家具佔住的底盤
  box.classList.toggle('bad', bad);
  // 拖到家具盒上：房間裡的先藏起來，手指下面跟著一張小圖
  tray.classList.toggle('drop', ot);
  const gh = $('arrGhost'); gh.innerHTML = ot ? thumbOf(f.id, 80) : ''; gh.style.display = ot ? 'block' : 'none';
  if (ot) { const pr = phone.getBoundingClientRect(), k = pr.width / 390; gh.style.left = (e.clientX - pr.left) / k + 'px'; gh.style.top = (e.clientY - pr.top) / k + 'px'; }
  adrag.bad = bad; adrag.ot = ot;
}
function dragEnd() {
  if (!adrag) return;
  const d = adrag; adrag = null;
  phone.classList.remove('arr-dragging'); tray.classList.remove('drop'); $('arrGhost').style.display = 'none';
  if (d.moved && d.ot) { if (!d.fresh) { unplace(d.uid); return; } }                 // 拖回家具盒＝收起
  else if (d.moved && !d.bad) {
    if (d.fresh) { const r = G.placeFurniture(state, d.f.id, now(), { x: d.f.x, y: d.f.y, r: roomNo }); if (r.ok) selected = r.uid; else toast(r.reason); }
    else { G.moveFurniture(state, d.uid, { x: d.f.x, y: d.f.y, flip: d.f.flip }); rebuildBirds(); }
    save();
  } else if (d.moved && d.bad) toast('這裡放不下喔');                                       // 紅色放手：退回去（12-19 使用者：提示「這裡放不下」）
  hideBirdsOn(null); renderFurniture();
}
addEventListener('pointermove', e => { if (adrag) dragMove(e); });
addEventListener('pointerup', dragEnd); addEventListener('pointercancel', dragEnd);
function unplace(uid) {
  const r = G.removeFurniture(state, uid, now());
  if (!r.ok) { toast(r.reason); renderFurniture(); return; }
  selected = null;
  // 這件家具旁的羽毛直接收進來，不要留在空地上
  let got = 0;
  for (const d of state.drops.filter(x => x.furnitureUid === uid)) { const c = G.collectDrop(state, d.uid, now()); if (c.ok) got += c.feathers; }
  if (got) toast('順手收了羽毛×' + got + '！');
  save(); renderFurniture(); renderDrops(); renderHud();
}

// ---------- 實驗室：點基因放進上面兩格 → 融合 → 等蛋 → 孵化 ----------
// 基因膠囊的花紋和標籤圖示（樣子在 core.js GENES[id].look：顏色、花紋、圖示）。viewBox 40×80
const PATTERN = {
  plain: '',
  dots: [[15, 38], [24, 44], [17, 56], [26, 60], [21, 68], [14, 66]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="#fff" opacity=".8"/>`).join(''),
  stripes: [30, 40, 50, 60, 70].map(y => `<path d="M8 ${y + 6}L32 ${y - 6}" stroke="#fff" stroke-width="2.4" opacity=".55"/>`).join(''),
  swirl: '<path d="M8 46q6-5 12 0t12 0M8 58q6-5 12 0t12 0" fill="none" stroke="#fff" stroke-width="2.2" opacity=".7"/>',
  bubbles: [[15, 44, 2.6], [25, 52, 2], [18, 62, 3], [26, 66, 1.6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width="1.4" opacity=".85"/>`).join(''),
  sparkle: [[15, 42], [26, 56], [17, 66]].map(([x, y]) => `<path d="M${x} ${y - 3}l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#fff"/>`).join(''),
};
const EMBLEM = {
  leaf:    '<path d="M-4.5 3.5C-4.5-2.5 0-5 5-5 5 0 2 4-4.5 3.5ZM-4.5 3.5 2-2" fill="#a6dc86" stroke="#4a4a7a" stroke-width="1.3" stroke-linejoin="round"/>',
  crest:   '<path d="M-3.5 5C-4-1-1-4.5 3-5.5M-.5 5C-.5 1 1.5-1.5 5-2M2.5 5C2.5 3 4 1.5 5.5 1" fill="none" stroke="#f4c562" stroke-width="2" stroke-linecap="round"/>',
  heart:   '<path d="M0 4.5C-6.5 0-4-6 0-2.2 4-6 6.5 0 0 4.5Z" fill="#f7a8bb" stroke="#4a4a7a" stroke-width="1.2" stroke-linejoin="round"/>',
  star:    '<path d="M0-5.5l1.6 3.4 3.7.4-2.8 2.5.8 3.7L0 2.6l-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z" fill="#ffe59a" stroke="#4a4a7a" stroke-width="1.1" stroke-linejoin="round"/>',
  drop:    '<path d="M0-5.5C2.5-2 4 0 4 2a4 4 0 0 1-8 0c0-2 1.5-4 4-7.5Z" fill="#9fd8f0" stroke="#4a4a7a" stroke-width="1.2"/>',
  moon:    '<path d="M2-5a5.5 5.5 0 1 0 3 9A4.5 4.5 0 0 1 2-5Z" fill="#ffe59a" stroke="#4a4a7a" stroke-width="1.2"/>',
  note:    '<path d="M-2 3.5a2 2 0 1 1-2-2 2 2 0 0 1 2 2V-5l5 1.5" fill="#cfc3f2" stroke="#4a4a7a" stroke-width="1.3" stroke-linejoin="round"/>',
  diamond: '<path d="M0-5.5 5 0 0 5.5-5 0Z" fill="#8fdccb" stroke="#4a4a7a" stroke-width="1.2"/>',
};
let vialN = 0;
// 冷凍基因膠囊（12-11 實驗室改版）：透明外殼＋發光的基因核心＋兩端蓋子＋結霜。顏色、花紋、標籤圖示照舊（core.js GENES.look）
function vialSVG(geneId, w) {
  const L = (G.GENES[geneId] || {}).look || { c: '#ddd', pattern: 'plain', emblem: 'star' }, id = 'vc' + (++vialN);
  const ice = [[10, 18], [30, 62], [29, 16]].map(([x, y]) => `<path d="M${x} ${y - 3}v6M${x - 2.6} ${y - 1.5}l5.2 3M${x - 2.6} ${y + 1.5}l5.2-3" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".9"/>`).join('');
  return `<svg class="vial" width="${w}" height="${w * 2}" viewBox="0 0 40 80"><defs><clipPath id="${id}"><rect x="12" y="18" width="16" height="44" rx="8"/></clipPath></defs>
    <rect x="7" y="10" width="26" height="60" rx="13" fill="rgba(200,230,255,.22)"/>
    <rect x="12" y="18" width="16" height="44" rx="8" fill="${L.c}"/>
    <g clip-path="url(#${id})" transform="translate(0 -4) scale(1 .9) translate(0 8)">${PATTERN[L.pattern] || ''}</g>
    <rect x="14" y="22" width="2.6" height="34" rx="1.3" fill="#fff" opacity=".75"/>
    <path d="M8 25A13 13 0 0 1 32 25" fill="none" stroke="#fff" stroke-width="3" opacity=".45"/>
    <rect x="7" y="10" width="26" height="60" rx="13" fill="none" stroke="#3a3968" stroke-width="2.2"/>
    <rect x="12" y="3" width="16" height="9" rx="4" fill="#e4def8" stroke="#3a3968" stroke-width="2"/><path d="M14.5 7.5h11" stroke="#7ff0dc" stroke-width="1.6" stroke-linecap="round"/>
    <rect x="12" y="68" width="16" height="9" rx="4" fill="#e4def8" stroke="#3a3968" stroke-width="2"/><path d="M14.5 72.5h11" stroke="#7ff0dc" stroke-width="1.6" stroke-linecap="round"/>
    ${ice}
    <g transform="translate(20 40)"><circle r="7.5" fill="#fff" stroke="#3a3968" stroke-width="1.5"/>${EMBLEM[L.emblem] || ''}</g></svg>`;
}
const geneColor = id => ((G.GENES[id] || {}).look || {}).c || '#ddd';
const lab = $('lab');
let roomVisit = 0, dreamVisit = -1, dreamEnd = 0, lookAskAt = 0;   // 12-24 第二輪：夢一次回房間播一個、挑造型時先不播（dreamCheck）
let mix = [null, null], view = 'room', labMode = 'hatch', studySel = 'rack';   // labMode：實驗室的培育／研究（12-17）
let mixFood = null;   // 12-17 孵蛋加料：放進食物格的食物
const bankCat = { hatch: 'gene', study: 'all' };   // 12-29 選擇區現在看哪一類
function showView(v) {
  snapOff(); zoomOff();   // 12-21 換畫面：拍照模式收起來、縮回原大小
  if (v === 'room' && view !== 'room') roomVisit++;   // 12-24 第二輪：一次回房間只播一個夢（dreamCheck）
  const from = view; view = v; rateOpen = null; if (v !== 'hub') backArm();
  if (v === 'planet') $('planet').dataset.pl = state.docked || G.STATION_HOME;   // 12-19 停在哪顆就顯示哪顆
  else closeStation();   // 12-20 使用者：在太空站按「回船上」，大廳還開著 → 房間「+3/時」的清單被藏住點不開。離開星球就把太空站關好
  if (v === 'dex' || v === 'shop' || v === 'lab') freeAct(v);
  setArranging(false);
  if (v !== 'room' && shutOn) setRoom(0);   // 離開沒整理的艙房，下次回來是 A-01
  $('roomFood').hidden = true;
  phone.classList.toggle('in-hub', v === 'hub'); phone.classList.toggle('in-lab', v === 'lab'); phone.classList.toggle('in-dex', v === 'dex'); phone.classList.toggle('in-shop', v === 'shop'); phone.classList.toggle('in-bridge', v === 'bridge'); phone.classList.toggle('in-planet', v === 'planet'); phone.classList.toggle('in-room', v === 'room');
  if (v === 'lab') renderLab();
  if (v === 'dex') renderDex();
  if (v === 'shop') renderShop();
  if (v === 'bridge') renderBridge();
  if (v === 'hub') { renderHub(); hubCrew(); if (from !== 'hub') hubOut(from); } else cast.leave();
  renderMemSpots();   // 12-18 記憶：印好照片的地方出現閃光
  labBadge();
}
// ---------- 主畫面（12-28 使用者：從上方斜斜看太空船，每個東西是一個地方，點了就過去）----------
// 圖在 art/hub/（整艘船一張，門、苗、運輸艙另外蓋），位置寫在 index.html。[按鈕, 名字, 哪個系統開放了才亮]
const HUB = [['navBridge', '控制台', 'bridge'], ['navDex', '圖鑑', 'dex'], ['navPlant', '種植', 'plant'], ['navRoom', '房間', null], ['navLab', '實驗室', 'lab'], ['navShop', '設計室', 'shop'], ['outBtn', '外出', 'out'], ['podBtn', '運輸艙', 'station']];
const hub = $('hub'), hubCam = $('hubCam'), hubShade = $('hubShade'), CALM = matchMedia('(prefers-reduced-motion: reduce)');
const HUB_AT = { room: 'navRoom', dex: 'navDex', shop: 'navShop', bridge: 'navBridge', planet: 'outBtn' }, hubAt = v => v === 'lab' ? (labMode === 'plant' ? 'navPlant' : 'navLab') : HUB_AT[v] || 'navRoom';
const HUB_TINT = { navLab: '#24234a', navPlant: '#24234a', outBtn: '#dff7ec' };   // 換頁那層顏色＝要去的那頁的底色
let hubMoving = 0;
function hubZoom(id) {   // 鏡頭推到這個東西前面
  const el = $(id), s = Math.min(3.2, 330 / el.offsetWidth), x = el.offsetLeft + el.offsetWidth / 2, y = el.offsetTop + el.offsetHeight / 2;
  return `translate(${195 - x * s}px, ${400 - y * s}px) scale(${s})`;
}
let hubBack = false;   // 正在拉遠（剛回到主畫面）：這時按名牌也算數，不然手機忙的時候會像沒反應（12-30）
function hubIn(id, go) {   // 推近 → 換頁
  if (hubMoving && !hubBack) return;
  clearTimeout(hubMoving); hubMoving = 0; hubBack = false;
  if (CALM.matches) return go();
  hub.classList.add('moving'); hubShade.style.background = HUB_TINT[id] || '#efeafd';
  hubCam.style.transition = 'transform .42s cubic-bezier(.5, 0, .8, .5)'; hubCam.style.transform = hubZoom(id);
  hubShade.style.transition = 'opacity .2s .22s'; hubShade.style.opacity = 1;
  hubMoving = setTimeout(() => { hubMoving = 0; hub.classList.remove('moving'); hubCam.style.transition = hubCam.style.transform = ''; go(); hubShade.style.transition = 'opacity .25s'; hubShade.style.opacity = 0; }, 430);
}
function pageFade(tint, go, ready) {   // 不經過主畫面、直接換頁（房間 ⇄ 戶外）：蓋一層顏色再換；ready＝要等的圖
  if (hubMoving) return;
  if (CALM.matches) return ready ? ready.then(go) : go();
  hubShade.style.background = tint; hubShade.style.transition = 'opacity .18s'; hubShade.style.opacity = 1;
  const id = hubMoving = setTimeout(async () => { if (ready) { await ready; if (hubMoving !== id) return; } hubMoving = 0; go(); hubShade.style.transition = 'opacity .25s'; hubShade.style.opacity = 0; }, 190);   // 等的時候去了別頁（hubMoving 被清掉）就不換
}
function hubOut(from) {   // 從哪一頁回來，就從那個東西拉遠
  clearTimeout(hubMoving); hubMoving = 0;
  if (CALM.matches) { hubShade.style.opacity = 0; return; }   // 打開遊戲時先蓋著的那層要拿掉（減少動態時整片空白，12-29）
  const id = hubAt(from);
  hub.classList.add('moving'); hubCam.style.transition = 'none'; hubCam.style.transform = hubZoom(id);
  hubShade.style.background = HUB_TINT[id] || '#efeafd'; hubShade.style.transition = 'none'; hubShade.style.opacity = 1; void hubCam.offsetWidth;
  hubCam.style.transition = 'transform .5s cubic-bezier(.2, .6, .3, 1)'; hubCam.style.transform = ''; hubShade.style.transition = 'opacity .3s'; hubShade.style.opacity = 0;
  hubBack = true; hubMoving = setTimeout(() => { hubMoving = 0; hubBack = false; hub.classList.remove('moving'); }, 500);
}
// 名牌：名字＋正在等的東西（倒數、可以收成、羽毛）。[文字, 是不是可以去拿了]
function hubNote(id) {
  const t = now();
  if (id === 'navLab') return !state.incubator ? null : G.eggReady(state, t) ? ['孵好了', 1] : [fmtClock(state.incubator.readyAt - t)];
  if (id === 'navPlant') { const ps = G.gardenState(state).plots.map((_, i) => G.plotState(state, i, t)); if (ps.some(p => p.st === 'ready')) return ['可以收成', 1]; const g = ps.filter(p => p.left > 0).map(p => p.left); return g.length ? [fmtClock(Math.min(...g))] : null; }
  if (id === 'navRoom') { const n = G.feathersOut(state); return n ? ['羽毛×' + n] : null; }
  if (id === 'navBridge') return state.travel ? [fmtClock(state.travel.arriveAt - t)] : null;
  if (id === 'podBtn') { const trip = podTrip(), n = podBirds().length; return trip && trip.arriveAt > t ? [fmtClock(trip.arriveAt - t)] : n ? ['接 ' + n + ' 隻', 1] : null; }
  return null;
}
// 船外面的天空（12-29 使用者定案，GPT 畫）：停靠＝那顆星球的一角（art/hub/sky-星球.webp）、航行中、漂流中，換的時候淡過去
let hubSkyNow = '';
function hubSky() {
  const at = state.docked, k = state.travel ? 'travel' : at || 'drift';
  hub.classList.toggle('rush', !!state.travel); hub.classList.toggle('idle', !state.travel && !at);
  if (k === hubSkyNow) return;
  hubSkyNow = k; const im = new Image(), box = $('hubSky'); im.alt = ''; im.fetchPriority = 'high';   // 先下載天空，不要排在幾十張鳥圖後面（12-29 線上第一次打開，天空晚了好幾秒）
  im.onload = () => { if (hubSkyNow !== k) return; const old = [...box.children]; if (view === 'hub') im.className = 'fade'; box.append(im); setTimeout(() => old.forEach(e => e.remove()), 900); };
  im.src = `art/hub/sky-${k}.webp`;
}
if (!CALM.matches) {   // 航行中飛過的光線：長、短、快、慢混著
  let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  $('hubRush').innerHTML = Array.from({ length: 16 }, () => { const f = R(); return `<i style="left:${R() * 520 - 140 | 0}px;top:${R() * 900 - 30 | 0}px;width:${40 + f * 110 | 0}px;--o:${(.25 + f * .5).toFixed(2)};animation-duration:${(2.6 - f * 1.7).toFixed(2)}s;animation-delay:-${(R() * 3).toFixed(2)}s"></i>`; }).join('');
}
function renderHub() {
  hubSky();   // 不在主畫面也先換好，回來就看得到
  $('roomOut').classList.toggle('off', !state.docked);
  if (view !== 'hub') return;
  for (const [id, name, k] of HUB) {
    const el = $(id), dark = k && !G.isOpen(state, k), note = dark ? null : hubNote(id), html = dark ? '？' : name + (note ? `<small${note[1] ? ' class="ok"' : ''}>${note[0]}</small>` : ''), tg = el.querySelector('.tg');
    if (tg._h !== html) {
      tg._h = html; tg.innerHTML = html;
      const x = el.offsetLeft + parseFloat(tg.style.left), w = tg.offsetWidth / 2;   // 加了倒數變寬：不要超出畫面兩邊
      tg.style.marginLeft = Math.max(6 + w - x, 0) + Math.min(384 - w - x, 0) + 'px';
    }
  }
  const trip = podTrip(), p = PLANETS.find(q => q.id === docked);
  $('podBtn').classList.toggle('going', !!trip && trip.arriveAt > now());   // 運輸中：船外只剩投影
  $('outBtn').classList.toggle('shut', !p);                                  // 沒停靠：艙門關著
  $('hubPlanet').hidden = !p;
  $('navLab').classList.toggle('egg-in', !!state.incubator);
  $('navPlant').classList.toggle('crop-in', plantOpen() && G.gardenState(state).plots.some((_, i) => G.plotState(state, i, now()).st !== 'empty'));
  const here = new Set(inRoom().map(b => String(b.uid))); hubCast.querySelectorAll('[data-uid]').forEach(e => { if (!here.has(e.dataset.uid)) e.remove(); });   // 這段時間離開房間的（出去玩、上運輸艙）不留在畫面上
}
// 房間裡的鳥（12-28 使用者：從確實在房間裡的抽幾隻，不放家具）＋主角和 AI 小鳥（cast.js）：每次回主畫面重抽
const HUB_FLOOR = [[290, 838], [352, 902], [300, 772], [388, 842], [392, 764], [452, 906], [470, 836], [520, 884], [468, 766], [548, 812], [592, 868], [596, 776]], HUB_BIRDS = 4;   // 房間地上能站的地方（船的原圖座標）
const hubCast = $('hubCast'), cast = makeCast(hubCast, pose => holoRows(curShape(), HOLO_COLORS[look.color], pose)), inRoom = () => state.visitors.map(v => state.birds.find(b => b.uid === v.birdUid)).filter(Boolean);
const shuffle = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = Math.floor(Math.random() * i--); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let hubTurn = 0;
async function hubCrew() {
  const turn = ++hubTurn, S = cast.enter({ docked: !!docked, travel: !!state.travel, going: $('podBtn').classList.contains('going'), open: k => !!G.isOpen(state, k), dot: !state.story.bird, calm: CALM.matches, ...hubTest });
  // 讓開主角站的地方（散步的整段路）和 AI 小鳥；蹲著玩的那組，第一隻站在主角面前
  const [x1, x2] = [S.at[0], (S.to || S.at)[0]].sort((p, q) => p - q), clear = ([x, y]) => x < x1 - 48 || x > x2 + 48 || y > S.at[1] + 26 || y < S.at[1] - 118, free = ([x, y]) => !S.spot || Math.abs(x - S.spot[0]) > 58 || Math.abs(y - S.spot[1]) > 60;
  const birds = shuffle(inRoom()).slice(0, HUB_BIRDS), spots = [...(S.bird ? [S.bird] : []), ...shuffle(HUB_FLOOR.filter(p => clear(p) && free(p) && !(S.bird && Math.hypot(p[0] - S.bird[0], p[1] - S.bird[1]) < 60)))];
  hubCast.querySelectorAll('[data-uid]').forEach(e => e.remove());
  for (const [i, b] of birds.entries()) { const p = spots[i]; if (!p) break; try {
    const A = BIRD_ART[b.species] || BIRD_ART.tiel, w = BIRD_W * A.scale * (G.SPECIES[b.species].size || 1) * .42, fr = await birdFrames(b.species, Math.round(w / .42), b.colors); if (turn !== hubTurn || view !== 'hub') return;
    const c = cloneCanvas(fr.open, 'open'), f = A.foot || { x: .5, y: .97 }; c.dataset.uid = b.uid; Object.assign(c.style, { width: w + 'px', left: HX(p[0]) - w * f.x + 'px', top: HY(p[1]) - w * fr.ratio * f.y + 'px', zIndex: p[1] });
    if (S.bird && !i || Math.random() < .5) { c.style.transformOrigin = f.x * 100 + '% 50%'; c.style.transform = 'scaleX(-1)'; } hubCast.append(c);
  } catch {} }
}
{ const im = $('hubShip'), ok = () => hub.classList.remove('wait'); if (!im.complete) { hub.classList.add('wait'); im.onload = im.onerror = ok; } }
const hubTest = {};   // 看動作用（?debug）：hubTest.force＝哪一組、hubTest.act＝小鳥做什麼
if (DEV) window.hubTest = hubTest;
// 還沒開的地方點了不動（不用 disabled：那樣連「點了暗著的控制台」都收不到，亂流不會提早來）
hub.addEventListener('click', e => { if (e.target.closest('.hplace.dark')) { e.stopPropagation(); e.preventDefault(); } }, true);
$('homeBtn').onclick = e => { e.stopPropagation(); showView('hub'); };
// 手機的返回手勢＝回主畫面（12-28）：離開主畫面時在瀏覽紀錄多放一格，按返回就用掉那一格。擺設、拍照、跳窗開著時先關掉它們；劇情擋住畫面時不動
let backSpare = !!(history.state && history.state.birds);
function backArm() { if (!backSpare) { backSpare = true; history.pushState({ birds: 1 }, ''); } }
const homeSeen = () => { const r = $('homeBtn').getBoundingClientRect(), el = r.width && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!el && $('homeBtn').contains(el); };
addEventListener('popstate', () => {
  backSpare = false; if (view === 'hub') return;
  if (arranging) $('arrDone').click(); else if (snapping) snapOff(); else if (POPS.some(([id]) => popOpen($(id)))) clearPops(null); else if (homeSeen()) showView('hub');
  if (view !== 'hub') backArm();
});
$('navLab').onclick = () => hubIn('navLab', () => { if (labMode === 'plant') labMode = 'hatch'; showView('lab'); });
$('navPlant').onclick = () => hubIn('navPlant', () => { labMode = 'plant'; showView('lab'); });
// 12-16 使用者：培育機空著要提醒，不然會忘記孵蛋。蛋孵好＝「!」；空著、艙房還有位子＝「+」（在實驗室裡就不用）
function labBadge() {
  const ready = G.eggReady(state, now()) || (!state.birds.length && !state.incubator);
  const crop = plantOpen() && G.gardenState(state).plots.some((_, i) => G.plotState(state, i, now()).st === 'ready');   // 12-17 種的長好了也提醒
  const empty = !ready && !crop && G.isOpen(state, 'lab') && !state.incubator && !G.cabinFull(state) && view !== 'lab', pod = podBirds().length && !(podTrip() && podTrip().arriveAt > now());
  $('homeBtn').classList.toggle('badge', !!(ready || crop || pod || empty)); $('homeBtn').classList.toggle('empty', empty && !pod);   // 12-28 主畫面鈕的記號：有東西可以拿＝「!」、培育機空著＝「+」；主畫面上看名牌
  renderHub();
  // 剛好的那一刻：在別頁就通知一聲，點了直接過去（主畫面上名牌自己會變）
  if (told && at('free') && !storyBusy && !ST.layer.childElementCount && !arranging && view !== 'hub') {
    const to = m => () => { labMode = m; showView('lab'); };
    if (ready && !told.ready && view !== 'lab') notice('蛋孵好囉！', to('hatch'));
    else if (crop && !told.crop && !(view === 'lab' && labMode === 'plant')) notice('種的東西可以收成囉！', to('plant'));
  }
  told = { ready, crop };
}
let told = null;
for (const [id, v] of [['navRoom', 'room'], ['navDex', 'dex'], ['navShop', 'shop'], ['navBridge', 'bridge']]) $(id).onclick = () => hubIn(id, () => showView(v));
$('dockPill').onclick = () => { if (G.isOpen(state, 'bridge')) showView('bridge'); };
const geneChip = id => `<span class="chip">${vialSVG(id, 22)}${G.GENES[id].name}</span>`;
const birdChip = sp => `<span class="chip"><b class="spark">✦</b>${G.SPECIES[sp].short}</span>`;
const fmtMinSec = ms => { const s = Math.ceil(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };   // 12-21 培養液：一律分:秒（剛開始寫 60:00，不會跳成 1:00:00）
const fmtClock = ms => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), mm = String(Math.floor(s / 60) % 60).padStart(2, '0'), ss = String(s % 60).padStart(2, '0'); return h ? h + ':' + mm + ':' + ss : mm + ':' + ss; };
// ---------- 選擇區（培育、研究、種植共用） ----------
// 12-29 使用者：一顆星球最多三個基因，照星球分沒意義 → 照種類分（一排按鈕）；基因照星球的順序排，左上角的小星球＝從哪裡來。
// 一排 5 格、上下滑；下面還有就切到一點、底部淡出。空的位置畫淡淡的格子
const BANK_CATS = { all: '全部', gene: '基因', food: '食物', goods: '特產', seed: '種子', add: '加料' }, BANK_MIN = 20;
const fromPlanet = k => G.PLANETS[k] ? k : !G.GENES[k] ? null : G.GENES[k].from ? Object.keys(G.PLANETS).find(p => G.PLANETS[p].name === G.geneFrom(state, k) || (p === G.STATION_HOME && G.PLANETS[p].gene === k)) : 'terra';   // 月塵在去月塵星之前不知道從哪來（不畫）
const wideName = t => t.length > 4 ? ' wide-nm' : '';   // 五個字的名字小一號，左右才有空
function matCell([k, n, cls = '']) {
  if (G.SEEDS[k] && labMode === 'plant') return `<button class="gene${cls}${wideName(G.SEEDS[k].name)}" data-k="${k}">${SEED_BIG()}${G.SEEDS[k].name}<span class="n">×${n}</span></button>`;
  const from = fromPlanet(k);
  return `<button class="gene${cls}" data-k="${k}">${from ? `<span class="from">${planetSVG(from, 16)}</span>` : ''}${G.matKind(k) === 'gene' ? vialSVG(k, 22) : matIcon(k, true)}${G.matName(k)}<span class="n">${n === -1 ? '∞' : '×' + n}</span></button>`;
}
const genesHave = () => Object.keys(G.GENES).filter(k => state.genes[k] === -1 || state.genes[k] > 0);
// groups＝[[種類, [[id, 數量, class], …]]]；cat＝現在看哪一類。遊戲每次更新都會叫到這裡：內容沒變就不重畫，不然正在滑的時候會被打斷
function renderBank(groups, cat, pick, none = '') {
  const box = $('genes'), tabs = $('bankCat'), ids = [...(labMode === 'study' ? ['all'] : []), ...groups.map(([id]) => id)];
  if (!ids.includes(cat)) cat = ids[0];
  const cells = groups.filter(([id]) => cat === 'all' || id === cat).flatMap(([, c]) => c), sig = JSON.stringify([labMode, cat, ids, cells.map(c => [...c, fromPlanet(c[0])])]);
  if (box.dataset.sig === sig) { genesMore(); return; }
  const top = box.dataset.cat === labMode + cat ? box.scrollTop : 0; box.dataset.sig = sig; box.dataset.cat = labMode + cat;
  tabs.innerHTML = ids.map(id => `<button data-c="${id}"${id === cat ? ' class="on"' : ''}>${BANK_CATS[id]}</button>`).join('');
  for (const b of tabs.children) b.onclick = () => { bankCat[labMode] = b.dataset.c; renderLab(); };
  const blank = Math.max(BANK_MIN, Math.ceil(cells.length / 5) * 5) - cells.length;
  box.innerHTML = !cells.length && none ? `<p class="bank-none">${none}</p>` : `<div class="ggrid">${cells.map(matCell).join('')}${'<i class="gene-ph"></i>'.repeat(blank)}</div>`;
  for (const b of box.querySelectorAll('.gene')) b.onclick = () => pick(b.dataset.k);
  box.scrollTop = top; genesMore();
}
function renderGenes() {
  const [a, b] = mix, groups = [['gene', genesHave().map(k => [k, state.genes[k]])]];
  if (state.story.labFood) groups.push(['add', G.foodsHave(state, G.HATCH_FOODS).filter(k => G.HATCH_FX[k]).map(k => [k, G.matCount(state, k), k === mixFood ? ' sel' : G.hatchFoodCheck(state, a, b, k).ok ? '' : ' out'])]);
  renderBank(groups, bankCat.hatch, k => {
    if (state.incubator) { toast('培育機裡還有蛋喔'); return; }
    if (!G.GENES[k]) return foodTry(k);
    mix[mix[0] ? 1 : 0] = k; renderLab();   // 先填第 1 格，再填（或換掉）第 2 格
  }, bankCat.hatch === 'add' ? '還沒有能加的東西' : '');
}
function genesMore() { const b = $('genes'); b.classList.toggle('has-more', b.scrollTop + b.clientHeight < b.scrollHeight - 2); }
$('genes').addEventListener('scroll', genesMore, { passive: true });
function renderLab() {
  lab.querySelector('.tagplate b').textContent = labMode === 'plant' ? 'GARDEN' : 'GENE LAB';
  const modeOk = { hatch: true, study: G.isOpen(state, 'study'), plant: plantOpen() };   // 12-17 研究：叫醒小管家後，AI 從太空站帶回修復機才有（stStudy）；種植：劇情之後再說，先跟研究一起開
  if (!modeOk[labMode]) labMode = 'hatch';
  $('labMode').hidden = !modeOk.study || labMode === 'plant';   // 12-28 種植是主畫面上自己一個地方，切換只剩培育／研究
  for (const b of $('labMode').children) { b.hidden = !modeOk[b.dataset.m]; b.classList.toggle('on', b.dataset.m === labMode); }
  lab.classList.toggle('res', labMode === 'study'); lab.classList.toggle('plant-on', labMode === 'plant');
  lab.classList.toggle('egg-on', labMode === 'hatch' && !!state.incubator && !document.querySelector('.bank .mem-spot'));   // 12-29 孵蛋中：選擇區收起來、機器放大（回憶的線索還在選擇區上時不收，不然找不到）
  $('cabinN').textContent = G.shipCount(state) + '/' + state.cabin; renderMonitor();
  $('cabinBtn').classList.toggle('full', G.cabinFull(state));
  if (labMode === 'study') return renderStudy();
  if (labMode === 'plant') return renderPlant();
  const t = now(), inc = state.incubator, ready = G.eggReady(state, t);
  lab.classList.toggle('has-egg', !!inc); lab.classList.toggle('egg-ready', ready);
  const [a, b] = inc ? [inc.a, inc.b] : mix;
  if (inc) { $('egg').style.setProperty('--ca', geneColor(inc.a)); $('egg').style.setProperty('--cb', geneColor(inc.b)); }
  $('meterFill').style.width = inc ? Math.min(100, (t - inc.startAt) / (inc.readyAt - inc.startAt) * 100) + '%' : '0';
  $('eggLeft').textContent = inc ? (ready ? 'OK!' : fmtClock(inc.readyAt - t)) : '';
  $('slotA').innerHTML = a ? geneChip(a) : ''; $('slotB').innerHTML = b ? geneChip(b) : '';
  lab.classList.toggle('armed', !!(a && b) && !inc);   // 兩格都放了：管線流光、培養缸等著
  renderFoodSlot(inc, a, b);
  const res = $('mixResult'), known = a && b && state.recipes[G.recipeKey(a, b)];
  res.className = 'result' + (known === 'fail' ? ' fail' : known ? ' known' : '');
  res.innerHTML = known === 'fail' ? '✕' : known ? birdChip(known) : '?';
  const go = $('labGo');
  go.classList.toggle('ready', ready);
  go.textContent = inc ? (ready ? '孵化' : '孵化中') : '融合';
  go.disabled = inc ? !ready : !(a && b);
  const boost = G.boostLeft(state, t), lit = Math.ceil(boost / (G.BOOST_TIME / G.BOOST_LIGHTS));
  $('boost').innerHTML = Array.from({ length: G.BOOST_LIGHTS }, (_, i) => `<b class="${i < lit ? 'on' : ''}"></b>`).join('')   // 用完了燈還在、全暗   // 12-16 高濃度培養液：亮幾格＝還剩幾個 10 分鐘（12-17 改註解，原本寫成「還能快孵幾顆」）
    + (state.boostUntil && boost > 0 ? `<em>${fmtMinSec(boost)}</em>` : '');   // 12-21 開始計時後，燈旁邊寫還剩多久（還沒開始＝null、用完＝0 都不寫）
  renderGenes();
}
for (const [i, id] of [[0, 'slotA'], [1, 'slotB']]) $(id).onclick = () => { if (!state.incubator) { mix[i] = null; bankCat.hatch = 'gene'; renderLab(); } };
// ---------- 12-17 孵蛋加料（doc/系統/道具類別與研究室.md）：食物只改變花色；孵過的組合才能放 ----------
const PH_FOOD = '<svg class="ph" width="28" height="28" viewBox="0 0 40 40"><use href="#fruit" width="40" height="40"/></svg>';
const foodLocked = () => !(mix[0] && mix[1]) || G.hatchFoodCheck(state, mix[0], mix[1], G.BASIC_FOOD).why === 'unknown';
function renderFoodSlot(inc, a, b) {
  const el = $('slotF');
  if (!inc && mixFood && !G.hatchFoodCheck(state, a, b, mixFood).ok) mixFood = null;   // 換了基因、這組放不了 → 拿出來
  const k = inc ? inc.food : mixFood, lock = !inc && foodLocked();
  el.hidden = !state.story.labFood || (inc && !k);   // 主角改造過培育機才有（stFoodSlot）；孵蛋中沒加食物就不用看
  el.innerHTML = `<span class="ic">${k ? matIcon(k) : PH_FOOD}</span><span>${k ? `<b>${G.matName(k)}×${G.hatchDose(k)}</b><small>${foodEffect(k)}</small>` : lock ? '<b>加料</b><small>孵過的組合才能加</small>' : '<b>＋加料</b>'}</span>`;
  el.classList.toggle('on', !!k);
  el.classList.toggle('lock', lock);
}
// 食物的效果：照效果類別寫（同一類別同一種說法），不照名字
function foodEffect(k) {
  const fx = G.HATCH_FX[k];
  if (fx.kind === 'rare') return '容易有稀有花色';
  if (fx.kind === 'fast') return '孵化時間減半';   // 12-31 海玻璃
  if (fx.kind === 'mark') return { warm: '孵出來不怕冷', fluff: '羽毛掉得比較多', glow: '羽毛會發光' }[fx.mark];   // 特產給的特色，跟著牠一輩子
  return `容易有「${G.COLOR_GENES[fx.species].body.find(x => x.id === fx.set.body).name}」`;
}
function foodWhy(k, r) {
  if (r.why === 'empty') return G.HATCH_FX[k].kind === 'rare' ? (plantOpen() ? (k in state.goods ? G.matName(k) + '用完了' : '還沒有' + G.matName(k)) + '，去「種植」種一些' : '還沒有') : G.matName(k) + '用完了';   // 12-19 還沒收成過＝還沒有（不是用完了）   // 種植類（稀有花色）
  if (r.why === 'few') return '要' + G.matName(k) + '×' + G.hatchDose(k) + '才夠喔';
  if (r.why === 'single') return G.SPECIES[r.species].short + '只有一種花色';
  if (r.why === 'other') return '只對' + G.SPECIES[G.HATCH_FX[k].species].short + '有用';
  return '';
}
const foodLockMsg = () => toast(mix[0] && mix[1] ? '這組孵出過才能加料喔' : '先放兩個基因喔');
// 點選擇區的食物：放進去（效果寫在食物格上）；再點一次＝拿出來
function foodTry(k) {
  if (k === mixFood) mixFood = null;
  else {
    if (foodLocked()) return foodLockMsg();
    const r = G.hatchFoodCheck(state, mix[0], mix[1], k); if (!r.ok) return toast(foodWhy(k, r));
    mixFood = k;
  }
  renderLab();
}
$('slotF').onclick = () => {
  if (state.incubator) return;
  if (mixFood) mixFood = null;   // 跟基因格一樣：點放了東西的格子＝拿出來
  else if (foodLocked()) return foodLockMsg();
  bankCat.hatch = 'add'; renderLab();
};
let lastHatch = null;   // 剛孵出來的鳥（孵化卡按「放進房間」時用）
// 12-17 使用者手機：按「孵化」後要等鳥的圖畫好（一兩秒）才跳孵化卡，這段空檔劇情開始 → 教學跟孵化卡疊在一起。孵化中劇情不開始
let hatching = false;
const labIdle = () => !hatching && !$('veil').classList.contains('show');
$('labGo').onclick = async () => {
  const t = now();
  if (state.incubator) {
    const r = G.hatch(state, t);
    if (!r.ok) { toast(r.reason); return; }
    hatching = true;
    save(); renderLab();
    const { bird } = r; lastHatch = bird; const sp = G.SPECIES[bird.species], rar = G.colorRarity(bird.species, bird.colors);
    $('hatchName').textContent = sp.name;
    $('hatchColor').textContent = G.colorName(bird.species, bird.colors);
    $('hatchTags').innerHTML = `<span class="tag">${STARS(sp)}</span><span class="tag${rar !== '常見' ? ' rare' : ''}">花色${rar}</span>${G.birdMarks(bird).map(k => `<span class="tag mk mk-${k}">${G.HATCH_MARKS[k]}</span>`).join('')}${state.favFound[bird.species] ? `<span class="tag">喜歡：${G.FURN_TYPES[sp.favType].name}</span>` : ''}`;   // 跟圖鑑一樣：放上去冒過愛心才知道喜歡什麼（12-17 修：原本研究 2 隻就寫，會說出圖鑑還藏著的答案）
    // 鳥的圖先畫好再一起打開，不會先看到空的卡片（手機上換色要一兩秒）
    const stage = $('hatchStage'); stage.innerHTML = '';
    $('labGo').disabled = true; $('labGo').textContent = '破殼中……';
    try { const fr = await birdFrames(bird.species, 150, bird.colors); stage.append(cloneCanvas(fr.open, 'open')); } catch (e) { toast(e.message); }
    renderLab();
    $('veil').classList.add('show'); hatching = false;
    return;
  }
  const r = G.startIncubation(state, mix[0], mix[1], t, mixFood);
  if (!r.ok) { if (r.full) askCabin(); else toast(r.reason); return; }
  if (r.fail) {   // 12-23 使用者：失敗不扣基因，跟研究一樣留在格子裡（原本清空，看起來像用掉了）
    lab.classList.remove('shake'); void lab.offsetWidth; lab.classList.add('shake'); setTimeout(() => lab.classList.remove('shake'), 500);   // 晃完就拿掉，不然切回實驗室會再晃一次
    toast('沒反應耶，基因都還在', r.feathers && '獲得羽毛×' + r.feathers + '！');
  } else { mix = [null, null]; mixFood = null; bankCat.hatch = 'gene'; toast(r.boosted ? '開始孵蛋囉！培養液加速中' : '開始孵蛋囉！'); }
  save(); renderLab(); renderHud();
};
// 艙房名單：每隻鳥一張卡；「送走」→ 選找新家或鳥鳥樂園（需求 C4）。送去星球要等居住地（需求 C2，做星球時再加）
let pickBird = null;
function renderMonitor() { renderPodBtn();   // 房間溫度螢幕：船上有幾隻鳥（點了打開我的鳥）
  $('monN').textContent = G.shipCount(state) + '/' + state.cabin;   // 艙房名額只算船上的（住太空站的不算）
  $('monitor').classList.toggle('new', state.birds.length > Number(localStorage.getItem('birds-roster-seen') || 0) || (G.isOpen(state, 'post') && !state.story.postSeen));   // 12-23 劇情檢查 F26：郵差來過、還沒看過「送走」
}
$('monitor').onclick = () => { if (arranging) return; if (G.isOpen(state, 'roster')) return openRoster();   // 船員名單：第 2 隻鳥孵出才開放
  innerPop($('monitor'), '……黑黑的，什麼都沒有。'); freeAct('monitor'); };   // 12-16 GPT 試玩：還沒開放時點了完全沒反應
// 12-16 亂流前的自由時間（使用者）：玩家自己做的事（同一種做很多次只算一種），做滿 3 種或過 3 分鐘船才晃（stQuake）
// 12-17 使用者手機（點了很多地方都沒晃）：等玄鳳孵的時候做的也算，點家具、食物、實驗室、擺設、燈、造型也算
function freeAct(k) { const q = state.story.qk; if (state.story.step !== 'quake' || !q || q.k[k]) return; q.k[k] = 1; save(); }
// 12-16 GPT 試玩：等的時候點窗戶、點蛋都沒反應，只好乾等 → 點了有小反應＋主角心裡一句話（字冒在東西旁邊，不蓋住它；蛋下面是倒數，所以冒在上面）
const innerPop = (el, text, up) => { if (ST.layer.querySelector('.st-pop')) return; const r = el.getBoundingClientRect(); popAt('st-pop', text, r.left + r.width / 2, up ? r.top - 18 : r.bottom + 18, 1800); };
document.querySelector('.port').onclick = () => { if (arranging) return;
  freeAct('window'); const w = document.querySelector('.port .whale'); if (!w.classList.contains('now')) flash(w, 'now', 3400);   // 太空鯨馬上游過去
  innerPop(document.querySelector('.port'), state.travel ? '星球越來越近了。' : docked ? '星球就在下面。' : '外面好安靜……'); };
$('egg').onclick = () => { const inc = state.incubator; if (!inc) return; const k = (now() - inc.startAt) / (inc.readyAt - inc.startAt);
  freeAct('egg'); flash($('egg'), 'knock', 560); innerPop($('egg'), k >= 1 ? '蛋殼是不是有裂紋？' : k > .5 ? '是在翻身嗎？' : '……動了一下！', true); };

// ---------- 12-16 手冊（使用者）：主角手腕上的船員手錶。對話講到重要的東西（主線、任務會用到的）就記進來 ----------
// state.story.notes＝{ 名稱: 0 還沒看／1 看過 }（順序＝記下來的順序）；state.story.watch＝手錶出現了沒
const LOG_IC = {
  drop: '<svg viewBox="0 0 24 24"><path d="M12 3c4 5 6.5 8.5 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11.5 8 8 12 3z" fill="#7ff0dc" stroke="#fff" stroke-width="1.5"/><path d="M9 15a3 3 0 0 0 3 3" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></svg>',
  card: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2" fill="#fff6d6" stroke="#fff" stroke-width="1.5"/><rect x="5.5" y="8" width="6" height="6" rx="1" fill="#a6dc86"/><path d="M13.5 9h5M13.5 12h4M5.5 16.5h12" stroke="#8a7bc8" stroke-width="1.4" stroke-linecap="round"/></svg>',
  plan: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2" fill="#fff" stroke="#fff" stroke-width="1.5"/><path d="M8 8h8M8 12h8M8 16h5" stroke="#8a7bc8" stroke-width="1.6" stroke-linecap="round"/></svg>',
};
const NOTES = {
  spring: { get t() { return jungleName() + '的溫泉'; }, ic: 'drop', get at() { return jungleName() + '・溫泉'; }, d: () => '不冒煙，只有 18°C。\n水底有一條人做的管子，好像接到太空站。' + (G.chargeLevel(state, now()) === 1 ? '\n（通電之後冒熱氣了。「溫溫」原來是這樣來的。）' : '') },
  diary: { t: '日誌卡和照片', ic: 'card', at: '太空站・破大廳', d: () => '「○月○日，晴。和溫溫在溫泉一起唱歌。」\n背面貼著一張照片，就是那隻生物。' },
  runner: { t: '抱著電池的生物', ic: 'battery', at: '太空站・窗外', d: () => '從大廳窗外跑掉了。\n抱著的東西跟主電池一模一樣。' },
  plan: { t: '作戰計畫', ic: 'plan', at: 'AI 的計畫', d: () => '・在空地放「暖暖點心盤」\n・帶' + (tielBird() ? '玄鳳' : '會吹口哨的鳥') + '下來唱歌\n・等溫溫來吃' },
};
const notes = () => state.story.notes || (state.story.notes = {});
function renderWatch() { const b = $('watchBtn'); b.hidden = !state.story.watch; b.classList.toggle('new', Object.values(notes()).some(v => !v) || memNew() || camFind() || camNew());   // 12-23 劇情檢查 F15：航行紀錄有新照片，手錶按鈕也冒小紅點
  $('idChip').querySelector('img').src = G.idFixed(state).has('face') ? 'art/id-photo-clear.webp' : 'art/id-photo.webp';
  $('navShop').classList.toggle('badge', !!state.open.dreamPrint && Object.values(G.DREAMS).some(d => G.dreamState(state, d.id) === 'dream')); }
async function noteAdd(k) {
  const n = notes(); if (k in n) return; n[k] = 0; save();
  if (!state.story.watch) { await ST.talk([['ai', '這個我幫你記在手錶裡。'], ['ai', '……你手上那個是船員手錶，資料我同步過了。']]); state.story.watch = 1; save(); }
  renderWatch(); flash($('watchBtn'), 'ping', 1000); innerPop($('watchBtn'), '記進手冊了');
}
// 縮圖用另一個小檔（s）：跟放大用同一個檔時，放大那張第一次畫出來會變成整片彩色雜訊（12-16 測試）；小檔也比較快
// 12-16 使用者：航行紀錄＝船上攝影機拍到的畫面（開場三格漫畫＋捧著第一隻小鳥）。本來藏著：讀到太空站的日誌卡（diary）之後，
// 手冊多一個壞掉閃爍的分頁，主角點了才打開（state.story.camLog＝1）
// fc＝AI 的對焦框和小標註（放大才看得到，12-16 使用者：每張都展現一點 AI 的個性）：x y 寬 高（%）、字、標註放框的右邊（r）或上面（不寫）
const CAM_LOG = [
  { img: 'art/41-comic-pod.webp', s: 'art/cam-41-s.webp', cid: 'CAM 01 · CRYO BAY', at: '冷凍艙室', tm: '03:02:11', fc: [30, 22, 27, 38, '♥ 船長醒了！', 'r'] },
  { img: 'art/42-comic-hall.webp', s: 'art/cam-42-s.webp', cid: 'CAM 05 · CORRIDOR B', at: 'B 走廊', tm: '03:05:48', fc: [27, 19, 23, 55, '在叫我嗎？', 'r'] },
  { img: 'art/43-comic-plate.webp', s: 'art/cam-43-s.webp', cid: 'CAM 03 · A-01 DOOR', at: 'A-01 門口', tm: '03:07:30', fc: [19, 27, 20, 26, '看鏡頭了！', 'r'] },
  { img: 'art/72-palms-topdown.webp', s: 'art/cam-72-s.webp', cid: 'CAM 02 · CABIN A-01', at: 'A-01 鳥的房間', tm: '03:12:45', fc: [36, 71, 16, 12, '♥ 新生命'] },
  // 12-19 使用者：燈塔門上的記號，AI 默默拍下來、只標「……」（之後在雨燕號上找到同樣的筆觸，AI 才說當時覺得不要說出來比較好）
  { img: 'art/tide-emblem.webp', s: 'art/cam-tide-emblem-s.webp', cid: 'HOLO CAM · TIDE', at: '潮汐星　燈塔的門', tm: () => hms(tide().emblem), fc: [20, 22, 56, 50, '……', 'r'], when: () => !!tide().emblem },
];
const camList = () => CAM_LOG.filter(x => !x.when || x.when());
const hms = t => { const d = new Date(t); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':'); };
const camTm = x => typeof x.tm === 'function' ? x.tm() : x.tm;
const camNew = () => !!state.story.camLog && camList().length > (state.story.camN || 4);   // 有沒看過的新照片（舊存檔看過的是開場 4 張）
const camFind = () => !state.story.camLog && 'diary' in notes();   // 該出現壞掉的分頁了
// 12-16 使用者：「▓」字在這個字型裡比字高很多、變成長條 → 手冊裡的損毀資料改畫馬賽克小方塊（跟字一樣高；n＝幾個字寬）
const MOS = n => `<i class="mos" style="--n:${n}"></i>`;
const CN4 = '<i class="cn tl"></i><i class="cn tr"></i><i class="cn bl"></i><i class="cn br"></i>';
const camHud = (x, big) => `<span class="cam-hud">${CN4}<span class="rec"><i></i>REC</span><span class="cid">${x.cid}</span>`
  + (big ? `<span class="tm">${MOS(4)}.${MOS(2)}.${MOS(2)} ${camTm(x)}</span>` : '')   // 縮圖不放時間（下面的說明已經有）
  + (big && x.fc ? `<span class="fc${x.fc[5] ? ' ' + x.fc[5] : ''}" style="left:${x.fc[0]}%;top:${x.fc[1]}%;width:${x.fc[2]}%;height:${x.fc[3]}%">${CN4}<b>${x.fc[4]}</b></span>` : '') + '</span>';
function camView(i) {
  const x = camList()[i], v = document.createElement('div'); v.className = 'camview';
  v.innerHTML = `<div><span class="cam-shot"><img src="${x.img}" alt="">${camHud(x, true)}</span><p>${x.at}</p></div>`;
  v.onclick = () => v.remove(); phone.append(v);
}
async function camOpen() {
  const w = $('bookWin'); if (w.classList.contains('opening')) return;
  $('sideKey').classList.remove('blink');
  for (const k of [0, 1]) { if (k) await ST.wait(180); w.classList.add('opening'); await ST.wait(600); w.classList.remove('opening'); }   // 12-23 劇情檢查 F15：雜訊閃兩下，自己跳到航行紀錄
  state.story.camLog = 1; save(); bookTab = 'cam'; $('bookBody').scrollTop = 0; renderBook();
  // 12-16 使用者：要有感情——AI 是不小心同步過去的、攝影機都是 AI 的眼睛、小小炫耀一下
  await ST.talk([['me', '航行紀錄……？'], ['ai', '啊啊！那個……\n不小心同步過去了……'], ['me', '……我剛醒來的樣子，全都被拍下來了。'], ['ai', '船上的攝影機，都是我的眼睛嘛。'],
    ['ai', '是我拍的，拍得不錯吧？\n是很珍貴的回憶喔！'], ['ai', '……稍微借你看一下。']]);
}
let bookTab = 'log';   // log＝任務＋紀錄（主頁）、id＝證件、cam＝航行紀錄
// 12-17 物資（使用者）：手上所有東西照類別列出來（規劃看類別不看名字）。用不完的寫 ∞；還沒拿過的類別不出現
// 同一天改：手冊只留證件和紀錄，物資搬到控制台的「貨艙」跳窗
const SEED_IC = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M12 3c5 4 6 10 0 18C6 13 7 7 12 3Z" fill="#e8c98a" stroke="#6b4a3f" stroke-width="1.5"/><path d="M12 7v10" stroke="#b58a4a" stroke-width="1.3" stroke-linecap="round"/></svg>';
function itemsHtml(ownedOnly = false) {   // 12-17 使用者：貨艙「僅顯示已持有」（預設勾）＝0 個的不列
  const cell = (ic, name, n) => ownedOnly && n === 0 ? '' : `<div class="gene${n === 0 ? ' out' : ''}${wideName(name)}"><span class="ic">${ic}</span>${name}<span class="n">${n === -1 ? '∞' : n}</span></div>`;   // 用完的變淡
  const secs = [
    ['基因', Object.keys(G.GENES).filter(k => k in state.genes).map(k => cell(vialSVG(k, 16), G.matName(k), state.genes[k]))],
    ['食物', [cell(matIcon(G.BASIC_FOOD), G.matName(G.BASIC_FOOD), -1), ...Object.keys(G.FOODS).filter(k => !G.isBasicFood(k) && !G.PLANETS[k] && k in state.goods).map(k => cell(matIcon(k), G.matName(k), state.goods[k]))]],   // 12-23 分段照資料，不再一個個列
    ['果實', G.PLANET_FRUITS.filter(k => k in state.goods || (k === G.STATION_HOME && G.isOpen(state, 'outdoor'))).map(k => cell(matIcon(k), G.matName(k), state.goods[k] || 0))],
    ['特產', G.PLANET_GOODS.filter(k => k in state.goods).map(k => cell(matIcon(k), G.matName(k), state.goods[k] || 0))],
    ['種子', Object.keys(G.SEEDS).filter(k => k in state.seeds).map(k => cell(SEED_IC, G.SEEDS[k].name, state.seeds[k]))],
    ['零件', Object.keys(G.PARTS).filter(id => rp().parts[id] && !rp().fixed[G.PARTS[id].fix]).map(id => cell(PART_ICON[id].replace('<svg', '<svg width="30" height="30"'), G.PARTS[id].name, 1))],
  ].map(([h, a]) => [h, a.filter(Boolean)]).filter(([, a]) => a.length);
  return '<div class="items">' + secs.map(([h, a]) => `<div class="gsec">${h}</div><div class="ggrid">${a.join('')}</div>`).join('') + '</div>';
}
const ID_PIC = '<img src="art/id-photo.webp" alt="">', ID_PIC_OK = '<img src="art/id-photo-clear.webp" alt="">';   // 12-18 證件照修好＝GPT 原圖（臉只畫嘴巴）   // 12-16 GPT 畫的證件照，臉自己加「資料毀壞」馬賽克（tools-art/id-glitch.cjs）
// ---------- 12-20 主線卡住時的倒數 ----------
// 使用者：「要顯示的是主線硬卡住玩家的部分（比如等待溫溫、太空站充電），直接顯示在畫面上，不要寫在點了出現的介紹內」；資源（羽毛、基因、種植）不用。
// 目前任務 curTask 的 w＝{ t: 等什麼, until: 幾點到, at: 哪個畫面本來就看得到（實驗室的 hatch／study） }，掛在上面那列的手錶圖示下面，每個畫面同一個位置。航行中寫在停靠牌上
const wenwenAt = () => { const r = rp(); return r.singer != null && !r.visit && !G.alienCaught(state) ? r.nextAt : null; };   // 玄鳳唱歌了、溫溫還沒來：幾點來
// 12-21 使用者：「和劇情有關的，手錶裡面也要顯示時間／相關的地方也顯示」→ 手錶任務框等待的那一行後面、場景上相關的東西旁邊也寫。
// w.p＝場景上哪裡：meter 太空站電量表右邊、plate 點心盤上面、tide 燈塔旁邊、route 星圖未知星球的按鈕。
// 同一個畫面只寫一次：相關的東西在畫面上看得到、或開著手錶（任務框裡有），手錶圖示下面的牌子先收起來（跟實驗室一樣）
const waitNow = p => { const k = curTask(), w = k && k.w, t = now(); return w && w.p === p && w.until > t ? w.t + ' ' + fmtClock(w.until - t) : null; };
const inPhone = el => { const r = el.getBoundingClientRect(), P = phone.getBoundingClientRect(); return r.width > 0 && r.left >= P.left && r.right <= P.right && r.top >= P.top && r.bottom <= P.bottom; };   // 整個看得到才算（切到一半的時候牌子還在）
const pMeasure = (c => s => c.measureText(s).width)(Object.assign(document.createElement('canvas').getContext('2d'), { font: '800 11px sans-serif' }));   // 跟 CSS .p-time text 同一個字型
// 場景上的小提示窗（跟培養液那個同一種樣子）：尖角尖端在 (x, y)，dir 'l'＝窗在右邊、尖角指左；'r'＝窗在左邊、尖角指右；'d'＝窗在上面、尖角指下。txt＝null 收起來。回傳：畫面上看得到
function pTime(id, txt, x, y, dir) {
  const g = $(id); if (!g) return false;
  g.classList.toggle('show', txt != null); if (txt == null) return false;
  const [sh, bg, tip, tx] = g.children, w = Math.ceil(pMeasure(txt)) + 12, h = 17;
  const bx = dir === 'l' ? x + 5 : dir === 'r' ? x - 5 - w : x - w / 2, by = dir === 'd' ? y - 5 - h : y - h / 2;
  for (const r of [sh, bg]) { r.setAttribute('x', bx); r.setAttribute('width', w); r.setAttribute('height', h); }
  sh.setAttribute('y', by + 1.5); bg.setAttribute('y', by);
  tip.setAttribute('d', dir === 'd' ? `M${x} ${y}L${x - 4} ${y - 5.5}H${x + 4}Z` : `M${x} ${y}L${x + (dir === 'l' ? 5.5 : -5.5)} ${y - 4}V${y + 4}Z`);
  tx.setAttribute('x', bx + w / 2); tx.setAttribute('y', by + 12.5); if (tx.textContent !== txt) tx.textContent = txt;
  return view === 'planet' && $('lobby').hidden && inPhone(g);
}
let taskSeen = '';
function waitTick() {
  const k = curTask(), w = k && k.w, t = now(), tag = $('watchTag'), on = !!w && w.until > t, clock = on ? fmtClock(w.until - t) : '', book = $('bookVeil').classList.contains('show');
  const pi = rp().slots.findIndex(x => x && x.id === 'teacup'), pg = pi >= 0 && slotGeo(pi), rb = $('routeBtn');
  if (rb) rb.textContent = waitNow('route') || '座標不完整';
  const seen = [pTime('stTime', on && w.p === 'meter' ? clock : null, 729, 451.5, 'l'),   // 電量表跟培養液的燈一樣，旁邊寫時間就看得懂
    pTime('plateTime', on && w.p === 'plate' && pg ? w.t + ' ' + clock : null, pg ? pg.X(pg.A.img.w / 2) : 0, pg ? pg.Y(0) : 0, 'd'),
    pTime('tideTime', on && w.p === 'tide' ? w.t + ' ' + clock : null, 199, 146, 'r'),   // 燈塔右邊是太空船，放左邊
    !!rb && on && w.p === 'route' && view === 'bridge' && inPhone(rb)].some(Boolean);
  tag.hidden = !on || book || seen || (view === 'lab' && w.at === labMode);
  if (!tag.hidden) tag.textContent = w.t + ' ' + clock;
  if (book) { const h = taskHtml(), el = $('bookBody').querySelector('.task'); if (el && taskSeen !== h) el.outerHTML = h; taskSeen = h; }   // 開著手錶：時間每秒走；等到了換成下一步
}
setInterval(waitTick, 500);
// 12-17 使用者選 B：手冊上面釘「目前任務」（照主線進度算，做完打勾）＋下面紀錄。d：true＝做完、'q'＝還不知道在哪
// 12-28 到了要用牠的星球，牠卻被留在房間 → 告訴玩家怎麼放牠出來
const FREE_TIP = '在名單點牠，按「自由活動」';
const stuckIn = (pl, birds) => state.docked === pl && birds.length > 0 && birds.every(b => b.stay || G.birdLoc(b) !== 'ship') && birds.some(b => b.stay && G.birdLoc(b) === 'ship');
function curTask() {
  const R = rp(), f = r9(), lv = G.chargeLevel(state, now()), got = state.lobby ? Object.keys(state.lobby).length : 0;
  const fixList = () => [['太陽能板：印支架，裝上去', !!R.fixed.panel], ['圓頂：印玻璃片，補上破洞', !!R.fixed.dome],
    G.alienCaught(state) ? ['主電池：溫溫送回來了，裝上去', !!R.fixed.battery] : ['主電池：不見了', 'q']];
  if (!G.lobbyDone(state)) return { t: '調查太空站', a: [['走進山丘上的太空站', got > 0], [`撿起大廳地上的東西（${got}/${G.LOBBY_ITEMS.length}）`, false]] };
  if (!(R.fixed.panel && R.fixed.dome)) return { t: '修好太空站', a: fixList() };
  if (!G.alienCaught(state) && !f.window) return { t: '大廳好像有動靜', a: [['回太空站的大廳看看', false]] };
  if (!G.alienCaught(state)) {
    const tiel = tielBird(), placed = R.slots.some(x => x && x.id === 'teacup'), egg = !tiel && tielEgg() && !G.eggReady(state, now()) && state.incubator.readyAt, come = wenwenAt();
    return { t: '作戰計畫', w: come ? { t: '等溫溫', until: come, p: 'plate' } : egg ? { t: '孵蛋中', until: egg, at: 'hatch' } : null, a: [['印「暖暖點心盤」', placed || G.spareFurniture(state, 'teacup') > 0], [`放在${jungleName()}的空地`, placed],
      ...(tiel ? [] : [[egg ? '等冠羽的蛋孵出來' : tielEgg() ? '冠羽的蛋孵好了，去實驗室看看' : '孵一隻會吹口哨的鳥', false, !!egg]]),
      [`帶${tiel ? '玄鳳' : '會吹口哨的鳥'}下來唱歌`, R.singer != null], [R.visit ? '溫溫來了！到外面看看' : '等溫溫來吃', false, !!come]] };
  }
  if (!R.fixed.battery) return { t: '修好太空站', a: fixList() };
  if (lv < 1) return { t: '太空站充電中', w: { t: '充電中', until: G.chargeEnd(state), p: 'meter' }, a: [['等電池充飽', false, 1]] };
  if (!f.power) return { t: '太空站充飽電了', a: [[`到${jungleName()}外面看看`, false]] };
  if (!G.isOpen(state, 'station')) return { t: '叫醒太空站', a: [['進太空站的大廳看看', false]] };
  const a = [['找一隻鳥搬去太空站，陪小管家', G.stationCount(state) > 0], ['讓一隻鳥到外面玩', !!f.outSeat]];
  const store = f.storeroom ? [['小管家在整理倉庫……', 'q']] : [];   // 12-24：叫醒小管家時埋的問題，拿到觀測紀錄前一直掛著
  if (!a.every(x => x[1] === true)) return { t: '讓叢林星熱鬧起來', a: [...a, ...store] };
  // 12-19 之後的主線：觀測紀錄 → 潮汐星 → 燈塔 → 雪晶星
  const T = tide(), landed = id => !!(state.story.landed && state.story.landed[id]);
  // 12-21 使用者問「是不是沒有去第二顆星球的劇情」：熱鬧起來之後到觀測紀錄之前，劇情只在特定畫面自動觸發，手錶以前寫「暫時沒有」→ 補上。
  // 順序跟 storyFree 一樣：叢林果 → 進實驗室開研究 → 研究好一張設計圖、進實驗室開種植 → 種下第一顆種子 → 進太空站大廳（小管家給觀測紀錄）
  // 12-21 使用者：「種植就好了，不用等收成／收成搬到支線去，不要卡主線進度」→ 不等收成、不倒數
  if (!G.isOpen(state, 'obs') && !landed('tide')) {
    if (!G.isOpen(state, 'study')) return { t: '帶回叢林果', a: [['等外面的鳥帶回叢林果', !!state.story.gotGoods || state.goods.jungle > 0], ['回實驗室看看', false], ...store] };
    if (!G.isOpen(state, 'plant')) {
      const c = state.study.cur, done = G.studiedAny(state);
      return { t: '資料修復機', w: c && !done ? { t: '研究中', until: c.until, at: 'study' } : null, a: [['到實驗室研究一張設計圖', !!c || done], [done ? '研究好了，回實驗室看看' : '等研究好', false, !!c && !done], ...store] };
    }
    const planted = firstPlant();
    return { t: '第一次種植', a: [[planted || G.seedCount(state) > 0 ? '在實驗室種下種子' : '等外面的鳥帶回種子', planted], ['回太空站的大廳看看', false], ...store] };
  }
  const fix = t => { const c = state.study.cur, on = c && G.STUDY[c.id].record, pz = Object.keys(state.study.paused || {}).some(k => G.STUDY[k].record);   // 12-23 紀錄暫停中：要自己回去按繼續
    return { t, w: on ? { t: '修復中', until: c.until, at: 'study' } : null, a: [[on ? '等資料修復機修好' : pz ? '到實驗室按「繼續研究」' : '到實驗室研究觀測紀錄', false, on]] }; };
  const go = id => { const tr = state.travel; return { t: '去' + pName(id), a: [[tr && tr.to === id ? '航行中' : '到控制台，前往' + pName(id), false]] }; };
  if (G.isOpen(state, 'obs') && !G.recordDone(state, 'tide')) return fix('修好觀測紀錄');
  if (G.recordDone(state, 'tide') && !landed('tide')) return go('tide');
  if (landed('tide') && !T.emblem) return { t: '調查潮汐星', a: [['到潮汐星外面看看', false]] };
  if (T.emblem && !T.lit) { const up = G.bigTide(state, now()); return { t: '點亮燈塔', w: up ? null : { t: '等大潮', until: T.tideAt, p: 'tide' }, a: [[up ? '大潮來了！去點燈塔' : '等大潮', false, !up]] }; }
  if (T.lit && !G.isOpen(state, 'obs2')) return { t: '燈塔裡面', a: [['再去燈塔看看', false]] };
  if (G.isOpen(state, 'obs2') && !G.recordDone(state, 'snow')) return fix('修好燈塔的觀測紀錄');
  if (G.recordDone(state, 'snow') && !landed('snow')) return go('snow');
  const S = snow(), warm = G.warmBirds(state).length > 0;
  if (landed('snow') && !S.ball) return { t: '讓鳥鳥不怕冷', a: [['回實驗室想辦法', !!state.story.labFood], ['孵蛋時加' + G.matName('jungle') + '×' + G.hatchDose('jungle'), warm], [stuckIn('snow', G.warmBirds(state)) ? FREE_TIP : '帶不怕冷的鳥到雪晶星', false]] };
  if (S.ball && !S.inside) return { t: '小木屋', a: [['再去小木屋看看', false]] };
  if (G.isOpen(state, 'obs3') && !G.recordDone(state, 'four')) return fix('修好小木屋的觀測紀錄');
  // 12-19 小樣：月塵星。12-20：半個座標之後、AI 找到航線殘片前也寫還要多久（原本是「暫時沒有」）
  const M = moon();
  if (state.story.fourTold && !G.isOpen(state, 'route')) { const ok = G.routeReady(state, now()); return { t: '另一半座標', w: ok ? null : { t: '找座標', until: G.routeAt(state), p: 'route' }, a: [[ok ? '回房間看看' : '等 AI 小鳥翻完船上的資料', false, !ok]] }; }
  if (G.isOpen(state, 'route') && !G.recordDone(state, 'dune')) return fix('修好航線殘片');
  if (G.recordDone(state, 'dune') && !landed('dune')) return go('dune');
  if (landed('dune') && !M.dome) return { t: '調查月塵星', a: [['到月塵星外面看看', false]] };
  if (M.dome && !M.sasa) return { t: '筆記裡的沙沙', a: [['孵一隻用月塵的鳥', state.birds.some(G.isMoonBird)], [stuckIn('dune', state.birds.filter(G.isMoonBird)) ? FREE_TIP : '帶牠到月塵星的沙地上玩', false]] };
  if (M.sasa && !M.arch) return { t: '沙沙', a: [['看看沙沙在拱門下做什麼', false]] };
  if (G.nextDream(state)) return { t: '好睏……', a: [['回房間躺一下', false]] };   // 12-24 第二輪 bug 9：有夢在等（不講夢的內容）
  return null;
}
function taskHtml() {
  const k = curTask();
  if (!k) return '<div class="task"><h4>目前任務</h4><b>暫時沒有</b><p>四處走走，陪陪鳥鳥吧。</p></div>';
  const left = k.w && k.w.until > now() ? fmtClock(k.w.until - now()) : '';   // 12-21 等待的那一行（第三格）後面寫還剩多久
  return `<div class="task"><h4>目前任務</h4><b>${k.t}</b><ul>${k.a.map(([x, d, wt]) => `<li${d === true ? ' class="ok"' : d === 'q' ? ' class="q"' : ''}>${x}${wt && left ? `<em>${left}</em>` : ''}</li>`).join('')}</ul></div>`;
}
function renderBook() {
  const n = notes(), ks = Object.keys(n), unread = ks.filter(k => !n[k]).length, cl = state.story.camLog;
  if (bookTab === 'cam' && !cl) bookTab = 'log';
  if (bookTab === 'mem' && !G.memStarted(state).length) bookTab = 'log';
  $('bookT').textContent = bookTab === 'cam' ? 'CAM LOG' : bookTab === 'id' ? 'CREW WATCH · ID' : bookTab === 'mem' ? 'CREW WATCH · MEMORY' : 'CREW WATCH';
  $('memChip').hidden = bookTab !== 'log' || !G.memStarted(state).length; $('memChip').classList.toggle('new', memNew());
  $('idChip').classList.toggle('back', bookTab !== 'log'); $('idChip').querySelector('b').textContent = bookTab === 'log' ? '證件' : '‹ 返回';
  if (bookTab === 'cam') { state.story.camN = camList().length; save(); }
  $('sideKey').classList.toggle('blink', camFind() || camNew()); $('sideKey').classList.toggle('on', bookTab === 'cam');
  if (bookTab === 'cam') { $('bookBody').innerHTML = camList().map((x, i) => `<button class="cam-item" data-i="${i}"><span class="cam-shot"><img src="${x.s}" alt="">${camHud(x)}</span><span class="cam-cap">${x.at}<small>${camTm(x)}</small></span></button>`).join(''); return; }
  if (bookTab === 'mem') { state.mem.look = now(); save(); $('bookBody').innerHTML = memHtml(); return; }
  const fx = G.idFixed(state), hi = idFlash; idFlash = null;   // 12-18 記憶：一段回憶全部找到，證件修好一格
  if (bookTab === 'id') { $('bookBody').innerHTML = `<div class="idcard"><div class="id-pic${hi === 'face' ? ' fixing' : ''}">${fx.has('face') ? ID_PIC_OK : ID_PIC}</div><p class="id-no">ID S${MOS(2)}-X${MOS(1)}Q${MOS(1)} · CREW</p><dl><dt>名字</dt><dd class="bad">${MOS(3)}</dd><dt>職業</dt><dd>科學家</dd><dt>所屬</dt>${fx.has('team') ? `<dd class="fixed${hi === 'team' ? ' fixing' : ''}">歸巢計畫</dd>` : `<dd class="bad">${MOS(2)}計畫</dd>`}<dt>冷凍時間</dt><dd class="bad">讀取失敗</dd></dl></div>`; return; }
  $('bookBody').innerHTML = taskHtml() + (ks.length ? `<div class="gsec">紀錄${unread ? `<i class="cnt">${unread}</i>` : ''}</div>` : '')
    + ks.slice().reverse().map(k => { const x = NOTES[k]; return `<div class="log-item${n[k] ? '' : ' new'}"><span class="log-ic">${x.ic === 'battery' ? PART_ICON.battery : LOG_IC[x.ic]}</span><div><b>${x.t}</b><p>${x.d()}</p><small>${x.at}</small></div></div>`; }).join('');
}
const bookGo = t => { bookTab = t; $('bookBody').scrollTop = 0; renderBook(); };
const readNotes = () => { const n = notes(); for (const k in n) n[k] = 1; save(); };
$('watchBtn').onclick = () => { bookTab = 'log'; renderBook(); $('bookVeil').classList.add('show'); $('bookBody').scrollTop = 0;   // 12-23 小安 #7：要在打開之後才歸零（藏著的時候設了不算，瀏覽器會還原上次滑到的地方）
  if (camFind()) camOpen(); };   // 12-23 劇情檢查 F15：讀到日誌卡以後第一次打開手錶（兩位玩家都沒去按側鍵）
$('idChip').onclick = () => { if (bookTab === 'log') readNotes(); bookGo(bookTab === 'log' ? 'id' : 'log'); };
$('memChip').onclick = () => { readNotes(); bookGo('mem'); };
// 側鍵：讀到日誌卡之前按了沒反應；之後閃粉紅光，第一次按＝AI 招認不小心同步了；打開之後再按＝航行紀錄／回主頁切換
$('sideKey').onclick = () => {
  if (state.story.camLog) { if (bookTab === 'log') readNotes(); flash($('bookWin'), 'opening', 600); bookGo(bookTab === 'cam' ? 'log' : 'cam'); return; }
  if (camFind()) { if (bookTab === 'log') readNotes(); camOpen(); return; }
  innerPop($('sideKey'), '（……沒反應。）', true);
};
$('bookBody').onclick = e => { const it = e.target.closest('.cam-item'); if (it) camView(+it.dataset.i); const d = e.target.closest('[data-dream]'); if (d) memPhoto(d.dataset.dream); };
$('bookClose').onclick = () => { $('bookVeil').classList.remove('show'); if (bookTab === 'log') readNotes(); renderWatch(); };
// ---------- 12-18 記憶（需求 C10「記憶碎片」；規則在 core MEMORIES）----------
// 使用者 12-18：不是實體碎片；主角想知道自己是誰，做了夢境列印機（3D 列印機加裝，手錶記睡覺的腦波），把夢印出來，再拿著夢的片段到太空船各處找自己的蛛絲馬跡。
// 夢（回到房間時播）→ 設計室「夢境」印成照片（模糊）→ 照片裡是太空船的某個地方，到那裡點閃光 → 找到以前的生活痕跡，照片變清楚、回憶補一句
// → 一段回憶全部找到，證件修好一格。什麼時候做夢＝之後的星球（還沒做）；小樣 ?debug&dream=launch1,launch2 測。台詞是草稿（使用者還沒看）
// AI 怎麼想起來：使用者說之後再想，這裡 AI 只照平常的樣子說話，不給它記憶。
const PLACE_NAME = { room: '房間', lab: '實驗室', shop: '設計室', bridge: '控制台' };
const DREAM_TEXT = {
  launch1: { say: ['好吵。', '窗外的天空灰灰的，好多人在揮手。', '廣播說：「▓▓計畫，雨燕號，準備出發。」', '我抓著板夾，手一直在抖。'], wake: '（……出發？去哪裡？）',
    hint: '（拱形的大窗……是控制台？）',
    find: [['me', '窗框角落，有一張舊貼紙。'], ['me', '一隻鳥，往巢的方向飛回去。下面寫著——'], ['me', '「歸巢」。'], ['think', '（夢裡廣播說的，就是這兩個字。）']],
    line: '廣播說：「歸巢計畫，雨燕號，準備出發。」灰灰的天空下，好多人在揮手。' },
  launch2: { say: ['有人把一張貼紙，「啪」地拍在我的板夾上。', '「雨燕！我們這艘叫雨燕號喔！」', '笑得好大聲。'], wake: '（……是誰？）',
    hint: '（綠色的光……是實驗室的培育機？）',
    find: [['me', '培育機的底座旁邊，貼著一張褪色的貼紙。'], ['me', '……一隻雨燕。'], ['ai', '咦？那裡什麼時候有貼紙的？\n那個角度，我的攝影機剛好拍不到耶。'], ['think', '（跟夢裡那張，一模一樣。）']],
    line: '有人在我的板夾上貼了一隻雨燕：「我們這艘叫雨燕號喔！」' },
  launch3: { say: ['窗外的星星，一下子被拉成一條一條的線。', '「抓好喔。」', '我緊緊抓著椅子。那個人卻在笑。'], wake: '（……那個笑聲，好懷念。）',
    hint: '（圓圓的窗……是房間的窗？）',
    find: [['me', '窗框上，刻著一排小小的線。'], ['me', '一、二、三……七條。'], ['think', '（……躍遷。一次躍遷，刻一條。）'], ['think', '（夢裡那個笑聲……就是在這裡。）']],
    line: '第一次躍遷，星星拉成了線。那個人笑著，在窗框刻下第一條。' },
  smile1: { say: ['機器嗡嗡響。', '有人捧著一個印歪的杯子，得意得不得了。', '「送你！世界上第一個用羽毛印的杯子！」', '……杯子在漏水。'], wake: '（……杯子？）',
    hint: '（這台機器……是設計室的列印機？）',
    find: [['me', '列印機的名牌底下，有人用筆寫了一行字。'], ['me', '「禁止印杯子！」'], ['ai', '……我最得意的列印機，被寫字了？'], ['think', '（是我寫的。……因為那個杯子，一直漏水。）']],
    line: '那個人用列印機印了一個會漏水的杯子送我。後來，我在機器上寫了：禁止印杯子。' },
  smile2: { say: ['「看鏡頭！」', '閃光燈一亮，我還來不及擺好表情。', '「這張好醜，刪掉啦。」', '「才不要。」'], wake: '（……照片？）',
    hint: '（牆上那個螢幕……是房間？）',
    find: [['me', '螢幕後面，夾著一張照片。'], ['me', '是印出來的照片，不是存在電腦裡的。'], ['me', '一個人的臉，被水暈開了。另一個——'], ['think', '（是我。我在笑。）']],
    line: '「看鏡頭！」閃光燈一亮。照片裡的我在笑，旁邊那個人的臉被水暈開了。' },
  smile3: { say: ['實驗室的燈好白。', '我把一管綠綠的東西舉高，對著光看。', '旁邊有人在哼歌，跑調了。', '我說小聲一點，結果唱得更大聲。'], wake: '（……雪球哼的，就是這首。）',
    hint: '（一排試管……是實驗室的基因倉庫？）',
    find: [['me', '基因倉庫的玻璃上，貼著一張便條紙。'], ['me', '畫了好多音符，寫著「溫泉之歌」。'], ['think', '（溫泉……溫溫？）'], ['think', '（跑調的地方，連音符都畫歪了。）']],
    line: '實驗室裡，那個人一邊哼著溫泉的歌，一邊跑調。我說小聲一點，結果唱得更大聲。' },
  // 12-19 小樣：月塵星（第四顆星球提案.md）。圓頂的筆記 → moon1、沙沙 → moon2、沙沙坐在拱門下 → moon3
  moon1: { say: ['實驗室的燈，亮了一整晚。', '我盯著一管銀色的東西。它一直在晃。', '「還是不穩定……」', '有人把一杯熱熱的東西，放在我手邊。「先睡啦。」'], wake: '（……那管銀色的，是月塵？）',
    hint: '（玻璃罩子……是實驗室的培育機？）',
    find: [['me', '培育機的蓋子內側，用筆寫著一排數字。'], ['me', '前面的都劃掉了。\n只有最後一個，被圈了起來——', null, { fx: () => document.querySelector('.mem-find .mf-card').classList.add('draw') }], ['me', '「41」。'], ['think', '（四十一次……我試了這麼多次？）'], ['ai', '……難怪筆記寫了那麼多頁。']],
    line: '實驗室的燈亮了一整晚。我盯著那管月塵：「還是不穩定……」' },
  moon2: { say: ['細沙在腳邊，慢慢往上飄。', '一對大耳朵，從沙丘後面探出來。', '「沙沙！今天也來了啊。」', '那個人笑著，伸手摸牠的耳朵。'], wake: '（……沙沙，以前就認識我？）',
    hint: '（圓圓的窗……是房間的窗？）',
    find: [['me', '窗框下面的縫裡，卡著一點銀色的沙。'], ['me', '……是月塵星的沙。'], ['think', '（以前，我把牠的沙帶回來過。）']],
    line: '沙沙每天都來。那個人笑著摸牠的耳朵：「今天也來了啊。」' },
  moon3: { say: ['控制台的大窗外，那顆有光環的大行星，剛好框在正中間。', '有人拿著筆，在角落畫了一個東西。', '「這是我們的記號！」', '……那是鳥，還是太空船？'], wake: '（……那個記號，好像在哪裡看過。）',
    hint: '（一排按鈕和拉桿……是控制台？）',
    find: [['me', '控制台的角落，有一個用筆畫的記號。'], ['me', '這個……潮汐星的燈塔上也有。', null, { fx: () => emblemPin() }],
      ['ai', '……在燈塔看到的時候，我就認出來了。\n這個記號，一直畫在我的控制台上。', 'muse'], ['me', '那你怎麼沒說？'],
      ['ai', '……總覺得，不要說出來比較好。\n不知道為什麼。', 'muse'], ['me', '……下次想到什麼，要跟我說喔。'], ['ai', '……嗯，說好了。']], pause: 800,
    line: '那個人在控制台的角落畫了一個記號：「這是我們的記號！」' },
};
// 一段回憶全部找到：主角想起來一點，證件修好一格
const MEM_END = {
  launch: [['think', '（歸巢計畫。雨燕號。……出發那天。）'], ['me', '我是……歸巢計畫的科學家。'], ['me', '大家分頭出發，去找讓泰拉星好起來的方法。'], ['ai', '歸巢……是要回家的意思嗎？'], ['me', '……嗯。找到方法，再飛回去。'],
    ['think', '（……我還沒找到。得快一點，大家還在等。）'], ['ai', '手錶上的證件，「所屬」讀得到了耶！', null, { pre: 800 }]],
  smile: [['think', '（照片裡在笑的人，是我。）'], ['think', '（那時候……我常常笑嗎？）'], ['think', '（旁邊那個人……現在在哪裡？）'], ['ai', '手錶上的證件照修好了！', null, { pre: 800 }], ['ai', '船長原來是這樣笑的啊。']],
  moon: [['think', '（筆記、沙沙、那個記號……）'], ['me', '那時候，我們每天都在等它穩定下來。'], ['ai', '……船長，你剛剛說「我們」？', null, { bird: 1 }], ['me', '……我也不知道，為什麼會說「我們」。']],   // 不修證件（12-19 提案：冷凍時間留給第五章）
};
// 第一個夢之後：主角想記起來 → 夢境列印機
const DREAM_FIRST = [['ai', '船長，你剛剛在說夢話喔。一直說「出發、出發」。'], ['me', '我夢到……一些事。可是一醒來，就快忘光了。'], ['me', '我想記起來。我是誰、為什麼會在這裡。'],
  ['me', '……要是能把夢印出來就好了。'], ['ai', '把夢……印出來？'], ['me', '手錶會記睡覺時的腦波。接到列印機上，說不定印得出畫面。'],
  ['think', '（……我怎麼會知道這種事？）'], ['ai', '船長要改造我最得意的列印機？'], ['ai', '……好啦，借你。印壞了要賠我喔。']];
// 夢的照片（120×90）：畫太空船的某個地方，讓玩家認得出要去哪裡找。還沒找到線索時整張模糊
// 12-19 月塵星：控制台角落用筆畫的記號（跟潮汐星燈塔門上的一樣：圓身體、玻璃罩、窗、翅膀、星星尾巴）
const MARK = '<g fill="none" stroke="#6f8fd6" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><ellipse rx="26" ry="15"/><path d="M-20-3Q-18-13-8-13Q2-12 3-3Z" fill="#c9d6f4"/><circle cx="8" cy="-1" r="2.6"/><circle cx="14.5" cy="-1" r="2.6"/><circle cx="21" cy="-1" r="2.6"/><path d="M8-14L24-28L20-10"/>'
  + '<path d="M-24 2Q-38-4-47 0Q-45 8-38 9Q-36 15-28 13Q-25 16-20 11"/><path d="M24 2Q37-9 48-10Q46 0 40 6Q38 13 30 12Q27 15 22 10"/><path d="M-7 14L-11 30L0 23L10 30L7 14"/><path d="M-26-22L-23-17M-35-12L-29-10M-28 26L-24 21M26 22L31 25"/></g>';
const PHOTO = {
  launch1: `<rect width="120" height="90" fill="#ddd3f7"/><path d="M16 90V42Q16 12 60 12Q104 12 104 42V90Z" fill="#8f8aa6"/><ellipse cx="60" cy="90" rx="42" ry="30" fill="#f7a8bb"/><ellipse cx="60" cy="92" rx="30" ry="16" fill="#ffd9a8"/>
    <g fill="#5a4f93">${[24, 34, 44, 54, 64, 74, 84, 94].map((x, i) => `<circle cx="${x}" cy="${66 + (i % 2) * 3}" r="3.6"/><rect x="${x - 4.5}" y="${70 + (i % 2) * 3}" width="9" height="14" rx="4"/><path d="M${x + 3} ${70 + (i % 2) * 3}l${i % 3 ? 4 : -3} -8" stroke="#5a4f93" stroke-width="2.2" stroke-linecap="round"/>`).join('')}</g>
    <g>${[[30, 30, '#ffe59a'], [48, 22, '#fff'], [70, 28, '#8fdccb'], [86, 36, '#ffe59a'], [40, 44, '#8fdccb'], [78, 50, '#fff'], [58, 40, '#ffe59a']].map(([x, y, c], i) => `<rect x="${x}" y="${y}" width="4" height="2.4" fill="${c}" transform="rotate(${i * 37} ${x} ${y})"/>`).join('')}</g>
    <path d="M16 90V42Q16 12 60 12Q104 12 104 42V90" fill="none" stroke="#7d6fc6" stroke-width="5"/><path d="M60 13V82" stroke="#7d6fc6" stroke-width="3"/><rect y="82" width="120" height="8" fill="#b7aae6"/>`,
  launch2: `<rect width="120" height="90" fill="#2f2e57"/><rect x="72" y="6" width="38" height="66" rx="12" fill="#45a693"/><rect x="78" y="12" width="26" height="54" rx="9" fill="#8fdccb" opacity=".8"/><rect x="68" y="70" width="46" height="12" rx="4" fill="#6b6aa8"/>
    <g transform="rotate(-8 40 54)"><rect x="14" y="22" width="52" height="64" rx="4" fill="#f3e3c8" stroke="#6b4a5f" stroke-width="2"/><rect x="30" y="17" width="20" height="9" rx="2" fill="#a99ae0" stroke="#6b4a5f" stroke-width="1.6"/>
    <path d="M22 34h36M22 41h30M22 48h34" stroke="#cdb894" stroke-width="2" stroke-linecap="round"/><circle cx="40" cy="66" r="12" fill="#fff" stroke="#7fb3e0" stroke-width="2"/>
    <path d="M30 66q6-5 10-1q4-5 10 1l-4 1l5 4q-6 1-11-2q-5 3-11 2l5-4z" fill="#3f6fb5"/></g>`,
  launch3: `<rect width="120" height="90" fill="#efeafd"/><circle cx="60" cy="45" r="34" fill="#3b3a6b" stroke="#cfc3f2" stroke-width="8"/><circle cx="60" cy="45" r="30" fill="none" stroke="#a99ae0" stroke-width="1.5"/>
    <g stroke-linecap="round">${Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.283 + .2, c = ['#fff', '#f7a8bb', '#7ff0dc'][i % 3], r0 = 6 + (i % 3) * 3, r1 = 22 + (i % 2) * 5; return `<line x1="${(60 + Math.cos(a) * r0).toFixed(1)}" y1="${(45 + Math.sin(a) * r0).toFixed(1)}" x2="${(60 + Math.cos(a) * r1).toFixed(1)}" y2="${(45 + Math.sin(a) * r1).toFixed(1)}" stroke="${c}" stroke-width="${1.4 + (i % 2)}"/>`; }).join('')}</g>
    ${[[60, 7], [60, 83], [22, 45], [98, 45]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#a99ae0"/>`).join('')}`,
  smile1: `<rect width="120" height="90" fill="#fdf1f5"/><rect x="18" y="16" width="7" height="60" fill="#cfc3f2" stroke="#6b4a5f" stroke-width="1.6"/><rect x="95" y="16" width="7" height="60" fill="#cfc3f2" stroke="#6b4a5f" stroke-width="1.6"/>
    <rect x="12" y="8" width="96" height="10" rx="3" fill="#e4dcf8" stroke="#6b4a5f" stroke-width="1.8"/><rect x="54" y="18" width="12" height="7" rx="2" fill="#b3a6e0" stroke="#6b4a5f" stroke-width="1.4"/><path d="M56 25L44 70h32L64 25z" fill="#7ff0dc" opacity=".35"/>
    <rect x="12" y="72" width="96" height="9" rx="3" fill="#a99ae0" stroke="#6b4a5f" stroke-width="1.8"/><path d="M46 46l26 -3l-2 27l-22 2z" fill="#fffaf2" stroke="#6b4a5f" stroke-width="2" stroke-linejoin="round"/><path d="M52 66c1-7 6-10 9-11c-1 5-4 9-9 11z" fill="#f29bb2" stroke="#6b4a5f" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M71 50q9 1 7 9q-2 6 -8 5" fill="none" stroke="#6b4a5f" stroke-width="2.2"/><path d="M50 74q1 4 0 6M57 74q2 3 1 7" stroke="#6fc7ef" stroke-width="2.2" stroke-linecap="round"/>`,
  smile2: `<rect width="120" height="90" fill="#e6dff9"/><rect x="74" y="8" width="38" height="26" rx="4" fill="#fff" stroke="#a99ae0" stroke-width="2"/><rect x="78" y="12" width="30" height="18" rx="2" fill="#3b3a6b"/><path d="M80 22h6l2 -4l3 8l2 -4h13" fill="none" stroke="#7ff0dc" stroke-width="1.4"/>
    <circle cx="42" cy="48" r="13" fill="#9084c0"/><path d="M20 90q2 -24 22 -26q20 2 22 26z" fill="#9084c0"/><circle cx="74" cy="52" r="12" fill="#7b6aa0"/><path d="M84 56q6 3 4 9" stroke="#7b6aa0" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M54 90q2 -22 20 -24q18 2 20 24z" fill="#7b6aa0"/>
    <circle cx="30" cy="22" r="20" fill="#fff" opacity=".7"/><path d="M30 6l3 12l12 4l-12 4l-3 12l-3 -12l-12 -4l12 -4z" fill="#fff"/>`,
  smile3: `<rect width="120" height="90" fill="#f2fbff"/><circle cx="58" cy="32" r="30" fill="#fff"/><circle cx="58" cy="32" r="20" fill="#fffdf0"/>
    <g transform="rotate(14 58 40)"><rect x="52" y="10" width="12" height="42" rx="6" fill="#dff6f1" stroke="#45a693" stroke-width="2"/><rect x="54" y="28" width="8" height="22" rx="4" fill="#8fdccb"/></g>
    <ellipse cx="62" cy="62" rx="12" ry="9" fill="#ffe3d3" stroke="#d9a78f" stroke-width="1.6"/>
    <g fill="#a99ae0">${[[88, 26, -12], [98, 44, 18], [84, 58, -24]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="4" ry="3"/><rect x="${x + 3}" y="${y - 14}" width="1.8" height="14"/></g>`).join('')}</g>
    <rect y="74" width="120" height="16" fill="#3b3a6b"/>${[18, 34, 50].map(x => `<rect x="${x}" y="76" width="8" height="12" rx="3" fill="#8fdccb"/>`).join('')}`,
};
// 找到的蛛絲馬跡（160×120）
const TRACE = {
  launch1: `<rect width="160" height="120" fill="#3b3a6b"/>${[[70, 14], [118, 26], [140, 60], [96, 8], [150, 12]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff"/>`).join('')}
    <path d="M0 0h34v86h126v34H0z" fill="#cfc3f2"/><path d="M34 0v86h126" fill="none" stroke="#a99ae0" stroke-width="4"/>
    <g transform="rotate(-6 72 74)"><circle cx="72" cy="74" r="27" fill="#f4ecdf" stroke="#d9cbb3" stroke-width="2" stroke-dasharray="5 3"/><path d="M58 84q14 9 28 0" fill="none" stroke="#a9805f" stroke-width="5" stroke-linecap="round"/>
    <path d="M56 82l6 -2M84 82l5 -3M66 88l-2 3M78 88l3 3" stroke="#a9805f" stroke-width="2" stroke-linecap="round"/><path d="M62 62q-10 -6 -14 -14" fill="none" stroke="#d9b8c0" stroke-width="1.6" stroke-dasharray="2 3"/>
    <path d="M60 64q4 -6 9 -3q3 -6 9 -1l-4 1l4 4q-5 1 -9 -1q-4 3 -9 0z" fill="#e8a0b2"/><text x="72" y="104" text-anchor="middle" font-size="11" font-weight="800" fill="#9b7a68">歸巢</text></g>
    <path d="M94 54l8 -6l2 10z" fill="#fff" opacity=".7"/>`,
  launch2: `<rect width="160" height="120" fill="#4a4a7a"/><rect y="0" width="160" height="10" fill="#5c5b94"/>${[16, 144].map(x => `<circle cx="${x}" cy="20" r="3" fill="#6b6aa8"/><circle cx="${x}" cy="100" r="3" fill="#6b6aa8"/>`).join('')}
    <g transform="rotate(-5 80 62)"><rect x="40" y="34" width="80" height="56" rx="10" fill="#e3ecf6" opacity=".92"/><path d="M52 66q10 -10 22 -4q10 -12 24 -2l-8 2l10 10q-12 2 -24 -4q-12 6 -24 2z" fill="#6b8fc8"/>
    <circle cx="69" cy="60" r="1.6" fill="#fff"/><text x="80" y="84" text-anchor="middle" font-size="9" font-weight="800" fill="#7d93b8" letter-spacing="1">雨燕號</text></g><path d="M108 34l10 0l0 8z" fill="#cfd9e6"/>`,
  launch3: `<rect width="160" height="120" fill="#efeafd"/><circle cx="160" cy="150" r="120" fill="#3b3a6b"/><circle cx="160" cy="150" r="120" fill="none" stroke="#cfc3f2" stroke-width="26"/><circle cx="160" cy="150" r="107" fill="none" stroke="#a99ae0" stroke-width="2"/>
    <g stroke="#7d6fc6" stroke-width="2.6" stroke-linecap="round">${Array.from({ length: 7 }, (_, i) => { const a = 3.55 + i * .085, x = 160 + Math.cos(a) * 120, y = 150 + Math.sin(a) * 120, dx = Math.cos(a) * 8, dy = Math.sin(a) * 8; return i === 4 ? '' : `<line x1="${(x - dx).toFixed(1)}" y1="${(y - dy).toFixed(1)}" x2="${(x + dx).toFixed(1)}" y2="${(y + dy).toFixed(1)}"/>`; }).join('')}
    <line x1="${(160 + Math.cos(3.55) * 116).toFixed(1)}" y1="${(150 + Math.sin(3.55) * 116 + 4).toFixed(1)}" x2="${(160 + Math.cos(3.55 + .34) * 124).toFixed(1)}" y2="${(150 + Math.sin(3.55 + .34) * 124 - 4).toFixed(1)}"/></g><circle cx="44" cy="102" r="4" fill="#a99ae0"/>`,
  smile1: `<rect width="160" height="120" fill="#fdf1f5"/><rect x="10" y="14" width="140" height="30" rx="6" fill="#e4dcf8" stroke="#6b4a5f" stroke-width="2.4"/><text x="80" y="34" text-anchor="middle" font-size="12" font-weight="800" fill="#6b4a5f" letter-spacing="3">FEATHER PRINT</text>
    <g transform="rotate(-4 76 76)"><text x="72" y="80" text-anchor="middle" font-size="17" font-weight="800" fill="#4a4a7a">禁止印杯子！</text><path d="M30 88q40 6 86 -2" stroke="#4a4a7a" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>
    <g transform="translate(124 82)"><path d="M0 0l14 -1l-1 15l-12 1z" fill="none" stroke="#4a4a7a" stroke-width="1.6"/><path d="M14 3q5 1 3 6l-4 1" fill="none" stroke="#4a4a7a" stroke-width="1.4"/><path d="M-3 -3l22 20M19 -3l-22 20" stroke="#e88aa1" stroke-width="2"/></g>`,
  smile2: `<rect width="160" height="120" fill="#e6dff9"/><rect x="96" y="-10" width="80" height="70" rx="8" fill="#fff" stroke="#a99ae0" stroke-width="3"/>
    <g transform="rotate(7 66 64)"><rect x="22" y="14" width="88" height="98" rx="3" fill="#fbfaf6" stroke="#d8d2c4" stroke-width="1.5"/><rect x="28" y="20" width="76" height="66" fill="#bcd7ee"/>
    <path d="M28 86q8 -22 22 -24q14 2 20 24z" fill="#7d93b8"/><circle cx="48" cy="52" r="13" fill="#5d4a4a"/><circle cx="48" cy="56" r="10" fill="#ffe3d3"/>
    <circle cx="46" cy="52" r="12" fill="#9cc3e6" opacity=".85"/><circle cx="53" cy="58" r="8" fill="#b6d4ee" opacity=".8"/><circle cx="40" cy="60" r="6" fill="#a9cbea" opacity=".8"/>
    <path d="M62 86q6 -20 20 -22q14 2 18 22z" fill="#f7f5ee"/><path d="M76 64l6 8l6 -8" fill="#a3b08f"/><circle cx="82" cy="52" r="13" fill="#6e564e"/><circle cx="82" cy="56" r="10" fill="#ffe3d3"/><path d="M72 50q10 -10 20 0q-4 -12 -10 -12q-8 0 -10 12z" fill="#6e564e"/>
    <path d="M78 60q4 3 8 0" stroke="#6b4a3f" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M93 58q6 2 5 8" stroke="#6e564e" stroke-width="4" fill="none" stroke-linecap="round"/></g>`,
  smile3: `<rect width="160" height="120" fill="#bfe9df"/>${[26, 60, 94, 128].map(x => `<rect x="${x}" y="58" width="14" height="40" rx="6" fill="#e8fbf6" stroke="#45a693" stroke-width="1.6"/><rect x="${x + 2}" y="76" width="10" height="20" rx="4" fill="#8fdccb"/>`).join('')}
    <path d="M0 18h160" stroke="#fff" stroke-width="3" opacity=".6"/><g transform="rotate(-7 82 46)"><rect x="40" y="10" width="84" height="66" rx="3" fill="#ffe59a"/><rect x="68" y="4" width="28" height="11" fill="#fff" opacity=".7"/>
    <text x="82" y="34" text-anchor="middle" font-size="12" font-weight="800" fill="#8a6a4a">溫泉之歌</text><path d="M50 50q10 -6 20 0t20 0t20 4" fill="none" stroke="#8a6a4a" stroke-width="1.4"/>
    <g fill="#8a6a4a">${[[58, 56, 0], [76, 50, -10], [96, 60, 22]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="3.4" ry="2.6"/><rect x="${x + 2.6}" y="${y - 11}" width="1.4" height="11"/></g>`).join('')}</g></g>`,
};
// 12-19 小樣：月塵的筆記（夢的照片 120×90、找到的痕跡 160×120）
Object.assign(PHOTO, {
  moon1: `<rect width="120" height="90" fill="#232650"/><circle cx="34" cy="20" r="14" fill="#fff8d8" opacity=".5"/><rect x="66" y="8" width="40" height="64" rx="14" fill="#45a693"/><rect x="72" y="14" width="28" height="52" rx="10" fill="#cfe0ff" opacity=".85"/>
    <rect x="80" y="26" width="12" height="30" rx="6" fill="#eef4ff" stroke="#9fb6e6" stroke-width="2"/><rect x="62" y="70" width="48" height="12" rx="4" fill="#6b6aa8"/><rect x="10" y="64" width="48" height="8" rx="3" fill="#8a6a55"/><path d="M22 64h12l-2 -12h-8z" fill="#fffaf2"/><path d="M26 50q2 -4 0 -8M30 50q2 -4 0 -8" stroke="#fff" stroke-width="1.4" fill="none" opacity=".7"/>`,
  moon2: `<rect width="120" height="90" fill="#efeafd"/><circle cx="60" cy="45" r="36" fill="#2a3170" stroke="#cfc3f2" stroke-width="8"/><path d="M28 58q16 -14 32 -6q16 -10 32 4v18H28z" fill="#ecd29c"/>
    <path d="M50 52q-4 -18 2 -26q6 8 4 26zM64 52q4 -18 -2 -26q-6 8 -4 26z" fill="#f6e3bd" stroke="#7a5548" stroke-width="1.6"/><circle cx="53" cy="28" r="2.4" fill="#bfe6ff"/><circle cx="62" cy="28" r="2.4" fill="#bfe6ff"/>
    ${[[40, 40], [76, 36], [86, 54], [34, 54]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff"/>`).join('')}`,
  moon3: `<rect width="120" height="90" fill="#dcd2f7"/><rect x="24" y="4" width="72" height="36" rx="8" fill="#2a3170" stroke="#7d6fc6" stroke-width="2.4"/><circle cx="34" cy="12" r="1" fill="#fff"/><circle cx="86" cy="30" r="1" fill="#fff"/>
    <g transform="rotate(-12 60 23)" fill="none" stroke="#f0dca0" stroke-width="2.2"><path d="M37 23A23 5.5 0 0 1 83 23"/><circle cx="60" cy="23" r="10" fill="#c9b8f0" stroke="none"/><path d="M51 20q9 3 18 0" stroke="#a99ae0" stroke-width="1.8"/><path d="M37 23A23 5.5 0 0 0 83 23"/></g><rect y="44" width="120" height="46" fill="#f6f3ff"/><rect y="44" width="120" height="4" fill="#7d6fc6"/><circle cx="20" cy="60" r="7" fill="#cfc3f2" stroke="#7d6fc6" stroke-width="2"/><rect x="38" y="56" width="40" height="9" rx="4" fill="#fff" stroke="#7d6fc6" stroke-width="2"/>
    <rect x="86" y="58" width="16" height="6" rx="3" fill="#ffe08a" stroke="#7d6fc6" stroke-width="1.6"/><g transform="translate(26 76) scale(.34)">${MARK}</g><path d="M44 74l14 -10" stroke="#e88aa1" stroke-width="4" stroke-linecap="round"/>`,
});
Object.assign(TRACE, {
  moon1: `<rect width="160" height="120" fill="#bfe9df"/><path d="M0 0h160v44q-80 22 -160 0z" fill="#45a693"/><path d="M0 44q80 22 160 0" fill="none" stroke="#2f7f6f" stroke-width="3"/>
    <g font-size="13" font-weight="800" fill="#4a4a7a">${[['37', 24, 70], ['38', 58, 66], ['39', 92, 72], ['40', 124, 68]].map(([n, x, y]) => `<text x="${x}" y="${y}">${n}</text><path d="M${x - 2} ${y - 5}h22" stroke="#4a4a7a" stroke-width="1.6"/>`).join('')}
    <text x="68" y="104" font-size="18">41</text></g><ellipse class="mf-circle" cx="78" cy="98" rx="20" ry="13" fill="none" stroke="#e88aa1" stroke-width="2.2" pathLength="100" stroke-dasharray="100"/>`,
  moon2: `<rect width="160" height="120" fill="#efeafd"/><circle cx="80" cy="-30" r="110" fill="#3b3a6b" stroke="#cfc3f2" stroke-width="26"/><rect y="94" width="160" height="26" fill="#dcd2f7"/><path d="M0 94h160" stroke="#a99ae0" stroke-width="3"/>
    <path d="M10 100h140" stroke="#8a7fc0" stroke-width="5" stroke-linecap="round"/>${[[40, 99], [56, 101], [70, 98], [88, 100], [104, 99], [118, 101]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.8 + (i % 2)}" fill="#eef4ff" stroke="#9fb6e6" stroke-width=".8"/>`).join('')}`,
  moon3: `<rect width="160" height="120" fill="#f6f3ff"/><rect y="0" width="160" height="6" fill="#7d6fc6"/><circle cx="20" cy="28" r="10" fill="#cfc3f2" stroke="#7d6fc6" stroke-width="2.4"/>
    <g transform="translate(90 66)" opacity=".9">${MARK}</g>`,
});
const svgOf = (body, w, h, vb) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}">${body}</svg>`;
const dreamNo = id => Object.keys(G.DREAMS).indexOf(id) + 1;
// 拍立得：fog＝還沒找到（模糊）
const polaroid = (id, w = 120) => { const st = G.dreamState(state, id);
  return `<span class="polaroid${st === 'found' ? '' : ' fog'}" style="--w:${w}px"><span class="pp">${svgOf(PHOTO[id], w, w * .75, '0 0 120 90')}</span><b>DREAM ${String(dreamNo(id)).padStart(2, '0')}</b></span>`; };
const MOON_IC = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M15 3a9 9 0 1 0 6 13A7 7 0 0 1 15 3Z" fill="#cfc3f2" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
// 手錶「記憶」頁的一格：還沒夢到＝虛線框；夢到還沒印＝暗暗的月亮；印好＝模糊照片；找到＝清楚
function memThumb(id) {
  const st = G.dreamState(state, id);
  if (st === 'none') return '<span class="mthumb none">？</span>';
  if (st === 'dream') return `<button class="mthumb dream" data-dream="${id}">${MOON_IC}<small>還沒印</small></button>`;
  return `<button class="mthumb" data-dream="${id}">${polaroid(id, 74)}${st === 'found' ? '<i class="ok">✓</i>' : ''}</button>`;
}
const memLook = () => state.mem.look || 0;
const memNew = () => { const m = state.mem, t = memLook(); return [m.dreams, m.printed, m.found].some(o => Object.values(o).some(x => x > t)); };
function memHtml() {
  const ms = G.memStarted(state);
  return ms.map(m => { const done = G.memDone(state, m.id), n = m.dreams.filter(d => G.dreamState(state, d.id) === 'found').length;
    return `<div class="mem-card${done ? ' done' : ''}"><div class="mem-top"><b>${done ? m.title : '還想不起來的事'}</b><small>想起來 ${n}/${m.dreams.length}</small></div>
      <div class="mem-photos">${m.dreams.map(d => memThumb(d.id)).join('')}</div>
      <div class="mem-lines">${m.dreams.map(d => G.dreamState(state, d.id) === 'found' ? `<p>${DREAM_TEXT[d.id].line}</p>` : `<p class="gap"><i style="width:${60 + dreamNo(d.id) * 7 % 30}%"></i></p>`).join('')}</div>
      ${done && m.fix ? `<div class="mem-fix">✓ 證件「${G.ID_FIX[m.fix]}」修好了</div>` : ''}</div>`; }).join('');
}
// 點一張照片：放大看＋夢的內容＋下一步（去印、去找、想起來的那句）
function memPhoto(id) {
  const st = G.dreamState(state, id), T = DREAM_TEXT[id], place = G.DREAMS[id].place;
  const box = document.createElement('div'); box.className = 'mem-view';
  box.innerHTML = `<div class="mv-card">${st === 'dream' ? `<span class="mv-moon">${MOON_IC}</span>` : polaroid(id, 220)}
    <div class="mv-dream">${T.say.map(l => `<p>${hush(l)}</p>`).join('')}</div>
    ${st === 'found' ? `<p class="mv-line">${T.line}</p>` : ''}
    <div class="mv-act"></div></div>`;
  const act = box.querySelector('.mv-act'), close = () => box.remove();
  const btn = (txt, fn, cls = '') => { const b = document.createElement('button'); b.className = 'buy ' + cls; b.textContent = txt; b.onclick = e => { e.stopPropagation(); fn(); }; act.append(b); };
  if (st === 'dream') btn('去設計室印出來', () => { close(); $('bookVeil').classList.remove('show'); shopTab = 'dream'; shopSel.dream = id; showView('shop'); });
  if (st === 'photo') { act.insertAdjacentHTML('beforebegin', `<p class="mv-hint">${T.hint}</p>`); btn('去' + PLACE_NAME[place] + '找找看', () => { close(); $('bookVeil').classList.remove('show'); renderWatch(); showView(place); }); }
  btn('關閉', close, 'plain');
  box.onclick = e => { if (e.target === box) close(); };
  $('bookVeil').append(box);
}
// 夢裡聽不清楚的字（▓）糊掉
const hush = l => l.replace(/▓+/g, m => `<i class="hush">${'嗡'.repeat(m.length)}</i>`);
// 播一個夢：暗暗的畫面、一句一句浮出來（點一下下一句），醒來心聲；第一個夢之後開夢境列印機
async function playDream(id) {
  const T = DREAM_TEXT[id], first = !state.open.dreamPrint;
  storyBusy = true;
  try {
    const v = document.createElement('div'); v.className = 'dream-veil';
    v.innerHTML = '<i class="dv-glow g1"></i><i class="dv-glow g2"></i><i class="dv-glow g3"></i><p class="dv-when">那天晚上……</p><div class="dv-lines"></div><small class="dv-tap">點一下</small>';
    phone.append(v); await ST.wait(50); v.classList.add('in');
    await ST.wait(1600); v.querySelector('.dv-when').classList.add('out');
    const box = v.querySelector('.dv-lines');
    for (const l of T.say) {
      const p = document.createElement('p'); p.innerHTML = hush(l); box.append(p); await ST.wait(30); p.classList.add('in');
      await ST.wait(700); await new Promise(ok => v.addEventListener('click', ok, { once: true }));
    }
    v.classList.add('wake'); await ST.wait(1100); v.remove();
    G.dreamPlayed(state, id); save();
    await ST.talk([['think', T.wake]]);
    if (first) {
      await ST.talk(G.isOpen(state, 'obs2') ? [...DREAM_FIRST, ['ai', '（……我的空白，也印得出來就好了。）']] : DREAM_FIRST);   // 12-24 第二輪 B2：燈塔的空白演過才說
      state.open.dreamPrint = 1; save(); renderShop();
      shopTab = 'dream'; shopSel.dream = id;
      await ST.guide($('navShop'), '到設計室把夢印出來', () => view === 'shop');
    }
  } finally { storyBusy = false; renderWatch(); }
}
// 回到房間、沒有別的事在進行時，播還沒播的夢（之後的星球事件用 G.addDream 排進來）
// 12-24 第二輪 bug 4：AI 說「點我，幫我挑個造型吧！」，夢卻搶先連播三個 → 邀請後 2 分鐘內、造型窗開著都不播；一次回房間只播一個（在房間待 5 分鐘也可以下一個）
function dreamCheck() {
  const id = G.nextDream(state);
  if (!id || storyBusy || booting || shutOn || view !== 'room' || ST.layer.children.length || document.querySelector('.veil.show, .dream-veil') || !G.storyAt(state, 'free')) return;
  if (lookEl.classList.contains('show') || (lookAskAt && performance.now() - lookAskAt < 120000)) return;
  if (dreamVisit === roomVisit && performance.now() - dreamEnd < 300000) return;
  dreamVisit = roomVisit;
  playDream(id).finally(() => dreamEnd = performance.now());
}
// 線索的位置：掛在哪個元素裡、在元素裡的左右／上下百分比（印好照片、還沒找到才出現閃光）
const DREAM_SPOT = { launch1: ['#vista', 8, 84], launch2: ['#pod', 86, 90], launch3: ['.port', 88, 18], smile1: ['.printer', 84, 4], smile2: ['#monitor', 94, 86], smile3: ['.bank', 90, 10], moon1: ['#pod', 16, 14], moon2: ['.port', 16, 86], moon3: ['.desk-c', 39, 50] };
function renderMemSpots() {
  for (const b of document.querySelectorAll('.mem-spot')) b.remove();
  for (const id of Object.keys(DREAM_SPOT)) {
    if (G.dreamState(state, id) !== 'photo') continue;
    const [sel, x, y] = DREAM_SPOT[id], host = document.querySelector(sel); if (!host) continue;
    const b = document.createElement('button'); b.className = 'mem-spot'; b.style.left = x + '%'; b.style.top = y + '%'; b.setAttribute('aria-label', '好像有什麼');
    b.onclick = e => { e.stopPropagation(); findTrace(id); };
    host.append(b);
  }
}
// 12-23 劇情檢查 F54：說到「燈塔上也有」時，航行紀錄那張燈塔門的照片從右邊滑進來，跟記號並排（角落一樣標「……」）
function emblemPin(img = 'art/cam-tide-emblem-s.webp', tag = '<b>……</b>', cls = '') {   // F20：雨燕號的小圖也用這個（cls 'swift'）
  const c = document.querySelector('.mem-find .mf-card'); if (!c) return;
  c.classList.add('pair'); c.insertAdjacentHTML('beforeend', `<span class="mf-pin${cls ? ' ' + cls : ''}"><img src="${img}" alt="">${tag}</span>`);
}
// 12-23 劇情檢查 F03：一段回憶全部找到的收尾。AI 小鳥停在左上（不在主角的框正上方，免得以為話是牠說的）；
// 平常淡淡的、頭轉開，輪到 AI 說話才轉向主角、亮起來
function memBird(v) {
  const b = document.createElement('div'); b.className = 'mf-ai'; b.hidden = true; b.innerHTML = '<svg></svg>';
  holoSvg(b.firstChild, curShape(), HOLO_COLORS[look.color], false); v.append(b);
  return {
    async fly() { b.hidden = false; await b.animate([{ translate: '-150px -100px', scale: .5, opacity: 0 }, { translate: '0 0', scale: 1, opacity: .45 }], { duration: 600, easing: 'cubic-bezier(.3,.7,.4,1)' }).finished; },
    on(talking) { b.classList.toggle('talk', talking); },
  };
}
// 點到線索：放大看那個痕跡、主角說話 → 照片從模糊變清楚、回憶補上一句 → 一段回憶全部找到就修好證件一格
async function findTrace(id) {
  if (storyBusy || ST.layer.children.length) return;
  storyBusy = true;
  const v = document.createElement('div'); v.className = 'mem-find';
  try {
    const T = DREAM_TEXT[id];
    v.innerHTML = `<div class="mf-card"><span class="mf-trace">${svgOf(TRACE[id], 240, 180, '0 0 160 120')}</span></div>`;
    phone.append(v); await ST.wait(30); v.classList.add('in');
    await ST.talk(T.find);
    if (T.pause) await ST.wait(T.pause);
    const r = G.findTrace(state, id, now()); save(); renderMemSpots();
    const card = v.querySelector('.mf-card'); card.classList.remove('pair', 'draw');
    card.innerHTML = `${polaroid(id, 200).replace(' class="polaroid"', ' class="polaroid fog"')}<p class="mf-line">${T.line}</p>`;
    await ST.wait(60); v.querySelector('.polaroid').classList.remove('fog');
    await ST.wait(1300);
    if (!r.done) { await ST.talk([['think', '（……想起來一點了。）']]); v.classList.remove('in'); await ST.wait(300); v.remove(); return; }
    // F03 三段都一樣：照片卡淡出，暗幕留著、再暗一點；每句至少 0.8 秒才能點
    await ST.talk([['think', '（……想起來了。）']], { min: 800 });
    const m = G.DREAMS[id].mem, bird = memBird(v);
    v.classList.add('end'); await ST.wait(600);
    if (m !== 'moon') await bird.fly();   // 出發那天、看鏡頭：小鳥飛進來停好，才開始收尾。月塵的筆記：主角的話先在暗畫面裡單獨出現
    await ST.talk(MEM_END[m].map(([who, text, mood, x = {}]) => [who, text, mood, { ...x,
      pre: x.bird ? async () => { await ST.wait(300); await bird.fly(); await ST.wait(300); } : x.pre,   // 「我們」說完停 1.2 秒，小鳥這時才飛進來
      fx: () => bird.on(who === 'ai') }]), { min: 800 });
    bird.on(false);
    await ST.wait(r.fix ? 500 : 1500);   // 證件：報告完 0.5 秒就打開（欄位閃一下就是收尾）；月塵：最後一句後什麼都不出現，停 1.5 秒
    v.classList.remove('in'); await ST.wait(300); v.remove();
    idFlash = r.fix; bookTab = r.fix ? 'id' : 'mem'; renderBook(); $('bookVeil').classList.add('show'); $('bookBody').scrollTop = 0;   // 12-19 不修證件的回憶：打開記憶頁
  } finally { v.remove(); storyBusy = false; renderWatch(); }
}
let idFlash = null;   // 剛修好的證件欄位（打開證件時閃一下）

// 12-17 控制台「貨艙」：物資跳窗（從手冊搬過來）
const renderCargo = () => { $('cargoList').innerHTML = itemsHtml($('cargoOwned').checked); };
$('cargoBtn').onclick = () => { renderCargo(); $('cargoPick').hidden = false; };
$('cargoOwned').onchange = renderCargo;
$('cargoClose').onclick = () => { $('cargoPick').hidden = true; };
$('cargoPick').onclick = e => { if (e.target === $('cargoPick')) $('cargoPick').hidden = true; };

// 12-17 信箱：找新家的鳥一天後寄明信片回來（core postcards／postcardOf）
// 使用者 12-17：照片要有不同動作、出現在畫面各處（像隨手拍的快照）；卡片有不同樣式；背面是看不懂的語言（每個站一種字、寫的人不同筆跡和語氣），按「AI 翻譯」看中文
const PC_SIZE = { classic: [327, 183], full: [343, 229], air: [323, 209], snap: [325, 211] };   // 各樣式的照片多大
const f1 = v => Math.round(v * 10) / 10;
const pcPut = (box, cls, x, y, w, h) => box.insertAdjacentHTML('beforeend', `<i class="${cls}" style="left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px"></i>`);
// 家具放進照片：cx＝中間、fit＝最寬最高；回傳縮放和鳥可以站的位子（腳的位置）。浮空棚架是 CSS 畫的：鳥放大、棚架畫短
// minK＝最少放大多少（12-23 喜歡的家具改成照類型後會挑到很高的爬架，整件塞進照片鳥會太小 → 鳥至少這麼大，家具超出照片的部分切掉，像近拍）
function pcFurn(bg, id, cx, H, fit, flip, minK = 0) {
  const F = ART[id];
  if (!F.img) { const w = fit[0] * .8, top = Math.round(H * .6); pcPut(bg, 'pc-shelf', cx - w / 2, top, w, 14); return { k: 1.6, spots: [{ x: cx, y: top + 1, w: F.birds[0].w, faceR: !flip }] }; }
  const k = Math.max(minK, Math.min(fit[0] / F.size, fit[1] / (F.img.h * F.size / F.img.w), 1.3)), s = F.size * k / F.img.w, [ax, ay] = F.anchor || [F.img.w / 2, F.img.h];
  const left = cx - (flip ? F.img.w - ax : ax) * s, top = G.FURNITURE[id].place === 'wall' ? (F.mount ? -F.mount[1] * s : 8 - F.solid[1] * s) : H - 24 - ay * s;   // 牆上的從上面掛下來
  bg.insertAdjacentHTML('beforeend', `<img class="pc-furn${flip ? ' flip' : ''}" src="${F.src}" alt="" style="left:${f1(left)}px;top:${f1(top)}px;width:${f1(F.img.w * s)}px">`);
  const X = ix => left + (flip ? F.img.w - ix : ix) * s;
  return { k, spots: (F.birds.filter(p => p.play !== 'nest' && !SINK.has(p.play)).length ? F.birds.filter(p => p.play !== 'nest' && !SINK.has(p.play)) : F.birds).map(p => ({ x: X(p.ix), y: top + p.iy * s, w: p.w, faceR: flip ? !p.faceR : !!p.faceR, hang: p.hang && top + p.hang * s })) };
}
// 鳥放進照片：w＝站姿圖寬、(fx, fy)＝腳；其他姿勢用 art.js 給的位移對齊站姿圖的腳（跟房間一樣）
async function pcBird(ph, d, pose, w, fx, fy, faceR, css = '') {
  const A = BIRD_ART[d.species] || BIRD_ART.tiel, st = await birdFrames(d.species, w, d.colors), h = w * st.ratio;
  const POSE = { sleep: sleepFrames, front: frontFrames, surf: surfFrames, hang: hangFrames, snug: snuggleFrames };
  const f = POSE[pose] && await POSE[pose](d.species, w, d.colors);
  const cv = f ? f.img || (f.views && f.views[0].open) || f.happy || (f.eyes && f.eyes.smile) || f.open : st.open, pw = f ? f.w : w;
  const x = fx - w * A.foot.x + (f ? f.left : 0), y = fy - h * A.foot.y + (f ? f.top : 0), b = document.createElement('div');
  b.className = 'pc-bird' + (faceR ? ' face-r' : '');
  b.style.cssText = `left:${f1(x)}px;top:${f1(y)}px;width:${f1(pw)}px;transform-origin:${f1(fx - x)}px 0;${css}`;
  b.append(cloneCanvas(cv, 'open')); ph.append(b);
  return { x, y, w: pw, h: pw * cv.height / cv.width };
}
// 照片：拍到什麼（core PC_SCENES）、在畫面哪裡都照 uid 固定。L＝鳥在左半邊
// HB＝照片實際多高；H＝排版用的高（滿版樣式下面要寫大字：地板往上提，字寫在地板上，不蓋到鳥）
async function pcScene(ph, d, P, W, HB) {
  const R = k => G.postcardRand(d, 30 + k), sp = G.SPECIES[d.species], A = BIRD_ART[d.species] || BIRD_ART.tiel;
  const H = P.style === 'full' ? HB - 44 : HB, bw = 62 * A.scale * (sp.size || 1), fl = H - 24, L = R(1) < .5;   // bw＝房間裡的鳥多寬；fl＝地板線
  const bg = document.createElement('div'); bg.className = 'pc-bg'; ph.append(bg);
  const floor = () => pcPut(bg, 'pc-floor', 0, fl, W, HB - fl);
  const win = (x, cls = '') => pcPut(bg, 'pc-win' + cls, x, 14 + R(2) * 16, 82, 82);
  const bigwin = (x, y, w, h, cls = '') => pcPut(bg, 'pc-bigwin' + cls, x, y, w, h);
  switch (P.scene) {
    case 'furn': case 'sleep': {   // 在最喜歡的家具上（睡覺＝晚上、窗外是月亮）
      floor(); win(L ? W - 108 : 26, P.scene === 'sleep' ? ' moon' : '');
      const fu = pcFurn(bg, P.fav, W * (L ? .3 : .68), H, [W * .5, H * .8], R(3) < .5, .62), vis = fu.spots.filter(p => p.y > H * .3 && p.y < H - 8), sl = vis.length ? vis : fu.spots, s = sl[Math.floor(R(4) * sl.length)];   // 只挑照片裡看得到的位子
      const b = await pcBird(ph, d, P.scene, s.w * fu.k * A.scale * (sp.size || 1), s.x, s.y, s.faceR);
      if (P.scene === 'sleep') pcPut(ph, 'pc-dim', 0, 0, W, HB);   // 晚上：整張暗一點（鳥也是），Zzz 在最上面
      if (P.scene === 'sleep') ph.insertAdjacentHTML('beforeend', `<b class="pc-z" style="left:${f1(b.x + b.w * (s.faceR ? .75 : .05))}px;top:${f1(b.y - 8)}px">z<small>z</small></b>`);
      break;
    }
    case 'peek': {   // 湊近鏡頭：從下面探頭進來，腳拍不到，後面糊掉
      bg.classList.add('blur'); floor(); win(L ? W - 100 : 18);
      pcFurn(bg, P.fav, W * (L ? .62 : .38), H, [W * .3, H * .5], !L);
      const ratio = (await birdFrames(d.species, bw, d.colors)).ratio, w = Math.min(W * .6, HB * 1.3 / ratio), h = w * ratio;
      await pcBird(ph, d, 'stand', w, W * (L ? .26 : .74), Math.max(HB * .1 + h * A.foot.y, HB + h * .15), L, `rotate:${L ? 7 : -7}deg`);
      break;
    }
    case 'fly': {   // 飛過去：有時候飛出畫面一半，後面拖影子
      floor(); bigwin(L ? W * .4 : W * .06, H * .1, W * .54, H * .58, L ? '' : ' l');
      const f = await flyFrames(d.species, bw * 1.5, d.colors), out = R(3) < .4;
      const faceR = out ? !L : R(5) < .5, cx = out ? (L ? f.w * .18 : W - f.w * .18) : W * (L ? .3 : .7), cy = H * (.3 + R(4) * .2);
      for (const g of [2, 1, 0]) {
        const b = document.createElement('div'); b.className = 'pc-bird' + (faceR ? ' face-r' : '') + ['', ' ghost g1', ' ghost g2'][g];
        b.style.cssText = `left:${f1(cx - f.w / 2 + g * (faceR ? -13 : 13))}px;top:${f1(cy - f.h / 2)}px;width:${f1(f.w)}px;transform-origin:50% 0`;
        b.append(cloneCanvas(f.down, 'open')); ph.append(b);
      }
      break;
    }
    case 'view': {   // 看窗外：大窗、鳥小小的站在窗台
      bigwin(W * .06, H * .07, W * .88, H * .64, ' big' + (L ? '' : ' l')); pcPut(bg, 'pc-sill', W * .03, H * .71, W * .94, 11); floor();
      await pcBird(ph, d, 'stand', bw * .85, W * (L ? .2 : .8), H * .71 + 1, L);
      break;
    }
    case 'front': {   // 盯著鏡頭
      floor(); win(L ? W - 108 : 26);
      pcFurn(bg, P.fav, W * (L ? .74 : .26), H, [W * .3, H * .5], L);
      await pcBird(ph, d, 'front', bw * 1.4, W * (L ? .36 : .64), fl + 6, false);
      break;
    }
    case 'surf': {   // 凱克在地上滑，後面揚起小灰塵
      floor(); win(L ? W - 108 : 26);
      const b = await pcBird(ph, d, 'surf', bw * 1.3, W * (L ? .4 : .6), fl + 5, L);
      for (const i of [0, 1, 2]) pcPut(ph, 'pc-puff', (L ? b.x - 8 - i * 11 : b.x + b.w - 6 + i * 11), fl - 4 - i * 3, 10 - i * 2, 10 - i * 2);
      break;
    }
    case 'hang': {   // 小太陽倒掛在鞦韆下面
      floor(); win(L ? W - 108 : 26);
      const fu = pcFurn(bg, 'swing', W * (L ? .34 : .64), H, [W * .45, H * .8], R(3) < .5), s = fu.spots[0];
      await pcBird(ph, d, 'hang', s.w * fu.k * A.scale * (sp.size || 1), s.x, s.hang, s.faceR);
      break;
    }
    case 'snug': {   // 跟新朋友貼貼（新朋友是同一種鳥、隨機花色）
      floor(); win(L ? W - 108 : 26);
      const cx = W * (L ? .36 : .62), top = Math.round(H * .6), w = bw * 1.6;
      pcPut(bg, 'pc-shelf', cx - 92, top, 184, 14);
      const sn = await snuggleFrames(d.species, w, d.colors), D = sn.reach + 195 * w / 1536, kinds = G.colorKindList(d.species);
      const friend = { species: d.species, colors: { ...kinds[Math.floor(R(6) * kinds.length)].colors, seed: d.uid + 7 } };
      await pcBird(ph, friend, 'stand', w, cx + D / 2, top + 1, false);
      await pcBird(ph, d, 'snug', w, cx - D / 2, top + 1, true);
      break;
    }
  }
}
function pcFront(d) {
  const P = G.postcardOf(d, posesOf(d.species)), [W, H] = PC_SIZE[P.style], el = document.createElement('div'), t = new Date(d.postcardAt);
  el.className = `pc-face pc-front pcf-${P.style} pcs-${P.station.id}`;   // pcf-＝卡片樣式，pcs-＝寄件太空站的配色
  const cap = `<div class="pc-cap"><b>來自${P.station.name}的問候</b><small>GREETINGS FROM ${P.station.en}</small></div>`;
  el.innerHTML = `<div class="pc-photo" style="width:${W}px;height:${H}px"></div>` + (P.style === 'air' ? `<div class="pc-tag"><small>AIR MAIL</small>${P.station.name}</div>`
    : P.style === 'snap' ? `<div class="pc-date">'${String(t.getFullYear()).slice(2)} ${t.getMonth() + 1} ${t.getDate()}</div>` : cap);
  pcScene(el.firstElementChild, d, P, W, H).catch(() => {});
  return el;
}
// 看不懂的字（使用者：不同圖形、不存在的語言、不同筆跡）：每個站一套字形，同一個中文字永遠畫成同一個符號（看起來像真的語言）；筆跡、大小、顏色照寫的人
const circ = (x, y, r) => `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0`;
// 浪花文的字母：[寬度比例, 高度]，連成平滑曲線（基線 8.5、小寫高 5、上伸 1、下垂 11.5）
const PC_WAVE = [
  [[.25, 5], [.5, 4.4], [.78, 7.2], [1, 8.5]],                                    // 拱
  [[.2, 5.3], [.42, 8.6], [.66, 8.2], [.78, 5], [1, 8.5]],                        // 碗
  [[.35, 4], [.5, .9], [.32, 1.3], [.42, 5.5], [.62, 8.6], [1, 8.5]],             // 上伸的圈
  [[.3, 5.6], [.6, 5], [.58, 9.5], [.45, 11.6], [.32, 10.8], [.6, 8.8], [1, 8.5]], // 下垂的勾
  [[.3, 6.4], [.62, 5.2], [.5, 7.8], [.34, 6.6], [.7, 8.4], [1, 8.5]],            // 小圈
  [[.3, 7.6], [.5, 4.6], [.7, 7.6], [.85, 5], [1, 8.5]],                          // 兩個尖
];
const smooth = p => {   // 經過每個點的平滑曲線（Catmull-Rom 換成貝茲）
  let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    d += `C${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (e[0] - b[0]) / 6)} ${f1(c[1] - (e[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`;
  }
  return d;
};
const GLYPH = {
  bubble: rnd => {   // 泡泡文：大小圓圈，用短線連起來
    const n = 1 + Math.floor(rnd() * 3), pts = [...Array(n)].map(() => [2.5 + rnd() * 5, 3 + rnd() * 6, 1.1 + rnd() * 1.5]);
    let d = pts.map(([x, y, r]) => circ(x, y, r)).join('');
    for (let i = 1; i < n; i++) d += `M${f1(pts[i - 1][0])} ${f1(pts[i - 1][1])}L${f1(pts[i][0])} ${f1(pts[i][1])}`;
    return rnd() < .4 ? d + circ(1 + rnd() * 8, 11, .5) : d;
  },
  wave: rnd => {   // 浪花文：連筆草寫，從基線起筆、基線收筆，跟下一個字連在一起；有上伸的圈、下垂的勾，像真的草寫
    const n = rnd() < .45 ? 2 : 1, pts = [[0, 8.5]];
    for (let i = 0; i < n; i++) {
      const x0 = i * 10 / n, sw = 10 / n, T = PC_WAVE[Math.floor(rnd() * PC_WAVE.length)];
      for (const [fx, y] of T) pts.push([x0 + fx * sw, y + (rnd() - .5) * .8]);
    }
    let d = smooth(pts);
    if (rnd() < .25) d += circ(2 + rnd() * 6, 2.2 + rnd(), .5);   // 上面一點
    else if (rnd() < .12) d += `M${f1(1 + rnd() * 3)} ${f1(3 + rnd())}h${f1(4 + rnd() * 2)}`;   // 一橫
    return d;
  },
  moon: rnd => {   // 月牙文：一兩個彎月加小點
    const n = rnd() < .45 ? 2 : 1; let d = '';
    for (let i = 0; i < n; i++) { const r = n === 1 ? 3 + rnd() * 1.2 : 2 + rnd() * .8, cx = n === 1 ? 5 : 2.8 + i * 4.4, cy = 4.5 + rnd() * 3, a = rnd() * 6.28, span = 3.4 + rnd() * 1.6;
      d += `M${f1(cx + r * Math.cos(a))} ${f1(cy + r * Math.sin(a))}A${f1(r)} ${f1(r)} 0 ${span > 3.14 ? 1 : 0} 1 ${f1(cx + r * Math.cos(a + span))} ${f1(cy + r * Math.sin(a + span))}`; }
    for (let i = rnd() < .5 ? 1 : 0; i > 0; i--) d += circ(2 + rnd() * 6, 10.6, .5);
    return d;
  },
  star: rnd => {   // 星芒文：3×3 格點連成一筆的直線，有稜有角；有的加一點或一短撇
    const X = [1.5, 5, 8.5], Y = [2, 6, 10], pt = () => [X[Math.floor(rnd() * 3)], Y[Math.floor(rnd() * 3)]];
    let [x, y] = pt(), d = `M${x} ${y}`;
    for (let i = 0, n = 3 + Math.floor(rnd() * 3); i < n; i++) { let [a, b] = pt(); if (a === x && b === y) [a, b] = [X[(X.indexOf(x) + 1) % 3], b]; d += `L${a} ${b}`; x = a; y = b; }
    if (rnd() < .35) d += circ(X[Math.floor(rnd() * 3)], 1.2, .6);
    else if (rnd() < .3) d += `M${f1(2 + rnd() * 5)} 11.5l2 -1.5`;
    return d;
  },
  ring: rnd => {   // 環扣文：缺一兩邊的方框，中間一點或一槓
    const x0 = 1.5 + Math.floor(rnd() * 2), x1 = 7.5 + Math.floor(rnd() * 2), y0 = 2 + Math.floor(rnd() * 2), y1 = 9 + Math.floor(rnd() * 2), skip = Math.floor(rnd() * 4), two = rnd() < .4;
    const sides = [`M${x0} ${y0}H${x1}`, `M${x1} ${y0}V${y1}`, `M${x1} ${y1}H${x0}`, `M${x0} ${y1}V${y0}`].filter((_, i) => i !== skip && !(two && i === (skip + 2) % 4));
    return sides.join('') + (rnd() < .6 ? circ((x0 + x1) / 2, (y0 + y1) / 2, .7) : `M${(x0 + x1) / 2} ${y0}V${(y0 + y1) / 2}`);
  },
};
const PUNCT = { '，': 'M2 9.5l1 1.6', '、': 'M2 9.5l1 1.6', '。': circ(2.5, 10, 1), '！': 'M2.5 2V7.5' + circ(2.5, 10.2, .5), '？': 'M1.2 3.5q1.3-2.2 2.6 0t-1.3 3V8' + circ(2.5, 10.2, .5),
  '：': circ(2.5, 5, .5) + circ(2.5, 9.5, .5), '【': 'M4 1.5H2V11H4', '】': 'M1 1.5H3V11H1', '…': circ(.8, 9.8, .45) + circ(2.5, 9.8, .45) + circ(4.2, 9.8, .45) };
const glyphCache = new Map();
function glyph(script, ch) {
  const key = script + ch; if (glyphCache.has(key)) return glyphCache.get(key);
  let r = Math.imul(ch.codePointAt(0), 2654435761) ^ Math.imul(script.charCodeAt(0) + script.length * 131, 40503);
  const rnd = () => ((r = Math.imul(r ^ (r >>> 15), 2246822507) + 0x6D2B79F5 | 0) >>> 0) / 4294967296;
  const g = PUNCT[ch] ? { d: PUNCT[ch], p: true } : { d: GLYPH[script](rnd) };
  glyphCache.set(key, g); return g;
}
// 寫的人：字多大、抖多少、斜多少（每個字轉一點、上下跳一點才像手寫；公文是印的，不抖）
const PC_HAND = { gentle: { jit: 1 }, kid: { jit: 3 }, elder: { jit: .6, slant: -9 }, terse: { jit: 1.2 }, report: { jit: 0 }, excited: { jit: 2.4 } };
const PC_INK = { kid: ['#e0709a', '#4f8fd6', '#3fae7a', '#e5953a'], excited: ['#d0507f', '#8a5cd0'] };   // 小朋友用好幾色蠟筆、興奮的人換行換顏色
function alien(text, script, hand, seed) {
  let r = seed | 0; const rnd = () => ((r = Math.imul(r ^ (r >>> 15), 2246822507) + 0x6D2B79F5 | 0) >>> 0) / 4294967296;
  return [...text.replace(/[〔〕]/g, '')].map(ch => {   // 〔〕是名字的記號，不畫
    if (ch === '　' || ch === ' ') return '<i class="gl-sp"></i>';
    const g = glyph(script, ch), j = hand.jit;
    const st = j ? ` style="rotate:${f1((rnd() - .5) * 6 * j + (hand.slant || 0))}deg;translate:0 ${f1((rnd() - .5) * 1.4 * j)}px;scale:${f1(1 + (rnd() - .5) * .12 * j)}"` : '';
    return `<svg class="gl${g.p ? ' p' : ''}" viewBox="0 0 ${g.p ? 5 : 10} 12"${st}><path d="${g.d}"/></svg>`;
  }).join('');
}
const PC_DECO = {
  kid: '<svg class="pc-doodle" viewBox="0 0 40 30"><path d="M8 18c-5-4-3-10 1-9 2 0 3 2 3 3 0-1 1-3 3-3 4-1 6 5 1 9l-4 3Z"/><path class="s" d="M30 6l1.5 3.5 3.5.5-2.6 2.4.7 3.6-3.1-1.8-3.1 1.8.7-3.6L25 10l3.5-.5Z"/></svg>',
  excited: '<i class="pc-stk"></i><i class="pc-stk b"></i>',
};
function pcBack(d) {
  const P = G.postcardOf(d, posesOf(d.species)), el = document.createElement('div'), t = new Date(d.postcardAt), sc = P.station.script, hand = PC_HAND[P.tone], inks = PC_INK[P.tone];
  el.className = `pc-face pc-back pcb-${P.tone} pcs-${P.station.id}`;   // pcb-＝寫的人（紙、筆跡）
  const line = (l, i) => `<p${inks ? ` style="color:${inks[i % inks.length]}"` : ''}>${alien(l, sc, hand, d.uid * 97 + i)}</p>`;
  el.innerHTML = `<div class="pc-msg">${P.lines.map(line).join('')}<p class="pc-sign">${alien(P.sign, sc, hand, d.uid * 97 + 9)}</p>${PC_DECO[P.tone] || ''}</div>
    <div class="pc-side"><div class="pc-stamp"><div><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="11"/><ellipse cx="20" cy="21" rx="17" ry="5"/><circle cx="16" cy="16" r="3"/></svg><small>宇宙郵政</small></div></div>
      <svg class="pc-mark" viewBox="0 0 110 56"><circle cx="28" cy="28" r="25"/><circle cx="28" cy="28" r="19"/><text x="28" y="24">${P.station.name.slice(0, -1)}</text><text class="d" x="28" y="38">${t.getMonth() + 1}.${t.getDate()}</text><path d="M58 18q6-5 12 0t12 0 12 0 12 0M58 28q6-5 12 0t12 0 12 0 12 0M58 38q6-5 12 0t12 0 12 0 12 0"/></svg>
      <div class="pc-to"><span>雨燕號</span><span>船長　收</span></div></div>
    <div class="pc-tr" hidden><b class="pc-tr-h">AI 翻譯・${P.station.scriptName}</b><div class="pc-tr-t"></div></div>`;
  return el;
}
function renderMail() {
  const got = G.postcards(state, now()).sort((a, b) => b.postcardAt - a.postcardAt), grid = document.createElement('div'); grid.className = 'pc-grid';
  for (const d of got) {
    const it = document.createElement('button'); it.className = 'pc-item' + (d.read ? '' : ' new');
    it.innerHTML = `<div class="pc-mini"></div><span>${birdName(d)} ${G.SPECIES[d.species].short}</span><small>${fmtDate(d.postcardAt)} 寄到</small>`;
    it.firstElementChild.append(pcFront(d)); it.onclick = () => openPostcard(d); grid.append(it);
  }
  $('mailList').replaceChildren(got.length ? grid : Object.assign(document.createElement('div'), { className: 'dempty', textContent: '還沒收到明信片' }));
}
let pcCur = null, pcTyping = 0;
function openPostcard(d) {
  pcCur = d; pcTranslate(false);
  const fl = $('pcFlip'); fl.replaceChildren(pcFront(d), pcBack(d));
  fl.classList.add('instant'); $('pcCard').classList.remove('flipped');   // 換一張：直接看正面，不播翻回來的動畫
  $('pcView').hidden = false; void fl.offsetWidth; fl.classList.remove('instant');
  const msg = fl.querySelector('.pc-msg'), sg = msg.querySelector('.pc-sign');   // 字太多放不下（看署名那行有沒有超出；貼紙、塗鴉不算）：整段縮小一點（每次 .5px），寫的人的筆跡比例不變
  for (let fs = parseFloat(getComputedStyle(msg).fontSize), lh = parseFloat(getComputedStyle(msg).lineHeight); sg.offsetTop + sg.offsetHeight > msg.clientHeight + 1 && fs > 9; ) { fs -= .5; lh -= .7; msg.style.fontSize = fs + 'px'; msg.style.lineHeight = lh + 'px'; }
  if (!d.read) { G.readPostcard(state, d.uid); save(); renderMail(); mailBadge(); }
}
// AI 翻譯：背面浮出全息框，一個字一個字打出來；再按一次回到原文。人的名字（〔〕）不翻：照原文的外星字，整個名字一次出現
function pcTranslate(on) {
  clearInterval(pcTyping); $('pcTr').textContent = on ? '看原文' : 'AI 翻譯';
  const tr = $('pcFlip').querySelector('.pc-tr'); if (!tr) return;
  tr.hidden = !on; if (!on) return;
  const P = G.postcardOf(pcCur, posesOf(pcCur.species)), sc = P.station.script, full = [...P.lines, P.sign], box = tr.querySelector('.pc-tr-t');
  const toks = l => l.split(/(〔[^〕]*〕)/).filter(Boolean).flatMap(s => s[0] === '〔' ? [{ html: `<span class="pc-tr-nm">${alien(s, sc, PC_HAND.report, 0)}</span>` }] : [...s]);
  const lines = full.map(toks);
  box.innerHTML = full.map((l, i) => `<p${i === full.length - 1 ? ' class="pc-sign"' : ''}></p>`).join('');
  const ps = box.querySelectorAll('p'); let i = 0, n = 0;
  pcTyping = setInterval(() => {
    if (i >= lines.length) return clearInterval(pcTyping);
    const tk = lines[i][n++]; if (tk.html) ps[i].insertAdjacentHTML('beforeend', tk.html); else ps[i].append(tk);
    if (n >= lines[i].length) { i++; n = 0; }
  }, 22);
}
// 信箱鍵：送過鳥去新家才出現；沒看過的明信片＝信箱鍵上的數字、下方「控制台」的「!」
function mailBadge() {
  const has = state.departed.some(d => d.way === 'home'), n = G.newPostcards(state, now()).length;
  $('mailBtn').hidden = !has;
  $('mailN').hidden = !n; $('mailN').textContent = n;
  $('navBridge').classList.toggle('badge', n > 0);
}
let pcCount = null;   // 寄到幾張了：變多＝剛寄到，冒通知
function mailTick() {
  const n = G.postcards(state, now()).length;
  if (pcCount != null && n > pcCount) toast('有明信片寄來囉！');
  pcCount = n; mailBadge();
  if (n && G.postcardDream(state, now())) save();   // 12-19 第一張明信片寄到的那晚
}
$('mailBtn').onclick = () => { renderMail(); $('mailPick').hidden = false; };
$('mailClose').onclick = () => { $('mailPick').hidden = true; };
$('mailPick').onclick = e => { if (e.target === $('mailPick')) $('mailPick').hidden = true; };
$('pcCard').onclick = $('pcTurn').onclick = () => $('pcCard').classList.toggle('flipped');
$('pcTr').onclick = () => { const c = $('pcCard'); if (c.classList.contains('flipped')) return pcTranslate($('pcTr').textContent === 'AI 翻譯'); c.classList.add('flipped'); setTimeout(() => pcTranslate(true), 450); };   // 在正面按：先翻過來再翻譯
$('pcClose').onclick = () => { $('pcView').hidden = true; pcTranslate(false); };

// ---------- 12-16 星球自由探索（使用者）：點東西，主角和 AI 聊幾句。第一次＝一段，之後＝一句；不卡主線 ----------
const SPOT_TALK = {
  grass: { first: [['me', '踩起來軟軟的。'], ['ai', '我也想踩。'], ['me', '你是投影，踩不到吧。'], ['ai', '……我可以想像。（踩踩踩。）']], again: [['think', '（鞋底沾到草的味道了。）']] },
  spring: { note: 'spring', first: [['me', '有溫泉耶。'], ['ai', '咦，怎麼沒在冒煙？我量一下……才 18°C。'], ['me', '……是冷泉啊。'], ['me', '奇怪，水底怎麼會有管子？'], ['ai', '看起來是人做的……好像一路接到太空站那邊。'], ['think', '（手伸進去……好冰。）']],
    again: [['me', '我還是不要泡好了。']], hot: [['think', '（冒著熱氣，暖暖的。）']] },
  station: { first: [['me', '那裡……有人住嗎？'], ['ai', '掃不到生命反應。不過門是關好的，不是被撞開的。'], ['me', '所以是自己離開的。'], ['ai', '嗯，收拾好才走的那種。']] },
  flower: { first: [['me', '這朵花在發光。'], ['ai', '要我分析能不能吃嗎？'], ['me', '不能吃。會發光是為了引蟲子過來，幫它把花粉帶走。'], ['ai', '……船長，你想起來了？'], ['me', '沒有。就是……知道。']], again: [['think', '（為什麼我會知道？）']] },
  falls: { first: [['ai', '最高那座，大概三千兩百公尺。'], ['me', '你連這個都量？'], ['ai', '降落前要先看地形啊。不然……'], ['ai', '……不然怎樣，我也不知道。反正就是要看。']], again: [['ai', '右邊那座比較好飛。（咦，好飛？）']] },
  ship: { first: [['me', '從外面看，這艘船舊舊的。'], ['ai', '船長，那叫「歷經風霜」。'], ['ai', '而且你看那條線條，那個烤漆……'], ['me', '烤漆明明掉了一大塊。'], ['ai', '……那是迷彩。']], again: [['ai', '（拍照的話，請從左邊四十五度。）']] },
  ai: { first: [['ai', '我也在看啦。這裡跟船上差好多。'], ['me', '你喜歡嗎？'], ['ai', '喜歡。風的資料好多，算都算不完。']], again: [['ai', '（羽毛被吹亂了。……投影的。）']] },
  sky: { first: [['me', '好久沒看到天空了。'], ['ai', '你冷凍了很久嘛。'], ['me', '……感覺不是一般的「好久」。']], again: [['think', '（雲飄得好慢。）']] },
};
// 12-19 潮汐星（使用者 12-17 定：「為什麼是船長」放在下一顆星球點太空船）。燈塔、潮池另外有劇情（run）
Object.assign(SPOT_TALK, {
  tShip: { first: [['me', '……說起來，我為什麼是船長？'], ['ai', '船上只有你一個人類，自動升任。'], ['me', '如果有兩個人呢？'], ['ai', '用甦醒時間判斷吧？'], ['me', '好隨興啊……']], again: [['ai', '從這裡看，雨燕號好小喔。']] },
  tMoon: { first: [['me', '兩個月亮……一大一小。'], ['ai', '潮水就是它們拉來拉去的。'], ['me', '所以才叫潮汐星啊。'], ['ai', '小的那個，一直跟在大的旁邊耶。']], again: [['think', '（兩個月亮，慢慢地走。）']] },
  tSea: { first: [['me', '海水好清楚，看得到底。'], ['ai', '有小魚！……啊，游走了。'], ['me', '你又抓不到。'], ['ai', '看看而已嘛。']], again: [['think', '（浪一下一下地，拍著沙灘。）']] },
  tWood: { first: [['me', '好大一根漂流木。'], ['ai', '從很遠的地方漂過來的吧。'], ['me', '海的另一邊，說不定有森林。']], again: [['think', '（坐起來剛剛好。）']] },
  tLight: { run: () => tLightTalk() },
  tPool: { run: () => tPoolTalk() },
  // 12-19 雪晶星
  sAurora: { first: [['me', '天空在發光……'], ['ai', '是極光！顏色一直在變耶。'], ['me', '綠的、粉紅的……好漂亮。']], again: [['think', '（極光慢慢地流動。）']] },
  sRing: { first: [['me', '那顆星球，有一圈光環。'], ['ai', '是冰塊和石頭繞成的。'], ['me', '從這裡看，好像戴著一頂帽子。']], again: [['think', '（戴帽子的星球，靜靜地掛在天上。）']] },
  sCrystal: { first: [['me', '這些藍藍的，是冰嗎？'], ['ai', '是冰晶。雪晶星的名字，就是從這裡來的吧。'], ['me', '亮晶晶的，好像寶石。']], again: [['think', '（冰晶一閃一閃的。）']] },
  sShip: { first: [['ai', '好冷……我的機身都結霜了。'], ['me', '回去幫你擦一擦。'], ['ai', '說好囉！']], again: [['ai', '快點回船上嘛。']] },
  sCabin: { run: () => sCabinTalk() },
  sCave: { run: () => sCaveTalk() },
  // 12-19 小樣：月塵星
  dRing: { first: [['me', '天上那顆好大……'], ['ai', '是一顆有光環的大行星。'], ['me', '大到佔了半個天空。'], ['ai', '光環是淡金色的耶，跟沙丘一樣。']], again: [['think', '（大行星靜靜地掛在天上。）']] },
  dSand: { first: [['me', '捧起一把沙……'], ['me', '從指縫慢慢飄走了。'], ['ai', '重力小嘛。好像下雪倒過來。']], again: [['think', '（細沙一閃一閃，往上飄。）']] },
  dShip: { first: [['ai', '重力小，降落好輕鬆。'], ['me', '你上次不是說，降落前要先看地形？'], ['ai', '……這次例外。']], again: [['ai', '雨燕號停在沙上，好像也在發光耶。']] },
  dDome: { run: () => dDomeTalk() },
  dDune: { run: () => dDuneTalk() },
  dArch: { run: () => dArchTalk() },
});
// 12-31 損毀的設計圖（時機看 core PLANS）：when＝什麼時候才找得到。第一次點就有的，聊完接著找到；其他的等那裡的星星再閃，再點一次
const PLAN_SPOT = [
  { spot: 'spring', how: 'event', when: () => G.chargeLevel(state, now()) === 1 && !!r9().power, say: [['me', '石頭下面，壓著一張紙。'], ['ai', '是家具的設計圖耶！\n……被熱氣蒸得皺巴巴的。']] },
  { spot: 'tWood', how: 'spot', say: [['me', '木頭的縫裡，卡著一捲東西。'], ['ai', '是家具的設計圖耶！\n……泡過海水，字都糊掉了。']] },
  { spot: 'tLight', how: 'mark', when: () => G.isOpen(state, 'obs2'), say: [['me', '燈塔的樓梯下面，有一張設計圖。'], ['ai', '在這裡放好久了……\n受潮了，只看得清楚一半。']] },
  { spot: 'tSea', how: 'event', when: () => !!tide().lit, say: [['me', '大潮退掉以後，\n沙灘上留下好多東西。'], ['ai', '這張……是設計圖耶！\n濕答答的。'], ['me', '先晾乾再說吧。']] },
  { spot: 'sCrystal', how: 'spot', say: [['me', '……冰晶裡面，凍著一張紙。'], ['ai', '是設計圖！\n冰把它撐裂了。'], ['me', '帶回船上，慢慢退冰吧。']] },
  { spot: 'sCabin', how: 'event', when: () => !!snow().seeds, say: [['me', '溫室的架子後面，\n掉了一張設計圖。'], ['ai', '凍得硬邦邦的……\n小心，一碰就掉一角。']] },
  { spot: 'sCabin', how: 'mark', when: () => !!snow().inside, say: [['me', '暖爐旁邊，塞著一張設計圖。'], ['ai', '邊邊有點燒焦耶。'], ['me', '……差點就被拿去生火了。']] },
  { spot: 'dDune', how: 'spot', say: [['me', '沙子裡，露出一個紙角。'], ['ai', '是設計圖！\n……被沙子磨到快看不見了。']] },
  { spot: 'dDome', how: 'mark', when: () => !!moon().dome, say: [['me', '筆記的最後面，\n夾著一張設計圖。'], ['ai', '破了好幾個洞耶。'], ['think', '（這張……也是我畫的嗎？）']] },
  { spot: 'dArch', how: 'event', when: () => !!moon().arch, say: [['me', '拱門的石縫裡，\n塞著一張設計圖。'], ['ai', '好像是坐在這裡畫的。'], ['me', '……畫到一半就停了。']] },
];
const planAt = (k, pl = planetNow()) => PLAN_SPOT.find(x => x.spot === k && G.planLeft(state, pl, x.how) && (!x.when || x.when()));
async function findPlan(p) {
  await ST.talk(p.say);
  if (!G.givePlan(state, planetNow(), p.how)) return; save(); toast(gotMsg(PLAN_NAME, 1));
  if (!state.story.planTold) { state.story.planTold = 1; save(); await ST.talk([['ai', '拿回去給資料修復機，\n說不定修得好！']]); }
}
// 沒點過的地方閃一顆星（世界座標）；每顆星球一組。12-22 AI 玩家試玩：天上的星星被上面的地名牌、按鈕蓋住 → 一律放在那排下面（y 124 以下，有測試）
const SPOT_STAR = {
  jungle: { sky: [470, 132], falls: [222, 214], flower: [124, 338], spring: [214, 574], grass: [584, 548], station: [662, 300], ship: [370, 132], ai: [296, 462] },
  tide: { tShip: [400, 132], tLight: [238, 126], tMoon: [606, 134], tSea: [520, 252], tPool: [270, 356], tWood: [690, 298] },   // 12-23 劇情檢查 F19：兩位玩家都沒點到太空船 → 排第一個（第一個閃）
  snow: { sAurora: [230, 132], sRing: [580, 128], sCabin: [640, 200], sCave: [150, 250], sCrystal: [296, 290], sShip: [400, 132] },
  dune: { dRing: [650, 126], dDome: [124, 236], dArch: [668, 224], dDune: [450, 292], dSand: [400, 560], dShip: [400, 132] },
};
const tide = () => G.tideOf(state), snow = () => G.snowOf(state), moon = () => G.moonOf(state);
const firstPlant = () => !!(state.story.planted || state.story.harvested || G.gardenState(state).plots.some(Boolean));   // 12-21 種下第一顆種子（舊存檔收成過、田裡有東西也算）→ 太空站的觀測紀錄
const spotsSeen = () => state.story.spots || (state.story.spots = {});
function renderSpots() {
  // 12-17 使用者手機：有對話的提示閃光不明顯（原本 18 單位、白色，跟花和螢火蟲混在一起）→ 大一倍的金色星星＋光暈＋往外擴散的光環，不會整個消失
  const s = spotsSeen(), R = 16, r = 4.6, star = (x, y) => `M${x} ${y - R}L${x + r} ${y - r}L${x + R} ${y}L${x + r} ${y + r}L${x} ${y + R}L${x - r} ${y + r}L${x - R} ${y}L${x - r} ${y - r}Z`;
  const fresh = k => k === 'tLight' ? !s[k] || (!!tide().lit && !G.isOpen(state, 'obs2')) : k === 'sCabin' ? !s[k] || (!!snow().ball && !snow().inside) : k === 'dArch' ? !s[k] || (!!moon().sasa && !moon().arch) : !s[k] && !(k === 'station' && G.lobbyDone(state)) && !(k === 'ship' && $('jShip').hidden);   // 燈塔點亮後裡面還有東西 → 再閃一次
  for (const g of document.querySelectorAll('.spot-tw')) g.innerHTML = Object.entries(SPOT_STAR[g.dataset.pl] || {}).filter(([k]) => fresh(k) || planAt(k, g.dataset.pl) || lureAt(k))   // 12-31 還有設計圖沒拿、還沒教擺家具的地方也閃
    .map(([k, [x, y]], i) => `<g${k === 'spring' && r9().poolHint ? ' class="hot"' : ''} style="--d:${-i * .7}s"><circle class="tw-ring" cx="${x}" cy="${y}" r="${R}"/><path d="${star(x, y)}"/></g>`).join('');   // 12-24 第二輪：溫泉那顆變大（poolHint）
  $('planet').classList.toggle('t-lit', !!tide().lit);
  renderSnow(); renderDune();
}
let lastSpotAt = 0;
// 12-24 第二輪（小圓、小安：星星像一個個沒方向的小笑話）：叢林星點了 4 顆還沒去溫泉 → 溫泉那顆變大，AI 提一句（只一次）
async function poolHint() {
  const s = spotsSeen(); if (state.docked !== 'jungle' || s.spring || r9().poolHint) return;
  if (Object.keys(SPOT_STAR.jungle).filter(k => s[k]).length < 4) return;
  r9().poolHint = 1; save(); renderSpots();
  await ST.wait(400); await ST.talk([['ai', '那邊的水……底下好像有東西？']]);
}
async function spotTalk(k) {
  lastSpotAt = Date.now();
  if (storyBusy || document.querySelector('.st-talk') || !$('lobby').hidden) return false;
  const s = spotsSeen(), S = SPOT_TALK[k], hot = k === 'spring' && G.chargeLevel(state, now()) === 1, plan = planAt(k);
  if (plan && s[k]) { storyBusy = true; try { await findPlan(plan); } finally { storyBusy = false; lastSpotAt = Date.now(); renderSpots(); } return true; }   // 來過的地方：一次一件事，先拿設計圖
  if (S.run) { storyBusy = true; try { await S.run(); if (plan && view === 'planet') await findPlan(plan); } finally { storyBusy = false; lastSpotAt = Date.now(); save(); renderSpots(); } return true; }
  const lines = hot ? S.hot : s[k] ? S.again : S.first; s[k] = 1; if (k === 'spring') r9().cold = 1; save(); renderSpots();
  storyBusy = true;
  try { await ST.talk(lines); if (S.note && !hot) await noteAdd(S.note); if (plan) await findPlan(plan); await poolHint(); } finally { storyBusy = false; lastSpotAt = Date.now(); renderSpots(); }
  return true;
}
// 12-31 遇到之後，當地生物要空地有家具才會來玩（留基因）：空地是空的 → 牠家那顆星星再閃，點了提一句（每顆星球一次）；之後點牠也看得到
const LURE = {
  tPool: { pl: 'tide', met: () => !!tide().jelly, say: [['think', '（有一隻水母，一直往空地那邊飄。）'], ['ai', '要不要在空地擺一件家具？\n牠說不定會過來玩！']], out: '（水母飄去空地那邊玩了。）' },
  sCave: { pl: 'snow', met: () => !!snow().ball, say: [['ai', '雪球在空地那邊滾來滾去耶。'], ['ai', '擺一件家具的話，\n牠說不定會過來玩！']], out: '（冰洞空空的。雪球去空地那邊玩了。）' },
  dArch: { pl: 'dune', met: () => !!moon().arch, say: [['ai', '沙沙的耳朵，\n一直對著空地那邊。'], ['ai', '擺一件家具的話，\n牠說不定會跑過來玩！']], out: '（拱門下沒有人。沙沙去空地那邊玩了。）' },
};
const lured = () => state.story.lured || (state.story.lured = {});
const lureAt = k => { const x = LURE[k]; return !!x && x.met() && !lured()[x.pl] && lotsEmpty(x.pl); };
async function lureTalk(k) {   // 回傳 true＝講過了
  const x = LURE[k]; if (visiting(x.pl)) { await ST.talk([['think', x.out]]); return true; }
  if (!lureAt(k)) return false; lured()[x.pl] = 1; save(); await ST.talk(x.say); return true;
}
document.querySelector('.pworld').addEventListener('click', e => { const el = e.target.closest('.spot'); if (el && !(el.dataset.spot === 'ship' && $('jShip').hidden)) spotTalk(el.dataset.spot); });
$('pAi').onclick = () => spotTalk('ai');
function paintPAi() { $('pAi').style.setProperty('--hc', HOLO_COLORS[look.color]); holoSvg($('pAiSvg'), look.shape, HOLO_COLORS[look.color], false); }
const crew = $('crew'), DESK = { x: 175, y: 480 };   // 鳥站的地方＝桌上投影機的圓盤（面板座標）
let crewList = [], crewIdx = 0, crewBird = null, crewBusy = false;
const wait = ms => new Promise(ok => setTimeout(ok, ms));
// 投影光線：從投影機圓盤兩側連到現在打開的視窗下緣
function drawRays() {
  const win = crew.classList.contains('list') ? crew.querySelector('.crew-list') : crew.classList.contains('detail') ? $('crewInfo') : null;
  const sheet = crew.querySelector('.ray-fill'), edge = crew.querySelector('.ray-line');
  if (!win) return;
  const l = win.offsetLeft + 8, rr = win.offsetLeft + win.offsetWidth - 8, b = win.offsetTop + win.offsetHeight, y = DESK.y - 4;
  sheet.setAttribute('d', `M${DESK.x - 30} ${y} L${l} ${b} H${rr} L${DESK.x + 30} ${y} Z`);
  edge.setAttribute('d', `M${DESK.x - 30} ${y} L${l} ${b} M${DESK.x + 30} ${y} L${rr} ${b}`);
}
function openRoster() {
  freeAct('roster');
  $('rosterVeil').classList.add('show'); $('pickway').classList.remove('show');
  localStorage.setItem('birds-roster-seen', state.birds.length); renderMonitor();
  if (crewBird) { crewBird.el.remove(); crewBird = null; }
  crewBusy = false; crew.className = 'panel crew list'; rosterTab = 'ship';
  renderCrewList(); drawRays();
}
// 12-15 使用者：分太空船、太空站兩頁；運輸中的放太空站那頁
let rosterTab = 'ship';
const onShip = b => G.birdLoc(b) === 'ship';
document.querySelectorAll('#rtabs button').forEach(k => k.onclick = () => { if (crewBusy) return; rosterTab = k.dataset.t; renderCrewList(); });
function renderCrewList() {
  const tabs = $('rtabs'), st = !!G.isOpen(state, 'station'); tabs.hidden = !st; if (!st && rosterTab === 'station') rosterTab = 'ship';
  const nShip = state.birds.filter(onShip).length, nSt = state.birds.length - nShip;
  tabs.querySelectorAll('button').forEach(k => { k.classList.toggle('on', k.dataset.t === rosterTab); k.querySelector('i').textContent = k.dataset.t === 'ship' ? nShip : nSt; });
  $('rosterN').textContent = rosterTab === 'ship' ? G.shipCount(state) + ' / ' + state.cabin : G.stationCount(state) + ' / ' + G.STATION_CAP;
  crewList = [...state.birds].reverse().filter(b => onShip(b) === (rosterTab === 'ship'));          // 新孵的在前面
  const grid = $('rgrid'); grid.innerHTML = '';
  if (!crewList.length) { grid.innerHTML = '<div class="dempty">' + (!state.birds.length ? '去實驗室孵第一隻鳥鳥吧' : rosterTab === 'ship' ? '鳥鳥都在太空站' : '太空站還沒有鳥鳥') + '</div>'; return; }
  crewList.forEach((b, i) => {
    const card = document.createElement('button'); card.className = 'rcard';
    card.innerHTML = `<div class="pic"></div><div class="nm">${birdName(b)}<br>${G.SPECIES[b.species].short}</div>${locChip(b)}`;
    card.onclick = () => pickCrew(i);
    grid.append(card);
    birdPic(card.querySelector('.pic'), b.species, 92, b.colors);
  });
}
// 飛行兩格（翅膀上、下）：放在站姿圖上，眼睛對齊。12-16 修：面向右邊時也要翻（以腳為軸，跟站姿圖同一條軸）
function flyEl(f, w, species) {
  const fly = document.createElement('div'), A = BIRD_ART[species] || BIRD_ART.tiel; fly.className = 'fly';
  Object.assign(fly.style, { left: f.left + 'px', top: f.top + 'px', width: f.w + 'px', transformOrigin: (w * A.foot.x - f.left) + 'px 50%' });
  fly.append(cloneCanvas(f.up, 'up'), cloneCanvas(f.down, 'down')); return fly;
}
// 鳥站到桌面上（腳對齊桌面線）
async function placeCrewBird(b, hidden) {
  const w = Math.round(150 * (G.SPECIES[b.species].size || 1));
  const [sc, f] = await Promise.all([makeShowcase(b.species, b.colors, w), flyFrames(b.species, w, b.colors).catch(() => null)]);
  sc.el.classList.add('crew-bird'); sc.el.classList.toggle('lit-bird', !!b.glow); sc.el.classList.toggle('ghost-bird', G.birdLoc(b) !== 'ship');   // 不在船上：只是投影
  if (f) sc.el.append(flyEl(f, w, b.species));
  if (hidden) sc.el.style.opacity = 0;               // 要飛進來的：先藏著，動畫開始才出現
  sc.el.style.left = DESK.x - sc.el.style.width.replace('px', '') * sc.foot.x + 'px';
  sc.el.style.top = DESK.y - sc.h * sc.foot.y + 'px';
  crew.append(sc.el);
  return sc;
}
const FLY_IN = [
  { transform: 'translate(230px, -400px) scale(.4) rotate(14deg)', opacity: 0 },
  { opacity: 1, offset: .15 },
  { transform: 'translate(110px, -230px) scale(.7) rotate(6deg)', offset: .5 },
  { transform: 'translate(0, -40px) scale(1) rotate(-3deg)', offset: .82 },
  { transform: 'none', opacity: 1 }];
async function pickCrew(i) {
  if (crewBusy) return; crewBusy = true; crewIdx = i;
  crew.classList.replace('list', 'fold');            // 名單收進投影機
  const sc = await placeCrewBird(crewList[i], true).catch(() => null);
  if (!sc) { crewBusy = false; return; }
  crewBird = sc;
  sc.el.classList.add('flying');                     // 拍著翅膀飛進來
  const fly = sc.el.animate(FLY_IN, { duration: 950, delay: 150, fill: 'backwards', easing: 'cubic-bezier(.3,.6,.4,1)' });
  sc.el.style.opacity = '';
  await fly.finished;
  sc.el.classList.remove('flying');
  sc.hop(); renderCrewInfo();
  crew.classList.replace('fold', 'detail');          // 上方投影牠的資料
  drawRays();
  crewBusy = false;
}
let mvArmed = null, mvTimer = 0;
function renderCrewInfo() {
  const b = crewList[crewIdx], sp = G.SPECIES[b.species], rv = state.visitors.find(v => v.birdUid === b.uid), loc = G.birdLoc(b);
  const on = rv && state.room.furniture.find(f => f.uid === rv.furnitureUid), ov = !rv && outV(b.uid), oit = ov && outItem(ov.slot);
  // 12-23 使用者：鳥跟家具互動不寫「坐」，寫鳥的動作，跟著家具類型（core.js FURN_TYPES）
  const no = rv && state.rooms.length ? G.ROOMS[G.visitRoom(state, rv)].no : '';
  const here = rv ? (on ? '在' + (no && no + ' 的') + G.FURNITURE[on.id].name + G.furnAct(on.id) : no ? '正在 ' + no + ' 玩' : '正在房間玩') : ov ? (oit ? '在戶外的' + G.FURNITURE[oit.id].name + G.furnAct(oit.id) : '在戶外玩') : '';   // 12-16 戶外的原本寫成「在艙房休息」
  const box = $('crewInfo');
  box.innerHTML = `<div class="hw-head"><span>CREW No.${String(state.birds.length - crewIdx).padStart(3, '0')}</span><i></i><i></i><i></i></div>
    <b>${birdName(b)} ${sp.short}</b>
    <div class="facts">${sp.sizeClass}・全長 ${sp.len}・${sp.g}${G.birdMarks(b).map(k => `<em class="mk mk-${k}">${G.HATCH_MARKS[k]}</em>`).join('')}</div>
    <div class="facts">孵出來 ${fmtDate(b.bornAt)}・${here || (loc === 'station' ? '住在太空站' : loc === 'pod' ? '在運輸艙，等你接上船' : loc === 'moving' ? (b.move.to === 'station' ? '運輸中・前往太空站' : '運輸中・回太空船') : '在艙房休息')}</div>
    <div class="chips"><i>基因</i>${G.genesOf(b.species).map(geneChip).join('')}</div>
    <div class="chips"><i>喜歡</i>${favChips(b.species, G.researchOf(state, b.species))}</div>
    <div class="acts">${G.isOpen(state, 'station') ? `<button class="send move"${loc === 'moving' ? ' disabled' : ''}>${loc === 'station' ? '接回太空船' : loc === 'pod' ? '接上船' : loc === 'moving' ? '運輸中' : '送到太空站'}</button>` : ''}${loc === 'ship' && G.storyAt(state, 'seat') ? b.stay ? (G.storyAt(state, 'free') ? '<button class="send free">自由活動</button>' : '') : '<button class="send seat">留在房間</button>' : ''}${G.isOpen(state, 'post') ? '<button class="send away">送走</button>' : ''}</div>`;
  const send = box.querySelector('.send.away'), mv = box.querySelector('.send.move'), seat = box.querySelector('.send.seat'), free = box.querySelector('.send.free');
  if (seat) seat.onclick = () => crewSeat(b);
  if (free) free.onclick = () => { const r = G.freeBird(state, b.uid, now()); if (!r.ok) return toast(r.reason); afterSeat(); renderCrewInfo(); toast(callName(b) + (r.out ? '出去玩囉！' : '可以到處玩囉！')); };   // 12-28 留在房間的 → 放牠自由
  if (send) send.disabled = loc !== 'ship';
  if (send && !send.disabled && !state.story.postSeen) {   // 12-23 劇情檢查 F26：第一次看到「送走」圈一下（AI 不在對話裡教）
    state.story.postSeen = 1; save(); renderMonitor();
    const stop = ST.coach(send, '', 'above', false); ST.until(() => !send.isConnected || !$('rosterVeil').classList.contains('show')).then(stop);
  }
  const sat = loc === 'ship' ? stayWarn(b) : '';   // 12-22 留在房間的：按第一下先提醒羽毛會變少，再按一下才送
  if (mv && sat && mvArmed === b.uid) mv.textContent = '確定送去？';
  if (mv) mv.onclick = () => { if (sat && mvArmed !== b.uid) { mvArmed = b.uid; const t0 = mv.textContent; mv.textContent = '確定送去？'; clearTimeout(mvTimer); mvTimer = setTimeout(() => { mvArmed = null; if (mv.isConnected) mv.textContent = t0; }, 3000); toast(sp.short + '一走，' + sat + '喔'); return; }
    mvArmed = null; const r = loc === 'pod' ? G.boardBird(state, b.uid) : G.moveBird(state, b.uid, loc === 'station' ? 'ship' : 'station', now()); if (!r.ok) return toast(r.reason); save(); if (loc === 'pod') syncBirds(false); renderPodBtn(); rosterTab = onShip(b) ? 'ship' : 'station'; renderCrewList(); crewIdx = Math.max(0, crewList.indexOf(b)); if (crewBird) crewBird.el.classList.toggle('ghost-bird', !onShip(b)); renderCrewInfo(); renderMonitor(); renderStation(); toast(loc === 'pod' ? callName(b) + '上船囉！' : '運輸艙出發囉！' + fmtMove(r.arriveAt - now()) + '後到'); };
  if (send) send.onclick = () => openPickway(b);
  box.classList.remove('flick'); void box.offsetWidth; box.classList.add('flick');
  crew.classList.toggle('solo', crewList.length < 2);
  drawRays();
}
// 左右換鳥：不飛進飛出，直接換一隻站在桌上
async function switchCrew(d) {
  if (crewBusy || !crewBird) return; crewBusy = true;
  crewIdx = (crewIdx + d + crewList.length) % crewList.length;
  const sc = await placeCrewBird(crewList[crewIdx]).catch(() => null);
  if (sc) { crewBird.el.remove(); crewBird = sc; renderCrewInfo(); sc.hop(); }
  crewBusy = false;
}
// 12-16 GPT 試玩：在艙房休息的鳥不知道怎麼讓牠出來 → 「留在房間」（12-28 改名，原本叫「找位子」）：關掉名單，打開有空位的家具，牠先放在空位上，按「完成」就坐上去
async function crewSeat(b) {
  const free = G.openSpots(state, 'room', b.species), at = free.find(p => (p.r || 0) === roomNo) || free[0];   // 先找現在這一間
  if (!at) return toast(state.room.furniture.some(f => G.FURNITURE[f.id].spots) ? '房間的家具都有鳥在玩了耶' : '房間還沒有能玩的家具耶');
  if (crewBusy) return; crewBusy = true;
  await crewFlyAway(); $('rosterVeil').classList.remove('show'); crewBusy = false;
  if (view !== 'room') showView('room');
  setRoom(at.r || 0); openSeat({ out: false, id: at.at }); if (!seatAt) return;
  seatDraft[at.spot] = b.uid; seatI = at.spot; renderSeat();
}
// 鳥飛走（上一步、離開、送走）
async function crewFlyAway() {
  if (!crewBird) return;
  const el = crewBird.el, dir = -1; crewBird = null;   // 一律轉向左邊、往左上飛走
  el.classList.remove('face-r');
  crew.classList.replace('detail', 'fold');
  el.classList.remove('hop');
  setTimeout(() => el.classList.add('flying'), 110);  // 蹲一下再拍翅膀起飛
  await el.animate([
    { transform: 'none' },
    { transform: 'translate(0, 10px) scale(1.06, .9)', offset: .15 },
    { transform: `translate(${dir * 90}px, -200px) scale(.75) rotate(${dir * 8}deg)`, offset: .55 },
    { transform: `translate(${dir * 240}px, -420px) scale(.4) rotate(${dir * 14}deg)`, opacity: 0 }], { duration: 750, easing: 'ease-in' }).finished;
  el.remove();
}
async function crewBack() {
  if (crewBusy) return;
  crewBusy = true;
  await crewFlyAway();
  renderCrewList(); crew.className = 'panel crew list'; drawRays();
  crewBusy = false;
}
$('crewBack').onclick = crewBack;
$('crewPrev').onclick = () => switchCrew(-1);
$('crewNext').onclick = () => switchCrew(1);
function openPickway(b) {
  pickBird = b;
  const box = $('pwBird'); box.innerHTML = `<div class="pic"></div><span>${birdName(b)} ${G.SPECIES[b.species].short}</span>`;
  birdPic(box.querySelector('.pic'), b.species, 170, b.colors);
  const warn = stayWarn(b); $('pwNote').textContent = warn; $('pwNote').hidden = !warn;   // 12-22
  $('pickway').classList.add('show');
}
for (const w of document.querySelectorAll('.way')) w.onclick = () => {
  if (!pickBird) return;
  const r = G.sendAway(state, pickBird.uid, w.dataset.way, now());
  if (!r.ok) { toast(r.reason); return; }
  const name = G.SPECIES[pickBird.species].short;
  save(); pickBird = null; renderLab(); renderMonitor();
  $('pickway').classList.remove('show');
  toast(w.dataset.way === 'home' ? name + '跟郵差去新家囉' : name + '到鳥鳥樂園囉');
  crewBack();                                        // 鳥飛走，回到名單
};
$('pwCancel').onclick = () => { pickBird = null; $('pickway').classList.remove('show'); };
$('cabinBtn').onclick = openRoster;
$('rosterClose').onclick = async () => {
  if (crewBusy) return; crewBusy = true;
  await crewFlyAway();                               // 在看某一隻：先飛走再關
  $('rosterVeil').classList.remove('show'); crewBusy = false;
};

// 12-17 使用者：除了教學，按「放進房間」不要把我帶去房間（想留著繼續孵蛋）；「點家具讓牠上去玩」只提示一次
$('hatchOk').onclick = () => { $('veil').classList.remove('show');
  if (lastHatch && lastHatch.species === 'tiel' && state.birds.filter(b => b.species === 'tiel').length === 1) tielHi = true;   // 第一隻玄鳳
  if (!G.storyAt(state, 'free') || tielHi) { showView('room'); return; }   // 劇情中由劇情接手
  if (lastHatch && G.isMoonBird(lastHatch) && !state.story.moonHi && !storyBusy) {   // 12-24 第二輪：第一隻月塵鳥（月塵還是不穩定）
    state.story.moonHi = 1; save(); storyBusy = true;
    ST.talk([['ai', `是${G.SPECIES[lastHatch.species].name}！……月塵好像沒混進去耶。`], ['think', '（月塵……還是不肯跟別的基因合在一起。）']]).finally(() => storyBusy = false);
    return;
  }
  const nm = lastHatch ? G.SPECIES[lastHatch.species].short : '';
  if (state.story.seatTip) { toast(nm + '住進艙房囉！'); return; }
  state.story.seatTip = 1; save(); toast('到房間點家具，讓牠上去玩吧'); };   // toast 一行，太長會超出畫面

// ---------- 圖鑑（需求 D1～D3）：沒見過的是黑影；點開看介紹、配方、收集到的花色 ----------
let dexTab = 'bird';
const fmtDate = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate(); };
for (const b of document.querySelectorAll('.dtabs button')) b.onclick = () => { dexTab = b.dataset.tab; renderDex(); };
// 圖鑑＝資料庫電腦（12-11）：沒見過的鳥一律同一款黑影＋UNKNOWN（使用者：不要從黑影猜出是哪種）；家具留自己的黑影＋UNKNOWN
// 12-11 使用者：沒見過的家具也統一黑影，分牆上（掛著的牌子）和地面（放在地上的圓頂）兩種
const UNK = '<b class="unk">UNKNOWN</b>';
const SHAPE_WALL = '<svg class="unk-shape" viewBox="0 0 80 70"><circle cx="40" cy="6" r="3.5"/><path d="M40 5L20 26h5L40 10l15 16h5z"/><rect x="14" y="24" width="52" height="36" rx="9"/></svg>';
const SHAPE_FLOOR = '<svg class="unk-shape" viewBox="0 0 80 70"><ellipse cx="40" cy="64" rx="32" ry="4" opacity=".5"/><path d="M14 63V42a26 24 0 0 1 52 0v21z"/></svg>';
const UNKNOWN_WALL = SHAPE_WALL + UNK, UNKNOWN_FLOOR = SHAPE_FLOOR + UNK;
// 卡片名字：五個字以上字小一點，不擠到卡片邊
const cardName = t => `<b class="nm${t.length >= 5 ? ' long' : ''}">${t}</b>`;
const UNKNOWN_PIC = '<svg class="unk-shape" viewBox="0 0 80 70"><path d="M14 22l-7 3 7 3z"/><circle cx="25" cy="23" r="13"/><ellipse cx="40" cy="41" rx="22" ry="18"/><path d="M54 46l22 17-5 4-23-13z"/></svg><b class="unk">UNKNOWN</b>';
const STARS = sp => '★'.repeat(sp.stars || 1);   // 配出難度（core.js SPECIES.stars）
const fileNo = n => '<span class="no">No.' + String(n).padStart(3, '0') + '</span>';
// 代碼流（12-11 使用者：背景太花）→ 只在螢幕左邊一條窄欄往下流，狀態列有一行往左跑；內容是基因序列和十六進位，只是裝飾
(function codeRain() {
  const pick = s => s[Math.floor(Math.random() * s.length)];
  const word = () => Math.random() < .5 ? Array.from({ length: 4 }, () => pick('ATCG')).join('') : Math.floor(Math.random() * 65535).toString(16).toUpperCase().padStart(4, '0');
  const col = Array.from({ length: 30 }, word).join('\n'); const sp = document.createElement('span'); sp.textContent = col + '\n' + col; $('codeRain').append(sp);   // 兩份接起來，捲一半剛好接回開頭
  const run = Array.from({ length: 18 }, word).join(' '); $('ticker').textContent = run + ' ' + run + ' ';
})();
// 詳細頁：資料一行一行打字出來，像電腦在讀檔
function typeIn(box) {
  let at = 200;
  for (const el of box.querySelectorAll('.facts, p, h4')) {
    if (el.querySelector('.redact')) continue;   // 蓋黑塊的不打字（打字會把黑塊洗掉）
    const full = el.textContent; el.textContent = ''; el.classList.add('typing');
    const start = at; at += full.length * 16 + 120;
    setTimeout(() => { let i = 0; const iv = setInterval(() => { el.textContent = full.slice(0, ++i); if (i >= full.length) { clearInterval(iv); el.classList.remove('typing'); } }, 16); }, start);
  }
  box.querySelectorAll('.row').forEach((r, i) => r.style.animationDelay = (.25 + i * .25) + 's');
}
function renderDex() {
  for (const b of document.querySelectorAll('.dtabs button')) b.classList.toggle('on', b.dataset.tab === dexTab);
  const sp = G.dexSpecies(state), fu = Object.keys(G.FURNITURE);
  $('dnBird').textContent = sp.filter(id => id in state.seen).length + '/' + sp.length;
  $('dnFurn').textContent = fu.filter(id => id in state.seenFurniture).length + '/' + fu.length;
  const grid = $('dgrid'); grid.innerHTML = ''; grid.lastRegion = null;
  const pl = Object.keys(G.PLANET_DEX).filter(planetSeen).length;
  $('dexStatus').textContent = '> ' + (dexTab === 'bird' ? $('dnBird').textContent : dexTab === 'furn' ? $('dnFurn').textContent : dexTab === 'planet' ? pl + '/?' : Object.keys(G.aliensSeen(state)).length + '/?') + ' FOUND';
  if (dexTab === 'album') return renderAlbum();   // 12-28
  if (dexTab === 'planet') {
    for (const [n, id] of Object.keys(G.PLANET_DEX).entries()) {
      const seen = planetSeen(id), card = document.createElement('button');
      card.className = 'dcard' + (seen ? '' : ' unseen');
      card.innerHTML = `${fileNo(n + 1)}<div class="pic">${seen ? planetSVG(id, 70) : UNKNOWN_ORB}</div>${cardName(seen ? (wiped(id) ? '▓▒░▒▓' : G.PLANET_DEX[id].name) : '？？？')}`;
      if (seen) card.onclick = () => openDexPlanet(id);
      grid.append(card);
    }
    const n0 = Object.keys(G.PLANET_DEX).length;
    for (let i = 0; i < G.PLANET_DEX_UNKNOWN; i++) grid.insertAdjacentHTML('beforeend', `<div class="dcard unseen">${fileNo(n0 + i + 1)}<div class="pic">${UNKNOWN_ORB}</div>${cardName('？？？')}</div>`);
    return;
  }
  if (dexTab === 'alien' && Object.keys(G.aliensSeen(state)).length) {   // 12-19 潮汐星遇到發光水母時開（溫溫一起補進去）
    const seen = G.aliensSeen(state), ids = Object.keys(G.ALIENS);
    for (const [n, id] of ids.entries()) {
      const ok = id in seen, card = document.createElement('button');
      card.className = 'dcard' + (ok ? '' : ' unseen');
      card.innerHTML = `${fileNo(n + 1)}<div class="pic">${ok ? ALIEN_PIC[id](70) : UNKNOWN_PIC}</div>${cardName(ok ? G.ALIENS[id].name : '？？？')}`;
      if (ok) card.onclick = () => openDexAlien(id);
      grid.append(card);
    }
    for (let i = ids.length; i < 6; i++) grid.insertAdjacentHTML('beforeend', `<div class="dcard unseen">${fileNo(i + 1)}<div class="pic">${UNKNOWN_PIC}</div>${cardName('？？？')}</div>`);
    return;
  }
  if (dexTab === 'alien') {
    grid.innerHTML = '<div class="dempty">&gt; 停靠星球後會遇到_</div>' + Array.from({ length: 6 }, (_, i) => `<div class="dcard unseen">${fileNo(i + 1)}<div class="pic">${UNKNOWN_PIC}</div>${cardName('？？？')}</div>`).join('');
    return;
  }
  if (dexTab === 'furn') {
    for (const [n, id] of fu.entries()) {
      const seen = id in state.seenFurniture, card = document.createElement('button');
      card.className = 'dcard' + (seen ? '' : ' unseen');
      card.innerHTML = `${fileNo(n + 1)}<div class="pic">${seen ? thumbOf(id) : G.FURNITURE[id].place === 'wall' ? UNKNOWN_WALL : UNKNOWN_FLOOR}</div>${cardName(seen ? G.FURNITURE[id].name : '？？？')}`;
      if (seen) card.onclick = () => openDexFurn(id);
      grid.append(card);
    }
    return;
  }
  // 照真實產地分段（12-11）；編號照名單順序不變
  for (const [n, id] of [...sp.entries()].sort((a, b) => G.REGIONS.indexOf(G.SPECIES[a[1]].region) - G.REGIONS.indexOf(G.SPECIES[b[1]].region) || a[0] - b[0])) {
    if (G.SPECIES[id].region !== grid.lastRegion) { grid.lastRegion = G.SPECIES[id].region; grid.insertAdjacentHTML('beforeend', `<div class="dsec">${grid.lastRegion}</div>`); }
    const seen = id in state.seen, card = document.createElement('button');
    card.className = 'dcard' + (seen ? '' : ' unseen');
    const got = Object.keys(G.seenFeatures(state, id)).length;   // 12-17：圖鑑收集花色特徵（名字裡的詞），不是完整名字
    card.innerHTML = `${fileNo(n + 1)}<span class="lv">${STARS(G.SPECIES[id])}</span><div class="pic">${seen ? '' : UNKNOWN_PIC}</div>${cardName(seen ? G.SPECIES[id].short : '？？？')}${seen ? `<small>花色 ${got}/${G.colorFeatures(id).length}</small>` : ''}`;
    grid.append(card);
    if (!seen) continue;
    card.onclick = () => openDexBird(id);
    // 大小照真實體型（虎皮比玄鳳小）
    birdPic(card.querySelector('.pic'), id, Math.round(96 * (G.SPECIES[id].size || 1)));
  }
}
// 詳細頁的大鳥：呼吸、偶爾眨眼、每隔幾秒跳一下；點牠也會跳
// 會動的展示鳥（圖鑑詳細、船員名單共用）：呼吸、偶爾眨眼、每隔幾秒跳一下
async function makeShowcase(species, colors, w) {
  const fr = await birdFrames(species, w, colors), A = BIRD_ART[species] || BIRD_ART.tiel;
  const el = document.createElement('div'); el.className = 'bird showcase'; el.style.width = w + 'px';
  el.style.setProperty('--foot', (A.foot.x * 100) + '% ' + (A.foot.y * 100) + '%');
  const body = document.createElement('div'); body.className = 'body';
  body.append(cloneCanvas(fr.open, 'open'), cloneCanvas(fr.closed, 'closed'));
  el.append(body);
  const hop = () => { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); };
  let n = 0;
  const timer = setInterval(() => {
    if (!el.isConnected) { if (n++ > 3) clearInterval(timer); return; }
    n++;
    if (n % 2) { el.classList.add('blink'); setTimeout(() => el.classList.remove('blink'), 160); }
    if (n % 3 === 0) { el.classList.toggle('face-r', Math.random() < .3); hop(); }
  }, 1300);
  return { el, hop, h: w * fr.ratio, foot: A.foot };
}
function showBigBird(species, colors) {
  const box = $('dd').querySelector('.big');
  box.insertAdjacentHTML('beforeend', PH_BIRD); const ph = box.lastElementChild;
  makeShowcase(species, colors, Math.round(170 * (G.SPECIES[species].size || 1))).then(sc => { ph.replaceWith(sc.el); box.onclick = sc.hop; setTimeout(sc.hop, 350); }).catch(() => {});
}
function openDex(kind, name, html) { $('ddKind').textContent = kind; $('ddName').textContent = name; $('dd').innerHTML = html; $('dexVeil').classList.add('show'); typeIn($('dd')); }
$('dexClose').onclick = () => $('dexVeil').classList.remove('show');
// 詳細頁角落的小圖示（12-11 使用者：體型、擺放位置用圖示就好，點一下才顯示意思）
const ICO = {
  size: n => `<svg class="tall" viewBox="0 0 28 30"><path d="M3 9l-2.5 1.2L3 11.4z" class="f"/><circle cx="7" cy="9" r="4.5" class="f"/><ellipse cx="12" cy="15" rx="7.5" ry="6" class="f"/><path d="M18 17l8 5-2 1.5-8-4z" class="f"/>${[0, 1, 2, 3, 4].map(i => `<rect x="${1 + i * 5.4}" y="25" width="4" height="4" rx="1" class="${i <= n ? 'f' : 'o'}"/>`).join('')}</svg>`,
  date: d => `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3" class="s"/><path d="M3 10h18M8 3v4M16 3v4" class="s"/></svg><span>${d}</span>`,
  wall: () => '<svg viewBox="0 0 24 24"><path d="M3 2v20" class="s"/><path d="M10 12H5M7.5 9.5 5 12l2.5 2.5" class="s"/><rect x="12" y="7" width="9" height="10" rx="2" class="f"/></svg>',
  floor: () => '<svg viewBox="0 0 24 24"><path d="M2 21h20" class="s"/><path d="M12 2v6M9 5.5l3 3 3-3" class="s"/><rect x="7" y="11" width="10" height="8" rx="2" class="f"/></svg>',
  spots: n => `<svg viewBox="0 0 24 24"><circle cx="8" cy="9" r="4" class="f"/><ellipse cx="12" cy="15" rx="7" ry="5.5" class="f"/><path d="M3.5 9l-2.5 1 2.5 1z" class="f"/></svg><span>×${n}</span>`,
  small: (t = '小') => '<svg viewBox="0 0 24 24"><path d="M12 2l2.6 5.6 6 .8-4.4 4.2 1.1 6L12 15.7 6.7 18.6l1.1-6L3.4 8.4l6-.8z" class="f"/></svg><span>' + t + '</span>',   // 12-19 大鳥才能玩的寫「大」
  clock: h => `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" class="s"/><path d="M12 7v5l3 2" class="s"/></svg><span>${h}h</span>`,
  heart: () => '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" class="f"/></svg>',
  crew: n => ICO.spots(0).replace(/<span>.*<\/span>/, '<span>' + n + '</span>'),
  bag: n => `<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6z" class="s"/><path d="M9 8a3 3 0 0 1 6 0" class="s"/></svg><span>${n}</span>`,
};
const ico = (svg, tip, cls = '') => `<button class="ico ${cls}" data-tip="${tip}">${svg}</button>`;
const corners = (left, right) => `<div class="corner l">${left.join('')}</div><div class="corner r">${right.join('')}</div>`;
const fmtFull = t => { const d = new Date(t); return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate(); };
// 點圖示：在旁邊冒出說明；點別的地方收起來
document.addEventListener('click', e => {
  const b = e.target.closest('.ico'), was = b && b.classList.contains('show');
  for (const x of document.querySelectorAll('.ico.show')) x.classList.remove('show');
  if (b) { e.stopPropagation(); if (!was) b.classList.add('show'); }
}, true);
const BOOK = '<svg viewBox="0 0 24 24"><path d="M4 5c3-1.5 5.5-1.5 8 0v15c-2.5-1.5-5-1.5-8 0zM20 5c-3-1.5-5.5-1.5-8 0v15c2.5-1.5 5-1.5 8 0z" class="s"/></svg>';
// 12-14 使用者：研究資料不夠的地方蓋黑塊，孵越多隻解開越多（G.researchOf：1～3）
// 12-16 GPT 試玩：只有一條黑條，看不出是還不知道的資料 → 黑條裡寫還要再孵幾隻
// 12-16 使用者：不寫字，直接打馬賽克，原本有幾個字就幾塊
const mosaic = (n, label = '還不知道') => `<span class="redact" aria-label="${label}">${'<i></i>'.repeat(Math.max(1, n))}</span>`;
const redact = (lv, need, html) => lv >= need ? html : mosaic(html.replace(/<[^>]+>/g, '').length);
// 12-16 使用者：「喜歡」的家具要放上去冒過愛心才解開；食物照舊看隻數
const favChips = (id, lv) => (state.favFound[id] ? `<span class="tag">${G.FURN_TYPES[G.SPECIES[id].favType].name}</span>` : mosaic(G.FURN_TYPES[G.SPECIES[id].favType].name.length)) + redact(lv, 2, G.SPECIES[id].foodTags.map(x => `<span class="tag">${x}</span>`).join(''));   // 12-17：食物照標籤（穀物、甜的…）
// 12-16 使用者：簡介最後一句也蓋起來，孵到第 2 隻解開
const introOf = (sp, lv) => { const s = sp.intro.split(/(?<=[。！？])/).filter(Boolean); return s.length < 2 ? sp.intro : s.slice(0, -1).join('') + redact(lv, 2, s.at(-1)); };
const researchNote = lv => lv >= G.RESEARCH_FULL ? '' : `<p class="research">觀察紀錄 ${lv}/${G.RESEARCH_FULL}・再孵 ${G.RESEARCH_FULL - lv} 隻看更多</p>`;
function openDexBird(id) {
  const sp = G.SPECIES[id], got = G.seenFeatures(state, id), feats = G.colorFeatures(id).filter(f => f in got), lv = G.researchOf(state, id);
  const recs = Object.entries(state.recipes).filter(([, v]) => v === id).map(([k]) => k.split('+'));
  openDex('PARROT', sp.name, `<div class="big">${corners([ico(ICO.size(G.SIZE_CLASSES.indexOf(sp.sizeClass)), '體型：' + sp.sizeClass)], [ico(ICO.date(fmtDate(state.seen[id])), '第一次見到：' + fmtFull(state.seen[id]), 'date')])}</div>
    <p>${introOf(sp, lv)}</p>
    <button class="wiki-btn" id="wikiBtn">${BOOK}詳細資料</button>
    <div class="row"><h4>產地・配出難度</h4><div class="chips"><span class="tag">${sp.region}</span><span class="tag">${STARS(sp)}</span></div></div>
    <div class="row"><h4>喜歡</h4><div class="chips">${favChips(id, lv)}</div></div>
    <div class="row"><h4>配方</h4><div class="chips">${recs.length ? recs.map(([a, b]) => `<span class="rec">${geneChip(a)}＋${geneChip(b)}</span>`).join('') : '<span class="none">還沒試出來</span>'}</div></div>
    <div class="row"><h4>收集到的花色 ${feats.length}/${G.colorFeatures(id).length}</h4><div class="chips">${feats.map(n => `<span class="tag">${n}</span>`).join('')}</div></div>${researchNote(lv)}`);
  $('wikiBtn').onclick = () => openDexWiki(id);
  showBigBird(id, undefined);
}
// ---------- 12-16 圖鑑「星球」：泰拉星一開始就有（鳥鳥的老家），其他停靠過才有 ----------
// 資料被破壞的星球（PLANETS 的 wiped）：資料庫恢復（太空站通電）前，名字、介紹都讀不到。圖鑑、控制台、星球牌子共用
function wiped(id) { return !!(G.PLANETS[id] && G.PLANETS[id].wiped) && !(state.story.named || G.isOpen(state, 'station')); }
// 12-23 小安 #13：通電那段說出名字之前，手錶、設計圖都只寫「這顆星球」
function jungleName() { return wiped(G.STATION_HOME) ? '這顆星球' : G.PLANETS[G.STATION_HOME].name; }
const planetSeen = id => id === 'terra' || (id === 'jungle' && G.isOpen(state, 'out')) || !!(state.story.landed && state.story.landed[id]);
const UNKNOWN_ORB = '<svg class="unk-shape" viewBox="0 0 80 70"><circle cx="40" cy="36" r="25"/><ellipse cx="40" cy="38" rx="38" ry="8" fill="none" stroke="#3b3a6b" stroke-width="4" transform="rotate(-12 40 38)"/></svg><b class="unk">UNKNOWN</b>';
let orbN = 0;
function planetSVG(id, w) {
  const g = 'pg' + (++orbN), c = 'pc' + orbN;
  const look = {
    // 泰拉星：藍色海洋、幾塊綠色和沙色的陸地、白雲，旁邊一顆小衛星
    terra: { a: '#9fd6f5', b: '#4f8fd6', in: '<path d="M22 40c6-8 16-7 18 0s-4 10-2 16-8 8-12 3-10-12-4-19Z" fill="#94d49a"/><path d="M54 30c8-3 18 1 20 9s-6 7-9 13-9 2-9-5-8-14-2-17Z" fill="#94d49a"/><path d="M58 62c5-2 11 1 10 6s-7 5-10 2-4-6 0-8Z" fill="#e9d49c"/><path d="M30 66c4 0 7 3 5 6s-7 1-7-2 0-4 2-4Z" fill="#e9d49c"/><path d="M14 50q14-6 26-1M50 76q14-5 28-1M44 24q10-4 22 0" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" opacity=".85"/>', moon: '<circle cx="88" cy="18" r="7" fill="#e6e3f2" stroke="#3a3968" stroke-width="1.8"/><circle cx="86" cy="16" r="1.6" fill="#c9c4de"/><circle cx="90" cy="20" r="1.1" fill="#c9c4de"/>' },
    // 叢林星：綠色森林、深綠斑塊、一小池溫泉冒白煙
    jungle: { a: '#b6e7a6', b: '#5aa772', in: '<path d="M18 44c8-6 18-4 20 3s-6 12-14 10-12-8-6-13Z" fill="#428b5e"/><path d="M56 26c9-2 17 4 16 11s-10 6-15 4-8-13-1-15Z" fill="#428b5e"/><path d="M48 62c10-4 22 0 22 8s-12 8-18 6-10-10-4-14Z" fill="#428b5e"/><ellipse cx="40" cy="70" rx="7" ry="4" fill="#8fe3e0" stroke="#fff" stroke-width="1.2"/><path d="M37 64q-3-4 0-8M43 64q3-4 0-8" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".9"/>', moon: '' },
    // 12-19 潮汐星：藍色的海、粉紅沙灘小島，兩個小月亮
    tide: { a: '#c9eeff', b: '#4f9fd6', in: '<path d="M20 46c6-6 15-5 17 1s-5 9-11 8-10-5-6-9Z" fill="#ffc9d4"/><path d="M56 60c8-3 16 1 16 7s-9 7-14 5-8-9-2-12Z" fill="#ffc9d4"/><path d="M26 74q8-3 16 0M54 36q8-3 16 0" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>',
      moon: '<circle cx="84" cy="22" r="7" fill="#fff6d6" stroke="#3a3968" stroke-width="2"/><circle cx="16" cy="18" r="4.5" fill="#fff" stroke="#3a3968" stroke-width="1.8"/>' },
    // 12-19 雪晶星：白雪、淡紫，幾塊冰藍的冰晶
    snow: { a: '#ffffff', b: '#a99fdc', in: '<path d="M18 40c8-6 20-5 22 2s-8 10-15 9-12-6-7-11Z" fill="#fff"/><path d="M52 64c9-3 18 2 17 8s-11 6-16 4-7-9-1-12Z" fill="#fff"/><path d="M60 30l4-8 4 8-4 6z" fill="#bfe6ff" stroke="#fff" stroke-width="1.2"/><path d="M34 66l3-6 3 6-3 4z" fill="#bfe6ff" stroke="#fff" stroke-width="1.2"/>', moon: '' },
    // 12-19 小樣：月塵星：淡金色沙丘、幾塊發光的銀藍細沙
    dune: { a: '#fff3cf', b: '#d4a256', in: '<path d="M18 46c8-6 18-5 20 1s-6 10-13 9-12-5-7-10Z" fill="#dfeaff"/><path d="M54 62c9-3 18 2 17 8s-11 6-16 4-7-9-1-12Z" fill="#dfeaff"/><path d="M22 34q14-8 28 0t28 0M26 72q12-6 24 0" fill="none" stroke="#c4934f" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>', moon: '' },
  }[id];
  return `<svg class="pl-orb" width="${w}" height="${w}" viewBox="0 0 100 100"><defs><radialGradient id="${g}" cx="38%" cy="34%" r="70%"><stop offset="0" stop-color="${look.a}"/><stop offset="1" stop-color="${look.b}"/></radialGradient><clipPath id="${c}"><circle cx="50" cy="52" r="36"/></clipPath></defs>
    <circle cx="50" cy="52" r="41" fill="${look.a}" opacity=".28"/><circle cx="50" cy="52" r="36" fill="url(#${g})"/><g clip-path="url(#${c})">${look.in}<circle cx="64" cy="66" r="34" fill="#2c2a5e" opacity=".14"/></g>
    <path d="M28 36a26 26 0 0 1 18-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/><circle cx="50" cy="52" r="36" fill="none" stroke="#3a3968" stroke-width="2.4"/>${look.moon}</svg>`;
}
// 外星動物的圖（圖鑑用；星球上也是同一張）
const ALIEN_PIC = Object.fromEntries([['wenwen', 'spirit'], ['jelly', 'jelly'], ['snowball', 'snowball'], ['sasa', 'sasa']].map(([k, f]) => [k, w => `<img src="art/alien-${f}.webp" alt="" width="${w}" style="height:auto">`]));
function openDexAlien(id) {
  const d = G.ALIENS[id];
  openDex('ALIEN', d.name, `<div class="big" style="align-items:center">${ALIEN_PIC[id](140)}</div>
    <p>${d.intro}</p>
    <div class="wiki"><h4>ALIEN DATA</h4>${d.facts.map(([k, v]) => `<div class="kv"><b>${k}</b><span>${v}</span></div>`).join('')}</div>`);
  $('dd').querySelectorAll('.kv').forEach((r, i) => r.style.animationDelay = (.15 + i * .08) + 's');
}
function openDexPlanet(id) {
  const d = G.PLANET_DEX[id];
  openDex('PLANET', wiped(id) ? '▓▒░▒▓' : d.name, `<div class="big" style="align-items:center">${planetSVG(id, 140)}</div>
    <p>${wiped(id) ? pIntro(id) : d.intro}</p>
    <div class="wiki"><h4>PLANET DATA</h4>${G.planetFacts(state, id).map(([k, v]) => `<div class="kv"><b>${k}</b><span>${(wiped(id) ? null : v) ?? mosaic(7, '資料損毀')}</span></div>`).join('')}</div>`);   // 12-31 四顆星球同樣的欄位；特產、基因、作物、當地生物拿到或遇到才寫名字
  $('dd').querySelectorAll('.kv').forEach((r, i) => r.style.animationDelay = (.15 + i * .08) + 's');
}
// 詳細資料：像百科一樣的正經介紹
function openDexWiki(id) {
  const sp = G.SPECIES[id], w = sp.wiki, lv = G.researchOf(state, id);
  const line = (k, v, need = 1) => `<div class="kv"><b>${k}</b><span>${redact(lv, need, v)}</span></div>`;
  $('dd').innerHTML = `<button class="back" id="wikiBack">‹ 返回</button>
    <div class="wiki"><h4>ENCYCLOPEDIA</h4>
      ${w.name2 ? line('又叫', w.name2) : ''}${line('學名', '<i>' + w.sci + '</i>')}${line('分類', w.family)}${line('原產地', w.home)}${line('全長', sp.len, 2)}${line('體重', sp.g, 2)}${line('體型', sp.sizeClass, 2)}${line('壽命', w.life, 3)}${line('食物', w.food, 3)}</div>
    <div class="row"><h4>習性</h4><p class="habit">${redact(lv, 3, w.habit)}</p></div>${researchNote(lv)}`;
  $('wikiBack').onclick = () => openDexBird(id);
  typeIn($('dd'));
  $('dd').querySelectorAll('.kv').forEach((r, i) => r.style.animationDelay = (.15 + i * .08) + 's');
}
function furnIcons(id) {
  const f = G.FURNITURE[id], rules = (f.rules || []).filter(Boolean);
  const left = [f.place === 'wall' ? ico(ICO.wall(), '掛在牆上') : ico(ICO.floor(), '放在地上'), ico(ICO.spots(f.spots), '可以停 ' + f.spots + ' 隻')];
  if (rules.length) left.push(ico(ICO.small(rules.some(r => r.sizes && !r.sizes.includes('小型')) ? '大' : '小'), '特殊互動條件：' + [...new Set(rules.map(r => r.sizes ? r.sizes.join('、') + '鳥' : r.species.map(x => G.SPECIES[x].short).join('、')))].join('；')));   // 12-11 使用者指定文字
  return left;
}
function openDexFurn(id) {
  const f = G.FURNITURE[id], left = furnIcons(id);
  openDex('FURNITURE', f.name, `<div class="big" style="align-items:center">${corners(left, [ico(ICO.date(fmtDate(state.seenFurniture[id])), '第一次擺：' + fmtFull(state.seenFurniture[id]), 'date')])}${thumbOf(id, 150)}</div>
    <p>${f.intro}</p>
    <div class="row"><h4>喜歡它的鳥</h4><div class="chips">${Object.entries(G.SPECIES).filter(([s, v]) => v.favType === G.FURNITURE[id].type && state.favFound[s]).map(([, v]) => `<span class="tag">${v.short}</span>`).join('') || '<span class="none">還不知道</span>'}</div></div>`);
}

// ---------- 主迴圈：每秒把時間補到現在 ----------
// ---------- 商店（12-10）：家具、食物。買東西要按兩下（第一下變「確定？」），避免手滑 ----------
let shopTab = 'furn', armed = null, armTimer;
const FEATHER = w => `<svg width="${w}" height="${w}"><use href="#feather" width="${w}" height="${w}" fill="#fff"/></svg>`;
for (const b of document.querySelectorAll('.stabs button')) b.onclick = () => { shopTab = b.dataset.stab; armed = null; renderShop(); };
// price＝羽毛；goods＝還要付的特產 { id, n }（12-31 星球的家具，core furnCost）
function buyBtn(key, price, onBuy, goods) {
  const b = document.createElement('button'); b.className = 'buy';
  const isArmed = armed === key;
  b.classList.toggle('confirm', isArmed);
  b.innerHTML = isArmed ? '確定列印？' : FEATHER(18) + price + (goods ? `<i class="buy-mat">${matIcon(goods.id)}</i>${goods.n}` : '');
  b.disabled = state.feathers < price || (!!goods && G.matCount(state, goods.id) < goods.n);
  b.onclick = () => {
    if (armed !== key) { armed = key; clearTimeout(armTimer); armTimer = setTimeout(() => { armed = null; if (view === 'shop') renderShop(); }, 3000); renderShop(); return; }
    armed = null; const r = onBuy(); if (!r.ok) toast(r.reason); save(); renderHud(); renderShop();
  };
  return b;
}
// 設計室（12-11 改版，原本的商店）：主角一個人在船上，沒有交易對象 → 用 3D 列印機，羽毛倒進漏斗當原料。
// 家具的設計稿來自船上的「地球生活資料庫」；還沒有的設計稿之後到星球、廢棄太空站找（小樣先用「準備中」的家具示意）。
// 點下面的設計稿 → 列印機上出現立體光線投影；按列印 → 照著投影一層一層印出實物（使用者 12-11）
const shopSel = { furn: 'perch', part: 'stand', dream: null };
const ready = id => G.FURNITURE[id].price && ART[id] && G.hasBlueprint(state, id);   // 有設計圖才能印（12-13：沒有的是黑影）
// 用單引號：這個網址會放進 style="…" 裡，雙引號會把屬性截斷（12-11 修：未取得家具、零件的投影原本都變成方塊）
const svgUrl = s => "url('data:image/svg+xml;utf8," + encodeURIComponent(s.includes('xmlns') ? s : s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')).replace(/'/g, '%27') + "')";
// 立體投影：用東西本身的形狀當遮罩，裡面是縱橫交錯的光線；棚架、試管架不是圖片，用同樣光線畫外形
function holoOf(key) {
  if (shopTab === 'dream') return `<div class="holo" style="width:132px;height:99px;--src:${svgUrl(svgOf(PHOTO[key], 132, 99, '0 0 120 90'))}"></div>`;
  if (shopTab === 'part') return `<div class="holo" style="width:110px;height:110px;--src:${svgUrl(PART_ICON[key].replace('<svg', '<svg width="110" height="110"'))}"></div>`;
  const f = G.FURNITURE[key];
  if (!ready(key)) return `<div class="holo faint" style="width:100px;height:88px;--src:${svgUrl(f.place === 'wall' ? SHAPE_WALL : SHAPE_FLOOR)}"></div>`;
  if (key === 'perch') return '<div class="holo box" style="width:130px;height:12px;border-radius:6px;margin-bottom:40px"></div>';
  if (key === 'rack') return '<div class="holo box" style="width:110px;height:84px;border-radius:14px"></div>';
  return `<div class="holo" style="width:120px;height:138px;--src:url('${new URL(ART[key].src, location.href).href}')"><img class="trace" src="${ART[key].src}" alt=""></div>`;   // trace＝原圖染成單色，看得到細節
}
// 12-17 使用者：能研究的家具，設計室寫「待研究」，按鈕直接去實驗室研究（研究機空著就幫它選好這件；正在研究別的就看正在研究的）
const shopStudy = id => G.STUDY[id] && G.isOpen(state, 'study') ? G.studyStatus(state, id) : null;   // 還沒開研究＝null
const STUDY_TAG = { open: '待研究', wait: '待研究', busy: '研究中' };
// 12-31 還沒遇到那顆星球的外星動物，設計圖先收著（實驗室、設計室同一句）；還沒拿到的寫去哪裡找
const waitSay = id => '先認識' + pName(G.planPlanet(id)) + '的外星動物';
const landedOn = p => !!(state.story.landed && state.story.landed[p]) || state.docked === p;
const planWhere = id => landedOn(G.planPlanet(id)) ? '在' + pName(G.planPlanet(id)) + '找找看' : '到別的星球找找看';
function goStudy(id) { labMode = 'study'; studySel = state.study.cur ? state.study.cur.id : id; armed = null; showView('lab'); }
function renderShop() {
  $('partTab').hidden = !G.repairState(state).scanned;
  $('dreamTab').hidden = !state.open.dreamPrint;   // 12-18 夢境列印機
  if (shopTab === 'dream' && !state.open.dreamPrint) shopTab = 'furn';
  const dreamed = Object.keys(state.mem.dreams).filter(id => !state.mem.queue.includes(id)).sort((a, b) => dreamNo(a) - dreamNo(b));   // 還沒播的夢不列；12-23 小安 #8：照編號排（不照做夢的先後）
  if (shopTab === 'dream' && !dreamed.includes(shopSel.dream)) shopSel.dream = dreamed.find(id => G.dreamState(state, id) === 'dream') || dreamed[0];
  for (const b of document.querySelectorAll('.stabs button')) b.classList.toggle('on', b.dataset.stab === shopTab);
  const grid = $('sgrid'); grid.innerHTML = '';
  const card = (key, cls, html) => { const c = document.createElement('button'); c.className = 'scard ' + cls + (shopSel[shopTab] === key ? ' on' : ''); c.innerHTML = html;
    c.onclick = () => { shopSel[shopTab] = key; armed = null; renderShop(); }; grid.append(c); };
  const price = (p, g) => `<span class="price">${FEATHER(g ? 11 : 13).replace('#fff', 'var(--mint-dd)')}${p}${g ? `<i>${matIcon(g.id)}</i>${g.n}` : ''}</span>`;
  if (shopTab === 'furn') for (const [n, id] of Object.keys(G.FURNITURE).entries()) {
    const f = G.FURNITURE[id];
    card(id, ready(id) ? '' : 'soon', fileNo(n + 1) + (ready(id) ? `<div class="pic">${thumbOf(id, 54)}</div>${price(f.price, G.furnCost(id).goods)}` : `<div class="pic">${f.place === 'wall' ? SHAPE_WALL : SHAPE_FLOOR}</div><span class="price">${STUDY_TAG[shopStudy(id)] || '未取得'}</span>`));
  }
  if (shopTab === 'part') for (const [n, id] of Object.keys(G.PARTS).entries()) { const p = G.PARTS[id], got = rp().parts[id] || rp().fixed[p.fix]; card(id, '', fileNo(n + 1) + `<div class="pic">${PART_ICON[id].replace('<svg', '<svg width="46" height="46"')}</div>${got ? '<span class="price">有了</span>' : price(p.price)}`); }
  if (shopTab === 'dream') for (const id of dreamed) { const st = G.dreamState(state, id);
    card(id, st === 'dream' ? 'soon' : '', fileNo(dreamNo(id)) + `<div class="pic">${st === 'dream' ? MOON_IC : polaroid(id, 50)}</div><span class="price">${{ dream: '還沒印', photo: '找找看', found: '想起來了' }[st]}</span>`); }
  renderPad();
}
// ---------- 12-17 研究（實驗室的「研究」模式）：選一件家具（目標）→ 從下面材料庫點材料放進四格（基因、食物，最多 4 份）→ 研究 ----------
// 資料修復機：光柱裡浮著損毀的設計圖（家具黑影），底座螢幕寫答案要幾份（黑影：試管形＝基因、圓形＝食物）；
// 失敗時放對的那種在螢幕上亮一下、之後一直顯示真的圖示；研究中從下往上一點一點上色。完成後到設計室列印
const STUDY_LABEL = { none: '沒有資料', wait: '先收著', open: '資料損毀', busy: '研究中', paused: '暫停中', done: '完成' };   // paused＝換研究別的時先停著（12-23）
const STUDY_IDS = Object.keys(G.STUDY);
const studyShown = () => STUDY_IDS.filter(k => G.studyStatus(state, k) !== 'none' || isMainStudy(k) || landedOn(G.planPlanet(k)));   // 12-31 家具變成 20 件：還沒去過的星球先不列
// 12-24 第二輪 bug 8：主線的研究（觀測紀錄、航線殘片）寫自己的名字、清單上加星星；重新載入後先選正在研究的，沒有就選主線那張（不再回到試管架）
const isMainStudy = k => !!G.STUDY[k].record;
studySel = (state.study.cur && state.study.cur.id) || STUDY_IDS.find(k => isMainStudy(k) && G.studyStatus(state, k) === 'open') || STUDY_IDS.find(k => G.studyStatus(state, k) === 'paused') || studySel;
let studyMix = [], studyLit = [], studyOn = null, studyShake = false;
for (const b of $('labMode').children) b.onclick = () => { labMode = b.dataset.m; armed = null; renderLab(); };
const SIL = k => G.matKind(k) === 'gene'
  ? '<svg width="15" height="30" viewBox="0 0 40 80"><rect x="7" y="4" width="26" height="72" rx="13" fill="#e4fbf6" opacity=".35"/></svg>'
  : '<svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#e4fbf6" opacity=".35"/></svg>';
const MOON_FRUIT = '<circle cx="20" cy="22" r="15" fill="#fff6c8" opacity=".45"/><circle cx="20" cy="22" r="11" fill="#fff3b0" stroke="#b8893e" stroke-width="2.2"/><path d="M14 17a7 7 0 0 0 4 11" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M20 11q1-5 6-6" fill="none" stroke="#7fae8a" stroke-width="2.6" stroke-linecap="round"/><path d="M23 8q6-3 9 1q-5 3-9-1z" fill="#9fd9a8" stroke="#5f8f6a" stroke-width="1.4"/>';   // 12-19 月光果（程式畫）
const COCO = '<path d="M6 19a14 14 0 0 1 28 0z" fill="#fffdf6" stroke="#6b4a3f" stroke-width="2.2" stroke-linejoin="round"/><ellipse cx="20" cy="19" rx="14" ry="5" fill="#fff" stroke="#6b4a3f" stroke-width="2.2"/><ellipse cx="20" cy="19" rx="9" ry="2.6" fill="#dff3f6"/><path d="M6 19a14 15 0 0 0 28 0c-3 6-25 6-28 0z" fill="#b5815a" stroke="#6b4a3f" stroke-width="2.2" stroke-linejoin="round"/><path d="M13 27q2 3 5 4M22 31q4-1 6-4" fill="none" stroke="#8a5f42" stroke-width="1.6" stroke-linecap="round"/>';   // 12-31 椰子：剖開一半（程式畫）
const PITAYA = '<path d="M20 5c9 5 13 11 12 18c-1 8-6 12-12 12s-11-4-12-12c-1-7 3-13 12-18z" fill="#f58fb0" stroke="#6b4a3f" stroke-width="2.2" stroke-linejoin="round"/><path d="M20 5q-3 5 0 9q3-4 0-9zM9 17q5 0 7 5q-6 1-7-5zM31 17q-5 0-7 5q6 1 7-5zM13 28q5-1 7 3q-5 3-7-3zM27 28q-5-1-7 3q5 3 7-3z" fill="#a6dc86" stroke="#6b4a3f" stroke-width="1.4" stroke-linejoin="round"/><path d="M13 14q-2 4-1 8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>';   // 12-31 火龍果（程式畫）
// 12-23 每樣東西的圖示放一張表（原本一個個 if）：新的食物、特產在這裡加一行；# 開頭＝index.html 的 symbol（GPT 圖），其他＝程式畫的 SVG
const MAT_ICON = { seed: '#food-seed', millet: '#food-millet', jungle: '#fruit', carrot: '#food-carrot', coco: COCO, pitaya: PITAYA, tide: '#goods-tide', snow: '#goods-snow', dune: MOON_FRUIT };
function matIcon(k, big) {
  if (G.matKind(k) === 'gene') return vialSVG(k, big ? 18 : 15);
  const w = big ? 30 : 24, ic = MAT_ICON[k] || '#fruit';
  return `<svg width="${w}" height="${w}" viewBox="0 0 40 40">${ic[0] === '#' ? `<use href="${ic}" width="40" height="40"/>` : ic}</svg>`;
}
const studyUsed = k => studyMix.filter(x => x === k).length;
const matLeft = k => { const have = G.matCount(state, k); return have === -1 ? -1 : Math.max(0, have - studyUsed(k)); };
// 點材料庫的材料：放進下一個空格
function studyTry(k) {
  const st = G.studyStatus(state, studySel);
  if (st === 'none') { toast('這件還沒有資料耶'); return; }
  if (st === 'wait') { toast('要' + waitSay(studySel) + '才行喔'); return; }
  if (st === 'done') { toast('這張設計圖研究好囉'); return; }
  if (st === 'busy') { toast('正在研究這件喔'); return; }
  if (st === 'paused') { toast('材料放過囉，按「繼續研究」就好'); return; }
  if (matLeft(k) === 0) { toast(G.matName(k) + '用完了耶'); return; }
  if (studyMix.length >= G.STUDY_SLOTS) { toast('格子滿了喔，點格子可以拿出來'); return; }
  studyMix.push(k); armed = null; renderStudy();
}
// 材料庫（研究模式）：基因照來源分段（跟培育一樣），後面是食物、果實；數字＝還剩幾份（放進格子的扣掉）
// ---------- 12-17 種植（使用者）：生長艙＋種子庫 ----------
function plantOpen() { return G.isOpen(state, 'plant'); }   // 12-19：研究完第一張設計圖，小管家送來生長艙才開（stPlant）（function：上面的 labBadge 也會用）
// 小米：0 種子在土裡、1 發芽、2 長葉子、3 抽穗（綠的）、4 長好了（金黃垂下來）
const CROP_ART = { carrot: s => carrotSVG(s), coco: s => cocoSVG(s), pitaya: s => pitayaSVG(s) };
function plantSVG(stage, id) {
  if (CROP_ART[id] && stage >= 2) return CROP_ART[id](stage);   // 12-23 長大後有自己樣子的作物放 CROP_ART（小米用下面通用的畫法）
  const L = 'stroke="#6b4a3f" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"';
  const leaf = (d, c = '#9fd27a') => `<path d="${d}" fill="${c}" ${L}/>`;
  const spike = (x, y, r, gold) => `<g transform="rotate(${r} ${x} ${y})"><path d="M${x} ${y}v-34" fill="none" ${L}/>${[0, 1, 2, 3, 4].map(k => `<ellipse cx="${x + (k % 2 ? 3.4 : -3.4)}" cy="${y - 8 - k * 6}" rx="3.6" ry="5" fill="${gold ? '#ffe59a' : '#c8e89a'}" stroke="#6b4a3f" stroke-width="1.6"/>`).join('')}<ellipse cx="${x}" cy="${y - 40}" rx="3.4" ry="4.6" fill="${gold ? '#ffe59a' : '#c8e89a'}" stroke="#6b4a3f" stroke-width="1.6"/></g>`;
  if (stage === 0) return `<ellipse cx="80" cy="168" rx="7" ry="4.6" fill="#e8c98a" ${L}/><path d="M77 166q3-3 6 0" fill="none" stroke="#b58a4a" stroke-width="1.4"/>`;
  if (stage === 1) return `<path d="M80 170V150" fill="none" ${L}/>${leaf('M80 152c-10-2-15-9-14-15c8 0 14 6 14 15z')}${leaf('M80 156c9-1 14-7 13-13c-8 0-13 5-13 13z')}`;
  const blades = leaf('M78 170c-14-14-26-30-28-50c10 10 20 26 28 50z') + leaf('M82 170c12-16 22-34 22-56c-10 12-18 30-22 56z') + leaf('M80 170c-4-20-2-40 4-58c4 18 2 40-4 58z', '#b6e08c');
  if (stage === 2) return blades;
  const stalks = '<path d="M80 170C79 130 76 104 70 86M80 170C81 128 86 100 94 82M80 170V80" fill="none" stroke="#7fb85a" stroke-width="4.4" stroke-linecap="round"/><path d="M80 170C79 130 76 104 70 86M80 170C81 128 86 100 94 82M80 170V80" fill="none" stroke="#6b4a3f" stroke-width="1" stroke-linecap="round" opacity=".5"/>';
  if (stage === 3) return blades + stalks + spike(70, 88, -12, false) + spike(80, 82, 0, false) + spike(94, 84, 14, false);
  return blades + stalks + spike(70, 90, -48, true) + spike(80, 84, -26, true) + spike(94, 86, 34, true);   // 長好了：穗子變重垂下來
}
// 胡蘿蔔（12-19 雪晶星的種子）：羽毛狀的葉子；長好了土上露出橘色的頭
function carrotSVG(stage) {
  const tips = stage === 2 ? [[64, 132], [80, 122], [96, 132]] : [[56, 108], [70, 96], [80, 90], [92, 98], [106, 110]];
  const stem = ([x, y]) => `M80 166Q${(80 + x) / 2} ${(166 + y) / 2 + 6} ${x} ${y}`, d = tips.map(stem).join('');
  const leaf = ([x, y]) => [[0, 0], [-7, 7], [7, 6], [-5, 15], [6, 15]].map(([a, b]) => `<ellipse cx="${x + a}" cy="${y + b}" rx="5.4" ry="4" fill="#8fcf6e" stroke="#6b4a3f" stroke-width="1.6"/>`).join('');
  return `<path d="${d}" fill="none" stroke="#6b4a3f" stroke-width="5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#7fb85a" stroke-width="2.8" stroke-linecap="round"/>${tips.map(leaf).join('')}`
    + (stage >= 4 ? '<path d="M66 170q14-16 28 0z" fill="#ffa25a" stroke="#6b4a3f" stroke-width="2.2" stroke-linejoin="round"/>' : '');
}
// 椰子（12-31）：半埋在土裡的椰子冒出羽狀葉；長好了葉子下面掛著兩顆。先用程式畫
function cocoSVG(stage) {
  const S = 'stroke="#6b4a3f" stroke-linecap="round" stroke-linejoin="round"', k = stage === 2 ? .7 : 1, top = stage === 2 ? 138 : 104;
  const frond = (dx, dy) => { const x = 80 + dx * k, y = top + dy * k, mx = 80 + dx * k * .55, my = top + dy * k * .55 - 16 * k; return `<path d="M80 ${top}Q${mx} ${my - 5} ${x} ${y}Q${mx} ${my + 13} 80 ${top}z" fill="#8fcf6e" stroke-width="2" ${S}/><path d="M80 ${top}Q${mx} ${my + 4} ${x} ${y}" fill="none" stroke="#5f9f52" stroke-width="1.4" stroke-linecap="round"/>`; };
  const nut = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#b5815a" stroke-width="2" ${S}/><path d="M${x - r * .5} ${y - r * .3}q${r * .3}-${r * .4} ${r * .7}-${r * .3}" fill="none" stroke="#d9ab82" stroke-width="1.6" stroke-linecap="round"/>`;
  return `<path d="M80 168Q76 ${(168 + top) / 2} 80 ${top}" fill="none" stroke="#6b4a3f" stroke-width="9" stroke-linecap="round"/><path d="M80 168Q76 ${(168 + top) / 2} 80 ${top}" fill="none" stroke="#c99a6c" stroke-width="5.4" stroke-linecap="round"/>`
    + (stage < 4 ? nut(80, 167, 9) : '') + [[-46, 14], [46, 14], [-34, -18], [34, -18], [0, -34]].map(p => frond(...p)).join('') + (stage >= 4 ? nut(71, top + 10, 8) + nut(90, top + 11, 8) : '');
}
// 火龍果（12-31）：三角柱仙人掌；長高冒花苞，長好了掛著粉紅色的果實。先用程式畫
function pitayaSVG(stage) {
  const S = 'stroke="#6b4a3f" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"', arm = (d, c = '#8fcf6e') => `<path d="${d}" fill="${c}" ${S}/>`;
  const fruit = (x, y) => `<g transform="translate(${x - 13} ${y - 13}) scale(.66)">${PITAYA}</g>`, bud = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="6" fill="#fbd3df" stroke="#6b4a3f" stroke-width="1.6"/>`;
  if (stage === 2) return arm('M72 170C70 156 72 146 80 140C88 146 90 156 88 170z') + '<path d="M80 144v24" stroke="#5f9f52" stroke-width="1.6" stroke-linecap="round"/>';
  return arm('M73 140C58 138 46 126 46 108C50 104 56 104 59 108C61 120 68 126 76 127z') + arm('M87 128C102 126 112 116 113 98C109 94 103 94 100 98C99 108 93 114 84 115z') + arm('M70 170C67 136 68 108 80 86C92 108 93 136 90 170z', '#a6dc86') + '<path d="M80 94v72" stroke="#5f9f52" stroke-width="1.8" stroke-linecap="round"/>'
    + (stage >= 4 ? fruit(52, 98) + fruit(107, 88) + fruit(80, 78) : bud(52, 101) + bud(107, 91));
}
function plotHTML(i) {
  const s = G.plotState(state, i, now()), stage = s.st === 'ready' ? 4 : s.st === 'grow' ? Math.min(3, Math.floor(s.p * 4)) : -1;
  const sig = s.st + stage + (s.id || '');
  const info = s.st === 'ready' ? '<span class="pl-ready">收成</span>'
    : s.st === 'grow' ? `<div class="meter"><b style="width:${Math.round(s.p * 100)}%"></b></div><span class="pl-left">${fmtClock(s.left)}</span>`
    : '<span class="pl-empty">放種子</span>';
  return [sig, `<button class="plot ${s.st}" data-i="${i}" aria-label="生長艙 ${i + 1}"><span class="pl-hood"><i></i></span><span class="pl-glass"><i class="pl-light"></i>
    <svg class="pl-pod" viewBox="8 36 144 138" aria-hidden="true">${stage >= 0 ? `<g class="pl-plant">${plantSVG(stage, s.id)}</g>` : '<path d="M68 158h24M80 146v24" class="pl-plus"/>'}</svg><i class="pl-soil"></i></span><span class="pl-base">${info}</span></button>`];
}
function renderPlant() {
  const g = G.gardenState(state), box = $('garden');
  box.style.setProperty('--n', g.plots.length);
  const rows = g.plots.map((_, i) => plotHTML(i)), sig = rows.map(r => r[0]).join('|');
  if (box.dataset.sig !== sig) { box.dataset.sig = sig; box.innerHTML = rows.map(r => r[1]).join(''); }
  else rows.forEach(([, html], i) => { const el = box.children[i], tmp = document.createElement('div'); tmp.innerHTML = html; el.querySelector('.pl-base').replaceWith(tmp.querySelector('.pl-base')); });   // 只換倒數，不重畫植物（不然動畫會跳）
  for (const b of box.children) b.onclick = () => plotTap(+b.dataset.i);
  lab.classList.remove('armed');
  renderSeedBank();
}
function plotTap(i) {
  const s = G.plotState(state, i, now());
  if (s.st === 'ready') { const r = G.harvest(state, i, now()); if (!r.ok) return toast(r.reason); save(); labBadge(); renderPlant(); return toast('收成囉！' + G.FOODS[r.crop].name + '×' + r.n); }
  if (s.st === 'grow') return toast('還要 ' + fmtLeft(s.left) + '喔');
  if (!G.seedCount(state)) return toast('沒有種子了耶');
  toast('點下面的種子，種進去吧');
}
const SEED_BIG = () => SEED_IC.replace('width="26" height="26"', 'width="32" height="32"');   // 種子庫的格子跟材料庫一樣大
function renderSeedBank() {
  renderBank([['seed', Object.keys(G.SEEDS).filter(k => k in state.seeds).map(k => [k, state.seeds[k], state.seeds[k] ? '' : ' out'])]], 'seed', plantTry, '還沒有種子');
}
function plantTry(k) {
  const i = G.gardenState(state).plots.findIndex(p => !p);
  if (i < 0) return toast('生長艙都種滿囉');
  const r = G.plantSeed(state, i, k, now()); if (!r.ok) return toast(r.reason);
  save(); renderPlant(); toast('種好囉！' + fmtLeft(G.SEEDS[k].time) + '後收成');
}
function renderMatBank() {
  const have = k => (state.goods[k] || 0) > 0, cells = ks => ks.map(k => { const n = matLeft(k); return [k, n, n === 0 ? ' out' : '']; }), goods = G.PLANET_GOODS.filter(have);
  renderBank([['gene', cells(genesHave())], ['food', cells([G.BASIC_FOOD, ...G.PLANET_FRUITS.filter(have)])], ...(goods.length ? [['goods', cells(goods)]] : [])], bankCat.study, studyTry);   // 新星球的果實、特產自動列進來
}
// 換目標：名牌（跳窗，照狀態分段）或左右箭頭
const studyCell = k => { const s = G.studyStatus(state, k);
  return `<button class="gene scell${k === studySel ? ' on' : ''}${isMainStudy(k) && (s === 'open' || s === 'busy' || s === 'paused') ? ' main' : ''}" data-k="${k}"><span class="pic">${s === 'none' ? `<span class="st-unk">？</span>${isMainStudy(k) ? '' : `<span class="from">${planetSVG(G.planPlanet(k), 16)}</span>`}` : `<span class="${s === 'done' || s === 'busy' || s === 'paused' ? '' : 'sil'}">${thumbOf(k, 40)}</span>`}</span><small>${isMainStudy(k) && s === 'open' ? G.studyName(k).replace('的', '的<br>') : s === 'wait' ? pName(G.planPlanet(k)) : STUDY_LABEL[s]}</small></button>`; };
function openTargets() {
  const groups = [['可以研究', ['open', 'busy', 'paused']], ['先收著', ['wait']], ['研究完畢', ['done']], ['還沒有資料', ['none']]]
    .map(([h, sts]) => [h, studyShown().filter(k => sts.includes(G.studyStatus(state, k)))]).filter(([, ks]) => ks.length);
  $('tgtList').innerHTML = groups.map(([h, ks]) => `<div class="gsec">${h}</div><div class="ggrid">${ks.map(studyCell).join('')}</div>`).join('');
  for (const b of $('tgtList').querySelectorAll('.scell')) b.onclick = () => { studySel = b.dataset.k; armed = null; $('tgtPick').hidden = true; renderStudy(); };
  $('tgtPick').hidden = false;
}
// 12-17 捲動清單：上面還有東西才淡出上緣、下面還有才淡出下緣（內容換了、大小變了、捲了都重算）
function fadeEdges(el) { el.classList.toggle('ft', el.scrollTop > 2); el.classList.toggle('fb', el.scrollTop + el.clientHeight < el.scrollHeight - 2); }
{ const ro = new ResizeObserver(es => es.forEach(e => fadeEdges(e.target))), mo = new MutationObserver(ms => ms.forEach(m => { const el = m.target.closest && m.target.closest('.scroll-fade'); if (el) fadeEdges(el); }));
  for (const el of document.querySelectorAll('.scroll-fade')) { ro.observe(el); mo.observe(el, { childList: true, subtree: true }); }
  document.addEventListener('scroll', e => { if (e.target.classList && e.target.classList.contains('scroll-fade')) fadeEdges(e.target); }, true); }
$('rmPlate').onclick = openTargets;
$('rmach').onclick = e => { if (!e.target.closest('.rm-plate, .rm-arrow, .rm-base')) openTargets(); };   // 12-17 使用者：點中間的投影也能換目標
$('tgtClose').onclick = () => { $('tgtPick').hidden = true; };
$('tgtPick').onclick = e => { if (e.target === $('tgtPick')) $('tgtPick').hidden = true; };   // 點外面也關
for (const [id, d] of [['rmPrev', -1], ['rmNext', 1]]) $(id).onclick = () => { const l = STUDY_IDS.filter(k => k === studySel || G.studyStatus(state, k) !== 'none'); studySel = l[(l.indexOf(studySel) + d + l.length) % l.length]; armed = null; renderStudy(); };   // 箭頭只走有設計圖的
function renderStudy() {
  const id = studySel, st = G.studyStatus(state, id), S = G.STUDY[id], go = $('studyGo');
  if (studyOn !== id) { studyOn = id; studyMix = []; studyLit = []; }
  const known = state.study.known[id] || {}, run = st === 'busy' || st === 'paused', lit = st === 'done' || run;
  const total = Object.values(S.need).reduce((a, n) => a + n, 0), key = 's:' + id;
  // 名牌：名字（還沒修好＝資料損毀）。12-17 使用者：提示寫在名牌上看不懂在講什麼 → 改放材料（底座螢幕）下面
  const hint = st === 'open' ? G.studyHint(id) : st === 'wait' ? waitSay(id) : st === 'none' && !isMainStudy(id) ? planWhere(id) : '';
  $('rmPlate').textContent = st === 'none' ? '？？？' : lit || isMainStudy(id) ? G.studyName(id) : '資料損毀';
  $('rmHint').textContent = hint; $('rmHint').hidden = !hint;
  // 光柱裡的設計圖：沒有資料＝NO DATA；損毀＝剪影（閃雜訊）；研究中＝從下往上上色；完成＝全彩
  const left = st === 'busy' ? Math.max(0, state.study.cur.until - now()) : st === 'paused' ? state.study.paused[id] : 0;
  const p = run ? Math.min(1, 1 - left / S.time) : st === 'done' ? 1 : 0;
  $('rmach').style.setProperty('--p', p);
  const holo = $('rmHolo'), pic = thumbOf(id, 118), hsig = id + st;
  if (holo.dataset.sig !== hsig) {
    holo.dataset.sig = hsig;
    holo.innerHTML = st === 'none' ? '<div class="rm-nodata">NO DATA</div>' : st === 'done' ? `<div class="rm-col">${pic}</div>`
      : `<div class="rm-sil">${pic}</div>` + (run ? `<div class="rm-col part">${pic}</div>` : '');
  }
  if (studyShake) { studyShake = false; holo.classList.remove('fail'); void holo.offsetWidth; holo.classList.add('fail'); }
  $('rmScan').hidden = st !== 'busy';
  // 底座螢幕：答案要幾份（猜對過的顯示真的圖示）／研究倒數
  const kindOrder = k => G.matKind(k) === 'gene' ? 0 : 1;
  $('rmScreen').innerHTML = st === 'none' ? '還沒有資料'
    : run ? `<div class="meter"><b style="width:${Math.round(p * 100)}%"></b></div>${fmtClock(left)}`   // 暫停中：停在原本的進度和剩下的時間
    : Object.entries(S.need).sort(([a], [b]) => kindOrder(a) - kindOrder(b))
      .map(([k, n]) => `<span class="rm-mat${studyLit.includes(k) ? ' lit' : ''}">${known[k] || lit ? matIcon(k) : SIL(k)}×${n}</span>`).join('＋');
  studyLit = [];   // 亮一次就好（之後再畫不重亮）
  // 四個注入格：點放了東西的格子＝拿出來
  $('rmix').innerHTML = Array.from({ length: G.STUDY_SLOTS }, (_, i) => `<button class="gslot" data-i="${i}" aria-label="材料 ${i + 1}">${studyMix[i] ? `<span class="chip">${matIcon(studyMix[i])}${G.matName(studyMix[i])}</span>` : ''}</button>`).join('');
  for (const b of $('rmix').children) b.onclick = () => { if (studyMix[+b.dataset.i]) { studyMix.splice(+b.dataset.i, 1); armed = null; renderStudy(); } };
  lab.classList.toggle('armed', st === 'open' && studyMix.length === total);   // 份數對了：管線流光
  renderMatBank();
  // 大按鈕：研究（按兩下確認，跟列印一樣）／研究中／去列印
  go.classList.toggle('ready', armed === key || st === 'done');
  go.textContent = st === 'none' ? '沒有資料' : st === 'wait' ? '還不能研究' : st === 'done' ? (S.record ? '去控制台' : '去列印') : st === 'busy' ? '研究中' : st === 'paused' ? '繼續研究' : armed === key ? '確定研究？' : '研究';
  go.disabled = st === 'none' || st === 'wait' || st === 'busy' || (st === 'open' && studyMix.length !== total);   // 12-23 研究別的時也能按：正在研究的先暫停
  go.onclick = () => {
    if (st === 'done') { if (S.record) { showView('bridge'); return; } shopTab = 'furn'; shopSel.furn = id; showView('shop'); return; }
    if (st === 'paused') { const r = G.resumeStudy(state, id, now()); if (!r.ok) { toast(r.reason); return; }
      toast('繼續研究囉！' + (r.paused ? G.studyName(r.paused) + '先暫停' : '')); save(); renderHud(); renderStudy(); return; }
    if (armed !== key) { armed = key; clearTimeout(armTimer); armTimer = setTimeout(() => { armed = null; if (view === 'lab' && labMode === 'study') renderStudy(); }, 3000); renderStudy(); return; }
    armed = null;
    const r = G.startStudy(state, id, studyMix, now());
    if (!r.ok) { toast(r.reason); return; }
    if (r.fail) {
      studyLit = r.lit; studyShake = true;
      toast(r.lit.length ? '對了一部分！快成功了！' : '失敗了……但材料都還在', r.feathers && `獲得羽毛×${r.feathers}！`);   // 12-22 猜錯不扣材料，留在格子裡方便換一種再試
    } else { studyLit = []; studyMix = []; toast('開始研究囉！' + (r.paused ? G.studyName(r.paused) + '先暫停' : '')); }   // 12-23 每一種都能換：正在研究的先暫停
    save(); renderHud(); renderStudy();
  };
}
// 12-18 印出夢的照片：跟印家具一樣的動畫；印好主角想一下照片裡是哪裡
async function printDreamPhoto(id) {
  if (storyBusy) return;
  const firstPhoto = !Object.keys(state.mem.printed).length, r = G.printDream(state, id, now());
  if (!r.ok) { toast(r.reason); return; }
  save(); printing = true; printed = id; renderShop(); renderWatch(); renderMemSpots();
  storyBusy = true;
  try {
    await ST.wait(2100);
    await ST.talk([['me', '……好模糊。'], ['think', DREAM_TEXT[id].hint], ...(firstPhoto ? [['ai', '照片我幫你收進手錶的「記憶」了。\n去那裡找找看吧，說不定有什麼。']] : [])]);
  } finally { storyBusy = false; }
}
// 列印機：平常顯示設計稿投影；印好的那件顯示實物（換別張設計稿又回到投影）
let printing = false, printed = null;
function renderPad() {
  const key = shopSel[shopTab], item = $('padItem'), buy = $('padBuy'); let left = [], right = [];
  buy.innerHTML = '';
  if (printed !== key && !printing) printed = null;
  const print = onBuy => () => { const r = onBuy(); if (r.ok) { printing = true; printed = key; } return r; };
  let real = '';
  if (shopTab === 'furn') {
    const f = G.FURNITURE[key], own = state.owned[key] || 0, used = own - G.spareFurniture(state, key);
    real = ready(key) ? thumbOf(key, 120) : '';
    left = furnIcons(key);
    const mat = G.furnCost(key).goods;
    if (ready(key)) right = [ico(ICO.bag(own), `有 ${own} 件，擺了 ${used} 件`), ...(mat ? [ico(matIcon(mat.id) + `<span>${G.matCount(state, mat.id)}</span>`, `有${G.matName(mat.id)}×${G.matCount(state, mat.id)}`)] : [])];
    const sst = ready(key) ? null : shopStudy(key);
    $('padName').textContent = ready(key) ? f.name : '設計稿' + (STUDY_TAG[sst] || '未取得');
    $('padOwn').textContent = ready(key) ? f.intro : sst === 'busy' ? '實驗室研究中' : sst === 'open' ? '到實驗室研究設計圖' : sst === 'wait' ? waitSay(key) : sst === 'none' ? planWhere(key) : '到星球或廢棄太空站找找看';
    $('padDwg').textContent = 'DWG-' + String(Object.keys(G.FURNITURE).indexOf(key) + 1).padStart(3, '0') + ' · SCALE 1:1';
    // 12-22 AI 玩家試玩：印好不知道去哪擺（入口只在 AI 小鳥選單）→ 跟零件一樣，印好直接問。教學、作戰計畫那時（研究還沒開）照舊由劇情帶
    if (ready(key) && printed === key && G.spareFurniture(state, key) > 0 && G.isOpen(state, 'study')) {
      $('padDwg').textContent = '';   // 兩顆鈕會蓋到右下角的小編號
      const go = document.createElement('button'); go.className = 'buy'; go.textContent = '擺到房間';
      go.onclick = () => { printed = null; showView('room'); setArranging(true); };
      const stay = document.createElement('button'); stay.className = 'buy plain'; stay.textContent = '留在設計室';
      stay.onclick = () => { printed = null; renderPad(); };
      buy.append(go, stay);
    } else if (ready(key)) buy.append(buyBtn('f:' + key, f.price, print(() => { const r = G.buyFurniture(state, key, now()); if (r.ok) toast('印好囉！' + (G.outdoorOk(state, key) && G.isOpen(state, 'out') ? '房間、外面都能擺' : G.isOpen(state, 'study') ? '' : '到房間按「擺設」擺上去')); return r; }), mat));
    else if (sst === 'open' || sst === 'busy') { const go = document.createElement('button'); go.className = 'buy'; go.textContent = sst === 'busy' ? '去看研究' : '去研究'; go.onclick = () => goStudy(key); buy.append(go); }
  } else if (shopTab === 'part') {
    const p = G.PARTS[key], got = rp().parts[key] || rp().fixed[p.fix];
    real = PART_ICON[key].replace('<svg', '<svg width="104" height="104"');
    $('padName').textContent = p.name; $('padOwn').textContent = got ? (rp().fixed[p.fix] ? '已經裝上了' : '印好了・到太空站裝上') : p.intro;
    $('padDwg').textContent = 'PART-' + String(Object.keys(G.PARTS).indexOf(key) + 1).padStart(3, '0') + ' · 太空站零件';
    if (!got) buy.append(buyBtn('p:' + key, p.price, print(() => { const r = G.buyPart(state, key); if (r.ok) toast('印好囉！拿去太空站裝上吧'); return r; })));
    // 12-16 GPT 試玩：第二個零件起，印好直接去裝（不用再走一次 房間→外出→修理）
    else if (printed === key && !rp().fixed[p.fix] && Object.keys(G.PARTS).filter(id => rp().parts[id] || rp().fixed[G.PARTS[id].fix]).length >= 2) {
      $('padDwg').textContent = '';   // 兩顆鈕會蓋到右下角的小編號
      const go = document.createElement('button'); go.className = 'buy'; go.textContent = '前往安裝';
      go.onclick = () => { printed = null; goOut(); seePlanet($('station')); stationCard(); };
      const stay = document.createElement('button'); stay.className = 'buy plain'; stay.textContent = '留在設計室';
      stay.onclick = () => { printed = null; renderPad(); };
      buy.append(go, stay);
    }
  } else if (shopTab === 'dream') {
    const st = G.dreamState(state, key), T = DREAM_TEXT[key], place = G.DREAMS[key].place;
    real = polaroid(key, 132);
    $('padName').textContent = '夢的照片 No.' + dreamNo(key);
    $('padOwn').textContent = st === 'dream' ? '把手錶記下的腦波印成照片' : st === 'photo' ? T.hint.replace(/[（）]/g, '') : T.line;
    $('padDwg').textContent = 'DREAM-' + String(dreamNo(key)).padStart(3, '0') + ' · 腦波紀錄';
    const b = document.createElement('button'); b.className = 'buy';
    if (st === 'dream') { b.textContent = '印出來'; b.onclick = () => printDreamPhoto(key); buy.append(b); }
    else if (st === 'photo') { b.textContent = '去' + PLACE_NAME[place] + '找找看'; b.onclick = () => showView(place); buy.append(b); }
  }
  const shown = printed === key || (shopTab === 'dream' && G.dreamState(state, key) !== 'dream');   // 夢的照片印好了就一直顯示照片
  item.innerHTML = `<div class="ghost">${holoOf(key)}</div>${shown ? `<div class="real">${real}</div>` : ''}`;
  item.classList.toggle('done', shown);
  $('padL').innerHTML = left.join(''); $('padR').innerHTML = right.join('');
  const pad = document.querySelector('.pad');
  pad.classList.remove('printing'); void pad.offsetWidth;   // 重新播動畫
  if (printing) { pad.classList.add('printing'); printing = false; clearTimeout(pad.done); pad.done = setTimeout(() => pad.classList.remove('printing'), 2000); }
}

function tick(first) {
  G.simulate(state, now());
  const studied = G.studyUpdate(state, now());   // 12-17 研究室：時間到拿到設計圖
  if (studied) { const wait = Object.keys(state.study.paused || {}).map(G.studyName);   // 12-23 暫停的不會自己接，提醒一下
    toast((G.STUDY[studied].record ? G.studyName(studied) + '修好囉！' : G.FURNITURE[studied].name + '的設計圖完成囉！') + (wait.length ? '還有 ' + wait.length + ' 件暫停中' : '')); if (view === 'lab') renderLab(); if (view === 'shop') renderShop(); }
  else if (view === 'lab' && labMode === 'study' && state.study.cur && studySel === state.study.cur.id) renderStudy();   // 倒數
  else if (view === 'lab' && labMode === 'plant') renderPlant();   // 12-17 種植倒數、長好了換圖
  syncBirds(!first);
  renderDrops(); renderHud(); save();
  labBadge(); mailTick();
  if (view === 'lab') renderLab();
}
settleFurniture(); renderFurniture();
if (DEV) for (const id of (new URLSearchParams(location.search).get('dream') || '').split(',').filter(Boolean)) G.addDream(state, id, now());   // 12-18 記憶：測試用排夢
tick(true);
if (G.storyAt(state, 'free') && !state.birds.length && !state.incubator) setTimeout(() => { showView('lab'); setTimeout(() => toast('選兩個基因，孵出第一隻鳥吧！'), 600); });   // 劇情中的開局由開場劇情帶。等整個檔案跑完再換頁：鳥全部送走再打開，以前會卡住（12-30）
setInterval(() => tick(false), 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else tick(false); });

// ---------- 測試用快轉（網址加 ?debug） ----------
if (DEV) {
  const bar = document.createElement('div'); bar.className = 'dev';
  const label = document.createElement('span');
  const show = () => label.textContent = '快轉 ' + (offset / 3600000).toFixed(2) + 'h';
  for (const [txt, ms] of [['+15m', 15 * G.MIN], ['+1h', G.HOUR], ['+6h', 6 * G.HOUR]]) {
    const b = document.createElement('button'); b.textContent = txt;
    b.onclick = () => { offset += ms; localStorage.setItem(OFFSET_KEY, offset); show(); tick(false); };
    bar.append(b);
  }
  const reset = document.createElement('button'); reset.textContent = '重設存檔';
  // 12-24 使用者手機截圖：重設存檔後相簿還留著舊照片 → 照片（IndexedDB）和跟著進度的小紀錄（名單看過幾隻、拍照提示、AI 造型）一起清；關燈設定是手機的偏好，不清
  reset.onclick = async () => { if (!confirm('清掉存檔重新開始？\n相簿的照片也會一起刪掉。')) return; resetting = true;
    for (const k of [G.SAVE_KEY, G.SAVE_KEY + '-broken', OFFSET_KEY, 'birds-roster-seen', 'birds-photo-tip', LOOK_KEY]) localStorage.removeItem(k);
    try { await album.clear(); } catch {}   // 相簿打不開也照樣重來
    location.reload(); };
  const fill = document.createElement('button'); fill.textContent = '站滿';
  fill.onclick = () => {   // 每個空位都放一隻（只給測試排版用）：在哪個畫面就站滿哪裡
    const t = now(), out = SC.out.seen(), ids = Object.keys(G.SPECIES).filter(id => !G.SPECIES[id].later);   // 圖還沒畫的鳥不放
    for (const f of (out ? SC.out : SC.room).items().filter(f => ART[f.id])) for (let k = 0; k < (G.FURNITURE[f.id].spots ?? 1); k++) {
      const fit = ids.filter(id => G.canStand(id, f.id, k)), b = { uid: state.nextUid++, species: fit[state.nextUid % fit.length], colors: { ...G.DEFAULT_COLORS }, bornAt: t, warm: 1 };
      state.birds.push(b); if (out) G.seatOutdoor(state, b.uid, [0, 1, 2].find(i => 'out' + i === f.uid), k, t); else G.seatBird(state, b.uid, f.uid, k, t);
    }
    afterSeat();
  };
  const nest = document.createElement('button'); nest.textContent = '玩一下';   // 有玩法的位子：每隻都做一次主要的玩法（鑽窩／晃／爬／吃／洗）
  window.__birds = birdEls;   // 測試時在主控台看鳥的狀態
  let turn = 0;   // 每按一次換一種（.1 主要玩法、.5 第二種，例如倒掛、.7 第三種）
  nest.onclick = () => { const r = [.1, .5, .7][turn++ % 3]; for (const b of birdEls.values()) if (b.p.play && b.ratio) PLAY[b.p.play](b, r); };
  const qk = document.createElement('button'); qk.textContent = '凱克怪動作';   // 每按一次換一種（踢正步／滑行）
  let qt = 0; qk.onclick = () => { const f = ['march', 'surf'][qt++ % 2]; for (const b of birdEls.values()) if (b.quirks && b.mode === 'stand' && !b.walking) (f === 'surf' && !canSurf(b) ? march : QUIRKS[f])(b); };
  bar.append(fill, nest, qk);
  const rich = document.createElement('button'); rich.textContent = '+100 羽毛';
  rich.onclick = () => { state.feathers += 100; save(); renderHud(); };
  const skip = document.createElement('button'); skip.textContent = '劇情全開';   // 跳過開場劇情：系統全開、設計圖全有、三種基因
  skip.onclick = () => { state.story.step = 'free'; state.story.bird = 1; for (const k of G.OPEN_KEYS) state.open[k] = 1; for (const k in G.FURNITURE) state.blueprints[k] = 1; Object.assign(state.genes, G.START_GENES); save(); location.reload(); };
  bar.append(rich, skip, reset, label); document.body.append(bar); show();
}

// ---------- 浪漫科幻（12-11）：鳥落在浮光棲架 → 棲架輕沉、從溫度螢幕連過去的光路跑一次 ----------
function drawCircuit() {
  const c = document.getElementById('circuit'), p = furnHere().find(f => f.id === 'perch');
  const px = p && p.x + 42, ty = p && p.y, far = !p || Math.hypot(px - 302, ty - 240) > 200 || ty < 260;
  c.style.display = far ? 'none' : '';
  if (far) return;
  const d = `M302 240 C 302 ${(240 + ty) / 2}, ${px} ${(240 + ty) / 2}, ${px} ${ty - 18}`;
  for (const el of c.querySelectorAll('.trace, .run')) el.setAttribute('d', d);
  c.querySelector('path.node').setAttribute('transform', `translate(${px - 334} ${ty - 330})`);
}
function shelfLanded(fe) {
  fe.classList.remove('landed'); void fe.offsetWidth; fe.classList.add('landed');
  const c = document.getElementById('circuit'); c.classList.remove('on'); void c.getBoundingClientRect(); c.classList.add('on');
  setTimeout(() => c.classList.remove('on'), 1500);
}
// 鳥在浮光棲架上跳、或剛飛來：落下那一刻棲架輕沉（12-11 使用者：原本每 6 秒讓鳥「重新降落」會閃一下不見 → 拿掉）
function shelfOf(b) { return b.sc === SC.room && b.p.fuid && state.room.furniture.some(f => f.uid === b.p.fuid && f.id === 'perch') && document.querySelector(`#furniture [data-uid="${b.p.fuid}"]`); }
function dipShelf(b, ms) { const fe = shelfOf(b); if (fe) setTimeout(() => shelfLanded(fe), ms); }
document.getElementById('furniture').addEventListener('click', e => { const fe = e.target.closest('.shelf'); if (fe && !arranging) shelfLanded(fe); });
const phoneEl = document.getElementById('phone'), aiSide = document.getElementById('aiSide');
// 電路的光：隨機挑一條線，一小段光從頭流到尾；關燈時比較常流
const traces = document.getElementById('traces');
function flowOnce() {
  const lines = [...traces.querySelectorAll('path:not(.flow)')], p = lines[Math.floor(Math.random() * lines.length)];
  const len = p.getTotalLength(), f = p.cloneNode(); f.setAttribute('class', 'flow');
  f.style.strokeDasharray = '26 ' + (len + 40); traces.append(f);
  f.animate([{ strokeDashoffset: 26 }, { strokeDashoffset: -len }], { duration: len * 6, easing: 'ease-in-out' }).onfinish = () => f.remove();
}
(function loop() { if (!document.hidden) flowOnce(); setTimeout(loop, phoneEl.classList.contains('lights-off') ? 700 + Math.random() * 900 : 5000 + Math.random() * 5000); })();

// ---------- 船上的 AI：雷射投影的像素小鳥（12-11） ----------
// 像素圖 14×13：a＝主色、b＝亮、d＝暗、k＝眼睛、w＝眼睛亮點、c＝腮紅、o＝嘴和腳
// sleep＝睡覺換掉的列；up、down＝拍翅膀兩張（翅膀舉起、放下，腳收起來）
const CHICK = ['..............','.....aaaa.....','...aabbbbaa...','..abbbbbbbba..','..abbbbbkkbba.','.abbbbbbkwbbao','dabaabbbbccbao','daaddabbbbbba.','.dddabbbbbba..','..adddaabbba..','...aaaaaaaa...','.....o..o.....','..............'];
const CHICK_UP = [[2, '.dddaabbbbaa..'], [3, '..ddbbbbbbba..'], [6, 'dabbbbbbbccbao'], [7, 'daabbbbbbbbba.'], [8, '.aabbbbbbbba..'], [9, '..abbbbbbbba..'], [11, '......oo......']];
const CHICK_MORE = { sing: [[5, '.abbbbbbkwbbao'], [6, 'dabaabbbbccba.'], [7, 'daaddabbbbbbao']], happy: [[4, '..abbbbbkbbba.'], [5, '.abbbbbkbkbbao']] };   // 12-28 主畫面：張嘴唱歌、開心的眼睛
const CHICK_DOWN = [[9, '.ddddaabbba...'], [10, '.dd.aaaaaaa...'], [11, '......oo......']];
const HOLO_SHAPES = {
  chick: { name: '圓圓', awake: CHICK, sleep: [[4, '..abbbbbbbbba.'], [5, '.abbbbbbkkbbao']], up: [[1, '.dd..aaaa.....'], ...CHICK_UP], down: CHICK_DOWN, ...CHICK_MORE },
  crest: { name: '冠羽', awake: ['...ddd........', '....ddaaa.....', ...CHICK.slice(2)], sleep: [[4, '..abbbbbbbbba.'], [5, '.abbbbbbkkbbao']], up: CHICK_UP, down: CHICK_DOWN, ...CHICK_MORE },
  owl: { name: '貓頭鷹', awake: ['..............','..a........a..','..aa......aa..','..aaaaaaaaaa..','.abbbbaabbbba.','.abkkbaabkkba.','.abkwbaabkwba.','.acbbbooobbca.','.aadbbbobbdaa.','.aaddbbbbddaa.','..aaaaaaaaaa..','....o....o....','..............'],
    sleep: [[5, '.abbbbaabbbba.'], [6, '.akkkbaabkkka.']], sing: [[8, '.aadbbooobdaa.']], happy: [[5, '.abbkbaabkbba.'], [6, '.abkbkaakbkba.']],
    up: [[3, 'ddaaaaaaaaaadd'], [4, 'dabbbbaabbbbad'], [11, '..............']], down: [[8, 'daadbbbobbdaad'], [9, 'daaddbbbbddaad'], [10, 'd.aaaaaaaaaa.d'], [11, '..............']] },
};
// 光點（12-13 開場劇情）：AI 一開始只是一顆光點，主角孤單時才把自己變成小鳥。hide＝不出現在換造型裡
const DOT = ['..............','..............','..............','..............','......aa......','.....abba.....','....abwwba....','.....abba.....','......aa......','..............','..............','..............','..............'];
HOLO_SHAPES.dot = { name: '光點', hide: true, awake: DOT };
HOLO_SHAPES.morph = { name: '變形中', hide: true, awake: DOT };
let morphN = 0, morphing = false;
// 光點一格一格變成小鳥：k＝變到幾成
function setMorph(k) { morphN++; HOLO_SHAPES.morph.awake = CHICK.map((r, y) => [...r].map((c, x) => Math.random() < k ? c : DOT[y][x]).join('')); }
// 現在投影成什麼樣子：還沒變小鳥前是光點
const curShape = () => morphing ? 'morph' : state.story.bird ? look.shape : 'dot';
const HOLO_COLORS = { mint: '#7ff0dc', pink: '#ffb3c6', lav: '#c9b8ff', butter: '#ffe59a' };
const holoMix = (h, t, k) => { const p = x => parseInt(h.slice(x, x + 2), 16), q = x => parseInt(t.slice(x, x + 2), 16); return '#' + [1, 3, 5].map(x => Math.round(p(x) + (q(x) - p(x)) * k).toString(16).padStart(2, '0')).join(''); };
function holoRows(shape, color, pose) {   // pose：false/'awake'、true/'sleep'、'up'、'down'、'sing'、'happy' → [一列一列的格子, 顏色表]
  const S = HOLO_SHAPES[shape], rows = [...S.awake], p = pose === true ? 'sleep' : pose; if (S[p]) for (const [i, r] of S[p]) rows[i] = r;
  const pal = { a: holoMix(color, '#2c2a5e', .12), b: holoMix(color, '#ffffff', .5), d: holoMix(color, '#2c2a5e', .4), k: '#3b3a6b', w: '#ffffff', c: '#ff9fb8', o: '#fff3c4' };
  return [rows, pal];
}
function holoSvg(svg, shape, color, pose) {
  const [rows, pal] = holoRows(shape, color, pose);
  svg.setAttribute('viewBox', '0 0 14 13'); svg.setAttribute('shape-rendering', 'crispEdges');
  svg.innerHTML = rows.map((r, y) => [...r].map((ch, x) => pal[ch] ? `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[ch]}"/>` : '').join('')).join('');
}
const LOOK_KEY = 'birds-holo-look';
let look = JSON.parse(localStorage.getItem(LOOK_KEY) || '{"shape":"chick","color":"mint"}');
const holo = document.getElementById('holoBird'), holoSvgEl = document.getElementById('holoSvg');
let awakeUntil = 0, flapT = 0;
// 投影小鳥在房間座標（中間 390 那塊左上＝0,0）；停的地方：舷窗下的窗台（只有牠能停）、任何家具的頂上、或飛在空中
const HB = { x: 97, y: 288, mode: 'perch', from: null, to: null, t0: 0, dur: 0, faceR: true };
const SILL = { x: 97, y: 288 };   // 舷窗下緣、靠近玻璃的外框上（投影，不用另外的台子）
// 能停的地方：舷窗下緣＋每件家具頂；真鳥站著的附近不停，不疊在一起（12-11 使用者）
const realBirdAt = () => [...birdEls.values()].filter(b => b.sc === SC.room).map(b => { const q = b.p.walk ? b.p.walk[b.walkI] : [b.p.x, b.p.y]; return { x: q[0], y: q[1] }; });
const nearBird = (p, birds = realBirdAt()) => birds.some(q => Math.abs(q.x - p.x) < 56 && Math.abs(q.y - p.y) < 60);
// 12-16 GPT 試玩：教學圈著家具（點棚架）時，投影小鳥剛好停在上面，點到的是牠、提示字也把牠蓋住 → 教學圈著的家具牠不停，已經停著就飛回窗台
let holoAvoid = null;
if (DEV) window.__holo = { HB, flyTo, spots: () => holoSpots() };   // 測試用：把投影小鳥叫到指定地方
function holoLeave(f) {
  holoAvoid = f ? f.uid : null; const g = f && geo(f); if (!g || HB.mode === 'fly') return;
  const b = g.body; if (HB.x > b.l - 20 && HB.x < b.r + 20 && Math.abs(HB.y - (f.id === 'perch' ? f.y : b.t)) < 40) { awakeUntil = performance.now() + 3000; flyTo(SILL, 'perch'); }
}
function holoSpots() {
  const out = [{ ...SILL, sill: true }], birds = realBirdAt();
  for (const f of furnHere()) { if (f.uid === holoAvoid) continue; const g = geo(f); if (!g) continue; const b = g.body, p = { x: Math.round((b.l + b.r) / 2), y: Math.round(f.id === 'perch' ? f.y : b.t) };
    if (!nearBird(p, birds)) out.push(p); }
  return out;
}
// 指引「點 AI 小鳥」時，小鳥在畫面外（房間捲到另一邊）就把房間捲過去，不然被教學擋住捲不回來（12-14 手機）
// 12-15 使用者：家具放在畫面外（或放好後滑走），劇情要看的東西看不到也點不到 → 不在畫面裡就把房間捲過去
const showInRoom = el => { if (!el) return el; const k = phone.getBoundingClientRect().width / 390, r = el.getBoundingClientRect(), s = scroller.getBoundingClientRect(), w = scroller.clientWidth;
  const cx = (r.left + r.width / 2 - s.left) / k; if (cx < 50 || cx > w - 50) scroller.scrollTo({ left: scroller.scrollLeft + cx - w / 2, behavior: 'smooth' }); return el; };
const holoView = () => { const l = scroller.scrollLeft - 155; return { l: l + 20, r: l + 390 - 70 }; };
const inView = p => { const v = holoView(); return p.x > v.l && p.x < v.r; };
function flyTo(p, mode) {
  if (Math.hypot(p.x - HB.x, p.y - HB.y) < 6 && HB.mode !== 'fly') { HB.mode = mode; return; }   // 12-15 已經在那裡（例如對話換段又叫一次）就不飛，免得原地跳一下
  HB.from = { x: HB.x, y: HB.y }; HB.to = { x: p.x, y: p.y }; HB.mode = 'fly'; HB.next = mode; HB.t0 = performance.now();
  HB.dur = Math.min(2600, 700 + Math.hypot(p.x - HB.x, p.y - HB.y) * 4); HB.faceR = p.x >= HB.x;
}
function pickPlace(onlyVisible) {
  const spots = holoSpots().filter(p => !onlyVisible || inView(p));
  const r = Math.random();
  if (!spots.length || r < .2) { const v = holoView(); return [{ x: v.l + 30 + Math.random() * (v.r - v.l - 60), y: 160 + Math.random() * 260 }, 'hover']; }
  if (r < .5 && spots.some(p => p.sill)) return [spots.find(p => p.sill), 'perch'];
  return [spots[Math.floor(Math.random() * spots.length)], 'perch'];
}
function drawHolo() {
  const now = performance.now(), dark = phoneEl.classList.contains('lights-off');
  const flying = HB.mode === 'fly' || HB.mode === 'hover';
  if (ST.layer.querySelector('.st-talk.ai')) awakeUntil = Math.max(awakeUntil, now + 2000);   // 12-23 小安 #10：AI 在說話就醒著，說完過一下才睡（頭上不冒 z）
  const sleep = !flying && now > awakeUntil && !aiSide.classList.contains('open');
  const pose = flying ? (Math.floor(now / 140) % 2 ? 'up' : 'down') : sleep ? 'sleep' : 'awake';
  holo.classList.toggle('sleep', sleep); holo.classList.toggle('flying', flying); holo.classList.toggle('dark', dark);
  holo.classList.toggle('faceL', !HB.faceR);
  aiSide.style.setProperty('--hc', HOLO_COLORS[look.color]);
  const shape = curShape(), lk = shape + morphN + look.color;
  if (pose !== HB.pose || lk !== HB.lk) { HB.pose = pose; HB.lk = lk; holoSvg(holoSvgEl, shape, HOLO_COLORS[look.color], pose); }
}
function holoFrame(now) {
  if (HB.mode === 'fly') {
    const k = Math.min(1, (now - HB.t0) / HB.dur), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    HB.x = HB.from.x + (HB.to.x - HB.from.x) * e; HB.y = HB.from.y + (HB.to.y - HB.from.y) * e - Math.sin(k * Math.PI) * 40;   // 飛的時候往上拱一點
    if (k >= 1) { HB.mode = HB.next; HB.since = now; }
  }
  const z = zSc === scroller ? zoom : 1, sx = (HB.x + 155) * z - scroller.scrollLeft;   // 12-22 放大時：牠不在放大的那層裡，位置照倍率換算、大小跟著放大（--hz）
  aiSide.style.left = sx - 32 + 'px'; aiSide.style.top = HB.y * z - (z > 1 ? scroller.scrollTop : 0) - 43 + 'px'; z > 1 ? aiSide.style.setProperty('--hz', z) : aiSide.style.removeProperty('--hz');   // 圖高 52：身體下緣在第 11 格底＝44，再往下壓 1px 貼住線（腳很淡，疊在線上）
  const dir = sx < 195 ? 1 : -1, spots = [[74, -46], [74, 40]];
  ['lightBtn', 'lookBtn'].forEach((id, k) => { const b = document.getElementById(id); b.style.setProperty('--bx', dir * spots[k][0] + 'px'); b.style.setProperty('--by', spots[k][1] + 'px'); });
  drawHolo(); requestAnimationFrame(holoFrame);
}
// 在空中飄一下就找地方停。不會自己隨便換地方（12-13 使用者）：只有房間滑走看不到牠、或真鳥站到旁邊時才飛
setInterval(() => {
  if (holoStay() || aiSide.classList.contains('open') || HB.mode !== 'hover' || !G.storyAt(state, 'lab')) return;   // 開場劇情還是光點時，飄在畫面中間不去停
  const ok = holoSpots().filter(inView); flyTo(ok.length ? ok[Math.floor(Math.random() * ok.length)] : SILL, 'perch');
}, 4000);
// 真鳥飛來或走過來站到旁邊：投影小鳥讓開，飛去別的地方
setInterval(() => {
  if (holoStay() || HB.mode !== 'perch' || aiSide.classList.contains('open') || !nearBird(HB)) return;
  awakeUntil = performance.now() + 3000; const [p, m] = pickPlace(true); flyTo(p, m);
}, 700);
// 房間滑走、看不到牠時：飛進畫面
let scrollT; scroller.addEventListener('scroll', () => { clearTimeout(scrollT); scrollT = setTimeout(() => { if (!holoStay() && !inView(HB) && HB.mode !== 'fly') { awakeUntil = performance.now() + 5000; const [p, m] = pickPlace(true); flyTo(p, m); } }, 250); }, { passive: true });
holo.onclick = e => { e.stopPropagation(); if (!state.story.bird) return; if (zSc === scroller) zoomOff(); aiSide.classList.toggle('open'); freeAct('ai');   // 還是光點時點了沒反應
  awakeUntil = performance.now() + 8000; };
document.addEventListener('click', e => { if (!aiSide.contains(e.target)) aiSide.classList.remove('open'); });
for (const id of ['foodBtn', 'editBtn', 'lightBtn', 'lookBtn']) document.getElementById(id).addEventListener('click', () => freeAct(id));   // 12-17：亂流前的自由時間也算

// 換造型：三種樣子 × 四種顏色
const lookEl = document.getElementById('look');
function renderLook() {
  aiSide.style.setProperty('--hc', HOLO_COLORS[look.color]); lookEl.style.setProperty('--hc', HOLO_COLORS[look.color]);
  holoSvg(document.getElementById('lookPrev'), look.shape, HOLO_COLORS[look.color], false); paintPAi();
  const sh = document.getElementById('lookShapes'); sh.innerHTML = '';
  for (const k in HOLO_SHAPES) { if (HOLO_SHAPES[k].hide) continue; const b = document.createElement('button'); b.className = k === look.shape ? 'on' : ''; b.setAttribute('aria-label', HOLO_SHAPES[k].name);
    const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); holoSvg(v, k, holoMix(HOLO_COLORS[look.color], '#4a4a7a', .15), false); b.append(v);
    b.onclick = () => { look.shape = k; renderLook(); }; sh.append(b); }
  const co = document.getElementById('lookColors'); co.className = 'look-row colors'; co.innerHTML = '';
  for (const k in HOLO_COLORS) { const b = document.createElement('button'); b.className = k === look.color ? 'on' : ''; b.innerHTML = '<i></i>'; b.style.setProperty('--sw', HOLO_COLORS[k]);
    b.onclick = () => { look.color = k; renderLook(); }; co.append(b); }
}
document.getElementById('lookBtn').onclick = e => { e.stopPropagation(); aiSide.classList.remove('open'); renderLook(); lookEl.classList.add('show'); };
document.getElementById('lookDone').onclick = () => { localStorage.setItem(LOOK_KEY, JSON.stringify(look)); lookEl.classList.remove('show'); awakeUntil = performance.now() + 5000; lookAskAt = 0; };   // 挑好了：夢可以播了
lookEl.addEventListener('click', e => e.stopPropagation());

// ---------- 燈：晚上 22:00～早上 7:00 自動關；玩家手動切了，就照玩家的，到下一次自動切換時間再恢復 ----------
const LIGHT_KEY = 'birds-light-manual';
const isNight = d => d.getHours() >= 22 || d.getHours() < 7;
function nextSwitch(d) { const n = new Date(d); n.setMinutes(0, 0, 0); do n.setHours(n.getHours() + 1); while (isNight(n) === isNight(d)); return +n; }
function applyLight() {
  const d = new Date(), m = JSON.parse(localStorage.getItem(LIGHT_KEY) || 'null');
  const off = m && Date.now() < m.until ? m.off : isNight(d);
  phoneEl.classList.toggle('lights-off', off);
  if (off && G.storyAt(state, 'free') && !G.isOpen(state, 'light')) { openSys('light'); toast('天黑了！點我可以開燈喔'); }   // 第一次天黑才開放開關燈
  document.getElementById('lightLbl').textContent = off ? '開燈' : '關燈';
}
document.getElementById('lightBtn').onclick = () => {
  const off = !phoneEl.classList.contains('lights-off');
  localStorage.setItem(LIGHT_KEY, JSON.stringify({ off, until: nextSwitch(new Date()) }));
  applyLight(); aiSide.classList.remove('open');
};
setInterval(applyLight, 30000);
applyLight(); requestAnimationFrame(holoFrame);

// ================= 控制台（12-11 小樣 v15） =================
// 停靠的星球存在 state.docked（core.js PLANETS、dockAt）；這裡只放星圖上的位置
const PLANETS = [
  { id: 'jungle', ...G.PLANETS.jungle, x: 30, y: 40, big: true },
  { id: 'tide', ...G.PLANETS.tide, x: 74, y: 26 }, { id: 'snow', ...G.PLANETS.snow, x: 78, y: 70 }, { id: 'dune', ...G.PLANETS.dune, x: 20, y: 76 },   // 12-19 小樣：第二、第三、第四顆
];
const known = p => !!p.name && G.planetReady(state, p.id);   // 潮汐星、雪晶星：拿到座標（觀測紀錄）才看得到，之前跟未知星球一樣
const PLANET_TAG = { jungle: ['JUNGLE', '01'], tide: ['TIDE', '02'], snow: ['SNOW', '03'], dune: ['DUNE', '04'] };
let docked = state.docked || null, mapSel = 'jungle';
const SHIP_HOME = { x: 52, y: 58 };
function shipAt() {
  const tr = state.travel, p = PLANETS.find(q => q.id === (tr ? tr.to : docked));
  if (!p) return SHIP_HOME;
  const end = { x: p.x + 9, y: p.y + 12 }; if (!tr) return end;
  const k = Math.min(1, (now() - tr.startAt) / (tr.arriveAt - tr.startAt));   // 慢慢飛過去（12-13 使用者：沒有道具不能躍遷）
  return { x: SHIP_HOME.x + (end.x - SHIP_HOME.x) * k, y: SHIP_HOME.y + (end.y - SHIP_HOME.y) * k };
}
// 12-15 使用者：星球一開始名字是亂碼，太空站通電、資料庫恢復後才知道叫「叢林星」
// 12-16 使用者：亂碼＝主角來過、資料被破壞（PLANETS 的 wiped）；真的不知道的星球是另一種（黑影＋UNKNOWN），不用亂碼
const named = () => !!(state.story.named || G.isOpen(state, 'station'));
const pName = id => wiped(id) ? '▓▒░▒▓' : G.PLANETS[id].name;
const pIntro = id => !wiped(id) ? G.PLANETS[id].intro : G.PLANETS[id].hint || '資料毀損。讀得到的只有：溫暖、潮濕、大片綠色。';
function renderDock() {
  const p = PLANETS.find(q => q.id === docked);
  const tr = state.travel, to = tr && PLANETS.find(q => q.id === tr.to);
  $('dockTx').textContent = to ? '航行中・' + fmtClock(tr.arriveAt - now()) : p ? pName(p.id) : '漂流中';   // 12-15：上方多了特產數量，停靠只寫星球名（綠燈＝停靠中）
  $('dockPill').classList.toggle('adrift', !p);
  $('driftTx').textContent = to ? 'CRUISING · 前往' + pName(to.id) : 'DRIFTING · 宇宙漂流中';
  const tag = PLANET_TAG[p ? p.id : 'jungle'];
  $('planetTag').textContent = p && wiped(p.id) ? '#▒▓?▒' : tag[0];   // 資料被破壞：星球上的牌子也是亂碼
  const sign = document.querySelector('#station .tag-st text'); if (sign) sign.textContent = named() ? '叢林星太空站' : '廢棄太空站';   // 12-23 劇情檢查 F17：通電、說出星球名字的時候，太空站的牌子一起換
  $('planetNo').textContent = 'PLANET-' + tag[1];
  $('bridge').classList.toggle('docked', !!p);
  if (p) $('dockPlanet').firstElementChild.className = 'pl ' + p.id;   // 12-19 窗外是停靠的那顆星球
}
function renderBridge() {
  const field = $('smField');
  // 星球按鈕只建一次，之後只改有變的地方（12-15：飛行中每秒重畫會讓選中星球的旋轉一直重來，看起來一跳一跳）
  for (const p of PLANETS) {
    let b = field.querySelector(`.pbtn[data-id="${p.id}"]`);
    if (!b) { b = document.createElement('button'); b.dataset.id = p.id; b.style.left = p.x + '%'; b.style.top = p.y + '%'; b.onclick = () => { if (state.travel) return; mapSel = p.id; renderBridge(); unknownHi(p); }; field.appendChild(b); }
    const cls = 'pbtn' + (p.big ? ' big' : '') + (p.id === mapSel ? ' on' : ''); if (b.className !== cls) b.className = cls;
    const html = known(p) ? `<span class="pl ${p.id}"></span><small>${pName(p.id)}</small>` : `<span class="pl unknown"></span>${UNK}<small>???</small>`;
    if (b.dataset.html !== html) { b.innerHTML = html; b.dataset.html = html; }
  }
  const s = shipAt(), sel = PLANETS.find(q => q.id === mapSel);
  $('smShip').style.left = s.x + '%'; $('smShip').style.top = s.y + '%';
  const r = $('smRoute'), on = known(sel) && docked !== sel.id;
  r.setAttribute('x1', s.x); r.setAttribute('y1', s.y); r.setAttribute('x2', on ? sel.x : s.x); r.setAttribute('y2', on ? sel.y : s.y);
  const card = $('pcard');
  if (!known(sel)) card.innerHTML = sel.id === 'dune' && G.recordDone(state, 'four') ? `<span class="txt"><b>未知星球</b><small>座標只有一半，還飛不過去。</small></span><button class="go" id="routeBtn" disabled>${waitNow('route') || '座標不完整'}</button>`   // 12-19 雪晶星小木屋的觀測紀錄
    : `<span class="txt"><b>未知星球</b><small>訊號太弱，還看不清楚。</small></span><button class="go" disabled>還沒有座標</button>`;
  else if (state.travel) card.innerHTML = `<span class="txt"><b>${pName(sel.id)}</b><small>${pIntro(sel.id)}</small></span><button class="go" id="goBtn" disabled>航行中 ${fmtClock(state.travel.arriveAt - now())}</button>`;
  else card.innerHTML = `<span class="txt"><b>${pName(sel.id)}</b><small>${pIntro(sel.id)}</small></span><button class="go" id="goBtn">${docked === sel.id ? '外出' : '前往'}</button>`;
  const go = $('goBtn'); if (go) go.onclick = () => docked === sel.id ? goOut() : jumpTo(sel);
  renderDock();
}
// 12-24 第二輪（劇本）：第一次點還沒有座標的星球 → 接上「以前的人」（拿到觀測紀錄前）
function unknownHi(p) {
  if (known(p) || state.story.unkHi || G.isOpen(state, 'obs') || storyBusy || document.querySelector('.st-talk')) return;
  state.story.unkHi = 1; save(); storyBusy = true;
  ST.talk([['ai', '還沒有座標……'], ['ai', '以前住在太空站的人，說不定看過這裡。']]).finally(() => storyBusy = false);
}
// 前往：沒有躍遷道具，慢慢飛過去（core.js startFlight；到了在 tick 裡 landCheck）
function jumpTo(p) {
  const r = G.startFlight(state, p.id, now()); if (!r.ok) { toast(r.reason); return; }
  if (r.called) toast('外面的鳥鳥先回船上囉');   // 12-22 AI 玩家試玩：回來看到叢林果 +0 不知道為什麼
  docked = null; save(); renderBridge();
}
// 每秒：飛的時候更新星圖和上面的倒數；到了就停靠
function flightTick() {
  if (!state.travel) return;
  if (G.landCheck(state, now())) {
    docked = state.docked; save();
    if (G.isOpen(state, 'out')) toast('到' + pName(docked) + '囉！按「外出」下去走走');
  }
  if (view === 'bridge') renderBridge(); else renderDock();
}
setInterval(flightTick, 1000);
let stationHint = null;
function goOut() {
  const p = PLANETS.find(q => q.id === docked);
  if (!p) { toast('還沒停靠星球耶，去控制台選一顆吧'); return; }
  showView('planet');
  closeStation();
  $('pinfo').classList.remove('show'); renderPlanet();
  // 12-16 GPT 試玩：每次都從最左邊開始，拿著零件看不到太空站 → 有印好還沒裝的零件就直接看太空站，其他時候停在上次看的地方
  const rp0 = G.repairState(state), home = p.id === G.STATION_HOME;   // 12-19 太空站、溫泉、空地只在叢林星
  if (home && G.lobbyDone(state) && Object.keys(rp0.parts).some(k => rp0.parts[k] && !rp0.fixed[k])) $('pscroll').scrollLeft = 9999;
  plEdges();
  renderSpots(); paintPAi();
  if (home && !G.lobbyDone(state) && !stationHint) {   // 第 8 段：還沒進過大廳 → 12-16 先讓玩家自己逛（點東西聊天，冷泉也改成點了才說），40 秒都沒點東西才提醒太空站
    stationHint = () => {};
    (async () => {
      if (!r9().look && !r9().cold) { storyBusy = true; await ST.wait(700); await ST.talk([['think', '（……先四處看看吧。）']]); r9().look = 1; save(); storyBusy = false; }
      lastSpotAt = Date.now();
      await ST.until(() => !$('lobby').hidden || view !== 'planet' || (Date.now() - lastSpotAt > 40000 && !storyBusy && !document.querySelector('.st-talk')), 500);
      if (view !== 'planet' || !$('lobby').hidden || G.lobbyDone(state)) { stationHint = null; return; }
      storyBusy = true; await ST.talk([['ai', '那座太空站……要不要過去看看？']]); storyBusy = false;
      $('pscroll').scrollTo({ left: 9999, behavior: 'smooth' });
      const stop = ST.coach($('station'), '點太空站，進去看看', 'above', false); stationHint = stop;
      await ST.until(() => !$('lobby').hidden || view !== 'planet'); stop(); stationHint = null;
    })();
  }
}
// 叢林星畫面：修理太空站流程（需求 C2a）
// ?fast＝時間縮成 1/30（溫溫第一次 1 分鐘 → 2 秒），測試時方便看完整流程
if (DEV && new URLSearchParams(location.search).has('fast')) { for (const k of ['first', 'again', 'play', 'charge']) G.REPAIR_T[k] /= 30; G.TIDE_T.wait /= 30; G.MOON_T.route /= 30; }   // 唱歌不縮，才看得到
const SVGNS = 'http://www.w3.org/2000/svg';
const pworld = document.querySelector('.pworld');
const rp = () => G.repairState(state);
const PART_ICON = {
  stand: '<svg viewBox="0 0 40 40"><path d="M8 34L20 8 32 34M12 26h16" fill="none" stroke="#7a68b0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 34L20 8 32 34M12 26h16" fill="none" stroke="#efeaff" stroke-width="1.6" stroke-linecap="round"/></svg>',
  glass: '<svg viewBox="0 0 40 40"><path d="M6 30a14 14 0 0 1 28 0z" fill="#d7ecff" stroke="#7a68b0" stroke-width="2.4" stroke-linejoin="round"/><path d="M12 24a9 9 0 0 1 7-7" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="10" cy="29" r="1.4" fill="#7a68b0"/><circle cx="30" cy="29" r="1.4" fill="#7a68b0"/></svg>',
  battery: '<svg viewBox="0 0 40 40"><rect x="9" y="8" width="22" height="28" rx="5" fill="#fff6d6" stroke="#a27f86" stroke-width="2.4"/><rect x="15" y="4" width="10" height="5" rx="2" fill="#a27f86"/><path d="M21 13l-5 9h5l-2 8 6-10h-5z" fill="#ffe59a" stroke="#b4874e" stroke-width="1.4" stroke-linejoin="round"/></svg>',
};
const FIXES = [
  { fix: 'panel', part: 'stand', name: '太陽能板', bad: '倒在地上', how: () => '設計室列印「' + G.PARTS.stand.name + '」' },
  { fix: 'dome', part: 'glass', name: '圓頂', bad: '破了一個洞', how: () => '設計室列印「' + G.PARTS.glass.name + '」' },
  { fix: 'battery', part: 'battery', name: '主電池', bad: '不見了', how: () => met() ? '用點心和歌聲引溫溫過來……' : '下落不明⋯' },
];
// 溫溫見過了沒（12-15：剛到星球時不在，修好太陽能板和圓頂後才在大廳窗外出現；舊存檔玩過茶杯的也算）
const needPeek = () => { const r = rp(); return !!(r.fixed.panel && r.fixed.dome && !r.fixed.battery && !met()); };
const met = () => !!(state.story.r9 && (state.story.r9.window || state.story.r9.teacup)) || rp().visits > 0;
const fixCount = () => FIXES.filter(f => rp().fixed[f.fix]).length;
let pcard = null;   // 小卡現在顯示什麼：'station'、'alien'、'slot:0' …；時間到會自己更新
function showCard(html, key) { pcard = key; $('pinfo').innerHTML = html; $('pinfo').classList.add('show'); }
function hideCard() { pcard = null; $('pinfo').classList.remove('show'); }
function stationCard() {
  const r = rp(), lv = G.chargeLevel(state, now());
  if (lv === 1) return openStation();
  if (lv != null) return showCard(`<b>充電中 ${Math.floor(lv * 5)}/5</b><small>燈會一格一格亮起來。</small>`, 'station');
  const rows = FIXES.map(f => {
    const done = r.fixed[f.fix], have = r.parts[f.part];
    const act = done ? '<span class="fx-ok">修好了</span>' : have ? `<button class="fx-btn" data-fix="${f.fix}">裝上</button>` : f.part !== 'battery' ? '<button class="fx-btn ghost" data-go="shop">去列印</button>' : '';
    return `<div class="fx-row${done ? ' done' : ''}"><i class="fx-ic">${PART_ICON[f.part]}</i><span><b>${f.name}</b><small>${done ? '' : have ? '零件有了' : f.bad + '：' + f.how()}</small></span>${act}</div>`;
  }).join('');
  showCard(`<b>廢棄太空站 · 修理 ${fixCount()}/${FIXES.length}</b>${rows}`, 'station');
}
$('pinfo').addEventListener('click', e => {
  e.stopPropagation();
  const fx = e.target.closest('[data-fix]'), go = e.target.closest('[data-go]'), put = e.target.closest('[data-put]'), take = e.target.closest('[data-take]'), sing = e.target.closest('[data-sing]');
  if (sing) { const b = tielBird(); if (!b) return; const r = G.bringSinger(state, b.uid, now()); if (!r.ok) return r.reason && toast(r.reason); save(); renderPlanet(); hideCard(); toast('玄鳳吹起口哨了……'); }
  if (fx) { const r = G.installPart(state, fx.dataset.fix, now()); if (!r.ok) return toast(r.reason); save(); renderPlanet(); toast(r.allDone ? '三樣都修好囉！開始充電' : '裝好囉！'); stationCard(); }
  if (go && go.dataset.go === 'furn') { hideCard(); shopTab = 'furn'; showView('shop'); }
  else if (go) { hideCard(); shopTab = 'part'; shopSel.part = rp().parts.stand || rp().fixed.panel ? 'glass' : 'stand'; showView('shop'); }
  if (put) { const id = put.dataset.id || 'teacup', r = G.placeOnSlot(state, +put.dataset.put, id, now()); if (!r.ok) return toast(r.reason);
   afterSeat(); hideCard(); toast(G.alienCaught(state) ? '放好囉！' : '放好囉！香味飄出去了……'); }
  if (take) { const r = G.clearSlot(state, +take.dataset.take, now()); if (!r.ok) return r.reason && toast(r.reason); afterSeat(); hideCard(); }
});
// 進過破大廳了沒（舊存檔：撿過東西、掃描過也算）
const stEntered = () => !!(state.story.stIn || G.lobbyDone(state) || (state.lobby && Object.keys(state.lobby).length));
$('station').onclick = async e => {
  e.stopPropagation();
  // 12-19 使用者：第一次進去之前（自由探索），每次點都先問要不要進去（進去劇情就往前了）；進去過就不問
  if (!stEntered()) {
    lastSpotAt = Date.now();
    if (storyBusy || document.querySelector('.st-talk')) return;   // 正在說話：不搶，也不跳過確認
    if (!spotsSeen().station && !(await spotTalk('station'))) return;   // 12-16 第一次點：先聊幾句
    storyBusy = true; const go = await ST.ask('船長，要進去了嗎？', ['進去', '先不要']).finally(() => { storyBusy = false; lastSpotAt = Date.now(); });
    if (go !== 0) return;
  }
  if (!G.lobbyDone(state)) { hideCard(); openLobby(); return; }   // 第 8 段：先進破大廳撿東西，撿完才掃描出修理清單
  if (needPeek()) { hideCard(); openLobby(); return; }   // 12-15：修好太陽能板和圓頂 → 進大廳看到窗外的溫溫
  if (G.chargeLevel(state, now()) === 1) { hideCard(); openStation(); return; }   // 第 10 段：通電後＝乾淨大廳（太空站房間）
  stationCard();
};
// ---------- 第 8 段：廢棄太空站的破大廳（新手劇情.md 28～30）----------
const LOBBY_AT = { feathers: [26, 62], moon: [52, 58], seed: [22, 80], blueprint: [66, 80] };   // 在畫面上的位置（%）
const LOBBY_ICON = Object.fromEntries([['feathers', 'feathers', 46], ['blueprint', 'plan', 50], ['moon', 'moon', 28], ['seed', 'seed', 42]].map(([k, f, w]) => [k, `<img src="art/lb-${f}.webp" alt="" width="${w}">`]));   // 12-30 GPT 圖
const LOBBY_SAY = {
  feathers: [['ai', '好多羽毛！收下了！']],
  blueprint: [['ai', '一張設計圖，「暖暖點心盤」？我先傳到設計室。']],
  moon: [['me', '等等，這管的顏色跟之前的不一樣。'], ['ai', '真的耶，比對結果也不一樣。這不是泰拉星的基因。'], ['ai', '灰銀色，像月光一樣……先叫它「月塵」好了。']],
  seed: [['ai', '是種子耶。船上還沒地方種，我先幫你收好。']],
};
let lobbyTalking = false;
document.addEventListener('click', e => { const g = e.target.closest && e.target.closest('.lb-peek'); if (g) g.classList.add('seen'); });   // 點了窗外的溫溫（stWindow 接著放大、牠跑掉）
const plEdges = edgeNav($('pscroll'), $('plEdgeL'), $('plEdgeR'));
const lbEdges = edgeNav($('lbScroll'), $('lbEdgeL'), $('lbEdgeR'));
const lbHome = () => { $('lbScroll').scrollLeft = 155; lbEdges(); };   // 大廳 700 寬：一進來先看中間
async function openLobby() {
  $('lobby').classList.remove('zoom');   // 上次看窗戶看到一半就離開
  $('lobby').hidden = false; lbHome(); renderLobby();
  if (!state.story.stIn) { state.story.stIn = 1; save(); }   // 進去過了：之後點太空站不再問
  if (state.lobby && Object.keys(state.lobby).length) return;
  lobbyTalking = true;
  await ST.talk([['me', '好暗……'], ['ai', '看地上這層灰……應該很久沒人來過了。'], ['ai', '有東西在發光，小心碎片喔。']]);
  lobbyTalking = false;
}
function renderLobby() {
  const box = $('lbItems'); box.innerHTML = '';
  for (const k of G.LOBBY_ITEMS) {
    if (state.lobby && state.lobby[k]) continue;
    const b = document.createElement('button'); b.className = 'lb-item'; b.dataset.k = k;
    const [x, y] = LOBBY_AT[k]; b.style.left = x + '%'; b.style.top = y + '%';
    b.innerHTML = LOBBY_ICON[k];
    b.onclick = () => pickLobbyItem(k, b);
    box.append(b);
  }
}
async function pickLobbyItem(k, b) {
  if (lobbyTalking) return;
  const r = G.pickLobby(state, k); if (!r.ok) return;
  save(); renderHud(); b.classList.add('got');
  if (k === 'feathers') toast(gotMsg('羽毛', G.LOBBY_FEATHERS, '撿到')); else if (k === 'seed') toast(gotMsg(G.seedName(), G.LOBBY_SEEDS, '撿到'));   // 12-23 劇情檢查 F08：數量交給提示，AI 不報數字
  lobbyTalking = true;
  await ST.talk(LOBBY_SAY[k]);
  if (r.all) {   // 撿完：AI 掃描整座太空站 → 修理清單
    if (!state.story.botHi) {   // 12-24 第二輪（第一輪 A7）：四位玩家都點了睡著的機器人沒反應 → 掃描前先看一眼角落
      state.story.botHi = 1; save();
      const sc = $('lbScroll'); sc.scrollTo({ left: sc.scrollWidth, behavior: 'smooth' }); await ST.wait(600);
      await ST.talk([['me', '角落那個……在睡覺？'], ['ai', '是機器人，在待機。有電了再叫醒它。']]);
    }
    await ST.talk([['ai', '交給我，我掃描一下整座太空站。']]);
    const lb = $('lobby'); lb.classList.add('scanning');
    await ST.wait(3300); lb.classList.remove('scanning');
    // 12-24 第二輪（小圓、小安）：四行條列像系統公告，耐心少的玩家直接跳過 → 一句一框，「不見了」單獨一框（三位都抓到這個鉤子）
    await ST.talk([['ai', '好了。房子本身還很堅固，修得好。'], ['ai', '太陽能板倒了，圓頂破了一個洞。'], ['ai', '還有……主電池，不見了。'], ['ai', '修好的話，鳥鳥可以住進來，你也多一個能去的地方。']]);
    G.scanStation(state); save();
    lb.hidden = true; renderPlanet(); stationCard();
    lobbyTalking = false;
    return;   // 12-15：先修太陽能板和圓頂（repairNudge 提醒），溫溫之後才出現
  }
  lobbyTalking = false;
}
// ---------- 第 10 段：乾淨大廳＝太空站房間（新手劇情.md 36～38）----------
// 住在太空站的鳥站在地上；小機器人管家走來走去，頭上偶爾載一隻；免費飼料、羽毛由小機器人撿
const sbEls = new Map();   // 鳥 uid → { btn, w, h }（不重畫，眨眼跳跳才不會一直從頭來）
// 12-16 太空站的鳥會換地方：地上、牆上的站棍、家具（飼料台碗邊會啄、羽毛箱邊、培養管頂）。只是畫面，不影響羽毛
// 地上的格子：6 排（%，以中間一個螢幕寬為 0～100；兩邊 -30～125 也能站），換成大廳座標 px；避開飼料台、充電座、右下「回船上」鈕
// 一開始先站中間那圈、再往兩邊（同一圈裡跳著站 ×7，鳥少也會散開）
const SB_FLOOR = (() => {
  const all = [60, 65, 70, 75, 80, 85].flatMap((y, r) => [-30, -13, 10, 27, 44, 61, 78, 101, 118].map(x => [x + (r % 2) * 7, y]))
    .filter(([x, y]) => !(y <= 60 && x > 100) && !(x > -26 && x < 16 && y <= 82) && !(y <= 65 && x >= 64 && x < 100) && !(y >= 80 && x >= 75 && x < 100) && !(y >= 75 && x > 85 && x < 100));
  const ring = [[], [], []]; for (const p of all) { const d = Math.abs(p[0] - 50); ring[d <= 36 ? 0 : d <= 60 ? 1 : 2].push(p); }
  return ring.flatMap(r => { const k = r.length % 7 ? 7 : 5; return r.map((_, i) => r[(i * k) % r.length]); }).map(([x, y]) => ({ k: 'floor', x: x * 3.9, y: y * 8.44 }));
})();
let sbSpots = null;   // 地上的格子＋大廳圖（genb3.cjs）裡的 .lb-spot（站棍、家具）
const sbAllSpots = () => sbSpots ??= [...SB_FLOOR, ...[...document.querySelectorAll('#lobby .lb-spot')].map(c => ({ k: c.dataset.k, x: +c.getAttribute('cx'), y: +c.getAttribute('cy') }))];
const sbAt = new Map();   // 鳥 uid → 站的點（sbAllSpots 的 index）
function sbPick(uid, first) {   // 一半地上、三成站棍、兩成家具；滿了就地上
  const S = sbAllSpots(), used = new Set([...sbAt].filter(([u]) => u !== uid).map(([, i]) => i));
  const free = k => S.map((_, i) => i).filter(i => !used.has(i) && (k === 'fur' ? !['floor', 'perch'].includes(S[i].k) : S[i].k === k));
  const r = Math.random(), k = r < .5 ? 'floor' : r < .8 ? 'perch' : 'fur';
  let c = free(k), fl = k === 'floor'; if (!c.length) { c = free('floor'); fl = true; }
  if (!c.length) return null;
  return fl && first ? c[0] : c[Math.floor(Math.random() * c.length)];
}
function sbPlace(e, s) {
  Object.assign(e.btn.style, { left: s.x - e.w * e.foot.x + 'px', top: s.y - e.h * e.foot.y + 'px', zIndex: Math.round(s.y / 8.44) });
  e.btn.classList.toggle('eat', s.k === 'eat');
}
// 大約每 10 秒挑一隻鳥飛到別的地方（看得到修好的大廳時才動；12-16 使用者：太頻繁會亂）
(function sbWander() {
  setTimeout(sbWander, 8000 + Math.random() * 4000);
  if ($('lobby').hidden || $('sbRoom').hidden || document.hidden) return;
  const us = [...sbAt.keys()].filter(u => sbEls.has(u)); if (!us.length) return;
  const u = us[Math.floor(Math.random() * us.length)], i = sbPick(u); if (i == null || i === sbAt.get(u)) return;
  const e = sbEls.get(u), from = sbAllSpots()[sbAt.get(u)], to = sbAllSpots()[i]; sbAt.set(u, i);
  e.sc.el.classList.toggle('face-r', to.x > from.x); e.sc.el.classList.add('flying'); e.btn.classList.add('flit'); sbPlace(e, to);   // 臉朝飛的方向
  clearTimeout(e.flyT); e.flyT = setTimeout(() => { e.btn.classList.remove('flit'); e.sc.el.classList.remove('flying'); }, 1350);
})();
const stationBirds = () => state.birds.filter(b => G.birdLoc(b) === 'station');
let sbSeatUid = null, cleanRunning = false;
// 牆裡的葉脈：每 3～5 秒挑一條藤，光沿著跑，到尾端葉子亮一下（跟船艙電路的光同一招）；只在修好的大廳、看得到時跑
function veinOnce(root) {
  const vines = root.querySelectorAll(".lb-vine"); if (!vines.length) return;
  const v = vines[Math.floor(Math.random() * vines.length)], stem = v.querySelector(".lb-stem"), len = stem.getTotalLength();
  const f = stem.cloneNode(); f.setAttribute("class", "lb-flow"); f.style.strokeDasharray = "22 " + (len + 40); stem.after(f);
  const dur = len * 8;
  f.animate([{ strokeDashoffset: 22 }, { strokeDashoffset: -len }], { duration: dur, easing: "ease-in" }).onfinish = () => f.remove();
  v.querySelectorAll(".lb-leaf").forEach((l, i) => setTimeout(() => { l.classList.add("lb-leaf-on"); setTimeout(() => l.classList.remove("lb-leaf-on"), 900); }, dur * .9 + i * 140));
}
(function veinLoop() { const r = document.querySelector("#lobby.clean:not([hidden]) .lb-veins"); if (r && !document.hidden) veinOnce(r); setTimeout(veinLoop, 3000 + Math.random() * 2000); })();
function openStation() {
  zoomOff();
  const lb = $('lobby'); if (lb.hidden || !lb.classList.contains('clean')) { lb.hidden = false; lbHome(); } lb.classList.add('clean'); $('lbItems').hidden = true; $('sbRoom').hidden = false;
  $('sbCard').hidden = true; $('sbPick').hidden = true;
  renderStation();
  if (!G.isOpen(state, 'station') && !cleanRunning) {   // 指引圈（storyBusy）收掉後再開始劇情
    cleanRunning = true;
    ST.until(() => !storyBusy).then(() => { storyBusy = true; return stClean(); }).finally(() => { storyBusy = false; cleanRunning = false; });
  }
}
function closeStation() {
  const lb = $('lobby'); if (!lb.classList.contains('clean')) return;
  lb.hidden = true; lb.classList.remove('clean'); $('lbItems').hidden = false; $('sbRoom').hidden = true;
}
$('sbOut').onclick = closeStation;
function botSay(text, ms = 1400) { const b = $('sbSay'); b.textContent = text; b.classList.add('show'); clearTimeout(b.t); b.t = setTimeout(() => b.classList.remove('show'), ms); }
async function sbBird(b) {
  let e = sbEls.get(b.uid); if (e) return e;
  const w = Math.round(62 * (G.SPECIES[b.species].size || 1));
  const [sc, f] = await Promise.all([makeShowcase(b.species, b.colors, w), flyFrames(b.species, w, b.colors).catch(() => null)]);
  if (f) sc.el.append(flyEl(f, w, b.species));   // 換地方時拍翅膀，跟船員名單同一招
  const btn = document.createElement('button'); btn.className = 'sb-b'; btn.setAttribute('aria-label', G.SPECIES[b.species].short);
  Object.assign(btn.style, { width: w + 'px', height: Math.round(sc.h) + 'px' });
  btn.append(sc.el); btn.onclick = e2 => { e2.stopPropagation(); sbBirdCard(b.uid); sc.hop(); };
  e = { btn, sc, w, h: sc.h, foot: sc.foot }; sbEls.set(b.uid, e); return e;
}
async function renderStation() {
  if ($('sbRoom').hidden) return;
  const live = stationBirds(), moving = state.birds.filter(b => b.move && b.move.to === 'station').length;
  $('sbN').innerHTML = SB_BIRD + '<b>' + live.length + '/' + G.STATION_CAP + '</b>' + (moving ? '<small>路上 ' + moving + '</small>' : '');
  const st = $('sbStash'), n = state.station.stash; st.hidden = !n; st.textContent = n;
  $('sbSend').hidden = !G.isOpen(state, 'station'); $('sbWalk').classList.toggle('sleep', !G.isOpen(state, 'station'));
  // 頭上載的鳥：每分鐘換一隻（只有 1 隻時也載，地上就空著）
  sbSeatUid = live.length ? live[Math.floor(now() / 60000) % live.length].uid : null;
  const box = $('sbBirds'), seat = $('sbSeat'), keep = new Set(live.map(b => b.uid));
  for (const [u, e] of sbEls) if (!keep.has(u)) { e.btn.remove(); sbEls.delete(u); sbAt.delete(u); }
  for (const b of live) {
    const e = await sbBird(b);
    if (b.uid === sbSeatUid) {   // 站在小機器人頭上：腳對齊頭頂
      sbAt.delete(b.uid); e.btn.classList.remove('eat');
      Object.assign(e.btn.style, { left: -e.w * e.foot.x + 'px', top: -e.h * e.foot.y + 'px', zIndex: '' });
      if (e.btn.parentElement !== seat) seat.append(e.btn);
      continue;
    }
    if (!sbAt.has(b.uid)) { const i = sbPick(b.uid, true); if (i == null) continue; sbAt.set(b.uid, i); }
    sbPlace(e, sbAllSpots()[sbAt.get(b.uid)]);
    if (e.btn.parentElement !== box) box.append(e.btn);
  }
}
const fmtMove = ms => ms <= 60000 ? '約 1 分鐘' : '約 ' + Math.ceil(ms / 60000) + ' 分鐘';
function sbBirdCard(u) {
  const b = state.birds.find(x => x.uid === u); if (!b) return;
  const c = $('sbCard'); c.hidden = false;
  c.innerHTML = `<b>${birdName(b)} ${G.SPECIES[b.species].short}</b><small>住在太空站。這裡有免費飼料，掉的羽毛小機器人會撿。</small>
    <div class="row"><button class="fx-btn" data-sb="home" data-u="${u}">接回太空船（${fmtMove(G.moveTime(state))}）</button><button class="fx-btn ghost" data-sb="close">關閉</button></div>`;
}
function sbBotCard() {
  const c = $('sbCard'); c.hidden = false; const n = state.station.stash, sd = state.station.seedStash || 0;   // 12-17 太空站的鳥偶爾撿到種子
  c.innerHTML = `<b>小管家</b><small>${n || sd ? '撿到的：' + [n && '羽毛×' + n, sd && G.seedName() + '×' + sd].filter(Boolean).join('、') : r9().storeroom && !G.isOpen(state, 'obs') ? '正在整理倉庫。鳥鳥掉的羽毛，它也會幫忙撿。' : '住在這裡的鳥鳥會掉羽毛，它會幫忙撿。'}</small>
    <div class="row">${n || sd ? '<button class="fx-btn" data-sb="take">領取</button>' : ''}<button class="fx-btn ghost" data-sb="close">關閉</button></div>
    <label><input type="checkbox" data-sb="auto"${state.station.auto ? ' checked' : ''}> 撿到就寄回太空船</label>`;
}
$('sbBot').onclick = e => { e.stopPropagation();
  if (!G.isOpen(state, 'station')) {   // 12-24 第二輪：睡著時點了沒反應（以為壞掉）
    if (lobbyTalking || storyBusy || document.querySelector('.st-talk')) return;
    if (state.story.botHi) return botSay('……zzz', 1200);
    state.story.botHi = 1; save(); lobbyTalking = true;
    ST.talk([['me', '角落那個……在睡覺？'], ['ai', '是機器人，在待機。有電了再叫醒它。']]).finally(() => lobbyTalking = false);
    return;
  }
  botSay(r9().storeroom && !G.isOpen(state, 'obs') ? '嗶嗶，整理中！' : '嗶♪', 1100); sbBotCard(); };
$('sbCard').addEventListener('click', e => {
  e.stopPropagation();
  const t = e.target.closest('[data-sb]'); if (!t) return;
  const k = t.dataset.sb;
  if (k === 'close') $('sbCard').hidden = true;
  if (k === 'take') { const r = G.collectStash(state, now()); if (!r.ok) return toast(r.reason); save(); renderHud(); renderStation(); toast('領到' + [r.feathers && '羽毛×' + r.feathers, r.seeds && G.seedName() + '×' + r.seeds].filter(Boolean).join('、') + '！'); sbBotCard(); }
  if (k === 'auto') { state.station.auto = t.checked; save(); toast(t.checked ? '小管家會把羽毛寄回船上囉' : '羽毛先放小管家這裡囉'); }
  if (k === 'home') { const r = G.moveBird(state, +t.dataset.u, 'ship', now()); if (!r.ok) return toast(r.reason); save(); $('sbCard').hidden = true; renderStation(); toast('小管家送牠回船囉！' + fmtMove(r.arriveAt - now()) + '後到'); }
});
$('sbSend').onclick = e => { e.stopPropagation(); $('sbCard').hidden = true; sbTo = 'station'; sbSel.clear(); openSbPick(); };
$('sbPickClose').onclick = () => { $('sbPick').hidden = true; sbSel.clear(); };
const SB_BIRD = '<svg viewBox="0 0 24 24"><circle cx="8" cy="9" r="4"/><ellipse cx="12" cy="15" rx="7" ry="5.5"/><path d="M3.5 9l-2.5 1 2.5 1z"/></svg>';   // 跟太空船上數鳥的圖案一樣
let sbTo = 'station';
const sbSel = new Set();   // 勾選的鳥（12-15 使用者：點鳥是勾選，按確認才送）
document.querySelectorAll('#sbDir button').forEach(k => k.onclick = () => { sbTo = k.dataset.to; sbSel.clear(); openSbPick(); });
// 運輸艙（12-15 獨立系統）：上面是運輸艙現在的狀態，下面選方向、勾鳥、確認送出
function podTrip() { return (state.pods.find(p => p.trip) || {}).trip; }
function podBirds() { return state.birds.filter(b => G.birdLoc(b) === 'pod'); }
const outV = uid => G.outdoorVisitors(state).find(v => v.birdUid === uid);
// 12-16 船員名單：名字下面加一個標籤：留在房間（玩家放的）、在戶外、運輸中……（自由的鳥在船上就不寫）
function locChip(b) {
  const at = G.birdLoc(b), t = at === 'moving' ? '運輸中' : at === 'pod' ? '在運輸艙' : at !== 'ship' ? '' : b.stay ? '留在房間' : outV(b.uid) ? '在戶外' : '';
  return t ? '<span class="bloc">' + t + '</span>' : '';
}
function podCard(b, cls) {
  const k = document.createElement('button'); k.className = 'sb-pk ' + cls; k.dataset.uid = b.uid;
  k.innerHTML = `<span class="pic"></span>${callName(b)}<em>\u00a0</em>`;   // 12-16 第二行＝在哪裡（家具換鳥寫家具名、運輸艙寫「在房間」），不寫花色；空的也留一行，卡片才一樣高
  birdPic(k.querySelector('.pic'), b.species, 64, b.colors);
  return k;
}
// 12-15 進度條：左＝出發的地方、右＝要去的地方（分頁不同就左右相反）；運輸艙沒在用時停在左邊；
// 運輸艙有 5 個座位圈，勾了哪隻就放哪隻；運送中照時間慢慢往右，到太空船等接就停在右邊
const POD_ICON = { station: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5.5"/><path d="M2 12h4M18 12h4M12 2v4M12 18v4" stroke-width="2.4" stroke-linecap="round"/><rect x="1" y="9" width="4" height="6" rx="1"/><rect x="19" y="9" width="4" height="6" rx="1"/></svg>',
  ship: '<svg viewBox="0 0 24 24"><path d="M12 2c4 3 5 8 4 13H8C7 10 8 5 12 2z"/><path d="M8 13l-3 5h4M16 13l3 5h-4"/><circle cx="12" cy="9" r="2" class="win"/></svg>' };
const PLACE = { station: '太空站', ship: '太空船' };
function podTrack(from, to, uids, p) {
  const end = (k, side) => `<span class="pt-end ${side}">${POD_ICON[k]}<b>${PLACE[k]}</b><i class="pt-n">${k === 'station' ? G.stationCount(state) + '/' + G.STATION_CAP : G.shipCount(state) + '/' + state.cabin}</i></span>`;   // 12-16 兩邊各寫有幾隻
  return `<div class="pod-track">${end(from, 'l')}<div class="pt-rail"><i class="pt-line"></i><div class="pt-pod" id="ptPod" style="--p:${p}">${Array.from({ length: G.POD_SEATS }, (_, i) => `<span class="seat" data-uid="${uids[i] ?? ''}"></span>`).join('')}</div></div>${end(to, 'r')}</div>`;
}
function fillSeats(uids) {   // 座位圈：有鳥就放鳥圖（載好前是黑影），沒有就空白
  const seats = document.querySelectorAll('#ptPod .seat');
  seats.forEach((el, i) => { const u = uids[i]; if (String(u ?? '') === el.dataset.uid && (u == null || el.firstChild)) return;
    el.dataset.uid = u ?? ''; el.innerHTML = ''; el.classList.toggle('on', u != null);
    const b = u != null && state.birds.find(x => x.uid === u); if (b) birdPic(el, b.species, 40, b.colors); });
}
const tripP = (tr, t) => { const d0 = tr.departAt ?? tr.arriveAt - G.moveTime(state); return Math.max(0, Math.min(1, (t - d0) / Math.max(1, tr.arriveAt - d0))); };
function renderPodStatus() {
  const box = $('sbPod'), trip = podTrip(), wait = podBirds(), t = now(); box.innerHTML = '';
  const from = trip ? (trip.to === 'station' ? 'ship' : 'station') : (sbTo === 'station' ? 'ship' : 'station'), to = trip ? trip.to : sbTo;
  const uids = trip ? (trip.arriveAt > t ? trip.birds : wait.map(b => b.uid)) : [...sbSel];
  box.insertAdjacentHTML('afterbegin', podTrack(from, to, uids, trip ? tripP(trip, t) : 0));
  const msg = document.createElement('div'); msg.className = 'pt-msg'; box.append(msg);
  fillSeats(uids);
  if (trip && trip.arriveAt > t) {
    msg.innerHTML = `<div class="st">飛行中<time id="sbPodLeft">${fmtClock(trip.arriveAt - t)}</time></div>`;
  } else if (wait.length) {
    msg.innerHTML = '<div class="st">運輸艙到太空船了</div><small>點鳥鳥接牠上船。</small>';
    const grid = document.createElement('div'); grid.className = 'sb-grid';
    for (const b of wait) { const k = podCard(b, 'board'); k.onclick = () => { const r = G.boardBird(state, b.uid); if (!r.ok) return toast(r.reason); save(); syncBirds(false); renderMonitor(); renderPodBtn(); toast(callName(b) + '上船囉！'); openSbPick(); }; grid.append(k); }
    msg.append(grid);
  } else msg.innerHTML = '<div class="st">空閒中</div>';
}
function openSbPick() {
  $('sbPick').hidden = false; renderPodStatus();
  const free = !!G.freePod(state); $('sbSendBox').hidden = !free; $('sbGo').hidden = !free;
  if (!free) return;
  document.querySelectorAll('#sbDir button').forEach(k => k.classList.toggle('on', k.dataset.to === sbTo));
  const toSt = sbTo === 'station', room = Math.min(G.POD_SEATS, G.podRoom(state, sbTo));   // 座位和目的地的空位，取少的
  $('sbPickTime').textContent = '飛行時間：' + Math.max(1, Math.ceil(G.moveTime(state) / 60000)) + ' 分鐘';   // 12-16 數量改寫在上面兩端
  const grid = $('sbGrid'); grid.innerHTML = '';
  const list = state.birds.filter(b => G.birdLoc(b) === (toSt ? 'ship' : 'station'));
  for (const uid of [...sbSel]) if (!list.some(b => b.uid === uid)) sbSel.delete(uid);
  const syncGo = () => { const n = sbSel.size; fillSeats([...sbSel]); $('sbGo').disabled = !n; $('sbGo').textContent = n ? '確認送出（' + n + ' 隻）' : '確認送出';
    for (const k of grid.querySelectorAll('.sb-pk')) k.classList.toggle('full', !k.classList.contains('sel') && n >= room); };
  if (!list.length) { grid.innerHTML = '<div class="dempty">' + (toSt ? '太空船上沒有可以送的鳥鳥' : '太空站還沒有鳥鳥') + '</div>'; syncGo(); return; }
  for (const b of [...list].reverse()) {
    const k = podCard(b, sbSel.has(b.uid) ? 'sel' : '');
    const where = toSt ? whereIs(b) : '', warn = toSt ? stayWarn(b) : '';   // 在房間、在戶外的會直接叫走
    if (where) { const em = k.querySelector('em'); em.textContent = warn ? '留在房間' : where; em.classList.toggle('seated', !!warn); }   // 12-28 玩家留在房間的：奶油黃
    k.onclick = () => {
      if (sbSel.has(b.uid)) sbSel.delete(b.uid);
      else if (sbSel.size >= room) return toast(room < G.POD_SEATS ? (toSt ? '太空站住滿了耶（' + G.STATION_CAP + ' 隻）' : '艙房住滿了耶') : '運輸艙一次載 ' + G.POD_SEATS + ' 隻喔');
      else { sbSel.add(b.uid); if (warn) toast(callName(b) + '一走，' + warn + '喔'); else if (outV(b.uid)) toast(callName(b) + '在外面玩，出發前會叫回來喔'); }
      k.classList.toggle('sel', sbSel.has(b.uid)); syncGo(); };
    grid.append(k);
  }
  syncGo();
}
$('sbGo').onclick = () => {
  const toSt = sbTo === 'station', go = state.birds.filter(b => sbSel.has(b.uid));
  const r = G.sendPod(state, go.map(b => b.uid), sbTo, now()); sbSel.clear();
  if (!r.ok) { toast(r.reason); return openSbPick(); }
  save(); $('sbPick').hidden = true; renderStation(); renderMonitor(); renderPodBtn();
  toast((go.length > 1 ? go.length + ' 隻' : G.SPECIES[go[0].species].short) + '出發囉！' + fmtMove(r.arriveAt - now()) + '後到' + (toSt ? '太空站' : '太空船'));
};
// 運輸艙（主畫面上飄在船外）：太空站開放後亮起來；在路上顯示倒數，到了等你接
function renderPodBtn() {
  renderHub();   // 12-28 倒數寫在主畫面運輸艙的名牌上
}
$('podBtn').onclick = () => { sbTo = 'station'; sbSel.clear(); openSbPick(); };
// 時間到：鳥到了、小機器人撿到羽毛
let sbSeatMin = 0;
setInterval(() => {
  const before = state.station.stash, f0 = state.feathers, arrived = G.simulateStation(state, now());
  const toSt = arrived.filter(b => b.loc === 'station'), toPod = arrived.filter(b => b.loc === 'pod');
  if (toSt.length) toast((toSt.length > 1 ? toSt.length + ' 隻' : G.SPECIES[toSt[0].species].short) + '到太空站囉！');
  if (toPod.length) notice('運輸艙回來囉！點這裡接鳥鳥', () => $('podBtn').click());
  renderPodBtn(); if (!$('sbPick').hidden) { if (arrived.length) openSbPick(); else if ($('sbPodLeft')) { const tr = podTrip(); if (tr) { $('sbPodLeft').textContent = fmtClock(Math.max(0, tr.arriveAt - now())); $('ptPod').style.setProperty('--p', tripP(tr, now())); } } }
  if (arrived.length) { syncBirds(false); renderMonitor(); }
  if (arrived.length || before !== state.station.stash || f0 !== state.feathers) { save(); renderHud(); renderStation(); }
  else if (Math.floor(now() / 60000) !== sbSeatMin) { sbSeatMin = Math.floor(now() / 60000); renderStation(); }
}, 1000);
// 第 10 段劇情：大廳變乾淨，角落的小機器人醒來，AI 跟它嗶嗶溝通 → 太空站管家
async function stClean() {
  $('sbWalk').classList.add('sleep');
  await ST.talk([['me', '哇，變得好亮。'], ['ai', '角落有一台機器人在待機，好像是管這座太空站的。我跟它連線看看。']]);
  await ST.talk([['ai', '嗶、嗶嗶。']]);
  botSay('……？', 1200); await ST.wait(1300);
  $('sbWalk').classList.remove('sleep'); botSay('嗶！', 1400); await ST.wait(1500);
  await ST.talk([['me', '你們在說什麼？'], ['ai', '它說很久沒有人來了。還有，它很喜歡乾淨。'], ['me', '你好呀，小管家。'], ['ai', '小管家說，鳥鳥可以搬來這裡住。'], ['ai', '飼料它準備，掉下來的羽毛它也會撿。']]);
  // 12-24 第二輪：叢林星之後的 2 小時沒有故事的問題 → 先埋「倉庫」，之後資料修復機、生長艙、觀測紀錄都是小管家整理倉庫翻出來的
  await ST.talk([['ai', '還有，倉庫裡堆著以前的人留下的東西。'], ['me', '以前的人……他們去哪裡了？'], ['ai', '小管家也不知道。它說會慢慢整理，整理好再拿給我們看。']]);
  r9().storeroom = 1; save();
  G.openStation(state, now()); save(); renderStation();
  await stSend();
}
// 12-16 使用者：教學別把正在家具上玩的鳥搶走。閒著＝在船上、玩家沒有把牠留在房間
const isIdle = b => G.birdLoc(b) === 'ship' && !b.stay;
const idleBirds = () => state.birds.filter(isIdle);
const idleCard = grid => [...grid.querySelectorAll('.sb-pk:not(:disabled):not(.no)')].find(k => { const b = state.birds.find(x => x.uid === +k.dataset.uid); return b && isIdle(b); });
// 送鳥到太空站的教學：船上至少 SEND_MIN 隻、而且有閒著的鳥才教；不然先請玩家回去孵，湊夠了 repairNudge 再叫回來（r9().sendLater）
const SEND_MIN = 4;
async function stSend() {
  const f = r9(), n = G.shipCount(state);
  if (n < SEND_MIN || !idleBirds().length) {
    f.sendLater = 1; save();
    await ST.talk(n < SEND_MIN ? [['me', '可是船上才這麼幾隻……搬走一隻，房間就冷清了。'], ['ai', '那先多孵幾隻，熱鬧一點再說吧！']]
      : [['me', '大家都在房間玩得正開心呢。'], ['ai', '那再孵一隻，請新朋友搬過來吧。']]);
    return;
  }
  f.sendLater = 0; save();
  await ST.talk([['ai', '要不要讓一隻鳥鳥搬過來看看？運輸艙可以送牠過來。']]);
  while (!G.stationCount(state)) {
    if ($('sbPick').hidden) await ST.guide($('sbSend'), '運輸艙', () => !$('sbPick').hidden || $('lobby').hidden, 'above');
    if ($('lobby').hidden) return;
    await ST.guide(() => idleCard($('sbGrid')), '選一隻', () => sbSel.size > 0 || G.stationCount(state) > 0 || $('sbPick').hidden, 'below', false);
    if (sbSel.size && !G.stationCount(state) && !$('sbPick').hidden) await ST.guide($('sbGo'), '確認送出', () => G.stationCount(state) > 0 || $('sbPick').hidden || !sbSel.size, 'above', false);
  }
  await ST.talk([['ai', '出發了，小管家會去接牠。到了之後，牠就住在這裡囉。']]);
}
// 12-24 第二輪 C（第一輪就排了，三位想看）：溫溫離開 → 把電池和種子推過來、回頭看一眼、游回溫泉（暫時用現有的圖做動畫，之後可換新圖）
async function wenwenLeave(at) {
  if (!at) return;
  const [x, y, w, h] = at, a = svgEl('image', { href: 'art/alien-spirit.webp', x, y, width: w, height: h, class: 'p-leave' });
  pLayer.append(a);
  const T = (dx, dy, sx = 1, op = 1) => ({ transform: `translate(${dx}px, ${dy}px) scaleX(${sx})`, opacity: op });
  const dx = 212 - (x + w / 2), dy = 548 - (y + h / 2), go = (k, o) => a.animate(k, o).finished.catch(() => {});
  await go([T(0, 0), T(-14, 6), T(0, 0)], { duration: 700, easing: 'ease-in-out' });   // 推過來
  await ST.wait(200);
  await go([T(0, 0), T(0, 0, -1), T(0, 0, -1), T(0, 0)], { duration: 1200 });   // 回頭看一眼
  await go([T(0, 0), T(dx * .6, dy * .6 - 34), T(dx, dy, 1, 0)], { duration: 1900, easing: 'ease-in' });   // 游回溫泉
  a.remove();
}
// 12-15 溫溫在溫泉：盤旋 40 秒 → 趴在石頭上午睡 30 秒，輪流（淡入淡出）
{ let napping = false; const napLoop = () => { napping = !napping; $('alien').classList.toggle('nap', napping); setTimeout(napLoop, napping ? 30000 : 40000); }; setTimeout(napLoop, 40000); }
// 點當地生物：名字、介紹；空地上沒有家具就提醒一下（12-31 沒家具牠不會來玩、不會留基因）
const lotsEmpty = pl => !G.landOf(state, pl).slots.some(Boolean);
function alienCard() { const pl = planetNow(), a = G.ALIENS[G.PLANETS[pl].alien]; showCard(`<b>${a.name}</b><small>${a.intro}${G.isOpen(state, 'outdoor') && lotsEmpty(pl) ? '<br>空地擺一件家具，牠就會過來玩。' : ''}</small>`, 'alien'); }
$('alien').onclick = e => { e.stopPropagation(); alienCard(); };
// 來家具旁邊玩的樣子（原點＝家具的中間、地上）：飄的在旁邊盤旋，走的站在旁邊地上。in＝怎麼過來。遇到前的溫溫另外畫（renderPlanet）
const ALIEN_ART = {
  wenwen: { src: 'spirit', w: 118, h: 82, fly: 1 },
  jelly: { src: 'jelly', w: 62, h: 66, fly: 1 },
  snowball: { src: 'snowball', w: 50, h: 49, in: [['translate(-150px, 0) rotate(-720deg)'], ['none']] },
  sasa: { src: 'sasa', w: 74, h: 84, in: [['translate(-150px, 0)'], ['translate(-100px, -34px)'], ['translate(-75px, 0)'], ['translate(-38px, -30px)'], ['none']] },
};
const ALIEN_SAY = {   // 來了、留下基因、沒留東西就走了（地上滿了）
  wenwen: ['溫溫跑來吃點心了！', '溫溫的芽上結了一顆種子……', ''],
  jelly: ['水母飄過來玩了！', '水母留下一顆亮亮的小泡泡……', '水母飄回潮池囉'],
  snowball: ['雪球滾過來玩了！', '雪球掉了一撮白白的絨毛……', '雪球滾回冰洞囉'],
  sasa: ['沙沙跑過來玩了！', '沙沙抖下一撮銀色的沙……', '沙沙跑回拱門囉'],
};
const visiting = pl => !!G.landOf(state, pl).visit;
for (const s of document.querySelectorAll('.pslot')) s.onclick = e => { e.stopPropagation(); slotCard(+s.dataset.slot); };
// 12-17 使用者：空地的「+」只在該放的時候出現。認識溫溫前都不出現；放點心盤教學起只有點心盤那一格（放好後別的也不出現）；戶外家具開放才三格都出現（12-28 每顆星球都有）
const teacupSlot = () => { const i = rp().slots.findIndex(x => x && x.id === 'teacup'); return i >= 0 ? i : 0; };
const slotShown = i => !G.landOf(state, planetNow()).slots[i] && (G.isOpen(state, 'outdoor') || (planetNow() === G.STATION_HOME && met() && i === teacupSlot()));
function renderSlots() { for (const el of document.querySelectorAll('.pslot')) { const i = +el.dataset.slot; el.classList.toggle('off', !slotShown(i)); el.setAttribute('transform', `translate(${slotXY(i)})`); } }
function slotCard(i) {
  const home = planetNow() === G.STATION_HOME, it = G.landOf(state, planetNow()).slots[i], caught = G.alienCaught(state) || !home, out = G.isOpen(state, 'outdoor');
  if (it && caught && out) { hideCard(); return openSeat({ out: true, id: i }); }   // 選鳥過來玩、收回家具
  if (it) { const r = rp(), sing = !caught && r.singer == null && tielBird();   // 12-15 第三版：點心盤旁請玄鳳唱歌；12-17 使用者：戶外開放前點心盤不能收回（溫溫的事還要用）
    const say = !caught ? (r.singer != null ? '香味和歌聲都飄出去了……' : '點心的香味飄出去了。再來點歌聲？') : out ? '溫溫和鳥鳥會來這裡玩。' : '溫溫偶爾會來玩。';
    return showCard(`<b>${G.FURNITURE[it.id].name}</b><small>${say}</small>${sing || out ? `<div class="fx-acts">${sing ? `<button class="fx-btn" data-sing="${i}">請玄鳳來唱歌</button>` : ''}${out ? `<button class="fx-btn ghost" data-take="${i}">收回</button>` : ''}</div>` : ''}`, 'slot:' + i); }
  if (!met()) return showCard('<b>空位</b><small>一塊平平的空地。</small>', 'slot:' + i);
  if (!out) { const n = G.spareFurniture(state, 'teacup');   // 溫溫的事結束前：只能放點心盤
    return showCard(`<b>空位</b><small>放熱熱的點心，溫溫也許會過來。</small><div class="fx-acts">${n > 0 ? `<button class="fx-btn" data-put="${i}" data-id="teacup">放暖暖點心盤（有 ${n} 件）</button>` : '<button class="fx-btn ghost" data-go="shop">去設計室印點心盤</button>'}</div>`, 'slot:' + i); }
  // 12-15 使用者：戶外什麼地上家具都能擺（掛牆的不行）
  const ids = Object.keys(G.FURNITURE).filter(id => G.outdoorOk(state, id) && ART[id] && G.spareFurniture(state, id) > 0);
  showCard(`<b>空位</b><small>${nobodyOut() || `擺鳥鳥喜歡的家具，會帶回更多${G.goodsName(planetNow())}`}。</small>${ids.length ? `<div class="tgrid">${ids.map(id => `<button class="tcard pick" data-put="${i}" data-id="${id}"><span class="n">${G.spareFurniture(state, id)}</span><div class="pic">${thumbOf(id, 64, 46)}</div><b>${G.FURNITURE[id].name}</b></button>`).join('')}</div>` : '<div class="fx-acts"><button class="fx-btn ghost" data-go="furn">去設計室印地上家具</button></div>'}`, 'slot:' + i);
}
// 畫面：空位上的家具、來玩的溫溫、掉的東西、太空站修好的部分
const pLayer = $('pLayer'), pDrops = $('pDrops');
// 12-15 戶外家具：跟房間用同一張圖、同一套站點，縮成遠景大小（點心盤在外面 112 寬＝房間的 0.56 倍）
function slotGeo(i) {
  const f = outItem(i), g = f && geo(f); if (!g || !g.A.img) return null;
  return { A: g.A, f, w: g.A.img.w * g.s * OUT_K, h: g.A.img.h * g.s * OUT_K, X: ix => g.X(ix) * OUT_K, Y: iy => g.Y(iy) * OUT_K };
}
function svgEl(tag, attrs) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }
let alienIn = null;   // 剛過來玩的那顆星球：畫的時候從旁邊進來（只這一次）
function renderPlanet() {
  renderSlots();
  const r = rp(), st = $('station'), lv = G.chargeLevel(state, now());
  for (const f of ['panel', 'dome', 'battery']) st.classList.toggle('fix-' + f, !!r.fixed[f]);
  // 12-23 劇情檢查 F17：充飽了、通電那一場還沒播＝窗還暗著；播的時候照演出（powerFx）一步一步亮
  const on = powerFx ? powerFx.lit : lv === 1 && !!((state.story.r9 || {}).power || state.story.named), warm = powerFx ? powerFx.warm : on;   // r9() 在後面才定義：開機第一次畫星球時還不能用
  st.classList.toggle('charging', lv != null && (lv < 1 || !on)); st.classList.toggle('powered', on);
  st.dataset.charge = lv == null ? 0 : Math.floor(lv * 5);
  const sing = powerFx ? powerFx.sing : on && G.singing(state, now());
  $('planet').classList.toggle('singing', sing);
  $('planet').classList.toggle('warm', warm);   // 12-15 第三版：通電＝暖氣管通了，溫泉重新冒蒸氣
  $('alien').classList.toggle('away', !!r.visit || sing || !met() || !warm);   // 12-15 使用者：通電前溫泉是冷的，溫溫不在溫泉裡
  $('fixPill').hidden = !r.scanned || (lv != null && lv < 1); $('fixPill').querySelector('b').textContent = lv === 1 ? '通電' : '修理 ' + fixCount() + '/' + FIXES.length;   // 12-20 充電中：倒數掛在手錶圖示下面，這顆先收起來
  const pl = planetNow(), L = G.landOf(state, pl), drops = L.drops, home = pl === G.STATION_HOME, visit = L.visit;   // 太空站只在叢林星；當地生物每顆都有（12-31）
  const sig = JSON.stringify([pl, L.slots, drops, visit && visit.slot, home && [r.visit && r.visit.slot, sing, r.singer, r.trapped, !!tielArt, trapState]]);   // drops 有特產的數量，變了會重畫；沒變就不重畫（重畫會讓跳跳動畫從頭來）
  if (sig === pLayer.dataset.sig) return; pLayer.dataset.sig = sig;
  pLayer.innerHTML = pDrops.innerHTML = '';
  L.slots.forEach((it, i) => {
    const g = slotGeo(i); if (!g) return;
    const im = svgEl('image', { href: g.A.src, x: g.X(0), y: g.Y(0), width: g.w, height: g.h, class: 'p-furn', role: 'button', 'data-uid': g.f.uid });
    if (g.A.pivot) im.style.transformOrigin = `${g.A.pivot[0] / g.A.img.w * 100}% ${g.A.pivot[1] / g.A.img.h * 100}%`;   // 會晃的家具：從掛勾晃
    im.onclick = e => { e.stopPropagation(); slotCard(i); };   // 12-15 走查：盤子的圖蓋住空位，點盤子也要打開小卡
    pLayer.append(im);
  });
  let aside = false;   // 最左邊那塊空地有生物來：AI 小鳥往旁邊讓一點，才不會疊在一起
  if (visit && G.alienMet(state, pl)) { const g = slotGeo(visit.slot), A = ALIEN_ART[G.PLANETS[pl].alien];   // 12-15 使用者：溫溫在家具旁邊盤旋（原本大小）；12-31 每顆星球的生物都會來
    if (g) { const cx = g.X(g.A.solid[0]) - (A.fly ? 40 : A.w * .36), by = g.Y(g.A.solid[3]) - (A.fly ? 22 : -4), a = svgEl('image', { href: `art/alien-${A.src}.webp`, x: cx - A.w / 2, y: by - A.h, width: A.w, height: A.h, class: 'p-alien' + (A.fly ? ' hover' : ''), role: 'button' }); aside = !home && Math.abs(cx - 268) < A.w / 2 + 26;
      a.onclick = e => { e.stopPropagation(); alienCard(); }; pLayer.append(a);
      if (alienIn === pl) a.animate(A.fly ? [{ transform: 'translate(-120px, -70px)', opacity: 0 }, { transform: 'none', opacity: 1 }] : A.in.map(([x], i) => ({ transform: x, opacity: i ? 1 : 0 })), { duration: 1500, easing: 'ease-out' }); } }
  // 12-16 籃子換成 GPT 畫的圖：drop＝籃子從上面掉下來蓋住、in＝蓋好了（溫溫在籃子裡，ai-art/75）、up＝籃子拿起來
  else if (visit && trapState === 'peek') { const [x, y] = SLOT_XY.jungle[visit.slot];   // 12-23 劇情檢查 F16：AI 說「牠歪著頭想了好久」時，籃子抬起一條縫，看得到溫溫歪著頭
    pLayer.append(svgEl('image', { href: 'art/alien-spirit.webp', x: x - 182, y: y - 72, width: 118, height: 82, class: 'p-peek' }), svgEl('image', { href: 'art/basket.webp', x: x - 165, y: y - 91, width: 140, height: 99, class: 'p-lift' })); }   // 12-23 小安 #12：原本整個抬高 54，溫溫整隻露出來 → 只掀起左邊一條縫，溫溫往左挪一點，從縫裡探出頭
  else if (visit && (trapState === 'in' || trapState === 'down')) { const [x, y] = SLOT_XY.jungle[visit.slot]; pLayer.append(svgEl('image', { href: 'art/wenwen-trapped.webp', x: x - 165, y: y - 91, width: 140, height: 107, class: 'p-trapped' + (trapState === 'down' ? ' down' : '') })); }
  else if (visit) { const [x, y] = SLOT_XY.jungle[visit.slot]; const a = svgEl('image', { href: 'art/alien-spirit.webp', x: x - 154, y: y - 79, width: 118, height: 82, class: 'p-alien' + (trapState ? ' shiver' : ''), role: 'button' });
    a.onclick = e => { e.stopPropagation(); if (!G.alienCaught(state) && !trapState) trapState = 'drop'; }; pLayer.append(a);
    if (trapState) pLayer.append(svgEl('image', { href: 'art/basket.webp', x: x - 165, y: y - 91, width: 140, height: 99, class: 'p-basket' + (trapState === 'up' ? ' up' : '') })); }
  const ai = $('pAi');   // 只在讓位的那一刻滑過去（不寫成 CSS transition：放大畫面時會慢半拍）
  if (ai.classList.contains('aside') !== aside) { const from = getComputedStyle(ai).translate; ai.classList.toggle('aside', aside); ai.animate([{ translate: from }, { translate: getComputedStyle(ai).translate }], { duration: 800, easing: 'ease-in-out' }); }
  // 點心盤旁唱歌的玄鳳（溫溫被歌聲引來）
  const singAt = home && r.singer != null && !r.trapped ? r.slots.findIndex(x => x && x.id === 'teacup') : -1;
  if (singAt >= 0 && tielArt) { const [x, y] = SLOT_XY.jungle[singAt]; pLayer.append(singerEl(x + 44, y + 4)); }
  if (home && sing && tielArt && tielBird()) { const d = document.getElementById('stDoorSpot'), bb = d && d.getBBox ? d.getBBox() : null; const m = d && d.parentNode.transform && d.parentNode.transform.baseVal.consolidate(); const x = (bb && bb.width ? bb.x : 640) + (m ? m.matrix.e : 0), y = (bb && bb.height ? bb.y + bb.height : 457) + (m ? m.matrix.f : 0); pLayer.append(singerEl(x + 52, y)); }
  if (home && sing) { const d = document.getElementById('stDoorSpot'), bb = d && d.getBBox ? d.getBBox() : null; const m = d && d.parentNode.transform && d.parentNode.transform.baseVal.consolidate(), ox = m ? m.matrix.e : 0, oy = m ? m.matrix.f : 0; const x = (bb && bb.width ? bb.x : 640) + ox, y = (bb && bb.height ? bb.y + bb.height : 457) + oy; pLayer.append(svgEl('image', { href: 'art/alien-spirit.webp', x: x - 100, y: y - 84, width: 118, height: 82, class: 'p-alien sing' })); }   // 12-15 使用者：原本大小（往左移，不擋門口唱歌的玄鳳）
  // 12-19 使用者：同一塊空地掉好幾個 → 疊起來：第一個完整，後面的疊在後面只露一點邊，最多 3 個，再多就加「⋯」；點一下整疊全部撿起來
  const DROP_DISC = '<circle r="25" fill="rgba(255,255,255,.92)" stroke="#7ff0dc" stroke-width="3"/>', DROP_RING = '<circle r="30" fill="none" stroke="#7ff0dc" stroke-width="2" opacity=".45"/>', DROP_PEEK = 10, DROP_SHOW = 3, DROP_TOP = ['battery', 'plan', 'gene', 'goods', 'feathers'];   // DROP_TOP：稀有的疊在最上面（12-31），不會被特產蓋住
  // 光環只畫最前面那個、放最底層（不壓到後面的圓）
  const bySlot = new Map(); drops.forEach((d, k) => bySlot.set(d.slot, [...(bySlot.get(d.slot) || []), k]));
  for (const [slot, ks] of bySlot) {
    const k = ks.reduce((a, b) => DROP_TOP.indexOf(drops[b].kind) < DROP_TOP.indexOf(drops[a].kind) ? b : a), d = drops[k], [x, y] = slotXY(slot), back = Math.min(ks.length, DROP_SHOW) - 1;
    const g = svgEl('g', { class: 'p-drop', 'data-k': k, 'data-n': ks.length, transform: `translate(${x + (slot < 0 ? 0 : 80)} ${y - 22})`, role: 'button' });   // 放在家具右邊的地上（家具頂上常有鳥）；slot -1＝還沒擺家具，堆在空曠的地上
    g.innerHTML = DROP_RING + Array.from({ length: back }, (_, i) => `<g transform="translate(${(back - i) * DROP_PEEK} 0)">${DROP_DISC}</g>`).join('') + DROP_DISC
      + (d.kind === 'gene' ? '<g transform="translate(-17 -34)">' + vialSVG(G.PLANETS[pl].gene, 34) + '</g>' : '<g transform="translate(-17 -17)">' + (d.kind === 'battery' ? PART_ICON.battery : d.kind === 'plan' ? PLAN_IC : d.kind === 'goods' ? matIcon(pl).replace(/ (width|height)="24"/g, '') : '<svg viewBox="0 0 40 40"><use href="#feather" width="40" height="40" fill="#b98ad8"/></svg>').replace('<svg', '<svg width="34" height="34"') + '</g>')
      + (ks.length > DROP_SHOW ? `<text class="p-drop-more" x="${back * DROP_PEEK + 36}" y="5">⋯</text>` : '');
    g.onclick = e => { e.stopPropagation();   // 12-19 使用者：點一下整疊全部撿起來（從後面撿，前面的編號才不會跑掉）
      const got = [...ks].reverse().map(i => G.collectPlanetDrop(state, i, pl)).filter(x => x.ok); if (!got.length) return; save(); renderPlanet();
      toast(got.length === 1 ? dropMsg(got[0]) : '全部撿起來囉！' + dropSum(got), got.some(x => x.plan && x.kind === 'goods') && birdPlanMsg()); renderHud(); if (pcard === 'station') stationCard(); };
    pDrops.append(g);
  }
}
// 12-31 損毀的設計圖：紙的四角破了、字糊了
const PLAN_NAME = '損毀的設計圖', planMsg = () => gotMsg(PLAN_NAME, 1) + '拿去實驗室修修看', birdPlanMsg = () => gotMsg(PLAN_NAME, 1) + '鳥鳥叼回來的';
const PLAN_IC = '<svg viewBox="0 0 40 40"><path d="M9 5h17l6 6v9l-3 3 3 3v9l-6-2-5 2-6-3-6 2V24l3-3-3-3z" fill="#e8f3ff" stroke="#5f6fb0" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 12h8M14 17h11" stroke="#8aa0dd" stroke-width="2" stroke-linecap="round"/><path d="M14 27l5-5 6 4" fill="none" stroke="#8aa0dd" stroke-width="2" stroke-linecap="round" stroke-dasharray="3 3"/></svg>';
// 星球地上撿東西的提示：一律「名稱×數量」（12-19 使用者）；主電池是劇情，照原本的句子
function dropMsg(res) { return res.kind === 'plan' ? planMsg() : res.kind === 'gene' ? gotMsg(geneLabel(G.PLANETS[planetNow()].gene), 1) + '回實驗室試試看' : res.kind === 'battery' ? '溫溫把藏起來的主電池送給你了！' : res.kind === 'goods' ? '撿到' + G.goodsName(planetNow()) + '×' + res.n + (res.seeds ? '、' + G.seedName(planetNow()) + '×' + res.seeds : '') + '！' : gotMsg('羽毛', res.n, '撿到'); }
function dropSum(list) {
  const cnt = (k, f = () => 1) => list.filter(r => r.kind === k).reduce((a, r) => a + f(r), 0);
  return [['主電池', cnt('battery')], [PLAN_NAME, cnt('plan')], [geneLabel(G.PLANETS[planetNow()].gene), cnt('gene')], [G.goodsName(planetNow()), cnt('goods', r => r.n)], [cnt('goods', r => r.seeds) && G.seedName(planetNow()), cnt('goods', r => r.seeds)], ['羽毛', cnt('feathers', r => r.n)]]
    .filter(([, n]) => n).map(([name, n]) => name + '×' + n).join('、');
}
// 12-19 使用者：教學時要把多餘的跳窗關掉 → 教學圈到東西時，開著、又不包含那個東西的跳窗，按它自己的關閉鈕關掉（孵化卡不關：要按「好」才會放鳥）
// 12-24 第二輪 bug 3：圈好之後才打開的跳窗（信箱），圈和提示浮在跳窗上 → 有跳窗蓋著、圈的東西又不在裡面，先藏起來
const POP_IDS = () => POPS.map(([id]) => $(id));
const popOpen = b => !b.hidden && (!b.classList.contains('veil') || b.classList.contains('show'));
const coveredBy = el => POP_IDS().some(b => popOpen(b) && !b.contains(el));
const POPS = [['photoView', 'pvClose'], ['pcView', 'pcClose'], ['mailPick', 'mailClose'], ['cargoPick', 'cargoClose'], ['tgtPick', 'tgtClose'], ['roomFood', 'rfClose'], ['sbPick', 'sbPickClose'],
    ['seatPick', 'seatCancel'], ['dexVeil', 'dexClose'], ['bookVeil', 'bookClose'], ['rosterVeil', 'rosterClose']];
function clearPops(el) {
  for (const [id, x] of POPS) {
    const b = $(id); if (!popOpen(b) || b.contains(el)) continue;
    b.querySelectorAll('.mem-view').forEach(v => v.remove());   // 手錶裡放大看的照片
    $(x).click();
  }
}
// 12-15 第三版：玄鳳（第二隻鳥）在星球上唱歌用的圖（像素鳥畫成圖片，放進 SVG）
let powerFx = null;   // 12-23 劇情檢查 F17：通電那一場的演出 { lit: 窗亮了, warm: 溫泉冒熱氣, sing: 溫溫在門口唱歌 }（只在記憶體，播完清掉）
let tielArt = null, tielArtFor = null, trapState = null;   // trapState：null／'drop'（籃子蓋下）／'in'（蓋好了）／'peek'（掀一條縫）／'down'（縫蓋回去）／'up'（拿起來）
if (DEV) window.__trap = { state: () => state, set: s => { trapState = s; renderPlanet(); } };   // 測試用：直接看籃子蓋下／蓋好／拿起來
const tielBird = () => state.birds.find(b => b.species === 'tiel');
const tielEgg = () => state.incubator && state.incubator.species === 'tiel';   // 還在培育機裡（孵好了但還沒按也算）
function singerEl(x, y) {
  const w = 56, h = w * tielArt.ratio, g = svgEl('g', {});
  g.append(svgEl('image', { href: tielArt.href, x: x - w * tielArt.foot.x, y: y - h * tielArt.foot.y, width: w, height: h, class: 'p-singer' }));
  for (const [dx, dy, c, t] of [[-6, -h - 4, '', '♪'], [12, -h + 6, ' b', '♫']]) { const n = svgEl('text', { x: x + dx, y: y + dy, class: 'p-note' + c }); n.textContent = t; g.append(n); }
  return g;
}
setInterval(() => { const b = tielBird(); if (!b || tielArtFor === b.uid) return; tielArtFor = b.uid;
  birdFrames('tiel', 88, b.colors).then(fr => { tielArt = { href: fr.open.toDataURL(), ratio: fr.ratio, foot: (BIRD_ART.tiel || {}).foot || { x: .5, y: .95 } }; renderPlanet(); }).catch(() => { tielArtFor = null; }); }, 1000);
// 陷阱的籃子（手畫：倒過來的竹籃）
function planetTick() {
  const before = G.chargeLevel(state, now()), ev = G.simulatePlanet(state, now());
  for (const e of ev) {
    if (view !== 'planet' || state.docked !== e.planet) continue;   // 12-23 小安 #6：人在別顆星球不講（留下的東西回來就看得到）
    const say = ALIEN_SAY[G.PLANETS[e.planet].alien], home = e.planet === G.STATION_HOME;
    if (e.type === 'came') { alienIn = e.planet; toast(G.alienMet(state, e.planet) ? say[0] : '草叢裡好像有東西……'); }
    if (e.type === 'left') toast(e.drop === 'gene' ? say[1] : e.drop === 'battery' ? '溫溫叼來一個東西……是主電池！' : home ? (G.chargeLevel(state, now()) === 1 ? '溫溫回去泡溫泉囉' : '溫溫鑽回草叢囉') : say[2],
      e.plan && G.ALIENS[G.PLANETS[e.planet].alien].name + '還留下一張破破的紙……');
  }
  const lv = G.chargeLevel(state, now());
  syncBirds(true);
  if (ev.length || lv != null || view === 'planet') { if (ev.length) save(); renderPlanet(); renderSnow(); renderDune(); alienIn = null;   // 雪球、沙沙來空地玩的時候，牠家就看不到牠（每次都對一次，離開很久再回來也不會錯）
    if (pcard === 'station' && lv != null) { if (lv === 1) hideCard(); else stationCard(); } }   // 12-15 走查：充飽時小卡開著會直接跳進大廳，通電台詞就被跳過
  if (before != null && before < 1 && lv === 1) { save(); if (view === 'planet') toast('充飽囉！太空站的燈亮了'); }
}
setInterval(planetTick, 500);
$('fixPill').onclick = e => { e.stopPropagation(); stationCard(); };
$('planet').addEventListener('click', hideCard);
renderPlanet();
$('outBtn').onclick = () => PLANETS.some(q => q.id === docked) ? hubIn('outBtn', goOut) : goOut();   // 沒停靠：goOut 只跳提示
$('hubPlanet').onclick = () => $('outBtn').click();
$('roomOut').onclick = () => docked ? pageFade(HUB_TINT.outBtn, goOut) : goOut();   // 12-29 使用者：房間直接外出，不用繞主畫面
$('planetIn').onclick = () => pageFade('#efeafd', () => showView('room'));
renderDock();


// ================= 開場劇情（12-13 使用者，新手劇情.md）=================
// 還沒輪到的系統不開放：選單格子暗著不能點、房間的按鈕不出現（state.open）
function applyGates() {
  const o = k => G.isOpen(state, k), gate = (el, k) => el && el.classList.toggle('gated', !o(k));
  phone.classList.toggle('no-nav', !o('lab'));   // 走到實驗室之前，小太空船不出現
  for (const [id, , k] of HUB) { const dark = !!k && !o(k); $(id).setAttribute('aria-disabled', dark); $(id).classList.toggle('dark', dark); }   // 主畫面：還沒開的地方暗著、寫「？」
  gate(document.querySelector('.top .pill'), 'feathers');
  gate(document.querySelector('.top .plus'), 'getFeathers');   // 取得羽毛：用途還沒定，先不開（12-30 跟艙房分開）
  for (const [id, k] of [['foodBtn', 'food'], ['editBtn', 'edit'], ['lightBtn', 'light'], ['lookBtn', 'look'], ['cabinBtn', 'roster'], ['roomOut', 'out'], ['planetIn', 'out']]) gate($(id), k);
  renderRoomTag();   // 換房間：第一次住滿、去看空艙房時開（stCabinFull）
  document.querySelector('.dtabs [data-tab="album"]').hidden = !o('roster');   // 相簿：可以拍照以後（12-28 從船員名單搬到圖鑑）
  $('monitor').classList.toggle('off', !o('roster'));   // 牆上螢幕：介紹船員之前是黑的（12-14 使用者）
  phone.classList.toggle('st-noai', !state.story.bird && !G.storyAt(state, 'lonely') && !aiShown);
  renderHub();
}
let aiShown = false;   // 劇情裡光點飄進來了沒
const ST = makeStory(phone, { avatar: svg => holoSvg(svg, curShape(), HOLO_COLORS[look.color], false), clear: el => clearPops(el), covered: coveredBy,
  route: el => !hub.contains(el) ? null : view !== 'hub' && hubAt(view) === el.id ? {} : nearBtn(el) ? { el: nearBtn(el), text: nearBtn(el).getAttribute('aria-label'), place: 'above' } : view !== 'hub' ? { el: $('homeBtn'), text: '回主畫面', place: 'below' } : hubMoving ? {} : null });   // 12-28 要去的地方都在主畫面上：先回主畫面，再點那個東西
const at = k => G.storyAt(state, k);
function nearBtn(el) { const b = view === 'room' && el.id === 'outBtn' ? $('roomOut') : view === 'planet' && el.id === 'navRoom' ? $('planetIn') : null; return b && b.getClientRects().length ? b : null; }   // 教學要指的地方，這一頁就有捷徑 → 直接指捷徑
const setStep = k => { state.story.step = k; save(); };
function openSys(...ks) { for (const k of ks) state.open[k] = 1; save(); applyGates(); }
const FEATHER_SVG = w => `<svg class="st-fall" width="${w}" height="${w}"><use href="#feather" width="${w}" height="${w}" fill="#fff"/></svg>`;

// 第 1 段：冷凍艙醒來。點畫面或拖著擦掉玻璃上的霜；擦掉約 1/3 才打開（12-14 使用者：點兩下就開了，沒有擦的感覺）
async function stCryo() {
  await ST.black(true, 0);
  phone.classList.add('st-dark');
  const c = document.createElement('div'); c.className = 'st-cryo';
  const cv = document.createElement('canvas'); cv.width = 390; cv.height = 844; c.append(cv); ST.layer.prepend(c);
  const x = cv.getContext('2d', { willReadFrequently: true });
  x.fillStyle = 'rgba(214,230,255,.97)'; x.fillRect(0, 0, 390, 844);
  for (let i = 0; i < 520; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * .6})`; x.beginPath(); x.arc(Math.random() * 390, Math.random() * 844, 2 + Math.random() * 10, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 1.3;
  for (let i = 0; i < 70; i++) { const cx = Math.random() * 390, cy = Math.random() * 844, L = 6 + Math.random() * 14; x.beginPath();
    for (let a = 0; a < 3; a++) { const t = a * Math.PI / 3; x.moveTo(cx - Math.cos(t) * L, cy - Math.sin(t) * L); x.lineTo(cx + Math.cos(t) * L, cy + Math.sin(t) * L); } x.stroke(); }
  await ST.black(false, 1800);
  const stop = ST.hint('手指在玻璃上擦一擦，把霜擦掉');
  await wipeAway(c, cv, x, 46, .33);
  stop();
  // 12-15 使用者：霜後面是天花板（不是房間）→ 擦夠了剩下的霜淡掉一半（還霧霧的），讓人看清楚天花板、燈和角落的攝影機一下
  cv.style.transition = 'opacity 1s'; cv.style.opacity = 0;   // 12-15 使用者：剩下的霜也要跟擦掉的一樣乾淨
  await ST.wait(2200);
  // 12-15 使用者：擦完（外面還霧霧的）→ 三格漫畫 → 回到房間問「有人在嗎？」；原本的「好冷／這裡是哪裡」和滑動教學刪掉
  await ST.talk([['me', '這裡是哪裡……'], ['me', '好冷！']]);   // 12-17 使用者：擦完霜、漫畫之前加回這兩句
  await stComic(c);   // 12-15 使用者：不要黑幕，漫畫頁直接淡入蓋上天花板
  setStep('meet');
}
// 開場漫畫：一頁三格，點一下出現下一格；第三格之後再點一下回到遊戲（12-15 GPT 畫，出圖單-開場漫畫.md）
// 1 爬出冷凍艙（俯瞰、不畫嘴）／2 走廊往前走、手放嘴邊、左右張望（背後）／3 抬頭看到門牌（門上方攝影機視角）
const COMIC = ['art/41-comic-pod.webp', 'art/42-comic-hall.webp', 'art/43-comic-plate.webp'];
async function stComic(under) {
  const pg = document.createElement('div'); pg.className = 'cm-page';
  pg.innerHTML = COMIC.map(s => `<div class="cm-cell"><img src="${s}" alt=""></div>`).join('') + '<i class="cm-more">▼</i>';
  const cells = [...pg.querySelectorAll('.cm-cell')];
  // 12-16 GPT 試玩：紙先淡入、第一格晚 0.8 秒才出來 → 中間一整片米白，以為壞掉。改成第一格跟著紙一起淡入
  pg.style.opacity = 0; ST.layer.append(pg); await ST.wait(30); pg.style.transition = 'opacity .8s'; pg.style.opacity = 1; cells[0].classList.add('in');   // 淡入蓋上天花板
  // 12-15 使用者：三格每隔 1.5 秒自動淡入，玩家只要點一下關掉整頁；還沒出完就點 → 先一次全部出來，再點才關
  let skip = false; pg.addEventListener('click', () => { skip = true; }, { once: true });
  const nap = ms => new Promise(ok => { const t0 = Date.now(), id = setInterval(() => { if (skip || Date.now() - t0 >= ms) { clearInterval(id); ok(); } }, 50); });
  await ST.wait(800); under?.remove(); await nap(700);   // 第一格已經在了：跟其他格一樣隔 1.5 秒才出下一格
  for (const cell of cells.slice(1)) { if (skip) break; cell.classList.add('in'); await nap(1500); }   // 12-15 手機試：1 秒太快、2 秒太慢 → 1.5 秒
  cells.forEach(c => c.classList.add('in')); pg.classList.add('done');
  await new Promise(ok => setTimeout(() => pg.addEventListener('click', ok, { once: true }), 300));   // 剛全部出來時避免同一下就關掉
  await ST.black(true, 800); pg.remove();
}
// 第 2 段：左右滑動看看四周 → 一顆像素光點飄過來，是船上的 AI
async function stMeet() {
  phone.classList.add('st-dark');
  if (ST.layer.querySelector('.st-black')) await ST.black(false, 900);   // 漫畫看完回到房間
  await ST.talk([['me', '有人在嗎？']]);   // 12-15 使用者：喊完再左右看
  const stop = ST.hint('左右滑動，看看四周');
  let moved = 0, last = scroller.scrollLeft;
  const on = () => { moved += Math.abs(scroller.scrollLeft - last); last = scroller.scrollLeft; };
  scroller.addEventListener('scroll', on, { passive: true });
  await ST.until(() => moved > 160);
  scroller.removeEventListener('scroll', on); stop();
  await ST.wait(700);
  // 12-16 使用者：滑完 → 先聽到 AI 的聲音（光點還沒出現，點了才往下）→ 光點才飄到畫面中間
  await ST.talk([['ai', '船長！你醒了。']]);
  const v = holoView(); HB.x = v.r + 80; HB.y = 180; aiShown = true; applyGates();
  awakeUntil = performance.now() + 60000;
  flyTo({ x: (v.l + v.r) / 2, y: 330 }, 'hover');
  await ST.wait(2000);
  // 12-14 使用者：AI 知道船上只有主角一個人、知道主角一直在冷凍艙睡覺；它是電腦，知道時間
  // 12-15 第三版：熱情的少年 AI，叫主角「船長」；主角是失憶的科學家
  await ST.talk([['me', '「船長」？'], ['ai', '我看看，心跳正常、體溫有點低、袖口有冰塊。', null, { fx: scanBeam }], ['ai', '正常退冰狀態，不要緊。\n你記得自己是誰嗎？'], ['me', '當然，我是……'], ['me', '我是誰？'], ['ai', '健康報告補一行：失憶狀態。'], ['me', '那你又是誰？'], ['ai', '我是雨燕號太空艦的主電腦，簡單說，就是 AI。'], ['me', '所以我在太空船上……我為什麼會在船上？'], ['ai', '這個嘛……你的船員資料，只剩一行讀得到。'], ['ai', '「職業：科學家」。其他的都損毀了。'], ['me', '……呃。'], ['ai', '沒關係，我們正在宇宙漂流，時間多的是。'], ['ai', '相信你會在結束漂流前想起來！'], ['me', '這句話一點都沒有安慰到我。']]);
  setStep('lonely');
}
// 第 3 段：孤單，主角低頭 → 光點變成像素小鳥，停到肩膀上蹭蹭 → 想摸摸牠，手指穿過去 → AI 帶主角去實驗室
async function stLonely() {
  // 12-15 使用者：從上一段接著來時光點已經在畫面上，不要重新定位（會看起來跳一下）；只有重新整理後從這段開始才把它放到畫面中間
  const resumed = !aiShown;
  phone.classList.add('st-dark'); aiShown = true; applyGates();
  if (resumed) { const v = holoView(); HB.x = v.r + 60; HB.y = 300; flyTo({ x: (v.l + v.r) / 2, y: 330 }, 'hover'); }   // 重新整理後：從右邊飛進來
  await ST.talk([['me', '船上還有其他人嗎？'], ['ai', '沒有。從我醒來到現在，只偵測到你一個人的心跳。'], ['me', '這樣啊。']]);
  phone.classList.add('st-down'); await ST.wait(1400);
  awakeUntil = performance.now() + 60000;
  await ST.talk([['think', '（好安靜。安靜到聽得見自己的呼吸聲。）'], ['ai', '等我一下。']]);
  morphing = true;
  for (const k of [.2, .45, .7, .9]) { setMorph(k); await ST.wait(420); }
  morphing = false; state.story.bird = 1; save();
  await ST.wait(700);
  // 飛到主角肩膀上（第一人稱：畫面左下角一隻大大的投影小鳥）。之後想改成漫畫格（12-14 使用者）
  const sh = document.createElement('div'); sh.className = 'st-shoulder';
  sh.innerHTML = '<svg></svg><i class="st-heart">♥</i>'; holoSvg(sh.querySelector('svg'), curShape(), HOLO_COLORS[look.color], false);
  phone.classList.add('st-noai'); aiShown = false; ST.layer.append(sh);
  sh.animate([{ transform: 'translate(170px,-260px) scale(.35)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.3,.7,.4,1)' });
  await ST.wait(1600);
  await ST.talk([['ai', '現在你不是一個人了。'], ['me', '……哈哈，謝謝你。']]);
  // 12-23 劇情檢查 F05：玩家自己伸手摸摸看（別處不鎖）→ 手指穿過去：小鳥一下變透明，像素散開再聚回來
  sh.classList.add('tap');
  await new Promise(ok => { const stop = ST.coach(sh.querySelector('svg'), '摸摸看', 'above', false); sh.addEventListener('click', () => { stop(); ok(); }, { once: true }); });
  sh.classList.remove('tap'); sh.classList.add('st-ghost');
  await pixelScatter(sh.querySelector('svg'));
  await ST.talk([['think', '（……手指穿過去了。）'], ['me', '可惜摸不到你。']]);
  sh.classList.remove('st-ghost');
  await ST.talk([['ai', '某種意義上，你現在就在我肚子裡面。'], ['me', '這句話聽起來有點可怕。'], ['ai', '……那我收回。'], ['ai', '不過，摸得到的小鳥嘛……'], ['me', '嗯？'], ['ai', '走，我帶你去一個地方。']]);
  sh.remove(); aiShown = true; phone.classList.remove('st-noai');
  setStep('lab');
}
// 12-23 劇情檢查 F04：AI 說「我看看」時，一條掃描光從畫面上方掃到下方（跟太空站大廳的掃描同一種光）
function scanBeam() { const b = document.createElement('div'); b.className = 'st-beam'; ST.layer.append(b); setTimeout(() => b.remove(), 900); }
// F05：投影小鳥的像素散開再聚回來（手指穿過去）
function pixelScatter(svg, ms = 600) {
  return Promise.all([...svg.querySelectorAll('rect')].map(r => { const a = Math.random() * 6.283, d = 1 + Math.random() * 2.5;
    return r.animate([{ translate: '0 0' }, { translate: `${(Math.cos(a) * d).toFixed(2)}px ${(Math.sin(a) * d).toFixed(2)}px`, opacity: .3, offset: .45 }, { translate: '0 0' }], { duration: ms, easing: 'ease-in-out' }).finished; }));
}
// 12-16 GPT 試玩：翻倉庫只有晃一下，看不出有沒有進展 → 每點一下在倉庫上冒一句主角的心聲
function bankPop(el, text) { const r = el.getBoundingClientRect(); popAt('st-pop', text, r.left + r.width / 2, r.top + r.height * .45, 1600); }
// 在畫面某一點（螢幕座標）冒出一個小東西，過一下自己消失
function popAt(cls, text, x, y, ms) {
  const P = phone.getBoundingClientRect(), k = P.width / 390;
  const p = document.createElement('div'); p.className = cls; p.textContent = text;
  p.style.top = (y - P.top) / k + 'px'; ST.layer.append(p);
  const half = p.offsetWidth / 2 + 8; p.style.left = Math.min(390 - half, Math.max(half, (x - P.left) / k)) + 'px';   // 靠邊的東西：字不要超出畫面
  setTimeout(() => p.remove(), ms);
}
// 第 4 段：AI 帶路到實驗室，示意翻倉庫 → 找到翠羽
async function stLab() {
  await ST.black(true, 700);
  phone.classList.remove('st-down', 'st-dark');
  HB.x = SILL.x; HB.y = SILL.y; HB.mode = 'perch';
  openSys('lab'); showView('lab');
  await ST.black(false, 900);
  await ST.talk([['ai', '到了，這裡是實驗室。'], ['ai', '鏘鏘！不管放進什麼基因，都只會孵出鳥類的神奇機器！'], ['ai', '（……廣義上的鳥類。）'], ['me', '那個「廣義」和括號是什麼意思？！'], ['ai', '(^_<)'], ['ai', '基因倉庫的紀錄是空的，不過櫃子裡還沒找過。我們翻翻看？']]);
  if (!state.genes.green) {
    const bank = document.querySelector('.bank'); let n = 0;
    const stop = ST.coach(bank, '翻翻看倉庫（點幾下）');
    await new Promise(ok => { bank.onclick = () => { bank.classList.remove('st-shake'); void bank.offsetWidth; bank.classList.add('st-shake'); setTimeout(() => bank.classList.remove('st-shake'), 450); if (++n >= 3) { bank.onclick = null; ok(); } else bankPop(bank, n === 1 ? '……空的。' : '裡面好像卡著什麼？'); }; });
    stop();
    state.genes.green = -1; save(); renderLab();
    await ST.talk([['me', '嗯？這裡有一管……\n寫著「翠羽」。'], ['ai', '比對完成：來自泰拉星的基因。\n說明書上寫只要放進機器，就能孵出真正的小鳥。'], ['me', '真的小鳥？摸得到的那種？'], ['ai', '摸得到的那種。\n不是投影，也不是一整艘船。'], ['me', '……廣義上的鳥類？'], ['ai', '你先放進去試試看嘛！']]);
  }
  setStep('egg');
}
// 第 4 段（續）：兩管翠羽 → 第一顆蛋（10 秒）→ 孵出原色虎皮
async function stEgg() {
  if (view !== 'lab') showView('lab');
  if (!state.incubator && !state.birds.length) {
    // 12-17 GPT 試玩：一管翠羽卻能放兩次 → 放第一管時主角發現倉庫裡還有一管（翠羽用不完，只講翠羽）
    await ST.guide(() => $('genes').querySelector('.gene'), '點翠羽，放進上面的格子', () => mix[0] || mix[1] || state.incubator);
    if (!(mix[0] && mix[1]) && !state.incubator) {
      await ST.talk([['me', '我拿起來了……\n咦，裡面怎麼還有一管？'], ['me', '魔術盒子？'], ['ai', '翠羽好像會自己再長出一管……\n原理我也不知道。'], ['ai', '總之，再放一管進去吧！']]);
      await ST.guide(() => $('genes').querySelector('.gene'), '再點一次翠羽', () => (mix[0] && mix[1]) || state.incubator);
    }
    await ST.guide($('labGo'), '按「融合」', () => state.incubator);
    await ST.talk([['ai', '太好了，培養液狀態良好，看來不用等太久。'], ['me', '那就一起等牠吧。']]);
  }
  if (state.incubator) {
    const free = ST.lockAll();   // 等蛋的時候先不讓玩家跑掉
    await ST.until(() => G.eggReady(state, now()));
    free();
    if (view !== 'lab') showView('lab');
    await ST.guide($('labGo'), '蛋好了！按「孵化」', () => !state.incubator);
  }
  // 孵化卡片要等鳥的圖畫好才打開（手機上要一兩秒）：先等它出現，再等玩家按「放進房間」
  await Promise.race([ST.until(() => $('veil').classList.contains('show')), ST.wait(8000)]);
  if ($('veil').classList.contains('show')) await ST.guide($('hatchOk'), '', () => !$('veil').classList.contains('show'));
  if (view !== 'room') showView('room');
  setStep('palms');
}
// 第 4 段（續）：回到房間，小鳥停在雙手掌心 → 問 AI 這是什麼鳥 → 圖鑑開放
let palEl = null;
// 12-16 使用者：程式畫的大手換成插圖——天花板攝影機看下來，主角捧著小虎皮、AI 小鳥繞著飛（第一隻一定是原色虎皮，跟圖一樣）
// 畫法跟開場漫畫同一種格子（.cm-cell）；這張之後也會出現在手冊的「航行紀錄」
async function showPalms() {
  if (view !== 'room') showView('room');
  const pal = document.createElement('div'); pal.className = 'st-palms';
  pal.innerHTML = '<div class="cm-cell tall"><img src="art/72-palms-topdown.webp" alt=""></div>'; ST.layer.append(pal);
  await ST.wait(30); pal.querySelector('.cm-cell').classList.add('in');
  return pal;
}
async function stPalms() {
  palEl = await showPalms();
  await ST.wait(1200);
  await ST.talk([['me', '好小……好可愛……'], ['ai', '看吧，是正常的小鳥。我就說嘛。'], ['me', '你剛剛明明自己說了「廣義」。'], ['ai', '這是什麼鳥呢——我查到了！虎皮鸚鵡，老家在泰拉星，跟翠羽同一個地方。'], ['me', '泰拉星……在哪裡？'], ['ai', '很遠很遠的地方。資料我先記下來，之後給你看！']]);
  // 12-23 劇情檢查 F06：剛剛摸不到 AI，這裡摸得到小鳥 → 玩家自己摸一下（圈插圖裡的小鳥），小鳥蓬一下毛、冒一個 ♪，主角才幫牠取名
  const cell = palEl.querySelector('.cm-cell'), spot = document.createElement('button'); spot.className = 'st-palm-spot'; spot.setAttribute('aria-label', '小鳥'); cell.append(spot);
  await new Promise(ok => { const stop = ST.coach(spot, '摸摸牠', 'above', false); spot.onclick = () => { stop(); ok(); }; });
  spot.classList.add('puff'); spot.insertAdjacentHTML('beforeend', '<i class="st-palm-note">♪</i>');
  await ST.wait(1000); spot.remove();
  await ST.talk([['me', '毛茸茸的……就叫你「小毛球」好了。'], ['ai', '……就這樣決定了？'], ['me', '很可愛啊。']]);
  setStep('print');   // 12-15 使用者：圖鑑改到等第 2 顆蛋的時候才開（stDex）
}
// 第 5 段：沒有地方給牠休息 → 抖下羽毛 → 靈光一閃 → AI 帶去設計室印棚架
async function stPrint() {
  if (!palEl) palEl = await showPalms();
  await ST.talk([['think', '（可是，這裡沒有地方給小毛球休息。）']]);
  palEl.querySelector('.cm-cell').classList.add('shake');   // 小虎皮抖一抖
  for (const [l, d] of [[150, 0], [210, 400], [180, 800]]) { const f = document.createElement('div'); f.innerHTML = FEATHER_SVG(26); const s = f.firstChild; s.style.left = l + 'px'; s.style.top = '420px'; s.style.animationDelay = d + 'ms'; palEl.append(s); }
  await ST.wait(1200);
  await ST.talk([['me', '啊，牠抖掉了一些羽毛。']]);
  const bulb = document.createElement('div'); bulb.className = 'st-idea'; bulb.textContent = '💡'; ST.layer.append(bulb);
  await ST.wait(900);
  await ST.talk([['me', '等等，用這個好像可以做點什麼。船上有工具嗎？'], ['ai', '有喔，設計室有一台 3D 列印機。'], ['ai', '而且是我最得意的設備之一。走，我帶你去。']]);
  bulb.remove(); palEl.remove(); palEl = null;
  if (!G.isOpen(state, 'feathers')) { state.feathers += G.FURNITURE.perch.price; openSys('feathers', 'shop'); renderHud(); }
  if (!(state.owned.perch > 0)) {
    await ST.guide($('navShop'), '去設計室', () => view === 'shop');
    shopTab = 'furn'; shopSel.furn = 'perch'; renderShop();
    // 12-24 第二輪：條列像說明書（小圓跳過）→ 一句一框、AI 自己的口氣
    await ST.talk([['ai', '這台我超級熟的！放羽毛進去，它就印得出來。'], ['ai', '先印個浮空棚架，給小毛球當窩吧。'], ['me', '好喔，我的小毛球就靠你了。']]);
    // 列印要按兩下（第一下變「確定列印？」）：兩步都圈出按鈕
    while (!(state.owned.perch > 0)) {
      await ST.guide(() => $('padBuy').querySelector('.buy'), '按這裡列印', () => armed === 'f:perch' || state.owned.perch > 0, 'below');
      if (!(state.owned.perch > 0)) await ST.guide(() => $('padBuy').querySelector('.buy'), '再按一次，確定列印', () => state.owned.perch > 0 || armed !== 'f:perch', 'below');
    }
  }
  setStep('place');
}
async function stPlace() {
  openSys('edit');
  if (!state.room.furniture.length) {
    await ST.talk([['me', '哇，印得很不錯耶，你真的蠻厲害的。走，我們拿去房間放。']]);
    while (!state.room.furniture.length) {
      if (view !== 'room') await ST.guide($('navRoom'), '回房間', () => view === 'room');
      if (!arranging) await ST.guide($('editBtn'), '擺設', () => arranging || view !== 'room');
      if (!arranging) continue;
      const card = () => $('trayGrid').querySelector('.tcard');
      const stopArrow = ST.dragHint(card, [250, 230]);   // 拖曳示意箭頭（12-14 使用者）
      await ST.guide(card, '按住棚架，拖到牆上', () => state.room.furniture.length > 0 || !arranging, 'above', false);
      stopArrow();
    }
    await ST.guide($('arrDone'), '放好了，按完成', () => !arranging, 'below');
  }
  setStep('seat');
}
// 第 5 段（續）12-15 分配制：點棚架 → 把小虎皮放上去（數值規劃-分配制.md）
async function stSeat() {
  const b = state.birds[0], f = state.room.furniture[0];
  if (b && f && !G.seatOf(state, b.uid)) {
    await ST.talk([['me', '棚架放好了。小毛球，上去試試？'], ['ai', '小毛球一定會喜歡的！']]);   // 12-17 使用者：這時只有一隻小毛球，不能問「想讓誰先上去玩」
    while (!G.seatOf(state, b.uid)) {
      if (view !== 'room') await ST.guide($('navRoom'), '回房間', () => view === 'room');
      if ($('seatPick').hidden) { showInRoom(elOf(f.uid)); holoLeave(f); await ST.wait(400); await ST.guide(() => elOf(f.uid), '點棚架', () => !$('seatPick').hidden || G.seatOf(state, b.uid)); holoLeave(null); }
      if (!$('seatPick').hidden && !seatDraft.includes(b.uid)) await ST.guide(() => $('seatGrid').querySelector('.sb-pk:not(.no)'), '選' + callName(b), () => seatDraft.includes(b.uid) || $('seatPick').hidden, 'below');
      if (!$('seatPick').hidden && seatDraft.includes(b.uid)) await ST.guide($('seatClose'), '按「完成」', () => $('seatPick').hidden, 'above');
    }
    showInRoom(elOf(f.uid));
    await ST.wait(1200);
    // 12-17 使用者：教學要提到可以長按帶鳥（不用要求玩家做）
    await ST.talk([['ai', '你看你看，牠站上去了。'], ['me', '牠好像很喜歡。'], ['ai', '當然，那可是我們一起做的。'],
      ['think', '（手指輕輕按著牠……）'], ['me', '牠跳到我手指上了！'], ['ai', '牠肯跟你走耶。\n按著牠，想帶去哪個位子都行。']]);
  }
  setStep('visit');
}
// 第 5 段（續）：坐在家具上的鳥會把羽毛存在家具上 → 第一次牠開心抖一抖，馬上有一小堆 → 點起來收；之後開放食物（小米穗，加成）
async function stVisit() {
  const f = state.room.furniture[0];
  if (f && !G.isOpen(state, 'food')) {
    if (view !== 'room') await ST.guide($('navRoom'), '回房間', () => view === 'room');
    if (!state.drops.length) { state.drops.push({ uid: state.nextUid++, furnitureUid: f.uid, spot: 0, feathers: 3, at: now() }); save(); renderDrops(); }
    for (const b of birdEls.values()) if (b.p.fuid === f.uid) { flash(b.el, 'hop', 640); dipShelf(b, 480); }
    await ST.wait(700);
    await ST.talk([['me', '又掉羽毛了。'], ['ai', '牠玩得很開心嘛，羽毛都玩掉了。'], ['ai', '掉下來的羽毛會留在家具上，我們常來收吧！']]);
    if (state.drops.length) await ST.guide(() => showInRoom($('drops').querySelector('.fdrop:not(.gone)')), '點羽毛收起來', () => !state.drops.length);
    openSys('food'); G.giftMillet(state); save();   // 12-17 使用者：小米穗不能買，這裡送 3 根
    await ST.talk([['ai', '對了，倉庫裡還有一些小米穗。牠們很喜歡喔，有得吃，就玩得更起勁。\n（不放也沒關係啦。）']]);   // 12-23 劇情檢查 F09：AI 不報數字，數量交給提示
    toast(gotMsg(G.matName('millet'), G.TUTORIAL_MILLET));
  }
  setStep('second');
}
// 第 5 段（續）：放好家具後，再去實驗室孵第 2 隻（12-14 使用者：教學不要斷掉）。這次基因自己選，孵比較久 → 趁等的時候逛逛
// 12-16 使用者：初期孵得快要有理由 → 培育機裡剩下的高濃度培養液（頂端的黃燈）
// 12-16 使用者：AI 是跟主角聊天，不是對玩家講規則 → 不講幾格、幾分鐘
const BOOST_TALK = [['me', '咦，培育機上面亮著一排黃燈。'], ['ai', '那是剩下的高濃度培養液！可以讓培育的速度加快。'], ['ai', '趁燈還亮著，多試試不同基因組合吧！']];
async function stSecond() {
  if (!state.incubator && state.birds.length < 2) {
    // 12-17 GPT 試玩：剛站上去就說牠寂寞太突然 → 先讓小虎皮叫兩聲、轉頭看旁邊，等不到回應
    if (view === 'room') await Promise.race([ST.until(() => [...birdEls.values()].some(x => x.ratio)), ST.wait(4000)]);   // 重新整理後鳥的圖要一兩秒才畫好
    const tb = view === 'room' && [...birdEls.values()].find(x => x.ratio && !x.el.classList.contains('sleep'));
    if (tb) {
      showInRoom(tb.el); await ST.wait(500);
      flash(tb.el, 'hop', 640); chirp(tb, '啾！'); await ST.wait(1300);
      chirp(tb, '啾啾？'); await ST.wait(1300);
      tb.el.classList.toggle('face-r'); await ST.wait(1800); tb.el.classList.toggle('face-r'); await ST.wait(600);
    }
    await ST.talk([['me', '……牠在等誰回牠嗎？'], ['ai', '不知道耶。'], ['ai', '……要不要幫牠找個伴？'], ['me', '好啊，再孵一隻吧。']]);
    await ST.guide($('navLab'), '去實驗室', () => view === 'lab');
    if (!state.genes.crest) {
      state.genes.crest = -1; state.genes.peach = -1; save(); renderLab();
      await ST.talk([['ai', '而且倉庫我掃描了一遍，深處又找到兩種基因，「冠羽」和「蜜桃」。厲害吧？'], ['ai', '資料上說，兩管「冠羽」會孵出很會吹口哨的鳥。我好想聽聽看。'], ['me', '你是自己想聽才推薦的吧。'], ['ai', '……本機是根據資料提出建議的。'], ['ai', '（好啦，我真的很想聽。）'], ['me', '好好好，冠羽、冠羽。']]);
    }
    // 12-15 第三版：這一隻固定是玄鳳（之後要請牠唱歌引溫溫）。只圈冠羽，放錯就清掉重來
    const crest = () => [...$('genes').querySelectorAll('.gene')].find(b => b.textContent.includes(G.GENES.crest.name));
    while (!state.incubator) {
      if (view !== 'lab') await ST.guide($('navLab'), '去實驗室', () => view === 'lab');
      if (!(mix[0] === 'crest' && mix[1] === 'crest')) { mix[0] = mix[1] = null; renderLab(); await ST.guide(crest, '點兩下冠羽', () => (mix[0] === 'crest' && mix[1] === 'crest') || view !== 'lab'); }
      if (mix[0] === 'crest' && mix[1] === 'crest') await ST.guide($('labGo'), '按「融合」', () => state.incubator || view !== 'lab' || !(mix[0] === 'crest' && mix[1] === 'crest'));
    }
    await ST.talk(state.incubator && state.incubator.boost ? BOOST_TALK : [['ai', '這次比較久，要等一下下。']]);
  }
  setStep('dex');
}
// 12-15 使用者：等第 2 顆蛋有點久 → 這時開放圖鑑、帶玩家去看；離開圖鑑就遇到亂流（stQuake）
async function stDex() {
  openSys('dex');
  storyBusy = true;   // 12-24：蛋好了可以先孵 → 玄鳳的招呼（hiTiel）要等圖鑑這兩句說完，不然兩個對話框疊在一起
  if (view !== 'dex') {
    const fb = state.birds.reduce((a, b) => a && a.uid < b.uid ? a : b, null);   // 12-23 小安 #5：第一隻虎皮已經叫小毛球了
    // 12-24 新小圓（阿哲也遇過）：等蛋時把手機放下，回來蛋已經孵好，教學還說「趁等的時候」、把孵化鈕擋住，按了沒反應 → 放棄
    // → 蛋好了就換句話、不擋（先孵也可以，圈和提示留著）；擋著的時候蛋孵好了，也改成不擋
    const done = () => G.eggReady(state, now());
    await ST.talk([['ai', `${done() ? '對了' : '趁等的時候'}，給你看個好東西：「圖鑑」！${fb ? callName(fb) : '虎皮'}的資料我已經寫進去了。`]]);
    while (view !== 'dex') {
      const lock = !done();
      await ST.guide($('navDex'), '看看圖鑑', () => view === 'dex' || (lock && done()), undefined, lock);
    }
  }
  await ST.wait(1200);
  await ST.talk([['ai', '資料還不夠充足，等之後鳥鳥變多，我肯定可以研究出更多東西。']]);
  storyBusy = false;
  await ST.until(() => view !== 'dex');
  setStep('quake');
}
// 亂流：船晃好幾下 → 被附近星球的引力拉住 → 控制台 → 前往（星球名字資料毀損，通電後才知道叫叢林星）
// 12-16 使用者（GPT 試玩：亂流太早）：自己玩 3 種事或 3 分鐘才晃
// 12-17 使用者：不要等玄鳳孵出來才開始算（亂流後到星球還要等 1 分鐘，等兩次）→ 冠羽放進培育機、看完圖鑑就開始算，做滿 3 種就晃；
// 玄鳳之後孵出來再打招呼（hiTiel），牆上螢幕在自由時間介紹（storyFree）
// 等不及的人：點還沒開的控制台就提早晃（quakeEarly）。舊存檔停在 free、控制台沒開的直接晃（soon）
let quakeEarly = false;
document.addEventListener('pointerup', e => { if (state.story.step === 'quake' && !G.isOpen(state, 'bridge') && e.target.closest && e.target.closest('#navBridge')) quakeEarly = true; }, true);
const quiet = () => !storyBusy && !tielHi && !document.querySelector('.st-talk, .st-tip') && !$('veil').classList.contains('show');
const uiOpen = () => arranging || $('rosterVeil').classList.contains('show') || !!document.querySelector('.sb-pick:not([hidden])');   // 擺設、名單、跳窗開著：不在中途晃
async function stQuake(soon) {
  if (G.isOpen(state, 'bridge')) { setStep('free'); return; }
  const q = state.story.qk || (state.story.qk = { k: {} });
  if (!soon) {
    if (!q.t0) { q.t0 = now(); save(); }
    // 12-17 使用者手機：蛋孵好了不知道要去按 → 孵好 20 秒還沒按，AI 提醒一次、帶去實驗室
    const nag = () => !q.egg && tielEgg() && now() - state.incubator.readyAt > 20 * 1000 && quiet() && view !== 'lab';
    const met = () => quakeEarly || ((Object.keys(q.k).length >= 3 || now() - q.t0 >= 3 * G.MIN) && quiet() && !uiOpen());
    // 12-24 第二輪 A3：亂流前的空檔沒有一句話（小圓放下手機 3 小時）→ 1 分鐘時先輕晃一下、控制台閃一下
    const pre = () => !q.pre && now() - q.t0 >= G.MIN && quiet() && !uiOpen();
    while (!met()) {
      await ST.until(() => met() || nag() || pre(), 500);
      if (met()) break;
      if (pre()) {
        q.pre = 1; save(); storyBusy = true;
        phone.classList.remove('st-quake'); void phone.offsetWidth; phone.classList.add('st-quake'); flash($(view === 'hub' ? 'navBridge' : 'homeBtn'), 'ping', 2500);
        await ST.wait(900); phone.classList.remove('st-quake');
        await ST.talk([['think', '（……剛剛，船是不是晃了一下？）']]);
        storyBusy = false; continue;
      }
      q.egg = 1; save(); storyBusy = true;
      await ST.talk([['ai', '培育機那邊有動靜……\n蛋好像孵好了！']]);
      await ST.guide($('navLab'), '去實驗室', () => view === 'lab');
      storyBusy = false;
    }
  }
  storyBusy = true;
  await ST.wait(600);
  const shake = () => { phone.classList.remove('st-quake'); void phone.offsetWidth; phone.classList.add('st-quake'); };
  shake(); await ST.wait(800); shake(); await ST.wait(700);
  await ST.talk([['me', '哇、哇、哇！'], ['ai', '遇到亂流了，船長抓好！']]);
  shake(); await ST.wait(800); phone.classList.remove('st-quake');
  await ST.talk([['ai', '欸欸，附近有顆星球在拉我們！'], ['ai', '很近，一下就到。過去停好，就不會晃了！'], ['me', '……你是不是有點興奮？'], ['ai', '是新星球耶，誰不興奮？走，我帶你去控制台看看！']]);
  openSys('bridge');
  await ST.guide($('navBridge'), '控制台', () => view === 'bridge');
  mapSel = 'jungle'; renderBridge();
  await ST.talk([['ai', '發亮的那顆，就是拉住我們的星球。'], ['ai', '名字是……讀不到，這筆資料壞掉了。'], ['me', '你的資料庫是不是很多地方都壞掉了？'], ['ai', '……本機拒絕回答。'], ['ai', '（……好啦，是壞了不少。）']]);
  await ST.guide(() => $('goBtn'), '按「前往」', () => state.travel || state.docked, 'above');
  await ST.talk([['ai', '出發囉。很快就到，你先去看看鳥鳥吧，到了我叫你。']]);
  storyBusy = false; setStep('free');
}
// 第 6 段：自己玩。第 2 隻鳥 → 船員名單；第 3 隻鳥 → AI 想換造型（開關燈在第一次天黑，見 applyLight）
// 第 7 段：第 2 隻鳥、名單說完以後 → AI 偵測到附近有星球 → 駕駛室（控制台）亮燈 → 慢慢飛 1 分鐘 → 到了開放外出
let storyBusy = false;
// 12-16 使用者：玄鳳孵出來 AI 沒表示，可是牠之前很期待 → 第一隻玄鳳孵出來，等畫面上沒有別的劇情就說幾句
let tielHi = false;
function hiTiel() {
  if (!tielHi || storyBusy || document.querySelector('.st-talk, .st-tip') || $('veil').classList.contains('show')) return false;
  tielHi = false; storyBusy = true;
  // 12-24 第二輪 bug 1：講到玄鳳時房間裡看不到牠（剛孵的鳥只在名單裡）→ 先飛到棚架上；「歪頭」那句頭真的歪一下
  const t = tielBird(), r = t && view === 'room' ? G.hopIn(state, t.uid, now(), roomNo) : { ok: false };
  if (r.ok && !r.already) { save(); syncBirds(true); }
  const tilt = () => { const b = t && birdOf(t.uid); if (b) flash(b.el, 'tilt', 1100); };
  ST.wait(r.ok && !r.already ? 900 : 0)
    .then(() => ST.talk([['ai', '孵出來了！是玄鳳！'], ['me', '頭上的毛翹翹的。'], ['ai', '那個……可以吹首歌來聽聽嗎？'], ['think', '（玄鳳歪頭看了 AI 一眼，完全沒有要唱的意思。）', null, { fx: tilt }], ['ai', '……好吧，下次。']]))
    .then(() => storyBusy = false);
  return true;
}
// 潮汐星的劇情：在星球上、沒開著手錶或跳窗才播（大潮是時間到就來，12-19 測試：手錶開著時大潮劇情疊在上面）
const planetFree = () => $('lobby').hidden && !document.querySelector('.veil.show, .sb-pick:not([hidden]), .mem-find');
function storyFree() {
  if (hiTiel()) return;
  if (!at('free') || storyBusy || shutOn || booting) return;   // 在看沒整理的艙房：別的事等一下
  const say = (k, lines) => { storyBusy = true; openSys(k); ST.talk(lines).then(() => storyBusy = false); };
  if (state.birds.length >= 2 && !G.isOpen(state, 'roster') && view === 'room' && !arranging) {   // 12-16 使用者：回房間才教，圈螢幕（不然不知道從哪裡點）
    storyBusy = true; openSys('roster');
    ST.talk([['ai', '鳥鳥變多了，大家的資料，我整理在牆上的螢幕裡。']])
      .then(e => { const r = $('monitor').getBoundingClientRect(); if (e && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) openRoster(); })   // 12-16 GPT 試玩：講到螢幕時就點螢幕 → 直接打開，不用再點一次
      .then(() => ST.guide($('monitor'), '點螢幕看看', () => $('rosterVeil').classList.contains('show') || view !== 'room', 'below'))
      .finally(() => storyBusy = false);
  }
  else if (!G.isOpen(state, 'bridge') && view === 'room' && !arranging) { storyBusy = true; stQuake(true).finally(() => storyBusy = false); }
  else if (state.docked && !G.isOpen(state, 'out')) { storyBusy = true; stArrive().finally(() => storyBusy = false); }
  else if (state.birds.length >= 3 && view === 'room' && !G.isOpen(state, 'look')) { lookAskAt = performance.now(); say('look', [['ai', '欸，我也想換個樣子試試看。'], ['ai', '點我，幫我挑個造型吧！']]); }
  else if (view === 'lab' && G.isOpen(state, 'station') && !G.isOpen(state, 'study') && (state.story.gotGoods || state.goods.jungle > 0) && labIdle()) { storyBusy = true; stStudy().finally(() => storyBusy = false); }   // 12-19：拿到叢林果之後才開
  else if (view === 'lab' && G.isOpen(state, 'study') && !G.isOpen(state, 'plant') && G.studiedAny(state) && labIdle()) { storyBusy = true; stPlant().finally(() => storyBusy = false); }
  else if (view === 'lab' && G.isOpen(state, 'obs') && !state.story.obsSel && labIdle()) { storyBusy = true; stObsLab().finally(() => storyBusy = false); }
  else if (G.recordDone(state, 'tide') && !state.story.tideTold && (view === 'lab' || view === 'room') && labIdle()) { storyBusy = true; stCoords('tide').finally(() => storyBusy = false); }   // 只看修好了沒（12-19 之前就去過潮汐星的不算）
  else if (view === 'planet' && state.docked === 'tide' && planetFree() && !tide().arrived) { storyBusy = true; stTideArrive().finally(() => storyBusy = false); }
  else if (view === 'planet' && state.docked === 'tide' && planetFree() && G.bigTide(state, now()) && !tide().lit) { storyBusy = true; stBigTide().finally(() => storyBusy = false); }
  else if (view === 'lab' && G.isOpen(state, 'obs2') && !tide().obsSel && labIdle()) { storyBusy = true; stObsLab2().finally(() => storyBusy = false); }
  else if (G.recordDone(state, 'snow') && !state.story.snowTold && (view === 'lab' || view === 'room') && labIdle()) { storyBusy = true; stCoords('snow').finally(() => storyBusy = false); }
  else if (view === 'planet' && state.docked === 'snow' && planetFree() && !snow().arrived) { storyBusy = true; stSnowArrive().finally(() => storyBusy = false); }
  else if (view === 'planet' && state.docked === 'snow' && planetFree() && outBirds().length && !snow().ball) { storyBusy = true; stSnowball().finally(() => storyBusy = false); }
  else if (view === 'lab' && G.isOpen(state, 'obs3') && !snow().obsSel && labIdle()) { storyBusy = true; stObsLab3().finally(() => storyBusy = false); }
  else if (G.recordDone(state, 'four') && !state.story.fourTold && (view === 'lab' || view === 'room') && labIdle()) { storyBusy = true; stCoordsFour().finally(() => storyBusy = false); }
  // 12-19 小樣：月塵星（第四顆星球提案.md 第 45～49 段）
  else if (G.routeReady(state, now()) && view === 'room' && !arranging && labIdle()) { storyBusy = true; stRoute().finally(() => storyBusy = false); }
  else if (view === 'lab' && G.isOpen(state, 'route') && !moon().obsSel && labIdle()) { storyBusy = true; stRouteLab().finally(() => storyBusy = false); }
  else if (G.recordDone(state, 'dune') && !state.story.duneTold && (view === 'lab' || view === 'room') && labIdle()) { storyBusy = true; stCoords('dune').finally(() => storyBusy = false); }
  else if (view === 'planet' && state.docked === 'dune' && planetFree() && !moon().arrived) { storyBusy = true; stDuneArrive().finally(() => storyBusy = false); }
  else if (view === 'planet' && state.docked === 'dune' && planetFree() && moon().dome && !moon().sasa && outBirds().some(G.isMoonBird)) { storyBusy = true; stSasa().finally(() => storyBusy = false); }
  else if (view === 'planet' && !$('lobby').hidden && firstPlant() && G.isOpen(state, 'plant') && !G.isOpen(state, 'obs')) { storyBusy = true; stObs().finally(() => storyBusy = false); }
  // 12-24 第二輪（小說家新A8）：第一隻鳥搬到太空站 → 溫溫跑來看（叢林星這段的溫度；拿到觀測紀錄前才講）
  else if (!r9().stHi && !G.isOpen(state, 'obs') && (view === 'room' || (view === 'planet' && planetFree())) && labIdle() && state.birds.some(b => G.birdLoc(b) === 'station')) {
    const b = state.birds.find(x => G.birdLoc(x) === 'station'); r9().stHi = 1; save(); storyBusy = true;
    ST.talk([['ai', `${callName(b)}到太空站囉！`], ['ai', '小管家說……溫溫跑到門口，一直盯著牠看。']]).finally(() => storyBusy = false);
  }
  else if (view === 'lab' && labMode === 'hatch' && snow().arrived && !state.story.labFood && labIdle()) { storyBusy = true; stFoodSlot().finally(() => storyBusy = false); }   // 12-23 劇情檢查 F33：抵達雪晶星的劇情演過才改造（原本一停靠、人在實驗室就先演）
  else if (view === 'lab' && labMode === 'hatch' && !state.incubator && G.cabinFull(state) && !state.story.cabinTold && labIdle()) { storyBusy = true; stCabinFull().finally(() => storyBusy = false); }
  else if (state.story.cabinLater && !G.cabinFull(state)) { state.story.cabinLater = 0; save(); }   // 自己整理好了，或送幾隻去太空站了
  else if (state.story.cabinLater && G.canClean(state, G.nextRoom(state)) && ['hub', 'room', 'lab'].includes(view) && !arranging && labIdle()) { storyBusy = true; stTidy({ later: true }).finally(() => storyBusy = false); }
  else if (state.rooms.length && !state.story.roomsTold && view === 'room' && !arranging && labIdle()) { storyBusy = true; stRooms().finally(() => storyBusy = false); }   // 原本就能住 12 隻的玩家：A-02、A-03 已經整理好了，說一次
  else if (state.boostUntil && now() >= state.boostUntil && !state.story.boostOut && view === 'lab' && labIdle()) { state.story.boostOut = 1; save(); storyBusy = true; ST.talk([['me', '黃燈……全暗了。'], ['ai', '高濃度培養液用完啦。之後的蛋，就讓牠們慢慢長吧。']]).then(() => storyBusy = false); }
  else repairNudge();
}
// 12-17 使用者：叫醒小管家（太空站開放）後進實驗室 → AI 說從太空站帶回資料修復機的程式，還附贈一些（壞掉的）設計圖 → 「培育／研究」切換才出現
async function stStudy() {
  const unlock = ST.lockAll(); await ST.wait(400); unlock();   // 開始前先擋住，不會剛好按到孵化
  await ST.talk([['ai', '船長！小管家整理倉庫，翻出一台資料修復機的程式。'], ['ai', '我裝進實驗室囉！']]);
  G.openStudy(state); openSys(); renderLab(); flash($('labMode'), 'reveal', 900);
  await ST.guide(() => $('labMode').querySelector('[data-m="study"]'), '點「研究」看看', () => labMode === 'study' || view !== 'lab');
  if (view !== 'lab') return;
  await ST.wait(900);
  await ST.talk([['ai', '倉庫裡還有一些設計圖喔！'], ['ai', '……雖然都壞掉了啦。'], ['me', '破破爛爛的……還修得好嗎？'], ['ai', '你一定有辦法的！（大概。）']]);
  toast(gotMsg(PLAN_NAME, Object.keys(state.plans).length));
}
// 12-30 使用者：艙房一開始 6 隻，住滿了教「整理空艙房」或「送到太空站」（太空站修好才有）
async function stCabinFull() {
  const unlock = ST.lockAll(); await ST.wait(400); unlock();
  state.story.cabinTold = 1; openSys('cabin'); const left = G.nextRoom(state) !== undefined;
  await ST.talk([['ai', '船長，艙房住滿囉！'], ['me', '那……新的蛋怎麼辦？'], ...(left ? [['ai', '走廊那邊還有沒人用的艙房，\n整理一下就能住囉！']] : [])]);
  if (G.isOpen(state, 'station') || !left) return cabinChoice(left ? '要整理空艙房，\n還是送幾隻去太空站住？' : '');
  if (G.lobbyDone(state)) await ST.talk([['ai', '等太空站修好，\n也能請幾隻搬過去住喔。']]);
  await stTidy({ show: true });
}
// 帶去整理空艙房：show＝第一次，一步一步帶（房間 → 牌子旁的箭頭）；later＝之前東西不夠，現在夠了。不夠就先記著
async function stTidy({ show, later } = {}) {
  const r = G.nextRoom(state), no = G.ROOMS[r].no;
  if (later) { state.story.cabinLater = 0; save(); await ST.talk([['ai', G.costName(r) + '夠了！\n可以整理 ' + no + ' 囉。']]); }
  if (show || later) {
    const from = view; if (view !== 'room') await ST.guide($('navRoom'), '去房間', () => ![from, 'hub'].includes(view), 'above', !later);
    await guideRoom(r, !later);
    if (view !== 'room' || roomNo !== r) return;
    await ST.wait(500);
  } else { showView('room'); setRoom(r); await ST.wait(500); }
  await shutTalk();
  if (!G.canClean(state, r)) { state.story.cabinLater = 1; save(); await ST.talk([['ai', costKnown(r) ? G.costName(r) + '還不夠，夠了我叫你！' : '找到了我再叫你！']]); }
}
async function stRooms() {
  state.story.roomsTold = 1; openSys('cabin');
  await ST.talk([['ai', '船長，隔壁的 ' + state.rooms.map(r => G.ROOMS[r].no).join('、') + '，\n我也整理好囉！'], ['ai', '想擺什麼都可以，\n鳥鳥也會自己飛過去玩喔！']]);
  const r = state.rooms.find(x => x !== roomNo); if (r) await guideRoom(r, false);
}
// 住滿了怎麼辦：讓玩家選，選了直接過去。之後每次住滿還按「融合」也問這個
async function cabinChoice(text) {
  const opts = [];
  if (G.nextRoom(state) !== undefined) opts.push(['整理空艙房', () => stTidy({ show: !state.story.roomsTold })]);
  if (G.isOpen(state, 'station')) opts.push(['送到太空站', () => $('podBtn').click()]);
  if (!opts.length) return ST.talk([['ai', '艙房住滿囉！等太空站修好，\n就能請幾隻搬過去住。']]);
  const o = opts[await ST.ask(text || '艙房住滿囉！怎麼辦呢？', [...opts.map(x => x[0]), '先不要'])]; if (o) await o[1]();
}
function askCabin() {
  if (storyBusy) return;
  storyBusy = true; (state.story.cabinTold ? cabinChoice() : stCabinFull()).finally(() => storyBusy = false);
}
// 12-19 種植：研究完第一張設計圖後，小管家用運輸艙送來太空站溫室的生長艙（接大廳 AI 說的「船上還沒地方種」）
async function stPlant() {
  const unlock = ST.lockAll(); await ST.wait(400); unlock();
  await ST.talk([['ai', '船長！小管家用運輸艙送了東西過來。'], ['me', '這台是……？'], ['ai', '倉庫整理到溫室那邊了。這台生長艙，小管家說放著也是放著。'], ['ai', '之前撿到的種子，這下有地方種了！']]);
  openSys('plant'); renderLab();
  await ST.guide($('navPlant'), '點「種植」看看', () => view === 'lab' && labMode === 'plant');
}
// 12-19 第一次收成後進太空站大廳（12-21 使用者改成種下去就好，收成不卡主線）：小管家翻出太空站以前的觀測紀錄（記著下一個目的地；放了幾百年壞掉了）→ 研究機多一個目標
async function stObs() {
  botSay('嗶嗶！', 1400); await ST.wait(1500);
  await ST.talk([['ai', '小管家說，倉庫整理到最裡面了。'], ['ai', '它翻到一張舊資料卡，說要給你。'], ['me', '上面畫的是……星圖？'], ['ai', '是太空站以前的觀測紀錄，好像一直在看很遠的地方。'], ['ai', '不過放太久了，資料壞得亂七八糟。'], ['me', '拿回去給資料修復機試試看吧。']]);
  openSys('obs');
}
// 回到實驗室：觀測紀錄放上資料修復機
async function stObsLab() {
  const unlock = ST.lockAll(); await ST.wait(400); unlock();
  state.story.obsSel = 1; save();
  labMode = 'study'; studySel = 'obsTide'; armed = null; renderLab(); flash($('rmPlate'), 'reveal', 900);
  await ST.talk([['ai', '觀測紀錄放上去囉！'], ['ai', '壞得有點嚴重……我們慢慢試。']]);
}
// 觀測紀錄修好 → 星圖上出現下一顆星球（名字是以前的人取的，紀錄裡寫著）
const COORD_TALK = {
  tide: [['ai', '觀測紀錄修好了！裡面記著一顆星球：\n・天上有兩個月亮\n・很大的海\n・名字叫「潮汐星」'], ['me', '以前的人一直在看它……是想去那裡嗎？'], ['ai', '座標我放進星圖了。要去看看嗎？']],
  snow: [['ai', '燈塔的觀測紀錄修好了！裡面記著一顆星球：\n・很冷很冷\n・天空會發光\n・名字叫「雪晶星」'], ['me', '以前的人，一站一站地往前走呢。'], ['ai', '座標放進星圖囉。']],
  dune: [['ai', '航線殘片修好了！\n跟小木屋的半個座標……對上了！'], ['ai', '座標完整了。星球的名字也拼出來了：\n「月塵星」。'], ['ai', '……咦？跟我在太空站大廳，幫那管銀色基因取的名字一樣耶！'], ['me', '英雄所見略同？'], ['ai', '……嘿嘿。']],
};
async function stCoords(id) {
  const unlock = ST.lockAll(); await ST.wait(400); unlock();
  state.story[id + 'Told'] = 1; save();
  await ST.talk(COORD_TALK[id]);
  if (view !== 'bridge') await ST.guide($('navBridge'), '到控制台', () => view === 'bridge', 'above');
  if (view === 'bridge' && !state.travel) { mapSel = id; renderBridge(); if (id === 'dune') vialPop(); await ST.guide($('goBtn'), '按「前往」', () => view !== 'bridge' || !!state.travel, 'above', false); }
}
// 12-23 劇情檢查 F43：星圖上「月塵星」名字旁邊冒出月塵試管的小圖示，0.6 秒後淡掉（AI 說名字一樣的時候人在實驗室，到星圖才看得到）
function vialPop() {
  const n = document.querySelector('.pbtn[data-id="dune"] small'); if (!n) return;
  const i = document.createElement('i'); i.className = 'pb-vial'; i.innerHTML = vialSVG('moon', 14); n.after(i);
  setTimeout(() => i.classList.add('out'), 600); setTimeout(() => i.remove(), 1100);
}
// ---------- 12-19 潮汐星（doc/劇本/星球劇情與開放提案.md 第 13～16 段） ----------
async function stTideArrive() {
  tide().arrived = 1; save();
  await ST.wait(700);
  const warmOne = state.birds.find(b => G.canVisit('tide', b));   // 住太空站、留在房間的也算
  await ST.talk([['ai', '到了！這裡就是潮汐星。'], ['me', '天上……真的有兩個月亮。'], ['ai', '沙灘是粉紅色的耶！'], ...arriveTalk(n => [['ai', `咦，${n}不怕海風耶！`], ['me', '是暖芽的關係吧，暖呼呼的。']], ['ai', '其他鳥鳥會著涼，\n先讓牠們待在船上吧。'], [['ai', '海風有點涼，鳥鳥會著涼。\n先讓牠們待在船上吧。'], ['ai', warmOne ? `${callName(warmOne)}是用暖芽孵的，\n說不定不怕喔？` : '要是用溫溫的暖芽孵一隻，\n說不定就不怕了？']]), ['think', '（沙子暖暖的。……先四處看看吧。）']]);
  if (!spotsSeen().tShip) await panPlanet(400, 800);   // 12-23 劇情檢查 F19：太空船那顆星星原本一半在畫面外
}
// 燈塔門上的記號（12-19 使用者）：歪歪扭扭、介於鳥和太空船之間，畫的人技術不太好（GPT 畫）。主角覺得像雨燕號，AI 說自己帥多了；
// 表面上沒事，但所有對話完 AI 最後「……」。AI 默默拍進航行紀錄。之後玩家在雨燕號上找到同樣的筆觸，AI 才說當時覺得不要說出來比較好
const EMBLEM_IMG = '<img src="art/cam-tide-emblem-s.webp" alt="">';   // 用小檔：同一個檔放兩種大小，第一次畫出來會變彩色雜訊（12-16）
const picsIn = html => Promise.race([Promise.all([...html.matchAll(/art\/[\w-]+\.webp/g)].map(([src]) => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); })), ST.wait(2500)]);   // 卡片上的圖先載好再打開（網路慢最多等 2.5 秒）
async function zoomCard(body) {
  await picsIn(body);
  const v = document.createElement('div'); v.className = 'mem-find';
  v.innerHTML = `<div class="mf-card"><span class="mf-trace">${body}</span></div>`;
  phone.append(v); await ST.wait(30); v.classList.add('in');
  return async () => { v.classList.remove('in'); await ST.wait(300); v.remove(); };
}
// 破大廳撿到的日誌卡：紙是圖，字疊在橫線上（月、日看不清楚）
const DIARY = `<svg width="240" height="160" viewBox="0 0 240 160"><image href="art/card-diary-front.webp" width="240" height="160"/><g font-size="17" font-weight="800" fill="#5b4a7a">${[['<tspan fill="#8d7fa6">▓</tspan>月<tspan fill="#8d7fa6">▓</tspan>日，晴。', 57.5], ['和溫溫在溫泉', 83.3], ['一起唱歌。', 109]].map(([t, y]) => `<text transform="translate(38 ${y}) rotate(-6.1)">${t}</text>`).join('')}</g></svg>`;
// 12-23 劇情檢查 F11、F46：放大卡，玩家自己點一下翻面（卡片左右壓扁、換內容、再打開）。回傳 { flip(提示), close() }
async function flipCard(front, back) {
  picsIn(back);
  const close = await zoomCard(front), card = [...phone.querySelectorAll('.mem-find .mf-card')].pop();
  return { close, async flip(tip) {
    await ST.wait(700);
    let done = false; card.onclick = () => { done = true; };
    await ST.guide(card, tip, () => done, 'below', false);
    card.onclick = null; card.classList.add('half'); await ST.wait(200);
    card.querySelector('.mf-trace').innerHTML = back; card.classList.remove('half'); await ST.wait(250);
  } };
}
async function tLightTalk() {
  const T = tide();
  if (!T.emblem) return stEmblem();
  if (!T.lit) {
    if (G.bigTide(state, now())) return lightScene();
    const tideIn = () => G.bigTide(state, now());
    await ST.talk([['ai', '小的月亮，還沒追上大的耶。'], ['ai', '等大潮來了，我再叫你！']], { stop: tideIn });   // 12-23 劇情檢查 F21：倒數照舊掛在手錶上，AI 不唸數字
    if (tideIn() && view === 'planet') await stBigTide();   // 12-23 小安 #15：這句還開著大潮就來了 → 收起來直接接大潮那段，不再說一次「我叫你」
    return;
  }
  if (!G.isOpen(state, 'obs2')) return stLighthouseRecord();
  return ST.talk([['think', '（燈塔的光，一圈一圈地掃過海面。）']]);
}
async function stEmblem() {
  spotsSeen().tLight = 1; save();
  await ST.talk([['me', '那座小島上，有一座燈塔。'], ['ai', '退潮了，好像走得過去。'], ['me', '過去看看吧。']]);
  const close = await zoomCard(EMBLEM_IMG);
  const pin = () => document.querySelector('.mem-find .mf-pin.swift');
  try {   // 12-23 劇情檢查 F20：說「長得跟雨燕號好像」時雨燕號的小圖滑進來並排；「我帥多了」亮一下；「是是是。」之後船的圖淡掉，只剩記號，AI 才「……」
    await ST.talk([['me', '門上畫著一個記號。'], ['me', '……好像在哪裡看過。'], ['me', '對了！長得跟雨燕號好像。', null, { fx: () => emblemPin('art/ship.webp', '', 'swift') }], ['ai', '哪裡像了？\n我帥多了好嗎！', null, { fx: () => pin() && pin().classList.add('glow') }], ['me', '是是是。']]);
    const p = pin(); if (p) { p.classList.add('out'); await ST.wait(400); p.closest('.mf-card').classList.remove('pair'); p.remove(); }
    await ST.wait(500);
    await ST.talk([['ai', '……', 'muse']]);
  } finally { await close(); }
  G.seeEmblem(state, now()); save(); renderWatch();
  await ST.talk([['me', '燈塔的燈是暗的。'], ['ai', '燈塔下面有一台潮汐發電機。\n要等大潮，水漲到最高才轉得動。'], ['ai', '我算算……等小的月亮追上大的那個，水就會漲到最高。'], ['me', '那就等大潮吧。']]);
}
// 大潮來了（停在潮汐星、在星球上）→ 圈燈塔，主角點亮
async function stBigTide() {
  const unlock = ST.lockAll(); await ST.wait(400); unlock();
  await ST.talk([['ai', '船長！小月亮追上了，大潮來了！'], ['ai', '燈塔下面的發電機在轉了！'], ['me', '去開燈吧。']]);
  $('pscroll').scrollTo({ left: 0, behavior: 'smooth' }); await ST.wait(500);
  const el = document.querySelector('.pw[data-w="tide"] [data-spot="tLight"]');
  let tapped = false; const on = () => { tapped = true; }; el.addEventListener('click', on);
  await ST.guide(el, '點燈塔', () => tapped || view !== 'planet', 'below');
  el.removeEventListener('click', on);
  if (tapped) await lightScene();
}
// 點亮燈塔 → 宇宙郵差降落（燈塔現在是郵差的信號燈）→ 開放送走、明信片；當晚做「出發那天」第二個夢
async function lightScene() {
  if (!G.lightUp(state, now()).ok) return;
  save(); spotsSeen().tLight = 1; $('planet').classList.add('t-lit'); applyGates();   // 燈塔再閃一顆星（裡面還有東西）等這段演完
  await ST.wait(1000);
  await ST.talk([['me', '亮了！'], ['ai', '光一圈一圈地轉……好像在跟誰打信號。']]);
  // 12-24 第二輪 大4 小版：F28 原本要自己去點潮池才看得到（沒人看到過）→ 認識水母的話，鏡頭自動帶到潮池，等水母跟著光閃一下
  if (tide().jelly && !state.story.jellyLit) {
    state.story.jellyLit = 1; save();
    await panPlanet(600, 1100); await ST.wait(4200);
    await ST.talk([['think', '（光一掃過去，潮池的水母就跟著閃一下。）'], ['me', '……牠們還記得這個光吧。'], ['think', '（燈塔一亮，牠們就找得到回來的路了。）']]);
    await panPlanet(150, 1000);
  }
  await postman(true);
  // 12-23 劇情檢查 F24、F25：郵差自己說的話（引號裡的三框）左上角掛「翻譯中」（mood 'relay'）；不教操作
  await ST.talk([['ai', '咦？有東西降落在燈塔旁邊！'], ['ai', '它在說話……我翻譯看看。'], ['ai', '「燈塔亮了！好久好久沒亮了！上次亮的時候，我還是個小郵差呢。」', 'relay'], ['ai', '「我是宇宙郵差，在星球之間送信。燈塔一亮，我們就知道這裡有人。」', 'relay'],
    ['ai', '嘿嘿，我跟它炫耀了一下我們的鳥鳥。'], ['ai', '「好可愛！我送信的星球上，好多家庭都想要這樣的鳥鳥。哪天有鳥鳥想搬新家，交給我就對了！」', 'relay'], ['me', '新家啊……要是牠們自己願意的話。'], ['ai', '嗯，到時候一起幫牠們挑好人家。']]);
  await postman(false);
  await ST.talk([['ai', '它說還要去送信，先走囉。\n只要燈塔亮著，它就會再來。']]);
  renderSpots();
}
// 郵差從天上降到燈塔的小島、再飛走
async function postman(land) {
  const p = $('tPost'), at = 'translate(262px, 170px) scale(1)';
  p.getAnimations().forEach(a => a.cancel()); p.classList.add('fly');
  const lamp = document.querySelector('.t-lamp circle'), mine = p.querySelector('.t-plamp');   // 12-23 劇情檢查 F25：頭上的小燈跟燈塔同一拍閃
  if (lamp && mine) { const a = lamp.getAnimations()[0], b = mine.getAnimations()[0]; if (a && b) b.currentTime = a.currentTime; }
  if (land) { await p.animate([{ transform: 'translate(560px, -40px) scale(.5)' }, { transform: 'translate(330px, 96px) scale(.85)', offset: .6 }, { transform: at }], { duration: 2400, easing: 'ease-out', fill: 'forwards' }).finished; return; }
  await p.animate([{ transform: at }, { transform: 'translate(320px, 70px) scale(.8)', offset: .4 }, { transform: 'translate(640px, -60px) scale(.4)', opacity: 0 }], { duration: 1800, easing: 'ease-in', fill: 'forwards' }).finished;
  p.getAnimations().forEach(a => a.cancel()); p.classList.remove('fly');
}
// 點亮後再進燈塔：裡面的觀測紀錄（記著下一個目的地）＋ AI 發現自己的紀錄有一段空白（伏筆）
async function stLighthouseRecord() {
  await ST.talk([['me', '燈塔裡面，有一台舊機器。'], ['ai', '是觀測紀錄！跟太空站那張很像。'], ['me', '以前的人，也在這裡看下一個地方。'], ['ai', '壞得差不多了……拿回去給資料修復機吧。']]);
  G.lighthouseRecord(state); openSys();
  await ST.wait(1200);   // 12-23 劇情檢查 F27：停久一點當作換段；AI 的頭像先輕輕閃一下，說到「空白」時閃雜訊
  const ava = cls => t => { const a = t.querySelector('.ava'); if (a) a.classList.add(cls); };
  await ST.talk([['ai', '……奇怪。', null, { fx: ava('ava-flick') }], ['me', '怎麼了？'], ['ai', '剛剛順便查了一下我自己的紀錄。'], ['ai', '有一段是空白的。\n不是壞掉，是什麼都沒有。', 'muse', { fx: ava('ava-glitch') }], ['ai', '……我也不知道為什麼。', 'muse'],
    ['me', '……跟我一樣嘛。'], ['me', '想不起來的事，我比你多多了。'], ['ai', '……這有什麼好比的啦。'], ['ai', '（……不過，謝謝。）']]);
}
async function stObsLab2() {
  const unlock = ST.lockAll(); await ST.wait(400); unlock();
  tide().obsSel = 1; save();
  labMode = 'study'; studySel = 'obsSnow'; armed = null; renderLab(); flash($('rmPlate'), 'reveal', 900);
  await ST.talk([['ai', '燈塔的觀測紀錄放上去囉！'], (state.goods.tide || 0) > 0 ? ['ai', '這次好像要用到潮汐星的東西。'] : ['ai', '這次好像要用到潮汐星的東西……\n潮池那邊亮亮的，去看看吧。']]);
}
// 潮池：發光水母 → 外星動物圖鑑（溫溫一起補進去）＋海玻璃
async function tPoolTalk() {
  if (!tide().jelly) {
    spotsSeen().tPool = 1;
    await ST.talk([['me', '潮池裡，有東西在發光。'], ['ai', '是水母！一閃、一閃……好像有規律耶。'], ['me', '……好像在跟我們打招呼。'], ['ai', '水底還有亮晶晶的石頭耶。'], ['me', '是海玻璃。被海浪磨得圓圓的。']]);
    const r = G.meetJelly(state, now()); save(); toast(gotMsg(G.matName('tide'), r.n, '撿到'), dexMsg('jelly'), '溫溫也補進圖鑑囉！');   // 12-24 第二輪：「記進圖鑑」改 toast（雪球、沙沙一樣）
    await ST.wait(300);
    await ST.talk([['ai', '咦，水母游過的地方，留下一顆亮亮的小泡泡。'], ['me', '拿近一點給你看。'], ['ai', '我掃描一下……裡面有基因耶！\n亮亮的，就叫它「潮光」吧。']]);
    toast(gotMsg(geneLabel('glow'), r.genes));
    return;
  }
  if (tide().lit && !state.story.jellyLit) { state.story.jellyLit = 1; save(); return ST.talk([['think', '（燈塔的光一掃過來，水母就跟著閃一下。）'], ['me', '……牠們還記得這個光吧。']]); }   // 12-23 劇情檢查 F28：點燈以後第一次點潮池
  if (lureAt('tPool')) return lureTalk('tPool');
  if (G.pickSeaGlass(state)) { save(); toast(gotMsg(G.matName('tide'), 1, '撿到')); return ST.talk([['me', '又撿到一顆海玻璃。']]); }
  if (await lureTalk('tPool')) return;
  return ST.talk([['think', '（水母一閃一閃的。）']]);
}
// 12-17 使用者：在叢林星、身上有叢林果，進實驗室（培育；研究不會）→ 主角叮叮噹噹改造培育機，改好才多出食物格
// 12-19 使用者：叢林星開太多了 → 移到雪晶星（劇情照舊；之後叢林果的效果改成「溫暖」＝孵出來不怕冷）
// 主角不出現在畫面上，只看得到聲音字和機器在晃
async function clank(n) {
  lab.classList.add('tinker');
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'); p.className = 'st-clank'; p.textContent = ['叮', '噹', '鏘'][i % 3] + '！';
    p.style.left = 120 + Math.random() * 210 + 'px'; p.style.top = 372 + Math.random() * 96 + 'px'; p.style.setProperty('--r', Math.random() * 30 - 15 + 'deg');
    ST.layer.append(p); setTimeout(() => p.remove(), 950);
    await ST.wait(300);
  }
  lab.classList.remove('tinker');
}
// ---------- 12-19 雪晶星（doc/劇本/星球劇情與開放提案.md 第 17～20 段） ----------
// 雪球（原點在身體中間，腳在 y≈18）；小木屋的窗：兩個並排的杯子，右邊那個印歪了
const SNOWBALL = '<ellipse cx="0" cy="17" rx="20" ry="5" fill="#9fb2e8" opacity=".35"/><image href="art/alien-snowball.webp" x="-23" y="-27" width="46" height="45"/>';
const CABIN_WINDOW = '<img src="art/card-cabin-window.webp" alt="">';
// 擦掉一層霜／雪（開場冷凍艙的玻璃、雪晶星小木屋的窗）：一次只擦淡一點，拖著擦沿路都擦；擦掉 need 比例才結束
async function wipeAway(pad, cv, x, R, need) {
  const W = cv.width, H = cv.height, gap = Math.round(W / 20);
  x.globalCompositeOperation = 'destination-out';
  let down = false, last = null;
  const dab = (px, py) => { const g = x.createRadialGradient(px, py, R * .13, px, py, R); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, R, 0, 7); x.fill(); };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const wipe = e => { const p = at(e); if (last) { const n = Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / (R * .3)); for (let i = 1; i <= n; i++) dab(last[0] + (p[0] - last[0]) * i / n, last[1] + (p[1] - last[1]) * i / n); } else dab(...p); last = p; };
  pad.onpointerdown = e => { down = true; last = null; wipe(e); }; pad.onpointermove = e => { if (down) wipe(e); };
  const up = () => { down = false; last = null; }; addEventListener('pointerup', up);
  // 擦掉多少：每 W/20 取一點，透明度低於一半算擦掉
  const cleared = () => { const d = x.getImageData(0, 0, W, H).data; let n = 0, all = 0; for (let yy = gap / 2; yy < H; yy += gap) for (let xx = gap / 2; xx < W; xx += gap) { all++; if (d[(Math.floor(yy) * W + Math.floor(xx)) * 4 + 3] < 128) n++; } return n / all; };
  await ST.until(() => !cv.isConnected || cleared() >= need, 400);   // 擦到一半離開（手機返回鍵）：不再等
  pad.onpointerdown = pad.onpointermove = null; removeEventListener('pointerup', up);
}
// 放大的卡片上蓋一層雪，擦掉才看得到；回傳關掉卡片的函式
async function wipeCard(body, hint) {
  await picsIn(body);
  const v = document.createElement('div'); v.className = 'mem-find';
  v.innerHTML = `<div class="mf-card"><span class="mf-trace mf-wipe">${body}<canvas width="240" height="160"></canvas></span></div>`;
  phone.append(v); await ST.wait(30); v.classList.add('in');
  const cv = v.querySelector('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
  x.fillStyle = 'rgba(238,243,255,.98)'; x.fillRect(0, 0, 240, 160);
  for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * .8})`; x.beginPath(); x.arc(Math.random() * 240, Math.random() * 160, 2 + Math.random() * 9, 0, 7); x.fill(); }
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(190,204,240,${Math.random() * .5})`; x.beginPath(); x.arc(Math.random() * 240, Math.random() * 160, 1 + Math.random() * 3, 0, 7); x.fill(); }
  await ST.wait(400);
  const stop = ST.hint(hint);
  await wipeAway(cv, cv, x, 30, .45);
  stop(); cv.style.transition = 'opacity .8s'; cv.style.opacity = 0; await ST.wait(900);
  return async () => { v.classList.remove('in'); await ST.wait(300); v.remove(); };
}
// 在外面玩的鳥（12-28 使用者：能出去的都會自己出去；條件在 core OUT_RULE）
const cantOut = () => state.birds.some(b => G.birdLoc(b) === 'ship' && !G.canVisit(planetNow(), b));   // 船上有出不去的鳥 → 掉落卡片寫條件
const nobodyOut = () => (state.birds.some(b => G.birdLoc(b) === 'ship' && G.canVisit(planetNow(), b)) ? '' : G.visitRule(planetNow()));   // 船上一隻都不能出去：說為什麼（掉落卡片、空地卡片）
const outBirds = () => G.outdoorVisitors(state).map(v => state.birds.find(b => b.uid === v.birdUid)).filter(Boolean);
// 劇情要用到這隻鳥：請牠飛到地上（gx、gy＝地上哪裡 0～1）、先別走動；回傳牠站的地方（星球畫面的座標）
async function stageBird(b, gx, gy) {
  G.holdBird(state, b.uid, now(), 5 * G.MIN, { gx, gy }); syncBirds(true, true); await ST.wait(1700);
  const e = birdOf(b.uid); if (!e) return [360, 470];
  e.nextAct = performance.now() + 120000;
  return [e.p.x * OUT_K, e.p.y * OUT_K];
}
// 12-28 第一次到一顆星球：說一下誰能出去玩。已經有能出去的鳥 → 鏡頭移過去、牠飛下來（yes）、其他的先待在船上（rest）；沒有 → none
function arriveTalk(yes, rest, none) {
  const out = outBirds()[0], left = cantOut();
  if (!out) return left ? none : [];
  const [[who, say], ...more] = yes(callName(out));
  const pre = async () => { await panPlanet(395, 900); await stageBird(out, .3, .1); const e = birdOf(out.uid); if (e) e.nextAct = performance.now() + 3000; };
  return [[who, say, null, { pre }], ...more, ...(left ? [rest] : [])];
}
// 小木屋的窗（世界座標）：背景圖的杯子會冒煙、跟屋裡不一樣，蓋上這一塊。擦窗前蓋滿雪；擦完是兩個羽毛杯、不冒煙
const SNOW_WIN = { frost: [269.86, 57.22], clear: [273.59, 53.49] };
function renderSnow() {
  const ball = $('sBall'); if (!ball) return;
  const win = $('sWin'), wk = snow().cups ? 'clear' : 'frost'; if (win && win.dataset.k !== wk) { const [y, height] = SNOW_WIN[wk]; win.replaceChildren(svgEl('image', { href: `art/snow-win-${wk}.webp`, x: 571, y, width: 94.55, height })); win.dataset.k = wk; }
  if (!ball.firstChild) ball.innerHTML = SNOWBALL;
  if (snow().ball) ball.classList.toggle('on', !visiting('snow'));   // 去空地玩的時候，冰洞口就沒有牠（12-31）；第一次遇到那段由劇情自己叫出來
}
// 雪球在星球上走動（世界座標）；平常坐在冰洞口
const BALL_HOME = [186, 326], ballAt = ([x, y], k = 1) => `translate(${x}px, ${y}px) scale(${k})`;
let ballPos = BALL_HOME;
async function ballGo(to, ms) {
  const el = $('sBall'); el.classList.add('on');
  const mid = [(ballPos[0] + to[0]) / 2, (ballPos[1] + to[1]) / 2 - 10];
  await el.animate([{ transform: ballAt(ballPos) }, { transform: ballAt(mid), offset: .5 }, { transform: ballAt(to) }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' }).finished;
  el.getAnimations().slice(0, -1).forEach(a => a.cancel()); ballPos = to;
}
function ballHome() { $('sBall').getAnimations().forEach(a => a.cancel()); ballPos = BALL_HOME; }
function ballHum(n) {   // 哼歌：音符從雪球頭上冒出來
  const box = $('sBall').parentNode, [x, y] = ballPos;
  for (let i = 0; i < n; i++) setTimeout(() => { const t = svgEl('text', { x: x + 12 + (i % 2) * 10, y: y - 18, class: 's-note' }); t.textContent = '♪'; box.append(t); setTimeout(() => t.remove(), 1700); }, i * 450);
}
async function stSnowArrive() {
  snow().arrived = 1; save();
  await ST.wait(700);
  await ST.talk([['ai', '到了！這裡就是雪晶星。'], ['ai', '外面零下 12°C……好冷！'], ['me', '整片都是雪……\n鳥鳥看到一定很開心。'], ['ai', '可是這麼冷，鳥鳥出來會凍僵的。'], ['think', '（要是有暖暖的東西就好了……）'], ['me', '……對了！叢林果拿在手上，一直都暖暖的。'], ['me', '我回實驗室一下！']]);
  if ((state.goods.jungle || 0) < G.hatchDose('jungle')) await ST.talk([['ai', '可是船上的叢林果不夠耶。'], ['me', '那就回叢林星摘一些吧。']]);
  else if (!state.story.labFood) await ST.guide($('navLab'), '去實驗室', () => !['planet', 'hub'].includes(view), 'above', false);   // 12-23 劇情檢查 F33
}
// 小木屋：第一次＝擦窗、兩個杯子（夢「看鏡頭」）、門鎖著、後面的溫室有種子；遇到雪球後＝雪球挖出鑰匙、進屋
async function sCabinTalk() {
  const S = snow(); spotsSeen().sCabin = 1; save();
  if (!S.cups) return stCabinWindow();
  if (!S.ball) return ST.talk([['me', '門還是鎖著。'], ['ai', '鑰匙……會不會埋在雪裡？'], ['me', '這麼大一片雪，挖不完啦。']]);
  if (!S.inside) return stCabinKey();
  return ST.talk([['think', '（屋裡暖暖的。窗邊的兩個杯子，還在那裡。）']]);
}
async function stCabinWindow() {
  await ST.talk([['me', '雪裡半埋著一間小木屋。'], ['ai', '煙囪在冒煙耶……有人在家嗎？'], ['me', '窗戶被雪蓋住了，看不到裡面。']]);
  const close = await wipeCard(CABIN_WINDOW, '手指擦一擦，把窗上的雪擦掉');
  try {
    await ST.talk([['me', '窗邊有兩個杯子。'], ['me', '其中一個，印得歪歪的。'], ['ai', '上面的圖案……是羽毛嗎？'], ['me', '好像是。']]);
  } finally { await close(); }
  G.seeCups(state, now()); save();
  await ST.talk([['me', '有人在嗎？'], ['think', '（……沒有人回答。）'], ['me', '門鎖著。'], ['ai', '出門了吧？']]);
  await ST.wait(400);
  await ST.talk([['ai', '屋子後面有一間溫室，門是開著的。'], ['me', '植物都凍枯了……'], ['me', '架子上有一罐種子。'], ['ai', '是胡蘿蔔的種子！\n一直冰在這裡，說不定還能種。']]);
  const r = G.greenhouseSeeds(state, now()); save();
  if (r.ok) toast(gotMsg(G.SEEDS.carrot.name, r.n));
}
// 冰洞：雪球住的地方。遇到之後，冰晶果用完了（觀測紀錄還沒修好）會再給一顆；霜絨改成牠來空地玩時留下（12-31）
async function sCaveTalk() {
  const S = snow(); spotsSeen().sCave = 1; save();
  if (!S.ball) {
    if (outBirds().length) return stSnowball();
    return ST.talk([['me', '冰洞裡亮亮的。'], ['ai', '裡面好像有什麼在動……'], ['ai', '要是鳥鳥能出來玩，牠說不定會好奇跑出來……可是太冷了。']]);
  }
  if (await lureTalk('sCave')) return;
  ballHum(3);
  if (G.pickIceFruit(state)) { save(); await ST.talk([['ai', '雪球又滾出一顆冰晶果！'], ['me', '謝謝你！']]); return; }
  return ST.talk([['think', '（雪球在洞口滾來滾去，哼著歌。）']]);
}
// 不怕冷的鳥在雪地上玩 → 冰洞的雪球滾出來、哼跑調的歌（當晚夢「看鏡頭」第三個）、送冰晶果、記進外星動物圖鑑
async function stSnowball() {
  const b = outBirds()[0]; if (!b || snow().ball) return;
  const unlock = ST.lockAll(); $('pscroll').scrollTo({ left: 135, behavior: 'smooth' });
  const [bx, by] = await stageBird(b, .3, .1); unlock();
  await ST.talk([['me', `${callName(b)}在雪地上玩得好開心！`], ['ai', '真的不怕冷耶。']]);
  const el = $('sBall'); el.classList.add('on'); ballPos = BALL_HOME;
  await el.animate([{ transform: ballAt(BALL_HOME, 0) }, { transform: ballAt(BALL_HOME) }], { duration: 700, easing: 'ease-out', fill: 'forwards' }).finished;
  await ST.talk([['ai', '咦？冰洞裡有東西滾出來了！']]);
  await ballGo([bx - 70, by - 4], 1800);
  await ST.talk([['me', '是……雪球？'], ['ai', '牠有眼睛耶！']]);
  ballHum(4); await ST.wait(800);
  await ST.talk([['me', '牠在哼歌。'], ['ai', '調子有點跑掉耶。'], ['think', '（……這個調子。）']]);
  const r = G.meetSnowball(state, b.uid, now()); save();
  const fruit = svgEl('g', { class: 's-fruit' }); fruit.innerHTML = '<g transform="translate(-9 -18) scale(.45)"><use href="#goods-snow" width="40" height="40"/></g>'; $('sBall').parentNode.append(fruit);
  const roll = () => fruit.animate([{ transform: `translate(${ballPos[0] + 16}px, ${ballPos[1] + 14}px) rotate(0deg)` }, { transform: `translate(${bx - 16}px, ${by}px) rotate(300deg)` }], { duration: 800, easing: 'ease-out', fill: 'forwards' }).finished;   // 12-23 劇情檢查 F37：果子從雪球那邊滾到鳥鳥腳邊
  await ST.talk([['ai', '牠把一顆亮晶晶的果子，滾到鳥鳥腳邊。', null, { pre: roll }], ['ai', '是冰晶果！……要給鳥鳥的嗎？']]);
  fruit.remove();
  if (r.ok) toast(gotMsg(G.matName('snow'), r.n), dexMsg('snowball'));
  await ST.talk([['ai', '雪球身上還掉了一撮白白的絨毛。'], ['me', '這個也掃描看看？'], ['ai', '……這撮也有基因！\n摸起來好軟，叫「霜絨」怎麼樣？']]);
  if (r.ok) toast(gotMsg(geneLabel('frost'), r.genes));
  await ballGo(BALL_HOME, 1600); ballHome(); renderSpots();
}
// 遇到雪球後再去小木屋：雪球跟過來，在門口挖出鑰匙 → 屋裡：褪色的相框（當晚夢「看鏡頭」第二個）、觀測紀錄
async function stCabinKey() {
  G.alienHome(state, 'snow', now()); renderPlanet(); renderSnow();   // 正在空地玩的話先回來，不然會有兩顆雪球
  await ST.talk([['me', '門還是鎖著……'], ['ai', '啊，雪球跟過來了！']]);
  $('pscroll').scrollTo({ left: 9999, behavior: 'smooth' });
  await ballGo([600, 352], 2400);
  const el = $('sBall'), at = ballPos;
  await el.animate([0, -7, 6, -5, 4, 0].map(d => ({ transform: ballAt([at[0] + d, at[1]]) })), { duration: 900, iterations: 2 }).finished;
  await ST.talk([['me', '牠在門口挖雪……'], ['ai', '挖出東西了！'], ['me', '是鑰匙！']]);
  ballHum(3);
  await ST.talk([['me', '謝謝你！'], ['ai', '牠好像知道鑰匙藏在哪裡耶。']]);
  // 12-23 劇情檢查 F39：圈門、玩家自己點「開門」才進屋；屋裡用放大卡（相框、窗台的兩個杯子、門邊兩雙拖鞋）
  // 12-24 第二輪（使用者決定 3、bug 6）：卡上的相框、杯子、舊機器自己點（阿蓁最想要「自己伸手」）；「窗邊有一台舊機器」改在卡還開著時說
  const door = document.querySelector('.pw[data-w="snow"] [data-spot="sCabin"]');
  let opened = false; const knock = () => { opened = true; };
  if (door) { door.addEventListener('click', knock); await ST.guide(door, '開門', () => opened || view !== 'planet', 'above'); door.removeEventListener('click', knock); }
  G.openCabin(state, now()); save();
  const hot = (cls, k, label) => `<button class="cb-hot ${cls}" data-h="${k}" aria-label="${label}"></button>`;
  const close = await zoomCard(`<span class="cabin-in"><img class="r43" src="art/card-cabin-inside.webp" alt="">${hot('cb-frame', 'frame', '相框')}${hot('cb-cup', 'cup', '窗邊的杯子')}${hot('cb-machine', 'machine', '舊機器')}</span>`);
  try {
    await ST.talk([['me', '打擾了……'], ['ai', '屋裡好暖。暖氣是自動開的。'], ['ai', '……可是桌上積了好厚的灰。\n好像很久沒人回來了。']]);
    const SAY = {
      frame: [['me', '架子上有一個相框。'], ['me', '照片褪色了……\n只看得出是兩個人。'], ['ai', '以前住在這裡的，是兩個人吧。'], ['me', '……嗯。']],
      cup: G.dreamState(state, 'smile1') !== 'none' ? [['think', '（窗邊那個歪杯子……跟夢裡那個，好像。）'], ['think', '（……還是不要拿起來看好了。）']]   // 夢過 smile1（擦窗看到杯子的那晚）才有
        : [['me', '窗邊的兩個杯子，還在那裡。'], ['think', '（右邊那個，印得歪歪的。）']],
      machine: [['me', '窗邊有一台舊機器。'], ['ai', '是觀測紀錄！跟燈塔那台很像。'], ['ai', '拿回去給資料修復機吧。']],
    };
    const box = [...phone.querySelectorAll('.cabin-in')].pop(), seen = {};
    await new Promise(ok => {
      let stop = ST.hint('點點看屋裡的東西'), busy = false;
      box.onclick = async e => {
        const b = e.target.closest('.cb-hot'); if (!b || busy) return;
        busy = true; stop(); b.classList.add('seen'); await ST.talk(SAY[b.dataset.h]); seen[b.dataset.h] = 1; busy = false;
        if (Object.keys(SAY).every(k => seen[k])) ok(); else stop = ST.hint('點點看屋裡的東西');
      };
    });
    await ST.wait(500);
  } finally { await close(); }
  openSys();
  await ballGo(BALL_HOME, 2400); ballHome(); renderSpots();
}
async function stObsLab3() {
  const unlock = ST.lockAll(); await ST.wait(400); unlock();
  snow().obsSel = 1; save();
  labMode = 'study'; studySel = 'obsFour'; armed = null; renderLab(); flash($('rmPlate'), 'reveal', 900);
  await ST.talk([['ai', '小木屋的觀測紀錄放上去囉！'], (state.goods.snow || 0) > 0 ? ['ai', '這次好像要用到雪晶星的東西。'] : ['ai', '這次好像要用到雪晶星的東西……\n冰洞的雪球那裡，說不定還有。']]);
}
// 小木屋的觀測紀錄修好：第四顆星球只讀得到一半座標 → 星圖上標出黑影（還飛不過去）
async function stCoordsFour() {
  const unlock = ST.lockAll(); await ST.wait(400); unlock();
  state.story.fourTold = 1; state.story.fourAt = now(); save();   // fourAt：隔一段時間 AI 找到航線殘片（core routeReady）
  await ST.talk([['ai', '小木屋的觀測紀錄修好了！'], ['ai', '裡面也記著一顆星球……\n可是座標只讀得到一半。'], ['me', '另一半呢？'], ['ai', '壞得太嚴重，修不回來了。\n只知道大概在哪個方向。'], ['ai', '我先標在星圖上囉。']]);
  if (view !== 'bridge') await ST.guide($('navBridge'), '到控制台', () => view === 'bridge', 'above');
  if (view === 'bridge') { mapSel = 'dune'; renderBridge(); }
}
// ---------- 12-19 小樣：月塵星（doc/劇本/第四顆星球提案.md 第 45～50 段）----------
// 沙沙（大耳朵、耳尖發淡藍光、蓬蓬的尾巴）：原點在身體中間，腳在 y≈18；back＝背影（坐在拱門下看大行星）
const sasaPic = (back = '') => `<ellipse cx="4" cy="18" rx="26" ry="5" fill="#7470ad" opacity=".35"/><g class="ss-body"><image href="art/alien-sasa${back}.webp" x="${back ? -24 : -26}" y="-57" width="${back ? 62 : 67}" height="76"/><circle class="ss-tip" cx="-16" cy="-49" r="8" fill="#bfe6ff" opacity=".5"/><circle class="ss-tip" cx="21" cy="-49" r="8" fill="#bfe6ff" opacity=".5"/></g>`;
// 圓頂桌上的筆記：同一本。先看到的那頁把圖左右翻過來（左頁空的 → 畫著沙沙；右頁寫滿）；最後一頁右邊只有一行字
const notePage = (flip, on) => `<svg width="240" height="160" viewBox="0 0 240 160"><image href="art/card-notebook.webp" width="240" height="160"${flip ? ' transform="translate(240 0) scale(-1 1)"' : ''}/>${on}</svg>`;
const NOTEBOOK = notePage(true, `<g fill="none" stroke="#a9a3c6" stroke-width="1.8" stroke-linecap="round">${[44, 55, 66].map(y => `<path d="M28 ${y}q10-3 20 0t20 0t20 0t14 0"/>`).join('')}</g>
  <g transform="translate(52 113)" stroke="#5b4a7a" stroke-width="1.8" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M-6-11Q-19-22-16-34Q-5-29-1-13M6-11Q19-22 16-34Q5-29 1-13"/><circle cy="-6" r="9"/><circle cx="-3" cy="-7" r="1" fill="#5b4a7a"/><circle cx="3" cy="-7" r="1" fill="#5b4a7a"/></g>
  <text x="76" y="118" font-size="13" font-weight="800" fill="#5b4a7a" transform="rotate(-6 76 118)">沙沙</text>`);
const NOTEBOOK_LAST = notePage(false, '<text x="127" y="62" font-size="13.5" font-weight="800" fill="#4a4a7a" transform="rotate(-3 127 62)">差一點就穩定了</text><path d="M129 71q30 3 88 -4" fill="none" stroke="#4a4a7a" stroke-width="1.4" stroke-linecap="round"/>');
const SASA_HIDE = [448, 330], SASA_ARCH = [668, 332], sasaAt = ([x, y], k = 1.1) => `translate(${x}px, ${y}px) scale(${k})`;   // 躲在沙丘後面／遇到之後坐在拱門下
let sasaPos = SASA_HIDE, sasaBusy = false;
function renderDune() {
  const el = $('dSasa'); if (!el) return;
  if (!el.firstChild) el.innerHTML = sasaPic();
  if (!sasaBusy) { const M = moon(); sasaPos = M.sasa ? SASA_ARCH : SASA_HIDE; el.style.transform = sasaAt(sasaPos); if (M.sasa) el.classList.toggle('on', !visiting('dune')); }
}
async function sasaGo(to, ms) {   // 重力小：一跳一跳、跳得高高的
  const el = $('dSasa'), from = sasaPos, mid = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 30];
  await el.animate([{ transform: sasaAt(from) }, { transform: sasaAt(mid), offset: .5 }, { transform: sasaAt(to) }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' }).finished;
  el.getAnimations().slice(0, -1).forEach(a => a.cancel()); sasaPos = to;
}
function sasaRest() { $('dSasa').getAnimations().forEach(a => a.cancel()); renderDune(); }
function sasaPeek() {   // 耳朵從沙丘後面探出來，又縮回去
  const el = $('dSasa'), up = [SASA_HIDE[0], SASA_HIDE[1] - 28]; el.classList.add('peek');
  el.animate([{ transform: sasaAt(SASA_HIDE) }, { transform: sasaAt(up), offset: .3 }, { transform: sasaAt(up), offset: .7 }, { transform: sasaAt(SASA_HIDE) }], { duration: 1800, easing: 'ease-in-out' }).finished.then(() => el.classList.remove('peek'));
}
function sasaShake() {   // 抖一抖身體，掉下銀色的沙
  const el = $('dSasa'), [x, y] = sasaPos, box = el.parentNode;
  el.animate([0, -5, 5, -4, 4, 0].map(d => ({ transform: sasaAt([x + d, y]) })), { duration: 500, iterations: 2 });
  for (let i = 0; i < 10; i++) { const c = svgEl('circle', { cx: x - 14 + i * 3, cy: y - 2 - (i % 3) * 6, r: 2.4, class: 'd-grain', style: `--dx:${(i - 5) * 3}px;animation-delay:${i * 40}ms` }); box.append(c); setTimeout(() => c.remove(), 1900); }
}
async function sasaPerk() { const el = $('dSasa'); el.classList.add('perk'); await ST.wait(1000); el.classList.remove('perk'); }
// 45 航線殘片：半個座標之後隔一段時間，回到房間時 AI 找到（其實是主角刪的，玩家之後才知道）
async function stRoute() {
  const unlock = ST.lockAll(); await ST.wait(400); unlock();
  G.openRoute(state, now()); save();
  await ST.talk([['ai', '船長，我在船上的資料裡，找到一點東西。'], ['ai', '是雨燕號以前的航線。\n只剩一小段，其他的都被刪掉了。'], ['me', '被刪掉？誰刪的？'], ['ai', '……不知道。刪得很乾淨。'], ['think', '（刪得很乾淨……心裡毛毛的。）', null, { pre: 800 }], ['me', '剩下這一段，跟小木屋的半個座標……\n拼得起來嗎？'], ['ai', '說不定喔！\n拿去給資料修復機試試看吧。']]);
  openSys();
}
async function stRouteLab() {
  const unlock = ST.lockAll(); await ST.wait(400); unlock();
  moon().obsSel = 1; save();
  labMode = 'study'; studySel = 'obsRoute'; armed = null; renderLab(); flash($('rmPlate'), 'reveal', 900);
  const lack = ['jungle', 'tide', 'snow'].some(k => !(state.goods[k] > 0));
  await ST.talk([['ai', '航線殘片放上去囉！'], ['ai', '這段航線經過好幾顆星球……\n好像要用到不只一顆星球的東西。'], ...(lack ? [['ai', '船上的特產不夠的話，\n回去那些星球再找找看吧。']] : [])]);
}
// 47 抵達
async function stDuneArrive() {
  moon().arrived = 1; save();
  await ST.wait(700);
  await ST.talk([['ai', '到了！這裡就是月塵星。'], ['me', '天空好暗……可是地上在發光。'], ['ai', '重力只有船上的一半！\n沙子都飄起來了。'], ['me', '這個顏色……跟月塵一模一樣。'], ...arriveTalk(n => [['ai', `咦，${n}飛得好穩！`]], ['ai', '其他鳥鳥會飛不穩，\n先讓牠們待在船上吧。'], [['ai', '對了，重力這麼小，鳥鳥會飛不穩。\n先讓牠們待在船上吧。']]), ['think', '（腳下的沙，輕飄飄的。……先四處看看吧。）']]);
}
// 48 玻璃圓頂：剩一管月塵、主角認出自己的字（當晚夢「月塵的筆記」第一個）
async function dDomeTalk() {
  spotsSeen().dDome = 1; save();
  if (!moon().dome) return stDome();
  return ST.talk([['think', '（圓頂裡靜悄悄的。桌上的筆記，還攤在那裡。）']]);
}
async function stDome() {
  await ST.talk([['me', '沙裡半埋著一個玻璃圓頂。'], ['ai', '門沒鎖耶。'], ['me', '……打擾了。']]);
  await ST.wait(300);
  await ST.talk([['me', '架子上一排試管，都破了。'], ['me', '只剩一管是好的……銀色的。'], ['ai', '是月塵！\n跟太空站大廳撿到的那管一樣。']]);
  G.enterDome(state, now()); save(); toast(gotMsg(geneLabel('moon'), 1));
  // 12-23 劇情檢查 F46：圈桌上的筆記、玩家點了才放大；「我的字」停 1 秒、字跡放大；「沙沙？」之後自己翻到最後一頁
  const book = svgEl('g', { class: 'd-book', role: 'button', 'aria-label': '筆記', transform: 'translate(104 280)' });
  book.innerHTML = '<circle r="24" fill="url(#tLampGlow)"/>' + LOG_IC.plan.replace('<svg', '<svg x="-13" y="-13" width="26" height="26"');
  let look = false; book.onclick = e => { e.stopPropagation(); look = true; }; $('dSasa').parentNode.append(book);
  await ST.talk([['me', '桌上有一本筆記。']]);
  await ST.guide(book, '看看筆記', () => look, 'below'); book.remove();
  const note = await flipCard(NOTEBOOK, NOTEBOOK_LAST), big = () => { const s = document.querySelector('.mem-find .mf-trace svg'); if (s) s.classList.add('mine'); };
  try {
    await ST.talk([['me', '這是……我的字。', null, { hold: 1000, fx: big }], ['ai', '船長的字？'], ['think', '（「以前的人」一站一站往前走……走到這裡的，是我？）'], ['me', '月塵的融合紀錄……寫了好多頁。'], ['me', '這裡寫著：「沙沙今天也來了。」'], ['ai', '沙沙？']]);
    await note.flip('翻到最後一頁');
    await ST.talk([['me', '最後一頁……\n「差一點就穩定了」。']]);
  } finally { await note.close(); }
  await ST.talk([['me', '差一點就成功了……'], ['me', '我得趕快把它做完。'], ['ai', '船長？', null, { pre: 600 }]]);   // F47：一般的框（不 muse）；孵月塵鳥的提示搬到沙丘（F49）
  await ST.wait(1500);
  renderSpots();
}
// 沙丘：沙沙躲在後面（遇到之前，點了耳朵會探出來）
async function dDuneTalk() {
  const M = moon(), s = spotsSeen(), seen = s.dDune; s.dDune = 1; save(); renderSpots();
  if (M.sasa) return ST.talk([['think', '（沙丘後面，大概是沙沙的家吧。）']]);
  sasaPeek();
  if (M.dome) return ST.talk([['ai', '沙丘後面，有一對耳朵！'], ['me', '……又躲起來了。'], ['ai', '……筆記裡的沙沙，常常來圓頂呢。'], ['ai', '說不定，牠喜歡月塵？'], ['ai', '圓頂撿到的那管月塵，\n孵一隻出來，帶來看看？']]);
  return ST.talk(seen ? [['think', '（沙丘後面……好像有誰在看。）']] : [['me', '沙丘一座接一座……'], ['ai', '重力小，沙丘可以堆得好高。'], ['ai', '咦？沙丘後面，\n好像有什麼動了一下。']]);
}
// 49 月塵鳥在沙地上玩 → 沙沙跑過來聞、抖下月塵（當晚夢「月塵的筆記」第二個）、月光果、記進外星動物圖鑑；之後坐在拱門下
async function stSasa() {
  const b = outBirds().find(G.isMoonBird); if (!b || moon().sasa) return;
  const unlock = ST.lockAll(); $('pscroll').scrollTo({ left: 226, behavior: 'smooth' });
  const [bx, by] = await stageBird(b, .3, .1); unlock();
  await ST.talk([['me', '鳥鳥一跳，就飄得好高！'], ['ai', '重力小嘛，牠們好像玩上癮了。']]);
  const el = $('dSasa'), up = [SASA_HIDE[0], SASA_HIDE[1] - 28];
  sasaBusy = true;
  try {
    el.classList.add('on'); sasaPos = SASA_HIDE;
    await el.animate([{ transform: sasaAt(SASA_HIDE) }, { transform: sasaAt(up) }], { duration: 900, easing: 'ease-out', fill: 'forwards' }).finished; sasaPos = up;
    await ST.talk([['ai', '咦？沙丘後面……\n有一對發光的耳朵！']]);
    $('duneFront').append(el);   // 跑到家具前面來
    const near = [bx + 44, by];
    await sasaGo(near, 1800);
    await el.animate([0, -3, 3, -2, 2, 0].map(d => ({ transform: sasaAt([near[0] + d, near[1]]) })), { duration: 900, iterations: 2 }).finished;
    await ST.talk([['ai', `牠在${callName(b)}身上聞來聞去……`], ['me', '牠……認得月塵的味道？']]);
    sasaShake(); await ST.wait(1000);
    await ST.talk([['ai', '牠抖一抖身體，\n掉下一小撮銀色的沙。'], ['ai', '我掃描看看……\n跟月塵一模一樣！'], ['ai', '收進基因庫囉。']]);
    const r = G.meetSasa(state, b.uid, now()); save();
    if (r.ok) toast(gotMsg(geneLabel('moon'), r.genes));
    await ST.talk([['me', '筆記裡寫的「沙沙」……\n就是你嗎？']]);
    await sasaPerk();
    await ST.talk([['ai', '牠豎起耳朵了！'], ['ai', '取名的品味，跟溫溫好像耶。'], ['ai', '牠還叼來幾顆會發光的果子，一顆一顆排好。\n是月光果！牠好像想請鳥鳥吃。']]);
    if (r.ok) toast(gotMsg(G.matName('dune'), r.n), dexMsg('sasa'));
    $('pscroll').scrollTo({ left: 9999, behavior: 'smooth' });
    await sasaGo(SASA_ARCH, 2400);
    await ST.talk([['ai', '咦，牠跑到拱門那邊去了。']]);
  } finally { document.querySelector('.d-ridge').before(el); sasaBusy = false; sasaRest(); renderSpots(); }
}
// 岩石拱門：遇到沙沙之後，牠坐在拱門下看大行星（當晚夢「月塵的筆記」第三個）
async function dArchTalk() {
  const M = moon(), s = spotsSeen(), seen = s.dArch; s.dArch = 1; save();
  if (!M.sasa) return ST.talk(seen ? [['think', '（拱門下的沙，被風吹出一圈一圈的紋路。）']] : [['me', '好大的岩石拱門。'], ['ai', '從這裡看過去，\n那顆大行星剛好框在中間耶。'], ['me', '……像一扇窗。']]);
  if (!M.arch) { G.alienHome(state, 'dune', now()); renderPlanet(); renderDune();   // 12-23 劇情檢查 F52：鏡頭慢慢捲到看得到拱門和大行星的地方、上面一排淡出；沙沙換背影抬頭、拱門裡一圈淡淡的行星光；停 1.5 秒才出字，說完再停 1 秒
    const el = $('dSasa'), unlock = ST.lockAll(), glow = svgEl('ellipse', { cx: 669, cy: 290, rx: 46, ry: 38, class: 'd-archglow' });
    phone.classList.add('cine'); sasaBusy = true;
    try {
      await panPlanet(620, 1400);
      el.innerHTML = sasaPic('-back'); el.parentNode.insertBefore(glow, el);
      await ST.wait(1500); unlock();
      await ST.talk([['me', '沙沙坐在拱門下面……'], ['me', '一直在看那顆大行星。'], ['ai', '一動也不動耶。'], ['think', '（以前，也有人坐在這裡，陪牠一起看吧。）']]);
      await ST.wait(1000);
    } finally { unlock(); phone.classList.remove('cine'); glow.remove(); el.innerHTML = sasaPic(); sasaBusy = false; renderDune(); }
    G.watchArch(state, now()); save(); await sasaPerk(); return;
  }
  if (await lureTalk('dArch')) return;
  return ST.talk([['think', '（沙沙坐在拱門下，耳朵一閃一閃的。）']]);
}
async function stFoodSlot() {
  const unlock = ST.lockAll();
  try {
    await ST.wait(500); await clank(6);
    await ST.talk([['ai', '……你在做什麼？'], ['me', '我剛剛想到一個好主意！']]);
    await clank(9);
    state.story.labFood = 1; save(); renderLab(); flash($('slotF'), 'reveal', 900);
    await ST.wait(1100);
    await ST.talk([['me', '你看！\n這樣就能把食物的基因也萃取進機器了。'], ['me', '把叢林果加進去，\n孵出來的鳥鳥應該就不怕冷了！'], ['me', '呵呵……到底會孵出什麼鳥呢？\n會有什麼效果呢？呵呵呵……'], ['ai', '嗚哇……可怕的科學家。']]);
  } finally { unlock(); }
}
async function stArrive() {
  await ST.talk([['ai', '到了！外面 26°C，比船艙暖和多了。'], ['ai', '空氣、重力都沒問題，是顆很舒服的星球。'], ['ai', '下面有一座太空站，但好像很久沒人了。要下去看看嗎？']]);   // 12-15 使用者：抵達時 AI 先確認環境
  openSys('out');
  if (view === 'bridge') await ST.guide(() => $('goBtn'), '按「外出」', () => view === 'planet', 'above');
  else await ST.guide($('outBtn'), '下去看看', () => view === 'planet');
}
// ---------- 第 9 段：修太空站（新手劇情.md 31～35，沿用原本的修理做法）----------
// 12-15：大廳 140 根先修太陽能板和圓頂 → 溫溫窗外逃跑（stWindow）→ 這裡教印茶杯、放空地（羽毛靠鳥鳥存）
const r9 = () => state.story.r9 || (state.story.r9 = {});
// 星球比手機寬：要圈的東西在畫面外就先捲過去（12-15 走查：窗外、點心盤的圈圈跑到畫面外，看不到也點不到）
function seePlanet(el) { const sc = $('pscroll'); if (!el || !el.isConnected || !sc || view !== 'planet') return el; const r = el.getBoundingClientRect(), R = sc.getBoundingClientRect();
  if (r.width && (r.left < R.left + 8 || r.right > R.right - 8)) sc.scrollLeft += (r.left + r.width / 2) - (R.left + R.width / 2); return el; }
// 12-23 劇情檢查 F17：鏡頭花 ms 毫秒慢慢捲到世界座標 wx（seePlanet 是直接跳過去）。用 setInterval，背景分頁也會走完
function panPlanet(wx, ms = 1000) {
  const sc = $('pscroll'); if (!sc || view !== 'planet') return Promise.resolve();
  const z = sc.scrollWidth / 780, from = sc.scrollLeft, to = Math.max(0, Math.min(sc.scrollWidth - sc.clientWidth, wx * z - sc.clientWidth / 2)), t0 = Date.now();
  return new Promise(ok => { const id = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / ms); sc.scrollLeft = from + (to - from) * (p < .5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2); if (p >= 1) { clearInterval(id); ok(); } }, 16); });
}
// 12-23 劇情檢查 F17：通電。畫面暗一下 → 太空站的窗一格一格亮 → 白光一閃 →「成功了！」；說到「叢林星」名牌才換字；說溫泉前鏡頭捲過去、蒸氣冒起來；唱歌那兩句一定播
async function stPower() {
  powerFx = { lit: false, warm: false, sing: false }; renderPlanet();
  const st = $('station'), unlock = ST.lockAll(); seePlanet(st);
  const dim = document.createElement('div'); dim.className = 'st-black'; dim.style.transitionDuration = '150ms'; ST.layer.append(dim); void dim.offsetWidth; dim.style.opacity = '.55';
  await ST.wait(300); dim.style.opacity = '0'; await ST.wait(150); dim.remove();
  const wins = [[726, 388, 13, 10], [718, 408, 15, 10], [704, 429, 13, 9]].map(([cx, cy, rx, ry]) => svgEl('ellipse', { cx, cy, rx, ry, class: 'st-winglow' }));   // 葉子窗的三格（st-lit.webp 亮的地方）
  for (const w of wins) { st.append(w); await ST.wait(250); }
  const fl = document.createElement('div'); fl.className = 'st-flash'; ST.layer.append(fl);
  await ST.wait(150); powerFx.lit = true; renderPlanet(); wins.forEach(w => w.remove());
  await ST.wait(350); fl.remove(); unlock();
  const signs = () => [$('dockTx'), $('planetTag'), st.querySelector('.tag-st text')].filter(Boolean);   // 上面的名牌、星球牌、太空站的牌子
  const nameIt = () => { signs().forEach(e => e.classList.add('glitching')); setTimeout(() => { signs().forEach(e => e.classList.remove('glitching')); state.story.named = 1; save(); renderDock(); }, 900); };
  const tiel = tielBird();
  await ST.talk([['ai', '成功了！這裡不再是廢棄太空站了。'], ['ai', '資料庫也連上了……找到了，這顆星球叫做「叢林星」。', null, { fx: nameIt, hold: 1000 }], ['me', '叢林星……很適合呢。'],
    // 12-16 使用者：日誌卡上看到「溫溫」時不懂為什麼（stWindow），溫泉變熱了才懂；AI 順便吐槽主角的取名品味
    ['me', '你看，溫泉冒熱氣了。', null, { pre: async () => { await panPlanet(170, 1000); powerFx.warm = true; renderPlanet(); await ST.wait(900); } }], ['think', '（牠好喜歡溫泉啊……）'], ['me', '啊——原來是這樣，\n才叫溫溫！'], ['ai', '……就這樣？取名的人也太直接了吧。'], ['ai', '跟船長你幫虎皮取的「小毛球」，品味有得比。'], ['me', '小毛球明明很可愛。'],
    ['me', '你聽，溫溫在門口唱歌。', null, { pre: async () => { powerFx.sing = true; renderPlanet(); await panPlanet(660, 800); } }],
    ['ai', `說不定，就是牠以前跟朋友唱的那首。今天的日誌，我也來記一筆：\n・「今天，晴。和溫溫${tiel ? '、玄鳳' : ''}一起唱歌。」`]]);
  r9().power = 1; state.story.named = 1; save(); renderDock();
}
async function stTeacup() {
  if (r9().teacup) return;
  if (G.alienCaught(state)) { r9().teacup = 1; save(); return; }   // 舊存檔：已經認識溫溫
  const placed = () => rp().slots.some(x => x && x.id === 'teacup');
  if (!placed()) {
    // 羽毛不夠只提醒一次（teacupWait）
    if (!(G.spareFurniture(state, 'teacup') > 0)) {
      if (state.feathers < G.FURNITURE.teacup.price) { if (!r9().teacupWait) { r9().teacupWait = 1; save(); await ST.talk([['ai', '印點心盤的羽毛還差一點。等鳥鳥多掉一些，存夠了我叫你。']]); } return; }
      if (r9().teacupWait === 1) { r9().teacupWait = 2; save(); await ST.talk([['ai', '羽毛存夠了，可以印暖暖點心盤囉。']]); }
      await ST.guide($('navShop'), '去設計室', () => view === 'shop');
      shopTab = 'furn'; shopSel.furn = 'teacup'; renderShop();
      while (!(G.spareFurniture(state, 'teacup') > 0)) {
        await ST.guide(() => $('padBuy').querySelector('.buy'), '按這裡列印', () => armed === 'f:teacup' || G.spareFurniture(state, 'teacup') > 0, 'below');
        if (!(G.spareFurniture(state, 'teacup') > 0)) await ST.guide(() => $('padBuy').querySelector('.buy'), '再按一次，確定列印', () => G.spareFurniture(state, 'teacup') > 0 || armed !== 'f:teacup', 'below');
      }
    }
    while (!placed()) {
      if (view !== 'planet') {
        await ST.guide($('outBtn'), '外出', () => view === 'planet');
      }
      if (!$('pinfo').querySelector('[data-put]')) await ST.guide(() => seePlanet(document.querySelector('.pslot')), '點空地', () => !!$('pinfo').querySelector('[data-put]') || view !== 'planet', 'above', false);
      if ($('pinfo').querySelector('[data-put]')) await ST.guide(() => $('pinfo').querySelector('[data-put]'), '', () => placed() || !$('pinfo').querySelector('[data-put]'), 'above', false);
    }
  }
  // 請玄鳳來唱歌
  const R = rp();
  if (R.singer == null) {
    if (!tielBird()) { if (!r9().tielWait) { r9().tielWait = 1; save(); await ST.talk([['ai', tielEgg() ? '那顆蛋還沒孵出來呢。等牠出生，再請牠來唱歌吧。' : '要先有一隻很會吹口哨的鳥才行。兩管冠羽，記得嗎？']]); } return; }
    if (view !== 'planet') return;
    if (!r9().plateSay) { r9().plateSay = 1; save(); await ST.talk([['ai', '點心盤放好了。接下來，換玄鳳上場。']]); }
    const slot = () => pLayer.querySelector('.p-furn');
    while (rp().singer == null && view === 'planet') {
      if (!$('pinfo').querySelector('[data-sing]')) await ST.guide(() => seePlanet(slot()), '點點心盤', () => !!$('pinfo').querySelector('[data-sing]') || view !== 'planet', 'above', false);
      if ($('pinfo').querySelector('[data-sing]')) await ST.guide(() => $('pinfo').querySelector('[data-sing]'), '', () => rp().singer != null || !$('pinfo').querySelector('[data-sing]'), 'above', false);
    }
    if (rp().singer == null) return;
    await ST.talk([['ai', '好，現在就等溫溫上鉤了。']]);
    // 12-16 GPT 試玩：說完以為結束了 → 玄鳳吹幾聲之後，草叢動一下，讓人知道還有事
    await ST.wait(3500); if (view !== 'planet' || !$('lobby').hidden) return;
    const bush = document.querySelector('.fg-leaves'); flash(bush, 'rustle', 1100);
    await ST.wait(900); await ST.talk([['ai', '（噓……你有聽到嗎？）']]);
    return;
  }
  // 溫溫偷偷來吃 → 「現在！」蓋籃子
  if (!R.visit || view !== 'planet' || !$('lobby').hidden) return;
  await ST.wait(800);
  await ST.talk([['ai', '（小聲）來了……等牠吃第一口……']]);
  await ST.guide(() => seePlanet(pLayer.querySelector('.p-alien')), '現在！', () => trapState || view !== 'planet', 'above');
  if (!trapState) return;
  renderPlanet(); await ST.wait(450); trapState = 'in'; renderPlanet(); await ST.wait(450);   // 籃子掉到底 → 換成蓋好的圖
  await ST.talk([['me', '對不起，嚇到你了。我們不是壞人。'], ['ai', '我來翻譯。……叫聲跟動作，我比對看看。'], ['ai', '牠說：「好像在哪裡……聞過？」'], ['ai', '牠歪著頭想了好久，好像想不起來。', null, { fx: () => { trapState = 'peek'; renderPlanet(); } }], ['think', '（聞過？我們？）', null, { fx: () => { if (trapState === 'peek') { trapState = 'down'; renderPlanet(); } } }], ['me', '沒關係。我們想把太空站修好。'], ['ai', '牠說：「溫泉冷掉了。」'], ['ai', '牠說，以前太空站的暖氣，會讓溫泉變熱。'], ['ai', '可是沒電以後，水一天比一天冷……'], ['ai', '所以牠把電池泡進水裡，以為這樣水就會熱起來。'], ['me', '原來牠不是偷，是想救溫泉。'], ['me', '把電池借給我們，修好太空站，溫泉就會變熱了。']]);
  trapState = 'up'; renderPlanet(); await ST.wait(800);
  const was = pLayer.querySelector('.p-alien'), at = was && ['x', 'y', 'width', 'height'].map(k => +was.getAttribute(k));
  G.trapAlien(state, now()); trapState = null; r9().warm = 1; r9().battery = 1; save(); renderPlanet();
  { const unlock = ST.lockAll(); await wenwenLeave(at); unlock(); }
  await ST.wait(500);
  await ST.talk([['ai', '牠還送了一顆種子。是這顆星球的基因耶，叫它「暖芽」吧。'], ['ai', '（陷阱我收起來了。……好像還是有點嚇到牠。）']]);
  while (rp().drops.some(d => d.kind !== 'feathers') && view === 'planet') await ST.guide(() => seePlanet(pDrops.querySelector('.p-drop')), '撿起來', () => !rp().drops.some(d => d.kind !== 'feathers') || view !== 'planet', 'above', false);
  // 電池裝回去（點左上的修理 → 裝上）
  while (rp().parts.battery && !rp().fixed.battery && view === 'planet') {
    if (pcard !== 'station') await ST.guide($('fixPill'), '打開修理清單', () => pcard === 'station' || view !== 'planet', 'below', false);
    if (pcard === 'station') await ST.guide(() => $('pinfo').querySelector('[data-fix="battery"]'), '裝上電池', () => rp().fixed.battery || pcard !== 'station', 'above', false);
  }
  r9().teacup = 1; save();
}
// 12-15 使用者：太陽能板和圓頂修好 → 溫溫出現在大廳窗外 → 玩家靠近窗戶 → 逃跑，帶著像電池的東西 → AI 建議用牠喜歡的東西吸引
async function stWindow() {
  if ($('lobby').hidden) {
    await ST.talk([['ai', '船長，大廳裡好像有動靜。']]);
    await ST.guide(() => seePlanet($('station')), '進去看看', () => !$('lobby').hidden || view !== 'planet', 'above', false);
    if ($('lobby').hidden) return;
  }
  const room = document.querySelector('#lobby .lb-room'), dark = room.querySelector('.lb-dark');
  const g = svgEl('g', { class: 'lb-peek', 'clip-path': 'url(#lbB3c0)' });
  g.innerHTML = '<g class="pk-body"><image href="art/alien-spirit.webp" x="138" y="336" width="100" height="70"/><g class="pk-bat" transform="translate(214 352) rotate(18)">' + PART_ICON.battery.replace('<svg', '<svg width="26" height="26"') + '</g></g>';
  room.insertBefore(g, dark);
  await ST.wait(1400);
  await ST.talk([['ai', '窗外……有東西在看我們。']]);
  await ST.guide(g, '靠近窗戶看看', () => g.classList.contains('seen') || $('lobby').hidden, 'above', false);
  // 12-17 使用者：點的時候畫面稍微放大（靠近窗戶），溫溫跑掉後再回到原本大小
  $('lobby').classList.add('zoom'); await ST.wait(800);
  g.classList.add('run');
  await ST.wait(1300); g.remove();
  $('lobby').classList.remove('zoom'); await ST.wait(800);
  await ST.talk([['me', '啊，跑掉了。'], ['ai', '等一下，牠抱著的那個，跟太空站的主電池長得一模一樣。'], ['me', '小偷？'], ['ai', '先別急。大廳的碎片裡，有一張日誌卡。']]);
  // 12-23 劇情檢查 F11：日誌卡和照片要看得到 → 碎片裡一張卡片發光，玩家自己點、自己翻到背面（照片裡的溫溫泡在水裡唱歌，不畫熱氣：熱氣留給通電）
  const lb = document.createElement('button'); lb.className = 'lb-item'; lb.style.left = '46%'; lb.style.top = '78%'; lb.innerHTML = LOG_IC.card.replace('<svg', '<svg width="40" height="40"');
  let picked = false; lb.onclick = () => { picked = true; lb.classList.add('got'); }; $('lbItems').append(lb);
  await ST.guide(lb, '點日誌卡', () => picked || $('lobby').hidden, 'above');
  const diary = await flipCard(DIARY, '<img src="art/card-diary-photo.webp" alt="">');
  await diary.flip('翻到背面');
  await ST.talk([['me', '照片裡的牠，看起來好開心。'], ['ai', '嗯。'], ['me', '溫溫……為什麼叫溫溫？'], ['ai', '不知道耶。牠看起來是水做的，摸起來應該冰冰的才對。']]);
  await diary.close(); lb.remove();
  await ST.wait(1500);   // 12-17 GPT 試玩：停一下，讓玩家看一眼空蕩蕩的大廳（F11：關掉卡片，看著空窗）
  await ST.talk([['me', '那牠剛剛……是不是以為有人回來了？'], ['think', '（結果跑來一看……又跑掉了。）']]);
  await ST.wait(600);
  await ST.talk([['ai', '船長。'], ['ai', '我們試試看，能不能讓牠再過來一次？'], ['ai', '牠好像很喜歡唱歌……就用歌聲叫牠回來吧！'], ['me', '誰唱？我唱嗎？'], ['ai', '當然，你是這附近唯一的人類了。']]);
  // 唱歌失敗：F13 玩家自己點 3 下，每點一下冒一個歪掉的音符，點完才出整句
  const bad = document.createElement('div'); bad.className = 'st-badsong'; ST.layer.append(bad);
  await singBad(bad, 3);
  // 12-16 使用者：玄鳳可能還在蛋裡（或送走了），主角還不知道牠叫玄鳳 → 孵出來了才叫名字
  const tiel = tielBird(), egg = tielEgg(), doodle = {};
  await ST.talk([['me', '啦～啦啦～♪　啦～～啦♪'], ['ai', '嗯……我想，我們還是換個方式好了。', null, { fx: () => bad.remove() }], ['me', '喂。'],
    ...(tiel ? [['ai', '船上不是有一隻很會吹口哨的鳥嗎？'], ['me', '啊，用冠羽孵出的那隻小鳥？'], ['ai', '沒錯，玄鳳！我早就想聽牠唱了。']]
      : egg ? [['ai', '培育機裡那顆冠羽的蛋，資料上說，會孵出很會吹口哨的鳥。'], ['me', '可是還沒孵出來耶。'], ['ai', '我也等不及了，好想聽牠吹口哨。']]
      : [['ai', '還記得嗎？兩管冠羽，會孵出很會吹口哨的鳥。'], ['me', '那就來孵一隻吧。'], ['ai', '好耶，我早就想聽聽看了。']]),
    ['ai', '對了，剛剛那張點心盤的設計圖，角落好像還畫了什麼。', null, { fx: () => { doodle.close = zoomCard('<img class="r43" src="art/card-plate-doodle.webp" alt="">'); } }], ['me', '……是牠耶。嘴巴旁邊還有鬆餅屑。'],   // F14：放大設計圖的角落
    ['ai', `唱歌加點心，我想好作戰計畫了：\n・在空地放「暖暖點心盤」\n・帶${tiel ? '玄鳳' : '會吹口哨的鳥'}下來唱歌\n・等溫溫來吃的時候……`, null, { fx: () => doodle.close && doodle.close.then(c => c()) }], ['me', '的時候？'], ['ai', '抓住牠。'], ['me', '等等，牠都已經嚇跑一次了耶。'], ['ai', '那……用軟軟的籃子？我會小心的。'], ['me', '說好了喔，牠要是害怕，就馬上放開。'], ['ai', '嗯，說好了。']]);
  r9().window = 1; save();
  for (const k of ['diary', 'runner', 'plan']) await noteAdd(k);   // 12-16 手冊
  $('lobby').hidden = true; renderPlanet();   // 破大廳沒有出口鈕：說完回到星球
}
// 12-23 劇情檢查 F13：主角自己唱（點 n 下，每點一下在點的地方冒一個歪掉的音符）
// 12-24 第二輪（阿凱）：點了看不出有沒有算到 → 音符從手指點的地方冒出來，提示後面寫「♪ 1/3」
function singBad(box, n) {
  const say = k => `點一點，唱給牠聽　♪ ${k}/${n}`, stop = ST.hint(say(0)), h = ST.layer.querySelector('.st-hint'), c = document.createElement('div'); c.className = 'st-catch'; ST.layer.append(c);
  return new Promise(ok => { let k = 0;
    c.onclick = e => { const R = phone.getBoundingClientRect(), s = R.width / 390, i = document.createElement('i');
      i.textContent = ['♪', '♫', '♬'][k % 3]; i.style.left = Math.min(350, Math.max(6, (e.clientX - R.left) / s - 16)) + 'px'; i.style.top = Math.min(790, Math.max(6, (e.clientY - R.top) / s - 24)) + 'px'; box.append(i);
      if (h) h.textContent = say(k + 1);
      if (++k >= n) { c.onclick = null; stop(); setTimeout(() => { c.remove(); ok(); }, 700); } }; });
}
// 修理途中的提醒：每件事只說一次（state.story.r9）
let outLater = false, outRoomSaid = false, outGuideAt = 0;   // 教放鳥出來玩：這次出來教過了／房間提醒過了（每次打開遊戲一次）／上次在外面圈家具的時間
function repairNudge() {
  if (view !== 'planet') outLater = false;
  if (!G.lobbyDone(state) || storyBusy) return;
  const f = r9(), R = rp(), lv = G.chargeLevel(state, now());
  const once = (k, lines) => { f[k] = 1; save(); storyBusy = true; ST.talk(lines).then(() => storyBusy = false); };
  const calm = view === 'hub' || view === 'room' || view === 'planet' || view === 'lab';
  if (!f.window && R.fixed.panel && R.fixed.dome) {
    if (met() || R.fixed.battery) { f.window = 1; save(); }   // 舊存檔已經認識溫溫
    else { if (view === 'planet') { storyBusy = true; stWindow().finally(() => storyBusy = false); } return; }
  }
  if (f.window && !f.teacup) { if ((view === 'room' || view === 'planet') && $('lobby').hidden) { storyBusy = true; stTeacup().finally(() => storyBusy = false); } if (!f.teacup) return; }
  if (!f.warm && state.genes.warm !== undefined) return once('warm', [['ai', '還記得溫溫送的那顆暖芽嗎？跟泰拉星的基因配配看，說不定會孵出新的鳥。']]);
  if (!f.more && f.teacup && !(R.fixed.battery && !f.charge) && state.birds.length < SEND_MIN && !state.incubator && calm && view !== 'lab' && !$('rosterVeil').classList.contains('show'))   // 12-16 等羽毛的空檔提醒多孵；12-24 第二輪 bug 2：裝好電池後等「三個地方都修好了」講完
    return once('more', [['ai', '等羽毛的時候，要不要再孵幾隻？'], ['ai', G.boostLeft(state, now()) > 0 ? '實驗室的黃燈還亮著，正是時候！' : '船上熱鬧一點，鳥鳥也比較開心。']]);
  if (f.sendLater && G.stationCount(state)) { f.sendLater = 0; save(); }   // 自己送過了
  if (f.sendLater && G.shipCount(state) >= SEND_MIN && idleBirds().length && view === 'planet') {
    storyBusy = true;
    (async () => {
      await ST.talk([['ai', '房間熱鬧多了耶！要不要找一隻去陪小管家？']]);
      if ($('lobby').hidden) await ST.guide(() => seePlanet($('station')), '去太空站', () => !$('lobby').hidden || view !== 'planet', 'above', false);
      if (!$('lobby').hidden) await stSend();
    })().finally(() => storyBusy = false);
    return;
  }
  if (!f.stand && !R.parts.stand && !R.fixed.panel && state.feathers >= G.PARTS.stand.price && calm) {   // 12-23 劇情檢查 F10：AI 不講在哪個分頁 → 圈設計室，進去以後「特殊」分頁閃一下
    f.stand = 1; save(); storyBusy = true;
    (async () => {
      await ST.talk([['ai', '羽毛夠了！可以先印太陽能板的支架囉。']]);
      const from = view; await ST.guide($('navShop'), '去設計室', () => ![from, 'hub'].includes(view), 'above', false);
      if (view === 'shop') { const stop = ST.coach($('partTab'), '', 'below', false); await ST.wait(1600); stop(); }
    })().finally(() => storyBusy = false);
    return;
  }
  if (!f.glass && R.fixed.panel && !R.parts.glass && !R.fixed.dome && state.feathers >= G.PARTS.glass.price && calm) return once('glass', [['ai', '羽毛也夠印圓頂的玻璃片了！']]);
  if (!f.battery && (R.parts.battery || R.fixed.battery)) return once('battery', [['me', '謝謝你，溫溫。']]);
  if (!f.charge && lv != null && lv < 1 && view === 'planet') return once('charge', [['ai', '三個地方都修好了！太陽能板開始充電囉。'], ['ai', '……溫溫一直盯著太空站看耶。', null, { fx: () => flash($('alien'), 'gaze', 4500) }]]);   // 12-24 第二輪 A4：先不提孵蛋（暖芽另有提醒），溫溫停下來看
  if (!f.power && lv === 1 && view === 'planet') { storyBusy = true; stPower().finally(() => { powerFx = null; storyBusy = false; renderPlanet(); }); return; }
  const atHome = state.docked === G.STATION_HOME;   // 12-19 空地、溫溫只在叢林星：停在別顆星球時不講這兩段
  if (G.isOpen(state, 'station') && !G.isOpen(state, 'outdoor') && view === 'planet' && atHome && $('lobby').hidden) {   // 12-15 第 11 段：溫溫的事結束 → 戶外什麼家具都能擺，船上的鳥會出來玩
    storyBusy = true;
    ST.talk([['ai', '船長，溫溫好像把我們當朋友了！'], ['ai', '這裡很安全。\n讓鳥鳥也下來玩吧！']])
      .then(() => { openSys('outdoor'); G.settle(state, now()); save(); syncBirds(true); renderPlanet(); })   // 自由的鳥馬上飛出來
      .finally(() => storyBusy = false);
    return;
  }
  // 12-28 使用者改規則：自由的鳥自己會出來 → 看到牠們在外面玩就講特產、羽毛；大家都被留在房間，才教從點心盤帶一隻出來
  // （12-16 使用者：教學不替玩家選留在房間的鳥；這次沒放完（取消、走開）先不催（outLater），下次出來只再圈家具、不重講）
  if (G.isOpen(state, 'outdoor') && !f.outSeat && view === 'planet' && atHome && $('lobby').hidden && $('seatPick').hidden && pcard == null && !outLater) {
    const outs = () => outBirds(), S = rp().slots, i = S.findIndex(Boolean);
    if (!outs().length && i < 0) return;   // 點心盤收回了、也還沒擺別的：等擺好
    outLater = true; outGuideAt = Date.now(); storyBusy = true;
    (async () => {
      if (!outs().length) {
        if (!f.outAsk) { f.outAsk = 1; save(); await ST.talk([['ai', '大家都待在房間耶。\n船長，想帶誰出來玩？']]); }
        await ST.guide(() => seePlanet(pLayer.querySelector('.p-furn')), S[i].id === 'teacup' ? '點點心盤' : '點家具', () => !$('seatPick').hidden || view !== 'planet' || !$('lobby').hidden, 'above', false);   // 12-28 走進太空站大廳也收掉（手指圈會留在大廳空的地方）
        if ($('seatPick').hidden) return;
        await ST.until(() => seatDraft.some(u => u != null) || $('seatPick').hidden);
        if ($('seatPick').hidden) return;
        await ST.guide($('seatClose'), '按「完成」', () => $('seatPick').hidden, 'above', false);
        if (!outs().length) return;   // 按了取消：下次出來再圈
        await ST.wait(1500);
      } else await ST.wait(1200);
      if (view !== 'planet' || !$('lobby').hidden) { outLater = false; return; }
      f.outSeat = 1; save();
      const b = outs()[0], e = b && birdOf(b.uid); if (e) seePlanet(e.el);
      await ST.talk([['me', `${b ? callName(b) : '鳥鳥'}出來玩了！`], ['ai', `外面玩的鳥鳥，會幫我們找${G.PLANETS[G.STATION_HOME].name}的特產「${G.goodsName()}」。`], ['ai', `找到的會放在地上，記得來撿喔。\n先存著，實驗室會用得到！`],
        ['me', '那羽毛呢？'], ['ai', '羽毛要在房間才撿得到。\n想讓誰留在房間，就把牠放到房間的家具上吧。']]);
    })().finally(() => storyBusy = false);
    return;
  }
  if (G.isOpen(state, 'outdoor') && !f.outSeat && !outRoomSaid && view === 'room' && atHome && !arranging && labIdle() && $('seatPick').hidden && Date.now() - outGuideAt > 60000) {   // 12-24 使用者：在房間等羽毛的人不會出門
    outRoomSaid = true; storyBusy = true;
    (async () => { await ST.talk([['ai', outBirds().length ? '鳥鳥在外面玩得好開心，\n我們也去看看吧？' : '大家都待在房間耶，\n帶誰出去找溫溫玩吧？']]); await ST.guide($('outBtn'), '外出', () => !['room', 'hub'].includes(view), 'above', false); })().finally(() => storyBusy = false);
    return;
  }
  if (f.power && !G.isOpen(state, 'station') && lv === 1 && view === 'planet' && $('lobby').hidden) {   // 第 10 段：圈太空站，進去看看
    storyBusy = true;
    ST.guide(() => seePlanet($('station')), '進去看看', () => !$('lobby').hidden || view !== 'planet', 'above', false).then(() => storyBusy = false);
  }
}
setInterval(storyFree, 1500);
const STEPS = { cryo: stCryo, meet: stMeet, lonely: stLonely, lab: stLab, egg: stEgg, palms: stPalms, print: stPrint, place: stPlace, seat: stSeat, visit: stVisit, second: stSecond, dex: stDex, quake: stQuake };
let booting = false;   // 剛打開、還在等主畫面的圖：這時 view 還是 room，房間的劇情先不要開始（手機慢時會提早跳出來）
async function runStory() {
  applyGates();
  if (!at('lab') && view !== 'room') showView('room');
  if (at('dex')) { booting = true; await Promise.race([Promise.all([ST.until(() => $('hubSky').firstChild), ...[...hub.querySelectorAll('img')].map(i => i.decode().catch(() => {}))]), ST.wait(2500)]); if (view === 'room') showView('hub'); booting = false; }   // 先等圖好（不然會看到缺一塊的船、沒有天空）；網路太慢就先開，天空到了再淡進來
  while (STEPS[state.story.step]) await STEPS[state.story.step]();
}
// 12-16 手冊、探索：舊存檔已經走過的劇情補記進去（看過，不亮新）
(() => { const f = state.story.r9 || {}, n = notes(), s = spotsSeen(), add = k => { if (!(k in n)) n[k] = 1; };
  if (f.cold) { add('spring'); s.spring = 1; } if (f.window) for (const k of ['diary', 'runner', 'plan']) add(k);
  if (G.lobbyDone(state)) s.station = 1; if (Object.keys(n).length) state.story.watch = 1; renderWatch(); renderSpots(); })();
runStory();

setInterval(dreamCheck, 1500);   // 12-18 記憶：回到房間時播還沒播的夢
// 12-21 劇情要說話、圈東西時：收起拍照模式、縮回原大小（教學圈的位置才對）；相機鈕在劇情、擺設時藏起來
new MutationObserver(() => { if (ST.layer.childElementCount) { snapOff(); zoomOff(); } zoomUi(); }).observe(ST.layer, { childList: true });
setInterval(zoomUi, 500);
renderMemSpots();
