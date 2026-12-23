// 動作確認用の架空デザイン。実在の登録意匠・商品ではありません。
// 絵は特徴から描くので、特徴データと絵が食い違いません。
(() => {
  "use strict";
  const make = (id, name, item, silhouette, length, neck, sleeve, closure, pocket, hem, pattern) =>
    ({ id, name, features: { item, silhouette, length, ...(neck && { neck, sleeve }), closure, pocket, hem, pattern } });

  const SAMPLES = [
    make("S-01", "胸ポケット付き半袖T", "tshirt", "straight", "middle", "round", "short", "none", "patch", "flat", "plain"),
    make("S-02", "横縞の長袖カットソー", "tshirt", "straight", "middle", "round", "long", "none", "none", "flat", "border"),
    make("S-03", "短丈の広がり袖T", "tshirt", "oversize", "short", "vneck", "flare", "none", "none", "flat", "plain"),
    make("S-04", "縦縞の折り襟シャツ", "shirt", "straight", "middle", "collar", "long", "button", "patch", "curve", "stripe"),
    make("S-05", "立ち襟の袖なしブラウス", "shirt", "aline", "middle", "stand", "none", "button", "none", "frill", "plain"),
    make("S-06", "腹部ポケットのパーカー", "hoodie", "oversize", "middle", "hood", "long", "none", "kangaroo", "flat", "plain"),
    make("S-07", "前開きの短丈パーカー", "hoodie", "straight", "short", "hood", "long", "zip", "slant", "flat", "plain"),
    make("S-08", "格子柄の長コート", "jacket", "straight", "long", "collar", "long", "button", "patch", "flat", "check"),
    make("S-09", "左右非対称の巻きワンピース", "dress", "aline", "long", "vneck", "short", "wrap", "none", "asym", "motif"),
    make("S-10", "袖なしAラインワンピース", "dress", "aline", "middle", "round", "none", "none", "none", "flat", "plain"),
    make("S-11", "フリル裾のスカート", "skirt", "aline", "middle", null, null, "none", "none", "frill", "plain"),
    make("S-12", "細身の長ズボン", "pants", "fitted", "long", null, null, "zip", "slant", "flat", "plain"),
  ];

  let serial = 0;
  function drawing(f, color = "#dfe6ee") {
    const id = `g${++serial}`, ink = `stroke="#26324a" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
    const line = d => `<path d="${d}" fill="none" ${ink}/>`;
    const extra = { fitted: -6, straight: 0, aline: 0, oversize: 10 }[f.silhouette] ?? 0;
    const flare = f.silhouette === "aline" ? 26 : 0;
    const bottomWear = f.item === "skirt" || f.item === "pants";
    const top = bottomWear ? 30 : 40;
    const y = f.item === "dress" || f.item === "jacket" ? { short: 142, middle: 172, long: 206 }[f.length] ?? 172
      : bottomWear ? { short: 104, middle: 152, long: 208 }[f.length] ?? 152 : { short: 112, middle: 146, long: 172 }[f.length] ?? 146;
    const half = (bottomWear ? 34 : 38) + extra, l = 110 - half - flare, r = 110 + half + flare;
    const hem = { curve: `Q${r - 14} ${y + 14} 110 ${y + 14} Q${l + 14} ${y + 14} ${l} ${y}`, asym: `L${l} ${y - 34}`,
      frill: Array.from({ length: 6 }, (_, i) => { const s = (r - l) / 6; return `Q${r - s * (i + .5)} ${y + 13} ${r - s * (i + 1)} ${y}`; }).join(" ") }[f.hem] ?? `L${l} ${y}`;
    let body = "", detail = "";
    if (f.item === "pants") {
      const leg = f.silhouette === "aline" ? 34 : f.silhouette === "fitted" ? 17 : 25;
      body = `M${110 - half} ${top} L${110 + half} ${top} L${116 + leg + 8} ${y} L${116} ${y} L110 ${top + 48} L104 ${y} L${104 - leg - 8} ${y} Z`;
      detail += line(`M${110 - half} ${top + 9} H${110 + half}`);
    } else if (f.item === "skirt") {
      body = `M${110 - half} ${top} L${110 + half} ${top} L${r} ${y} ${hem} Z`;
      detail += line(`M${110 - half} ${top + 9} H${110 + half}`);
    } else {
      const s = 42 + extra;
      const arm = { none: [`L${110 + half} 82`, `L${110 - s} 46`],
        short: [`L${s + 142} 80 L${s + 124} 92 L${110 + half} 78`, `L${96 - s} 92 L${78 - s} 80 L${110 - s} 46`],
        long: [`L${s + 148} 138 L${s + 130} 143 L${110 + half} 82`, `L${90 - s} 143 L${72 - s} 138 L${110 - s} 46`],
        flare: [`L${s + 152} 116 L${s + 114} 132 L${110 + half} 80`, `L${106 - s} 132 L${68 - s} 116 L${110 - s} 46`] }[f.sleeve] ?? null;
      const a = arm || [`L${110 + half} 82`, `L${110 - s} 46`];
      const left = f.sleeve === "none" || !arm ? `L${110 - half} 82 ${a[1]}` : `L${110 - half} ${f.sleeve === "short" ? 78 : 82} ${a[1]}`;
      const neckline = f.neck === "vneck" ? "L110 72 L126 38" : "Q110 58 126 38";
      body = `M94 38 ${neckline} L${110 + s} 46 ${a[0]} L${r} ${y} ${hem} ${left} Z`;
      if (f.neck === "collar") detail += `<path d="M94 38 L110 52 L98 64 L86 44 Z M126 38 L110 52 L122 64 L134 44 Z" fill="${color}" ${ink}/>`;
      if (f.neck === "stand") detail += `<path d="M94 38 L95 26 Q110 32 125 26 L126 38 Q110 54 94 38Z" fill="${color}" ${ink}/>`;
      if (f.neck === "hood") detail += `<path d="M88 42 Q82 10 110 8 Q138 10 132 42 Q122 58 110 60 Q98 58 88 42Z M97 40 Q94 20 110 19 Q126 20 123 40 Q110 52 97 40Z" fill="${color}" fill-rule="evenodd" ${ink}/>`;
    }
    const cy = f.neck === "vneck" ? 72 : f.neck === "hood" ? 60 : bottomWear ? top + 9 : 52;
    const cEnd = f.item === "pants" ? top + 46 : f.hem === "asym" ? y - 18 : y;
    if (f.closure === "button") { detail += line(`M110 ${cy} V${cEnd}`); for (let b = cy + 12; b < cEnd - 6; b += 20) detail += `<circle cx="115" cy="${b}" r="2.2" fill="#26324a"/>`; }
    if (f.closure === "zip") detail += line(`M110 ${cy} V${cEnd}`) + `<path d="M110 ${cy} V${cEnd}" stroke="#26324a" stroke-width="6" stroke-dasharray="2 3" fill="none"/>`;
    if (f.closure === "wrap") detail += line(bottomWear ? `M${110 + half - 8} ${top + 9} L${96} ${y}` : `M126 38 L${110 - half + 4} 112`);
    const py = bottomWear ? top + 26 : f.item === "tshirt" || f.item === "shirt" ? 78 : Math.min(116, y - 24);
    if (f.pocket === "patch") detail += `<path d="M120 ${py} h17 v15 l-8.5 5 l-8.5 -5 Z" fill="${color}" ${ink}/>`;
    if (f.pocket === "slant") detail += line(`M${110 - half + 9} ${bottomWear ? top + 14 : py - 8} l-5 20 M${110 + half - 9} ${bottomWear ? top + 14 : py - 8} l5 20`);
    if (f.pocket === "kangaroo") detail += line(`M88 104 H132 L142 134 H78 Z`);
    const pat = { border: '<path d="M0 6H20M0 16H20" stroke="#5a7190" stroke-width="4"/>', stripe: '<path d="M5 0V20M15 0V20" stroke="#5a7190" stroke-width="2"/>',
      check: '<path d="M0 5H20M0 15H20M5 0V20M15 0V20" stroke="#5a7190" stroke-width="2" opacity=".75"/>', motif: '<circle cx="6" cy="6" r="3.4" fill="#5a7190"/><circle cx="16" cy="16" r="2.4" fill="#5a7190"/>' }[f.pattern];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="220" height="220">${pat ? `<defs><pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse">${pat}</pattern></defs>` : ""}<path d="${body}" fill="${color}"/>${pat ? `<path d="${body}" fill="url(#${id})"/>` : ""}<path d="${body}" fill="none" ${ink}/>${detail}</svg>`;
  }
  globalThis.IshoSamples = { SAMPLES, drawing };
})();
