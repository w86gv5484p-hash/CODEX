(() => {
  "use strict";
  const E = globalThis.IshoEngine, { SAMPLES, drawing } = globalThis.IshoSamples;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const state = { values: {}, mask: null, imageUrl: null, imageJob: 0, ranked: [], selected: 0 };
  const SIZE = 160, SHOWN = 6;

  function show(id) {
    $(id).hidden = false;
    const h = $(id).querySelector("h2");
    h.focus({ preventScroll: true });
    h.scrollIntoView({ block: "start" });
  }
  const hide = (...ids) => ids.forEach(id => { $(id).hidden = true; });

  function loadImage(url) {
    return new Promise((ok, ng) => { const img = new Image(); img.onload = () => ok(img); img.onerror = ng; img.src = url; });
  }
  function pixels(img) {
    const canvas = document.createElement("canvas");
    const k = SIZE / Math.max(img.naturalWidth, img.naturalHeight);
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  }
  const samplesReady = Promise.all(SAMPLES.map(async s => {
    const img = await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(drawing(s.features)));
    s.mask = E.silhouette(pixels(img)).mask;
  })).catch(() => {});

  const emptyPreview = $("preview").innerHTML;
  function clearImage() {
    state.imageJob++;
    if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
    state.imageUrl = null; state.mask = null;
    $("preview").innerHTML = emptyPreview; $("file").value = ""; $("clear-image").hidden = true; $("image-note").textContent = "";
    hide("results", "report");
  }
  $("clear-image").onclick = clearImage;
  $("file").onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    clearImage();
    const job = state.imageJob, url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      if (job !== state.imageJob) return URL.revokeObjectURL(url);
      const result = E.silhouette(pixels(img));
      state.imageUrl = url; state.mask = result.mask;
      img.alt = "選んだデザイン"; $("preview").replaceChildren(img); $("clear-image").hidden = false;
      $("image-note").textContent = result.problem ? `${result.problem} 文章の特徴だけで並べます。` : "輪郭を読み取りました。";
    } catch {
      URL.revokeObjectURL(url);
      if (job === state.imageJob) $("image-note").textContent = "この画像は開けませんでした。JPEG・PNG・WebPを選んでください。";
    }
  };

  function renderForm() {
    $("feature-form").innerHTML = E.FEATURES.filter(f => E.applies(f, state.values.item)).map(f => {
      const v = state.values[f.key] || "";
      return `<label>${f.label}<select data-key="${f.key}" class="${v ? "" : "blank"}"><option value="">未確認</option>${Object.entries(f.options).map(([k, l]) => `<option value="${k}"${k === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>`;
    }).join("");
  }
  $("feature-form").onchange = event => {
    const key = event.target.dataset.key;
    if (event.target.value) state.values[key] = event.target.value; else delete state.values[key];
    event.target.classList.toggle("blank", !event.target.value);
    if (key === "item") {
      for (const f of E.FEATURES) if (!E.applies(f, state.values.item)) delete state.values[f.key];
      renderForm(); $("feature-form").querySelector('[data-key="item"]').focus();
    }
    hide("results", "report");
  };
  $("example").onclick = () => { $("text").value = "オーバーサイズのパーカー。長袖で、腹部にカンガルーポケット。前の開きはなく、フード付き。無地。"; $("text").focus(); };
  $("extract").onclick = () => {
    const { values, conflicts } = E.parseText($("text").value);
    for (const f of E.FEATURES) if (!E.applies(f, values.item)) delete values[f.key];
    state.values = values;
    const notes = conflicts.filter(c => E.applies(E.FEATURES.find(f => f.key === c.key), values.item))
      .map(c => `${E.FEATURES.find(f => f.key === c.key).label}は「${c.values.map(v => E.optionsFor(c.key)[v]).join("」「")}」の両方が読み取れたため、未確認にしました。`);
    if (!Object.keys(values).length && !conflicts.length) notes.push("文章から特徴を読み取れませんでした。下の欄で選んでください。");
    $("parse-note").textContent = notes.join(" "); $("parse-note").hidden = !notes.length;
    renderForm(); hide("results", "report"); show("features");
  };

  const mine = () => state.imageUrl ? `<img src="${state.imageUrl}" alt="選んだデザイン">` : state.values.item ? drawing(state.values, "#fff") : "";
  function renderDetail() {
    const r = state.ranked[state.selected];
    const rows = [["common", "共通", r.common], ["different", "差異", r.different], ["unknown", "未確認", r.unknown]]
      .flatMap(([cls, word, list]) => list.map(x => `<tr class="${cls}"><th scope="row">${x.label}</th><td>${x.input}</td><td>${x.design}</td><td class="mark">${word}</td></tr>`)).join("");
    $("detail").innerHTML = `<h3>${esc(r.design.name)}（架空・${r.design.id}）</h3>
      <div class="pair"><figure>${mine()}<figcaption>${state.imageUrl ? "あなたのデザイン" : "選んだ特徴から描いた模式図"}</figcaption></figure><figure>${drawing(r.design.features)}<figcaption>候補</figcaption></figure></div>
      ${r.sameItem ? "" : "<p class=\"warn\">物品が違うか未確認です。物品の用途や機能の関係も、意匠が似ているかの判断に影響します。</p>"}
      <table><thead><tr><th scope="col">特徴</th><th scope="col">あなた</th><th scope="col">候補</th><th scope="col"></th></tr></thead><tbody>${rows}</tbody></table>
      <p class="hint">画像の輪郭：${E.outlineLabel(r.outline)}。どの違いを重く見るかは、見る人に与える全体の印象やありふれた形かどうかで変わります。共通点の数だけでは決まりません。</p>`;
    document.querySelectorAll(".pick").forEach((b, i) => b.setAttribute("aria-pressed", String(i === state.selected)));
  }
  $("search").onclick = async () => {
    await samplesReady;
    if (!Object.keys(state.values).length && !state.mask) {
      $("parse-note").textContent = "特徴を1つ以上選ぶか、輪郭を読み取れる画像を追加してください。"; $("parse-note").hidden = false;
      return $("parse-note").scrollIntoView({ block: "center" });
    }
    state.ranked = E.rank(state.values, SAMPLES, state.mask).slice(0, SHOWN);
    state.selected = 0;
    $("result-note").textContent = `架空サンプル${SAMPLES.length}件から${state.ranked.length}件を選びました。同じ物品を先にし、特徴の一致${state.mask ? "と画像の輪郭の近さ" : ""}で並べています。並び順は確認の優先度の目安で、権利に触れるかどうかを示すものではありません。`;
    $("list").innerHTML = state.ranked.map((r, i) => `<button type="button" class="pick" data-i="${i}">${drawing(r.design.features)}<span><b>${esc(r.design.name)}</b><small>共通${r.common.length}・差異${r.different.length}・未確認${r.unknown.length}</small></span></button>`).join("");
    renderDetail(); hide("report"); show("results");
  };
  $("list").onclick = event => {
    const b = event.target.closest(".pick");
    if (!b) return;
    state.selected = Number(b.dataset.i); renderDetail();
    if (matchMedia("(max-width:760px)").matches) $("detail").scrollIntoView({ block: "start" });
    if (!$("report").hidden) renderReport();
  };

  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  function renderReport() {
    const status = $("r-public").value, date = $("r-date").value, now = today();
    $("r-date-wrap").hidden = status !== "yes";
    let publicText = { unknown: "未確認", no: "未公開", yes: "公開済み（日付未記入）" }[status], warn = "";
    if (status === "yes" && date) {
      const end = E.graceDeadline(date);
      publicText = `公開済み（最初の公開日 ${date}）`;
      if (date > now) warn = "公開日が今日より後です。日付を確認してください。";
      else if (end) {
        publicText += `\n新規性喪失の例外の期限の目安: ${end}`;
        warn = end < now ? `公開から1年（${end}）を過ぎています。例外を使えない可能性が高いので、弁理士に確認してください。` : `例外の適用を受けるには、${end}までの出願が目安です。所定の手続も必要なので、早めに弁理士へ相談してください。`;
      }
    }
    $("deadline").textContent = warn; $("deadline").hidden = !warn;
    const r = state.ranked[state.selected], line = x => `・${x.label}: 自分のデザイン「${x.input}」／候補「${x.design}」`;
    const block = (t, l) => `${t}\n${l.length ? l.map(line).join("\n") : "・なし"}`;
    $("report-text").textContent = [
      "意匠の相談資料（試作版で作成）", `作成日: ${now}`, `デザイン名: ${$("r-name").value.trim() || "未記入"}`, `公開の状況: ${publicText}`, "",
      "■ デザインの説明", $("text").value.trim() || "未記入", "",
      "■ 整理した特徴", ...E.FEATURES.filter(f => E.applies(f, state.values.item)).map(f => `・${f.label}: ${state.values[f.key] ? f.options[state.values[f.key]] : "未確認"}`), "",
      `■ 見比べた候補: ${r.design.name}（${r.design.id}）`, "※動作確認用の架空サンプルです。実在の登録意匠ではありません。",
      block("共通点", r.common), block("差異点", r.different), block("未確認", r.unknown), "",
      "■ 相談したいこと", "・先行する登録意匠の調査範囲", "・他人の意匠権に触れる可能性", "・登録できる見込みと、出願する範囲（全体か部分か）", "・不正競争防止法、著作権、商標権の観点", "",
      "この資料は特徴を整理したもので、登録の可否や権利侵害の判断ではありません。",
    ].join("\n");
    $("copy-note").textContent = "";
  }
  $("to-report").onclick = () => { renderReport(); show("report"); };
  for (const id of ["r-name", "r-public", "r-date"]) $(id).oninput = renderReport;
  $("text").oninput = () => { if (!$("report").hidden) renderReport(); };
  $("copy").onclick = async () => {
    try { await navigator.clipboard.writeText($("report-text").textContent); $("copy-note").textContent = "コピーしました"; }
    catch {
      const range = document.createRange(); range.selectNodeContents($("report-text"));
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
      $("copy-note").textContent = "自動でコピーできませんでした。選択した文章を手動でコピーしてください。";
    }
  };
  $("download").onclick = () => {
    const url = URL.createObjectURL(new Blob(["\ufeff" + $("report-text").textContent], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "isho-soudan.txt"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); $("copy-note").textContent = "保存を始めました";
  };

  function route() {
    const tab = location.hash === "#guide" ? "guide" : "check";
    $("check").hidden = tab !== "check"; $("guide").hidden = tab !== "guide";
    document.querySelectorAll("[data-tab]").forEach(a => a.dataset.tab === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    scrollTo(0, 0);
  }
  addEventListener("hashchange", route); route();
})();
