#!/usr/bin/env node
/*
 * 問題データの検証スクリプト
 *   node tools/verify.js
 * 各問題について、枚数・牌の重複上限・正解牌の有無をチェックし、
 * 打牌ごとの向聴数と受け入れ枚数を表示します.
 */
const path = require("path");
const T = require(path.join(__dirname, "../js/tiles.js"));
const SETS = require(path.join(__dirname, "../js/problems.js"));

let errors = 0;
const err = (msg) => { console.log("  ✗ " + msg); errors++; };

for (const [mode, problems] of Object.entries(SETS)) {
  console.log(`\n######## ${mode === "sanma" ? "三麻" : "四麻"} (${problems.length}問) ########`);
  for (const p of problems) {
    console.log(`\n[${mode} Q${p.id}] ${p.theme}`);
    const hand = T.parse(p.hand);
    const tsumo = T.parse(p.tsumo);
    const all = hand.concat(tsumo);
    const visible = T.parse(p.doraIndicator)
      .concat(p.river ? T.parse(p.river.tiles) : [])
      .concat(p.seen ? T.parse(p.seen) : []);
    if (hand.length !== 13) err(`手牌が${hand.length}枚です`);
    if (tsumo.length !== 1) err("ツモ牌は1枚にしてください");
    const c = T.toCounts(all.concat(visible));
    c.forEach((n, i) => { if (n > 4) err(`${T.name(i)} が${n}枚あります`); });
    if (mode === "sanma") {
      all.concat(visible).forEach((t) => {
        if (t >= 1 && t <= 7) err(`三麻に存在しない牌 ${T.name(t)}`);
      });
      if (all.includes(30)) err("三麻の手牌に北が入っています（抜きドラ）");
    }
    const answers = p.answers.map((a) => T.parse(a)[0]);
    answers.forEach((a) => { if (!all.includes(a)) err(`正解 ${T.name(a)} が手牌にありません`); });

    const res = T.analyze(all, visible, { mode });
    const best = res[0];
    for (const r of res) {
      const mark = answers.includes(r.discard) ? "◎" : "  ";
      console.log(`  ${mark} 打${T.name(r.discard).padEnd(3)} ${r.shanten}向聴 ${String(r.count).padStart(2)}枚  ${r.waits.map(T.name).join(" ")}`);
    }
    const ansRes = res.filter((r) => answers.includes(r.discard));
    const efficient = ansRes.every((r) => r.shanten === best.shanten && r.count === best.count);
    if (!efficient) console.log("  ※ 正解は受け入れ最大ではありません（打点・守備などを考慮した問題か確認）");
  }
}

console.log(errors ? `\n${errors}件のエラーがあります` : "\nすべての問題データに問題はありません");
process.exit(errors ? 1 : 0);
