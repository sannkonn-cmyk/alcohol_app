# アルコール消化曲線アプリ

飲んだ量と、その後のアルコールチェッカーの測定値を記録して、自分のアルコール分解ペース（g/時）を推定するスマホ用PWA。
サーバーもログインもなし。データは端末（IndexedDB）の中だけに保存され、オフラインで全機能が動く。

> ⚠️ 運転していいかは、乗る前の実測で判断。予測は「飲む量と切り上げる時刻を決めるため」の道具です。医療機器ではありません。

## 開発

```bash
npm install
npm run dev      # 開発サーバー
npm test         # 計算ロジック・バックアップの単体テスト
npm run build    # 本番ビルド（dist/）
```

## 構成

| 場所 | 中身 |
| --- | --- |
| `src/logic/` | 計算ロジック（純粋関数）。純アルコール量、ゼロ到達時刻（ケースA〜D）、分解ペース、予測、JST処理 |
| `src/db/` | Dexie（IndexedDB）のスキーマと読み書き |
| `src/backup/` | JSON（スキーマバージョン付き）・CSVの書き出し/読み込み |
| `src/screens/` | 画面（ホーム・1杯追加・飲み終わり・測定・履歴・詳細・分析・予測・設定） |
| `src/components/` | 共通UI・グラフ |

## 公開（GitHub Pages）

`main` に push すると `.github/workflows/deploy.yml` がテスト → ビルド → GitHub Pages へ公開する。
初回だけ、リポジトリの **Settings → Pages → Source** を **GitHub Actions** にする。

公開URL：`https://<ユーザー名>.github.io/alcohol_app/`
Android の Chrome で開き、メニューの「ホーム画面に追加」でアプリとして使える。
