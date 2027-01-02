# しずくの庭
パズルで素材を集め、かわいた浮島を庭に育てるスマホ向けWebゲーム。ビルド不要。

- 起動: `start.bat`（または `node serve.mjs`）。表示された「スマホ」のURLを同じWi-Fiの端末で開く
- 検査: `npm test`（全パズルの可解性・唯一解、数か月ぶんの経済シミュレーション）
- 公開: フォルダごと静的ホスティング（HTTPS）に置く。更新時は `sw.js` の `V` を上げる

| 変えたいもの | 場所 |
|---|---|
| 飾り・動物・風景・値段・庭の目標 | `js/catalog.js`（形は `js/items3d.js`） |
| 難易度の上がり方・報酬・おねがい | `js/economy.js` |
| 旅（分かれ道）の形・宝箱 | `js/trail.js` |
| 旅の3D地図（土地・景色・色） | `js/worldmap.js` |
| 問題の作り方と難易度の対応 | `js/gen/*.js` |
| 条件の札の文章 | `js/rules.js`（例の絵も）, `js/gen/mines.js` |
| いろ・穴あき・二重・立方体の水路 | `js/gen/net.js`, `js/ui/net.js` |
| 手数の制限（ふたつの月・月夜の抜け道） | `js/gen/moons.js` の `limitFor`, `js/gen/tsuki.js` の `slack` |
| ほたるさがしの難しさ | `js/gen/mines.js` の `baseRules`, `deepFor` |
| ひみつの道の「決まり」 | `js/gen/secret.js` の `R` |
| パズルが増える順番・超難問の対象 | `js/economy.js` の `ORDER`, `ODD` |
| 案内役・練習問題 | `js/guide.js`, `js/tutorial.js` |
| 「立て札の森」の盤面 | `tools/make-koto.mjs` で探索 → `tools/pick-koto.mjs` で収録 |
| パズルの操作と見た目 | `js/ui/*.js`, `style.css` |

設定の一番下の「デバッグ」から、全パズルの全レベルを記録を変えずに遊べます。序盤の難しさは `js/economy.js` の `targetD`。

`?debug` を付けて開くとコンソールで `dbg` が使えます。描画は three.js r170（MIT, `vendor/`）。

旧版の「うそつきさがし・石づみ・石の重さ」は git の最初のコミットに残っています（遊んだ記録もセーブに残ります）。

## 権利について
- 絵・3Dモデル・効果音・問題・文章は、すべてこのプロジェクトのために作ったもの（素材集やフォントの同梱なし）
- 同梱ライブラリ: three.js r170（MIT License, `vendor/three.LICENSE`）
