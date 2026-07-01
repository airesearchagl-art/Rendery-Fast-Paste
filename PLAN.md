# PLAN.md — Rendery Fast Paste (Chrome拡張機能)

## 1. 目的

Rendery のホワイトボード画面（Miro Live Embed のフレーム内で描画されている）で、
クリップボード上の画像を「配置アイコンクリック → ファイル選択ダイアログ →
アップロード」という手順を踏まずに、`Ctrl+V` / `Cmd+V` で直接貼り付けられるように
する Chrome 拡張機能（Manifest V3）を実装する。

## 2. 技術的な壁と対策

### 2.1 クロスドメイン iframe の壁

- Rendery の親ページ（`https://*.rendery.app/*`）の中に、Miro Live Embed が
  `https://*.miro.com/*` の iframe として埋め込まれている。
- 拡張機能の Content Script は `matches` に両方のドメインを指定し、かつ
  `all_frames: true` を設定することで、親ページだけでなく iframe 内にも
  スクリプトを注入する。
- Miro 側の実装によっては `about:blank` の一時フレームを経由して実フレームが
  描画されるケースがあるため `match_about_blank: true` も併せて設定する。
- `run_at: "document_end"` を指定し、DOM 構築が完了したタイミングで
  スクリプトを走らせることで、後続の `input[type="file"]` 探索やイベント
  リスナー登録を安定させる。

### 2.2 DOM の動的生成への追従

- React 等で描画される UI では、ページ読み込み直後に
  `input[type="file"]` が存在しないことがある。
- そのため貼り付け発生時に以下の優先順位でターゲットを決定する。
  1. 既存の `input[type="file"]`（複数ある場合は貼り付け位置に一番近いものを優先）
  2. 見つからない場合は、`document.body` に非表示の `input[type="file"]` を
     動的生成し、`DataTransfer` 経由でファイルをセットしたうえで `change`
     イベントを `bubbles: true` で発火させる。
- `change` イベントは React の合成イベントシステムにも拾われるよう、
  ネイティブの `HTMLInputElement.prototype` の `value` setter を経由せず
  `DataTransfer.files` を直接 `input.files` に割り当てたうえでイベントを
  ディスパッチする（`Object.defineProperty` 等の値上書きハックは行わず、
  ブラウザ標準の `DataTransfer` API のみで完結させる）。

### 2.3 通常のテキスト入力を妨げないためのガードレール

- `paste` イベントはキャプチャフェーズ（`addEventListener(..., true)`）で
  捕捉するが、以下の場合は処理を横取りせず、ブラウザ標準の挙動に委ねる。
  - `event.target` が `input` / `textarea` 要素であるとき
  - `event.target` が `contenteditable` 要素（`isContentEditable === true`）
    であるとき
  - クリップボードに画像データが含まれていない（通常のテキストのみの）とき
- 上記に該当しない場合のみ、クリップボード内の画像を横取りしてアップロード
  用の `input[type="file"]` へ流し込む。

## 3. ファイル構成

```
Rendery-Fast-Paste/
├── PLAN.md          本ドキュメント
├── manifest.json    Manifest V3 定義
└── content.js       Content Script 本体（IIFE）
```

## 4. manifest.json の要点

- `manifest_version: 3`
- `permissions: ["clipboardRead"]`
- `host_permissions` に `https://*.rendery.app/*`, `https://*.miro.com/*` を指定
- `content_scripts` で `matches` に上記2ドメインを指定し、
  `all_frames: true`, `match_about_blank: true`, `run_at: "document_end"` を設定

## 5. content.js の要点

- 即時実行関数（IIFE）でグローバルスコープを汚染しない
- `document.addEventListener("paste", handler, true)` でキャプチャフェーズ登録
- ガードレール判定 → クリップボードの `DataTransferItem` から画像を抽出
- 画像が見つかった場合のみ `preventDefault` / `stopPropagation` し、
  対象の `input[type="file"]`（既存 or 動的生成）に `DataTransfer` 経由で
  ファイルをセットし、`change` イベント（`bubbles: true`）を発火
- 例外発生時もページ全体を壊さないよう try/catch で保護

## 6. 検証方針（今回のセッションでは自動テストは行わずコードレビューで完結）

- 手動確認手順は README 等に別途まとめず、今回はコードの完全性を優先する。
