# PRISM STRIKER

高難度・縦スクロール弾幕シューティング。**Vite + TypeScript + Phaser 3**。
全グラフィックは手続き生成、サウンドは Web Audio で合成 — **外部アセットゼロ**。

### ▶ いますぐ遊ぶ: https://reouno.github.io/the-browser-shooting-game/

PC はキーボード、スマホは**端末を傾けて移動**（タップ=オーバードライブ / 長押し=フォーカス）。

> 仕様の全文は [`GAME_DESIGN.md`](./GAME_DESIGN.md) を参照。

## 動かす

```bash
npm install
npm run dev      # http://localhost:5173 が自動で開く（Chrome等のブラウザでプレイ）
```

本番ビルド / 型チェック:

```bash
npm run build    # tsc --noEmit + vite build。dist/ に出力
npm run preview  # ビルド結果をローカル配信
```

> ブラウザで動くので **クロスプラットフォーム**。後から PWA 化や Tauri / Electron で
> macOS / Windows のデスクトップアプリにもできます。

## 操作

| 操作 | キー |
|---|---|
| 移動 | ←→↑↓ / WASD |
| ショット | 自動連射（常時） |
| フォーカス（低速・精密・当たり判定表示） | Shift 長押し |
| オーバードライブ発動（ゲージMAX時） | Space / X |
| ポーズ | P / Esc |
| ミュート | M |

## 中核メカニク（中毒性の源）

- **Graze**: 敵弾をかすめるほど Overdrive ゲージが貯まる（=死に近づくほど得）。
- **Overdrive**: 発動でスローモー＋火力激増＋無敵＋スコア倍率 ×2〜×8。発動時に画面の弾を消去。
- **Chain**: 被弾せず倒し続けるとスコア倍率上昇。被弾で 0。
- **Power-up**: ショットが 1→5 段階に進化。被弾で 1 段階ダウン。
- **10 ステージ**、各ステージにボス、ステージ10 は多段階の最終ボス。

## 構成

```
src/
  main.ts            Phaser ゲーム設定・シーン登録
  config.ts          チューニング定数・レベルスケーリング
  types.ts           弾幕パターン/敵/ボス/レベルのスキーマ
  levels.ts          全10レベルのウェーブ＆ボス定義
  scenes/
    BootScene.ts     全テクスチャを手続き生成
    MenuScene.ts     タイトル
    GameScene.ts     ゲーム本体（ループ・出現・当たり判定・全メカニク）
    UIScene.ts       HUD オーバーレイ（スコア/ライフ/OD/ボスHP/バナー）
    GameOverScene.ts リザルト（クリア/ゲームオーバー・ハイスコア）
  entities/          Player / Enemy / Boss
  objects/           Bullets（弾プール）/ patterns（弾幕パターンエンジン）
  systems/           AudioManager（Web Audio 合成SFX/BGM）
```
