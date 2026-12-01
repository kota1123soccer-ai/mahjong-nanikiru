# 何切る？ — 麻雀 何切る問題 Webアプリ

麻雀の「何切る問題」を解いて、**解説**と**打牌ごとの受け入れ枚数**で牌効率を学べるWebアプリです。  
**四麻**と**三麻**の両方に対応しています。

## 特徴

- 四麻 9問・三麻 5問を収録（初級〜上級）
- 牌をタップして選び、もう一度タップするか「決定」で回答
- 回答後に正誤・解説・**全打牌の向聴数と受け入れ枚数の一覧**を表示（自動計算）
- 三麻モードでは 2m〜8m と北（抜きドラ）を受け入れ計算から除外し、ドラ表示牌 9m → ドラ 1m の一周にも対応
- 成績はブラウザに保存（localStorage）
- ビルド不要の静的サイト。HTML/CSS/JavaScript のみ

## GitHub Pages で公開する

1. GitHub で新しいリポジトリを作る（例: `mahjong-nanikiru`）
2. このフォルダの中身をプッシュする
   ```bash
   git remote add origin https://github.com/<ユーザー名>/mahjong-nanikiru.git
   git push -u origin main
   ```
3. リポジトリの **Settings → Pages** で  
   Source: `Deploy from a branch`、Branch: `main` / `/ (root)` を選んで Save
4. 数分後に `https://<ユーザー名>.github.io/mahjong-nanikiru/` で公開されます

`index.html` をブラウザで直接開いても動きます。URL の末尾に `#sanma` を付けると三麻モードで開きます。

## 問題の追加

`js/problems.js` の `PROBLEMS_YONMA`（四麻）または `PROBLEMS_SANMA`（三麻）に追加します。

```js
{
  id: 10,
  level: "中級",                 // 初級 / 中級 / 上級
  theme: "テーマ（回答後に表示）",
  situation: "東1局 南家 6巡目",
  hand: "23m456m34p678s55s9s",    // ツモ前の13枚
  tsumo: "6s",                    // ツモ牌
  doraIndicator: "1z",            // ドラ表示牌
  answers: ["9s"],                // 正解（複数可）
  seen: "5s5s",                   // （任意）場に見えている牌
  river: { who: "親の捨て牌", tiles: "4z9m3z", riichiIndex: 2 }, // （任意）
  explanation: ["段落1", "段落2"],
}
```

牌の表記: `m`=萬子 `p`=筒子 `s`=索子 `z`=字牌（`1z`東 `2z`南 `3z`西 `4z`北 `5z`白 `6z`發 `7z`中）

追加後は検証スクリプトで、枚数の間違いや正解の受け入れ枚数を確認できます（Node.js が必要）。

```bash
node tools/verify.js
```

正解が受け入れ最大でない問題（打点・守備重視の問題など）には `※` が表示されます。

## ファイル構成

```
index.html          画面
css/style.css       デザイン
js/tiles.js         牌の表記・向聴数・受け入れ計算
js/problems.js      問題データ（四麻・三麻）
js/app.js           画面の動作
tools/verify.js     問題データの検証
```

## 計算について

- 向聴数は一般形・七対子・国士無双の最小値です
- 受け入れ枚数は、自分の手牌・ドラ表示牌・場に見えている牌を除いた残り枚数で数えています
- 三麻は「2m〜8mなし・北は抜きドラ」のルールで計算しています。赤ドラや花牌は考慮していません
