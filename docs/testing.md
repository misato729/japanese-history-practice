# 検証手順

## 毎日の本番スモークテスト

`.github/workflows/smoke.yml` は毎日09:17 JST（00:17 UTC）に実行します。Actionsの `Daily production smoke` → `Run workflow` から手動実行も可能です。GitHubのスケジュールには遅延があり得ます（[公式仕様](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)）。

`node scripts/smoke.mjs` で本番トップ・ログインのアプリHTML、トップが参照するJS/CSS各1件、同一オリジン経由のhealth JSON、DBへのSELECTを伴う公開更新履歴APIを検査します。HTTP 200だけでなく応答形式も検査し、HTMLへの誤転送を検出します。各リクエスト15秒・最大3回、再試行間隔3秒、ジョブ全体5分です。固定項目名と成否だけを出力し、応答本文や秘密値を保存・アップロードしません。Secretsや追加パッケージは不要です。

確認先は `https://japanese-history.misato-lab.com` です。2026-12-01、旧Netlify URLの新ドメインへの301転送による失敗を受け、独自ドメインを直接確認するよう修正しました。リダイレクトを異常として検出する設定は維持し、6リクエストすべてが独自ドメインを使用することも回帰テストで検査します。

この修正後、回帰テスト5件と本番6項目がすべて成功（本番は全項目初回応答）、差分空白・Git追跡対象と全履歴の資料保護検査も成功しました。日次実行時刻と検査範囲は維持しています。

これは公開サービスの疎通確認です。ブラウザでのJS実行、認証、解答保存、決済操作は検査範囲外です。問題API取得やDB更新も行いません。失敗はActionsの失敗として記録され、通知はGitHub側の個人通知設定に従います。

検査自身の失敗検出は `node --test scripts/smoke.test.mjs` で確認します。

2026-11-27の追加時検証：回帰テスト5件、本番6項目のスモーク、差分空白検査、Git追跡対象・全履歴の資料保護検査が成功。初回は `/login` の正規URL転送を検出し、`/login/` に修正後の本番再検証で全項目が初回応答で成功しました。

## Netlifyの静的生成

CIの`netlify-static`ジョブは既存の検査完了後、Ubuntu 24.04の新しいチェックアウトで実行します。Node版・base・command・publish・環境変数は`netlify.toml`（production上書きを含む）を読み、`NETLIFY=true`・`CI=true`で`npm ci`と生成コマンドを実行します。CI側に`NITRO_PRESET=static`を重複定義しないため、配信設定からpresetを除いて出力先が変わる回帰も検知できます。

設定された公開先に非空の`index.html`・`200.html`・JS/CSSがあること、ソースにある`_headers`・`_redirects`が保持されることを検査します。古い公開先が存在する場合は削除せず検査を中止します。通常のサーバービルドの成果物による見かけ上の成功を防ぐため、実生成の検証はクリーンなコピーで行ってください。Python 3.11以上が必要です。

```sh
python3 -B -m unittest discover -s scripts -p 'test_netlify_build.py'
python3 scripts/check-netlify-build.py --node-version
# 上記のNode版を用意した、生成物のないコピーで実行
python3 scripts/check-netlify-build.py
```

このCIは生成先の整合を検査し、Netlifyへの公開操作は行いません。Netlify上のシークレット検査や外部環境変数を丸ごと再現するものではありません。

## アプリと資料保護の検査

Node.jsは `frontend/package.json` の対応版を使用し、DockerはNode.js 24です。負荷を抑えて順に実行します。

```sh
node scripts/check-template.mjs
node --test --test-concurrency=1 scripts/context.test.mjs scripts/workflow-policy.test.mjs scripts/workspace-policy.test.mjs scripts/check-private-sources.test.mjs
node scripts/context.mjs check
```

API検査は独立した `japanese_history_test` を使います。DBの作成は初回のみです。

```sh
docker compose up -d db --wait
docker compose exec -T db sh -c 'createdb -U "$POSTGRES_USER" japanese_history_test'
docker compose run --rm -e APP_ENV=test -e DB_NAME=japanese_history_test frontend sh -c 'npm run db:migrate && npm run test:server'
docker compose run --rm frontend sh -c 'npm run security:check && npm test && npm run typecheck && npm run build'
```

合成データで保存・反復・公開条件・回答前非公開・履歴・お気に入り・アーカイブ・採点を検査します。論述の実教材の精度は原典と答案で別に確認します。画面はPC・スマートフォンの実操作を確認し、結果を [verification.md](verification.md) に残します。
