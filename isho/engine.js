// 意匠しらべ: 特徴の抽出と候補の並べ替え。DOM に依存しないので Node でもテストできます。
// 登録可否や権利侵害の判断はしません。共通点と差異点を整理するだけです。
(() => {
  "use strict";

  const TOPS = ["tshirt", "shirt", "hoodie", "jacket", "dress"];
  const FEATURES = [
    { key: "item", label: "物品", options: { tshirt: "Tシャツ・カットソー", shirt: "シャツ・ブラウス", hoodie: "パーカー・スウェット", jacket: "ジャケット・コート", dress: "ワンピース", skirt: "スカート", pants: "パンツ" } },
    { key: "silhouette", label: "シルエット", options: { fitted: "細身", straight: "ストレート", aline: "Aライン・裾広がり", oversize: "オーバーサイズ" } },
    { key: "length", label: "丈", options: { short: "短い", middle: "標準", long: "長い" } },
    { key: "neck", label: "襟・首まわり", only: TOPS, options: { round: "丸首", vneck: "Vネック", collar: "折り襟", stand: "立ち襟", hood: "フード" } },
    { key: "sleeve", label: "袖", only: TOPS, options: { none: "袖なし", short: "半袖", long: "長袖", flare: "広がり袖" } },
    { key: "closure", label: "前の開き", options: { none: "開きなし", button: "ボタン", zip: "ファスナー", wrap: "巻き・打ち合わせ" } },
    { key: "pocket", label: "ポケット", options: { none: "なし", patch: "貼り付け", slant: "斜め", kangaroo: "腹部の一体型" } },
    { key: "hem", label: "裾の形", options: { flat: "水平", curve: "曲線", asym: "左右非対称", frill: "フリル" } },
    { key: "pattern", label: "柄", options: { plain: "無地", border: "横縞", stripe: "縦縞", check: "格子", motif: "絵柄・花柄" } },
  ];

  // [語, 特徴, 値]。長い語を先に照合し、照合済みの部分は再利用しない（「Tシャツ」を「シャツ」と数えない）。
  const WORDS = [
    ["Tシャツ", "item", "tshirt"], ["ティーシャツ", "item", "tshirt"], ["カットソー", "item", "tshirt"],
    ["シャツワンピース", "item", "dress"], ["ワンピース", "item", "dress"], ["ドレス", "item", "dress"],
    ["シャツ", "item", "shirt"], ["ブラウス", "item", "shirt"],
    ["パーカー", "item", "hoodie"], ["スウェット", "item", "hoodie"], ["フーディー", "item", "hoodie"],
    ["ジャケット", "item", "jacket"], ["コート", "item", "jacket"], ["ブルゾン", "item", "jacket"],
    ["スカート", "item", "skirt"], ["パンツ", "item", "pants"], ["ズボン", "item", "pants"],
    ["細身", "silhouette", "fitted"], ["タイト", "silhouette", "fitted"], ["スリム", "silhouette", "fitted"],
    ["ストレート", "silhouette", "straight"], ["Aライン", "silhouette", "aline"], ["裾広がり", "silhouette", "aline"], ["フレアスカート", "silhouette", "aline"],
    ["オーバーサイズ", "silhouette", "oversize"], ["ゆったり", "silhouette", "oversize"], ["ビッグシルエット", "silhouette", "oversize"],
    ["ショート丈", "length", "short"], ["短い丈", "length", "short"], ["ミニ丈", "length", "short"], ["ミニスカート", "length", "short"], ["クロップド", "length", "short"],
    ["ミディ丈", "length", "middle"], ["膝丈", "length", "middle"], ["標準丈", "length", "middle"],
    ["ロング丈", "length", "long"], ["ロングコート", "length", "long"], ["ロングスカート", "length", "long"], ["長い丈", "length", "long"], ["マキシ", "length", "long"],
    ["丸首", "neck", "round"], ["クルーネック", "neck", "round"], ["ラウンドネック", "neck", "round"], ["Vネック", "neck", "vneck"],
    ["折り襟", "neck", "collar"], ["襟付き", "neck", "collar"], ["シャツカラー", "neck", "collar"],
    ["立ち襟", "neck", "stand"], ["スタンドカラー", "neck", "stand"], ["ハイネック", "neck", "stand"], ["フード", "neck", "hood"],
    ["袖なし", "sleeve", "none"], ["ノースリーブ", "sleeve", "none"], ["半袖", "sleeve", "short"], ["長袖", "sleeve", "long"],
    ["広がり袖", "sleeve", "flare"], ["フレアスリーブ", "sleeve", "flare"], ["ベルスリーブ", "sleeve", "flare"],
    ["前の開き", "closure", null], ["前開き", "closure", null], ["ボタン", "closure", "button"], ["ファスナー", "closure", "zip"], ["ジッパー", "closure", "zip"], ["ジップ", "closure", "zip"], ["ラップ", "closure", "wrap"], ["巻き", "closure", "wrap"],
    ["カンガルーポケット", "pocket", "kangaroo"], ["パッチポケット", "pocket", "patch"], ["貼り付けポケット", "pocket", "patch"], ["胸ポケット", "pocket", "patch"],
    ["斜めポケット", "pocket", "slant"], ["スラッシュポケット", "pocket", "slant"], ["ポケット", "pocket", null],
    ["アシンメトリー", "hem", "asym"], ["左右非対称", "hem", "asym"], ["フリル", "hem", "frill"], ["ラウンドヘム", "hem", "curve"], ["曲線の裾", "hem", "curve"],
    ["無地", "pattern", "plain"], ["ボーダー", "pattern", "border"], ["横縞", "pattern", "border"], ["ストライプ", "pattern", "stripe"], ["縦縞", "pattern", "stripe"],
    ["チェック", "pattern", "check"], ["格子", "pattern", "check"], ["花柄", "pattern", "motif"], ["プリント", "pattern", "motif"],
  ];
  const norm = s => String(s || "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
  const SORTED = WORDS.map(([w, k, v]) => [norm(w), k, v]).sort((a, b) => b[0].length - a[0].length);
  // 否定されたとき「なし」と読める特徴だけ値を入れる。それ以外は未確認のまま残す。
  const NEGATED = { pocket: "none", closure: "none" };
  const NEG = /^(?:は|が|も|を|の)?(?:なし|無し|ない|無い|なく|無く|ありません|付けない|つけない|省い)/;

  const optionsFor = key => FEATURES.find(f => f.key === key).options;
  const applies = (feature, item) => !feature.only || !item || feature.only.includes(item);

  function parseText(text) {
    const source = norm(text);
    const used = new Array(source.length).fill(false);
    const found = {};
    for (const [word, key, value] of SORTED) {
      for (let i = source.indexOf(word); i >= 0; i = source.indexOf(word, i + 1)) {
        const end = i + word.length;
        if (used.slice(i, end).some(Boolean)) continue;
        used.fill(true, i, end);
        const v = NEG.test(source.slice(end)) ? NEGATED[key] : value;
        if (v) (found[key] ||= new Set()).add(v);
      }
    }
    const values = {}, conflicts = [];
    for (const [key, set] of Object.entries(found)) {
      if (set.size === 1) values[key] = [...set][0];
      else conflicts.push({ key, values: [...set] });
    }
    return { values, conflicts };
  }

  // ---- 画像: 背景を外周の色から推定し、衣類の輪郭を切り出す ----
  const GRID = 48;
  function silhouette({ data, width, height }) {
    const border = [];
    const px = (x, y) => { const i = (y * width + x) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]]; };
    for (let x = 0; x < width; x++) border.push(px(x, 0), px(x, height - 1));
    for (let y = 1; y < height - 1; y++) border.push(px(0, y), px(width - 1, y));
    const median = c => border.map(p => p[c]).sort((a, b) => a - b)[border.length >> 1];
    const bg = [0, 1, 2, 3].map(median);
    const dist = p => bg[3] < 128 ? (p[3] < 128 ? 0 : 255) : Math.hypot(p[0] - bg[0], p[1] - bg[1], p[2] - bg[2]);
    const noisy = border.filter(p => dist(p) > 40).length / border.length;

    // 外周からつながる背景だけを背景とみなす。白い服の内側が背景扱いになるのを防ぐ。
    const back = new Uint8Array(width * height);
    const stack = [];
    const push = (x, y) => {
      const i = y * width + x;
      if (!back[i] && dist(px(x, y)) <= 28) { back[i] = 1; stack.push(i); }
    };
    for (let x = 0; x < width; x++) { push(x, 0); push(x, height - 1); }
    for (let y = 0; y < height; y++) { push(0, y); push(width - 1, y); }
    while (stack.length) {
      const i = stack.pop(), x = i % width, y = (i / width) | 0;
      if (x) push(x - 1, y);
      if (x < width - 1) push(x + 1, y);
      if (y) push(x, y - 1);
      if (y < height - 1) push(x, y + 1);
    }
    let x0 = width, y0 = height, x1 = -1, y1 = -1, count = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (!back[y * width + x]) {
      count++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const area = count / (width * height);
    let problem = null;
    if (area < 0.03) problem = "衣類の輪郭を見つけられませんでした。背景と服の色が近い可能性があります。";
    else if (noisy > 0.25 || area > 0.92) problem = "背景が無地ではないか、服が画面いっぱいのため、輪郭を正しく切り出せません。";
    if (problem) return { mask: null, problem };

    // 縦横比を保ったまま正方形の格子に収める。
    const w = x1 - x0 + 1, h = y1 - y0 + 1, side = Math.max(w, h);
    const ox = x0 - (side - w) / 2, oy = y0 - (side - h) / 2;
    const mask = new Uint8Array(GRID * GRID);
    for (let gy = 0; gy < GRID; gy++) for (let gx = 0; gx < GRID; gx++) {
      const x = Math.floor(ox + (gx + 0.5) * side / GRID), y = Math.floor(oy + (gy + 0.5) * side / GRID);
      if (x >= 0 && y >= 0 && x < width && y < height && !back[y * width + x]) mask[gy * GRID + gx] = 1;
    }
    return { mask, problem: null };
  }

  function overlap(a, b) {
    if (!a || !b) return null;
    let both = 0, either = 0;
    for (let i = 0; i < a.length; i++) { both += a[i] & b[i]; either += a[i] | b[i]; }
    return either ? both / either : null;
  }
  const outlineLabel = v => v == null ? "未比較" : v >= 0.85 ? "重なりが大きい" : v >= 0.7 ? "一部が重なる" : "重なりが小さい";

  function compare(input, design) {
    const common = [], different = [], unknown = [];
    for (const f of FEATURES) {
      if (!applies(f, input.item) && !applies(f, design.item)) continue;
      const a = input[f.key], b = design[f.key];
      const row = { key: f.key, label: f.label, input: a ? f.options[a] : applies(f, input.item) ? "未確認" : "該当なし", design: b ? f.options[b] : "該当なし" };
      if (!a && applies(f, input.item)) unknown.push(row);
      else (a === b ? common : different).push(row);
    }
    return { common, different, unknown };
  }

  // 並び順の内部値。物品の一致を優先し、特徴の一致率に輪郭の重なりを加える。画面には数値を出さない。
  function rank(input, designs, inputMask = null) {
    return designs.map(design => {
      const c = compare(input, design.features);
      const known = c.common.length + c.different.length;
      const attr = known ? c.common.length / known : 0;
      const outline = overlap(inputMask, design.mask);
      const sameItem = Boolean(input.item) && input.item === design.features.item;
      return { design, ...c, sameItem, outline, order: (sameItem ? 1 : 0) + (outline == null ? attr : attr * 0.6 + outline * 0.4) };
    }).sort((a, b) => b.order - a.order || a.design.id.localeCompare(b.design.id));
  }

  // 公開日から1年の応当日。応当日がない月（2/29）は末日にする（民法143条2項と同じ数え方の目安）。
  function graceDeadline(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return null;
    const [y, mo, d] = m.slice(1).map(Number);
    const src = new Date(Date.UTC(y, mo - 1, d));
    if (src.getUTCMonth() !== mo - 1 || src.getUTCDate() !== d) return null;
    const last = new Date(Date.UTC(y + 1, mo, 0)).getUTCDate();
    return `${y + 1}-${m[2]}-${String(Math.min(d, last)).padStart(2, "0")}`;
  }

  globalThis.IshoEngine = { FEATURES, GRID, optionsFor, applies, parseText, silhouette, overlap, outlineLabel, compare, rank, graceDeadline };
})();
