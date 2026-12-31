import { budgieGenes, colorKind, SPECIES } from './core.js?v=20261231b';
import { REGION_ART } from './art-regions.js?v=20261231b';

// 圖片處理：換色（花色）、線條統一（需求 N4）、眨眼圖。每種組合只做一次，結果放快取。
// 做法來源：style-mockups/v5-花色小樣.html、v8-線條統一.html

export const LINE = [123, 85, 71];          // 原圖的線條色 #7b5547（用這個顏色認線條）
// 12-18 使用者：線很深、存在感太重 → 畫出來的線淡 15%（#8f6f63）。原圖的線也一起換成這個顏色
export const LINE_PAINT = LINE.map(v => Math.round(v + (255 - v) * .15));
export const SCREEN_LINE = 1.75;            // 畫面上最粗的線（玄鳳；量過：家具 1.74px）
// 12-18 使用者：小鳥的線吃掉太多面積（太平洋 47%、小鸚 33%）→ 線的粗細跟著體型：玄鳳 1.75px，越小越細，× √(身高 ÷ 玄鳳身高)，最粗 1.75、最細 1。
// 身高＝頭頂到腳在畫面上多高（照遊戲平常的大小：寬 62 × scale × size）。比較圖：style-mockups/線條比較.html
const bodyH = a => (a.foot.y * 1024 - a.headTop) * 62 * a.scale * (a.size || 1) / 1536;
export function lineOf(species) {
  const a = BIRD_ART[species] || BIRD_ART.tiel, t = BIRD_ART.tiel;
  return Math.max(1, SCREEN_LINE * Math.min(1, Math.sqrt(bodyH({ ...a, size: a.size || SPECIES[species]?.size }) / bodyH({ ...t, size: SPECIES.tiel.size }))));   // 最細 1px
}

// 每張鳥圖的資料（量過）。eye：眼睛位置，眨眼和「眼睛不加粗」用。
// foot：兩腳中間的位置（佔圖寬、圖高的比例），鳥用這點站在家具上。
// headTop：頭（含冠羽）最上面的 y，鑽窩時用來決定露出多少。
// scale：畫面寬度要乘多少，鳥身才跟舊的短尾圖一樣大（長尾圖比較寬）。
export const BIRD_ART = {
  // 12-12 玄鳳第 2 版（GPT：飛羽分層、尾巴往下、平背圓胸）；花紋範圍照新圖重量
  tiel: { src: 'art/01-cockatiel-v2.webp', line: 15, eye: { x: 351, y: 383, r: 22 }, foot: { x: 472 / 1536, y: 796 / 1024 }, headTop: 14, scale: 1.55, faceRegion: 'face',
    // 花紋範圍（佔圖寬高比例，量過）。派特有三種樣式，每隻隨機：
    // 淡斑（灰身體上幾塊淡斑）、留灰翅（身體淡黃、翅膀留一塊灰，使用者家的玄鳳）、灰塊（身體淡黃、隨機留幾塊灰）
    pied: { x0: .15, x1: .45, y0: .48, y1: .76, r0: .035, r1: .07, wing: { x: .40, y: .60, rx: .16, ry: .09 } }, pearl: { x0: .3, x1: .62, y0: .48, y1: .74, step: .035 } },
  // 虎皮（12-10 定稿，ChatGPT 第 6 張）。線寬、眼睛、腳量過；face＝閉眼時蓋眼睛用的臉色（黃臉罩）；
  // tail＝尾巴範圍：原圖尾巴外框很細，程式補咖啡色外框。花色換色還沒做（只有野生型綠）
  budgie: { src: 'art/03-budgie.webp', line: 13, eye: { x: 360, y: 258, r: 21 }, foot: { x: 476 / 1536, y: 792 / 1024 }, headTop: 65, scale: 1.25, faceRegion: 'face', face: [248,232,120],
    tail: { x0: .47, x1: .8, y0: .6, y1: 1 }, outer: true,
    // 換色用的位置（原圖像素，量過）：嘴不換色；頭紋＝歐泊要拿掉的紋；臉罩＝黃臉用；腰＝翅膀下、肚子後面那塊（派特留綠、雙亮片留一點灰）
    zones: { beak: [205, 268, 285, 352], headBars: { y1: 345, x0: 370 }, wing: { x0: 480, y0: 330 }, back: { x: 690, y: 700, rx: 115, ry: 72 },
      piedArea: [230, 900, 380, 760] } },
  // 白腹凱克（12-11 ChatGPT 畫，下巴黃色我修過）。眼睛是粉紅眼圈裡的豆豆眼：閉眼時用眼圈的粉紅蓋住（face）。
  // 圖比玄鳳矮壯：scale 調到站起來跟玄鳳差不多高（size 1.22 × scale 1.15）。花色還沒做（只有原色）
  caique: { src: 'art/08-caique.webp', line: 15, eye: { x: 615, y: 234, r: 26 }, foot: { x: 687 / 1536, y: 966 / 1024 }, headTop: 64, scale: 1.15, faceRegion: 'face', face: [252,187,189] },
  // 小鸚（12-11 ChatGPT 畫，細白眼圈我拿掉了）＋兩種牡丹（同一張換色、加白色大眼圈，style-mockups/tools-art/lovebird.cjs）。
  // 位置都一樣；閉眼時小鸚用臉的粉紅蓋、牡丹用白眼圈的白蓋
  love:    { src: 'art/12-lovebird.webp', line: 15, eye: { x: 621, y: 335, r: 30 }, foot: { x: 697 / 1536, y: 902 / 1024 }, headTop: 144, scale: 1.22, faceRegion: 'face', face: [252,162,146] },
  fischer: { src: 'art/13-fischer.webp',  line: 15, eye: { x: 621, y: 335, r: 30 }, foot: { x: 697 / 1536, y: 902 / 1024 }, headTop: 144, scale: 1.22, faceRegion: 'face', face: [250,248,244] },
  masked:  { src: 'art/14-masked.webp',   line: 15, eye: { x: 621, y: 335, r: 30 }, foot: { x: 697 / 1536, y: 902 / 1024 }, headTop: 144, scale: 1.22, faceRegion: 'face', face: [250,248,244] },
  // 金太陽（12-11 ChatGPT 第 3 張：飛羽分層、尾羽分根、尾巴照虎皮往下斜）。閉眼用灰白眼圈的顏色蓋；尾巴長，scale 照身體寬度算
  sun:     { src: 'art/15-sunconure.webp', line: 15, eye: { x: 406, y: 270, r: 30 }, foot: { x: 519 / 1536, y: 870 / 1024 }, headTop: 57, scale: 1.35, faceRegion: 'face', face: [232,222,212] },
  // 小太陽（12-11 ChatGPT 第 1 張，附金太陽定稿當參考）。閉眼用奶油白眼圈的顏色蓋
  gcc:     { src: 'art/16-gcc.webp', line: 15, eye: { x: 400, y: 229, r: 30 }, foot: { x: 525 / 1536, y: 756 / 1024 }, headTop: 51, scale: 1.5, faceRegion: 'face', face: [236,224,210] },
  // 黑頭凱克：白腹凱克的圖換色做的（style-mockups/tools-art/bhcaique.cjs），位置都一樣；閉眼用灰色眼圈蓋
  bhcaique: { src: 'art/10-bhcaique.webp', line: 15, eye: { x: 615, y: 234, r: 26 }, foot: { x: 687 / 1536, y: 966 / 1024 }, headTop: 64, scale: 1.15, faceRegion: 'face', face: [178,172,186] },
  // 12-18 新鳥 4 種（新開的 ChatGPT 對話、附遊戲原圖畫，出圖單-新鳥6種.md；原圖 ai-art/30、33、34、35）。線寬、眼睛用 tools-art/art-measure.cjs 量，
  // 頭頂、腳（兩腳中間、腳底往上 8）照舊鳥的量法；scale 照比較圖（比較/名字.json：真實全長 × 每公分 2.72 px），房間裡跟比較圖一樣大。
  // 太平洋在原圖裡畫得小（只佔中間），scale 大一點就好。圖鑑格子裡看起來小一圈，使用者 12-18：照原本的就好（放大後太大）。
  // face＝閉眼時蓋眼睛的顏色。還沒有睡覺、飛行圖和花色
  parrotlet: { src: 'art/30-parrotlet.webp', line: 14, eye: { x: 643, y: 381, r: 29 }, foot: { x: 711 / 1536, y: 858 / 1024 }, headTop: 230, scale: 1.34, faceRegion: 'face', face: [211,230,111] },
  bourke:    { src: 'art/33-bourke.webp',    line: 13, eye: { x: 397, y: 257, r: 26 }, foot: { x: 516 / 1536, y: 795 / 1024 }, headTop: 60,  scale: 1.21, faceRegion: 'face', face: [247,238,236] },
  monk:      { src: 'art/34-monk.webp',      line: 15, eye: { x: 455, y: 249, r: 29 }, foot: { x: 569 / 1536, y: 810 / 1024 }, headTop: 56,  scale: 1.32, faceRegion: 'face', face: [227,220,221] },
  // 彩虹吸蜜的橘紅圈是虹膜：r 量到圈的外緣，閉眼時連圈一起用臉的藍紫蓋
  lorikeet:  { src: 'art/35-lorikeet.webp',  line: 15, eye: { x: 379, y: 266, r: 30 }, foot: { x: 539 / 1536, y: 818 / 1024 }, headTop: 54,  scale: 1.21, faceRegion: 'face', face: [126,121,206] },
  // 塞內加爾（12-18 定稿 ai-art/36-senegal-gpt.png）：黃眼睛是虹膜圈。r＝瞳孔（張開照這個不加粗），cover＝黃圈外緣，閉眼時整圈用頭上的深灰蓋掉、閉眼線跟別隻一樣長
  senegal:   { src: 'art/36-senegal.webp',   line: 16, eye: { x: 606, y: 257, r: 27, cover: 41 }, foot: { x: 685 / 1536, y: 948 / 1024 }, headTop: 58,  scale: 1.12, faceRegion: 'face', face: [92,83,84] },
  // 麥耶氏（12-19 GPT 一次定稿 ai-art/37-meyers-gpt.png，附白腹凱克畫）：眼睛跟塞內加爾一樣是虹膜圈（橘紅細圈）。r＝瞳孔，cover＝橘紅圈外緣，閉眼時整圈用頭上的灰蓋掉。
  // 腳＝兩腳中間、腳底往上 8；scale：真實 21 cm、跟塞內加爾（23 cm）同一屬 → 頭到腳畫面上是塞內加爾的 0.93 倍。還沒有花色、睡覺、飛行圖
  meyers:    { src: 'art/37-meyers.webp',    line: 18, eye: { x: 635, y: 276, r: 25, cover: 36 }, foot: { x: 710 / 1536, y: 922 / 1024 }, headTop: 98,  scale: 1.21, faceRegion: 'face', face: [147,128,125] },
  // 12-30 中型鳥三種（ai-art/147～155，先用 tools-art/norm-bird.cjs 把三種姿勢的顏色調成一樣、眼珠縮小一點）：眼睛都有一圈（淡黃、橘、淡藍），閉眼時整圈蓋掉。
  // scale：真實全長比塞內加爾（23 cm）多四成，頭到腳畫面上是它的 1.35 倍左右（戈芬 1.3 倍）
  grey:      { src: 'art/95-grey.webp',      line: 15, eye: { x: 502, y: 258, r: 24, cover: 35 }, foot: { x: 640 / 1536, y: 920 / 1024 }, headTop: 60,  scale: 1.13, faceRegion: 'face', face: [246,242,241] },
  amazon:    { src: 'art/96-amazon.webp',    line: 18, eye: { x: 461, y: 286, r: 24, cover: 37 }, foot: { x: 610 / 1536, y: 922 / 1024 }, headTop: 55,  scale: 1.14, faceRegion: 'face', face: [252,211,71] },
  goffin:    { src: 'art/97-goffin.webp',    line: 15, eye: { x: 479, y: 339, r: 24, cover: 37 }, foot: { x: 618 / 1536, y: 908 / 1024 }, headTop: 93,  scale: 1.23, faceRegion: 'face', face: [248,240,234] },
};
// 特殊姿勢圖（12-11）：凱克頭貼地滑行。open＝平常（眼睛我改成張開）、happy＝偶爾瞇眼（GPT 原圖）。
// foot＝兩腳中間、腳底的位置（原圖像素，量過），對齊站姿圖的腳，換圖時鳥才不會跳位置。兩張圖比例一樣（眼圈大小量過差不多）
export const SURF_ART = {
  caique: { open: 'art/09-caique-surf.webp', happy: 'art/09-caique-surf-happy.webp', foot: { x: 713, y: 822 }, cheek: 380, line: 15, eye: { x: 421, y: 683, r: 22 } },   // cheek＝臉頰貼地那點的 x（傾斜時用）；eye＝張開那張的眼睛（量過）
  bhcaique: { open: 'art/11-bhcaique-surf.webp', happy: 'art/11-bhcaique-surf-happy.webp', foot: { x: 713, y: 822 }, cheek: 380, line: 15, eye: { x: 421, y: 683, r: 22 } },
};
// 睡覺圖（12-12 ChatGPT 畫：頭轉到背後、臉朝右埋在背上、單腳）。跟站姿圖同比例（附站姿圖給 GPT 畫，線寬量過差不多）。
// foot＝看得到的那隻腳的腳底（原圖像素，量過），對齊站姿圖的腳。牡丹、黑頭凱克是換色做的（tools-art/lovebird.cjs、bhcaique.cjs 加 sleep）；
// 凱克那張的黃和線條也統一成站姿圖的顏色（bhcaique.cjs sleep-fix）。金太陽是仰躺，只在蛋糕屋頂睡（main.js）。
// 玄鳳的派特、珍珠範圍，虎皮的換色位置，照睡覺圖重量
export const SLEEP_ART = {
  tiel: { src: 'art/17-tiel-sleep.webp', foot: { x: 436, y: 809 }, line: 15,
    pied: { x0: .18, x1: .42, y0: .45, y1: .74, r0: .035, r1: .07, wing: { x: .365, y: .51, rx: .16, ry: .09 } }, pearl: { x0: .25, x1: .56, y0: .42, y1: .66, step: .035 } },
  // 虎皮：臉朝右，額頭在右邊（頭紋從後腦往額頭留，fx、fy＝額頭）；翅膀＝頭下面整片黃黑紋；喉嚨點在左下不算翅膀
  budgie: { src: 'art/19-budgie-sleep.webp', foot: { x: 409, y: 780 }, line: 13, outer: true, eye: { x: 0, y: 0, r: 0 },
    tail: { x0: .45, x1: .85, y0: .66, y1: 1 }, tailLine: [60, 78, 82],
    zones: { beak: [610, 700, 295, 345], headBars: { y1: 300, x0: 200, fx: 620, fy: 230 }, isWing: (x, y) => (y > 345 && x > 440) || y > 420,
      back: { x: 600, y: 650, rx: 90, ry: 60 }, piedArea: [240, 880, 400, 740] } },
  love:     { src: 'art/20-lovebird-sleep.webp', foot: { x: 559, y: 884 }, line: 15 },
  fischer:  { src: 'art/20-fischer-sleep.webp',  foot: { x: 559, y: 884 }, line: 15 },
  masked:   { src: 'art/20-masked-sleep.webp',   foot: { x: 559, y: 884 }, line: 15 },
  caique:   { src: 'art/21-caique-sleep.webp',   foot: { x: 551, y: 889 }, line: 15 },
  bhcaique: { src: 'art/21-bhcaique-sleep.webp', foot: { x: 551, y: 889 }, line: 15 },
  gcc:      { src: 'art/23-gcc-sleep.webp',      foot: { x: 433, y: 807 }, line: 15 },
  // 12-19 新鳥 5 種（GPT 附站姿＋玄鳳睡覺圖畫，ai-art/3x-*-sleep-gpt.png）：foot＝看得到那隻腳的腳底往上 4（量過）
  parrotlet: { src: 'art/30-parrotlet-sleep.webp', foot: { x: 555, y: 815 }, line: 16 },
  bourke:    { src: 'art/33-bourke-sleep.webp',    foot: { x: 497, y: 807 }, line: 15 },
  monk:      { src: 'art/34-monk-sleep.webp',      foot: { x: 460, y: 795 }, line: 16 },
  lorikeet:  { src: 'art/35-lorikeet-sleep.webp',  foot: { x: 459, y: 802 }, line: 16 },
  senegal:   { src: 'art/36-senegal-sleep.webp',   foot: { x: 568, y: 944 }, line: 18 },
  grey:      { src: 'art/95-grey-sleep.webp',      foot: { x: 560, y: 896 }, line: 19, scale: 1.05 },
  amazon:    { src: 'art/96-amazon-sleep.webp',    foot: { x: 462, y: 786 }, line: 18, scale: 1.22 },
  goffin:    { src: 'art/97-goffin-sleep.webp',    foot: { x: 522, y: 842 }, line: 17, scale: 1.04 },
};
// 飛行圖（12-11 ChatGPT 畫，一張兩格：左＝翅膀往上、右＝翅膀往下，臉朝左）。量過：
// box＝以眼睛為原點的裁切範圍（兩格都用，眼睛對齊身體就不會跳）；eyes＝兩格眼睛在原圖的位置；
// eyeScale＝站姿圖眼睛直徑 ÷ 飛行圖眼睛直徑（41÷26），用來讓飛的鳥跟站著的一樣大；line＝原圖線寬。
// 以下位置都是裁切後的座標（眼睛在 -box[0], -box[1]）。
export const FLY_ART = {
  tiel: { src: 'art/fly-cockatiel.webp', line: 10, box: [-152, -372, 679, 477], eyes: [[178, 398], [1041, 398]], eyeScale: 41 / 26,
    eye: { x: 152, y: 372, r: 13 },
    pied: { x0: .11, x1: .4, y0: .51, y1: .67, r0: .041, r1: .082, wing: { x: .3, y: .58, rx: .187, ry: .069 } }, pearl: { x0: .15, x1: .45, y0: .5, y1: .68, step: .041 } },
  // 虎皮兩格翅膀位置不同，換色的區域各一份：翅膀往上＝頭後面整片是翅膀；往下＝身體下半是翅膀
  budgie: { src: 'art/fly-budgie.webp', line: 13, box: [-140, -367, 672, 529], eyes: [[199, 364], [1024, 366]], eyeScale: 40.5 / 26, outer: true,
    eye: { x: 140, y: 367, r: 13 },
    frames: [
      { zones: { beak: [0, 80, 382, 437], headBars: { y1: 422, x0: 146, x1: 240, fy: 280, minN: 120 }, isWing: (x, y) => x > 240,
        back: { x: 330, y: 547, rx: 80, ry: 50 }, piedArea: [60, 440, 437, 667], piedBand: { x: 267, y: 533, rx: 190, ry: 44 }, piedR: 35 } },
      { zones: { beak: [0, 80, 382, 437], headBars: { y1: 422, x0: 146, x1: 380, fy: 280, minN: 120 }, isWing: (x, y) => (y > 427 && x > 140) || y > 497,
        back: { x: 370, y: 457, rx: 60, ry: 45 }, piedArea: [60, 440, 437, 667], piedBand: { x: 267, y: 533, rx: 190, ry: 44 }, piedR: 35 } }] },
  // 12-17 ChatGPT 畫：小鸚、白腹凱克、金太陽、小太陽；費氏、黃領、黑頭凱克是用色塊圖換色（tools-art/fly-recolor.cjs）。
  // eyeScale 這幾種用「眼睛、眼睛到頭頂、眼睛到嘴前緣」三個比例的平均（金太陽飛行圖眼睛畫得比較小，只看眼睛會太大隻）。
  ...Object.fromEntries(['love', 'fischer', 'masked'].map(k => [k, { src: 'art/fly-' + (k === 'love' ? 'lovebird' : k) + '.webp', line: 10,
    box: [-135, -273, 477, 473], eyes: [[307, 341], [1109, 343]], eyeScale: 1.48, eye: { x: 135, y: 273, r: 20 } }])),
  ...Object.fromEntries(['caique', 'bhcaique'].map(k => [k, { src: 'art/fly-' + k + '.webp', line: 10,
    box: [-143, -264, 501, 514], eyes: [[311, 330], [1118, 330]], eyeScale: 1.53, eye: { x: 143, y: 264, r: 18 } }])),
  sun: { src: 'art/fly-sun.webp', line: 10, box: [-139, -287, 625, 524], eyes: [[276, 336], [1080, 336]], eyeScale: 1.72, eye: { x: 139, y: 287, r: 16 } },
  // 小太陽站姿的黑眼珠在白眼圈中心右邊 14px（BIRD_ART.eye 是白眼圈中心）；飛行圖黑眼珠在正中間 → 對齊站姿的黑眼珠（at）
  gcc: { src: 'art/fly-gcc.webp', line: 10, box: [-140, -276, 623, 515], eyes: [[289, 331], [1096, 333]], eyeScale: 1.39, eye: { x: 140, y: 276, r: 20 }, at: { x: 414, y: 224 } },
  // 12-19 新鳥 5 種（GPT 附站姿畫，ai-art/fly-*-gpt.png）。box＝兩格不透明範圍（以眼睛為原點）外加 12；eyeScale 量法同上（吸蜜的站姿眼睛量到橘紅圈，只用另外兩個比例）
  parrotlet: { src: 'art/fly-parrotlet.webp', line: 13, box: [-152, -242, 460, 439], eyes: [[341, 365], [1144, 365]], eyeScale: 1.23, eye: { x: 152, y: 242, r: 23 } },
  bourke:    { src: 'art/fly-bourke.webp',    line: 13, box: [-128, -301, 586, 441], eyes: [[284, 373], [1060, 373]], eyeScale: 1.52, eye: { x: 128, y: 301, r: 17 } },
  monk:      { src: 'art/fly-monk.webp',      line: 12, box: [-145, -293, 574, 454], eyes: [[283, 372], [1078, 372]], eyeScale: 1.6, eye: { x: 145, y: 293, r: 18 } },
  lorikeet:  { src: 'art/fly-lorikeet.webp',  line: 12, box: [-141, -313, 582, 462], eyes: [[262, 376], [1075, 375]], eyeScale: 1.59, eye: { x: 141, y: 313, r: 13 } },
  senegal:   { src: 'art/fly-senegal.webp',   line: 13, box: [-148, -301, 501, 486], eyes: [[278, 358], [1072, 358]], eyeScale: 1.69, eye: { x: 148, y: 301, r: 16 } },
  // 12-30 中型鳥：box＝兩格不透明範圍外加 12；eyeScale＝眼睛、眼睛到頭頂、眼睛到嘴前緣三個比例的平均
  grey:      { src: 'art/fly-grey.webp',      line: 12, box: [-161, -304, 678, 832], eyes: [[269, 342], [1100, 342]], eyeScale: 1.5, eye: { x: 161, y: 304, r: 16 } },
  amazon:    { src: 'art/fly-amazon.webp',    line: 11, box: [-157, -298, 667, 813], eyes: [[270, 349], [1084, 349]], eyeScale: 1.59, eye: { x: 157, y: 298, r: 16 } },
  goffin:    { src: 'art/fly-goffin.webp',    line: 12, box: [-138, -293, 621, 790], eyes: [[306, 366], [1087, 366]], eyeScale: 1.46, eye: { x: 138, y: 293, r: 17 } },
};
// 原圖區域顏色（v5 量過）
const BASE = { body: [184,168,168], face: [248,232,152], wing: [248,232,232], cheek: [248,152,104] };

// 還沒有圖的品種：先借玄鳳的圖換成那個品種的顏色（暫時，畫好就換）
export const SPECIES_COLORS = {
  tiel:   {},
  budgie: {},
};

// 花色基因的顏色（v5 花色小樣量過；基因名單在 core.js COLOR_GENES）
const GENE_RGB = {
  tiel: {
    body: { normal: {}, cinnamon: { body: [200,176,156] }, silver: { body: [206,204,212] }, fallow: { body: [220,196,170] }, lutino: { body: [252,240,196], wing: [255,248,220] } },
    face: { normal: {}, pastel: { face: [252,240,200], cheek: [250,190,160] }, ycheek: { cheek: [250,210,90] }, white: { face: [250,246,240], cheek: [250,246,240], wing: [250,250,250] } },
  },
};
// ---------- 7 種鳥的花色（12-17 使用者「照建議做」，style-mockups/花色候選-7種.md；名單、稀有度在 core.js COLOR_KINDS） ----------
// 每張圖有一張色塊圖（tools-art/regions.cjs 做的，art-regions.js 記每個色塊是哪一區、原本什麼顏色）。
// 一種花色＝各區的目標色；換色＝原本的點＋（目標色－那區原本的顏色），明暗、反鋸齒都保留。沒寫的區不變（線條、嘴、腳…）。
// eye＝紅眼（黃化、白子）；pied＝派特：這幾區隨機幾塊換成斑塊色（每隻不一樣，用 seed）；ps＝這個底色疊派特時的斑塊色（藍系白斑）
// 疊加的花色（core.js COLOR_KINDS 的 mods）：派特＝加斑塊；其他照 KIND_MOD 拿底色的表改
const RED_EYE = [196,66,76];
const PIED_GREEN = { crown: [250,226,104], body: [252,238,146], wing: [248,216,90], flight: [244,230,160], accent: [214,180,96] };   // 綠底的黃斑
const PIED_WHITE = { crown: [248,248,246], body: [252,252,250], wing: [244,246,246], flight: [234,238,240], accent: [204,208,214] };  // 藍底的白斑
const PIED_CREAM = { crown: [248,242,206], body: [252,248,220], wing: [246,238,198], flight: [238,234,212], accent: [204,196,168] };  // 綠金頂（半藍）的奶油色斑
const PIED_GCC = { green: [250,226,104], greenD: [232,196,82] }, PIED_GCC_TURQ = { green: [246,248,244], greenD: [212,220,216] };
const PIED_PL = { fore: [250,236,110], face: [250,236,110], nape: [250,238,150], body: [252,238,146], wing: [248,226,110] };   // 太平洋綠底的黃斑（藍塊、腰不變）
const PIED_WHITE_PL = { fore: [248,248,246], face: [248,248,246], nape: [246,246,246], body: [252,252,250], wing: [244,246,246] }, PIED_CREAM_PL = { fore: [248,242,206], face: [248,242,206], nape: [246,244,226], body: [252,248,220], wing: [246,238,198] };
const PIED_LORI = { green: [250,230,100], flight: [248,236,150], stripe: [244,220,96], flank: [252,238,140], belly: [250,130,100] };   // 彩虹吸蜜：黃斑，肚子上是紅斑
const INO_GREEN = { body: [252,238,146], wing: [248,216,88], flight: [248,238,200], accent: [214,180,96], rump: [250,248,238], feet: [248,198,188], eye: RED_EYE };
const ALBINO = { body: [252,250,244], wing: [246,244,236], flight: [238,236,228], accent: [210,204,194], rump: [250,250,248], beak: [250,214,206], beakS: [220,180,174], feet: [248,200,192], eye: RED_EYE };
const BLUE = { body: [176,214,240], wing: [108,160,214], flight: [88,118,168], accent: [82,92,120], beak: [250,212,204], beakS: [218,178,172] };
const VIOLET = { body: [194,180,238], wing: [144,118,208], flight: [106,88,166], accent: [90,80,124], rump: [156,112,222], beak: [250,212,204], beakS: [218,178,172] };
const GCC_CIN = { crown: [178,146,122], ear: [204,184,158], green: [178,206,112], greenD: [134,152,88], blue: [126,158,210], blueD: [118,116,134],
  beak: [196,182,176], beakS: [150,140,140], feet: [210,194,190], eye: [112,44,52] };   // 小太陽肉桂：頭淡褐、身體萊姆綠、嘴腳淡、酒紅眼
export const KIND_RGB = {
  love: {
    lutino: { crown: [250,224,96], ...INO_GREEN },
    aqua: { ps: PIED_CREAM, crown: [124,190,172], body: [168,222,206], wing: [106,176,162], flight: [92,132,128], accent: [84,104,100], fore: [250,150,124], face: [252,196,170], rump: [126,200,248] },
    whiteface: { ps: PIED_WHITE, crown: [126,170,222], body: [176,210,240], wing: [108,158,214], flight: [90,118,168], accent: [82,94,124], fore: [252,232,230], face: [250,242,240], rump: [132,188,250] },
    orangeface: { fore: [248,116,52], face: [252,170,84] },
    goldface: { crown: [250,224,96], ...INO_GREEN, fore: [248,116,52], face: [252,170,84] },   // 黃金面＝黃桃＋綠金面：全身黃、橘臉、紅眼
    violet: { ps: PIED_WHITE, crown: [150,138,214], body: [194,184,240], wing: [132,116,206], flight: [104,90,164], accent: [90,80,124], fore: [252,234,236], face: [250,244,246], rump: [156,130,236] },
    creamino: { ...ALBINO, crown: [250,244,224], body: [252,250,236], wing: [246,240,218], fore: [252,212,204], face: [252,232,226], beak: undefined, beakS: undefined },
  },
  fischer: {
    blue: { ...BLUE, ps: PIED_WHITE, fore: [248,248,246], face: [248,248,246], crown: [184,188,198], rump: [148,128,230] },
    violet: { ...VIOLET, ps: PIED_WHITE, fore: [248,246,248], face: [248,246,248], crown: [188,182,200] },
    lutino: { fore: [252,124,62], face: [252,176,84], crown: [252,206,92], ...INO_GREEN },
    albino: { ...ALBINO, fore: [252,250,246], face: [252,250,246], crown: [250,248,242] },
  },
  masked: {
    blue: { ...BLUE, ps: PIED_WHITE, mask: [64,62,72], collar: [250,250,246], rump: [140,132,232] },
    violet: { ...VIOLET, ps: PIED_WHITE, mask: [64,62,72], collar: [250,250,246] },
    dilute: { mask: [200,174,160], collar: [253,220,100], body: [234,238,156], wing: [216,226,134], flight: [196,204,178], accent: [170,168,130], rump: [226,234,150] },
    dblue: { ps: PIED_WHITE, mask: [204,202,210], collar: [250,250,246], body: [228,240,248], wing: [198,222,242], flight: [172,196,222], accent: [150,160,178], rump: [190,222,248], beak: [250,212,204], beakS: [218,178,172] },
    lutino: { mask: [250,168,118], collar: [252,228,104], ...INO_GREEN },
    albino: { ...ALBINO, mask: [250,248,244], collar: [252,250,246] },
  },
  caique: {
    ytail: { tail: [250,220,104], cap: [252,184,122], face: [254,226,124], wing: [146,186,116], thigh: [254,222,110], feet: null },   // 黃尾亞種：尾巴黃、全身淡一點、腳粉紅（原圖的腳）
    gthigh: { thigh: [140,182,110], feet: null },                                                                                   // 綠腿（指名亞種）：大腿綠
  },
  bhcaique: {
    parblue: { wing: [104,182,178], flight: [128,150,206], face: [252,244,216], thigh: [250,240,212], nape: [252,230,196] },   // 半藍：綠變湖水藍、橘黃變奶油白、黑頭不變
    pallid: { thigh: [252,230,96], face: [252,232,110], nape: [250,186,108], belly: [253,253,252] },                            // 淡色亞種：橘變檸檬黃
  },
  sun: {
    red: { yellow: [253,158,70], orange: [244,96,62] },
  },
  gcc: {
    ysided: { chest: [250,196,96], scallop: [252,222,150], belly: [228,86,76], tail: [190,96,100] },
    cinnamon: { ...GCC_CIN, chest: [204,184,158], scallop: [242,230,212], belly: [220,100,92], tail: [204,108,110], tailD: [150,92,86] },
    pineapple: { ...GCC_CIN, chest: [252,190,100], scallop: [252,222,156], belly: [232,98,84], tail: [214,110,108], tailD: [156,92,86] },
    turq: { ps: PIED_GCC_TURQ, green: [104,178,168], greenD: [66,118,114], chest: [156,154,158], ear: [156,154,158], scallop: [226,226,228], belly: [234,150,120], tail: [148,148,156], tailD: [92,92,102] },
    // 藍化黃邊：藍化＋胸和腹側淡黃到奶油、腹淡橘紅；藍化肉桂：藍化＋頭淡褐、身體淡藍綠（候選清單的「薄荷」說法之一）
    turqys: { ps: PIED_GCC_TURQ, green: [104,178,168], greenD: [66,118,114], chest: [248,228,160], scallop: [252,242,212], ear: [170,168,170], belly: [236,152,118], tail: [148,148,156], tailD: [92,92,102] },
    turqcin: { ...GCC_CIN, ps: PIED_GCC_TURQ, crown: [178,150,132], ear: [206,198,190], chest: [200,196,194], scallop: [238,236,234], green: [148,206,194], greenD: [98,146,138],
      belly: [238,160,132], tail: [192,190,196], tailD: [132,130,138], blue: [138,168,214] },
    turqpine: { ...GCC_CIN, ps: PIED_GCC_TURQ, crown: [178,150,132], ear: [206,198,190], chest: [250,232,172], scallop: [252,244,218], green: [148,206,194], greenD: [98,146,138],
      belly: [240,166,132], tail: [192,190,196], tailD: [132,130,138], blue: [138,168,214] },
    suncheek: { ...GCC_CIN, crown: [222,202,172], ear: [236,220,190], chest: [252,212,110], scallop: [252,234,172], green: [222,226,148], greenD: [180,180,118],
      belly: [246,132,92], tail: [236,142,112], tailD: [178,112,92], blue: [198,208,226], blueD: [168,168,180], beak: [206,192,186], feet: [222,206,200] },
    // 月亮：比香吉士更淡，奶油色到淡薄荷
    mooncheek: { ...GCC_CIN, crown: [230,220,200], ear: [240,234,220], chest: [252,238,196], scallop: [252,248,230], green: [208,232,214], greenD: [164,190,172],
      belly: [246,186,160], tail: [232,190,178], tailD: [184,156,150], blue: [210,220,234], blueD: [178,180,192], beak: [210,198,192], feet: [226,210,204] },
    lutino: { crown: [252,230,128], ear: [252,236,170], chest: [252,236,164], scallop: [252,246,216], green: [252,226,92], greenD: [222,186,72], belly: [236,96,88],
      tail: [214,96,102], tailD: [160,80,80], blue: [250,248,244], blueD: [214,210,206], beak: [240,202,196], beakS: [200,160,156], feet: [246,202,196], eye: RED_EYE },
  },
  // ---- 12-18 新鳥 4 種（花色候選-新鳥4種.md 的「建議總覽」；區的名字在 tools-art/regions-config.cjs） ----
  // 太平洋：公鳥的翅膀藍塊、腰（blue）、眼後藍線（streak）大部分花色都留藍；黃化變米白、白化變白、莫夫變炭灰。fore＝額頭（松石留綠）
  parrotlet: {
    blue: { ps: PIED_WHITE_PL, fore: [168,214,246], face: [168,214,246], body: [142,178,218], wing: [124,158,204] },
    turq: { ps: PIED_CREAM_PL, fore: [182,220,128], face: [146,212,200], nape: [150,172,192], body: [118,186,186], wing: [100,166,170] },
    mauve: { fore: [154,158,172], face: [154,158,172], nape: [128,132,146], body: [118,122,136], wing: [104,108,122], blue: [92,96,114], streak: [112,116,134] },
    amyellow: { fore: [244,236,118], face: [244,236,118], nape: [228,228,132], body: [216,224,128], wing: [202,212,120], blue: [104,128,214] },   // 藍塊說法不一：取比原色淡一階
    amwhite: { fore: [212,232,246], face: [212,232,246], nape: [238,242,246], body: [222,236,244], wing: [206,224,238], blue: [110,134,218] },
    lutino: { fore: [252,226,80], face: [252,226,80], nape: [250,234,120], body: [250,238,130], wing: [244,226,110], blue: [248,244,226], streak: [248,244,226], feet: [246,206,200], eye: RED_EYE },
    albino: { fore: [252,250,246], face: [252,250,246], nape: [248,248,246], body: [250,250,248], wing: [244,244,240], blue: [246,246,248], streak: [248,248,248], feet: [248,204,198], eye: RED_EYE },
  },
  // 秋草：粉紅（opaline）＝額帶白、背和翅膀的褐退成粉紅、翼角改白（代替飛羽上的白三角）、飛羽仍暗；華勒類紅眼、腳肉色、嘴角質色；黃化類飛羽、尾白
  bourke: {
    rosy: { fore: [250,246,246], crown: [246,170,180], cheek: [244,232,232], chest: [250,178,186], chestP: [252,198,204], belly: [252,150,160], wing: [244,170,178], scallop: [252,206,210],
      shoulder: [250,246,246], flight: [112,96,104], flank: [236,214,224], tail: [150,120,124], tailB: [170,150,156] },
    lutino: { fore: [250,250,248], crown: [250,236,236], ring: [252,252,252], cheek: [250,246,246], chest: [250,214,218], chestP: [252,222,224], belly: [250,190,196], wing: [252,232,130],
      scallop: [252,242,190], shoulder: [244,244,246], flight: [248,246,240], flank: [250,250,248], tail: [250,248,242], tailB: [246,246,246], tailW: [252,252,252], beak: [240,214,204], feet: [248,206,200], eye: RED_EYE },
    rubino: { fore: [250,250,248], crown: [252,150,160], ring: [252,252,252], cheek: [252,218,220], chest: [252,150,160], chestP: [252,180,186], belly: [252,140,150], wing: [250,170,180],
      scallop: [252,226,150], shoulder: [250,248,248], flight: [248,246,240], flank: [252,236,236], tail: [250,248,242], tailB: [248,246,246], tailW: [252,252,252], beak: [240,214,204], feet: [248,206,200], eye: RED_EYE },   // 翅膀上的黃帶：鱗紋改黃
    rosyfallow: { fore: [250,246,246], crown: [250,176,184], cheek: [246,226,226], chest: [250,176,184], chestP: [252,190,196], belly: [252,160,168], wing: [250,178,186], scallop: [252,192,198],
      shoulder: [250,246,246], flight: [128,110,116], flank: [244,218,226], tail: [226,170,176], tailB: [200,180,190], beak: [226,206,196], feet: [246,202,192], eye: RED_EYE },
    fallow: { fore: [176,192,232], crown: [226,180,168], cheek: [232,220,214], chest: [226,182,170], chestP: [252,196,190], belly: [252,128,134], wing: [206,176,140], scallop: [250,230,200],
      shoulder: [130,150,226], flank: [214,232,240], tail: [214,180,146], tailB: [176,190,230], beak: [226,206,196], feet: [246,202,192], eye: RED_EYE },
    palefallow: { fore: [188,202,236], crown: [244,196,196], cheek: [240,228,224], chest: [236,200,186], chestP: [250,206,204], belly: [250,184,188], wing: [216,190,140], scallop: [252,236,160],
      shoulder: [188,202,236], flight: [196,180,170], flank: [226,236,244], tail: [214,190,160], tailB: [188,202,236], beak: [226,206,196], feet: [246,202,192], eye: [214,60,70] },
    blueback: { fore: [124,150,226], crown: [176,172,184], cheek: [214,210,214], chest: [200,160,170], chestP: [226,190,196], belly: [236,168,176], wing: [118,104,110], scallop: [206,222,246],
      shoulder: [110,140,222], flight: [100,96,150], flank: [150,180,226], tail: [140,176,228], tailB: [140,176,228], beak: [150,130,124] },   // 頭灰、覆羽暗色帶藍白邊、腰尾天藍
  },
  // 和尚：灰圍兜（bib，一層層的灰毛整區一起換、層次保留）藍系照樣灰，只有黃化、白化、萊姆變淡；黃帶（band）、下腹是黃色素
  monk: {
    blue: { green: [104,168,222], band: [226,238,248], belly: [190,220,240], flight: [70,100,196], feet: [226,190,184] },
    pallid: { green: [196,226,110], bib: [242,240,226], band: [252,244,170], belly: [230,240,160], flight: [150,170,210], feet: [226,190,184] },
    turq: { green: [96,186,170], band: [246,240,206], belly: [176,224,206], flight: [76,122,200], feet: [214,184,180] },
    grey: { green: [150,156,162], bib: [214,214,218], band: [228,232,236], belly: [200,206,212], flight: [104,110,126], feet: [214,184,180] },
    cinnamon: { green: [170,184,104], bib: [226,214,208], band: [252,232,150], belly: [222,226,146], flight: [140,128,150], beak: [252,214,190], feet: [210,190,184] },   // 偏褐，跟萊姆（偏黃）分開
    lutino: { green: [250,228,96], bib: [252,246,220], band: [252,240,140], belly: [252,236,120], flight: [250,244,200], feet: [240,200,190], eye: RED_EYE },
    albino: { green: [250,250,248], bib: [252,252,252], band: [250,250,250], belly: [248,248,246], flight: [244,244,244], beak: [250,220,206], feet: [240,200,190], eye: RED_EYE },
  },
  // 彩虹吸蜜：頭兩塊（face 淺、crown 深）一起換；肚子（belly）變化最大；頸圈（collar）、兩脇（flank）的黃綠跟翅膀分開換
  lorikeet: {
    lutino: { green: [252,226,80], flight: [250,248,240], stripe: [240,212,80], face: [252,222,226], crown: [248,206,214], belly: [252,240,200], collar: [252,236,120], flank: [252,236,120],
      yellow: [253,170,80], orange: [252,110,80], feet: [246,206,200], eye: RED_EYE },   // 頭上的白條紋不畫，整塊淡粉白
    dilute: { green: [196,226,130], flight: [150,190,130], stripe: [176,210,120], face: [196,186,232], crown: [176,168,226], belly: [176,168,226], collar: [236,240,150], flank: [236,240,150], feet: [220,206,204] },
    greygreen: { green: [134,152,104], flight: [92,108,84], stripe: [112,130,94], face: [168,168,176], crown: [140,140,150], belly: [140,140,150], collar: [246,230,96], flank: [246,230,96],
      yellow: [253,206,80], orange: [253,170,80] },
    olive: { green: [120,140,72], flight: [80,100,60], stripe: [100,120,66], face: [110,102,196], crown: [80,78,160], belly: [80,78,160], yellow: [252,196,60], orange: [246,104,70] },
    mustard: { green: [190,190,110], flight: [150,150,100], stripe: [170,170,104], face: [200,194,214], crown: [184,176,206], belly: [184,176,206], collar: [240,236,130], flank: [240,236,130],
      orange: [253,170,90] },   // 芥末：查無部位描述，照灰綠＋淡化推
    blue: { green: [104,150,222], flight: [70,100,180], stripe: [90,130,200], face: [118,120,214], crown: [90,92,180], belly: [70,72,170], collar: [190,214,240], flank: [190,214,240],
      yellow: [250,250,250], orange: [244,242,246] },   // 胸白、腹靛藍；背和翅膀的藍是推論
  },
  // 塞內加爾：灰帽子（cap）、臉頰（cheek）、嘴、腳是黑色素；綠和肚子的黃是黃色素。虹膜（iris）每種都留黃色、不換
  senegal: {
    versteri: { green: [138,172,90], belly: [250,128,62] },                                                               // 亞種：肚子橘紅、背的綠深一點
    blue: { green: [108,164,214], flight: [70,104,168], belly: [246,246,240] },                                         // 綠全變藍、肚子白，灰頭不變（只查到一隻，藍色深淺是推論）
    dilute: { cap: [164,156,156], cheek: [224,218,216], beak: [176,168,166], green: [196,214,122], flight: [198,198,202], belly: [252,216,112], feet: [184,176,176] },   // 頭淺灰、飛羽銀灰
    cinnamon: { cap: [132,118,110], cheek: [210,194,186], beak: [166,148,140], green: [166,178,110], flight: [150,136,104], feet: [176,158,152] },   // 頭帶暖褐、飛羽褐，肚子不變。
      // 帽子的紅不能比綠多 18 以上：不然跟線條色太像，加粗線條時眼睛、帽子邊緣會被塗成線條色（一圈光暈）
  },
  // 12-30 非洲灰：白臉、黑嘴、紅尾巴不變。紅斑＝灰羽毛上隨機幾塊紅（每隻不同）、紅＝灰的地方都變紅（翅膀深一點）
  grey: {
    redpied: { pied: { body: [230,112,100], belly: [240,164,154], wing: [212,88,80], flight: [184,74,72], scallop: [244,176,166] } },
    red: { body: [226,106,95], belly: [242,176,166], wing: [204,82,76], flight: [168,66,66], scallop: [244,170,160] },
  },
  // 藍帽亞馬遜：黃翅亞種（xanthopteryx）肩膀是黃的；藍＝沒有黃色素（綠變藍、黃變白、紅變很淡）；肉桂＝黑色素變咖啡（綠變淡黃綠、飛羽和嘴變淡）
  amazon: {
    xantho: { shoulder: [252,211,71], green: [150,184,78] },
    blue: { green: [106,166,216], stripe: [62,98,150], yellow: [250,248,240], belly: [180,214,236], tip: [204,228,240], fore: [116,186,226], shoulder: [240,218,216] },
    cinnamon: { green: [184,190,106], stripe: [142,134,82], belly: [224,222,128], tip: [228,224,120], flight: [148,146,170], fore: [150,206,208], shoulder: [240,118,98], beak: [170,152,144], feet: [190,172,164] },
  },
};
// 疊加：拿底色的表（B，原色＝{}）改。小鸚的閃：臉色蓋滿頭頂、後頸，腰變身體色（原色的身體偏灰綠）；
// 金太陽派特（程度強的樣子）：次級、初級飛羽和尾巴變黃到白、腳淡；疊在紅太陽上頭臉身體照紅太陽
const SUN_PIED_WING = { green: [252,224,100], greenD: [222,190,84], blue: [250,242,206], blueD: [206,196,166], feet: [246,206,196] };
const SUN_PIED_BODY = { orange: [253,160,86], yellow: [254,214,96] };   // 原色派特的臉、腹偏淡
const KIND_MOD = {
  love: { opaline: B => ({ ...B, crown: B.face || [252,156,140], body: B.body || [180,204,140], rump: B.body || [176,206,126] }) },
  sun: { pied: B => ({ ...SUN_PIED_BODY, ...B, ...SUN_PIED_WING }) },
};
const PIED_DEFAULT = { gcc: PIED_GCC, parrotlet: PIED_PL, lorikeet: PIED_LORI };
// 原色也要換的地方（null＝這個花色照原圖）。12-17 使用者：白腹凱克寵物常見的黃腿型腳是暗灰；原圖的粉紅腳是綠腿、黃尾亞種才有
const BASE_RGB = { caique: { feet: [118,112,120] } };
// 閉眼時蓋眼睛用哪一區的顏色（小鸚沒有眼圈，用臉；其他用眼圈，眼圈每種花色都不變）
const COVER = { grey: 'face', amazon: 'yellow', love: 'face', parrotlet: 'face', bourke: 'ring', monk: 'bib', lorikeet: 'face', senegal: 'cap' };   // 12-18 新鳥：眼睛在臉、眼周白、灰圍兜、灰帽子上
const kindKey = g => (g.kind || '') + (g.mods && g.mods.length ? '+' + g.mods.join('+') : '');
const kindMemo = new Map();
// 這隻鳥的換色表：底色表＋疊加。原色、不是這 7 種＝null（用原圖）
function kindOf(species, g) {
  if (!KIND_RGB[species]) return null;
  g = g || {};
  const key = species + '#' + kindKey(g);
  if (!kindMemo.has(key)) {
    const { base, mods } = colorKind(species, g), mod = KIND_MOD[species] || {};
    let T = base ? KIND_RGB[species][base.id] : null;
    for (const m of mods) T = mod[m.id] ? mod[m.id](T || {}) : { ...T, pied: (T && T.ps) || PIED_DEFAULT[species] || PIED_GREEN };
    if (BASE_RGB[species]) T = { ...BASE_RGB[species], ...T };
    kindMemo.set(key, T || null);
  }
  return kindMemo.get(key);
}
const coverOf = (species, g) => { const K = kindOf(species, g), r = COVER[species]; return K && r && K[r]; };

const PALE = [252,244,214];   // 派特斑塊、珍珠點點的淡黃白
function seeded(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 >>> 0) / 4294967296); }

// 一隻鳥要換的顏色：品種底色（還沒畫圖的品種借玄鳳圖）＋花色基因
function colorsOf(species, g) {
  const cols = { ...(SPECIES_COLORS[species] || {}) }, t = GENE_RGB[species];
  if (t && g) {
    Object.assign(cols, t.body[g.body] || {}, t.face[g.face] || {});
    if (g.body === 'lutino' && g.face === 'white') cols.body = [250,246,242];   // 白化：全身白
  }
  return cols;
}

const cache = new Map();
// 12-21 使用者：「畫面放大看小鳥的細節」→ 放大時，看得到的鳥重畫成更細的版本（x＝細幾倍，算在快取的名字裡）。
// 每張畫好的鳥（canvas）記著自己是怎麼畫的（_re），放大的程式才知道怎麼重畫同一張
const DPR = x => Math.min(3, window.devicePixelRatio || 1) * x;   // 手機多半是 3 倍，上限 2 會比較糊
const keyX = x => x > 1 ? '@x' + x : '';
function tagged(o, fn, args) {
  const walk = (v, path) => { if (v instanceof HTMLCanvasElement) v._re = { fn, args, path }; else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], [...path, k]); };
  walk(o, []); return o;
}
export function dropSharp() { for (const k of [...cache.keys()]) if (k.includes('@x')) cache.delete(k); }   // 縮回原大小：細的版本不留著佔記憶體
const imgCache = new Map();
// 畫一張鳥要算 0.1～0.6 秒，剛打開遊戲時有幾十張：排隊一張一張畫，每張之間先讓畫面更新，不然整個畫面會停住好幾秒（12-29）。
// 分頁在背景時瀏覽器不更新畫面，改用計時器接著畫
let drawLine = Promise.resolve();
const breathe = () => drawLine = drawLine.then(() => new Promise(ok => { const id = setTimeout(ok, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(id); ok(); })); }));
// 遊戲裡的圖是縮小的 WebP（1024 寬，容量小）；座標都照 GPT 原圖量（鳥 1536×1024、飛行 1774×887），
// 讀進來先放大回原圖大小，換色、加粗線條、眼睛位置照舊算，最後再縮成畫面大小
const ART_SIZE = src => /\/fly-/.test(src) ? [1774, 887] : /-hang-b\./.test(src) ? [1024, 1536] : [1536, 1024];   // 倒掛新圖是直的
const rawCache = new Map();
function loadRaw(src) {
  if (!rawCache.has(src)) rawCache.set(src, new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('圖片讀不到：' + src)); i.src = src; }));
  return rawCache.get(src);
}
function upscale(src, i) {
  const [W, H] = ART_SIZE(src); if (i.width === W) return i;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, W, H); return c;
}
function loadImage(src) {
  if (!imgCache.has(src)) imgCache.set(src, loadRaw(src).then(i => upscale(src, i)));
  return imgCache.get(src);
}
// 7 種鳥的花色：用色塊圖換色（在 1024 寬的原檔上換，色塊圖就是照這個量的），再放大回原圖大小。不是這 7 種、原色＝原圖
export function loadArt(src, species, g) {
  const K = kindOf(species, g), R = REGION_ART[src];
  if (!K || !R) return loadImage(src);
  g = g || {};
  const key = src + '#' + kindKey(g) + (K.pied ? '#' + g.seed : '');
  if (!imgCache.has(key)) imgCache.set(key, Promise.all([loadRaw(src), loadRaw(R.lbl)]).then(async ([img, lbl]) => { await breathe(); return upscale(src, regionRecolor(img, lbl, R.keys, K, g.seed, /\/fly-/.test(src))); }));
  return imgCache.get(key);
}
function regionRecolor(img, lbl, keys, K, seed, twoFrames) {
  const c = toCanvas(img), W = c.width, H = c.height, x = c.getContext('2d'), im = x.getImageData(0, 0, W, H), d = im.data;
  const L = toCanvas(lbl).getContext('2d').getImageData(0, 0, W, H).data;
  const delta = T => keys.map(([r, S]) => T && T[r] ? [T[r][0] - S[0], T[r][1] - S[1], T[r][2] - S[2]] : null);
  const D = [null, ...delta(K)], P = K.pied && [null, ...delta(K.pied)], spot = P && piedSpots(L, W, H, seed, twoFrames);
  for (let i = 0, n = W * H; i < n; i++) {
    const p = i * 4, a = L[p], b = L[p + 1]; if (!a || !d[p + 3]) continue;
    const t = L[p + 2] / 255, sp = spot && spot[i], A = (sp && P[a]) || D[a], B = (sp && P[b]) || D[b];
    if (!A && !B) continue;
    for (let j = 0; j < 3; j++) d[p + j] = Math.max(0, Math.min(255, d[p + j] + (A ? A[j] : 0) * (1 - t) + (B ? B[j] : 0) * t));
  }
  x.putImageData(im, 0, 0); return c;
}
// 派特的斑塊：鳥身上隨機 4～6 塊邊緣波浪的圓（飛行圖左右兩格各算一次，同一隻鳥兩格差不多）
function piedSpots(L, W, H, seed, twoFrames) {
  const m = new Uint8Array(W * H);
  for (const [x0, x1] of twoFrames ? [[0, W >> 1], [W >> 1, W]] : [[0, W]]) {
    let bx0 = W, bx1 = 0, by0 = H, by1 = 0;
    for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) if (L[(y * W + x) * 4]) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
    const R = seeded(seed || 7), bw = bx1 - bx0, bh = by1 - by0, n = 4 + Math.floor(R() * 3);
    for (let s = 0; s < n; s++) {
      const cx = bx0 + bw * (.2 + R() * .6), cy = by0 + bh * (.15 + R() * .7), r = Math.min(bw, bh) * (.1 + R() * .09), ry = r * (.7 + R() * .5), ph = R() * 7, amp = .08 + R() * .12;
      for (let y = Math.max(0, Math.floor(cy - ry * 1.3)); y < Math.min(H, cy + ry * 1.3); y++) for (let x = Math.max(x0, Math.floor(cx - r * 1.3)); x < Math.min(x1, cx + r * 1.3); x++) {
        const dx = (x - cx) / r, dy = (y - cy) / ry, a = Math.atan2(dy, dx);
        if (dx * dx + dy * dy < (1 + amp * Math.sin(3 * a + ph) + amp * .6 * Math.sin(5 * a - ph)) ** 2) m[y * W + x] = 1;
      }
    }
  }
  return m;
}

function rgb2hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [h, s, l]; }
function region(p) {
  const [h, s, l] = rgb2hsl(p);
  if (l < .5) return null;
  if (s > .55 && h >= 8 && h < 32 && l < .85) return 'cheek';
  if (s > .45 && h >= 38 && h < 70 && l > .7) return 'face';
  if (l > .88 && s < .75) return 'wing';
  if (s < .25 && l >= .5) return 'body';
  return null;
}
const lum = c => .3 * c[0] + .59 * c[1] + .11 * c[2];

function toCanvas(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); return c; }

// 換色：各區換成目標色、保留明暗；派特、珍珠只改身體灰色那區（線條、眼睛、嘴、腳不動）
function recolor(c, colors, g, art) {
  const W = c.width, H = c.height, R = seeded((g && g.seed) || 7);
  // 派特（真實派特從灰很多到幾乎全黃都有）：先抽樣式，再抽大小、位置、邊緣波浪
  let keepGrey = null;
  if (g && g.pied && art.pied) { const p = art.pied, style = R();
    // 邊緣有波浪的橢圓
    const wavy = (cx, cy, rx, ry) => { const ph = R() * 7, amp = .08 + R() * .12;
      return (px, py) => { const dx = (px - cx) / rx, dy = (py - cy) / ry, a = Math.atan2(dy, dx);
        return dx * dx + dy * dy < (1 + amp * Math.sin(3 * a + ph) + amp * .6 * Math.sin(5 * a - ph)) ** 2; }; };
    const spot = () => { const r = W * (p.r0 + R() * (p.r1 - p.r0)) * 1.4; return wavy(W * (p.x0 + R() * (p.x1 - p.x0)), H * (p.y0 + R() * (p.y1 - p.y0)), r, r * (.7 + R() * .5)); };
    if (style < .4) {            // 淡斑：灰身體上 2～4 塊淡斑
      const sp = Array.from({ length: 2 + Math.floor(R() * 3) }, spot); keepGrey = (px, py) => !sp.some(f => f(px, py));
    } else if (style < .7) {     // 留灰翅：只有翅膀一塊灰
      const w = p.wing, k = .8 + R() * .45;
      keepGrey = wavy(W * (w.x + (R() - .5) * .06), H * (w.y + (R() - .5) * .04), W * w.rx * k, H * w.ry * k);
    } else {                     // 灰塊：淡黃身體上隨機留 1～3 塊灰
      const sp = Array.from({ length: 1 + Math.floor(R() * 3) }, spot); keepGrey = (px, py) => sp.some(f => f(px, py));
    }
  }
  const pale = g && g.face === 'white' ? [250,248,244] : PALE;
  const pe = g && g.pearl && art.pearl, step = pe ? W * pe.step : 0, off = R() * step;
  const pearlAt = (px, py) => {
    if (px < W * pe.x0 || px > W * pe.x1 || py < H * pe.y0 || py > H * pe.y1) return false;
    const row = Math.floor((py + off) / step), sh = (row % 2) * step / 2, cx = (Math.floor((px + off + sh) / step) + .5) * step - off - sh, cy = (row + .5) * step - off;
    return (px - cx) ** 2 + (py - cy) ** 2 < (step * .28) ** 2;
  };
  if (!Object.keys(colors).length && !keepGrey && !pe) return;
  const x = c.getContext('2d'), im = x.getImageData(0, 0, W, H), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const p = [d[i], d[i + 1], d[i + 2]], r = region(p);
    if (!r) continue;
    let t = colors[r];
    if (r === 'body' && (keepGrey || pe)) {
      const px = (i / 4) % W, py = (i / 4 / W) | 0;
      if (keepGrey && !keepGrey(px, py)) t = pale;
      else if (pe && pearlAt(px, py)) t = pale;
    }
    if (!t) continue;
    const k = lum(p) / lum(BASE[r]);
    d[i] = Math.min(255, t[0] * k); d[i + 1] = Math.min(255, t[1] * k); d[i + 2] = Math.min(255, t[2] * k);
  }
  x.putImageData(im, 0, 0);
}

// ---------- 虎皮換色（花色資料.md；基因在 core.js COLOR_GENES.budgie） ----------
// 原圖顏色（量過）：黃＝臉罩和紋路底色、綠＝身體、紋＝深灰紋路、頰＝藍紫臉頰、尾＝藍綠尾巴、蠟＝藍蠟膜
const BG = { Y: [253,225,120], G: [181,211,123], M: [90,81,76], C: [120,120,216], T: [59,109,119], R: [116,167,229] };
const BUDGIE_BODY = {
  green: { light: [181,211,123], mid: [118,178,92], dark: [138,150,84] },
  blue:  { light: [146,200,232], mid: [98,140,212], dark: [136,128,176] },
};
const BUDGIE_TAIL = { green: [59,109,119], blue: [52,78,146] };
const WHITE = [250,250,247], CLEAR_YELLOW = [253,232,112];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function recolorBudgie(c, raw, art) {
  const b = budgieGenes(raw), blue = b.base === 'blue', Z = art.zones, W = c.width, H = c.height, R = seeded(raw.seed || 7);
  const ground = blue ? WHITE : BG.Y;                                       // 紋路底色、臉罩
  let body = BUDGIE_BODY[b.base][b.shade];
  if (b.tone === 'grey') body = blue ? [172,176,186] : [158,172,138];
  if (b.tone === 'violet') body = blue ? [162,132,222] : [140,168,118];
  let tail = b.tone === 'grey' ? [92,98,112] : b.tone === 'violet' ? [86,72,146] : BUDGIE_TAIL[b.base];
  // 臉頰斑（查過）：一般＝紫藍，紫羅蘭較深，灰系＝灰，灰翅／肉桂＝淡紫，稀釋、雙亮片、ino、深眼純色＝銀白；派特有時銀白
  let mark = b.cinnamon ? [150,112,85] : BG.M, markFade = 0, cheek = b.tone === 'grey' ? [148,150,162] : b.tone === 'violet' ? [112,84,206] : BG.C;
  const SILVER = [222,224,236];
  if (b.cinnamon) cheek = mix(cheek, [210,200,235], .3);
  if (b.cinnamon) { body = mix(body, ground, .15); tail = mix(tail, ground, .2); }
  if (b.wing === 'greywing') { cheek = mix(cheek, [215,210,240], .45); markFade = .5; body = mix(body, ground, .3); tail = mix(tail, ground, .3); }
  if (b.wing === 'clearwing') { markFade = .85; tail = mix(tail, ground, .25); }
  if (b.wing === 'dilute') { cheek = SILVER; markFade = .82; body = mix(body, ground, .6); tail = mix(tail, ground, .5); }
  if (b.spangle === 1) markFade = Math.max(markFade, .55);
  let backBody = body;                                                     // 腰那塊
  if (b.spangle === 2) { backBody = mix(mix(body, [160,160,166], .4), ground, .55); body = mix(body, ground, .88); tail = mix(tail, ground, .8); markFade = 1; cheek = SILVER; }
  if (b.ino) { body = blue ? WHITE : [252,236,120]; backBody = body; tail = mix(body, [200,190,150], .15); markFade = 1; cheek = blue ? [236,236,244] : SILVER; }
  if (b.ino && b.cinnamon) markFade = .72;                                // 蕾絲翅：留很淡的咖啡色紋
  const faceY = blue && b.yface ? [250,228,125] : ground, wingGround = blue && b.yface ? [250,244,205] : ground;
  const clear = blue ? WHITE : CLEAR_YELLOW;
  if (b.pied && !b.ino && R() < .3) cheek = SILVER;
  // 頭紋：每隻隨機留 0～全部條（從後腦往前留，額頭先變乾淨）
  const bars = headBars(c, art), R2 = seeded((raw.seed || 7) * 7 + 13), keepN = Math.floor(R2() * (bars.n + 1));
  const dropBar = id => id > 0 && bars.rank[id] >= 0 && bars.rank[id] >= keepN;
  // 派特：三種樣式隨機（淡斑幾塊／一條帶／大片＝只留頭和腰，使用者家的黃虎皮）
  let piedClear = null;
  if (b.pied && !b.ino) { const st = R(), A = Z.piedArea;
    const blob = (cx, cy, rx, ry) => { const ph = R() * 7, amp = .1 + R() * .12;
      return (x, y) => { const dx = (x - cx) / rx, dy = (y - cy) / ry, a = Math.atan2(dy, dx); return dx * dx + dy * dy < (1 + amp * Math.sin(3 * a + ph)) ** 2; }; };
    if (st < .4) { const bl = Array.from({ length: 2 + Math.floor(R() * 3) }, () => { const r0 = Z.piedR || 55, r = r0 + R() * r0; return blob(A[0] + R() * (A[1] - A[0]), A[2] + R() * (A[3] - A[2]), r, r * (.7 + R() * .5)); });
      piedClear = (x, y) => bl.some(f => f(x, y)); }
    else if (st < .65) { const B = Z.piedBand || { x: 560, y: 520, rx: 300, ry: 70 }, k = B.ry / 70;   // 一條帶
      piedClear = blob(B.x + R() * 80 * k, B.y + R() * 80 * k, B.rx, B.ry + R() * 40 * k); }
    else { const k = .8 + R() * .5, keep = blob(Z.back.x, Z.back.y, Z.back.rx * k, Z.back.ry * k);
      piedClear = (x, y) => (y > Z.headBars.y1 - 20 || (Z.isWing && Z.isWing(x, y))) && !keep(x, y); }   // 飛行圖：舉高的翅膀也算
  }
  const inBack = (x, y) => ((x - Z.back.x) / Z.back.rx) ** 2 + ((y - Z.back.y) / Z.back.ry) ** 2 < 1;
  const ctx = c.getContext('2d'), im = ctx.getImageData(0, 0, W, H), d = im.data, eyes = art.eyes || [art.eye];   // 正面圖有兩隻眼睛
  const sY = [BG.Y[0] - BG.M[0], BG.Y[1] - BG.M[1], BG.Y[2] - BG.M[2]], sYY = sY[0] ** 2 + sY[1] ** 2 + sY[2] ** 2;
  const near = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const x = (i / 4) % W, y = (i / 4 / W) | 0, p = [d[i], d[i + 1], d[i + 2]];
    let out = null;
    if (eyes.some(e => (x - e.x) ** 2 + (y - e.y) ** 2 < (e.r + 4) ** 2)) {                             // 眼睛：ino 是紅眼
      if (b.ino) { const l = lum(p); if (l < 140) out = mix(p, [214,72,84], Math.min(1, (140 - l) / 70)); }
    } else if (x >= Z.beak[0] && x <= Z.beak[1] && y >= Z.beak[2] && y <= Z.beak[3]) {
      // 嘴不換色
    } else if (p[0] - p[1] >= 18 && (p[1] < 140 || p[2] > 140)) {
      // 咖啡色線條、粉紅腳不換色
    } else {
      const v = [p[0] - BG.M[0], p[1] - BG.M[1], p[2] - BG.M[2]], t = (v[0] * sY[0] + v[1] * sY[1] + v[2] * sY[2]) / sYY;
      const off = near(p, mix(BG.M, BG.Y, Math.max(0, Math.min(1, t))));
      const pc = piedClear && piedClear(x, y);
      if (off < 900 && t > -.15 && t < 1.15) {                              // 黃底和深灰紋之間（含反鋸齒）
        const isHead = y < Z.headBars.y1 && x > Z.headBars.x0 && !(x > Z.headBars.x1), isWing = Z.isWing ? Z.isWing(x, y) : x > Z.wing.x0 && y > Z.wing.y0;
        let gr = isWing || isHead ? wingGround : faceY;
        if (b.opaline && isWing) gr = mix(gr, body, .35);
        if (b.ino || b.spangle === 2) gr = b.ino ? body : ground;
        const keepMark = b.ino && b.cinnamon && !(y < Z.headBars.y1 + 60 && x < Z.headBars.x0 + 60);   // 蕾絲翅喉嚨點也不留
        if (pc) gr = clear;
        const fade = pc || (b.opaline && isHead) || (b.ino && !keepMark) || dropBar(bars.lab[y * W + x]) ? 1 : markFade;
        const mk = mix(mark, gr, fade), tt = Math.max(0, Math.min(1, t));
        out = mix(mk, gr, tt);
      } else {
        const cand = [['G', BG.G], ['C', BG.C], ['T', BG.T], ['R', BG.R]];
        let best = null, bd = 1e9; for (const [k, q] of cand) { const dd = near(p, q); if (dd < bd) { bd = dd; best = k; } }
        if (bd < 4500) {
          const base = BG[best], k = lum(p) / lum(base);
          let tgt = best === 'G' ? (inBack(x, y) ? backBody : body) : best === 'C' ? cheek : best === 'T' ? tail : null;
          if (pc && (best === 'G' || best === 'T')) tgt = clear;
          if (tgt) out = [tgt[0] * k, tgt[1] * k, tgt[2] * k];
        }
      }
    }
    if (out) { d[i] = Math.min(255, out[0]); d[i + 1] = Math.min(255, out[1]); d[i + 2] = Math.min(255, out[2]); }
  }
  ctx.putImageData(im, 0, 0);
}

// 找出頭上每一條紋（原圖算一次）：lab＝每個像素屬於第幾條、rank＝離額頭由遠到近的排名
function headBars(c, art) {
  if (art._bars) return art._bars;
  const W = c.width, H = c.height, Z = art.zones.headBars, d = c.getContext('2d').getImageData(0, 0, W, H).data, lab = new Int32Array(W * H);
  const sY = [BG.Y[0] - BG.M[0], BG.Y[1] - BG.M[1], BG.Y[2] - BG.M[2]], sYY = sY[0] ** 2 + sY[1] ** 2 + sY[2] ** 2;
  const tOf = i => { const v = [d[i * 4] - BG.M[0], d[i * 4 + 1] - BG.M[1], d[i * 4 + 2] - BG.M[2]], t = (v[0] * sY[0] + v[1] * sY[1] + v[2] * sY[2]) / sYY;
    const q = [BG.M[0] + sY[0] * t, BG.M[1] + sY[1] * t, BG.M[2] + sY[2] * t]; return d[i * 4 + 3] > 128 && d[i * 4] - d[i * 4 + 1] < 18 && (d[i * 4] - q[0]) ** 2 + (d[i * 4 + 1] - q[1]) ** 2 + (d[i * 4 + 2] - q[2]) ** 2 < 900 ? t : 9; };
  const inZ = (x, y) => y < Z.y1 && x > Z.x0 && !(x > Z.x1);
  const comps = []; let id = 0;
  for (let y = 0; y < Z.y1; y++) for (let x = Z.x0 + 1; x < Math.min(W, (Z.x1 || W) + 1); x++) { const i = y * W + x; if (lab[i] || tOf(i) > .45) continue;
    id++; const q = [i]; lab[i] = id; let n = 0, sx = 0, sy = 0;
    while (q.length) { const j = q.pop(), jx = j % W, jy = (j / W) | 0; n++; sx += jx; sy += jy;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = jx + dx, ny = jy + dy, k = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || !inZ(nx, ny) || lab[k]) continue; if (tOf(k) < .95) { lab[k] = id; q.push(k); } } }
    comps.push({ id, n, x: sx / n, y: sy / n }); }
  const big = comps.filter(o => o.n > (Z.minN || 300)), fx = Z.fx ?? Z.x0 - 40, fy = Z.fy || 120;   // 額頭位置（睡覺圖臉朝右，另外給 fx）
  big.sort((a, b) => ((b.x - fx) ** 2 + (b.y - fy) ** 2) - ((a.x - fx) ** 2 + (a.y - fy) ** 2));
  const rank = new Int32Array(id + 1).fill(-1); big.forEach((o, r) => { rank[o.id] = r; });
  for (let k = 1; k <= id; k++) if (rank[k] < 0) rank[k] = -1;
  return (art._bars = { lab, rank, n: big.length });
}

// 線往外加粗 r 像素（距離轉換），眼睛附近不動（eye＝一隻眼睛或好幾隻的陣列）
// 12-22 使用者手機截圖「玄鳳的眼睛變成兩個顏色」：45 度、倒掛、凱克滑行的圖以前沒給眼睛位置，眼睛的邊被當成線
// → 外圈變線條色、還往裡面加粗，只剩中間一點原本的深色（平常太小看不出來，放大、拍照才看得到）。現在每種圖都給眼睛位置
// outer＝只往外（透明處）加粗：虎皮紋路很密，裡面的線加粗會把黃色細邊吃掉、整隻糊成一團（12-10 量過）
// 12-18：線改畫 LINE_PAINT（淡 15%）。顏色接近線色的「大塊」（小太陽咖啡色的頭頂、暗紅色的尾巴）是顏色不是線：
// 不換色、不往外長；只有大塊外圍 BAND 寬那一圈（外框）照線處理。大塊＝用寬一點的顏色範圍（LOOSE）找，放得進半徑 E 的圓
// （線最粗約 16、兩條線交叉處也放不進）。只算鳥周圍的範圍；大塊用 1/Q 大小的圖找，比較快
const LOOSE = 60, E = 18, BAND = 14, Q = 2;
// 兩趟距離轉換（只算 x0..x1、y0..y1）
function chamfer(dist, W, x0, y0, x1, y1) {
  const b = Math.SQRT2;
  for (let y = y0; y <= y1; y++) for (let X = x0; X <= x1; X++) { const i = y * W + X; let v = dist[i];
    if (X > x0) v = Math.min(v, dist[i - 1] + 1);
    if (y > y0) { v = Math.min(v, dist[i - W] + 1); if (X > x0) v = Math.min(v, dist[i - W - 1] + b); if (X < x1) v = Math.min(v, dist[i - W + 1] + b); }
    dist[i] = v; }
  for (let y = y1; y >= y0; y--) for (let X = x1; X >= x0; X--) { const i = y * W + X; let v = dist[i];
    if (X < x1) v = Math.min(v, dist[i + 1] + 1);
    if (y < y1) { v = Math.min(v, dist[i + W] + 1); if (X < x1) v = Math.min(v, dist[i + W + 1] + b); if (X > x0) v = Math.min(v, dist[i + W - 1] + b); }
    dist[i] = v; }
}
const near = (d, p, t) => d[p + 3] > 128 && Math.abs(d[p] - LINE[0]) < t && Math.abs(d[p + 1] - LINE[1]) < t && Math.abs(d[p + 2] - LINE[2]) < t && d[p] - d[p + 1] >= 18;
function thicken(c, r, eye, outer) {
  r = Math.max(0, r);   // 不用加粗也要把線換成 LINE_PAINT
  const W = c.width, H = c.height, N = W * H, x = c.getContext('2d'), im = x.getImageData(0, 0, W, H), d = im.data;
  const INF = 1e9, eyes = eye ? [].concat(eye) : [], isLine = new Uint8Array(N);
  const inEye = (px, py) => eyes.some(e => (px - e.x) ** 2 + (py - e.y) ** 2 < (e.r + 11) ** 2);
  let bx0 = W, by0 = H, bx1 = -1, by1 = -1;
  for (let i = 0; i < N; i++) {
    const p = i * 4; if (!d[p + 3]) continue;
    const px = i % W, py = (i / W) | 0;
    if (px < bx0) bx0 = px; if (px > bx1) bx1 = px; if (py < by0) by0 = py; if (py > by1) by1 = py;
    // 線條是暖咖啡色（紅明顯多於綠）；虎皮的深灰紋路顏色很接近，靠這點分開
    isLine[i] = near(d, p, 45) && !inEye(px, py) ? 1 : 0;
  }
  if (bx1 < 0) return;
  const m = Math.ceil(r) + 2, x0 = Math.max(0, bx0 - m), y0 = Math.max(0, by0 - m), x1 = Math.min(W - 1, bx1 + m), y1 = Math.min(H - 1, by1 + m);
  // 大塊（1/Q 大小的格子）：格子 3/4 以上接近線色才算；離邊超過 E 的是核心，核心往外長到離邊 BAND 為止
  const qw = Math.ceil(W / Q), qh = Math.ceil(H / Q), qx0 = (x0 / Q) | 0, qy0 = (y0 / Q) | 0, qx1 = (x1 / Q) | 0, qy1 = (y1 / Q) | 0;
  const cnt = new Uint8Array(qw * qh), t = new Float32Array(qw * qh);
  for (let y = y0; y <= y1; y++) for (let X = x0; X <= x1; X++) if (near(d, (y * W + X) * 4, LOOSE)) cnt[((y / Q) | 0) * qw + ((X / Q) | 0)]++;
  const inR = i => cnt[i] >= Q * Q * .75;
  for (let i = 0; i < qw * qh; i++) t[i] = inR(i) ? INF : 0;
  chamfer(t, qw, qx0, qy0, qx1, qy1);
  let any = false;
  for (let i = 0; i < qw * qh; i++) { const core = inR(i) && t[i] > E / Q; t[i] = core ? 0 : INF; any = any || core; }
  const blob = new Uint8Array(N);
  if (any) {
    chamfer(t, qw, qx0, qy0, qx1, qy1);
    for (let y = y0; y <= y1; y++) for (let X = x0; X <= x1; X++) { const i = y * W + X, q = ((y / Q) | 0) * qw + ((X / Q) | 0); if (isLine[i] && inR(q) && t[q] <= (E - BAND) / Q) blob[i] = 1; }
  }
  // 到線的距離（大塊不算線）
  const dist = new Float32Array(N).fill(INF);
  for (let y = y0; y <= y1; y++) for (let X = x0; X <= x1; X++) { const i = y * W + X; if (isLine[i] && !blob[i]) dist[i] = 0; }
  chamfer(dist, W, x0, y0, x1, y1);
  for (let y = y0; y <= y1; y++) for (let X = x0; X <= x1; X++) {
    const i = y * W + X, p = i * 4;
    if (dist[i] === 0) { for (let j = 0; j < 3; j++) d[p + j] = LINE_PAINT[j]; continue; }   // 原圖的線：換顏色
    const k = Math.max(0, Math.min(1, r + .5 - dist[i]));
    if (k <= 0) continue;
    if (outer && d[p + 3] > 128) continue;
    const al = d[p + 3] / 255, na = k + al * (1 - k);
    for (let j = 0; j < 3; j++) d[p + j] = (LINE_PAINT[j] * k + d[p + j] * al * (1 - k)) / na;
    d[p + 3] = na * 255;
  }
  x.putImageData(im, 0, 0);
}

// 尾巴補外框：尾巴旁邊 r 像素內的透明處塗成線條色（只在 tail 範圍裡做）
function outlineTail(c, t, r) {
  const W = c.width, H = c.height, x = c.getContext('2d'), im = x.getImageData(0, 0, W, H), d = im.data;
  const X0 = Math.floor(W * t.x0), X1 = Math.min(W - 1, Math.ceil(W * t.x1)), Y0 = Math.floor(H * t.y0), Y1 = Math.min(H - 1, Math.ceil(H * t.y1));
  const w = X1 - X0 + 1, h = Y1 - Y0 + 1, dist = new Float32Array(w * h), b = Math.SQRT2;
  for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { const p = ((Y + Y0) * W + X + X0) * 4;
    dist[Y * w + X] = d[p + 3] > 128 && d[p + 2] > d[p] + 25 && d[p + 1] > d[p] ? 0 : 1e9; }   // 藍綠色的尾巴
  for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { const i = Y * w + X; let v = dist[i];
    if (X > 0) v = Math.min(v, dist[i - 1] + 1); if (Y > 0) { v = Math.min(v, dist[i - w] + 1); if (X > 0) v = Math.min(v, dist[i - w - 1] + b); if (X < w - 1) v = Math.min(v, dist[i - w + 1] + b); } dist[i] = v; }
  for (let Y = h - 1; Y >= 0; Y--) for (let X = w - 1; X >= 0; X--) { const i = Y * w + X; let v = dist[i];
    if (X < w - 1) v = Math.min(v, dist[i + 1] + 1); if (Y < h - 1) { v = Math.min(v, dist[i + w] + 1); if (X < w - 1) v = Math.min(v, dist[i + w + 1] + b); if (X > 0) v = Math.min(v, dist[i + w - 1] + b); } dist[i] = v; }
  for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { const v = dist[Y * w + X]; if (v === 0) continue;
    const k = Math.max(0, Math.min(1, r + .5 - v)); if (k <= 0) continue;
    const p = ((Y + Y0) * W + X + X0) * 4; if (d[p + 3] > 200) continue;   // 只塗在透明的地方
    const al = d[p + 3] / 255, na = k + al * (1 - k);
    for (let j = 0; j < 3; j++) d[p + j] = (LINE_PAINT[j] * k + d[p + j] * al * (1 - k)) / na; d[p + 3] = na * 255; }
  x.putImageData(im, 0, 0);
}

// 虎皮閉眼時蓋眼睛的臉色（眼睛在頭紋底色上）
function budgieFace(raw) { const b = budgieGenes(raw); return b.ino ? (b.base === 'blue' ? WHITE : [252,236,120]) : b.base === 'blue' ? WHITE : BG.Y; }

// 閉眼：用臉色蓋住眼睛，畫一條往下彎的眼皮線。rx＝眼睛的半寬（45 度圖遠的那隻是扁的，蓋成橢圓才不會蓋到嘴；不給＝圓的）
function closeEye(c, eye, faceColor, lineW) {
  const x = c.getContext('2d'), rx = eye.rx || eye.r, cv = eye.cover || 0;   // cover：眼睛外圈（虹膜）比瞳孔大時，蓋到外圈
  x.fillStyle = `rgb(${faceColor})`; x.beginPath(); x.ellipse(eye.x, eye.y, Math.max(rx, cv) + 4, Math.max(eye.r, cv) + 4, 0, 0, 7); x.fill();
  x.strokeStyle = `rgb(${LINE_PAINT})`; x.lineWidth = lineW; x.lineCap = 'round';
  x.beginPath(); x.moveTo(eye.x - rx - 2, eye.y - 2); x.quadraticCurveTo(eye.x, eye.y + eye.r * .9, eye.x + rx + 2, eye.y - 2); x.stroke();
}

function shrink(c, w, dpr) {
  const o = document.createElement('canvas'); o.width = Math.round(w * dpr); o.height = Math.round(c.height * o.width / c.width);
  const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o;
}

// 拿一隻鳥的圖：{ open, closed }，畫面寬 w（CSS px）；g＝花色基因（core.js rollColors），不給＝原色
export async function birdFrames(species, w, g, x = 1) {
  const key = species + '@' + w + (g ? '@' + JSON.stringify(g) : '') + keyX(x);
  if (cache.has(key)) return cache.get(key);
  const job = (async () => {
    const art = BIRD_ART[species] || BIRD_ART.tiel;
    const colors = colorsOf(species, g);
    const src = await loadArt(art.src, species, g); await breathe();
    const c = toCanvas(src);
    if (species === 'budgie') { if (g) recolorBudgie(c, g, art); } else recolor(c, colors, g, art);
    await breathe();
    const need = lineOf(species) * c.width / w;             // 原圖要多粗，縮小後才是這隻鳥的線寬
    if (art.tail) outlineTail(c, art.tail, need * .6);
    thicken(c, art.outer ? need - art.line : (need - art.line) / 2, art.eye, art.outer);
    const dpr = DPR(x);
    const open = shrink(c, w, dpr);
    const face = species === 'budgie' && g ? budgieFace(g) : coverOf(species, g) || colors[art.faceRegion] || art.face || BASE[art.faceRegion];
    let smile = null;   // 愛情鳥貼貼時的笑眼（往上彎）
    if (SNUG_ART[species]) { const sm = toCanvas(c); smileEye(sm, art.eye, face, need * .8); smile = shrink(sm, w, dpr); }
    closeEye(c, art.eye, face, need * .8);
    const closed = shrink(c, w, dpr);
    return { open, closed, smile, ratio: c.height / c.width };
  })();
  cache.set(key, job);
  job.then(o => tagged(o, 'birdFrames', [species, w, g]), () => {});
  return job;
}

// 飛行兩格：{ up, down, w, h, left, top }。w＝站姿圖的畫面寬（跟 birdFrames 同一個 w），飛的鳥會一樣大；
// left、top＝飛行圖要放在站姿圖的哪裡，兩張圖的眼睛才會重疊
export async function flyFrames(species, w, g, x = 1) {
  const key = 'fly@' + species + '@' + w + (g ? '@' + JSON.stringify(g) : '') + keyX(x);
  if (cache.has(key)) return cache.get(key);
  const job = (async () => {
    if (!FLY_ART[species] && BIRD_ART[species]) throw new Error('沒有飛行圖');   // 有自己的圖、還沒畫飛行圖：不借玄鳳的飛行圖
    const F = FLY_ART[species] || FLY_ART.tiel, A = BIRD_ART[species] || BIRD_ART.tiel, colors = colorsOf(species, g);
    const [img, st] = await Promise.all([loadArt(F.src, species, g), loadImage(A.src)]); await breathe();
    const [bx0, by0, bx1, by1] = F.box, k0 = w / st.width, s = k0 * F.eyeScale;   // s＝飛行圖 1 像素在畫面上多大
    const need = lineOf(species) / s, dpr = DPR(x), sw = (bx1 - bx0) * s;
    const frames = []; for (const [i, [ex, ey]] of F.eyes.entries()) {
      if (i) await breathe();
      const c = document.createElement('canvas'); c.width = bx1 - bx0; c.height = by1 - by0;
      c.getContext('2d').drawImage(img, -(ex + bx0), -(ey + by0));
      if (species === 'budgie') { if (g) recolorBudgie(c, g, Object.assign(F.frames[i], { eye: F.eye })); } else recolor(c, colors, g, F);   // 頭紋位置算一次就記在那格
      thicken(c, F.outer ? need - F.line : (need - F.line) / 2, F.eye, F.outer);
      frames.push(shrink(c, sw, dpr));
    }
    const at = F.at || A.eye;   // 站姿圖要跟飛行圖眼睛對齊的點
    return { up: frames[0], down: frames[1], w: sw, h: (by1 - by0) * s, left: at.x * k0 - F.eye.x * s, top: at.y * k0 - F.eye.y * s };
  })();
  cache.set(key, job);
  job.then(o => tagged(o, 'flyFrames', [species, w, g]), () => {});
  return job;
}

// 特殊姿勢（凱克滑行）：{ open, happy, left, top, w }。w＝站姿圖的畫面寬；left、top＝放在站姿圖的哪裡，腳才會對齊
export async function surfFrames(species, w, g, x = 1) {
  const S = SURF_ART[species]; if (!S) return null;
  const key = 'surf@' + species + '@' + w + (g ? '@' + JSON.stringify(g) : '') + keyX(x);
  if (cache.has(key)) return cache.get(key);
  const job = (async () => {
    const A = BIRD_ART[species], [o, h, st] = await Promise.all([loadArt(S.open, species, g), loadArt(S.happy, species, g), loadImage(A.src)]); await breathe();
    const k = w / st.width, dpr = DPR(x), need = lineOf(species) / k;
    const one = (img, eye) => { const c = toCanvas(img); thicken(c, (need - S.line) / 2, eye, false); return shrink(c, w, dpr); };
    return { open: one(o, S.eye), happy: one(h, null), w, left: A.foot.x * st.width * k - S.foot.x * k, top: A.foot.y * st.height * k - S.foot.y * k,
      head: (S.foot.x - S.cheek) * k, originX: S.foot.x / o.width * 100, originY: S.foot.y / o.height * 100 };   // head＝腳到臉頰的畫面距離；origin＝以腳為中心轉
  })();
  cache.set(key, job);
  job.then(o => tagged(o, 'surfFrames', [species, w, g]), () => {});
  return job;
}

// 範圍 t 裡接近顏色 col 的像素改成線條色（反鋸齒照接近程度混）
function lineToBrown(c, t, col) {
  const W = c.width, H = c.height, x = c.getContext('2d'), im = x.getImageData(0, 0, W, H), d = im.data;
  for (let Y = Math.floor(H * t.y0); Y < Math.min(H, Math.ceil(H * t.y1)); Y++) for (let X = Math.floor(W * t.x0); X < Math.min(W, Math.ceil(W * t.x1)); X++) {
    const p = (Y * W + X) * 4; if (!d[p + 3]) continue;
    const e = Math.hypot(d[p] - col[0], d[p + 1] - col[1], d[p + 2] - col[2]), k = Math.max(0, Math.min(1, (40 - e) / 20)); if (!k) continue;
    for (let j = 0; j < 3; j++) d[p + j] = d[p + j] + (LINE[j] - d[p + j]) * k;
  }
  x.putImageData(im, 0, 0);
}
// 睡覺圖：{ img, left, top, w }。w＝站姿圖的畫面寬；left、top＝放在站姿圖的哪裡，腳才會對齊。換色跟站姿圖一樣（同一組基因）
export async function sleepFrames(species, w, g, x = 1) {
  const S = SLEEP_ART[species]; if (!S) return null;
  const key = 'sleep@' + species + '@' + w + (g ? '@' + JSON.stringify(g) : '') + keyX(x);
  if (cache.has(key)) return cache.get(key);
  const job = (async () => {
    const A = BIRD_ART[species], [img, st] = await Promise.all([loadArt(S.src, species, g), loadImage(A.src)]); await breathe();
    const c = toCanvas(img), k0 = w / st.width, k = k0 * (S.scale || 1), fw = w * (S.scale || 1), need = lineOf(species) / k;   // scale：睡覺圖畫得比站姿小一點的，放大到一樣
    if (S.tailLine) lineToBrown(c, S.tail, S.tailLine);   // 睡覺圖尾巴的框是深灰藍（不是咖啡色），先改成線條色，換色時才不會跟著變淺、變成一點一點的
    if (species === 'budgie') { if (g) recolorBudgie(c, g, S); } else recolor(c, colorsOf(species, g), g, S);
    thicken(c, S.outer ? need - S.line : (need - S.line) / 2, null, S.outer);
    return { img: shrink(c, fw, DPR(x)), w: fw, left: A.foot.x * st.width * k0 - S.foot.x * k, top: A.foot.y * st.height * k0 - S.foot.y * k };
  })();
  cache.set(key, job);
  job.then(o => tagged(o, 'sleepFrames', [species, w, g]), () => {});
  return job;
}
// 正面圖（12-12：ChatGPT 畫的虎皮正面，頭頂我照使用者紅線切成圓頂，ai-art/25）。跟站姿圖同比例（眼睛一樣大，量過）。
// foot＝兩腳中間、腳底（原圖像素，量過）；eyes＝兩隻眼睛；歪頭版不另外存圖，程式把頭轉 tilt 度（往下到身體漸漸變 0，頭和身體才接得起來）。
// 換色位置（量過）：嘴＝蠟膜到嘴尖；頭紋＝眼睛上面；翅膀＝兩邊肩膀露出的那一小段
export const FRONT_ART = {
  budgie: { src: 'art/24-budgie-front.webp', foot: { x: 761, y: 948 }, line: 13, outer: true, eyes: [{ x: 669, y: 281, r: 21 }, { x: 864, y: 281, r: 21 }],
    tilt: { deg: 9, cx: 766, cy: 660, y0: 440, y1: 640 },
    zones: { beak: [715, 820, 255, 400], headBars: { y1: 255, x0: 500, fx: 766, fy: 262 }, isWing: (x, y) => y > 400 && y < 560 && (x < 545 || x > 990),
      back: { x: -9999, y: -9999, rx: 1, ry: 1 }, piedArea: [560, 980, 560, 860], piedBand: { x: 766, y: 660, rx: 330, ry: 70 } } },
  // 玄鳳 45 度（12-16 ChatGPT 第 4 版第 3 次，ai-art/24-tiel-45-v4c-gpt；第 2 次頭大身體小、第 3 版太直立，見 出圖單-玄鳳45度第4版.md）。只有一個樣子（不歪頭）。
  // 量過：近的眼睛 43.5（站姿圖 37）→ scale .85，眼睛跟站姿一樣大；身體比例照站姿（用眼睛當單位，下巴到腳 7.75 對 7.27）。遠的眼睛只露一小條在臉邊（rx 扁的）。腳＝兩腳中間、粉色腳底下面。
  // 換色共用 recolor；派特、珍珠範圍照這張重量（胸口灰在左下、翅膀在中間偏右）
  tiel: { src: 'art/24-tiel-45-v4c.webp', foot: { x: 543, y: 900 }, line: 16, scale: .85, eyes: [{ x: 337, y: 411, r: 12, rx: 10 }, { x: 484, y: 380, r: 26 }],
    pied: { x0: .17, x1: .37, y0: .51, y1: .8, r0: .035, r1: .07, wing: { x: .47, y: .61, rx: .15, ry: .1 } }, pearl: { x0: .4, x1: .68, y0: .5, y1: .75, step: .035 } },
  // 金太陽 45 度歪頭（12-19 GPT 畫，ai-art/15-sun-45-gpt.png；舊的頭不歪、程式轉的 27-sun-45 不用了）。頭已經歪了，只有一個樣子。
  // 量過跟站姿圖一樣大（黑眼珠半徑 27.5 對 28），不用縮。眼睛＝白眼圈裡的黑眼珠（遠的那隻在嘴左邊，整顆露出來）；腳＝兩腳中間、腳底往上 4
  sun: { src: 'art/27-sun-45b.webp', foot: { x: 688, y: 941 }, line: 16, eyes: [{ x: 482, y: 347, r: 24 }, { x: 665, y: 240, r: 28 }] },
};
// 頭往旁邊歪：y0 以上整個轉 deg 度（以身體中心 cx、cy 轉），y0～y1 慢慢變 0
function twistHead(src, t) {
  const W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data, out = new ImageData(W, H), o = out.data;
  for (let y = 0; y < Math.min(H, t.y1); y++) {
    let k = y <= t.y0 ? 1 : 1 - (y - t.y0) / (t.y1 - t.y0); k = k * k * (3 - 2 * k);
    const a = -t.deg * Math.PI / 180 * k, ca = Math.cos(a), sa = Math.sin(a);
    for (let x = 0; x < W; x++) {
      const dx = x - t.cx, dy = y - t.cy, xs = t.cx + dx * ca - dy * sa, ys = t.cy + dx * sa + dy * ca, x0 = Math.floor(xs), y0 = Math.floor(ys);
      if (x0 < 0 || y0 < 0 || x0 >= W - 1 || y0 >= H - 1) continue;
      const fx = xs - x0, fy = ys - y0; let A = 0, r = 0, g = 0, b = 0;
      for (const [ex, ey, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
        const j = ((y0 + ey) * W + x0 + ex) * 4, aw = d[j + 3] * w; A += aw; r += d[j] * aw; g += d[j + 1] * aw; b += d[j + 2] * aw; }
      if (A <= 0) continue; const i = (y * W + x) * 4; o[i] = r / A; o[i + 1] = g / A; o[i + 2] = b / A; o[i + 3] = A;
    }
  }
  const c = toCanvas(src), cx = c.getContext('2d');
  cx.clearRect(0, 0, W, t.y1); const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; tmp.getContext('2d').putImageData(out, 0, 0);
  cx.drawImage(tmp, 0, 0, W, t.y1, 0, 0, W, t.y1); return c;
}
// 正面圖：{ views: [{ open, closed }（正面）, { open, closed }（歪頭，有 tilt 才有）], left, top, w }。放法跟睡覺圖一樣（腳對齊站姿圖的腳）；
// scale＝這張圖要縮多少才跟站姿圖一樣大
export async function frontFrames(species, w, g, x = 1) {
  const F = FRONT_ART[species]; if (!F) return null;
  const key = 'front@' + species + '@' + w + (g ? '@' + JSON.stringify(g) : '') + keyX(x);
  if (cache.has(key)) return cache.get(key);
  const job = (async () => {
    const A = BIRD_ART[species], [img, st] = await Promise.all([loadArt(F.src, species, g), loadImage(A.src)]); await breathe();
    const c = toCanvas(img), k0 = w / st.width, k = k0 * (F.scale || 1), fw = w * (F.scale || 1), need = lineOf(species) / k, dpr = DPR(x);
    const colors = colorsOf(species, g);
    if (species === 'budgie') { if (g) recolorBudgie(c, g, F); } else recolor(c, colors, g, F);
    const shut = toCanvas(c), face = species === 'budgie' ? (g ? budgieFace(g) : A.face) : null;
    // 玄鳳、金太陽：蓋眼睛的顏色直接取眼睛正上方那點（換過色、保留明暗後的臉色或眼圈色），不然看得出一圈
    const sample = e => { const p = c.getContext('2d').getImageData(e.x, e.y - e.r - 6, 1, 1).data; return [p[0], p[1], p[2]]; };
    for (const e of F.eyes) closeEye(shut, e, face || sample(e), need * .8);
    const done = (src, eyes) => { const x = toCanvas(src); thicken(x, F.outer ? need - F.line : (need - F.line) / 2, eyes, F.outer); return shrink(x, fw, dpr); };
    const turn = (e, t) => { const a = t.deg * Math.PI / 180, dx = e.x - t.cx, dy = e.y - t.cy; return { ...e, x: t.cx + dx * Math.cos(a) - dy * Math.sin(a), y: t.cy + dx * Math.sin(a) + dy * Math.cos(a) }; };   // 眼睛都在 y0 以上（整個轉）
    await breathe();
    const pairs = F.tilt ? [[c, shut, F.eyes], [twistHead(c, F.tilt), twistHead(shut, F.tilt), F.eyes.map(e => turn(e, F.tilt))]] : [[c, shut, F.eyes]];
    const views = []; for (const [o, s, e] of pairs) { await breathe(); const open = done(o, e); await breathe(); views.push({ open, closed: done(s, e) }); }
    return { views, w: fw, left: A.foot.x * st.width * k0 - F.foot.x * k, top: A.foot.y * st.height * k0 - F.foot.y * k };
  })();
  cache.set(key, job);
  job.then(o => tagged(o, 'frontFrames', [species, w, g]), () => {});
  return job;
}
// 倒掛圖（12-13：ChatGPT 畫小太陽倒掛，肚子朝前、腳在上抓桿、頭在下抬起看人，ai-art/29）。沒有倒掛圖的鳥照舊把站姿圖上下翻。
// grip＝兩腳中間、看不見的橫桿下緣（原圖像素，量過）：對到站姿圖腳的位置，鞦韆把那點放在橫桿下緣。
// 量過這張鳥畫得比站姿圖小（眼圈 68 對 87、身體 655 對 703）→ scale 放大。eyes＝近、遠兩隻（遠的扁），s＝蓋眼睛時取白眼圈顏色的點
// 12-19 換成 GPT 新畫的側面倒掛（ai-art/16-gcc-hang-gpt.png，直的 1024×1536；舊的肚子朝前那張 29-gcc-hang 不用了）：一樣大（黑眼珠半徑 28 對 28），scale 1；只看得到一隻眼睛
export const HANG_ART = {
  gcc: { src: 'art/29-gcc-hang-b.webp', grip: { x: 552, y: 600 }, line: 17, scale: 1,
    eyes: [{ x: 393, y: 1250, r: 28, s: [393, 1214] }] },
};
// 倒掛：{ open, closed, left, top, w, origin }。origin＝grip 在圖上的位置（%），以腳為中心輕輕擺。放法跟睡覺圖一樣（grip 對齊站姿圖的腳）
export async function hangFrames(species, w, colors, x = 1) {
  const H = HANG_ART[species]; if (!H) return null;
  const key = 'hang@' + species + '@' + w + (colors ? '@' + JSON.stringify(colors) : '') + keyX(x);
  if (cache.has(key)) return cache.get(key);
  const job = (async () => {
    const A = BIRD_ART[species], [img, st] = await Promise.all([loadArt(H.src, species, colors), loadImage(A.src)]); await breathe();
    const c = toCanvas(img), k0 = w / st.width, k = k0 * H.scale, fw = w * H.scale, need = lineOf(species) / k, dpr = DPR(x);
    const shut = toCanvas(c), g = c.getContext('2d');
    for (const e of H.eyes) { const p = g.getImageData(e.s[0], e.s[1], 1, 1).data; closeEye(shut, e, [p[0], p[1], p[2]], need * .8); }
    const done = src => { const x = toCanvas(src); thicken(x, (need - H.line) / 2, H.eyes, false); return shrink(x, fw, dpr); };
    return { open: done(c), closed: done(shut), w: fw, left: A.foot.x * st.width * k0 - H.grip.x * k, top: A.foot.y * st.height * k0 - H.grip.y * k,
      origin: (H.grip.x / c.width * 100).toFixed(2) + '% ' + (H.grip.y / c.height * 100).toFixed(2) + '%' };
  })();
  cache.set(key, job);
  job.then(o => tagged(o, 'hangFrames', [species, w, colors]), () => {});
  return job;
}
// 貼貼圖（12-12：ChatGPT 畫小鸚身體前傾、頭低下往左歪；牡丹換色＋白眼圈，tools-art/lovebird.cjs snuggle）。跟站姿圖同比例，腳對齊站姿圖的腳。
// eyes＝近、遠兩隻眼睛（原圖是笑眼）：c＝中心、hw＝半寬、a＝傾斜（弧度，頭歪）、box＝要擦掉重畫的範圍 [x0,x1,y0,y1]（遠的那隻左邊貼著外框，不擦外框）。
// cheek＝最左邊臉頰那點的 x（兩隻靠在一起時用）
export const SNUG_ART = {
  love:    { src: 'art/28-lovebird-snuggle.webp', foot: { x: 695, y: 847 }, line: 15, cheek: 350 },
  fischer: { src: 'art/28-fischer-snuggle.webp',  foot: { x: 695, y: 847 }, line: 15, cheek: 350 },
  masked:  { src: 'art/28-masked-snuggle.webp',   foot: { x: 695, y: 847 }, line: 15, cheek: 350 },
};
const SNUG_EYES = [{ c: [527, 404], hw: 34, a: -.45, open: [25, 29], box: [486, 568, 370, 436] },
                   { c: [414, 512], hw: 17, a: -.55, open: [12, 20], box: [399, 436, 490, 534] }];
// 擦掉眼睛：範圍裡深色的點（眼睛的線）換成最近的非深色點的顏色（紅、粉紅、白眼圈交界照樣接起來）
function eraseDark(c, [x0, x1, y0, y1]) {
  const W = x1 - x0, H = y1 - y0, ctx = c.getContext('2d'), im = ctx.getImageData(x0, y0, W, H), d = im.data, N = W * H;
  const dark = new Uint8Array(N), q = [];
  for (let i = 0; i < N; i++) { const p = i * 4; if (d[p + 3] > 100 && lum([d[p], d[p + 1], d[p + 2]]) < 150) dark[i] = 1; }
  const grow = dark.slice(); for (let i = 0; i < N; i++) if (dark[i]) { const x = i % W; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && Math.abs((j % W) - x) <= 1) grow[j] = 1; }   // 多擦一圈反鋸齒的邊
  for (let i = 0; i < N; i++) if (!grow[i] && d[i * 4 + 3] > 200) q.push(i);
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W;
    for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && Math.abs((j % W) - x) <= 1 && grow[j]) { grow[j] = 0; for (let k = 0; k < 3; k++) d[j * 4 + k] = d[i * 4 + k]; d[j * 4 + 3] = 255; q.push(j); } }
  ctx.putImageData(im, x0, y0);
}
// 畫眼睛：open＝豆豆眼（只畫在鳥身上），smile＝往上彎的笑眼，sleep＝往下彎的閉眼
function drawEye(c, e, kind, lineW, eyeColor = [93,68,63]) {
  const x = c.getContext('2d'); x.save(); x.translate(e.c[0], e.c[1]); x.rotate(e.a);
  if (kind === 'open') { x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgb(${eyeColor})`; x.beginPath(); x.ellipse(0, 0, e.open[0], e.open[1], 0, 0, 7); x.fill(); }
  else { x.strokeStyle = `rgb(${LINE_PAINT})`; x.lineWidth = lineW; x.lineCap = 'round'; const k = kind === 'smile' ? -1 : 1;
    x.beginPath(); x.moveTo(-e.hw, 0); x.quadraticCurveTo(0, k * e.hw * .95, e.hw, 0); x.stroke(); }
  x.restore();
}
// 站姿圖的笑眼：蓋掉眼睛、畫往上彎的弧
function smileEye(c, eye, faceColor, lineW) {
  const x = c.getContext('2d');
  x.fillStyle = `rgb(${faceColor})`; x.beginPath(); x.arc(eye.x, eye.y, eye.r + 4, 0, 7); x.fill();
  x.strokeStyle = `rgb(${LINE_PAINT})`; x.lineWidth = lineW; x.lineCap = 'round';
  x.beginPath(); x.moveTo(eye.x - eye.r - 2, eye.y + 6); x.quadraticCurveTo(eye.x, eye.y - eye.r * 1.1, eye.x + eye.r + 2, eye.y + 6); x.stroke();
}
// 貼貼：{ eyes: { smile, open, sleep }（貼貼圖三種眼睛）, w, left, top, reach }。站姿圖的笑眼在 birdFrames 的 smile。
// reach＝腳到最左邊臉頰的畫面距離（兩隻靠在一起要隔多遠用）
export async function snuggleFrames(species, w, g, x = 1) {
  const S = SNUG_ART[species]; if (!S) return null;
  const key = 'snug@' + species + '@' + w + (g ? '@' + JSON.stringify(g) : '') + keyX(x);
  if (cache.has(key)) return cache.get(key);
  const job = (async () => {
    const A = BIRD_ART[species], [img, st] = await Promise.all([loadArt(S.src, species, g), loadImage(A.src)]); await breathe();
    const k = w / st.width, need = lineOf(species) / k, dpr = DPR(x), K = kindOf(species, g);
    const thick = c => { thicken(c, (need - S.line) / 2, null, false); return c; };
    const bare = toCanvas(img); for (const e of SNUG_EYES) eraseDark(bare, e.box); thick(bare);   // 先擦掉眼睛、加粗線條，再畫眼睛（眼睛才不會跟著變粗）
    const eyes = { smile: shrink(thick(toCanvas(img)), w, dpr) };
    for (const kind of ['open', 'sleep']) { const c = toCanvas(bare); for (const e of SNUG_EYES) drawEye(c, e, kind, need * .8 * (e.hw > 20 ? 1 : .8), K && K.eye); eyes[kind] = shrink(c, w, dpr); }
    return { eyes, w, left: A.foot.x * st.width * k - S.foot.x * k, top: A.foot.y * st.height * k - S.foot.y * k, reach: (S.foot.x - S.cheek) * k };
  })();
  cache.set(key, job);
  job.then(o => tagged(o, 'snuggleFrames', [species, w, g]), () => {});
  return job;
}

// 12-23 這種鳥畫了哪些姿勢（明信片照片用：只寄有畫的姿勢）。姿勢名＝core PC_SCENES 的 pose；新鳥畫好姿勢就自動會出現，不用另外列名單
const POSE_ART = () => ({ fly: FLY_ART, sleep: SLEEP_ART, front: FRONT_ART, surf: SURF_ART, hang: HANG_ART, snug: SNUG_ART });
export const posesOf = species => Object.entries(POSE_ART()).filter(([, t]) => t[species]).map(([k]) => k);
