# 独自ドメイン変更の独立レビュー（2026-11-29）

担当: domain_review（実装担当 root と別担当）。対象: HEAD `65ddb23` を基礎にした `frontend/fly.toml` のURL関連3項目。変更前レビュー時の同ファイル SHA-256: `10b4516ce9dec163da29771d15a84253091ad9a1fa7cc4a0c331024afb7d87ff`。

## 変更前の判定

**条件付き。GAS側のURL一致が未確認であり、3項目の変更だけでは再設定メールの互換性を保証できない。**

- `frontend/server/services/password-reset-mail.ts` はFlyの `FRONTEND_URL` を署名付き配送のoriginへ使用する。`frontend/automation/password-reset/Code.gs:26` はこれをGASのScript Properties `FRONTEND_URL` と完全一致させる。GASが旧URLのままなら配送拒否となるため、同プロジェクトのURLだけを新URLにそろえるか、機能の無効状態を確認して未確認事項に明示する必要がある。秘密鍵・配送先を変更する必要はない。
- 認証は `frontend/server/core/auth.ts` の署名トークンで、URLを署名対象としていない。`BETTER_AUTH_URL` は現行server/appから参照されていない。`useAuth.ts` のCookieはdomain未指定のため新URLでの再ログインが必要で、旧Cookieが自動移行するとはいえない。ユーザー・資格・履歴の変更は不要。
- 新旧の厳密originを `CORS_ORIGINS` に保持する変更は `core/http.ts` と整合する。Netlifyの `/api/*` は従来のFlyへ同一originでプロキシする。Netlify primary変更後の旧URLリダイレクトは公開応答で検証する。
- `payment-checkout.ts` は新規Checkoutの完了・取消・規約等リンクに `FRONTEND_URL` を使用する。既存openセッションは再利用されるため旧URLの戻り先が残り得る。旧URLを200で併存させ、既存の戻り先パス・クエリの機能を保持すれば互換性を保てる。自動転送は必須条件ではない。決済実行や既存セッションの失効をドメイン変更だけのために行う必要はない。
- 設定差分はURL関連3項目だけ。実適用時は既存2VMのimage・その他env・guest・services・mounts等の前後一致、health、DNS、HTTPS、API、PC/SP表示を証拠にする。DB/教材/採点規則/利用者/履歴を書き換える操作は不要。

## レビュー範囲と限界

ソースと差分の読取のみ。教材・原典・秘密値・個人情報を読まず、DBへ接続せず、テストを再実行していない。公開後の適用証拠、実ログイン、GAS実配送、実購入はこの時点では未確認。stateのstatus/startは世代不一致で読取エラーとなったため、状態更新はrootへ一任した。

## 公開後レビュー

`local-only/domain-migration-20261129/after.json` と `cors.json` を独立確認した。既存2VMの3URL設定は一致し、image・その他env・その他configの保持判定はすべてtrue。新旧originのOPTIONSは204で各ACAO一致、不許可originは403でACAOなし。GASは新URLへ保存・再読込確認済みとのrootの報告を運用記録で確認した。旧Netlify URLは200で併存させ、旧Checkoutの戻り先を保持する方針を受入条件とする。新URLへの自動転送は要求しない。

## 最終待機点の判定

**未完了。レビューPASSにはしない。** `docs/domain-migration-20261129.md` の最終待機点とstate世代207を確認した。TLS証明書のSAN不一致が解消しておらず、新URLの公開API・PC/SP確認も未実施。FlyとGASの `FRONTEND_URL` は現時点で新URLのままで、新規Checkoutの戻り先と再設定メールリンクに接続エラーが生じる可能性が残る。

証明書発行まで旧URLへ一時復帰する対応は、GASの保存が自動承認審査に「フォールバックへの明示承認がない」として拒否されたため未実施。審査を回避せず、Flyも旧URLへ戻していない。ユーザーの一時復帰承認待ちである。復帰する場合はFly/GASの `FRONTEND_URL` を同じ旧URLへそろえ、TLS確認後も両方を同期して切り替える必要がある。CORS新旧許可とDNS/Primaryは保持する。

stateのchecks/reviewはいずれもpending、総評価1回目はfailedとして残っており、現状と整合する。GAS実配送・実ログイン・実購入は未確認。完了判定には、TLS有効化、新URLのAPI/画面の確認と運用記録の更新が必要。

## 最終独立レビュー（上の待機点を解消）

**PASS。** 2026-11-29、domain_reviewが `final-machines.json`、`final-http.json`、`ui-verification.json` と運用記録の完了確認を照合した（3証拠はいずれも `local-only/domain-migration-20261129/` 配下）。対象 `frontend/fly.toml` のSHA-256は冒頭のレビュー対象と同一。

- 既存2VMの `BETTER_AUTH_URL` / `FRONTEND_URL` は新URL、CORSは新旧2originで一致。両VMともimage・その他env・その他configの変更前指紋との一致判定がtrueで、注入ファイル数も各1を保持している。変更範囲外を変える必要は認められない。
- 最終HTTP証拠はトップ・ログイン・再設定・会員案内・healthが200、未認証 `/api/v1/me` が401、各exit code 0。運用記録は公開DNSのIPを `--resolve` で指定し、ホスト名・信頼検証を有効にしたHTTPS成功とChrome通常アクセス成功を明示している。誤った検査先の404は最終検査で訂正済み。
- GASの旧URL一時復帰はユーザー承認後に実行され、その後TLS成功を受けてFly/GASとも新URLへ同期し、GASを再読込確認したとの実施担当の報告を運用記録で確認した。承認待ちとTLS不一致の保留理由は解消している。
- PC1440のログインとSP390の再設定・会員案内の操作および画像目視、横はみ出しなし、画面幅の復帰を実施担当が記録している。本レビュー担当は画面を直接操作しておらず、このUI確認は実施担当の証拠記録を照合した範囲である。

このPASSは独自ドメイン接続とURL同期・対象外設定保持の範囲。Cookie移行は行われず新URLで再ログインが必要。実メール配送・実ログイン・実購入は未確認のままで、成功扱いに含めない。既存の関連8単体とCORS結果の継承は対象ソース・設定が同一であるため妥当。DB/教材/利用者/履歴の変更、コミット・pushを本レビューで行っていない。state更新とgateはrootが担当する。
