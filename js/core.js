// 鸚鵡蒐集：遊戲規則核心（不碰畫面，瀏覽器和 node 測試共用）
// 數字來源：數值規劃.md（2026-12-10 使用者確認「先這麼做試試」）

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'birds-save-2';   // 存在瀏覽器的名字，改了會讀不到舊存檔（需求 X3）。12-13 開場劇情：存檔全部歸零重來（使用者），所以換新名字

export const MIN = 60 * 1000;
export const HOUR = 60 * MIN;

export const RULES = {
  rareMultiplier: 2,              // ★★ 以上的鳥羽毛 ×2
  offlineCap: 24 * HOUR,          // 離開再久也只算 24 小時（需求 G5）
  maxFoods: 1,                    // 12-17 使用者：房間一次只放一種（換的時候直接換掉）
  logSize: 50,
};

// 12-17 使用者：食物用標籤分（穀物、蔬菜、熱熱的、冷、甜的、堅硬…），每種鳥喜歡的標籤不一樣（SPECIES.foodTags）；
// 食物有一個標籤是牠喜歡的，牠就喜歡這個食物。之後食物變多，只要給標籤。沒放＝滋養丸（沒有標籤，誰都不特別喜歡）
export const FOODS = {
  seed:   { name: '滋養丸', basic: 1, intro: '船上自己合成的，用不完。誰都不特別喜歡。', lasts: 6 * HOUR, price: 0, tags: [] },   // 12-17 使用者：基本飼料改名滋養丸（船上自己合成，用不完）
  millet: { name: '小米穗', lasts: 12 * HOUR, price: 0, goods: 1, tags: ['穀物'] },   // 12-17 使用者：不能買，只能種（教學送 3 根）；放一根用一根
  jungle: { name: '叢林果', lasts: 12 * HOUR, price: 0, goods: 1, tags: ['甜的'] },   // 星球特產（果實＝食物的一種）：放一顆用掉一顆
  carrot: { name: '胡蘿蔔', lasts: 12 * HOUR, price: 0, goods: 1, tags: ['蔬菜'] },   // 雪晶星的作物，只能種
  coco:   { name: '椰子', lasts: 12 * HOUR, price: 0, goods: 1, tags: ['堅硬'] },     // 12-31 潮汐星的作物（id 不用 coconut：跟家具「椰子小屋」撞名）
  pitaya: { name: '火龍果', lasts: 12 * HOUR, price: 0, goods: 1, tags: ['冷'] },     // 12-31 月塵星的作物（仙人掌的果實）
};
// 12-23 basic＝基本食物：用不完、盤子空著時就是它（原本程式裡到處寫「是不是滋養丸」）
export const BASIC_FOOD = Object.keys(FOODS).find(k => FOODS[k].basic);
export const isBasicFood = k => !!(FOODS[k] && FOODS[k].basic);
export const ROOM_FOODS = Object.keys(FOODS);   // 12-23 所有食物都能放（原本一個個列）
// 選食物的清單只列拿過的（滋養丸用不完；作物有種子也算）：之後食物很多種，沒拿過的不要整排灰掉
export const foodsHave = (s, list) => list.filter(k => isBasicFood(k) || k in s.goods || Object.keys(SEEDS).some(id => SEEDS[id].crop === k && id in s.seeds));
// ---------- 12-17 種植（使用者）：實驗室「種植」模式。種子另外拿（戶外的鳥、太空站的鳥偶爾帶回），種一顆少一顆；收成只給作物 ----------
// 之後種子會有很多種：每種寫「長出什麼、幾個、多久」就好。作物存在 s.goods（跟叢林果一樣，放一個用一個）
export const SEEDS = {
  millet: { name: '小米種子', crop: 'millet', n: 3, time: 6 * HOUR },   // 12-17 使用者：一顆收 3 根、6 小時
  carrot: { name: '胡蘿蔔種子', crop: 'carrot', n: 2, time: 8 * HOUR },
  coco:   { name: '椰子種子', crop: 'coco', n: 2, time: 8 * HOUR },       // 12-31 潮汐星、月塵星（數字照胡蘿蔔）
  pitaya: { name: '火龍果種子', crop: 'pitaya', n: 2, time: 8 * HOUR },
};
export const PLOTS_START = 1;            // 12-17 使用者：一開始 1 格，之後擴充
export const SEED_FROM = { out: 1 / 100, station: 1 / 200 };   // 外面每帶回 100 個特產多 1 顆種子；太空站每掉 200 根羽毛撿到 1 顆（12-31 使用者：種子太多，機率降低；原本 1/5、1/10）
export const TUTORIAL_MILLET = 3;        // 12-17 使用者：小米穗不能買，開放食物時送 3 根
const seedOf = planet => PLANETS[planet].seed;   // 12-31 每顆星球都有自己的作物
const addSeeds = (s, id, n) => { if (n > 0) s.seeds[id] = (s.seeds[id] || 0) + n; };
export const seedCount = s => Object.values(s.seeds || {}).reduce((a, n) => a + n, 0);
// 開放食物時送小米穗（只送一次；舊存檔食物已經開了的，讀檔時補送）
export function giftMillet(s) { if (s.story.milletGift) return 0; s.story.milletGift = 1; s.goods.millet = (s.goods.millet || 0) + TUTORIAL_MILLET; return TUTORIAL_MILLET; }
const gardenOf = s => (s.garden = s.garden || { plots: Array(PLOTS_START).fill(null) });
export const gardenState = s => gardenOf(s);
// 一格的狀態：empty 空的／grow 長大中（p 0～1、left 還要多久）／ready 可以收
export function plotState(s, i, now) {
  const p = gardenOf(s).plots[i]; if (!p) return { st: 'empty' };
  const S = SEEDS[p.id], left = p.at + S.time - now;
  return left > 0 ? { st: 'grow', id: p.id, p: 1 - left / S.time, left } : { st: 'ready', id: p.id, p: 1, left: 0 };
}
// 12-19 研究在第一次拿到叢林果後才開（叢林星不要一次開太多）
export function gotGoods(s) { if (s.story) s.story.gotGoods = 1; }
export function plantSeed(s, i, id, now) {
  const g = gardenOf(s);
  if (i < 0 || i >= g.plots.length) return { ok: false, reason: '沒有這一格耶' };
  if (g.plots[i]) return { ok: false, reason: '這格已經種了喔' };
  if (!SEEDS[id] || !(s.seeds[id] > 0)) return { ok: false, reason: '沒有' + (SEEDS[id] ? SEEDS[id].name : '種子') + '了耶' };
  s.seeds[id]--; g.plots[i] = { id, at: now };
  if (s.story) s.story.planted = 1;   // 12-21 使用者：「種植就好了，不用等收成／收成搬到支線去，不要卡主線進度」→ 種下去就接太空站的觀測紀錄劇情
  return { ok: true };
}
export function harvest(s, i, now) {
  const st = plotState(s, i, now);
  if (st.st !== 'ready') return { ok: false, reason: st.st === 'empty' ? '這格還沒種喔' : '還沒長好喔' };
  const S = SEEDS[st.id]; s.goods[S.crop] = (s.goods[S.crop] || 0) + S.n; gardenOf(s).plots[i] = null;
  if (s.story) s.story.harvested = 1;   // 12-19 第一次收成（12-21 起主線改看 planted，收成不卡主線；這個留著舊存檔算「種過」）
  return { ok: true, crop: S.crop, n: S.n };
}
export const likesFood = (species, id) => !!(id && FOODS[id]) && FOODS[id].tags.some(x => SPECIES[species].foodTags.includes(x));

// 家具：type＝類型（FURN_TYPES，決定鳥在上面的動作）；place＝掛牆上或放地上；spots＝可以同時停幾隻；放地上的都可以放到星球戶外（12-28）
// price＝商店價錢（羽毛；數值規劃.md：家具 50～300，一天約賺 80～150）；沒有 price＝還沒有圖，商店顯示「準備中」
const SMALL = ['小型', '中小型'];
const BIG = ['中型', '大型', '超大型'];   // 12-19 星球家具開始分體型（星球提案-第二第三.md）：大鳥才能玩的位子；現在的鳥都還是小型、中小型，只會站著   // 這批家具大小以中小型（玄鳳）為準（家具規劃.md）
// 12-23 使用者：家具分「類型」，鳥在上面的動作（名單狀態、家具卡說明）跟著類型走，不跟著哪一件家具走 → 新家具只要選類型，不用另外寫句子
// act＝鳥在這類家具上做什麼（名單「在暖暖點心盤吃點心」、家具卡「鳥鳥在這裡吃點心，羽毛會存在這裡」）
export const FURN_TYPES = {
  perch:  { name: '棲架', act: '理毛' },
  swing:  { name: '鞦韆', act: '盪來盪去' },
  climb:  { name: '爬架', act: '爬上爬下' },
  nest:   { name: '小窩', act: '休息' },
  feeder: { name: '食盤', act: '吃點心' },
  toy:    { name: '玩具', act: '玩耍' },
  bath:   { name: '浴盆', act: '玩水' },
};
// 12-23 使用者：鳥喜歡的家具也照類型（SPECIES.favType），喜歡鞦韆的鳥，每一種鞦韆都喜歡；新家具不用回頭改鳥
export const likesFurn = (species, fid) => !!(SPECIES[species] && FURNITURE[fid] && FURNITURE[fid].type === SPECIES[species].favType);
export const furnAct = id => (FURN_TYPES[(FURNITURE[id] || {}).type] || {}).act || '玩耍';
export const FURNITURE = {
  perch:   { type: 'perch', name: '浮空棚架', intro: '飄在牆上的小平台，不知道為什麼就是不會掉下來。', place: 'wall', spots: 2, price: 80 },
  swing:   { type: 'swing', name: '甜甜圈鞦韆', intro: '看起來甜甜的，好想咬一口。晃呀晃，晃到頭暈也不想下來。', place: 'wall', spots: 1, price: 100, from: 'jungle', rules: [{ sizes: SMALL, play: '晃鞦韆、倒掛' }] },
  // rules：每個位子誰能玩（家具規劃.md）。sizes＝體型、species＝鳥種；不合的鳥只會站著不玩；only＝不合的鳥連站都不站
  cupcake: { type: 'nest', name: '杯子蛋糕屋', intro: '香香的奶油屋頂，裡面是最安心的小窩。', place: 'floor', spots: 2, price: 150, from: 'jungle', rules: [null, { sizes: SMALL, only: true, play: '門口站棍和窩' }] },
  teacup:  { type: 'feeder', name: '暖暖點心盤', intro: '熱熱的點心，香味會飄很遠。小鳥也可以來啄兩口。', place: 'floor', spots: 2, price: 120, rules: [{ sizes: SMALL, only: true, play: '杯緣吃種子' }, { sizes: SMALL, play: '撿盤子上的種子' }] },
  ladder:  { type: 'climb', name: '餅乾棒梯子', intro: '一節一節往上爬，爬到最上面就是勝利。', place: 'wall', spots: 1, price: 100, from: 'jungle', rules: [{ sizes: SMALL, only: true, play: '爬梯子' }] },
  bath:    { type: 'bath', name: '果凍浴盆', intro: 'Q 彈的果凍浴盆，洗完澡羽毛亮晶晶。', place: 'floor', spots: 2, price: 180, from: 'jungle', rules: [null, { sizes: SMALL, only: true, play: '洗澡' }] },
  rack:    { type: 'perch', name: '基因試管架', intro: '一排會發光的試管，小小的鳥鳥剛好站得上去。投影小鳥也很喜歡。', place: 'wall', spots: 2, price: 90, rules: [{ sizes: ['小型'], only: true, play: '站在試管上' }, { sizes: ['小型'], only: true, play: '站在試管上' }] },   // 12-31 使用者：改成小型鳥也可以上去（原本只有投影小鳥會停）
  // 12-19 小樣：潮汐星、雪晶星的家具（GPT 畫，出圖單-1218晚上.md 20～37）。from＝哪顆星球的家具：印的時候要付那顆星球的特產（furnCost）；設計圖怎麼拿到看 PLANS
  driftwood: { type: 'climb', name: '漂流木爬架', intro: '海浪送來的大樹枝，粗的細的都有，爬上爬下玩一整天。', place: 'floor', spots: 3, price: 220, from: 'tide', rules: [null, null, { sizes: SMALL, only: true, play: '站細枝' }] },
  netbridge: { type: 'climb', name: '繩網吊橋', intro: '軟軟晃晃的繩網，踩著木板一格一格走過去。', place: 'wall', spots: 2, price: 180, from: 'tide' },
  hammock:   { type: 'nest', name: '貝殼吊床', intro: '粉紅貝殼裡鋪了軟墊，窩進去就不想出來。', place: 'wall', spots: 2, price: 140, from: 'tide', rules: [null, { sizes: SMALL, only: true, play: '窩進吊床' }] },
  coconut:   { type: 'nest', name: '椰子小屋', intro: '半顆椰子殼做的小屋，屋頂是大大的葉子。', place: 'floor', spots: 2, price: 200, from: 'tide', rules: [null, { sizes: BIG, play: '鑽進大洞口' }] },
  seaball:   { type: 'toy', name: '海草紙捲球', intro: '海草編的球塞滿紙捲，咬一咬、拉一拉，越拆越好玩。', place: 'wall', spots: 1, price: 90, from: 'tide' },
  pinestand: { type: 'climb', name: '雪松大爬架', intro: '頂端的大平台積著雪，每根樹枝都站得住。', place: 'floor', spots: 4, price: 240, from: 'snow' },
  sled:      { type: 'swing', name: '雪橇大鞦韆', intro: '紅色雪橇當座位的大圈鞦韆，還掛著一條暖暖的圍巾。', place: 'wall', spots: 1, price: 180, from: 'snow', rules: [{ sizes: BIG, play: '盪大鞦韆' }] },
  chime:     { type: 'toy', name: '冰條風鈴', intro: '一排透明的冰條，風一吹就叮叮響。', place: 'wall', spots: 2, price: 120, from: 'snow', rules: [{ sizes: SMALL, only: true, play: '站上橫桿' }, { sizes: SMALL, only: true, play: '站上橫桿' }] },
  cabin:     { type: 'nest', name: '暖爐小木屋', intro: '圓門裡看得到小暖爐，外面再冷都不怕。', place: 'floor', spots: 2, price: 220, from: 'snow', rules: [null, { sizes: BIG, play: '進屋取暖' }] },
  pinebox:   { type: 'toy', name: '松果覓食箱', intro: '木箱裡藏著松果和紙團，翻一翻總會找到好吃的。', place: 'floor', spots: 2, price: 150, from: 'snow' },
  // 12-19 小樣：月塵星（doc/劇本/第四顆星球提案.md 第六節）。使用者 12-19「照十件做」時發現地上只放得下 2～4 件 → 3 件掛牆、地上 2 件做瘦小的。圖先用程式畫（art/90～94），之後換 GPT 圖
  moonswing: { type: 'swing', name: '月牙鞦韆', intro: '一彎淡金色的月牙，用星星繩子吊著。鳥鳥站上去輕輕一晃，像在夜空裡划船。', place: 'wall', spots: 1, price: 180, from: 'dune', rules: [{ sizes: BIG, play: '盪月牙' }] },
  starladder: { type: 'climb', name: '星星繩梯', intro: '深藍色的繩子串著一顆顆星星，一格一格爬上去。', place: 'wall', spots: 1, price: 140, from: 'dune', rules: [{ play: '爬繩梯' }] },
  puffbasket: { type: 'nest', name: '銀絨花吊籃', intro: '倒掛的大銀絨花，裡面軟綿綿的，會發出淡淡的光。', place: 'wall', spots: 2, price: 150, from: 'dune', rules: [null, { sizes: SMALL, only: true, play: '窩進花裡' }] },
  cactus:    { type: 'climb', name: '軟刺仙人掌爬架', intro: '圓胖的仙人掌，刺是軟軟的小圓點。瘦瘦高高，不佔地方。', place: 'floor', spots: 3, price: 200, from: 'dune' },
  glassdome: { type: 'nest', name: '玻璃圓頂小窩', intro: '小小的玻璃圓頂，底下鋪著會發光的細沙。', place: 'floor', spots: 2, price: 160, from: 'dune', rules: [null, { sizes: SMALL, only: true, play: '鑽進小窩' }] },
};
// 一開始送的家具（新存檔已經擺好）
// 體型（鳥圈常用的分法）：家具大小固定，靠「誰能玩哪個位子」配合鳥，不為大鳥放大家具
export const SIZE_CLASSES = ['小型', '中小型', '中型', '大型', '超大型'];
const spotRule = (id, i) => (FURNITURE[id].rules || [])[i] || null;
export function canPlay(species, id, i) {
  const r = spotRule(id, i), sp = SPECIES[species];
  return !r || ((!r.sizes || r.sizes.includes(sp.sizeClass)) && (!r.species || r.species.includes(species)));
}
// 小鸚、牡丹（愛情鳥）：兩隻站同一件家具會貼貼（main.js）；來的時候房間裡已經有同類，優先站同一件家具（12-12 使用者）
export const LOVEBIRDS = ['love', 'fischer', 'masked'];
export const canStand = (species, id, i) => { const r = spotRule(id, i); return !r || !r.only || canPlay(species, id, i); };
export const START_FURNITURE = { perch: 1, cupcake: 1, rack: 1 };   // 舊存檔用（新開局房間沒有家具，見 STORY）
// ---------- 開場劇情與系統開放（12-13 使用者，新手劇情.md）----------
// story.step＝劇情走到哪（照 STORY_STEPS 的順序）；open＝已經開放的系統；blueprints＝有設計圖的家具（設計室沒有的是黑影）
// 還沒輪到的系統不開放：選單格子暗著、按鈕不出現。舊存檔（沒有 story）當作劇情走完、全部開放
// 圖鑑研究：孵 1 隻看得到名字、介紹、產地；2 隻解開喜歡和外型資料；3 隻全開
export const RESEARCH_FULL = 3;
export const researchOf = (s, id) => Math.min(RESEARCH_FULL, (s.research && s.research[id]) || 0);
export const STORY_STEPS = ['cryo', 'meet', 'lonely', 'lab', 'egg', 'palms', 'print', 'place', 'seat', 'visit', 'second', 'dex', 'quake', 'free'];   // second＝放好家具後孵第 2 隻（12-14）；dex＝圖鑑、quake＝亂流（12-17 補：原本漏寫，這兩步時選位子、長按帶鳥都沒反應）
export const OPEN_KEYS = ['lab', 'dex', 'shop', 'bridge', 'feathers', 'edit', 'food', 'light', 'look', 'roster', 'out', 'cabin', 'outdoor', 'study', 'plant', 'obs', 'post', 'obs2', 'obs3'];   // obs3＝雪晶星小木屋的觀測紀錄   // 12-19 plant＝種植（研究完第一張設計圖，小管家送生長艙）、obs＝太空站的觀測紀錄可以研究了、post＝見過宇宙郵差（送走、明信片）、obs2＝燈塔的觀測紀錄可以研究了（第一次收成後）   // study＝實驗室的研究（12-17：叫醒小管家後）   // outdoor＝星球戶外什麼家具都能擺、船上的鳥會出來玩（12-15）   // cabin＝艙房擴建（先不開）
// 12-16 使用者：教學期間鳥太少 → 培育機裡剩下的「高濃度培養液」：從第二顆蛋開始算 1 小時（離線也照算），這段時間開始孵的蛋 ÷5
// （泰拉星的鳥 1～3 分、暖芽的鳥 6 分，金太陽 24 分）。畫面上是培育機頂端的 6 格黃燈，10 分鐘暗一格
export const BOOST_TIME = HOUR, BOOST_DIV = 5, BOOST_LIGHTS = 6;
export const boostLeft = (s, now) => s.boostUntil == null ? BOOST_TIME : Math.max(0, s.boostUntil - now);   // null＝還沒開始
export const FIRST_EGG = 10 * 1000;   // 第一顆蛋只要 10 秒（教學不乾等；12-14 使用者：30 秒→10 秒，培養液狀況好）
export const storyAt = (s, step) => STORY_STEPS.indexOf(s.story.step) >= STORY_STEPS.indexOf(step);
export const isOpen = (s, k) => !!s.open[k];
// 太空站開門（第 10 段）：一定要同時記下開始算的時間，不然 simulateStation 會把經過的時間丟掉
export function openStation(s, now) { s.open.station = 1; s.station.lastAt = now; }
// 研究開放（12-19）：種植另外開，先記成「還沒開」，讀檔時才不會被當成舊存檔補開
export function openStudy(s) { s.open.study = 1; if (!s.open.plant) s.open.plant = 0; for (const how of ['spot', 'mark']) givePlan(s, STATION_HOME, how); }   // 12-31 太空站倉庫翻出來的兩張損毀設計圖
export const hasBlueprint = (s, id) => !!s.blueprints[id];
// ---------- 艙房（使用者 12-30）：A-01 以外有三間沒人用，整理好一間多住 3 隻（6 → 15）；每間都能佈置、放鳥，鳥自己在各間飛來飛去 ----------
// no＝門牌；why＝為什麼不能住（畫面照這個畫）；cost、n＝整理要用的東西（feathers 或特產 id）和幾個
// 第一間要便宜：住滿常常在太空站修好之前，貴了會吃掉修太空站的羽毛（模擬：100 根最多晚 24 分鐘，40 根不影響）
export const ROOMS = [{ no: 'A-01' }, { no: 'A-02', why: 'dust', cost: 'feathers', n: 40 }, { no: 'A-03', why: 'dark', cost: 'jungle', n: 30 }, { no: 'A-04', why: 'crack', cost: 'tide', n: 30 }];
export const CABIN_STEP = 3;
export const roomOpen = (s, r) => !r || s.rooms.includes(r);
export const openRooms = s => ROOMS.map((_, r) => r).filter(r => roomOpen(s, r));
export const shutRooms = s => ROOMS.map((_, r) => r).filter(r => !roomOpen(s, r));
export const costName = r => ROOMS[r].cost === 'feathers' ? '羽毛' : matName(ROOMS[r].cost);
export const roomHave = (s, r) => ROOMS[r].cost === 'feathers' ? s.feathers : s.goods[ROOMS[r].cost] || 0;
export const canClean = (s, r) => !roomOpen(s, r) && roomHave(s, r) >= ROOMS[r].n;
export const nextRoom = s => { const q = shutRooms(s); return q.find(r => canClean(s, r)) ?? q[0]; };   // 接著整理哪一間：東西夠的先；都整理好了＝undefined
export function cleanRoom(s, r, now) {
  const R = ROOMS[r]; if (!R || roomOpen(s, r)) return { ok: false, reason: '這間已經能住囉' };
  catchUp(s, now); if (!canClean(s, r)) return { ok: false, reason: costName(r) + '不夠耶' };
  if (R.cost === 'feathers') s.feathers -= R.n; else s.goods[R.cost] -= R.n;
  s.rooms.push(r); s.cabin = Math.max(s.cabin, CABIN_START + CABIN_STEP * s.rooms.length);
  log(s, now, '整理好 ' + R.no);
  return { ok: true, n: CABIN_STEP };
}
// 家具、房間裡的鳥在哪一間（沒寫＝A-01）
export const furnRoom = f => f.r || 0;
export const visitRoom = (s, v) => { const f = v.furnitureUid != null && s.room.furniture.find(x => x.uid === v.furnitureUid); return f ? furnRoom(f) : v.r || 0; };
export const cabinFull = s => shipCount(s) >= s.cabin;
// 還沒擺出來的家具數量
export const spareFurniture = (s, id) => (s.owned[id] || 0) - s.room.furniture.filter(f => f.id === id).length - slotsOut(s, id);   // 12-28 擺在星球上的也算擺出來了
// 房間自由擺放（12-11 使用者選，規則在 房間擺放.md）：家具記 x,y（房間座標：畫面中間那塊 390 寬的左上角是 0,0；
// 整個房間 x 從 -155 到 545），flip＝左右翻轉。能不能放（重疊、蓋到舷窗）要看圖，由畫面那邊檢查；這裡只管數量上限。
// 牆上加地上共 15 件（12-29 使用者：地板加深、地上家具只算底盤，隨手擺就放得下 15 件；原本 10 件。不設限牆上會塞到 20 個鞦韆）
export const ROOM_CAP = 15;   // 每一間（12-30）
export const placedCount = (s, place, r) => s.room.furniture.filter(f => FURNITURE[f.id] && (!place || FURNITURE[f.id].place === place) && (r == null || furnRoom(f) === r)).length;   // 沒給 place＝牆上加地上；沒給 r＝每一間
// 沒給位置時放的地方（也是舊存檔格子的位置）；畫面讀檔後會把重疊的挪開
const SUGGEST = { w1: [292, 330], w2: [100, 548], w3: [248, 470], w4: [-78, 300], w5: [468, 300], f1: [200, 740], f2: [66, 715], f3: [330, 715], f4: [-78, 730], f5: [468, 730] };
const suggestPos = (s, place, r = 0) => {
  const keys = Object.keys(SUGGEST).filter(k => (k[0] === 'w') === (place === 'wall'));
  const k = keys.find(k => !s.room.furniture.some(f => furnRoom(f) === r && f.x === SUGGEST[k][0] && f.y === SUGGEST[k][1])) || keys[0];
  return { x: SUGGEST[k][0], y: SUGGEST[k][1] };
};

// 先放 4 種做規則測試；正式名單之後再定。hatch＝孵化要等多久（需求 H3：5 分鐘～4 小時，越稀有越久）
// intro＝圖鑑上的可愛短文；wiki＝「詳細資料」裡的百科（12-11 使用者：可愛文字放外面，正經資料讓有興趣的人點進去看）
// len、g＝真實全長、體重（品種資料.md）；size＝畫面大小（玄鳳＝1，體重比的立方根：縮成球時大小看體重）
export const SPECIES = {
  budgie: { name: '虎皮鸚鵡', region: '澳洲', short: '虎皮', intro: '圓滾滾的小不點，喉嚨掛著一串黑色小珍珠。很愛講悄悄話，對著鏡子也能聊一整天。', wiki: { sci: 'Melopsittacus undulatus', family: '鸚鵡科', home: '澳洲內陸的草原和乾燥灌木林', life: '5～10 年（照顧得好可到 15 年）', food: '草籽為主', habit: '野生的虎皮鸚鵡成群生活，常常幾百隻一起飛，跟著雨水和草籽四處搬家。很愛說話，公鳥特別會模仿聲音。分辨公母看嘴上方的蠟膜：公鳥大多是藍色，母鳥是淺褐或粉白色。' }, len: '18 cm', g: '30–40 g', size: .73, sizeClass: '小型', weight: 10, favType: 'swing', foodTags: ['穀物'], hatch: 5 * MIN },
  tiel:   { name: '玄鳳鸚鵡', region: '澳洲', short: '玄鳳', intro: '臉頰帶著橘色腮紅，冠羽會跟著心情豎起來。毛絨絨的很親人，聞起來好像有……烤餅乾的味道？', wiki: { sci: 'Nymphicus hollandicus', family: '鳳頭鸚鵡科（家族裡最小的一種）', home: '澳洲內陸的乾燥草原和疏林', life: '15～20 年', food: '草籽、穀物', habit: '冠羽會表達心情：興奮或緊張時豎直，放鬆時平貼在頭上。很會吹口哨，常學人吹曲子。身上有粉絨羽，會掉出細細的白色粉末。' }, len: '30–33 cm', g: '70–100 g', size: 1, sizeClass: '中小型', weight: 8, favType: 'nest', foodTags: ['穀物', '熱熱的'], hatch: 10 * MIN },
  love:   { name: '小鸚', region: '非洲', short: '小鸚', intro: '圓滾滾的一小顆，最愛跟好朋友貼貼。鳥媽媽會把紙條插在背後的羽毛裡，帶回家蓋窩。', wiki: { sci: 'Agapornis roseicollis', family: '鸚鵡科（牡丹鸚鵡屬）', name2: '桃面愛情鸚鵡', home: '非洲西南部（納米比亞一帶）的乾燥地區', life: '10～15 年', food: '種子、果實', habit: '正式名字是桃面愛情鸚鵡，屬於牡丹鸚鵡這一群，但眼睛周圍沒有白眼圈。英文叫「愛情鳥」，因為伴侶總是黏在一起、互相理毛。母鳥會把細長的樹皮或紙條插在背後的羽毛裡，帶回去築巢。' }, len: '15–18 cm', g: '43–63 g', size: .83, sizeClass: '小型', weight: 8, favType: 'perch', foodTags: ['甜的', '蔬菜'], hatch: 10 * MIN },
  // 白腹凱克（12-11）：暖芽＋翠羽（需求 C2a）。size 照體重立方根（155 g）；圖比玄鳳矮壯，畫面寬度在 art.js 的 scale 調
  // 12-11 使用者：原本的「牡丹」其實是小鸚（桃面愛情鸚鵡）；另外加兩種有白眼圈的牡丹，配方用地球基因（★）
  fischer: { name: '費氏牡丹鸚鵡', region: '非洲', short: '費氏牡丹', intro: '戴著白色大眼圈，臉蛋橘紅紅的，像剛跑完步。個子小小，叫聲可不小。', wiki: { sci: 'Agapornis fischeri', family: '鸚鵡科（牡丹鸚鵡屬）', home: '非洲東部（坦尚尼亞北部）的草原', life: '10～15 年', food: '種子、草籽、果實', habit: '眼睛周圍有一圈白色的裸皮，是牡丹鸚鵡的招牌。額頭橘紅色，往後頸漸漸變成金黃；嘴是紅色，身體綠色，腰部帶藍。公母長得一樣。野外數量變少，被列為近危。' }, len: '14 cm', g: '42–58 g', size: .82, sizeClass: '小型', weight: 7, favType: 'perch', foodTags: ['穀物', '堅硬'], hatch: 15 * MIN },
  // 12-18 使用者選新名單：黃領換成太平洋、黑頭凱克換成彩虹吸蜜。12-19 使用者：兩種回來當雪晶星的鳥（霜絨＋翠羽／蜜桃）
  masked:  { name: '黃領牡丹鸚鵡', region: '非洲', short: '黃領牡丹', intro: '黑頭罩配黃圍巾，再加一圈白眼圈，很有個性。蓋窩時會叼著小樹枝，一根根搬回樹洞。', wiki: { sci: 'Agapornis personatus', family: '鸚鵡科（牡丹鸚鵡屬）', name2: '黑頭牡丹', home: '非洲東部（坦尚尼亞東北部）的草原和疏林', life: '10～15 年', food: '種子、草籽、果實', habit: '頭是黑褐色，像戴了頭罩；脖子和胸口有一圈亮黃色；眼睛周圍是白色大眼圈，嘴是紅色，身體綠色。公母長得一樣。喜歡成群活動，會在樹洞裡用細枝築巢。' }, len: '14.5 cm', g: '40–50 g', size: .82, sizeClass: '小型', weight: 7, favType: 'perch', foodTags: ['甜的', '冷'], hatch: 15 * MIN },
  caique: { name: '白腹凱克鸚鵡', region: '南美', short: '白腹凱克', intro: '鸚鵡界的小丑，走路像踢正步，玩到興奮會把頭貼在地上滑行。最愛洗澡，泡在水裡就不想出來。', wiki: { sci: 'Pionites leucogaster', family: '鸚鵡科', home: '南美洲亞馬遜雨林（巴西、秘魯、玻利維亞）', life: '25～30 年', food: '果實、種子、花', habit: '精力旺盛、很愛玩，會躺著玩玩具、跟同伴扭打。走路常常用跳的，或一步一步踢正步；開心時會把頭貼地往前滑（飼主叫它「衝浪」）。公母長得一樣，要驗 DNA 才分得出來。大腿的顏色依亞種不同，有黃色也有綠色。' }, len: '23–25 cm', g: '130–180 g', size: 1.22, sizeClass: '中小型', weight: 4, favType: 'bath', foodTags: ['甜的', '熱熱的'], likes: '喜歡溫暖', hatch: 30 * MIN },
  // 黑頭凱克（12-11 使用者：當成另一個品種，用白腹凱克的圖換色）：蜜桃＋暖芽（橘色的大腿和後頸）
  bhcaique: { name: '黑頭凱克鸚鵡', region: '南美', short: '黑頭凱克', intro: '戴著黑色小帽子，跟白腹凱克一樣調皮。玩到忘我時，會仰躺在地上抓著玩具亂踢。', wiki: { sci: 'Pionites melanocephalus', family: '鸚鵡科', home: '南美洲亞馬遜河以北（蓋亞那、委內瑞拉、巴西北部、哥倫比亞、厄瓜多、秘魯）', life: '25～40 年', food: '果實、種子、花', habit: '跟白腹凱克是近親，個性一樣活潑愛玩。黑色的頭頂、橘色的後頸、黃色的臉頰，眼睛下方有一小條綠色；嘴是黑色、腳是灰黑色。公母長得一樣。另一個亞種的大腿是黃色、胸口更白，很少人養。' }, len: '23 cm', g: '130–170 g', size: 1.22, sizeClass: '中小型', weight: 4, favType: 'bath', foodTags: ['甜的', '冷'], likes: '喜歡溫暖', hatch: 30 * MIN },
  // 小太陽（12-11 使用者：太陽鸚鵡改名金太陽，另外加小太陽；兩種是親戚但不同種）
  gcc:    { name: '小太陽鸚鵡', region: '南美', short: '小太陽', intro: '個子小小、整天黏著人，最愛倒掛在鞦韆上晃來晃去。玩累了就鑽進你手心睡覺。', wiki: { sci: 'Pyrrhura molinae', family: '鸚鵡科（錐尾鸚哥）', name2: '綠頰鸚哥', home: '南美洲中部（玻利維亞、巴西西南部、巴拉圭、阿根廷北部）的森林', life: '15～25 年', food: '果實、種子、花', habit: '在台灣很受歡迎的寵物鳥。身體綠色，頭頂灰褐色，臉頰綠色，喉嚨到胸口是灰色帶鱗片般的花紋，肚子有一塊紅色，尾巴長、紅褐色；眼睛周圍有白色眼圈，嘴是黑色。公母長得一樣。個性親人愛玩，叫聲比金太陽小很多。' }, len: '26 cm', g: '60–80 g', size: .93, sizeClass: '中小型', weight: 4, favType: 'swing', foodTags: ['穀物', '甜的'], likes: '喜歡溫暖', hatch: 30 * MIN },
  sun:    { name: '金太陽鸚鵡', region: '南美', short: '金太陽', intro: '全身金亮亮的，像掛在天上的太陽。嗓門也跟太陽一樣大，一開口整艘船都聽得到！', wiki: { sci: 'Aratinga solstitialis', family: '鸚鵡科（錐尾鸚哥）', name2: '太陽鸚鵡', home: '南美洲東北部（蓋亞那、巴西北部）', life: '15～25 年', food: '果實、種子、花', habit: '叫聲非常響亮，喜歡成群活動。野外數量很少，被列為瀕危物種。剛長大的鳥身上偏綠，換幾次羽毛才變成一身亮黃橘。' }, len: '30 cm', g: '100–130 g', size: 1.08, sizeClass: '中小型', weight: 3, favType: 'nest', foodTags: ['甜的', '堅硬'], hatch: 2 * HOUR },
  // 12-18 新鳥 4 種（使用者選的名單，出圖單-新鳥6種.md）。資料：style-mockups/夜間出圖-資料A.md＋維基百科、世界鸚鵡基金會（WPT）百科。
  // size 照體重立方根（玄鳳 85 g＝1）；喜歡的家具選還沒人喜歡的梯子、點心盤，和尚愛蓋窩給蛋糕屋、彩虹吸蜜愛洗澡給浴盆
  parrotlet: { name: '太平洋鸚鵡', region: '南美', short: '太平洋', intro: '小小一顆，膽子卻比誰都大。翅膀藏著一塊亮藍色，眼睛後面還有一條藍眼線。', wiki: { sci: 'Forpus coelestis', family: '鸚鵡科', home: '南美洲西部（厄瓜多西部、秘魯西北部）的乾燥灌木林和森林', life: '野外平均約 10 年（寵物可以更久）', food: '草籽、漿果、仙人掌的果實', habit: '是很小的鸚鵡，身長只有 12～13 公分。公鳥翅膀和腰是藍色，眼睛後面有一條藍線；母鳥翅膀沒有藍色。野外常幾十隻成群，一邊飛一邊吱吱喳喳。個性大膽、很會保護地盤，養的時候不要跟別種鳥關在一起。' }, len: '12.5 cm', g: '25–33 g', size: .71, sizeClass: '小型', weight: 8, favType: 'climb', foodTags: ['穀物', '甜的'], hatch: 15 * MIN },
  bourke: { name: '秋草鸚鵡', region: '澳洲', short: '秋草', intro: '粉紅色的肚子配上咖啡色的翅膀，安安靜靜的。最愛在天快亮、天快黑的時候出來活動。', wiki: { sci: 'Neopsephotus bourkii', family: '鸚鵡科', home: '澳洲內陸的乾燥灌木林和疏林', life: '10～15 年', food: '草籽、嫩芽、相思樹的種子', habit: '最常在清晨和黃昏活動，英文也叫「日落鸚鵡」。會四處遊蕩，在一個地方住幾年又搬走；乾旱時上千隻會聚在水邊。不太會爬，要到高處就用跳的或飛的。個性安靜溫和，很少學說話。公鳥額頭有一條藍色，母鳥幾乎沒有。' }, len: '19 cm', g: '40–50 g', size: .81, sizeClass: '小型', weight: 7, favType: 'feeder', foodTags: ['穀物', '蔬菜'], hatch: HOUR },
  monk: { name: '和尚鸚鵡', region: '南美', short: '和尚', intro: '灰色的臉配綠色的身體，像圍著小圍兜。會叼樹枝蓋大房子，跟鄰居住在同一棟「公寓」裡。', wiki: { sci: 'Myiopsitta monachus', family: '鸚鵡科', home: '南美洲南部（阿根廷、烏拉圭、巴拉圭、玻利維亞、巴西西南部）的疏林和草原', life: '25～30 年（寵物）', food: '種子、果實、嫩芽、花', habit: '是少數會自己蓋巢的鸚鵡：用樹枝在樹上蓋一大團巢，好幾對一起住，每家有自己的門和房間。也是少數不怕冷的鸚鵡，世界上很多城市都有野生的族群。每隻鳥的叫聲都不一樣，靠聲音認出彼此。公母長得一樣。' }, len: '29 cm', g: '95–140 g', size: 1.1, sizeClass: '中小型', weight: 4, favType: 'nest', foodTags: ['穀物', '堅硬'], hatch: HOUR },
  lorikeet: { name: '彩虹吸蜜鸚鵡', region: '澳洲', short: '彩虹吸蜜', intro: '藍色的頭、黃色的領子、橘色的胸口，身上好多顏色。舌頭像小刷子，最愛舔花蜜。', wiki: { sci: 'Trichoglossus moluccanus', family: '鸚鵡科（吸蜜鸚鵡）', home: '澳洲東部沿海的雨林、樹林和城市', life: '15～25 年（寵物）', food: '花蜜、花粉、果實', habit: '舌尖有一叢細細的突起，像小刷子，可以刷花粉、舔花蜜，特別愛尤加利樹的花。傍晚會成百上千隻聚在一起過夜，非常熱鬧。吃東西的時候嘰嘰喳喳叫個不停。大多一夫一妻，常常一輩子在一起。公母長得一樣。' }, len: '25–30 cm', g: '100–157 g', size: 1.15, sizeClass: '中小型', weight: 3, favType: 'bath', foodTags: ['甜的'], hatch: 30 * MIN },
  // 12-18 塞內加爾（出圖單-新鳥6種.md 第 2 次定稿 ai-art/36-senegal-gpt.png；資料 style-mockups/夜間出圖-資料A.md 第 6 段＝WPT、維基百科、ADW）。
  // 月塵＋暖芽，三星；野外會去農田吃小米，喜歡的家具給點心盤（中小型也能玩）
  senegal: { name: '塞內加爾鸚鵡', region: '非洲', short: '塞內加爾', intro: '戴著深灰色的小帽子，配一雙亮黃色的眼睛。綠背心底下露出黃肚子，安安靜靜，很會自己玩。', wiki: { sci: 'Poicephalus senegalus', family: '鸚鵡科', home: '非洲西部（塞內加爾、甘比亞往東到奈及利亞、喀麥隆、查德）的疏林和莽原', life: '25～30 年（寵物）', food: '種子、果實、穀物、花', habit: '常常幾隻到十幾隻一起活動，在樹洞裡做窩。會飛到農田偷吃小米和玉米，讓農夫很頭痛。當寵物時比較安靜、不太大叫，一隻也能自己玩得很開心。公母長得幾乎一樣，母鳥胸口綠色的 V 字通常比較長。' }, len: '23 cm', g: '120–170 g', size: 1.2, sizeClass: '中小型', weight: 4, favType: 'feeder', foodTags: ['穀物', '甜的'], hatch: 2 * HOUR },
  // 12-19 麥耶氏（出圖單-新鳥6種.md 第 6 節；GPT 一次定稿 ai-art/37-meyers-gpt.png）：月塵＋冠羽，兩星；跟塞內加爾同一屬、小一點。
  // 頭頂黃斑每隻大小不同；野外常成對或小群、在樹洞做窩；寵物安靜、會自己玩。喜歡的家具給餅乾爬梯（愛爬、愛翻找）
  meyers: { name: '麥耶氏鸚鵡', region: '非洲', short: '麥耶氏', intro: '灰灰的頭上點了一塊黃，肩膀也有一條黃，肚子是藍綠色。安安靜靜的，很會自己找樂子。', wiki: { sci: 'Poicephalus meyeri', family: '鸚鵡科', home: '非洲中部到東南部（查德、蘇丹南部往南到安哥拉、波札那、辛巴威、莫三比克）的莽原和疏林', life: '20～30 年（寵物）', food: '種子、果實、堅果、花', habit: '常常成對或幾隻一起活動，在樹洞裡做窩。頭頂的黃色斑塊每隻大小都不一樣，有的幾乎沒有；肩膀和大腿也有黃色。當寵物時比較安靜、不太大叫，喜歡把玩具翻來翻去。公母長得一樣。' }, len: '21 cm', g: '100–135 g', size: 1.12, sizeClass: '中小型', weight: 4, favType: 'climb', foodTags: ['穀物', '堅硬'], hatch: HOUR },
  // 12-19 使用者「照建議分」：潮汐星、雪晶星的中型鳥（星球家具的大鳥位子從這裡開始有用）。12-30 圖畫好（ai-art/147～155），可以孵了
  // 資料：維基百科、SeaWorld、世界鸚鵡基金會（WPT）。size 照體重立方根（玄鳳 85 g＝1）
  grey: { name: '非洲灰鸚鵡', region: '非洲', short: '非洲灰', intro: '一身灰色的羽毛，配一條鮮紅的尾巴。腦袋很好，學說話、認東西都難不倒牠。', wiki: { sci: 'Psittacus erithacus', family: '鸚鵡科', home: '非洲中西部的熱帶雨林', life: '40～60 年（寵物）', food: '種子、堅果、果實（特別愛油棕果）', habit: '野外常常一大群一起過夜，白天再分散到林子裡找吃的。很會模仿聲音，有的能學會上百個詞。眼睛周圍是一圈白白的皮。公母長得幾乎一樣。' }, len: '33 cm', g: '350–550 g', size: 1.68, sizeClass: '中型', weight: 3, favType: 'nest', foodTags: ['堅硬', '甜的'], hatch: 2 * HOUR },
  amazon: { name: '藍帽亞馬遜鸚鵡', region: '南美', short: '藍帽亞馬遜', intro: '綠色的身體，額頭一抹藍、臉上一片黃，每隻的花紋都不一樣。愛唱歌，也愛跟人聊天。', wiki: { sci: 'Amazona aestiva', family: '鸚鵡科', name2: '藍額亞馬遜鸚鵡', home: '南美洲中部（巴西東部、玻利維亞、巴拉圭到阿根廷北部）的森林和疏林', life: '40～60 年（寵物）', food: '種子、果實、花、堅果', habit: '藍色和黃色長在哪裡，每隻都不一樣；翅膀彎起來的地方有一點紅。很會模仿聲音，早上和傍晚特別愛大聲叫。公母長得幾乎一樣。' }, len: '35–38 cm', g: '350–500 g', size: 1.66, sizeClass: '中型', weight: 3, favType: 'climb', foodTags: ['甜的', '蔬菜'], hatch: 2 * HOUR },
  goffin: { name: '戈芬氏鳳頭鸚鵡', region: '亞洲', short: '戈芬', intro: '雪白的身體，眼睛前面淡淡的粉紅，頭上一小撮冠羽。手很巧，會自己做小工具。', wiki: { sci: 'Cacatua goffiniana', family: '鳳頭鸚鵡科', name2: '坦寧巴爾鳳頭鸚鵡', home: '印尼的坦寧巴爾群島的森林', life: '25～40 年（寵物）', food: '種子、果實、堅果', habit: '白色鳳頭鸚鵡裡個子最小的一種。很聰明：研究發現牠們會把樹枝咬成好幾種小工具，一起用來挖出果實裡的種子。眼睛周圍一圈淡藍色的皮。公母長得幾乎一樣，眼睛顏色可能有一點不同。' }, len: '32 cm', g: '250–300 g', size: 1.5, sizeClass: '中型', weight: 3, favType: 'toy', foodTags: ['穀物', '堅硬'], hatch: 2 * HOUR },
};

// ---------- 實驗室（需求 H1～H5） ----------
// 基因用「特徵」命名，不直接叫鳥名（使用者 12-10：好擴充、有驚喜）。
// look＝冷凍膠囊的樣子：顏色 c、花紋 pattern、標籤圖示 emblem；
// 顏色不夠用時靠花紋、圖示組合區分（6×8 種以上）。畫法在 main.js vialSVG
// from＝基因從哪裡拿到（沒寫＝地球，一開始就有）
export const GENES = {
  green: { name: '翠羽', look: { c: '#a6dc86', pattern: 'dots', emblem: 'leaf' } },
  crest: { name: '冠羽', look: { c: '#ffe08a', pattern: 'swirl', emblem: 'crest' } },
  peach: { name: '蜜桃', look: { c: '#ffb39a', pattern: 'stripes', emblem: 'heart' } },
  warm:  { name: '暖芽', from: '叢林星', look: { c: '#c9efd9', pattern: 'bubbles', emblem: 'leaf' } },   // 叢林星的溫溫第一次來玩必給（需求 C2a）
  glow:  { name: '潮光', from: '潮汐星', look: { c: '#a9e4f2', pattern: 'bubbles', emblem: 'drop' } },   // 12-19 潮汐星的發光水母給（id 不能跟特產 tide 撞名：matCount 先看 GENES）
  frost: { name: '霜絨', from: '雪晶星', look: { c: '#eef3ff', pattern: 'sparkle', emblem: 'diamond' } },   // 12-19 雪晶星的雪球給
  moon:  { name: '月塵', from: '月塵星', look: { c: '#cfd8ea', pattern: 'sparkle', emblem: 'moon' } },   // 主線稀有基因（需求 C5）：太空站大廳撿到一管，灰銀淡藍。12-19 月塵星的沙沙會再給（去月塵星之前，來源顯示「廢棄太空站」：geneFrom）
};
// 基因庫分段用的來源：月塵在去月塵星之前，只知道是太空站大廳撿到的（不能先洩漏星球名字）
// 12-23 小安 #13：叢林星的名字要等通電那段才知道（同 main.js wiped）；月塵的分組跟著太空站現在的名字
export const jungleNamed = s => !!(s.story.named || s.open.station);
export const geneFrom = (s, k) => k === 'moon' && !storyOf(s, 'landed').dune ? (jungleNamed(s) ? '叢林星太空站' : '廢棄太空站')
  : k === PLANETS[STATION_HOME].gene && !jungleNamed(s) ? '這顆星球' : GENES[k].from;
// 地球基因無限用（-1）；星球基因用一次少一個
export const START_GENES = { green: -1, crest: -1, peach: -1 };
// 配方：兩個基因（不分順序）→ 孵出什麼。沒寫的組合＝失敗。照真實長相配：小鸚＝綠身體＋蜜桃色臉、費氏牡丹＝蜜桃色臉＋冠羽的黃、黃領牡丹＝綠身體＋黃領
// 12-18 使用者選的新組合：冠羽＋翠羽 → 太平洋（原本黃領）、蜜桃＋暖芽 → 彩虹吸蜜（原本黑頭凱克）；月塵＋翠羽 → 和尚、月塵＋蜜桃 → 秋草；月塵＋暖芽 → 塞內加爾（12-18 畫好搬進來）
export const RECIPES = { 'green+green': 'budgie', 'crest+crest': 'tiel', 'green+peach': 'love', 'crest+peach': 'fischer', 'crest+green': 'parrotlet', 'green+warm': 'caique', 'peach+warm': 'lorikeet', 'warm+warm': 'sun', 'crest+warm': 'gcc',
  'green+moon': 'monk', 'moon+peach': 'bourke', 'moon+warm': 'senegal', 'crest+moon': 'meyers',
  'frost+green': 'masked', 'frost+peach': 'bhcaique',
  'glow+peach': 'grey', 'glow+green': 'amazon', 'crest+frost': 'goffin' };   // 12-19 雪晶星：黃領＝綠身體＋白眼圈、黑頭凱克＝白肚子＋橘色的腿和頸
// 還沒畫好的鳥的配方（孵不出來、基因不扣），畫好再搬進 RECIPES。12-30 潮光的非洲灰（灰身體＋紅尾巴）、藍帽亞馬遜（綠身體＋藍額頭）、霜絨的戈芬（白＋冠羽）都畫好了，現在沒有
export const PENDING_RECIPES = {};
// 12-11 使用者定：品種不分稀有，稀有只看花色。品種照真實產地分類（region），另外標「配出難度」stars：
// ★＝只用地球基因、★★＝要一顆星球的基因、★★★＝要兩顆星球的基因。★★ 以上：孵比較久、羽毛 ×2（12-17：分配制後不用喜歡的家具＋食物也會來）（原本「稀有品種」的規則）
export const REGIONS = ['澳洲', '非洲', '南美', '亞洲'];
for (const [k, sp] of Object.entries({ ...RECIPES, ...PENDING_RECIPES })) SPECIES[sp].stars = 1 + new Set(k.split('+').map(g => GENES[g].from).filter(Boolean)).size;
// 這種鳥是用哪些基因孵的（一種鳥只有一個配方）
const SPECIES_GENES = Object.fromEntries(Object.entries({ ...RECIPES, ...PENDING_RECIPES }).map(([k, sp]) => [sp, [...new Set(k.split('+'))]]));
export const genesOf = species => SPECIES_GENES[species] || [];
export const hasGene = (b, genes) => genesOf(b.species).some(g => genes.includes(g));
export const recipeKey = (a, b) => [a, b].sort().join('+');
// 圖鑑列哪些鳥：later 的（之後新星球再用）只有已經孵過、看過的才列
export const dexSpecies = s => Object.keys(SPECIES).filter(id => !SPECIES[id].later || id in (s.seen || {}));
export const CABIN_START = 6, CABIN_OLD = 12;     // 宇宙艙一開始住得下幾隻（使用者 12-10 選「艙房有名額」；12-30 改 6 隻，整理空艙房會變多）。OLD＝12-30 之前的存檔都是 12，不縮回去
export const FAIL_FEATHERS = 3;     // 第一次試出失敗組合給的羽毛（同一組再試不給，避免刷羽毛）

// 花色基因（花色資料.md）：每組抽一個，w＝權重；顏色在 art.js
export const COLOR_GENES = {
  tiel: {
    body: [{ id: 'normal', name: '灰', w: 50 }, { id: 'cinnamon', name: '肉桂', w: 20 }, { id: 'silver', name: '銀', w: 12 }, { id: 'fallow', name: '淡褐', w: 8 }, { id: 'lutino', name: '黃化', w: 10 }],
    face: [{ id: 'normal', name: '', w: 60 }, { id: 'pastel', name: '淡黃臉', w: 15 }, { id: 'ycheek', name: '黃頰', w: 10 }, { id: 'white', name: '白面', w: 15 }],
    pied: .25, pearl: .2,
  },
  // 虎皮（12-10）：底色、深淺、特殊色、翅膀稀釋各抽一個；其他是有／沒有。
  // 使用者家的三隻：黃虎皮＝綠＋派特（抽到「大片派特」樣式）、白＋淺藍＝藍＋淡翅、白虎皮＝藍＋雙亮片
  budgie: {
    // 12-10 使用者：虎皮是繽紛的鳥，玩家可能只孵兩三隻，不要老是孵出綠黃色 → 顯眼的花色機率調高
    base: [{ id: 'green', name: '綠', w: 45 }, { id: 'blue', name: '藍', w: 55 }],
    shade: [{ id: 'light', w: 50 }, { id: 'mid', w: 30 }, { id: 'dark', w: 20 }],
    tone: [{ id: 'normal', w: 64 }, { id: 'grey', w: 18 }, { id: 'violet', w: 18 }],
    wing: [{ id: 'normal', name: '', w: 48 }, { id: 'greywing', name: '灰翅', w: 16 }, { id: 'clearwing', name: '淡翅', w: 18 }, { id: 'dilute', name: '稀釋', w: 18 }],
    spangle: [{ id: 0, w: 68 }, { id: 1, w: 18 }, { id: 2, w: 14 }],   // 1＝亮片、2＝雙亮片（全身白或黃、黑眼）
    opaline: .3, cinnamon: .2, yface: .4, ino: .12, pied: .32,          // yface 只對藍系有用
  },
};
export const DEFAULT_COLORS = { body: 'normal', face: 'normal', pied: false, pearl: false, seed: 7 };
// 其他 7 種鳥（12-17 使用者「照建議做」，style-mockups/花色候選-7種.md）：真實有的花色不多，用固定名單。
// base＝底色（存 colors.kind，沒有＝原色）；mods＝疊在底色上的（派特、閃，存 colors.mods），on＝能疊在哪些底色（null＝原色）。
// 12-17 使用者「也加組合花色（要符合事實）」：只疊真的有、看得出來的組合。黃化、白子類疊派特看不出來，不疊；凱克的花色是亞種，不能組合。
// 小太陽的藍化黃邊、藍化肉桂、月亮，黃領的派特，金太陽的紅太陽派特都是 12-17 加的（候選清單裡有寫）。
// parts＝名字裡的詞（圖鑑收集這些詞，見 colorFeatures）；r＝稀有度。顏色在 art.js KIND_RGB、KIND_MOD
// 孵出的機會：底色照稀有度（原色 30、常見 10、少見 5、稀有 2、很稀有 1），疊加的各自抽（MOD_P）
const K = (id, name, r, parts) => ({ id, name, r, parts: parts || [name] }), M = (id, name, r, on) => ({ id, name, r, on });
const LOVE_ON = [null, 'aqua', 'whiteface', 'orangeface', 'violet'], GCC_ON = [null, 'ysided', 'cinnamon', 'pineapple', 'turq', 'turqys', 'turqcin', 'turqpine'];
export const COLOR_KINDS = {
  love: { base: [K('lutino', '黃桃', '常見'), K('aqua', '綠金頂', '常見'), K('whiteface', '藍銀頂', '少見'), K('orangeface', '綠金面', '少見'), K('violet', '紫羅蘭', '稀有'),
    K('creamino', '白紅目', '稀有'), K('goldface', '黃金面', '稀有')],                       // 紫羅蘭＝藍銀頂＋紫；白紅目＝綠金頂或藍銀頂＋黃化；黃金面＝黃桃＋綠金面
    mods: [M('opaline', '閃', '少見', LOVE_ON), M('pied', '派特', '常見', LOVE_ON)] },
  fischer: { base: [K('blue', '藍', '常見'), K('violet', '紫', '少見'), K('lutino', '黃', '少見'), K('albino', '白', '稀有')],
    mods: [M('pied', '派特', '少見', [null, 'blue', 'violet'])] },
  masked: { base: [K('blue', '藍黑頭', '常見'), K('violet', '紫藍黑頭', '少見'), K('dilute', '黃色黑頭', '少見'), K('dblue', '白色黑頭', '稀有'), K('lutino', '黃化黑頭', '稀有'),
    K('albino', '白子黑頭', '很稀有')], mods: [M('pied', '派特', '少見', [null, 'blue', 'violet', 'dilute', 'dblue'])], pre: true, bare: '黑頭' },   // 派特藍黑頭；原色＋派特＝派特黑頭
  caique: { base: [K('ytail', '黃尾', '稀有'), K('gthigh', '綠腿', '稀有')], mods: [] },
  bhcaique: { base: [K('pallid', '淡色黑頭', '稀有'), K('parblue', '半藍', '很稀有')], mods: [] },
  sun: { base: [K('red', '紅太陽', '少見')], mods: [M('pied', '派特', '稀有', [null, 'red'])] },
  gcc: { base: [K('ysided', '黃邊', '常見'), K('cinnamon', '肉桂', '常見'), K('pineapple', '鳳梨', '常見'), K('turq', '藍化', '少見'), K('turqys', '藍化黃邊', '少見', ['藍化', '黃邊']),
    K('turqcin', '藍化肉桂', '稀有', ['藍化', '肉桂']), K('turqpine', '藍化鳳梨', '稀有', ['藍化', '鳳梨']), K('suncheek', '香吉士', '稀有'), K('mooncheek', '月亮', '很稀有'),
    K('lutino', '黃化', '很稀有')], mods: [M('pied', '派特', '少見', GCC_ON)] },
  // 12-18 新鳥 4 種（使用者「照建議做」，style-mockups/花色候選-新鳥4種.md）。名字照台灣叫法；查不到中文名的是暫譯（萊姆、藍綠、灰、彩虹吸蜜全部）
  parrotlet: { base: [K('blue', '藍', '常見'), K('turq', '松石', '少見'), K('mauve', '莫夫', '少見'), K('amyellow', '美國黃', '少見'), K('amwhite', '美國白', '少見'),
    K('lutino', '黃化', '少見'), K('albino', '白化', '稀有')], mods: [M('pied', '派特', '少見', [null, 'blue', 'turq'])] },   // 派特只疊有來源的：綠、藍、松石
  bourke: { base: [K('rosy', '粉紅', '常見'), K('lutino', '黃化', '少見'), K('rubino', '紅寶石', '少見'), K('rosyfallow', '紅眼粉紅', '少見'), K('fallow', '華勒', '少見'),
    K('palefallow', '清淡華勒', '少見'), K('blueback', '藍背', '稀有')], mods: [] },   // 紅寶石＝粉紅＋黃化、紅眼粉紅＝粉紅＋華勒（真的有的組合，當底色）；藍背：選育型
  monk: { base: [K('blue', '藍', '常見'), K('pallid', '萊姆', '常見'), K('turq', '藍綠', '少見'), K('grey', '灰', '少見'), K('cinnamon', '肉桂', '少見'), K('lutino', '黃化', '少見'),
    K('albino', '白化', '稀有')], mods: [] },
  lorikeet: { base: [K('lutino', '黃化', '常見'), K('dilute', '淡化', '常見'), K('greygreen', '灰綠', '少見'), K('olive', '橄欖', '少見'), K('mustard', '芥末', '稀有'),
    K('blue', '藍', '很稀有')], mods: [M('pied', '派特', '少見', [null])] },   // 芥末＝灰綠＋淡化；藍：還沒上市（傳說級）；派特＝隱性派特
  // 12-18 塞內加爾（使用者「照建議，連亞種一起」，style-mockups/花色候選-塞內加爾.md）：真實花色很少、都很稀有、沒有紅眼系，眼睛都是黃的。
  // 橘紅腹不是花色，是亞種 versteri 的樣子（寵物鳥很常見），名字寫「亞種」；稀釋是暫譯
  senegal: { base: [K('versteri', '橘紅腹亞種', '常見'), K('blue', '藍', '稀有'), K('dilute', '稀釋', '稀有'), K('cinnamon', '肉桂', '稀有')], mods: [] },
  // 12-19 中型鳥（12-30 圖和色塊圖畫好）。非洲灰：紅色是人工挑出來的（局部紅＝紅斑、全身紅很少）；亞馬遜：黃翅是亞種 xanthopteryx、藍和肉桂是人工飼養的突變；戈芬只有原色
  grey: { base: [K('redpied', '紅斑', '稀有'), K('red', '紅', '很稀有')], mods: [] },
  amazon: { base: [K('xantho', '黃翅亞種', '常見'), K('blue', '藍', '稀有'), K('cinnamon', '肉桂', '稀有')], mods: [] },
  goffin: { base: [], mods: [] },
};
const KIND_W = { 常見: 10, 少見: 5, 稀有: 2, 很稀有: 1 }, NORMAL_W = 30, MOD_P = { 常見: .25, 少見: .12, 稀有: .05, 很稀有: .02 };
// 這隻鳥的底色和疊加（7 種鳥用；art.js 也用）。不認得的當原色；舊的 kind: 'pied'／'opaline'（12-17 先做的小樣）當疊加
export function colorKind(species, c) {
  const L = COLOR_KINDS[species]; if (!L || !c) return { base: null, mods: [] };
  const base = L.base.find(x => x.id === c.kind) || null, ids = [...(c.mods || []), ...(base ? [] : [c.kind])];
  return { base, mods: L.mods.filter(m => ids.includes(m.id) && m.on.includes(base && base.id)) };
}
const kindName = (species, { base, mods }) => {
  const L = COLOR_KINDS[species], b = base ? base.name : mods.length && L.bare || '', m = mods.map(x => x.name).join('');
  return (L.pre ? m + b : b + m) || '原色';
};
// 7 種鳥所有的花色組合（對照頁、算數量用）
export function colorKindList(species) {
  const L = COLOR_KINDS[species]; if (!L) return [];
  const out = [];
  for (const base of [null, ...L.base]) {
    const ok = L.mods.filter(m => m.on.includes(base && base.id));
    for (let k = 0; k < 1 << ok.length; k++) { const mods = ok.filter((_, j) => k >> j & 1), c = { ...(base ? { kind: base.id } : {}), ...(mods.length ? { mods: mods.map(m => m.id) } : {}) };
      out.push({ colors: c, name: kindName(species, { base, mods }), r: colorRarity(species, c) }); }
  }
  return out;
}
// 虎皮的原色（綠、淺、一般）。舊存檔的虎皮沒有這些欄位，照這個補
export const BUDGIE_DEFAULT = { base: 'green', shade: 'light', tone: 'normal', wing: 'normal', spangle: 0, opaline: false, cinnamon: false, yface: false, ino: false, pied: false };
export const budgieGenes = c => ({ ...BUDGIE_DEFAULT, ...Object.fromEntries(Object.entries(c || {}).filter(([k]) => k in BUDGIE_DEFAULT || k === 'seed')) });

// 圖鑑收集的是「花色特徵」：名字裡的每個詞（12-17 使用者：虎皮 870 個名字收不完 → 改收集特徵）。
// 例如「黃臉鈷藍淡翅派特」＝黃臉、鈷藍、淡翅、派特；淺綠（虎皮的原色底）不算。存檔照舊記完整名字，圖鑑從名字拆出特徵
const BUDGIE_FEATURES = ['深綠', '橄欖綠', '天藍', '鈷藍', '紫藍', '灰綠', '灰', '紫羅蘭', '灰翅', '淡翅', '稀釋', '歐泊', '亮片', '雙亮片黃', '雙亮片白', '肉桂', '黃臉',
  '黃化', '白子', '蕾絲翅', '彩虹', '派特'];
const featCache = {};
export function colorFeatures(species) {
  if (featCache[species]) return featCache[species];
  const L = COLOR_KINDS[species], g = COLOR_GENES[species];
  let f = [];
  if (L) f = [...L.base.flatMap(k => k.parts), ...L.mods.map(m => m.name)];
  else if (species === 'budgie') f = BUDGIE_FEATURES;
  else if (species === 'tiel') f = [...g.body.slice(1).map(x => x.name), ...g.face.slice(1).map(x => x.name), '珍珠', '派特', '白化'];
  return (featCache[species] = ['原色', ...new Set(f)]);
}
// 從花色名字拆出特徵（長的詞先比對；比不到的字略過，例如虎皮的「淺綠」、黃領的「黑頭」）
export function nameFeatures(species, name) {
  const F = [...colorFeatures(species)].sort((a, b) => b.length - a.length), out = [];
  for (let i = 0; i < name.length;) { const f = F.find(x => name.startsWith(x, i)); if (f) { out.push(f); i += f.length; } else i++; }
  return out;
}
// 圖鑑：這個品種收集到哪些特徵 { 特徵: 第一次孵出的時間 }
export function seenFeatures(s, species) {
  const out = {};
  for (const [n, at] of Object.entries(s.seenColors[species] || {})) for (const f of nameFeatures(species, n)) if (!(f in out) || at < out[f]) out[f] = at;
  return out;
}
// 圖鑑：記下這隻鳥的花色
export function addSeenColor(s, b, at) {
  const m = (s.seenColors[b.species] = s.seenColors[b.species] || {}), n = colorName(b.species, b.colors);
  if (!(n in m)) m[n] = at;
}
// 這個品種一共有幾種花色（不同名字的數量；還沒有花色資料的品種＝1）
const countCache = {};
export function colorCount(species) {
  if (species in countCache) return countCache[species];
  const g = COLOR_GENES[species]; let n = 1;
  if (COLOR_KINDS[species]) n = colorKindList(species).length;
  else if (species === 'tiel') n = g.body.length * g.face.length * 4;
  else if (species === 'budgie') n = budgieTable().prob.size;
  return (countCache[species] = n);
}

export function rollColors(s, species) {
  const g = COLOR_GENES[species], c = { ...DEFAULT_COLORS, seed: Math.floor(nextRandom(s) * 1e9) };
  if (COLOR_KINDS[species]) {
    const L = COLOR_KINDS[species], k = pickWeighted(s, [null, ...L.base], x => x ? KIND_W[x.r] : NORMAL_W), mods = L.mods.filter(m => m.on.includes(k && k.id) && nextRandom(s) < MOD_P[m.r]);
    if (k) c.kind = k.id; if (mods.length) c.mods = mods.map(m => m.id);
    return c;
  }
  if (!g) return c;
  if (species === 'budgie') {
    const pick = list => pickWeighted(s, list, x => x.w).id, yes = p => nextRandom(s) < p;
    const b = { seed: c.seed, base: pick(g.base), shade: pick(g.shade), tone: pick(g.tone), wing: pick(g.wing), spangle: pick(g.spangle),
      opaline: yes(g.opaline), cinnamon: yes(g.cinnamon), yface: yes(g.yface), ino: yes(g.ino), pied: yes(g.pied) };
    if (b.base !== 'blue') b.yface = false;
    return b;
  }
  c.body = pickWeighted(s, g.body, x => x.w).id;
  c.face = pickWeighted(s, g.face, x => x.w).id;
  c.pied = nextRandom(s) < g.pied;
  c.pearl = nextRandom(s) < g.pearl;
  return c;
}
// 花色名字。玄鳳：黃化＋白面＝白化。虎皮照真實叫法：黃化／白子、蕾絲翅（ino＋肉桂）、彩虹（藍＋黃臉＋歐泊＋淡翅）、雙亮片
const SHADE_NAME = { green: { light: '淺綠', mid: '深綠', dark: '橄欖綠' }, blue: { light: '天藍', mid: '鈷藍', dark: '紫藍' } };
export function colorName(species, c) {
  if (COLOR_KINDS[species]) return kindName(species, colorKind(species, c));
  const g = COLOR_GENES[species]; if (!g) return '原色';
  if (species === 'budgie') {
    const b = budgieGenes(c), blue = b.base === 'blue', pied = b.pied ? '派特' : '';
    if (b.ino) return (b.cinnamon ? '蕾絲翅' : '') + (blue ? '白子' : '黃化');
    if (b.spangle === 2) return (b.yface && blue ? '黃臉' : '') + '雙亮片' + (blue ? '白' : '黃') + pied;
    if (blue && b.yface && b.opaline && b.wing === 'clearwing') return '彩虹' + (b.spangle ? '亮片' : '') + pied;
    const col = b.tone === 'grey' ? (blue ? '灰' : '灰綠') : b.tone === 'violet' ? '紫羅蘭' : SHADE_NAME[b.base][b.shade];
    const n = (blue && b.yface ? '黃臉' : '') + col + (g.wing.find(x => x.id === b.wing) || g.wing[0]).name
      + (b.opaline ? '歐泊' : '') + (b.spangle ? '亮片' : '') + (b.cinnamon ? '肉桂' : '') + pied;
    return n === '淺綠' ? '原色' : n;
  }
  const body = g.body.find(x => x.id === c.body) || g.body[0], face = g.face.find(x => x.id === c.face) || g.face[0];
  const mark = (c.pearl ? '珍珠' : '') + (c.pied ? '派特' : '');
  if (body.id === 'lutino' && face.id === 'white') return '白化' + mark;
  return (face.name + (body.id === 'normal' ? '' : body.name) + mark) || '原色';
}

// 虎皮：列出所有基因組合，算出每個花色名字實際孵出的機率；稀有度照名字分，再加特殊名字的最低稀有度（孵出的鳥約 37% 常見、40% 少見、16% 稀有、7% 很稀有）
let budgieCache = null;
function budgieTable() {
  if (budgieCache) return budgieCache;
  const g = COLOR_GENES.budgie, prob = new Map(), W = l => { const t = l.reduce((n, x) => n + x.w, 0); return l.map(x => [x.id, x.w / t]); }, TF = p => [[false, 1 - p], [true, p]];
  for (const [base, a] of W(g.base)) for (const [shade, b] of W(g.shade)) for (const [tone, c] of W(g.tone)) for (const [wing, d] of W(g.wing)) for (const [spangle, e] of W(g.spangle))
    for (const [opaline, f] of TF(g.opaline)) for (const [cinnamon, h] of TF(g.cinnamon)) for (const [yface, i] of TF(base === 'blue' ? g.yface : 0)) for (const [ino, j] of TF(g.ino)) for (const [pied, k] of TF(g.pied)) {
      const p = a * b * c * d * e * f * h * i * j * k; if (!p) continue;
      const n = colorName('budgie', { base, shade, tone, wing, spangle, opaline, cinnamon, yface, ino, pied }); prob.set(n, (prob.get(n) || 0) + p);
    }
  const sorted = [...prob].sort((x, y) => y[1] - x[1]), rank = new Map(); let acc = 0;
  for (const [n, p] of sorted) { rank.set(n, acc < .62 ? '常見' : acc < .8 ? '少見' : acc < .93 ? '稀有' : '很稀有'); acc += p; }
  return (budgieCache = { prob, rank });
}
// 特殊名字底下包了很多組合，照機率會被算成常見；照一般印象給最低稀有度
const RARITY_ORDER = ['常見', '少見', '稀有', '很稀有'], BUDGIE_FLOOR = [[/蕾絲翅|彩虹/, '稀有'], [/白子|黃化|雙亮片/, '少見']];
const budgieRarity = name => { let r = budgieTable().rank.get(name) || '很稀有';
  for (const [re, min] of BUDGIE_FLOOR) if (re.test(name) && RARITY_ORDER.indexOf(min) > RARITY_ORDER.indexOf(r)) r = min;
  return r; };
// 稀有度：各基因機率相乘
export function colorRarity(species, c) {
  if (COLOR_KINDS[species]) {   // 組合：最稀有的那個，兩個以上再稀有一級
    const { base, mods } = colorKind(species, c), all = [...(base ? [base] : []), ...mods];
    return RARITY_ORDER[Math.min(3, Math.max(0, ...all.map(x => RARITY_ORDER.indexOf(x.r))) + (all.length > 1 ? 1 : 0))];
  }
  const g = COLOR_GENES[species]; if (!g) return '常見';
  const pr = (list, id) => (list.find(x => x.id === id) || list[0]).w / list.reduce((n, x) => n + x.w, 0), yn = (v, p) => v ? p : 1 - p;
  let p;
  if (species === 'budgie') return budgieRarity(colorName('budgie', c));
  p = pr(g.body, c.body) * pr(g.face, c.face) * yn(c.pied, g.pied) * yn(c.pearl, g.pearl);
  return p > .1 ? '常見' : p > .03 ? '少見' : p > .008 ? '稀有' : '很稀有';
}

// ---------- 亂數（存在存檔裡，同一個存檔重算結果一樣） ----------
export function nextRandom(state) {
  let t = (state.rng = (state.rng + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (s, a, b) => a + Math.floor(nextRandom(s) * (b - a + 1));
function pickWeighted(s, items, weightOf) {
  const total = items.reduce((n, x) => n + weightOf(x), 0);
  let r = nextRandom(s) * total;
  for (const x of items) { r -= weightOf(x); if (r < 0) return x; }
  return items[items.length - 1];
}

// ---------- 存檔 ----------
export function newSave(now, seed = Date.now()) {
  return {
    version: SAVE_VERSION,
    rng: seed >>> 0,
    createdAt: now,
    lastTick: now,
    feathers: 0,
    goods: {},            // 星球特產 { 星球 id: 數量 }（12-15 素材提案 1）；12-17 種出來的作物也放這裡（millet）
    seeds: {},            // 12-17 種子 { 種子 id: 數量 }
    nextUid: 1,
    story: { step: 'cryo' },
    open: {},
    blueprints: { perch: 1 },   // 修好、可以印的設計圖
    plans: {},            // 12-31 拿到的損毀設計圖 { 家具 id: 1 }（要研究才會進 blueprints）
    room: { furniture: [], foods: [] },   // acc＝還沒滿一根的零頭、turn＝羽毛輪到哪件家具（12-28 掉落照整個房間算）
    visitors: [],         // 在房間的鳥現在站哪裡（12-28 鳥自己換位子，見 settle）；在外面的記在 outdoor.visitors
    lands: {},            // 12-28 每顆星球的空地 { 星球 id: { slots, drops } }；叢林星的在 repair（跟溫溫的劇情放一起）
    drops: [],
    seen: {},
    log: [],
    genes: {},            // 劇情：實驗室翻到翠羽，第一隻鳥孵出後再找到冠羽、蜜桃
    incubator: null,      // { a, b, species, startAt, readyAt }
    birds: [],            // 宇宙艙的鸚鵡：{ uid, species, colors, bornAt }
    cabin: CABIN_START,   // 艙房名額
    rooms: [],            // 12-30 整理好的艙房（ROOMS 的第幾間；A-01 一開始就有，不記）
    owned: {},            // 買了的家具數量（擺出來的也算）；開局沒有家具，列印室印棚架是第一個教學
    boostUntil: null,     // 12-16 高濃度培養液用到什麼時候（null＝還沒開始，第二顆蛋開始算）
    departed: [],         // 送走的鳥（需求 C4：找新家 home／鳥鳥樂園 park，不是放生或棄養）：鳥的資料＋ way、at、postcardAt
    // 居住地（需求 C2、C3：星球的廢棄太空站改造後才有）做星球時再加
    recipes: {},          // 試過的組合：'a+b' → 品種 id 或 'fail'
    seenColors: {},       // 圖鑑：每種鳥收集到的花色 { 品種: { 花色名: 第一次孵出的時間 } }
    seenFurniture: {},    // 圖鑑：放過的家具 { 家具 id: 第一次放的時間 }
    station: { stash: 0, acc: 0, lastAt: now, auto: false },
    pods: Array.from({ length: POD_START }, (_, i) => ({ id: i + 1, trip: null })),   // 12-15 運輸艙   // 第 10 段太空站：小機器人撿的羽毛（stash）、還沒滿一根的（acc）、自動寄回太空船（auto）。開放＝open.station
    favFound: {},         // 12-16 使用者：放到喜歡的家具、冒過愛心的品種 { 品種: 1 }（之後選位子卡片有愛心、圖鑑「喜歡」的家具解開）
    study: { cur: null, known: {}, tried: {} },   // 12-17 研究室：cur＝正在研究 { id, until }；known＝每件家具亮起來的材料；tried＝失敗過的組合（羽毛只給一次）
    research: {},         // 圖鑑研究資料：每種鳥孵過幾隻 { 品種: 數量 }（12-14：孵越多，圖鑑的黑塊解開越多，RESEARCH_FULL 隻全開）
    mem: newMem(),        // 12-18 記憶（夢、夢的照片、找到的線索），見下面 MEMORIES
  };
}

// 12-11 控制台：星圖上的星球。第一版只開放叢林星，其他是 UNKNOWN（之後再加）。
// state.docked＝停靠的星球 id；沒有（新玩家、舊存檔）＝在宇宙漂流中，不能外出
// 12-31 每顆星球一定有的（doc/系統/星球規格.md）：alien＝當地生物（ALIENS，負責留基因）、gene＝基因、goods＝特產、seed＝作物；誰能出去看 OUT_RULE、設計圖看 PLANS、圖鑑看 PLANET_DEX。少一項測試會擋
export const PLANETS = {
  // wiped＝航線上本來有記錄、被主角破壞了（名字、介紹顯示亂碼，太空站通電、資料庫恢復後才讀得到）；沒有 wiped＝真的沒來過（圖鑑、星圖用黑影＋UNKNOWN）
  jungle: { wiped: true, name: '叢林星', intro: '暖呼呼的綠色星球，森林深處有冒著白煙的溫泉。', fly: 60 * 1000, alien: 'wenwen', gene: 'warm', goods: '叢林果', seed: 'millet' },   // goods＝星球特產（12-15 素材提案 1；名字暫定）   // gene＝常態基因（溫溫玩完留下）   // fly＝從漂流的地方慢慢飛過去要多久（開場：AI 偵測到附近有星球，1 分鐘到）
  // 12-19 小樣：第二、第三顆（星球提案-第二第三.md）。coord＝要先拿到座標（前一顆星球的觀測紀錄，doc/劇本/星球劇情與開放提案.md）；hint＝名字還是亂碼時讀得到的一點點資料
  tide: { wiped: true, coord: true, name: '潮汐星', intro: '天上掛著兩個月亮的海邊星球，退潮時露出粉紅色的沙灘。', hint: '資料毀損。讀得到的只有：海、兩個月亮。', fly: 2 * 60 * 1000, alien: 'jelly', gene: 'glow', goods: '海玻璃', seed: 'coco' },   // 12-19 海玻璃：先由潮池的發光水母給（戶外還沒做）
  snow: { wiped: true, coord: true, name: '雪晶星', intro: '軟綿綿的雪地上長著藍色冰晶，夜空裡極光慢慢流動。', hint: '資料毀損。讀得到的只有：很冷、會發光的天空。', fly: 3 * 60 * 1000, alien: 'snowball', gene: 'frost', goods: '冰晶果', seed: 'carrot' },
  // 12-19 小樣：第四顆月塵星（doc/劇本/第四顆星球提案.md；id 用 dune，不能跟基因「月塵」moon 撞名：matCount、matName 先看 GENES）。座標＝雪晶星小木屋的半個座標＋雨燕號的航線殘片（研究 obsRoute）。特產月光果先當研究材料
  dune: { wiped: true, coord: true, name: '月塵星', intro: '深藍夜空下的沙丘星球，地上鋪著一層會發光的銀色細沙。', hint: '資料毀損。讀得到的只有：沙丘、會發光的沙。', fly: 5 * 60 * 1000, alien: 'sasa', gene: 'moon', goods: '月光果', seed: 'pitaya' },   // 12-19 冰晶果：先由冰洞的雪球給（戶外還沒做）
};
// 12-16 圖鑑「星球」分頁。泰拉星照地球寫，但遊戲裡不說破（使用者：主角對每顆星球一視同仁，有看圖鑑的玩家自己會發現）。
// facts＝資料列；值寫 null＝資料損毀（畫面蓋黑塊）。UNKNOWN＝還沒發現的星球留幾格黑影
// 12-23 星球特產分兩種（貨艙、材料庫的分段照這個，不再一個個列）：也是食物的＝果實（叢林果），其他＝特產（海玻璃、冰晶果、月光果）
export const PLANET_FRUITS = Object.keys(PLANETS).filter(k => PLANETS[k].goods && FOODS[k]);
export const PLANET_GOODS = Object.keys(PLANETS).filter(k => PLANETS[k].goods && !FOODS[k]);
export const PLANET_DEX = {
  terra: { name: '泰拉星', intro: '藍色的水之星。船上資料庫裡的鳥鳥和家具設計圖，幾乎都來自這裡。',
    facts: [['位置', '黃色恆星的第三顆行星'], ['衛星', '1 顆'], ['一天', '24 小時'], ['一年', '365 天'], ['表面', '大約七成是海洋'], ['氣溫', '平均 15°C'], ['空氣', '氮 78%、氧 21%'], ['鸚鵡', '澳洲、非洲、南美洲都有'], ['現況', null]] },
  // 12-31 四顆星球用同樣的欄位（planetFacts）：temp 氣溫、env 環境、build 建築，more＝自己的特色（1 項）；特產、基因、作物、當地生物拿到或遇到才寫名字
  jungle: { name: '叢林星', intro: PLANETS.jungle.intro, temp: '26°C 左右', env: '空氣、重力都跟泰拉星差不多', build: '一座廢棄太空站', more: ['溫泉', '深山裡有一池，冒著白煙'] },
  tide: { name: '潮汐星', intro: PLANETS.tide.intro, temp: '22°C 左右', env: '大片的海，每天退潮兩次', build: '海上一座熄了燈的燈塔', more: ['衛星', '2 顆'] },
  snow: { name: '雪晶星', intro: PLANETS.snow.intro, temp: '-8°C 左右', env: '終年下雪', build: '一間被雪埋了一半的小木屋', more: ['天上', '夜空有極光'] },
  dune: { name: '月塵星', intro: PLANETS.dune.intro, temp: '18°C 左右', env: '重力只有泰拉星的一半，細沙會往上飄', build: '半埋在沙裡的玻璃圓頂', more: ['天上', '一顆有光環的大行星'] },
};
// 圖鑑的資料列 [名稱, 內容]；內容 null＝還不知道（畫面蓋馬賽克）
export function planetFacts(s, id) {
  const d = PLANET_DEX[id], P = PLANETS[id]; if (!P) return d.facts;
  return [['氣溫', d.temp], ['環境', d.env], ['特產', id in s.goods ? P.goods : null], ['基因', P.gene in s.genes ? GENES[P.gene].name : null],
    ['作物', P.seed in s.seeds || SEEDS[P.seed].crop in s.goods ? FOODS[SEEDS[P.seed].crop].name : null], ['生物', alienMet(s, id) ? ALIENS[P.alien].name : null], ['建築', d.build], d.more];
}
export const PLANET_DEX_UNKNOWN = 1;
// 12-13 使用者：太空船不能隨時躍遷（要有道具），沒有就慢慢飛。s.travel＝{ to, startAt, arriveAt }，飛的時候不算停靠
const storyOf = (s, k) => s.story ? (s.story[k] || (s.story[k] = {})) : {};
export const hasCoord = (s, id) => !!storyOf(s, 'coords')[id] || !!storyOf(s, 'landed')[id];   // 去過的也算（12-19 之前就飛去過的舊存檔）
export const planetReady = (s, id) => !!PLANETS[id] && (!PLANETS[id].coord || hasCoord(s, id));
export const recordDone = (s, id) => !!storyOf(s, 'coords')[id];   // 觀測紀錄修好了沒（不算去過）：修好那段劇情只看這個
// ---------- 設計圖（12-31 使用者：都是損毀的、都要研究，不要一到星球就給，分批用互動或事件給）----------
// 每顆星球 5 張、5 個時機。畫面照時機叫 givePlan（main.js PLAN_SPOT）；alien、birds 這裡自己算：
//   spot 探索（第一次點某個地方）、mark 地標（進到建築裡）、alien 當地生物來玩第 PLAN_VISITS 次留下、birds 鳥累計帶回 PLAN_GOODS 個特產、event 特別事件
// 棚架、點心盤是主線要用的（那時候資料修復機還沒開），拿到就能印，不在這裡
export const PLANS = {
  jungle: { spot: 'ladder', mark: 'rack', alien: 'cupcake', birds: 'swing', event: 'bath' },
  tide: { spot: 'driftwood', mark: 'netbridge', alien: 'hammock', birds: 'coconut', event: 'seaball' },
  snow: { spot: 'chime', mark: 'cabin', alien: 'sled', birds: 'pinebox', event: 'pinestand' },
  dune: { spot: 'cactus', mark: 'glassdome', alien: 'puffbasket', birds: 'starladder', event: 'moonswing' },
};
export const PLAN_VISITS = 3, PLAN_GOODS = 100;
const PLAN_PLANET = Object.fromEntries(Object.entries(PLANS).flatMap(([p, o]) => Object.values(o).map(id => [id, p])));
export const planPlanet = id => PLAN_PLANET[id];
export const hasPlan = (s, id) => !!s.plans[id] || hasBlueprint(s, id);   // 損毀的或修好的
export const planLeft = (s, planet, how) => { const id = (PLANS[planet] || {})[how]; return id && isOpen(s, 'study') && !hasPlan(s, id) ? id : null; };   // 這個時機還有沒有沒拿的（資料修復機開了才會拿到，不然不知道要做什麼）
export function givePlan(s, planet, how) { const id = planLeft(s, planet, how); if (id) s.plans[id] = 1; return id; }
// 遇到當地生物了沒：遇到之後牠才會來留基因，那顆星球的設計圖才能研究
export const alienMet = (s, planet) => planet === STATION_HOME ? caught(repairOf(s)) : !!aliensSeen(s)[PLANETS[planet].alien];
// 降落：記下來過
export function arrive(s, id) { (s.story.landed || (s.story.landed = {}))[id] = 1; }
export function startFlight(s, id, now) {
  if (!planetReady(s, id)) return { ok: false, reason: '還沒有這顆星球的座標耶' };
  if (s.travel) return { ok: false, reason: '還在航行中喔' };
  catchUp(s, now);
  const called = outdoorVisitors(s).length;   // 外面的鳥先回船上（特產留在那顆星球的地上，回來再收）
  s.docked = null; s.travel = { to: id, startAt: now, arriveAt: now + PLANETS[id].fly };
  settle(s, now);
  return { ok: true, arriveAt: s.travel.arriveAt, called };
}
// 到了就停靠；回傳 true＝這次剛到
export function landCheck(s, now) {
  if (!s.travel || now < s.travel.arriveAt) return false;
  catchUp(s, now);   // 到達那一刻前、後分開算（hereAt）
  s.docked = s.travel.to; s.travel = null; arrive(s, s.docked); settle(s, now); return true;
}
export function dockAt(s, id) {
  if (!planetReady(s, id)) return { ok: false, reason: '還沒有這顆星球的座標耶' };
  if (s.lastTick) catchUp(s, s.lastTick);
  s.docked = id; arrive(s, id); settle(s, s.lastTick);
  return { ok: true };
}

// ---------- 12-19 潮汐星（doc/劇本/星球劇情與開放提案.md 第 13～16 段）----------
// 燈塔：門上的雨燕記號（emblem，當晚做「出發那天」第一個夢）→ 等大潮（TIDE_WAIT，水漲到最高，燈塔下的潮汐發電機才轉得動）
// → 主角點亮燈塔（lit，第二個夢）→ 宇宙郵差降落，開放送走和明信片（open.post）→ 再進燈塔找到觀測紀錄（open.obs2 → 研究 obsSnow → 雪晶星座標）
// 潮池：發光水母 → 外星動物圖鑑（溫溫一起補進去）＋海玻璃。燈塔的觀測紀錄修好（12-22 起）或第一張明信片寄到，誰先算誰 → 第三個夢
export const TIDE_T = { wait: 20 * MIN };   // 小樣用 ?fast 縮短
export const tideOf = s => storyOf(s, 'tide');
export function seeEmblem(s, now) {
  const t = tideOf(s); if (t.emblem) return { ok: false };
  t.emblem = now; t.tideAt = now + TIDE_T.wait; addDream(s, 'launch1', now);
  return { ok: true };
}
export const bigTide = (s, now) => { const t = tideOf(s); return !!t.tideAt && now >= t.tideAt; };
export function lightUp(s, now) {
  const t = tideOf(s); if (t.lit || !bigTide(s, now)) return { ok: false };
  t.lit = now; s.open.post = 1; addDream(s, 'launch2', now);
  return { ok: true };
}
export function lighthouseRecord(s) { if (!tideOf(s).lit || s.open.obs2) return { ok: false }; s.open.obs2 = 1; return { ok: true }; }
export const SEA_GLASS_GIFT = 3;
export function meetJelly(s, now) {
  const t = tideOf(s); if (t.jelly) return { ok: false };
  t.jelly = now; const a = storyOf(s, 'aliens'); a.wenwen = a.wenwen || now; a.jelly = now;
  s.goods.tide = (s.goods.tide || 0) + SEA_GLASS_GIFT; giveGene(s, 'glow', GENE_GIFT);
  return { ok: true, n: SEA_GLASS_GIFT, genes: GENE_GIFT };
}
// 燈塔的觀測紀錄要海玻璃：用完了、紀錄還沒修好 → 潮池再撿一顆（不會卡關）
export function pickSeaGlass(s) { if ((s.goods.tide || 0) > 0 || !goodsWanted(s, 'tide')) return 0; s.goods.tide = 1; return 1; }
// 這個特產還有沒有要用的地方：有可以研究、還沒修好的紀錄要它（12-19 航線殘片也要海玻璃、冰晶果，所以不只看前一顆星球的紀錄）
export const goodsWanted = (s, k) => Object.keys(STUDY).some(id => STUDY[id].record && STUDY[id].need[k] && studyStatus(s, id) === 'open');
export function postcardDream(s, now) { if (!tideOf(s).lit || !postcards(s, now).length) return false; return addDream(s, 'launch3', now).ok; }
// 外星動物圖鑑（12-19）：潮汐星遇到發光水母時開，溫溫一起補進去。看過的記在 story.aliens
export const ALIENS = {
  wenwen: { name: '溫溫', planet: 'jungle', intro: '頭上長著嫩芽的小傢伙，最喜歡泡溫泉和唱歌。以前和太空站的人是好朋友。', facts: [['住在', '叢林星的溫泉'], ['喜歡', '泡溫泉、唱歌、點心']] },
  jelly: { name: '發光水母', planet: 'tide', intro: '住在潮池裡，會一閃一閃地發光。', facts: [['住在', '潮汐星的潮池'], ['喜歡', '還不知道']] },
  snowball: { name: '雪球', planet: 'snow', intro: '住在冰洞裡，圓滾滾的一團雪。很愛哼歌，可是常常跑調。', facts: [['住在', '雪晶星的冰洞'], ['喜歡', '哼歌、在雪地上滾來滾去']] },
  sasa: { name: '沙沙', planet: 'dune', intro: '躲在沙丘後面，一對大耳朵會發光。抖一抖身體，就掉下銀色的沙。', facts: [['住在', '月塵星的沙丘'], ['喜歡', '月塵的味道、被摸耳朵']] },
};
export const aliensSeen = s => (s.story && s.story.aliens) || {};

// ---------- 12-19 小樣：雪晶星（doc/劇本/星球劇情與開放提案.md 第 17～20 段）----------
// 抵達：太冷，鳥鳥出不去 → 主角想到叢林果暖暖的 → 實驗室改造培育機（孵蛋加料；叢林果＝孵出來的鳥不怕冷 b.warm）
// 小木屋的窗：擦掉霜，看到兩個杯子（一個印歪）→ 夢「看鏡頭」第一個（smile1）
// 不怕冷的鳥出去玩 → 冰洞的雪球跑出來、哼跑調的歌（smile3）、留下冰晶果、記進外星動物圖鑑
// 小木屋後面的溫室（門沒鎖）：一罐冷凍保存的胡蘿蔔種子（第二種作物）
// 雪球挖出小木屋的鑰匙 → 屋裡：褪色的相框（smile2）、觀測紀錄（open.obs3 → 研究 obsFour → 星圖上第四顆星球的黑影）
export const snowOf = s => storyOf(s, 'snow');
export const warmBirds = s => s.birds.filter(b => b.warm);
export function seeCups(s, now) { const t = snowOf(s); if (t.cups) return { ok: false }; t.cups = now; addDream(s, 'smile1', now); return { ok: true }; }
export const ICE_FRUIT_GIFT = 3;
export function meetSnowball(s, birdUid, now) {
  const t = snowOf(s); if (t.ball || !s.birds.some(b => b.uid === birdUid && b.warm)) return { ok: false };
  t.ball = now; const a = storyOf(s, 'aliens'); a.wenwen = a.wenwen || now; a.snowball = now;
  s.goods.snow = (s.goods.snow || 0) + ICE_FRUIT_GIFT; addDream(s, 'smile3', now); giveGene(s, 'frost', GENE_GIFT);
  return { ok: true, n: ICE_FRUIT_GIFT, genes: GENE_GIFT };
}
export const GREENHOUSE_SEEDS = 3;
export function greenhouseSeeds(s, now) { const t = snowOf(s); if (t.seeds) return { ok: false }; t.seeds = now; addSeeds(s, 'carrot', GREENHOUSE_SEEDS); return { ok: true, n: GREENHOUSE_SEEDS }; }
export function openCabin(s, now) {
  const t = snowOf(s); if (t.inside || !t.cups || !t.ball) return { ok: false };
  t.inside = now; s.open.obs3 = 1; addDream(s, 'smile2', now);
  return { ok: true };
}
// 小木屋的觀測紀錄要冰晶果：用完了、紀錄還沒修好 → 冰洞的雪球再給一顆（不會卡關）
// 星球基因：第一次遇到水母、雪球、沙沙給 GENE_GIFT 個；之後跟溫溫一樣，空地有家具就會自己來玩、留在地上（12-31，simulatePlanet）
export const GENE_GIFT = 2;
function giveGene(s, k, n) { s.genes[k] = (s.genes[k] > 0 ? s.genes[k] : 0) + n; }
export function pickIceFruit(s) { if ((s.goods.snow || 0) > 0 || !goodsWanted(s, 'snow')) return 0; s.goods.snow = 1; return 1; }

// ---------- 12-19 小樣：月塵星（doc/劇本/第四顆星球提案.md 第 45～50 段）----------
// 小木屋的半個座標告訴主角後隔 MOON_T.route：AI 在船上找到被刪掉的航線殘片（open.route）→ 研究 obsRoute（三顆星球的特產）→ 拼好座標＝月塵星
// 玻璃圓頂：主角認出筆記是自己的字、剩一管月塵（月塵 +1）→ 夢「月塵的筆記」第一個（moon1）
// 月塵鳥在沙地上玩 → 沙沙（筆記裡的名字）跑過來聞，抖下月塵（基因 GENE_GIFT）、月光果 → 第二個夢（moon2）
// 遇到沙沙後點岩石拱門：沙沙坐在拱門下看大行星 → 第三個夢（moon3：夢裡有人在控制台畫記號；照片在控制台找到跟燈塔一樣的記號）
export const MOON_T = { route: 30 * MIN };   // 小樣用 ?fast 縮短
export const moonOf = s => storyOf(s, 'moon');
export const routeAt = s => (s.story.fourAt || 0) + MOON_T.route;   // AI 幾點會找到航線殘片
export const routeReady = (s, now) => !!s.story && !!s.story.fourTold && !s.open.route && now >= routeAt(s);
export function openRoute(s, now) { if (!routeReady(s, now)) return { ok: false }; s.open.route = 1; moonOf(s).routeAt = now; return { ok: true }; }
// 月塵孵的鳥（和尚、秋草、塞內加爾、麥耶氏）：沙沙認得月塵的味道
export const MOON_SPECIES = Object.keys(SPECIES).filter(id => genesOf(id).includes('moon'));
export const isMoonBird = b => hasGene(b, ['moon']);
export function enterDome(s, now) {
  const t = moonOf(s); if (t.dome) return { ok: false };
  t.dome = now; giveGene(s, 'moon', 1); addDream(s, 'moon1', now);
  return { ok: true };
}
export const MOON_FRUIT_GIFT = 3;
export function meetSasa(s, birdUid, now) {
  const t = moonOf(s); if (t.sasa || !t.dome || !s.birds.some(b => b.uid === birdUid && isMoonBird(b))) return { ok: false };
  t.sasa = now; const a = storyOf(s, 'aliens'); a.wenwen = a.wenwen || now; a.sasa = now;
  s.goods.dune = (s.goods.dune || 0) + MOON_FRUIT_GIFT; addDream(s, 'moon2', now); giveGene(s, 'moon', GENE_GIFT);
  return { ok: true, n: MOON_FRUIT_GIFT, genes: GENE_GIFT };
}
export function watchArch(s, now) { const t = moonOf(s); if (t.arch || !t.sasa) return { ok: false }; t.arch = now; addDream(s, 'moon3', now); return { ok: true }; }

// ---------- 修理廢棄太空站（需求 C2a，12-11）----------
// 三項：太陽能板（列印支架）、圓頂（列印玻璃片）、主電池（溫溫混熟後送的）→ 充電 → 通電。
// 每段等待都不超過 20 分鐘，等的時候有別的事做。時間都寫在 REPAIR_T，小樣用 ?fast 縮短
export const PARTS = {
  stand: { name: '太陽能板支架', intro: '把倒下的太陽能板撐起來。', price: 40, fix: 'panel' },
  glass: { name: '圓頂玻璃片', intro: '補上圓頂裂開的洞，雨就不會漏進去。', price: 100, fix: 'dome' },
};
export const REPAIR_T = { first: 1 * MIN, again: 15 * MIN, play: 1 * MIN, charge: 5 * MIN,   // 12-15 使用者：前 30 分鐘不要等超過 5 分鐘（first＝玄鳳唱歌後溫溫多久來、charge＝充電）
  song: 1 * MIN, giftAt: 3 };   // song＝通電後溫溫在門口唱歌多久（唱歌時不會去喝茶）
export const PLANET_SLOTS = 3;
const repairOf = s => s.repair || (s.repair = { scanned: false, fixed: {}, parts: {}, slots: Array(PLANET_SLOTS).fill(null), visits: 0, nextAt: null, visit: null, drops: [], chargeAt: null, singer: null, trapped: false });
// 12-15 第三版：溫溫第一次要「點心盤＋玄鳳唱歌」才會偷偷來，來了就一直吃到被陷阱抓住（trapAlien）；舊存檔來玩過的照舊
const caught = r => !!(r.trapped || r.visits > 0 || r.fixed.battery);   // 主電池只有溫溫會給：裝好了就算認識了（劇情全開的存檔）
// 12-28 每顆星球都有 PLANET_SLOTS 塊空地放家具；特產掉在那顆星球的地上（drops）。叢林星的跟溫溫的劇情放在 repair
export const landOf = (s, planet) => planet === STATION_HOME ? repairOf(s) : ((s.lands || (s.lands = {}))[planet] || (s.lands[planet] = { slots: Array(PLANET_SLOTS).fill(null), visits: 0, nextAt: null, visit: null, drops: [] }));   // nextAt、visit＝當地生物什麼時候來、正在哪塊空地玩
const slotsOut = (s, id) => [repairOf(s), ...Object.values(s.lands || {})].reduce((n, l) => n + l.slots.filter(x => x && x.id === id).length, 0);
// 第 8 段：廢棄太空站的破大廳，地上散著 4 樣東西（需求 C5）。全撿完 → AI 掃描 → 修理清單（scanStation）
export const LOBBY_ITEMS = ['feathers', 'blueprint', 'moon', 'seed'];
export const LOBBY_FEATHERS = 260;   // 12-15：剛好夠印太陽能板支架（40）＋圓頂玻璃片（100）＋暖暖點心盤（120），不用等鳥鳥掉羽毛
export const LOBBY_SEEDS = 3;
export const lobbyDone = s => !!(s.repair && s.repair.scanned);
export function pickLobby(s, k) {
  if (!LOBBY_ITEMS.includes(k)) return { ok: false };
  const got = s.lobby || (s.lobby = {});
  if (got[k]) return { ok: false };
  got[k] = 1;
  if (k === 'feathers') s.feathers += LOBBY_FEATHERS;
  if (k === 'blueprint') s.blueprints.teacup = 1;
  if (k === 'moon') s.genes.moon = (s.genes.moon > 0 ? s.genes.moon : 0) + 1;
  if (k === 'seed') addSeeds(s, seedOf(STATION_HOME), LOBBY_SEEDS);
  const all = LOBBY_ITEMS.every(i => got[i]);
  return { ok: true, all };
}
export function scanStation(s) { const r = repairOf(s); if (r.scanned) return { ok: false }; r.scanned = true; return { ok: true }; }
export function buyPart(s, id) {
  const p = PARTS[id], r = repairOf(s);
  if (!p) return { ok: false, reason: '沒有這個零件耶' };
  if (r.fixed[p.fix] || r.parts[id]) return { ok: false, reason: '已經有了喔' };
  if (s.feathers < p.price) return { ok: false, reason: '羽毛不夠耶' };
  s.feathers -= p.price; r.parts[id] = 1; return { ok: true };
}
const FIX_PART = { panel: 'stand', dome: 'glass', battery: 'battery' };
export function installPart(s, fix, now) {
  const r = repairOf(s), part = FIX_PART[fix];
  if (r.fixed[fix]) return { ok: false, reason: '已經修好囉' };
  if (!r.parts[part]) return { ok: false, reason: '還沒有零件耶' };
  r.parts[part] = 0; r.fixed[fix] = true;
  if (r.fixed.panel && r.fixed.dome && r.fixed.battery) r.chargeAt = now;
  return { ok: true, allDone: !!r.chargeAt };
}
// ---------- 星球戶外（12-15 使用者）----------
// 當地生物（12-31 四顆星球一樣）：遇到之後，空地擺什麼家具都會吸引牠，玩完留下這顆星球的基因（地上最多 GENE_GROUND_MAX 管，身上還有也照給）；沒擺家具就不來
//   溫溫在主線抓到之前，要點心盤＋玄鳳唱歌才會來
// 鳥（12-28 使用者重訂，四顆星球都一樣，太空站不算）：
//   玩家放到房間家具上的鳥（b.stay）留在房間；其他都是自由的，停在星球上、open.outdoor 之後，能出去的都會出去（birdPlace）
//   房間的鳥掉羽毛，外面的鳥帶回這顆星球的特產；照整個地方算（placeRates），不看牠現在站在哪
//   地上最多 8 小時的份量，點了才收；太空船飛走，特產留在那顆星球的地上
// 玩家不在畫面上、關掉遊戲也照時間補算（最多 24 小時）
export const ALIEN_T = { gapMin: 15 * MIN, gapMax: 45 * MIN, playMin: 5 * MIN, playMax: 10 * MIN };
export const GENE_GROUND_MAX = 3;
// 12-17 掉落速度清單要整數：一小時 1 個、喜歡的家具 +1（原本 45 分一個，換算不是整數），★★ 以上 ×2
export const OUT_SEAT = { perHour: 3, favPlus: 3 };   // 12-24 使用者：太慢（家具少→鳥放不出來→羽毛少→印不了家具）→ 掉落五倍（叢林果研究只用 1～2 顆，三倍就夠）
export const goodsName = (planet = STATION_HOME) => PLANETS[planet].goods;
export const seedName = (planet = STATION_HOME) => SEEDS[seedOf(planet)].name;   // 12-19 提示寫「小米種子×1」
export const outdoorOk = (s, id) => !!FURNITURE[id] && FURNITURE[id].place === 'floor' && (id === 'teacup' || isOpen(s, 'outdoor'));   // 12-28 放地上的家具都能放外面
// 誰能到這顆星球外面玩（12-28 使用者：每顆星球都有一點限制，條件要玩家看得懂：用什麼基因孵的、有沒有加果實）。都寫在這裡：
// genes＝用這些基因孵的（有一個就行）、ok＝其他條件；need＝條件的說法、why＝為什麼、no＝選到不行的鳥時說的
// 叢林星：泰拉星的基因或暖芽（現在 15 種都行，之後鳥變多才會有不行的）；潮汐星：暖芽或潮光（這裡的基因）；雪晶星：孵蛋時加過叢林果；月塵星：月塵
const OUT_RULE = {
  jungle: { genes: [...Object.keys(GENES).filter(g => !GENES[g].from), 'warm'], need: '用泰拉星的基因或暖芽孵的鳥', why: '這裡的空氣不太一樣', no: '牠還不習慣這裡的空氣啦' },
  tide: { genes: ['warm', 'glow'], need: '用暖芽或潮光孵的鳥', why: '海風有點涼', no: '海風有點涼，牠會著涼啦' },
  snow: { ok: b => !!b.warm, need: '不怕冷的鳥', why: '這裡太冷了', no: '外面太冷了，牠受不了啦' },
  dune: { genes: ['moon'], need: '用月塵孵的鳥', why: '重力太小了', no: '重力太小了，牠飛不穩啦' },
};
export const canVisit = (planet, b) => { const r = OUT_RULE[planet]; return !!PLANETS[planet] && (!r || (r.genes ? hasGene(b, r.genes) : r.ok(b))); };
export const visitNo = planet => { const r = OUT_RULE[planet]; return r ? [r.no, `要${r.need}才行喔`] : []; };   // 兩則提示：先說為什麼、再說要哪種鳥
export const visitRule = planet => { const r = OUT_RULE[planet]; return r ? `${r.why}，${r.need}才能出來` : ''; };
// 這隻鳥現在在哪：station／pod／moving、out（星球外面）、room（房間）、cabin（開場還沒教到的鳥先在艙房）
export function birdPlace(s, b, planet = s.docked) {
  const at = birdLoc(b); if (at !== 'ship') return at;
  if (b.stay) return 'room';
  if (planet && isOpen(s, 'outdoor') && canVisit(planet, b)) return 'out';
  return !s.story || storyAt(s, 'visit') ? 'room' : 'cabin';
}
const hereAt = (s, t) => s.travel && t >= s.travel.arriveAt ? s.travel.to : s.docked || null;   // t 這一刻停在哪顆星球（關掉遊戲時飛到的也算對）
const outOf = s => s.outdoor || (s.outdoor = { visitors: [] });
export const outdoorVisitors = s => outOf(s).visitors;
export const birdOutside = (s, birdUid) => outOf(s).visitors.some(v => v.birdUid === birdUid);
export const goodsOut = (s, planet) => landOf(s, planet).drops.filter(d => d.kind === 'goods').reduce((a, d) => a + d.n, 0);   // 地上有幾個特產
// 外面的鳥在 [a, b) 帶回特產
function growOut(s, a, b) {
  const land = s.travel && s.travel.arriveAt;
  if (land > a && land < b) { growOut(s, a, land); return growOut(s, land, b); }
  const planet = hereAt(s, a); if (!(b > a) || !planet || !isOpen(s, 'outdoor')) return;
  const L = landOf(s, planet), have = goodsOut(s, planet), seeds = PLANETS[planet].seed;
  const n = growPlace(L, placeRates(s, 'out', null, planet).total, have, b - a), spots = filled(L);
  spread(L, n, OUT_STACK, spots.length ? spots : [-1], (slot, k) => {
    let d = L.drops.find(x => x.kind === 'goods' && x.slot === slot); if (d) d.n += k; else L.drops.push(d = { kind: 'goods', slot, n: k });
    if (seeds) { L.sacc = (L.sacc || 0) + k * SEED_FROM.out; const sd = Math.floor(L.sacc + 1e-9); if (sd > 0) { L.sacc -= sd; d.seeds = (d.seeds || 0) + sd; } }   // 12-17 種子：戶外的鳥偶爾帶回（這顆星球有作物才有）
  });
}
// 玩家把鳥放到外面的家具上：牠就自由了（之前留在房間的也是），先到這個位子玩；原本站在這裡的鳥換個地方
export function seatOutdoor(s, birdUid, i, spot, now) {
  catchUp(s, now);
  const planet = s.docked, it = planet && landOf(s, planet).slots[i], b = s.birds.find(x => x.uid === birdUid);
  if (!b) return { ok: false, reason: '找不到這隻鳥耶' };
  if (!isOpen(s, 'outdoor') || !planet) return { ok: false, reason: '要停在星球上才行喔' };
  if (!it || !(spot >= 0 && spot < spotsOf(it.id))) return { ok: false, reason: '這裡沒位子了耶' };
  if (birdLoc(b) !== 'ship') return { ok: false, reason: '牠不在船上喔' };
  if (!canVisit(planet, b)) return { ok: false, reason: visitNo(planet)[0] };
  if (!canStand(b.species, it.id, spot)) return { ok: false, reason: '位子太小，牠站不上去啦' };
  delete b.stay; settle(s, now);
  putOn(s, 'out', birdUid, i, spot, now);
  return { ok: true };
}
const filled = r => r.slots.map((x, i) => (x ? i : -1)).filter(i => i >= 0);
const alienSlots = (s, planet = STATION_HOME) => { const L = landOf(s, planet); return alienMet(s, planet) ? filled(L) : planet === STATION_HOME && L.singer != null ? filled(L).filter(i => L.slots[i].id === 'teacup') : []; };   // 主線：溫溫只認點心盤
const alienGap = (s, planet = STATION_HOME) => alienMet(s, planet) ? randInt(s, ALIEN_T.gapMin, ALIEN_T.gapMax) : REPAIR_T.first;
export function placeOnSlot(s, i, id, now, planet = s.docked || STATION_HOME) {
  catchUp(s, now);
  const L = landOf(s, planet);
  if (L.slots[i]) return { ok: false, reason: '這裡已經有東西囉' };
  if (!outdoorOk(s, id)) return { ok: false, reason: FURNITURE[id] ? FURNITURE[id].name + '不能放外面喔' : '沒有這件家具耶' };
  if (spareFurniture(s, id) <= 0) return { ok: false, reason: '沒有多的' + FURNITURE[id].name + '了耶' };
  L.slots[i] = { id };
  if (L.nextAt == null && !L.visit && alienSlots(s, planet).length) L.nextAt = now + alienGap(s, planet);
  return { ok: true };
}
// 收起來：旁邊的特產直接收進來，上面的鳥自己換地方
export function clearSlot(s, i, now, planet = s.docked || STATION_HOME) {
  if (now != null) catchUp(s, now);
  const L = landOf(s, planet); if (!L.slots[i]) return { ok: false };
  if (L.visit && L.visit.slot === i) return { ok: false, reason: ALIENS[PLANETS[planet].alien].name + '還在玩，等牠一下' };
  const mine = L.drops.filter(d => d.kind === 'goods' && d.slot === i), goods = mine.reduce((a, d) => a + d.n, 0), seeds = mine.reduce((a, d) => a + (d.seeds || 0), 0);
  let plan = null; if (goods) { plan = takeGoods(s, planet, goods, seeds); L.drops = L.drops.filter(d => !mine.includes(d)); }
  L.slots[i] = null;
  if (!alienSlots(s, planet).length) L.nextAt = null;
  settle(s, now ?? s.lastTick);
  return { ok: true, goods, seeds, plan };
}
// 收特產；累計滿 PLAN_GOODS 個時鳥叼回一張設計圖（回傳家具 id）。hauled 從身上原本有的開始算（舊存檔）
function takeGoods(s, planet, n, seeds) {
  if (planet === STATION_HOME) gotGoods(s);
  const L = landOf(s, planet); L.hauled = (L.hauled ?? (s.goods[planet] || 0)) + n;
  s.goods[planet] = (s.goods[planet] || 0) + n; if (seeds) addSeeds(s, seedOf(planet), seeds);
  return L.hauled >= PLAN_GOODS ? givePlan(s, planet, 'birds') : null;
}
// 帶玄鳳到點心盤旁唱歌：第一次溫溫就是被歌聲引來的
export function bringSinger(s, uid, now) {
  const r = repairOf(s);
  if (caught(r)) return { ok: false };
  if (!s.birds.some(b => b.uid === uid)) return { ok: false, reason: '找不到這隻鳥耶' };
  r.singer = uid;
  if (r.nextAt == null && !r.visit && alienSlots(s).length) r.nextAt = now + REPAIR_T.first;
  return { ok: true };
}
// 陷阱：溫溫正在吃點心時蓋住牠 → 誤會解開，牠把主電池和一顆種子（暖芽）留在盤子旁
export function trapAlien(s, now) {
  const r = repairOf(s);
  if (!r.visit || caught(r)) return { ok: false };
  const slot = r.visit.slot; r.visit = null; r.visits++; r.trapped = true; r.singer = null;
  if (!r.fixed.battery && !r.parts.battery) r.drops.push({ kind: 'battery', slot });
  r.drops.push({ kind: 'gene', slot });
  r.nextAt = alienSlots(s).length ? now + alienGap(s) : null;
  return { ok: true };
}
function dropFeathers(r, slot, n) {   // 同一個空位的羽毛合成一堆
  const d = r.drops.find(x => x.kind === 'feathers' && x.slot === slot);
  if (d) d.n = (d.n || 5) + n; else r.drops.push({ kind: 'feathers', slot, n });
}
// 時間往前走（照時間順序一件一件算；離線最多補 24 小時）。回傳最近幾秒發生的事（畫面跳提示用；很久以前的不跳）
// 12-31 每顆星球的當地生物都照同一套來來去去（太空船不在也照來）；叢林星多了主線那幾步。事件帶 planet
export function simulatePlanet(s, now) {
  const r = repairOf(s), ev = [], met = p => alienMet(s, p), lands = [STATION_HOME, ...Object.keys(s.lands || {})];
  const from = Math.max(r.lastAt ?? now, now - RULES.offlineCap);
  for (const p of lands) { const L = landOf(s, p); if (L.nextAt != null && L.nextAt < from) L.nextAt = from;
    if (L.nextAt == null && !L.visit && alienSlots(s, p).length) L.nextAt = from + alienGap(s, p); }   // 剛遇到、之前就擺好家具的（舊存檔也是）
  const say = (t, e) => { if (t > now - 2 * MIN) ev.push(e); };   // 背景分頁計時器會變慢，2 分鐘內的都算剛剛
  growOut(s, from, now);
  for (let guard = 0; guard < 5000; guard++) {
    let best = null; const take = (t, k, p) => { if (t != null && t <= now && (!best || t < best.t)) best = { t, k, p }; };
    for (const p of lands) { const L = landOf(s, p); if (L.visit) { if (met(p)) take(L.visit.until, 'aLeave', p); } else take(L.nextAt, 'aCome', p); }
    if (!best) break;
    const { t, k, p } = best, L = landOf(s, p), home = p === STATION_HOME;
    if (k === 'aLeave') {
      const n = L.visits = (L.visits || 0) + 1, slot = L.visit.slot; L.visit = null;
      let drop = !home || L.trapped || L.fixed.battery || n === 1 ? 'gene' : n === REPAIR_T.giftAt ? 'battery' : 'feathers';   // 舊存檔（沒蓋過籃子）照舊做法
      if (drop === 'gene' && L.drops.filter(d => d.kind === 'gene').length >= GENE_GROUND_MAX) drop = null;   // 地上已經 3 管：這次不掉
      if (drop === 'feathers') dropFeathers(L, slot, 5); else if (drop) L.drops.push({ kind: drop, slot });
      const id = n >= PLAN_VISITS && !L.drops.some(d => d.kind === 'plan') && planLeft(s, p, 'alien'); if (id) L.drops.push({ kind: 'plan', slot, id });   // 第 3 次來玩：留下一張設計圖
      say(t, { type: 'left', drop, planet: p, plan: !!id });
      L.nextAt = alienSlots(s, p).length ? t + alienGap(s, p) : null;
    } else {
      if (home && singing(s, t)) { L.nextAt = L.chargeAt + REPAIR_T.charge + REPAIR_T.song; continue; }   // 唱歌時不會跑去玩
      const slots = alienSlots(s, p); L.nextAt = null;
      if (!slots.length) continue;
      const slot = slots[Math.floor(nextRandom(s) * slots.length)];
      L.visit = { slot, until: t + (met(p) ? randInt(s, ALIEN_T.playMin, ALIEN_T.playMax) : REPAIR_T.play) };
      say(t, { type: 'came', slot, planet: p });
    }
  }
  r.lastAt = now;
  settle(s, now);
  return ev;
}
// 劇情要用到牠：正在空地玩的先回家，過一陣子再來（不算來過一次）
export function alienHome(s, planet, now) { const L = landOf(s, planet); if (!L.visit) return; L.visit = null; L.nextAt = alienSlots(s, planet).length ? now + alienGap(s, planet) : null; }
export function collectPlanetDrop(s, k, planet = s.docked || STATION_HOME) {
  const r = landOf(s, planet), d = r.drops[k]; if (!d) return { ok: false };
  r.drops.splice(k, 1);
  if (d.kind === 'gene') giveGene(s, PLANETS[planet].gene, 1);
  if (d.kind === 'plan') s.plans[d.id] = 1;
  if (d.kind === 'battery') r.parts.battery = 1;
  if (d.kind === 'feathers') s.feathers += d.n || 5;
  const plan = d.kind === 'plan' ? d.id : d.kind === 'goods' ? takeGoods(s, planet, d.n, d.seeds || 0) : null;   // plan＝這次拿到的損毀設計圖
  return { ok: true, kind: d.kind, n: d.n || 5, seeds: d.seeds || 0, plan };
}
export const chargeLevel = (s, now) => { const r = repairOf(s); return r.chargeAt == null ? null : Math.min(1, (now - r.chargeAt) / REPAIR_T.charge); };
export const chargeEnd = s => repairOf(s).chargeAt + REPAIR_T.charge;   // 幾點充飽（12-20 倒數用）
export const repairState = s => repairOf(s);
export const alienCaught = s => caught(repairOf(s));
export const singing = (s, now) => { const r = repairOf(s); if (r.chargeAt == null) return false; const t = now - r.chargeAt - REPAIR_T.charge; return t >= 0 && t < REPAIR_T.song; };

export function serialize(state) { return JSON.stringify(state); }

export function deserialize(text) {
  let s;
  try { s = JSON.parse(text); } catch { return { ok: false, reason: '存檔壞掉了' }; }
  if (!s || typeof s !== 'object') return { ok: false, reason: '存檔格式不對' };
  if (s.version > SAVE_VERSION) return { ok: false, reason: '存檔比遊戲新，請更新遊戲' };
  for (const k of ['room', 'visitors', 'drops', 'seen', 'log']) if (!(k in s)) return { ok: false, reason: '存檔缺少資料：' + k };
  // 舊格式補齊（以後版本升級也寫在這裡）
  // 12-10：加了「位子」，舊的鳥和羽毛當作第 0 個位子
  for (const x of [...s.visitors, ...s.drops]) if (x.spot === undefined) x.spot = 0;
  // 12-10：基因從鳥名改成特徵名（虎皮→翠羽、玄鳳→冠羽、牡丹→蜜桃），試過的組合照新配方重算
  if (s.genes && Object.keys(s.genes).some(k => !GENES[k])) {
    const map = { budgie: 'green', tiel: 'crest', love: 'peach' };
    s.genes = { ...START_GENES };
    const rec = {};
    for (const k of Object.keys(s.recipes || {})) { const [a, b] = k.split('+').map(x => map[x]); if (a && b) rec[recipeKey(a, b)] = s.recipes[k]; }   // 結果跟現在配方不一樣的，下面統一拿掉
    s.recipes = rec;
    if (s.incubator) { s.incubator.a = map[s.incubator.a] || 'green'; s.incubator.b = map[s.incubator.b] || 'green'; }
  }
  if (!s.goods) s.goods = {};   // 12-15 星球特產
  if (!s.seeds || typeof s.seeds !== 'object') s.seeds = { millet: +s.seeds || 0 };   // 12-17 種子改成分種類（舊存檔大廳撿的 3 顆＝小米種子）
  if (s.open && s.open.food && s.story) giftMillet(s);   // 12-17 小米穗不能買了：食物已經開放的舊存檔補送
  if (!s.study) s.study = { cur: null, known: {}, tried: {} };   // 12-17 研究室
  // 12-31 設計圖分批拿：研究已經開的舊存檔，叢林星那 5 張本來就能研究 → 照舊；別顆星球已經拿到的在 blueprints，照樣能印
  if (!s.plans) { s.plans = {}; if (s.open && s.open.study) for (const id of Object.values(PLANS[STATION_HOME])) s.plans[id] = 1; }
  { const p = s.study.paused; if (p && typeof p.id === 'string' && 'left' in p) s.study.paused = { [p.id]: p.left }; }   // 12-22 小樣只停一個 { id, left } → 12-23 可以停好幾個
  if (!s.mem) s.mem = newMem();   // 12-18 記憶
  { const st = s.story || {}; if (st.tide && st.tide.lit && ((st.coords || {}).snow || (st.landed || {}).snow)) addDream(s, 'launch3', s.lastTick || 0); }   // 12-22 第三個夢改在燈塔紀錄修好那晚：已經修好的舊存檔補做（做過的不會重複）
  // 12-10：商店。舊存檔擁有的家具＝送的那兩件＋已經擺出來的（商店前家具免費放）
  if (!s.owned) { s.owned = { perch: 1, cupcake: 1 }; for (const f of s.room.furniture) s.owned[f.id] = Math.max(s.owned[f.id] || 0, s.room.furniture.filter(x => x.id === f.id).length); }
  // 12-10：艙房名額。舊存檔超過名額也保留，只是要先送走幾隻才能再孵
  if (s.birds && s.cabin === undefined) { s.cabin = CABIN_OLD; s.departed = []; }
  // 12-10：還沒有星球前做過「送去星球」，改成送到鳥鳥樂園（需求 C2：沒有居住地不能送去星球）
  if (s.planetBirds) { s.departed = [...(s.departed || []), ...s.planetBirds.map(b => ({ ...b, way: 'park', at: b.sentAt }))]; delete s.planetBirds; }
  // 12-10：加了實驗室。舊存檔裡來過的鳥都算已經孵出來的（每種一隻，原色）；正在房間的鳥對到名單上
  if (!s.birds) {
    s.genes = { ...START_GENES }; s.incubator = null; s.birds = []; s.recipes = {}; s.cabin = CABIN_OLD; s.departed = [];
    const born = s.createdAt || 0;
    for (const v of s.visitors) {
      if (!SPECIES[v.species]) continue;
      const b = { uid: s.nextUid++, species: v.species, colors: { ...DEFAULT_COLORS }, bornAt: born };
      s.birds.push(b); v.birdUid = b.uid;
    }
    for (const sp of Object.keys(s.seen)) if (SPECIES[sp] && !s.birds.some(b => b.species === sp)) s.birds.push({ uid: s.nextUid++, species: sp, colors: { ...DEFAULT_COLORS }, bornAt: born });
  }
  // 12-11：格子改自由擺放。舊格子換成那格的位置；沒位置的給一個；已經沒有的家具（例如試做過的船艙固定位置）、
  // 超過數量上限的就收掉，上面的鳥直接離開、地上的羽毛直接算進羽毛數
  // 12-30：艙房一間一間整理。之前的存檔名額是 12 → 當作 A-02、A-03 已經整理好
  if (!s.rooms) s.rooms = shutRooms({ rooms: [] }).slice(0, Math.max(0, Math.round((s.cabin - CABIN_START) / CABIN_STEP)));
  const count = {};   // 每間幾件
  for (const f of [...s.room.furniture]) {
    const F = FURNITURE[f.id];
    if (F && f.x === undefined) { const p = SUGGEST[f.slot] && (f.slot[0] === 'w') === (F.place === 'wall') ? { x: SUGGEST[f.slot][0], y: SUGGEST[f.slot][1] } : suggestPos(s, F.place); f.x = p.x; f.y = p.y; }
    delete f.slot;
    if (f.r && !roomOpen(s, f.r)) delete f.r;
    const ok = F && (count[furnRoom(f)] = (count[furnRoom(f)] || 0) + 1) <= ROOM_CAP;
    if (ok) continue;
    s.room.furniture = s.room.furniture.filter(x => x !== f);
    s.visitors = s.visitors.filter(v => v.furnitureUid !== f.uid);
    for (const d of s.drops.filter(d => d.furnitureUid === f.uid)) s.feathers += d.feathers;
    s.drops = s.drops.filter(d => d.furnitureUid !== f.uid);
  }
  // 12-11：GENE 試管架變成家具。舊存檔送一個；牆上還有空位就擺回原本的位置（重疊的話讀檔時會挪開），沒空位就先放在家具盒
  if (!s.story && !(s.owned.rack > 0)) {   // 12-13：新存檔（有開場劇情）不送
    s.owned.rack = 1;
    if (!(count[0] >= ROOM_CAP)) s.room.furniture.push({ uid: s.nextUid++, id: 'rack', x: 90, y: 380 });
  }
  // 12-10：圖鑑。從名單、送走的鳥、房間的家具補回來（放最後：上面的舊格式都轉好了）
  if (!s.seenColors) {
    s.seenColors = {}; s.seenFurniture = {};
    for (const b of [...s.birds, ...s.departed]) addSeenColor(s, b, b.bornAt || 0);
    for (const f of s.room.furniture) if (!(f.id in s.seenFurniture)) s.seenFurniture[f.id] = s.createdAt || 0;
  }
  // 12-14：圖鑑研究資料。舊存檔（沒有 research）當作全部看過的鳥都研究完
  if (s.boostUntil === undefined) s.boostUntil = s.birds.length + (s.departed || []).length > 1 ? 0 : null;   // 12-16：舊存檔已經孵過第二隻 → 不給
  if (!s.station) s.station = { stash: 0, acc: 0, lastAt: s.lastTick || 0, auto: false };   // 12-14：第 10 段太空站
  if (!s.pods) { s.pods = Array.from({ length: POD_START }, (_, i) => ({ id: i + 1, trip: null }));   // 12-15：運輸艙；之前就在路上的鳥，算坐在第 1 艘
    const go = s.birds.filter(b => b.move); if (go.length) { s.pods[0].trip = { to: go[0].move.to, birds: go.map(b => b.uid), arriveAt: Math.max(...go.map(b => b.move.arriveAt)) }; for (const b of go) b.move.pod = 1; } }
  if (!s.favFound) s.favFound = {};
  if (!s.research) { s.research = {}; for (const id in s.seen) s.research[id] = RESEARCH_FULL; }
  // 12-11：配方改了（冠羽＋蜜桃、冠羽＋翠羽變成牡丹，太陽改暖芽＋暖芽）。試過的結果跟現在配方不一樣的就拿掉，讓玩家重新試出來
  for (const k of Object.keys(s.recipes || {})) if ((RECIPES[k] || 'fail') !== s.recipes[k]) delete s.recipes[k];
  // 12-13：開場劇情。舊存檔當作走完了，系統全開、設計圖全有
  if (s.story && s.story.step === 'food') s.story.step = 'seat';   // 12-15：放飼料教學改成「把鳥放到棚架上」
  // 12-19 種植改成自己的開關：研究已經開、又沒記過種植（plant 沒有這一項）的舊存檔照舊能種。新的研究開放時會記 plant: 0（openStudy）
  if (s.open && s.open.study && !('plant' in s.open)) s.open.plant = 1;
  if (s.open && s.departed && s.departed.length) s.open.post = 1;   // 12-19 送走改成見過郵差才開：已經送過鳥的舊存檔照舊
  if (!s.story) { s.story = { step: 'free', bird: 1 }; s.open = Object.fromEntries(OPEN_KEYS.map(k => [k, 1])); s.blueprints = Object.fromEntries(Object.keys(FURNITURE).map(k => [k, 1])); }
  // 12-28 鳥分成「留在房間」（b.stay）和自由的：原本坐在房間家具上的＝留在房間；坐在外面的、自己跑出來的都是自由的。站的位置留著，其他的 settle 會補
  if (!s.lands) {
    s.lands = {}; delete s.nextCheck;
    const t = s.lastTick || 0, o = s.outdoor || (s.outdoor = { visitors: [] }); delete o.nextCheck; delete o.calledIn;
    for (const v of s.visitors) { const b = v.seat && s.birds.find(x => x.uid === v.birdUid); if (b) b.stay = 1; }
    const keep = list => list.filter(v => v.seat).map(({ seat, leaveAt, ...v }) => ({ ...v, moveAt: t + ROAM.hold }));
    s.visitors = keep(s.visitors); o.visitors = keep(o.visitors);
    for (const x of [...s.room.furniture, ...((s.repair || {}).slots || []).filter(Boolean)]) { delete x.acc; delete x.sacc; }
  }
  return { ok: true, state: s };
}

// ---------- 第 10 段：太空站（新手劇情.md 36～38、需求 C5、C7）----------
// 鳥住哪裡：b.loc＝'station' 住太空站，沒有＝太空船；b.move＝{ to, arriveAt } 在路上（小機器人運送）
export const STATION_CAP = 25;
export const STATION_HOME = 'jungle';            // 太空站在叢林星
export const MOVE_NEAR = 1 * MIN, MOVE_FAR = 10 * MIN;   // 太空船停在叢林星＝近；在別處、航行中＝遠（之後有更多星球再照距離算）
export const STATION_RATE = 12 * MIN;            // 住太空站的鳥，每隻每 12 分鐘掉一根羽毛（12-24 五倍，原本 60 分鐘）給小機器人撿（12-15 分配制：太空站沒家具，比房間慢）
export const STASH_MAX = 300;                    // 小機器人最多幫你收著幾根
// 12-15 運輸艙（獨立系統，太空船、太空站都能叫）：一開始 1 艘、一艘坐 5 隻。出發時就定好要飛多久，之後太空船移動也不變。
// 使用中（在路上，或停在太空船等玩家接鳥）不能再叫同一艘。在運輸艙裡的鳥不吃飼料、不掉羽毛。
// 到太空站：小機器人接走，直接住下。到太空船：停在運輸艙（b.loc＝'pod'），玩家點了才上船。
export const POD_SEATS = 5, POD_START = 1;
export const birdLoc = b => b.move ? 'moving' : b.loc === 'pod' ? 'pod' : (b.loc === 'station' ? 'station' : 'ship');
const headedTo = b => b.move ? b.move.to : birdLoc(b) === 'pod' ? 'ship' : birdLoc(b);
export const freePod = s => s.pods.find(p => !p.trip);
export const podRoom = (s, to) => to === 'station' ? STATION_CAP - stationCount(s) : s.cabin - shipCount(s);   // 目的地還有幾個位子
export const shipCount = s => s.birds.filter(b => headedTo(b) === 'ship').length;          // 艙房名額：在船上＋正在回船上的
export const stationCount = s => s.birds.filter(b => headedTo(b) === 'station').length;    // 太空站名額：住著＋正在過去的
export const moveTime = s => s.docked === STATION_HOME ? MOVE_NEAR : MOVE_FAR;
// 叫一艘運輸艙載鳥（1～5 隻，要從同一邊出發）
export function sendPod(s, uids, to, now) {
  catchUp(s, now); simulateStation(s, now);
  if (!s.open.station) return { ok: false, reason: '太空站還沒開放喔' };
  const from = to === 'station' ? 'ship' : 'station', birds = [...new Set(uids)].map(u => s.birds.find(x => x.uid === u));
  if (!birds.length) return { ok: false, reason: '先選要送的鳥鳥喔' };
  if (birds.length > POD_SEATS) return { ok: false, reason: '運輸艙一次載 ' + POD_SEATS + ' 隻喔' };
  for (const b of birds) {
    if (!b) return { ok: false, reason: '找不到這隻鳥耶' };
    const at = birdLoc(b);
    if (at === 'moving') return { ok: false, reason: '牠還在路上喔' };
    if (at === 'pod') return { ok: false, reason: '牠在運輸艙裡，先接牠上船吧' };
    if (at !== from) return { ok: false, reason: to === 'station' ? '牠已經住在太空站囉' : '牠已經在船上囉' };
  }
  if (birds.length > podRoom(s, to)) return { ok: false, reason: to === 'station' ? '太空站住滿了耶（' + STATION_CAP + ' 隻）' : '艙房住滿了耶' };
  const pod = freePod(s); if (!pod) return { ok: false, reason: '運輸艙還沒回來喔' };
  const arriveAt = now + moveTime(s);
  pod.trip = { to, birds: birds.map(b => b.uid), departAt: now, arriveAt };   // departAt：畫進度條用
  for (const b of birds) { b.move = { to, arriveAt, pod: pod.id }; delete b.stay; }   // 在房間、在外面的直接叫走；回來時是自由的
  settle(s, now);
  return { ok: true, arriveAt, pod: pod.id };
}
export const moveBird = (s, birdUid, to, now) => sendPod(s, [birdUid], to, now);   // 只送一隻
// 運輸艙停在太空船：點一隻，牠就上船；全部上船後運輸艙空出來
export function boardBird(s, birdUid) {
  const b = s.birds.find(x => x.uid === birdUid);
  if (!b || birdLoc(b) !== 'pod') return { ok: false, reason: '牠不在運輸艙裡喔' };
  if (s.lastTick) catchUp(s, s.lastTick);
  delete b.loc; settle(s, s.lastTick);
  for (const p of s.pods) if (p.trip) { p.trip.birds = p.trip.birds.filter(u => u !== birdUid); if (!p.trip.birds.length) p.trip = null; }
  return { ok: true };
}
// 住太空站的鳥一小時掉幾根：基本＋羽毛蓬的（冰晶果孵的，12-31）
export function stationRate(s) {
  const L = s.birds.filter(b => birdLoc(b) === 'station'), fluff = L.filter(b => b.fluff).length;
  const rows = [['live', L.length, L.length * HOUR / STATION_RATE], ['fluff', fluff, fluff * SEAT.fluffPlus]].filter(r => r[1]).map(([k, n, plus]) => ({ k, n, plus }));
  return { total: rows.reduce((a, r) => a + r.plus, 0), rows };
}
// 時間往前走：到了的鳥住下來；住太空站的鳥掉羽毛（依時間分段算，中途到的鳥從到的時候開始算）
export function simulateStation(s, now) {
  const st = s.station; if (!st) return [];
  const from = Math.max(st.lastAt || now, now - RULES.offlineCap), arrived = [];
  let t = from;
  const due = s.birds.filter(b => b.move && b.move.arriveAt <= now).sort((a, b) => a.move.arriveAt - b.move.arriveAt);
  const grow = until => { if (until <= t) return; st.acc += stationRate(s).total * (until - t) / HOUR; t = until; };
  for (const b of due) { grow(Math.max(t, b.move.arriveAt)); b.loc = b.move.to === 'ship' ? 'pod' : b.move.to; delete b.move; arrived.push(b); }
  for (const p of s.pods) if (p.trip && p.trip.arriveAt <= now && p.trip.to === 'station') p.trip = null;   // 到太空站：小機器人接走，運輸艙空出來
  for (const p of s.pods) if (p.trip) { p.trip.birds = p.trip.birds.filter(u => s.birds.some(b => b.uid === u)); if (!p.trip.birds.length) p.trip = null; }
  grow(now);
  const whole = Math.floor(st.acc);
  if (whole > 0) { st.acc -= whole; if (st.auto) s.feathers += whole; else st.stash = Math.min(STASH_MAX, st.stash + whole);
    st.sacc = (st.sacc || 0) + whole * SEED_FROM.station; const sd = Math.floor(st.sacc + 1e-9);   // 12-17 種子：太空站的鳥偶爾撿到
    if (sd > 0) { st.sacc -= sd; if (st.auto) addSeeds(s, seedOf(STATION_HOME), sd); else st.seedStash = (st.seedStash || 0) + sd; } }
  st.lastAt = now;
  return arrived;
}
export function collectStash(s, now) {
  simulateStation(s, now);
  const n = s.station.stash, sd = s.station.seedStash || 0; if (!n && !sd) return { ok: false, reason: '還沒撿到羽毛喔' };
  s.feathers += n; s.station.stash = 0; addSeeds(s, seedOf(STATION_HOME), sd); s.station.seedStash = 0;
  return { ok: true, feathers: n, seeds: sd };
}

// ---------- 小工具 ----------
const uid = s => s.nextUid++;
function log(s, at, text) { s.log.push({ at, text }); if (s.log.length > RULES.logSize) s.log.shift(); }
export function activeFoods(s, t) { return s.room.foods.filter(f => f.placedAt <= t && t < f.placedAt + FOODS[f.id].lasts); }
const spotsOf = id => FURNITURE[id].spots ?? 1;
// ---------- 鳥現在站哪裡（12-28 使用者：鳥會在不同家具、地上飛來飛去，優先去喜歡的家具；玩家也可以指定，過一陣子可能飛走換地方）----------
// 只管樣子，掉多少東西不看這裡（placeRates 看整個地方）。visitor＝{ uid, birdUid, species, at, spot, gx, gy, moveAt }：
//   房間 at＝furnitureUid（家具 uid），戶外 at＝slot（第幾塊空地）；在地上＝null／-1，gx、gy＝地上哪裡（0～1，畫面自己換算）
export const ROAM = { min: 45 * 1000, max: 150 * 1000, hold: 3 * MIN, ground: .22, fav: .75, pal: .6, same: .5 };   // same＝留在同一間的機率（12-30）； 一個地方待多久（喜歡的家具 ×2）、玩家放的待多久、去地上的機率、選喜歡的家具的機率、愛情鳥找同伴的機率
const KEY = { room: 'furnitureUid', out: 'slot' }, NOWHERE = { room: null, out: -1 };
const visitorsOf = (s, where) => where === 'room' ? s.visitors : outOf(s).visitors;
const setVisitors = (s, where, list) => { if (where === 'room') s.visitors = list; else outOf(s).visitors = list; };
const itemsOf = (s, where) => where === 'room' ? s.room.furniture.map(f => ({ at: f.uid, id: f.id, r: furnRoom(f) })) : s.docked ? filled(landOf(s, s.docked)).map(i => ({ at: i, id: landOf(s, s.docked).slots[i].id })) : [];
// 這個地方空著、牠站得上去的位子
export function openSpots(s, where, species) {
  const K = KEY[where], used = new Set(visitorsOf(s, where).map(v => v[K] + ':' + v.spot)), out = [];
  for (const { at, id, r } of itemsOf(s, where)) for (let i = 0; i < spotsOf(id); i++) if (!used.has(at + ':' + i) && canStand(species, id, i)) out.push({ at, id, spot: i, ...(r ? { r } : {}) });
  return out;
}
const stand = (s, where, b, p, t, stay) => ({ uid: uid(s), birdUid: b.uid, species: b.species, [KEY[where]]: p.at, spot: p.spot, ...(p.gx != null ? { gx: p.gx, gy: p.gy } : {}), ...(p.r ? { r: p.r } : {}), arrivedAt: t, moveAt: t + stay });
// 地上找一個離別的鳥遠一點的地方
function groundSpot(s, where, from) {
  const rs = where === 'room' ? openRooms(s) : [0], r = rs.length < 2 ? 0 : from && nextRandom(s) < ROAM.same ? visitRoom(s, from) : rs[Math.floor(nextRandom(s) * rs.length)];   // 哪一間的地上
  const K = KEY[where], others = visitorsOf(s, where).filter(v => v[K] === NOWHERE[where] && (v.r || 0) === r); let best = null;
  for (let i = 0; i < 6; i++) { const gx = nextRandom(s), gy = nextRandom(s), d = others.reduce((m, v) => Math.min(m, Math.hypot(v.gx - gx, (v.gy - gy) * .3)), 9); if (!best || d > best.d) best = { gx, gy, d }; }
  return { at: NOWHERE[where], spot: 0, gx: best.gx, gy: best.gy, r };
}
function pickSpot(s, where, b, from) {
  const K = KEY[where], free = openSpots(s, where, b.species).filter(p => !from || p.at !== from[K]);   // 換地方＝換一件家具
  if (!free.length || nextRandom(s) < ROAM.ground) return groundSpot(s, where, from);
  const pal = LOVEBIRDS.includes(b.species) ? free.filter(p => visitorsOf(s, where).some(v => v.birdUid !== b.uid && v[K] === p.at && LOVEBIRDS.includes(v.species))) : [];   // 愛情鳥：去有同類的家具
  const fav = free.filter(p => likesFurn(b.species, p.id));
  let pool = pal.length && nextRandom(s) < ROAM.pal ? pal : fav.length && nextRandom(s) < ROAM.fav ? fav : free;
  if (where === 'room' && from && s.rooms.length) { const r = visitRoom(s, from), near = pool.filter(p => (p.r || 0) === r); if (near.length && near.length < pool.length && nextRandom(s) < ROAM.same) pool = near; }   // 有好幾間：一半機會留在同一間
  return pool[Math.floor(nextRandom(s) * pool.length)];
}
function goPick(s, where, b, t, from) { const { r, ...q } = pickSpot(s, where, b, from), p = q.id ? q : { ...q, r }; return stand(s, where, b, p, t, randInt(s, ROAM.min, ROAM.max) * (p.id && likesFurn(b.species, p.id) ? 2 : 1)); }   // 喜歡的家具待久一倍
// 每隻鳥都站好：該在這裡的補上、不該在的拿掉、待夠久的換一個地方（一次一隻，不會全部一起飛）
export function settle(s, t) {
  const roam = !s.story || s.story.step === 'free';   // 開場照劇情走，鳥不亂飛
  const place = new Map(s.birds.map(b => [b.uid, birdPlace(s, b)]));
  for (const where of ['room', 'out']) {
    const K = KEY[where], ids = new Map(itemsOf(s, where).map(x => [x.at, x.id])), seen = new Set();
    setVisitors(s, where, visitorsOf(s, where).filter(v => {
      const ok = place.get(v.birdUid) === where && !seen.has(v.birdUid) && (v[K] === NOWHERE[where] || (ids.has(v[K]) && v.spot < spotsOf(ids.get(v[K])))); if (ok) seen.add(v.birdUid); return ok; }));
    for (const b of s.birds) if (place.get(b.uid) === where && !seen.has(b.uid)) visitorsOf(s, where).push(goPick(s, where, b, t));
    const v = roam && visitorsOf(s, where).filter(x => !(x.moveAt > t)).sort((p, q) => (p.moveAt || 0) - (q.moveAt || 0))[0]; if (!v) continue;
    const b = s.birds.find(x => x.uid === v.birdUid), list = visitorsOf(s, where);
    list[list.indexOf(v)] = goPick(s, where, b, t, v);
  }
}
// 指定站哪裡（at＝null／-1 是地上，p 給 gx、gy）；原本站在那裡的鳥換個地方
function putOn(s, where, birdUid, at, spot, t, p = {}, stay = ROAM.hold) {
  const K = KEY[where], b = s.birds.find(x => x.uid === birdUid), old = at === NOWHERE[where] ? null : visitorsOf(s, where).find(v => v[K] === at && v.spot === spot);
  if (old && old.birdUid === birdUid) { old.moveAt = Math.max(old.moveAt || 0, t + stay); return; }
  setVisitors(s, where, visitorsOf(s, where).filter(v => v.birdUid !== birdUid && v !== old));
  visitorsOf(s, where).push(stand(s, where, b, { at, spot, ...p }, t, stay + randInt(s, 0, MIN)));
  if (old) { const o = s.birds.find(x => x.uid === old.birdUid); visitorsOf(s, where).push(goPick(s, where, o, t)); }
}
// 劇情要用到這隻鳥：先別亂跑（ms＝多久）；給 gx、gy 就請牠到地上那裡
export function holdBird(s, birdUid, now, ms, p) {
  for (const where of ['room', 'out']) { const v = visitorsOf(s, where).find(x => x.birdUid === birdUid); if (!v) continue;
    if (p) putOn(s, where, birdUid, NOWHERE[where], 0, now, p, ms); else v.moveAt = Math.max(v.moveAt || 0, now + ms);
    return visitorsOf(s, where).find(x => x.birdUid === birdUid); }
  return null;
}
// 12-24 第二輪 bug 1：劇情要講到剛孵出來的鳥 → 請牠站到房間的位子上（棚架優先）；已經在家具上、不在房間、沒位子就不動
export function hopIn(s, birdUid, now, r = 0) {   // r＝玩家正在看的那一間
  const b = s.birds.find(x => x.uid === birdUid); if (!b || birdPlace(s, b) !== 'room') return { ok: false };
  settle(s, now);
  if (s.visitors.some(v => v.birdUid === birdUid && v.furnitureUid != null && visitRoom(s, v) === r)) return { ok: true, already: true };
  const p = openSpots(s, 'room', b.species).filter(p => (p.r || 0) === r).sort((p, q) => (q.id === 'perch') - (p.id === 'perch'))[0];
  if (!p) return { ok: false };
  putOn(s, 'room', birdUid, p.at, p.spot, now);
  return { ok: true };
}
export const totalSpots = s => s.room.furniture.reduce((n, f) => n + (FURNITURE[f.id].spots ?? 1), 0);

// ---------- 掉落（12-28 使用者重訂：看整個地方有幾隻鳥、有沒有牠喜歡的家具和食物）----------
// 房間的鳥掉羽毛、外面的鳥帶回特產；站在地上的也算。這個地方有牠喜歡的家具類型，就當作牠在喜歡的家具上；★★ 以上 ×2
// 食物只有房間算。地上最多放 8 小時的份量，點了才收
export const SEAT = { perHour: 15, favPlus: 5, foodPlus: 5, fluffPlus: 5, trayMax: 8 * HOUR };   // 12-24 使用者：五倍（原本 3／+1／+1）
const ROOM_STACK = 10, OUT_STACK = 5;   // 掉的東西輪流堆在每件家具旁：一件堆幾個再換下一件
export const stayOf = (s, birdUid) => !!(s.birds.find(b => b.uid === birdUid) || {}).stay;   // 玩家留在房間的
export const seatOf = (s, birdUid) => stayOf(s, birdUid) ? s.visitors.find(v => v.birdUid === birdUid) : undefined;
// 一個地方現在的速度：{ total, rows（照加成種類列，都是整數、0 的不列）, birds }；planet＝算哪顆星球的戶外
export function placeRates(s, where, food = null, planet = s.docked) {
  const room = where === 'room', B = room ? SEAT : OUT_SEAT, birds = s.birds.filter(b => birdPlace(s, b, planet) === where);
  const ids = room ? s.room.furniture.map(f => f.id) : planet ? landOf(s, planet).slots.filter(Boolean).map(x => x.id) : [];
  const fav = birds.filter(b => ids.some(id => likesFurn(b.species, id))), fed = room ? birds.filter(b => likesFood(b.species, food)) : [], fluff = room ? birds.filter(b => b.fluff) : [];   // fluff＝冰晶果孵的，羽毛又厚又蓬（只加羽毛，外面帶特產不加）
  const one = b => B.perHour + (fav.includes(b) ? B.favPlus : 0) + (fed.includes(b) ? SEAT.foodPlus : 0) + (fluff.includes(b) ? SEAT.fluffPlus : 0), rare = birds.filter(b => SPECIES[b.species].stars > 1);
  const rows = [['seat', birds.length, birds.length * B.perHour], ['fav', fav.length, fav.length * B.favPlus], ['food', fed.length, fed.length * SEAT.foodPlus], ['fluff', fluff.length, fluff.length * SEAT.fluffPlus],
    ['rare', rare.length, rare.reduce((a, b) => a + one(b) * (RULES.rareMultiplier - 1), 0)]].filter(r => r[1]).map(([k, n, plus]) => ({ k, n, plus }));
  return { total: rows.reduce((a, r) => a + r.plus, 0), rows, birds };
}
export const placeCap = perHour => Math.round(perHour * SEAT.trayMax / HOUR);   // 地上最多放幾個
// 過了 ms，這個地方多掉幾個（box 記零頭；分段算和一次算結果一樣，1e-9＝小數誤差不會差一個）
function growPlace(box, perHour, have, ms) {
  const cap = placeCap(perHour); if (!perHour) return 0;
  if (have >= cap) { box.acc = 0; return 0; }
  box.acc = (box.acc || 0) + perHour * ms / HOUR;
  const n = Math.min(Math.floor(box.acc + 1e-9), cap - have);
  box.acc = have + n >= cap ? 0 : box.acc - n;
  return n;
}
function spread(box, n, size, keys, put) {
  while (n > 0) { const turn = box.turn || 0, k = Math.min(n, size - turn % size); put(keys[Math.floor(turn / size) % keys.length], k); box.turn = turn + k; n -= k; }
}
// t 這一刻盤子上的食物（一次只有一種；沒放＝null，等於滋養丸）
export function foodAt(s, t) { const f = activeFoods(s, t).at(-1); return f ? f.id : null; }
export const trayOf = (s, fuid) => s.drops.filter(d => d.furnitureUid === fuid).reduce((a, d) => a + d.feathers, 0);
export const feathersOut = s => s.drops.reduce((a, d) => a + d.feathers, 0);   // 房間地上有幾根
// 房間的鳥在 [a, b) 掉羽毛（誰在房間、有什麼家具只有玩家操作時會變，操作前都先補算）；食物吃完、飛到星球的那一刻切開來算
function grow(s, a, b) {
  if (!(b > a)) return;
  const cuts = [a, b], cut = x => { if (x > a && x < b) cuts.push(x); };
  for (const f of s.room.foods) { cut(f.placedAt); cut(f.placedAt + FOODS[f.id].lasts); }
  if (s.travel) cut(s.travel.arriveAt);
  cuts.sort((p, q) => p - q);
  for (let i = 0; i < cuts.length - 1; i++) growSeg(s, cuts[i], cuts[i + 1], foodAt(s, cuts[i]));
}
function growSeg(s, a, b, food) {
  const n = growPlace(s.room, placeRates(s, 'room', food, hereAt(s, a)).total, feathersOut(s), b - a);
  const by = s.room.furniture.filter(f => spotsOf(f.id)).map(f => f.uid);
  spread(s.room, n, ROOM_STACK, by.length ? by : [null], (at, k) => {
    let d = s.drops.find(x => x.furnitureUid === at); if (!d) s.drops.push(d = { uid: uid(s), furnitureUid: at, spot: 0, feathers: 0, at: b });
    d.feathers += k; d.at = b;
  });
}
// 玩家把鳥放到房間的家具上：牠就留在房間（之後自己換家具，不會跑出去），直到玩家放牠自由；原本站在這裡的鳥換個地方
export function seatBird(s, birdUid, furnitureUid, spot, now) {
  catchUp(s, now);
  const b = s.birds.find(x => x.uid === birdUid), f = s.room.furniture.find(x => x.uid === furnitureUid);
  if (!b) return { ok: false, reason: '找不到這隻鳥耶' };
  if (!f || !(spot >= 0 && spot < spotsOf(f.id))) return { ok: false, reason: '這裡沒位子了耶' };
  if (birdLoc(b) !== 'ship') return { ok: false, reason: '牠不在船上喔' };
  if (!canStand(b.species, f.id, spot)) return { ok: false, reason: '位子太小，牠站不上去啦' };
  b.stay = 1; settle(s, now);
  putOn(s, 'room', birdUid, f.uid, spot, now);
  return { ok: true };
}
// 放牠自由：停在星球上就會自己跑出去玩
export function freeBird(s, birdUid, now) {
  catchUp(s, now);
  const b = s.birds.find(x => x.uid === birdUid); if (!b || !b.stay) return { ok: false, reason: '牠本來就是自由的喔' };
  delete b.stay; settle(s, now);
  return { ok: true, out: birdPlace(s, b) === 'out' };
}

// ---------- 時間往前走 ----------
export function simulate(s, now) {
  if (!(now > s.lastTick)) return s;                 // 時鐘往回調：不動
  grow(s, Math.max(s.lastTick, now - RULES.offlineCap), now);
  s.lastTick = now;
  settle(s, now);
  return s;
}
export function catchUp(s, now) { simulate(s, now); simulatePlanet(s, now); }   // 房間和戶外一起補算（誰在哪裡要變之前）

// ---------- 玩家操作（都先把時間補到現在） ----------
// pos＝{ x, y, flip }（畫面先檢查過不會重疊）；不給就放在預設的位置
export function placeFurniture(s, id, now, pos) {
  if (!FURNITURE[id]) return { ok: false, reason: '沒有這件家具耶' };
  const place = FURNITURE[id].place;
  const r = (pos && pos.r) || 0; if (!roomOpen(s, r)) return { ok: false, reason: '這間還沒整理好喔' };
  if (placedCount(s, null, r) >= ROOM_CAP) return { ok: false, reason: '房間放滿囉' };
  if (spareFurniture(s, id) <= 0) return { ok: false, reason: '沒有多的' + FURNITURE[id].name + '了，去設計室印吧' };
  catchUp(s, now);
  const p = pos && Number.isFinite(pos.x) && Number.isFinite(pos.y) ? pos : suggestPos(s, place, r);   // 沒給位置（或給錯）就用建議位置
  const f = { uid: uid(s), id, x: p.x, y: p.y };
  if (p.flip) f.flip = true; if (r) f.r = r;
  s.room.furniture.push(f);
  if (!(id in s.seenFurniture)) s.seenFurniture[id] = now;
  return { ok: true, uid: f.uid };
}

// 商店（12-10）：買家具（放進背包，到房間「擺設」再放）
// ---------- 研究室（12-17 使用者定案，doc/系統/道具類別與研究室.md）----------
// 用基因和食物研究出家具設計圖，再到設計室用羽毛印。規劃看「類別」不看名字：材料分基因、食物兩類。
// need＝答案（材料 → 份數）。家具：拿到損毀的設計圖（PLANS）、遇到那顆星球的生物，才能研究；每件都要那顆星球的基因（試管架例外，第一張拿來教的）
// 觀測紀錄（record）：gate＝哪個開放後才有資料
export const STUDY = {
  rack:    { need: { green: 2, peach: 1 }, time: 30 * MIN },
  swing:   { need: { peach: 1, warm: 1 }, time: 60 * MIN },
  ladder:  { need: { green: 2, warm: 1 }, time: 60 * MIN },
  cupcake: { need: { crest: 1, warm: 1, seed: 1 }, time: 90 * MIN },
  bath:    { need: { warm: 1, jungle: 2 }, time: 2 * HOUR },
  // 12-31 潮汐星、雪晶星、月塵星的家具（原本一降落就給修好的）
  driftwood: { need: { glow: 1, green: 1 }, time: 60 * MIN },
  netbridge: { need: { glow: 1, crest: 2 }, time: 60 * MIN },
  seaball:   { need: { glow: 1, peach: 1, millet: 1 }, time: 90 * MIN },
  coconut:   { need: { glow: 1, green: 1, tide: 2 }, time: 2 * HOUR },
  hammock:   { need: { glow: 1, peach: 2, tide: 1 }, time: 2 * HOUR },
  chime:     { need: { frost: 1, crest: 1 }, time: 60 * MIN },
  pinestand: { need: { frost: 1, green: 2 }, time: 60 * MIN },
  cabin:     { need: { frost: 1, warm: 1, crest: 1 }, time: 90 * MIN },
  pinebox:   { need: { frost: 1, green: 1, carrot: 1 }, time: 90 * MIN },
  sled:      { need: { frost: 1, peach: 1, snow: 2 }, time: 2 * HOUR },
  cactus:    { need: { moon: 1, green: 1 }, time: 60 * MIN },
  glassdome: { need: { moon: 1, glow: 1, crest: 1 }, time: 90 * MIN },
  starladder: { need: { moon: 1, crest: 1, dune: 1 }, time: 90 * MIN },
  moonswing: { need: { moon: 1, peach: 1, dune: 2 }, time: 2 * HOUR },
  puffbasket: { need: { moon: 1, frost: 1, peach: 1 }, time: 2 * HOUR },
  // 12-19 不是家具：太空站的觀測紀錄（記著下一個目的地）。修好＝拿到那顆星球的座標（record）
  obsTide: { need: { green: 1, warm: 1, jungle: 1 }, time: 20 * MIN, gate: 'obs', record: 'tide', name: '觀測紀錄' },
  obsSnow: { need: { crest: 1, peach: 1, tide: 1 }, time: 30 * MIN, gate: 'obs2', record: 'snow', name: '燈塔的觀測紀錄' },
  obsFour: { need: { green: 1, crest: 1, snow: 1 }, time: 40 * MIN, gate: 'obs3', record: 'four', name: '小木屋的觀測紀錄' },
  obsRoute: { need: { jungle: 1, tide: 1, snow: 1 }, time: 60 * MIN, gate: 'route', record: 'dune', name: '雨燕號的航線殘片' },   // 12-19 月塵星：船上被刪掉的航線，跟小木屋的半個座標拼起來   // 12-19 雪晶星小木屋：修好只有第四顆星球的一半座標（還去不了）   // 12-19 潮汐星燈塔裡的
};
// 12-22 使用者：No.3 的夢（星星被拉成線＝跳躍）改在燈塔的觀測紀錄修好那晚，不用先送走鳥（AI 玩家試玩兩人都沒送鳥，「歸巢」停在 2/3）
export const RECORD_DREAM = { obsSnow: 'launch3' };
export const studyName = id => STUDY[id].name || FURNITURE[id].name;
const studyDone = (s, id) => STUDY[id].record ? recordDone(s, STUDY[id].record) : hasBlueprint(s, id);
// 研究完過任何一張家具設計圖了沒（12-19 種植的開放條件）
export const studiedAny = s => Object.keys(STUDY).some(id => !STUDY[id].record && hasBlueprint(s, id) && !!s.study.known[id]);   // known＝真的在研究機研究過（舊存檔送的設計圖不算）
export const STUDY_SLOTS = 4;
export const STUDY_FAIL_FREE = true;   // 12-22 使用者（AI 玩家試玩：猜錯吃掉稀有材料）：研究猜錯不扣材料
export const matKind = k => GENES[k] ? 'gene' : 'food';
export const matName = k => GENES[k] ? GENES[k].name : FOODS[k] ? FOODS[k].name : PLANETS[k] ? PLANETS[k].goods : k;
export const matFrom = k => GENES[k] ? GENES[k].from : PLANETS[k] ? PLANETS[k].name : null;   // 沒有＝泰拉星／船上
export function matCount(s, k) {   // -1＝用不完
  if (GENES[k]) return s.genes[k] ?? 0;
  if (isBasicFood(k)) return -1;
  return s.goods[k] || 0;
}
// 狀態：none 沒有資料／wait 有損毀的設計圖，可是還沒遇到那顆星球的生物（12-31：基因只有牠會給，先研究會把月塵用掉、卡關）／open 資料損毀（可以研究）／busy 研究中／paused 暫停中（12-23：換研究別的時先停著，自己按繼續）／done 研究完成
export function studyStatus(s, id) {
  if (studyDone(s, id)) return 'done';
  if (s.study.cur && s.study.cur.id === id) return 'busy';
  if (s.study.paused && s.study.paused[id] != null) return 'paused';
  if (STUDY[id].record) return isOpen(s, STUDY[id].gate) ? 'open' : 'none';
  return !hasPlan(s, id) ? 'none' : alienMet(s, planPlanet(id)) ? 'open' : 'wait';
}
// 12-23 使用者：每一種研究都能暫停、換研究別的（12-22 原本只讓觀測紀錄插隊，「有點怪」）。
// study.paused＝{ 家具或紀錄 id: 還剩多久 }，可以停好幾個；做完一個不會自己接，要點暫停中的那個按「繼續研究」（材料已經扣過，不用再放）
const pauseCur = (s, now) => { const c = s.study.cur; if (!c) return null; (s.study.paused = s.study.paused || {})[c.id] = Math.max(0, c.until - now); s.study.cur = null; return c.id; };
export function resumeStudy(s, id, now) {
  studyUpdate(s, now);
  if (studyStatus(s, id) !== 'paused') return { ok: false, reason: '這件沒有暫停喔' };
  const left = s.study.paused[id];
  delete s.study.paused[id];
  const paused = pauseCur(s, now);
  if (!Object.keys(s.study.paused).length) delete s.study.paused;
  s.study.cur = { id, until: now + left };
  return { ok: true, until: s.study.cur.until, paused };
}
// 難的（3 種以上材料）才給提示：答案裡不是泰拉星的材料來自哪裡
export function studyHint(id) {
  const need = STUDY[id].need, keys = Object.keys(need);
  if (keys.length < 3) return '';
  const list = keys.map(matFrom).filter(Boolean), from = [...new Set(list)];
  return '有' + '零一兩三四'[list.length] + '種材料來自' + from.join('、');   // 12-31 同一顆星球給兩種的（基因＋特產）也數得對
}
// 研究時間到了 → 拿到設計圖。回傳研究完成的家具 id（沒有就 null）
export function studyUpdate(s, now) {
  const c = s.study.cur;
  if (!c || now < c.until) return null;
  if (STUDY[c.id].record) storyOf(s, 'coords')[STUDY[c.id].record] = 1; else s.blueprints[c.id] = 1;
  if (RECORD_DREAM[c.id]) addDream(s, RECORD_DREAM[c.id], now);
  s.study.cur = null;   // 暫停中的不會自己接著研究（12-23 使用者：要自己按繼續）
  return c.id;
}
// mats＝放進去的材料（陣列，每格一份，最多 4 格）。失敗：材料不扣（12-22 使用者），放對的那種在黑影上亮起來；同一組第一次失敗給一點羽毛
export function startStudy(s, id, mats, now) {
  studyUpdate(s, now);
  if (!STUDY[id]) return { ok: false, reason: '沒有這件家具的資料耶' };
  const st = studyStatus(s, id);
  if (st === 'none') return { ok: false, reason: '還沒有資料耶' };
  if (st === 'wait') return { ok: false, reason: '還要先找到' + PLANETS[planPlanet(id)].name + '的外星動物' };
  if (st === 'done') return { ok: false, reason: '已經研究好囉' };
  if (st === 'busy') return { ok: false, reason: '正在研究這件喔' };
  if (st === 'paused') return { ok: false, reason: '按「繼續研究」就好喔' };
  if (!mats.length || mats.length > STUDY_SLOTS) return { ok: false, reason: '材料要放 1～' + STUDY_SLOTS + ' 份喔' };
  const put = {};
  for (const k of mats) put[k] = (put[k] || 0) + 1;
  for (const [k, n] of Object.entries(put)) { const have = matCount(s, k); if (have !== -1 && have < n) return { ok: false, reason: matName(k) + '不夠耶' }; }
  const need = STUDY[id].need, known = s.study.known[id] = s.study.known[id] || {};
  const win = Object.keys(need).length === Object.keys(put).length && Object.entries(need).every(([k, n]) => put[k] === n);
  if (win) {
    for (const [k, n] of Object.entries(put)) { if (GENES[k] && s.genes[k] > 0) s.genes[k] -= n; else if (!GENES[k] && matCount(s, k) > 0) s.goods[k] -= n; }   // 猜對才扣（用不完的不扣）
    for (const k in need) known[k] = 1;
    const paused = pauseCur(s, now);   // 正在研究別的：先暫停，記下還剩多久
    s.study.cur = { id, until: now + STUDY[id].time };
    return { ok: true, fail: false, until: s.study.cur.until, paused };
  }
  const lit = Object.keys(put).filter(k => need[k] && !known[k]);
  for (const k of lit) known[k] = 1;
  const key = id + ':' + Object.keys(put).sort().map(k => k + '×' + put[k]).join('+');
  const feathers = s.study.tried[key] ? 0 : FAIL_FEATHERS;
  s.study.tried[key] = 1; s.feathers += feathers;
  return { ok: true, fail: true, lit, feathers };
}

// 12-31 使用者：星球的家具（from）印的時候也要付那顆星球的特產，個數＝羽毛價錢的一半。沒有 from 的（棚架、點心盤、試管架）只付羽毛
export function furnCost(id) { const f = FURNITURE[id]; return { feathers: f.price, goods: f.from ? { id: f.from, n: Math.round(f.price / 2) } : null }; }
export const canPrint = (s, id) => { const c = furnCost(id); return s.feathers >= c.feathers && (!c.goods || (s.goods[c.goods.id] || 0) >= c.goods.n); };
export function buyFurniture(s, id, now) {
  const f = FURNITURE[id];
  if (!f) return { ok: false, reason: '沒有這件家具耶' };
  if (!f.price) return { ok: false, reason: '還在準備中喔' };
  simulate(s, now);
  const cost = furnCost(id), g = cost.goods;
  if (s.feathers < cost.feathers) return { ok: false, reason: '羽毛不夠耶' };
  if (!canPrint(s, id)) return { ok: false, reason: matName(g.id) + '不夠耶' };
  s.feathers -= cost.feathers; if (g) s.goods[g.id] -= g.n;
  s.owned[id] = (s.owned[id] || 0) + 1;
  log(s, now, '買了' + f.name);
  return { ok: true };
}
// 移動、翻轉（上面的鳥跟著家具走）
export function moveFurniture(s, furnitureUid, pos) {
  const f = s.room.furniture.find(x => x.uid === furnitureUid);
  if (!f) return { ok: false, reason: '找不到這件家具耶' };
  f.x = pos.x; f.y = pos.y;
  if (pos.flip) f.flip = true; else delete f.flip;
  return { ok: true };
}

// 收起來：上面的鳥自己換地方，存著的羽毛直接收進來
export function removeFurniture(s, furnitureUid, now) {
  simulate(s, now);
  if (!s.room.furniture.some(f => f.uid === furnitureUid)) return { ok: false, reason: '找不到這件家具耶' };
  const feathers = trayOf(s, furnitureUid);
  s.feathers += feathers;
  s.drops = s.drops.filter(d => d.furnitureUid !== furnitureUid);
  s.room.furniture = s.room.furniture.filter(f => f.uid !== furnitureUid);
  settle(s, now);
  return { ok: true, feathers };
}

// 12-17 使用者：一次只放一種，可以提早換（直接換掉，不疊加）；放滋養丸＝把盤子換回滋養丸（免費、沒有加成）
export function placeFood(s, id, now) {
  const F = FOODS[id];
  if (!F) return { ok: false, reason: '沒有這種食物耶' };
  simulate(s, now);
  if (s.feathers < F.price) return { ok: false, reason: '羽毛不夠耶' };
  if (F.goods && (s.goods[id] || 0) < F.goods) return { ok: false, reason: '沒有' + F.name + '了耶' };
  s.feathers -= F.price;
  if (F.goods) s.goods[id] -= F.goods;
  s.room.foods = isBasicFood(id) ? [] : [{ uid: uid(s), id, placedAt: now }];
  return { ok: true };
}
// 12-17 掉落速度清單（道具類別與研究室.md）：照加成種類列，不照鳥列；都是整數、0 的行不顯示。where＝room／out／station
export function dropRates(s, where, t) {
  if (where === 'station') return stationRate(s);
  const food = where === 'room' ? foodAt(s, t) : null, { total, rows } = placeRates(s, where, food);
  return { total, rows, food };
}

export function collectDrop(s, dropUid, now) {
  simulate(s, now);
  const d = s.drops.find(x => x.uid === dropUid);
  if (!d) return { ok: false, reason: '羽毛已經收過囉' };
  s.drops = s.drops.filter(x => x !== d);
  s.feathers += d.feathers;
  return { ok: true, feathers: d.feathers };
}

export function collectAll(s, now) {
  simulate(s, now);
  const n = s.drops.reduce((a, d) => a + d.feathers, 0);
  s.feathers += n;
  s.drops = [];
  return { ok: true, feathers: n };
}

// ---------- 孵蛋加料（12-17 使用者定案，doc/系統/道具類別與研究室.md；12-31 四種特產各一種效果）----------
// 培育機多一格，可放可不放，一顆蛋一種。同一組基因孵出過一次（知道是什麼鳥）才能加，所以加了料的蛋不會失敗。
// 作物管花色（rare 稀有花色），特產管別的：mark＝記在鳥身上的特色（一輩子）、fast＝孵得快；兩類不重複。n＝一次放幾個（沒寫＝1）
export const HATCH_MARKS = { warm: '不怕冷', fluff: '羽毛蓬蓬', glow: '會發光' };   // 鳥身上的特色 { 欄位: 說法 }；warm 能去雪晶星、fluff 每小時多掉 SEAT.fluffPlus 根、glow 只是好看
const GOODS_DOSE = 10, FAST_DIV = 2;
export const HATCH_FX = {
  seed: null,                                             // 滋養丸：沒有特別效果
  ...Object.fromEntries(Object.values(SEEDS).map(S => [S.crop, { kind: 'rare' }])),   // 作物（種植類）都一樣
  jungle: { kind: 'mark', mark: 'warm', n: GOODS_DOSE },
  tide: { kind: 'fast', n: GOODS_DOSE },                  // 孵化時間減半（跟培養液同時有，取比較快的）
  snow: { kind: 'mark', mark: 'fluff', n: GOODS_DOSE },
  dune: { kind: 'mark', mark: 'glow', n: GOODS_DOSE },
};
export const HATCH_FOODS = Object.keys(HATCH_FX);
export const hatchDose = k => (HATCH_FX[k] && HATCH_FX[k].n) || 1;
export const birdMarks = b => Object.keys(HATCH_MARKS).filter(k => b[k]);
export const RARE_ROLLS = 3;   // 稀有花色類：抽 3 次留最稀有的
// 能不能加這種食物：ok，或 why＝unknown（這組還沒孵過）／none（沒效果）／empty（沒有了）／few（有，但不夠一次的份量）／single（只有一種花色）／other（不是這種鳥）
export function hatchFoodCheck(s, a, b, k) {
  const sp = a && b && s.recipes[recipeKey(a, b)];
  if (!sp || sp === 'fail') return { ok: false, why: 'unknown' };
  const fx = HATCH_FX[k];
  if (!fx) return { ok: false, why: 'none', species: sp };
  if (fx.kind === 'color' && fx.species !== sp) return { ok: false, why: 'other', species: sp };   // （12-19 之後沒有 color 類了，留著給之後的撿拾類）
  if (fx.kind === 'rare' && colorCount(sp) <= 1) return { ok: false, why: 'single', species: sp };
  const have = matCount(s, k); if (have === 0) return { ok: false, why: 'empty', species: sp };
  if (have > 0 && have < hatchDose(k)) return { ok: false, why: 'few', species: sp };
  return { ok: true, species: sp };
}
function rollWithFood(s, species, food) {
  const fx = food && HATCH_FX[food], rank = c => RARITY_ORDER.indexOf(colorRarity(species, c));
  if (fx && fx.kind === 'rare') { let best = rollColors(s, species); for (let i = 1; i < RARE_ROLLS; i++) { const c = rollColors(s, species); if (rank(c) > rank(best)) best = c; } return best; }
  const c = rollColors(s, species);
  if (fx && fx.kind === 'color' && fx.species === species && nextRandom(s) < fx.p) Object.assign(c, fx.set);
  return c;
}

// ---------- 實驗室操作 ----------
// 選兩個基因融合：有配方 → 開始孵蛋；沒有配方 → 失敗（第一次給一點羽毛），基因不扣
export function startIncubation(s, a, b, now, food = null) {
  simulate(s, now);
  if (s.incubator) return { ok: false, reason: '培育機裡還有蛋喔' };
  if (cabinFull(s)) return { ok: false, full: true, reason: '艙房住滿囉！' };   // 怎麼辦由畫面問（main.js askCabin）
  for (const g of [a, b]) if (!(s.genes[g] === -1 || s.genes[g] > 0)) return { ok: false, reason: '沒有這個基因耶' };
  if (a === b && s.genes[a] > 0 && s.genes[a] < 2) return { ok: false, reason: '這個基因只剩一個耶' };
  const key = recipeKey(a, b), species = RECIPES[key];
  if (PENDING_RECIPES[key]) return { ok: false, reason: '這組還在研究中，先不能孵喔' };   // 還沒畫好的鳥先不能孵（基因不扣）
  if (food && !hatchFoodCheck(s, a, b, food).ok) return { ok: false, reason: '這個放不進去耶' };
  if (!species) {
    const first = s.recipes[key] !== 'fail';
    s.recipes[key] = 'fail';
    const feathers = first ? FAIL_FEATHERS : 0;
    s.feathers += feathers;
    return { ok: true, fail: true, feathers };
  }
  for (const g of [a, b]) if (s.genes[g] > 0) s.genes[g]--;      // 星球基因用一次少一個
  const first = !s.birds.length && !s.departed.length && !storyAt(s, 'palms');   // 劇情的第一顆蛋：30 秒、固定原色
  if (!first && s.boostUntil == null) s.boostUntil = now + BOOST_TIME;   // 第二顆蛋：培養液開始計時
  const boosted = !first && now < s.boostUntil;
  s.incubator = { a, b, species, startAt: now, readyAt: now + (first ? FIRST_EGG : Math.round(SPECIES[species].hatch / Math.max(boosted ? BOOST_DIV : 1, food && HATCH_FX[food].kind === 'fast' ? FAST_DIV : 1))) };
  if (first) s.incubator.first = true;
  if (boosted) s.incubator.boost = true;
  if (food) { s.incubator.food = food; if (s.goods[food] > 0) s.goods[food] -= hatchDose(food); }   // 用不完的（滋養丸）不扣；其他放進去就用掉
  return { ok: true, fail: false, readyAt: s.incubator.readyAt, boosted };
}

export const eggReady = (s, now) => !!s.incubator && now >= s.incubator.readyAt;

// 孵化：蛋好了才能孵；孵出來的鳥加入名單（之後會到房間玩）
export function hatch(s, now) {
  simulate(s, now);
  if (!s.incubator) return { ok: false, reason: '培育機是空的喔' };
  if (now < s.incubator.readyAt) return { ok: false, reason: '還沒孵好喔' };
  const { a, b, species } = s.incubator;
  const bird = { uid: uid(s), species, colors: s.incubator.first ? { ...DEFAULT_COLORS } : rollWithFood(s, species, s.incubator.food), bornAt: now };
  const fx = s.incubator.food && HATCH_FX[s.incubator.food]; if (fx && fx.kind === 'mark') bird[fx.mark] = 1;   // 特產給的特色，跟著牠一輩子
  catchUp(s, now); s.birds.push(bird); settle(s, now);
  addSeenColor(s, bird, now);
  s.recipes[recipeKey(a, b)] = species;
  if (!(species in s.seen)) s.seen[species] = now;
  s.research[species] = (s.research[species] || 0) + 1;
  s.incubator = null;
  log(s, now, `孵出了${colorName(species, bird.colors)}${SPECIES[species].name}`);
  return { ok: true, bird };
}

// 送走（需求 C4）：找新家（宇宙郵差帶到愛鳥家庭，約一天後寄明信片回來）或鳥鳥樂園（和同伴一起生活）。
// 都不是放生、棄養；圖鑑紀錄保留。不給羽毛（避免一直孵一直送刷羽毛）。在房間的直接叫走
export const DEPART_WAYS = { home: '找新家', park: '鳥鳥樂園' };
export const POSTCARD_DELAY = 24 * HOUR;
export function sendAway(s, birdUid, way, now) {
  simulate(s, now);
  if (!DEPART_WAYS[way]) return { ok: false, reason: '沒有這種送法耶' };
  const b = s.birds.find(x => x.uid === birdUid);
  if (!b) return { ok: false, reason: '找不到這隻鳥耶' };
  if (birdLoc(b) !== 'ship') return { ok: false, reason: '先接回船上，再送走喔' };
  catchUp(s, now);
  s.birds = s.birds.filter(x => x !== b); settle(s, now);
  const d = { ...b, way, at: now };
  if (way === 'home') d.postcardAt = now + POSTCARD_DELAY;
  s.departed.push(d);
  log(s, now, way === 'home' ? `${SPECIES[b.species].name}跟著郵差去新家了` : `${SPECIES[b.species].name}到鳥鳥樂園和同伴一起生活了`);
  return { ok: true };
}
// 已經寄到的明信片（找新家的鳥，一天後）
export const postcards = (s, now) => s.departed.filter(d => d.way === 'home' && d.postcardAt <= now);
// 12-17 明信片畫面：還沒看過的；打開看過記 read（使用者：不顯示幾張在路上，什麼時候來信是驚喜）
export const newPostcards = (s, now) => postcards(s, now).filter(d => !d.read);
export function readPostcard(s, uid) {
  const d = s.departed.find(x => x.way === 'home' && x.uid === uid);
  if (!d) return { ok: false, reason: '找不到這張明信片耶' };
  d.read = true;
  return { ok: true };
}
// 明信片的內容照鳥的 uid 固定（每次打開都一樣）：postcardRand(d, k)＝第 k 個 0～1 的亂數
export function postcardRand(d, k) {
  let x = Math.imul((d.uid | 0) + 1, 374761393) + Math.imul(k + 1, 668265263) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
// 寄件的太空站：每個站有自己的配色和文字（不存在的語言，AI 翻譯）
export const PC_STATIONS = [
  { id: 'mallow', name: '棉花糖站', en: 'MARSHMALLOW STATION', script: 'bubble', scriptName: '泡泡文' },
  { id: 'mint', name: '薄荷灣站', en: 'MINT BAY STATION', script: 'wave', scriptName: '浪花文' },
  { id: 'moon', name: '月光站', en: 'MOONLIGHT STATION', script: 'moon', scriptName: '月牙文' },
  { id: 'lemon', name: '檸檬星站', en: 'LEMON STAR STATION', script: 'star', scriptName: '星芒文' },
  { id: 'berry', name: '藍莓環站', en: 'BLUEBERRY RING STATION', script: 'ring', scriptName: '環扣文' },
];
// 鳥的習性照品種資料（wiki.habit）寫，不寫跟花色有關的（藍化的黃領牡丹沒有黃圍巾）
const PC_HABIT = {
  budgie: ['牠每天對著鏡子講悄悄話，一聊就是一整個下午。', '我們吹口哨，牠就嘰嘰喳喳地回答，好像在學我們說話。'],
  tiel: ['我們吹了一首歌，牠聽幾次就學會了，冠羽還跟著豎起來。', '牠放鬆的時候，冠羽會平平地貼在頭上，看得全家都想睡午覺。'],
  love: ['牠把便條紙咬成細條，插在背後的羽毛裡帶回窩。', '牠最愛跟我們貼貼，晚上要靠著肩膀才肯睡。'],
  fischer: ['個子小小，叫聲可不小，每天早上都是牠叫我們起床。', '牠把紙條咬成一段一段，叼回小窩鋪床。'],
  masked: ['牠到處找細樹枝，一根一根叼回小窩。', '牠的白眼圈好醒目，鄰居都說牠好有型。'],
  caique: ['開心的時候，牠會把頭貼在地上往前滑，全家都笑翻了。', '牠走路一步一步像在踢正步，好神氣。'],
  bhcaique: ['玩到忘我的時候，牠會仰躺在地上，抓著玩具亂踢。', '牠跟玩具扭打了一整個下午，還是不肯休息。'],
  gcc: ['牠最愛倒掛著晃來晃去，玩累了就鑽進手心睡覺。', '牠整天黏著我們，連吃飯都要站在肩膀上。'],
  sun: ['牠的嗓門好大，一開口整個太空站都聽得到。', '牠最愛洗澡，每次都把水潑得到處都是。'],
  parrotlet: ['牠只有一點點大，卻敢跟比牠大好幾倍的鳥吵架。', '牠每天早上都要巡邏一圈，好像在檢查自己的地盤。'],
  bourke: ['天快黑的時候牠最有精神，在家裡走來走去。', '牠好安靜，常常乖乖地陪我們看書。'],
  monk: ['牠把我們給的紙條一根一根叼走，在角落蓋了一個小窩。', '牠很會說話，每天早上都在喊我們的名字。'],
  lorikeet: ['牠吃東西的時候嘰嘰喳喳講個不停，好像在說好好吃。', '我們給牠一朵花，牠用舌頭把花蜜舔得乾乾淨淨。'],
  senegal: ['牠一隻也玩得很開心，抓著小玩具翻來翻去。', '我們剝了一根小米穗，牠馬上跑過來，一顆一顆啄乾淨。'],
  meyers: ['我們把種子藏在紙盒裡，牠一顆一顆翻出來，玩了一整個下午。', '牠安安靜靜地站在肩膀上，偶爾小小聲地吹一下口哨。'],
  // 12-19 中型鳥
  grey: ['牠學會了廚房烤箱的「叮」，每次都叫得一模一樣。', '我們把核桃藏在紙盒裡，牠認真拆開，找到就得意地叫一聲。'],
  amazon: ['早上太陽一出來，牠就站在窗邊大聲唱歌。', '我們切了一盤水果，牠每一種都先咬一口，才決定要吃哪個。'],
  goffin: ['牠把小樹枝咬成短短一截，拿來挖果實裡的種子。', '我們把門上的扣環扣緊，牠歪頭看了一下，沒多久就打開了。'],
};
// 照片拍的是什麼（main.js pcScene 畫）。front、sleep、surf、hang、snug 要有那個姿勢的圖（art.js FRONT_ART、SLEEP_ART…，測試會對）
export const PC_SCENES = {
  furn: { w: 3, text: '' },   // 在喜歡的那類家具上（字照家具類型寫：在＋家具名＋FURN_TYPES.act）
  peek: { w: 2, text: '湊過來看相機' },
  fly: { w: 2, text: '在家裡飛來飛去', pose: 'fly' },   // 12-19 新鳥 5 種有飛行圖了（麥耶氏還沒有）
  view: { w: 2, text: '看窗外的星球' },
  sleep: { w: 2, text: '睡午覺', pose: 'sleep' },
  front: { w: 2, text: '盯著鏡頭看', pose: 'front' },
  surf: { w: 3, text: '在地上衝浪', pose: 'surf' },
  hang: { w: 3, text: '倒掛著玩', pose: 'hang' },
  snug: { w: 3, text: '跟新朋友貼貼', pose: 'snug' },
};
// 誰寫的、什麼語氣（背面的紙和筆跡也跟著變，main.js .pcb-*）。〔〕＝人的名字（姓、小朋友的名字）：AI 翻譯時不翻，保留外星字（使用者 12-17）
export const PC_TONES = {
  gentle: { w: 3, lines: ['船長您好：', '{bird}平安到我們家了。', '{habit}', '附上一張牠{scene}的照片。', '{end}'], sign: '{fam}家' },
  kid: { w: 2, lines: ['船長你好！', '我是{kid}，{bird}現在是我的好朋友！', '{habit}', '這張是牠{scene}，我拍的！', '我會好好照顧牠！'], sign: '{kid}' },
  elder: { w: 2, lines: ['船長啊，你好。', '{bird}來到我們家，家裡熱鬧多了。', '{habit}', '附張照片，是牠{scene}的樣子。', '有空來站上坐坐，請你喝茶。'], sign: '{fam}{elder}' },
  terse: { w: 1, lines: ['船長：', '{short}到了。', '很好。', '照片：{scene}。', '謝。'], sign: '老{fam}' },
  report: { w: 1, lines: ['【新家生活回報】', '對象：{bird}', '狀態：良好', '觀察：{habit}', '附件：牠{scene}的影像一張。'], sign: '住戶管理處' },
  excited: { w: 2, lines: ['船長！！！', '{bird}到我們家了！！', '{habit!}', '你看你看，牠{scene}！', '謝謝謝謝謝謝！！'], sign: '{fam}家全家' },
};
export const PC_STYLES = ['classic', 'full', 'air', 'snap'];   // 正面樣式：白邊＋下方標題、滿版大字、航空郵件斜紋邊、快照日期
const PC_FAMILY = ['林', '陳', '張', '黃', '吳', '許', '蔡', '楊', '鄭', '謝'];
const PC_KID = ['小葵', '阿豆', '米米', '小樹', '圓圓'];
const PC_END = ['請放心，牠過得很好！', '牠每天都很開心，請不用擔心。', '謝謝你把牠送來我們家。'];
// 信裡的鳥名＝花色＋簡稱，不重複：紅太陽＋金太陽 → 紅太陽、淡色黑頭＋黑頭凱克 → 淡色黑頭凱克
const pcName = (cn, short) => { if (cn === '原色') return short; if (cn.includes(short.slice(-2))) return cn; for (let k = short.length - 1; k > 0; k--) if (cn.endsWith(short.slice(0, k))) return cn + short.slice(k); return cn + short; };
const pcWeighted = (obj, r) => { const ks = Object.keys(obj), sum = ks.reduce((a, k) => a + obj[k].w, 0); let x = r * sum; for (const k of ks) { x -= obj[k].w; if (x < 0) return k; } return ks[ks.length - 1]; };
// poses＝這種鳥畫了哪些姿勢（art.js posesOf；12-23 原本在這裡手列鳥種，跟畫圖的資料重複）。pose 照片只給有畫那個姿勢的鳥
// 12-23 喜歡的家具改成類型：照片裡的家具從那一類挑一件（牠玩得了的優先），同一隻鳥每次都挑同一件
const pcFavFurn = (d, r) => { const all = Object.keys(FURNITURE).filter(id => likesFurn(d.species, id)), ok = all.filter(id => Array.from({ length: FURNITURE[id].spots ?? 1 }, (_, i) => canPlay(d.species, id, i)).some(Boolean)), list = ok.length ? ok : all; return list[Math.floor(r * list.length)]; };
export function postcardOf(d, poses = []) {
  const r = k => postcardRand(d, k), pick = (arr, k) => arr[Math.floor(r(k) * arr.length)];
  const sp = SPECIES[d.species], cn = colorName(d.species, d.colors), fav = pcFavFurn(d, r(10));
  const station = pick(PC_STATIONS, 1), fam = pick(PC_FAMILY, 2), habit = pick(PC_HABIT[d.species] || PC_HABIT.tiel, 3);
  const scenes = Object.fromEntries(Object.entries(PC_SCENES).filter(([, v]) => !v.pose || poses.includes(v.pose)));
  const scene = pcWeighted(scenes, r(4)), tone = pcWeighted(PC_TONES, r(5)), style = pick(PC_STYLES, 6);
  const T = PC_TONES[tone], v = {
    bird: pcName(cn, sp.short), short: sp.short, habit, 'habit!': habit.replace(/。$/, '！'), fam: '〔' + fam + '〕', kid: '〔' + pick(PC_KID, 7) + '〕', elder: pick(['阿公', '阿嬤'], 8),
    scene: scene === 'furn' ? '在' + FURNITURE[fav].name + furnAct(fav) : PC_SCENES[scene].text, end: pick(PC_END, 9) };
  const fill = x => x.replace(/\{([^}]+)\}/g, (_, k) => v[k]);
  return { station, tone, style, scene, fav, lines: T.lines.map(fill), sign: station.name + '　' + fill(T.sign) };
}

// ---------- 12-18 記憶（需求 C10「記憶碎片」）----------
// 使用者 12-18 定：不是實體碎片（主角當年是直接刪掉資料，留下實體萬一被拼回去就沒意義了）。
// 失憶＝主角自己封閉記憶＋冷凍太久的後遺症；主角想知道自己是誰，會慢慢自己想起來。
// 流程：做夢 → 夢境列印機（3D 列印機加裝；手錶記睡覺的腦波）印出很模糊的「夢的照片」，看得出是太空船的某個地方
// → 到那裡找到以前留下的生活痕跡（貼紙、刻痕、手寫字、舊照片；不是研究資料，所以當年沒刪）→ 照片變清楚、回憶補上一句
// → 一段回憶的照片都找到 → 證件修好一格。數量固定、不能刷。
// 什麼時候做夢：之後的星球（既視感、歌、味道、主線事件），還沒做；小樣用 ?debug&dream=launch1 測。AI 怎麼想起來：之後再定（使用者）。
// fix＝證件修好哪一格（ID_FIX）；dreams＝這段回憶的夢，place＝照片裡是太空船的哪裡（room 房間、lab 實驗室、shop 設計室、bridge 控制台）
export const MEMORIES = [
  { id: 'launch', title: '出發那天', fix: 'team', dreams: [{ id: 'launch1', place: 'bridge' }, { id: 'launch2', place: 'lab' }, { id: 'launch3', place: 'room' }] },
  { id: 'smile', title: '看鏡頭', fix: 'face', dreams: [{ id: 'smile1', place: 'shop' }, { id: 'smile2', place: 'room' }, { id: 'smile3', place: 'lab' }] },
  { id: 'moon', title: '月塵的筆記', fix: null, dreams: [{ id: 'moon1', place: 'lab' }, { id: 'moon2', place: 'room' }, { id: 'moon3', place: 'bridge' }] },   // 12-19 月塵星：證件不修格子（冷凍時間留給第五章）
];
export const ID_FIX = { team: '所屬', face: '證件照', cryo: '冷凍時間' };   // 名字：主角沒有名字（只用「你」），不修
export const DREAMS = Object.fromEntries(MEMORIES.flatMap(m => m.dreams.map(d => [d.id, { ...d, mem: m.id }])));
export function newMem() { return { dreams: {}, printed: {}, found: {}, queue: [] }; }   // dreams／printed／found＝{ 夢 id: 時間 }；queue＝還沒播的夢
const memOf = s => s.mem || (s.mem = newMem());
export const memById = id => MEMORIES.find(m => m.id === id);
// 做了一個夢（之後的星球事件呼叫）：同一個夢只會做一次；回到房間時播
export function addDream(s, id, now) {
  if (!DREAMS[id]) return { ok: false, reason: '沒有這個夢耶' };
  const m = memOf(s);
  if (m.dreams[id]) return { ok: false, reason: '已經夢過囉' };
  m.dreams[id] = now; m.queue.push(id);
  return { ok: true };
}
export const nextDream = s => (s.mem && s.mem.queue[0]) || null;
export function dreamPlayed(s, id) { const m = memOf(s); m.queue = m.queue.filter(x => x !== id); }
export function printDream(s, id, now) {
  const m = memOf(s);
  if (!s.open.dreamPrint) return { ok: false, reason: '還沒有夢境列印機耶' };
  if (!m.dreams[id] || m.queue.includes(id)) return { ok: false, reason: '還沒夢到喔' };
  if (m.printed[id]) return { ok: false, reason: '已經印過囉' };
  m.printed[id] = now;
  return { ok: true };
}
// 一張夢的照片：none＝還沒夢到、dream＝夢到了還沒印、photo＝印好了（模糊）還沒找到、found＝找到了（清楚）
// 12-19 排著還沒播的夢不算夢到（潮汐星的事件會先排好，回房間才播）
export function dreamState(s, id) { const m = memOf(s); return m.found[id] ? 'found' : m.printed[id] ? 'photo' : m.dreams[id] && !m.queue.includes(id) ? 'dream' : 'none'; }
// 在太空船某個地方找到線索：要先印出照片才找得到；一段回憶全部找到＝done，fix＝證件修好哪一格
export function findTrace(s, id, now) {
  const m = memOf(s);
  if (dreamState(s, id) !== 'photo') return { ok: false, reason: '先把夢印出來喔' };
  m.found[id] = now;
  const mem = memById(DREAMS[id].mem), done = memDone(s, mem.id);
  return { ok: true, done, fix: done ? mem.fix : null };
}
export const memDone = (s, mid) => memById(mid).dreams.every(d => s.mem && s.mem.found[d.id]);
export const memStarted = s => MEMORIES.filter(m => m.dreams.some(d => s.mem && s.mem.dreams[d.id]));
export const idFixed = s => new Set(MEMORIES.filter(m => m.fix && memDone(s, m.id)).map(m => m.fix));
// 這個地方有沒有等著找的線索（印好了、還沒找到）
export const tracesAt = (s, place) => Object.values(DREAMS).filter(d => d.place === place && dreamState(s, d.id) === 'photo').map(d => d.id);
