# 日本史ラボの独自ドメイン設定（2026-11-29）

ユーザーの依頼に基づき、既存の日本史ラボを `https://japanese-history.misato-lab.com` へ接続する。Git送信、新しいサイト作成、DB更新は行わない。開始時の作業ツリーはclean、基礎HEADは `65ddb23`。

## 反映した設定

- ムームーDNSの設定2に `japanese-history` / `CNAME` / `japanese-history-practice.netlify.app` を1件追加。保存後の一覧で確認し、既存レコードを保持。設定1・ネームサーバーは変更なし。
- 既存Netlify日本史プロジェクトのPrimary domainに新ドメインを登録。既存の配信物・Git連携設定は変更なし。旧Netlify URLは200で併存し、旧購入セッションの戻り先を保持する。
- `frontend/fly.toml` の `BETTER_AUTH_URL` と `FRONTEND_URL` を新URLへ変更。`CORS_ORIGINS` は新旧2つの厳密origin。既存Fly2VMへ同じ3項目だけを反映。
- 日本史ラボ 再設定メールのGAS Script Properties `FRONTEND_URL` を新URLへ変更。保存後にページを再読込し新URLを確認。その他プロパティとデプロイ版は変更なし。

## 確認済みの範囲

- 権威DNSと公開DNS（1.1.1.1、8.8.8.8）でCNAME一致。NetlifyのDNS verification was successfulを確認。
- 既存2VMの変更後URL設定一致。image・その他env・その他config（注入ファイルを含む）のSHA-256は変更前と同一。DB接続・DB更新・教材/採点規則の送信なし。安全な指紋記録は `local-only/domain-migration-20261129/before.json` と `after.json`。
- 旧URLの `/api/v1/health` は200。OPTIONSで新旧originは204・各ACAO一致、無関係なoriginは403・ACAOなし、すべてno-store。`local-only/domain-migration-20261129/cors.json`。
- 既存の `passwordResetMail.test.ts` と `passwordResetGas.test.ts` の8件成功。実メール・実パスワード変更・実課金は行っていない。
- 独立レビューでGASとFlyのURL同期要件を検出し対応。詳細は [独立レビュー](domain-migration-review-20261129.md)。

## 残る確認

NetlifyのHTTPS証明書は発行待ち。新ドメインのTLS検証が成功するまでは完了扱いにしない。DNSがローカルresolverへ未反映の検査と、公開DNSで確認したIPへの名前付きHTTPS検査を区別する。証明書の検証は無効化しない。

TLSが有効になった後に、新URLのトップ・ログイン・会員案内・health/認証保護API、PC/SP表示を確認する。新ドメインのCookieは旧URLから移行しないため再ログインが必要。実メール配送・実購入は未確認として残す。コミット・pushは未実施。

## 最終待機点

最終検査でも新ドメインのTLS証明書のSANが未一致。NetlifyはDNS検証成功・証明書自動発行待ち。現在の本番Fly/GASのFRONTEND_URLは新URLのため、発行まで新規購入の戻り先・再設定メールリンクで接続エラーが生じる可能性がある。

証明書発行まで旧URLへ戻す一時対応を準備したが、GASの旧URL保存が自動承認審査に「フォールバックへの明示承認がない」として拒否された。回避せず、本番Flyの巻き戻しも実行していない。GASは読取確認で新URLのまま。ユーザーへFlyとGASのFRONTEND_URLを旧URLへ一時的に戻す承認を求める。承認後は両方を同期させ、TLS発行後に再び新URLへ切り替える。CORS新旧の許可・DNS・Netlify Primaryは維持する。

変更ファイルは frontend/fly.toml、docs/domain-migration-20261129.md、docs/domain-migration-review-20261129.md、docs/workflow/state.json と今回のhandoff。安全な運用証拠は local-only/domain-migration-20261129/ 配下。すべて未コミット・未push。状態は未完了。

## 完了確認（2026-11-29、上の待機点を解消）

ユーザーの「はい」でFly/GASの旧URLへの一時復帰が明示承認された。GASと既存2VMを旧URLへ戻し、GASを再読込して一致を確認。その直後に新ドメインのHTTPS証明書検証が成功したため、当初依頼の新URL切替を再開した。最終的にFly2VMとGASのFRONTEND_URLはすべて `https://japanese-history.misato-lab.com` で一致。GAS保存後の再読込でも確認した。

- HTTPSのホスト名・信頼検証を有効にしたcurlと、Chromeの通常URLアクセスが成功。ローカルresolverには古い負のキャッシュが残ったため、CLIは公開DNSで確認した配信IPを `--resolve` で指定。証明書検証は維持した。
- 新URLのトップ・ログイン・パスワード再設定・会員案内は末尾スラッシュ転送後200、health200、未認証 `/api/v1/me` は401。最初の確認で誤った `/api/v1/auth/me` を照会した404は実装の障害ではなく検査先を修正した。証拠は `local-only/domain-migration-20261129/final-http.json`。
- Chromeで新URLのPC1440幅ログイン、SP390幅の再設定と会員案内を実操作・画像目視し、横はみ出しなし。トップから無料/有料案内へのリンクが新URL内にあること、API接続正常を確認。入力・メール送信・実課金・ユーザー登録は行っていない。仮の画面幅指定は解除した。
- `final-machines.json` で両VMの新URL一致、image・その他env・その他config（教材注入ファイルを含む）の変更前指紋との一致を再確認。DB・教材・利用者・履歴の更新なし。
- 旧Netlify URLは引き続き併存する。Cookieは新ドメインへ移行しないため、新URLでは再ログインが必要。

前回の既存GAS/mail単体8件とCORS確認は、対象ソース・新旧origin設定が同一のため元の結果を継承。実メール配送・実ログイン・実購入の確認とは区別する。資料保護検査と差分検査も成功。独立最終レビューdomain_reviewでPASS。stateのgateで受入条件を確認する。ソースと記録は未コミット・未push。

## 旧URLを転送専用化（2026-11-29）

ユーザーが「旧URLにアクセスしたときに新URLにリダイレクト」「できれば旧URLにはアクセスできないように」と追加依頼。`frontend/public/_redirects` の先頭に旧NetlifyホストのHTTPS/HTTPを新URLへ送る強制301ルール2件を追加した。既存APIプロキシ・SPA fallbackの順序と内容を保持。従前の旧URL200併存方針はこの依頼で置き換えた。旧ホスト名は転送入口として残るが、旧URLではHTML・画像・APIを直接提供しない。

現公開版 `6afbad8d61102bdbeab54b6e` と手元の静的生成物121ファイルを公開GETでバイト照合し全一致。これをコピーし `_redirects` だけを差し替え、既存NetlifyサイトID `84ebbdc9-aa4f-427b-a353-1beaeb6cd847` へ静的123ファイルを直接配信した。ソース・原資料・教材・秘密設定をアップロードせず、再ビルド・Git送信・Fly/DB変更も行っていない。Netlify CLIはこのリポジトリのlocal-onlyに導入し、既存の認証を使用した。

配信 `6b0b96abe5b608aa01413e1a` はproduction/ready、公開日時 `2026-11-29T03:06:21.260Z`、errorなし。旧HTTPSのトップ・ログイン・演習パス/複数query・購入完了パス/合成query・既存画像・healthはすべて301で、新ホストへ同じパス/queryを保持したLocation。旧HTTPはNetlify共通のHTTPS化後、新URLへ転送。新URLトップ/healthは200。Chromeで旧HTTPSログインURLのquery/hash保持と、旧HTTPホームのquery/hash保持を確認。SP390で正常表示・横はみ出しなし、仮のviewport指定は解除した。初回SP画像は描画途中のため採用せず描画後に再確認した。実ログイン・実メール・実購入は行わない。

安全な配信・検査記録は `local-only/domain-redirect-20261129/` の `output-comparison.json`、`candidate.json`、`deployment.json`、`published.json`、`http-verification.json`。公開版のダウンロードでは準備処理と保存イベント待機が合わず、ダウンロード管理ページへのアクセスもブラウザーのURLポリシーに拒否されたため、その経路は継続せず、既存生成物の公開版全バイト照合へ切り替えた。

今回変更した追跡対象は `frontend/public/_redirects` と本記録のみ。先行するドメイン設定/レビュー/state/handoffの未コミット変更を保持。資料保護・差分検査成功。コミット・pushは未実施。転送ルールの仕様は [Netlify公式 Redirect options](https://docs.netlify.com/manage/routing/redirects/redirect-options/) の強制転送・query引継ぎに従う。

## Git送信（2026-11-29）

ユーザーの追加依頼「コミット・pushしてください」に基づき、frontend/fly.toml、frontend/public/_redirects、本記録、独立レビュー、state、今回のhandoff3件の計8ファイルをmainへ送信する。先行する未コミット記述は各確認時点の状態。既存のmainとorigin/mainの一致をfetch後に確認。確認済みの本番Netlify配信を維持するためコミットに `[skip netlify]` を付け、再配信は行わない。GitHub CIは通常どおり実行する。原資料・local-onlyの検査/配信物・CLI・秘密値は送信対象外。pre-pushの資料保護フックを維持する。

送信前にドメインtask gate、workflow/state構造、資料保護、差分と対象ファイルを確認する。今回の作業は確認済み設定の送信であり、既存の実画面/API/設定保持検証を継承し、DB操作・実課金・再設定メール配送は行わない。実送信結果とCIの状態はこのチャットの完了報告で示す。
