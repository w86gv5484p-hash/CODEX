// node scripts/test_isho_engine.mjs
import assert from "node:assert/strict";
import "../isho/engine.js";
import "../isho/samples.js";
const E = globalThis.IshoEngine, { SAMPLES, drawing } = globalThis.IshoSamples;
const v = t => E.parseText(t).values;

// 長い語を優先し、否定を読み、矛盾は未確認に残す
assert.deepEqual(v("Ｔシャツ、半袖、無地"), { item: "tshirt", sleeve: "short", pattern: "plain" });
assert.equal(v("シャツワンピース").item, "dress");
assert.equal(v("ポケットなし").pocket, "none");
assert.equal(v("胸ポケットは付けない").pocket, "none");
assert.equal(v("ポケット付き").pocket, undefined);
assert.equal(v("フードなしのパーカー").neck, undefined);
assert.equal(v("ボタンなし").closure, "none");
assert.equal(v("前の開きはなく、フード付き。無地").closure, "none");
assert.equal(v("前開きのパーカー").closure, undefined);
assert.equal(v("ボタンのないシャツ").closure, "none");
assert.equal(v("ポケットの無地部分").pocket, undefined);
const both = E.parseText("長袖と半袖の2種類");
assert.equal(both.values.sleeve, undefined);
assert.deepEqual(both.conflicts[0].values.sort(), ["long", "short"]);
assert.deepEqual(E.parseText("").values, {});

// 画像: 白背景の四角、背景と同化、模様のある背景
function image(w, h, at) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([...at(x, y), 255], (y * w + x) * 4);
  return { data, width: w, height: h };
}
const W = [255, 255, 255], B = [30, 60, 120];
const box = (x0, y0, x1, y1) => (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1 ? B : W;
const a = E.silhouette(image(100, 100, box(30, 20, 70, 80))), moved = E.silhouette(image(200, 200, box(10, 10, 90, 130)));
assert.ok(E.overlap(a.mask, moved.mask) > 0.95, "位置と大きさに左右されない");
const wide = E.silhouette(image(100, 100, box(20, 40, 80, 60)));
assert.ok(E.overlap(a.mask, wide.mask) < 0.5);
const hollow = E.silhouette(image(100, 100, (x, y) => box(40, 40, 60, 60)(x, y) === B ? W : box(20, 20, 80, 80)(x, y)));
assert.equal(hollow.mask[E.GRID * E.GRID / 2 + E.GRID / 2], 1, "白い内側も衣類として扱う");
assert.ok(E.silhouette(image(100, 100, () => W)).problem);
assert.ok(E.silhouette(image(100, 100, (x, y) => (x + y) % 2 ? B : W)).problem);
assert.equal(E.overlap(null, a.mask), null);

// サンプルは全特徴が定義済み。自分自身が1位で差異0
for (const s of SAMPLES) {
  for (const f of E.FEATURES) if (E.applies(f, s.features.item)) assert.ok(f.options[s.features[f.key]], `${s.id} ${f.key}`);
  assert.ok(!/undefined|NaN/.test(drawing(s.features)), s.id);
  const [top] = E.rank(s.features, SAMPLES);
  assert.equal(top.design.id, s.id); assert.equal(top.different.length + top.unknown.length, 0);
}
// 未入力は差異に数えない。物品違いは後ろ
const r = E.rank({ item: "skirt" }, SAMPLES);
assert.equal(r[0].design.id, "S-11"); assert.equal(r[0].different.length, 0); assert.ok(r[0].unknown.length > 0);

// 期限: 応当日、うるう日の両側、不正な日付
assert.equal(E.graceDeadline("2026-03-01"), "2027-03-01");
assert.equal(E.graceDeadline("2028-02-28"), "2029-02-28");
assert.equal(E.graceDeadline("2028-02-29"), "2029-02-28");
assert.equal(E.graceDeadline("2027-02-28"), "2028-02-28");
assert.equal(E.graceDeadline("2026-02-30"), null);
assert.equal(E.graceDeadline(""), null);
console.log("isho engine: ok");
