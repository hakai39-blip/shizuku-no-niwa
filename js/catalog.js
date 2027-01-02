// 庭・飾り・動物・風景のデータ。飾りを増やすときはここと items3d.js に足す。
// 素材: w=しずく(水路) s=たね(花壇) l=ひかり(あかり絵) n=すな(いろ砂) x=星のかけら(おねがい)
export const MATS = { w: 'しずく', s: 'たね', l: 'ひかり', n: 'すな', x: '星のかけら' };
export const PUZZLES = {
  pipes: { name: '水路', mat: 'w', desc: '回して、水をすみずみまで' },
  queens: { name: '花壇', mat: 's', desc: '花が重ならないように植える' },
  nonogram: { name: 'あかり絵', mat: 'l', desc: '数字をたよりに灯して描く' },
  sort: { name: 'いろ砂', mat: 'n', desc: '同じ色をひとつのびんに' },
  mines: { name: 'ほたるさがし', mat: 'l', desc: '数字の意味を読んで、いないマスをあける' },
  koto: { name: '立て札の森', mat: 's', desc: '言葉を押して、世界の決まりを作りかえる' },
  hue: { name: 'いろ水路', mat: 'w', desc: '色のちがう水を、同じ色の花へ' },
  slide: { name: '穴あき水路', mat: 'n', desc: '穴を使ってタイルを動かし、水をつなぐ' },
  deep: { name: '二重水路', mat: 'w', desc: '上下2枚の水路を、たて穴でつなぐ' },
  cube: { name: '水の立方体', mat: 'l', desc: '6つの面をこえて、水をめぐらせる' },
  moons: { name: 'ふたつの月', mat: 'l', desc: 'ちがう世界のぽたを、同時に家へ帰す' },
  tsuki: { name: '月夜の抜け道', mat: 'n', desc: '決まった手数で、岩やかげをけって月へ' },
  hbed: { name: 'ほたる花壇', mat: 's', desc: '消えたエリアを、花の数から読む' },
  secret: { name: 'ひみつの道', mat: 'n', desc: '教えてもらえない決まりを見ぬいて、線を引く' },
};

export const GARDENS = [
  { id: 'meadow', name: 'はじまりの草原', goal: 500 },
  { id: 'shore', name: '貝がらの浜', goal: 1150 },
  { id: 'maple', name: 'もみじの里', goal: 1900 },
  { id: 'snow', name: '雪あかりの谷', goal: 2700 },
  { id: 'star', name: '星ふる浮島', goal: 3700 },
];
export const MAX_LV = 10, NEXT_LV = 7;
export const levelNeed = (g, lv) => Math.round(GARDENS[g].goal * ((lv - 1) / (MAX_LV - 1)) ** 1.6);

// [id, 名前, 庭, 必要な庭レベル, 値段]
export const ITEMS = [
  ['clover', '草花', 0, 1, { s: 6 }],
  ['path', '石だたみ', 0, 1, { n: 6 }],
  ['tree', '若木', 0, 1, { w: 8, s: 8 }],
  ['tulip', 'チューリップ', 0, 1, { w: 4, s: 10 }],
  ['pond', '池', 0, 2, { w: 22 }],
  ['fence', '木のさく', 0, 2, { n: 12 }],
  ['bench', 'ベンチ', 0, 2, { n: 18, l: 8 }],
  ['lamp', '街灯', 0, 3, { l: 28, n: 8 }],
  ['sunflower', 'ひまわり', 0, 3, { s: 22, l: 12 }],
  ['apple', 'りんごの木', 0, 4, { w: 20, s: 28 }],
  ['well', '井戸', 0, 5, { w: 35, n: 35 }],
  ['cottage', '小さな家', 0, 6, { n: 70, l: 40, s: 20 }],
  ['windmill', '風車', 0, 8, { n: 90, w: 60, l: 50 }],
  ['fountain', '噴水', 0, 9, { w: 120, n: 60, x: 8 }],

  ['shell', '貝がら', 1, 1, { n: 16, w: 6 }],
  ['palm', 'ヤシの木', 1, 1, { s: 26, w: 16 }],
  ['coral', 'さんご', 1, 2, { w: 36, l: 12 }],
  ['parasol', 'パラソル', 1, 3, { n: 30, l: 30 }],
  ['boat', '小舟', 1, 4, { w: 50, n: 40 }],
  ['castle', '砂の城', 1, 5, { n: 110 }],
  ['hut', '浜の小屋', 1, 6, { n: 80, s: 60, l: 30 }],
  ['lighthouse', '灯台', 1, 8, { l: 150, n: 90, x: 6 }],

  ['susuki', 'すすき', 2, 1, { s: 24, l: 10 }],
  ['maple', 'もみじ', 2, 1, { s: 40, w: 26 }],
  ['bamboo', '竹', 2, 2, { w: 40, s: 30 }],
  ['ginkgo', 'いちょう', 2, 3, { s: 50, l: 36 }],
  ['toro', '石灯籠', 2, 4, { n: 60, l: 50 }],
  ['bridge', '朱の橋', 2, 5, { n: 80, w: 60 }],
  ['torii', '鳥居', 2, 6, { n: 110, l: 60 }],
  ['teahouse', '茶屋', 2, 8, { n: 140, s: 110, l: 60, x: 8 }],

  ['snowfir', '雪のもみ', 3, 1, { s: 50, w: 36 }],
  ['snowman', '雪だるま', 3, 2, { w: 80, n: 20 }],
  ['icicle', '氷の花', 3, 3, { w: 80, l: 40 }],
  ['kamakura', 'かまくら', 3, 4, { w: 120, l: 50 }],
  ['litfir', 'あかりのもみ', 3, 5, { s: 80, l: 120 }],
  ['onsen', '露天風呂', 3, 6, { w: 150, n: 100 }],
  ['lodge', '丸太小屋', 3, 8, { n: 180, s: 130, l: 90, x: 10 }],

  ['mushroom', '光るきのこ', 4, 1, { s: 60, l: 50 }],
  ['crystal', '水晶', 4, 2, { n: 80, l: 70 }],
  ['startree', '星の木', 4, 3, { s: 100, l: 100, x: 2 }],
  ['floatrock', '浮き石', 4, 4, { n: 130, w: 90 }],
  ['moonarch', '月の門', 4, 6, { l: 180, n: 130, x: 6 }],
  ['starfall', '星の滝', 4, 7, { w: 240, l: 140, x: 8 }],
  ['observatory', '天文台', 4, 9, { n: 260, l: 240, w: 120, x: 20 }],
].map(([id, name, g, lv, cost]) => {
  const { x = 0, ...m } = cost;
  const sum = Object.values(m).reduce((a, b) => a + b, 0);
  return { id, name, g, lv, cost, beauty: Math.max(2, Math.round(sum / 4 + x * 3)) };
});
export const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));

// 開拓: 1辺 5→7→9→11
export const LAND = [5, 7, 9, 11];
export const landCost = (g, stage) => {
  const v = Math.round([0, 30, 80, 160][stage] * (1 + g * 0.6));
  return { w: v, s: v, n: v };
};

// 動物: 庭レベルが届くと住みつく
export const ANIMALS = [
  { id: 'rabbit', name: 'うさぎ', g: 0, lv: 2 }, { id: 'cat', name: 'ねこ', g: 0, lv: 5 }, { id: 'duck', name: 'あひる', g: 0, lv: 8 },
  { id: 'crab', name: 'かに', g: 1, lv: 3 }, { id: 'turtle', name: 'かめ', g: 1, lv: 7 },
  { id: 'fox', name: 'きつね', g: 2, lv: 3 }, { id: 'tanuki', name: 'たぬき', g: 2, lv: 7 },
  { id: 'penguin', name: 'ペンギン', g: 3, lv: 3 }, { id: 'bear', name: 'しろくま', g: 3, lv: 7 },
  { id: 'sheep', name: 'ゆめひつじ', g: 4, lv: 3 }, { id: 'whale', name: '星くじら', g: 4, lv: 8 },
];

// 風景: 2つをとなりに置くと見つかる
export const SCENES = [
  ['tree', 'bench', '木かげのひとやすみ'], ['pond', 'tulip', '水辺の花'], ['lamp', 'path', '夜の散歩道'],
  ['cottage', 'fence', '庭つきの家'], ['windmill', 'sunflower', '夏の丘'], ['apple', 'well', '収かくの午後'],
  ['fountain', 'bench', '広場の待ちあわせ'], ['palm', 'parasol', '南のひるね'], ['boat', 'pond', '舟あそび'],
  ['castle', 'shell', '砂の王国'], ['lighthouse', 'boat', '帰り道のしるべ'], ['hut', 'palm', '海の家'],
  ['maple', 'bridge', '紅葉狩り'], ['bamboo', 'toro', '竹の小径'], ['torii', 'ginkgo', '黄金の参道'],
  ['teahouse', 'susuki', 'お月見'], ['snowman', 'kamakura', '雪あそび'], ['onsen', 'snowfir', '雪見風呂'],
  ['lodge', 'litfir', '聖夜の丸太小屋'], ['icicle', 'lamp', '氷のきらめき'], ['mushroom', 'crystal', '光の洞'],
  ['startree', 'moonarch', '月への道'], ['starfall', 'floatrock', '空のしずく'], ['observatory', 'startree', '星をかぞえる夜'],
].map(([a, b, name]) => ({ id: a + '+' + b, a, b, name }));
export const SCENE_STARS = 3;
