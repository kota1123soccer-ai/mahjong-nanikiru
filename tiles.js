/*
 * 牌の表記・向聴数・受け入れ計算
 * 表記: "123m456p789s1234567z"（m=萬子 p=筒子 s=索子 z=字牌 1東2南3西4北5白6發7中）
 * 牌番号: 0-8 萬子 / 9-17 筒子 / 18-26 索子 / 27-33 字牌
 */
(function (root) {
  const SUITS = "mpsz";
  const HONOR_NAMES = ["東", "南", "西", "北", "白", "發", "中"];
  const SUIT_NAMES = { m: "萬", p: "筒", s: "索" };

  function parse(str) {
    const out = [];
    let nums = [];
    for (const ch of str.replace(/\s/g, "")) {
      if (/[0-9]/.test(ch)) nums.push(Number(ch));
      else if (SUITS.includes(ch)) {
        const base = SUITS.indexOf(ch) * 9;
        for (const n of nums) out.push(base + (n === 0 ? 5 : n) - 1);
        nums = [];
      } else throw new Error("不正な牌表記: " + str);
    }
    if (nums.length) throw new Error("スートが指定されていません: " + str);
    return out;
  }

  function toCounts(tiles) {
    const c = new Array(34).fill(0);
    for (const t of tiles) c[t]++;
    return c;
  }

  function name(t) {
    if (t >= 27) return HONOR_NAMES[t - 27];
    const suit = "mps"[Math.floor(t / 9)];
    return (t % 9) + 1 + suit;
  }

  function label(t) {
    if (t >= 27) return HONOR_NAMES[t - 27];
    const n = "一二三四五六七八九"[t % 9];
    const suit = "mps"[Math.floor(t / 9)];
    return suit === "m" ? n + "萬" : (t % 9) + 1 + SUIT_NAMES[suit];
  }

  // ---- 一般形の向聴数 ----
  function shantenRegular(c) {
    const cc = c.slice();
    const total = cc.reduce((a, b) => a + b, 0);
    const maxBlocks = Math.floor(total / 3); // 13枚なら4ブロック
    let best = 8;

    function dfs(i, m, t, p) {
      while (i < 34 && cc[i] === 0) i++;
      if (i >= 34) {
        const tt = Math.min(t, maxBlocks - m);
        const s = 2 * maxBlocks - 2 * m - tt - p;
        if (s < best) best = s;
        return;
      }
      const isNum = i < 27;
      const pos = i % 9;
      // 刻子
      if (cc[i] >= 3) { cc[i] -= 3; dfs(i, m + 1, t, p); cc[i] += 3; }
      // 順子
      if (isNum && pos <= 6 && cc[i + 1] && cc[i + 2]) {
        cc[i]--; cc[i + 1]--; cc[i + 2]--;
        dfs(i, m + 1, t, p);
        cc[i]++; cc[i + 1]++; cc[i + 2]++;
      }
      // 対子（塔子扱い）
      if (cc[i] >= 2) { cc[i] -= 2; dfs(i, m, t + 1, p); cc[i] += 2; }
      // 両面・辺張
      if (isNum && pos <= 7 && cc[i + 1]) {
        cc[i]--; cc[i + 1]--; dfs(i, m, t + 1, p); cc[i]++; cc[i + 1]++;
      }
      // 嵌張
      if (isNum && pos <= 6 && cc[i + 2]) {
        cc[i]--; cc[i + 2]--; dfs(i, m, t + 1, p); cc[i]++; cc[i + 2]++;
      }
      // 孤立牌として外す
      cc[i]--; dfs(i, m, t, p); cc[i]++;
    }

    dfs(0, 0, 0, 0);
    for (let i = 0; i < 34; i++) {
      if (cc[i] >= 2) { cc[i] -= 2; dfs(0, 0, 0, 1); cc[i] += 2; }
    }
    return best;
  }

  function shantenChiitoi(c) {
    let pairs = 0, kinds = 0;
    for (const n of c) { if (n >= 1) kinds++; if (n >= 2) pairs++; }
    return 6 - pairs + Math.max(0, 7 - kinds);
  }

  function shantenKokushi(c) {
    const y = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
    let kinds = 0, pair = 0;
    for (const i of y) { if (c[i]) kinds++; if (c[i] >= 2) pair = 1; }
    return 13 - kinds - pair;
  }

  function shanten(c, opts = {}) {
    let s = shantenRegular(c);
    if (opts.chiitoi !== false) s = Math.min(s, shantenChiitoi(c));
    if (opts.kokushi !== false) s = Math.min(s, shantenKokushi(c));
    return s;
  }

  /**
   * 14枚の手牌に対し，各打牌ごとの向聴数と受け入れを返す
   * visible: 自分の手牌以外に見えている牌（ドラ表示牌など）
   */
  function analyze(tiles14, visible = [], opts = {}) {
    // opts.mode === "sanma": 2m〜8mは存在せず，北は抜きドラとして扱う（受け入れに数えない）
    const exclude = new Set(opts.mode === "sanma" ? [1, 2, 3, 4, 5, 6, 7, 30] : []);
    const c14 = toCounts(tiles14);
    const seen = c14.slice();
    for (const v of visible) seen[v]++;
    const results = [];
    for (let d = 0; d < 34; d++) {
      if (!c14[d]) continue;
      const c = c14.slice();
      c[d]--;
      const s = shanten(c, opts);
      const waits = [];
      let count = 0;
      for (let k = 0; k < 34; k++) {
        if (exclude.has(k)) continue;
        const remain = 4 - seen[k];
        if (remain <= 0) continue;
        c[k]++;
        if (shanten(c, opts) < s) { waits.push(k); count += remain; }
        c[k]--;
      }
      results.push({ discard: d, shanten: s, waits, count });
    }
    results.sort((a, b) => a.shanten - b.shanten || b.count - a.count || a.discard - b.discard);
    return results;
  }

  const api = { parse, toCounts, name, label, shanten, shantenRegular, shantenChiitoi, shantenKokushi, analyze };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Tiles = api;
})(typeof window !== "undefined" ? window : globalThis);
