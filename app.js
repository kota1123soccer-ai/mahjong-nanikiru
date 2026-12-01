(function () {
  "use strict";

  const SETS = { yonma: PROBLEMS_YONMA, sanma: PROBLEMS_SANMA };
  const MODE_NAMES = { yonma: "四麻", sanma: "三麻" };
  const STORAGE_KEY = "nanikiru-progress-v1";

  const $ = (id) => document.getElementById(id);
  const el = {
    score: $("score"), select: $("problemSelect"), prev: $("prevBtn"), next: $("nextBtn"),
    level: $("level"), situation: $("situation"), doraIndicator: $("doraIndicator"), doraText: $("doraText"),
    river: $("river"), riverWho: $("riverWho"), riverTiles: $("riverTiles"),
    seen: $("seen"), seenTiles: $("seenTiles"),
    hand: $("hand"), decide: $("decideBtn"), result: $("result"), verdict: $("verdict"),
    answerLine: $("answerLine"), theme: $("theme"), explanation: $("explanation"),
    analysisBody: $("analysisBody"), retry: $("retryBtn"), nextProblem: $("nextProblemBtn"),
    reset: $("resetBtn"), modeTabs: document.querySelectorAll(".mode-tab"),
  };

  // ---- 成績の保存（使えない環境ではメモリのみ） ----
  let progress = { yonma: {}, sanma: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved && saved.yonma && saved.sanma) progress = saved;
  } catch (e) { /* noop */ }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch (e) { /* noop */ }
  }

  let mode = "yonma";
  let index = 0;
  let selected = null; // 選択中の手牌の位置（0-12: 手牌, 13: ツモ牌）
  let answered = false;

  const problems = () => SETS[mode];
  const current = () => problems()[index];

  // ---- 牌の描画 ----
  function tileEl(t, opts = {}) {
    const d = document.createElement(opts.button ? "button" : "span");
    if (opts.button) d.type = "button";
    d.className = "tile";
    d.setAttribute("aria-label", Tiles.label(t));
    if (t >= 27) {
      const h = ["東", "南", "西", "北", "白", "發", "中"][t - 27];
      d.classList.add("honor", "h" + (t - 26));
      d.innerHTML = t === 31 ? '<span class="haku"></span>' : `<span class="face">${h}</span>`;
    } else {
      const suit = "mps"[Math.floor(t / 9)];
      const n = (t % 9) + 1;
      d.classList.add(suit);
      const top = suit === "m" ? "一二三四五六七八九"[n - 1] : String(n);
      const bottom = { m: "萬", p: "筒", s: "索" }[suit];
      d.innerHTML = `<span class="num">${top}</span><span class="suit">${bottom}</span>`;
    }
    return d;
  }

  function nextDora(ind) {
    if (mode === "sanma" && ind === 8) return 0; // 9m → 1m
    if (mode === "sanma" && ind === 0) return 8; // 1m → 9m
    if (ind < 27) return ind % 9 === 8 ? ind - 8 : ind + 1;
    if (ind <= 30) return ind === 30 ? 27 : ind + 1; // 東南西北
    return ind === 33 ? 31 : ind + 1; // 白發中
  }

  function sortTiles(a) { return a.slice().sort((x, y) => x - y); }

  // ---- 画面描画 ----
  function renderSelect() {
    el.select.innerHTML = "";
    problems().forEach((p, i) => {
      const o = document.createElement("option");
      const r = progress[mode][p.id];
      const mark = r === undefined ? "　" : r ? "○" : "×";
      o.value = i;
      o.textContent = `${mark} 第${p.id}問（${p.level}）`;
      el.select.appendChild(o);
    });
    el.select.value = index;
  }

  function renderScore() {
    const rec = progress[mode];
    const ids = problems().map((p) => p.id);
    const done = ids.filter((id) => rec[id] !== undefined).length;
    const ok = ids.filter((id) => rec[id] === true).length;
    el.score.textContent = `${MODE_NAMES[mode]} ${ok} / ${done} 問正解（全${ids.length}問）`;
  }

  function renderProblem() {
    const p = current();
    selected = null;
    answered = false;
    el.level.textContent = p.level;
    el.level.dataset.level = p.level;
    el.situation.textContent = `${MODE_NAMES[mode]}　${p.situation}`;

    const ind = Tiles.parse(p.doraIndicator)[0];
    el.doraIndicator.innerHTML = "";
    el.doraIndicator.appendChild(tileEl(ind));
    el.doraText.textContent = `ドラ：${Tiles.label(nextDora(ind))}`;

    if (p.river) {
      el.river.hidden = false;
      el.riverWho.textContent = p.river.who;
      el.riverTiles.innerHTML = "";
      Tiles.parse(p.river.tiles).forEach((t, i) => {
        const d = tileEl(t);
        if (i === p.river.riichiIndex) { d.classList.add("riichi"); d.title = "リーチ宣言牌"; }
        el.riverTiles.appendChild(d);
      });
    } else el.river.hidden = true;

    if (p.seen) {
      el.seen.hidden = false;
      el.seenTiles.innerHTML = "";
      Tiles.parse(p.seen).forEach((t) => el.seenTiles.appendChild(tileEl(t)));
    } else el.seen.hidden = true;

    el.hand.innerHTML = "";
    const tiles = sortTiles(Tiles.parse(p.hand)).concat(Tiles.parse(p.tsumo));
    tiles.forEach((t, i) => {
      const b = tileEl(t, { button: true });
      b.dataset.pos = i;
      b.dataset.tile = t;
      if (i === 13) b.classList.add("tsumo");
      b.addEventListener("click", () => onTileClick(i));
      el.hand.appendChild(b);
    });

    el.decide.disabled = true;
    el.decide.textContent = "牌を選んでください";
    el.result.hidden = true;
    el.select.value = index;
    el.prev.disabled = index === 0;
    el.next.disabled = index === problems().length - 1;
  }

  function onTileClick(pos) {
    if (answered) return;
    if (selected === pos) { decide(); return; } // 同じ牌を2回タップで決定
    selected = pos;
    el.hand.querySelectorAll(".tile").forEach((b) => b.classList.toggle("selected", Number(b.dataset.pos) === pos));
    const t = Number(el.hand.children[pos].dataset.tile);
    el.decide.disabled = false;
    el.decide.textContent = `打 ${Tiles.label(t)} で決定`;
  }

  function decide() {
    if (selected === null || answered) return;
    answered = true;
    const p = current();
    const chosen = Number(el.hand.children[selected].dataset.tile);
    const answers = p.answers.map((a) => Tiles.parse(a)[0]);
    const correct = answers.includes(chosen);

    if (progress[mode][p.id] === undefined) {
      progress[mode][p.id] = correct;
      save();
    }

    el.hand.querySelectorAll(".tile").forEach((b) => {
      const t = Number(b.dataset.tile);
      b.disabled = true;
      if (answers.includes(t)) b.classList.add("answer");
    });

    el.verdict.className = "verdict " + (correct ? "ok" : "ng");
    el.verdict.textContent = correct ? "○ 正解！" : "× 不正解";
    el.answerLine.innerHTML = `あなたの選択：<b>打${Tiles.label(chosen)}</b>　／　正解：<b>${answers.map((a) => "打" + Tiles.label(a)).join("・")}</b>`;
    el.theme.textContent = "テーマ：" + p.theme;
    el.explanation.innerHTML = "";
    p.explanation.forEach((para) => {
      const pe = document.createElement("p");
      pe.textContent = para;
      el.explanation.appendChild(pe);
    });

    renderAnalysis(p, answers, chosen);
    el.decide.disabled = true;
    el.decide.textContent = correct ? "正解！" : "解説を確認しよう";
    el.result.hidden = false;
    renderSelect();
    renderScore();
    el.result.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderAnalysis(p, answers, chosen) {
    const all = Tiles.parse(p.hand).concat(Tiles.parse(p.tsumo));
    const visible = Tiles.parse(p.doraIndicator)
      .concat(p.river ? Tiles.parse(p.river.tiles) : [])
      .concat(p.seen ? Tiles.parse(p.seen) : []);
    const res = Tiles.analyze(all, visible, { mode });
    el.analysisBody.innerHTML = "";
    for (const r of res) {
      const tr = document.createElement("tr");
      if (answers.includes(r.discard)) tr.classList.add("is-answer");
      if (r.discard === chosen) tr.classList.add("is-chosen");
      const td1 = document.createElement("td");
      td1.className = "discard";
      td1.appendChild(tileEl(r.discard));
      const tags = [];
      if (answers.includes(r.discard)) tags.push('<span class="tag ans">正解</span>');
      if (r.discard === chosen) tags.push('<span class="tag you">選択</span>');
      td1.insertAdjacentHTML("beforeend", tags.join(""));
      const td2 = document.createElement("td");
      td2.textContent = r.shanten === 0 ? "聴牌" : r.shanten + "向聴";
      const td3 = document.createElement("td");
      td3.textContent = r.count + "枚";
      const td4 = document.createElement("td");
      td4.className = "waits";
      r.waits.forEach((w) => td4.appendChild(tileEl(w)));
      tr.append(td1, td2, td3, td4);
      el.analysisBody.appendChild(tr);
    }
  }

  function go(i) {
    index = Math.max(0, Math.min(problems().length - 1, i));
    renderProblem();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setMode(m) {
    mode = m;
    index = 0;
    el.modeTabs.forEach((b) => {
      const on = b.dataset.mode === m;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on);
    });
    document.body.dataset.mode = m;
    renderSelect();
    renderScore();
    renderProblem();
  }

  // ---- イベント ----
  el.modeTabs.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
  el.select.addEventListener("change", () => go(Number(el.select.value)));
  el.prev.addEventListener("click", () => go(index - 1));
  el.next.addEventListener("click", () => go(index + 1));
  el.decide.addEventListener("click", decide);
  el.retry.addEventListener("click", () => { renderProblem(); window.scrollTo({ top: 0, behavior: "smooth" }); });
  el.nextProblem.addEventListener("click", () => {
    if (index < problems().length - 1) go(index + 1);
    else if (mode === "yonma") setMode("sanma");
    else go(0);
  });
  el.reset.addEventListener("click", () => {
    progress = { yonma: {}, sanma: {} };
    save();
    renderSelect();
    renderScore();
  });

  // URLの #sanma / #yonma で初期モードを指定可能
  setMode(location.hash === "#sanma" ? "sanma" : "yonma");
})();
