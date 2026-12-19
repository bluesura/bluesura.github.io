# State・Trigger 統合レビューと StateDef 移行

対象ブランチは `codex/mugen-schema-v2-migration`。初回移行完了時の `e40b5b4b` を起点とした。初回・各バッチの比較基準は上書きせず、旧文と原本のハッシュを引き続き検証する。

## 1. 参照の修復

JSON の旧表記を残し、`src/lib/mugen/links.mjs` で表示先を解決する。

| 旧参照 | 処理 |
| --- | --- |
| State 7ページの34画像、Lifebar 15ページの103画像 | 同名の30ファイルを `/images/State/`、`/images/Lifebar/` から読み込む |
| 84件の `/redirect/` | 元のホスト・記事名・指定プロトコルが特定できた homotaro の旧 Wiki のみ直接リンクにする。外部記事の現存は未確認 |
| HitOverride、Pi | 格納名 HitOverRide、PI に合わせる |
| HitShakeOver の GetHitVar 2件 | 式の表示を維持し、GetHitVar の引数表へ誘導する |
| Lifebar Round の9リンク | RoundState トリガーへ誘導する |
| 旧公式資料の7アンカー | Const、PI、TimeMod、MoveType、ProjContact、ProjGuarded、ProjHit の保存済み name に合わせる |
| StandBy、BeginAction | 空の出典はリンクを作らず、未登録と明記する |

`mugen:check-html` は全261 URL の本文からローカル参照を集め、生成物のファイル名を大文字・小文字まで照合する。HTML の飛び先は id と旧式の a[name] を検査する。外部サイトの稼働確認は行わない。

## 2. 37ページの分類

`sample_code.code` のある14ページと Q&A の補足・出典のある29ページには6ページの重複がある。旧集計はオブジェクトの length を見ていたため、ひな形を数えていなかった。集計結果の `review_fields` は確認対象、`undisplayed_legacy_fields` は公開を見送った部分で、後者がある31ページには内部保存も含む。

### ひな形

| 対象 | 判定と理由 |
| --- | --- |
| AnimElem | 2つの比較書式を短い独立した条件行で示せるため、明示公開 |
| PowerAdd、PowerSet | 毎フレームの無条件実行例。特に PowerSet は0に固定するため、既存のコピペ欄と用途別の例を使用 |
| Cond、IfElse | 引数名が仮の式。構文と実例で説明済み |
| SysVar、SysFVar | 記載済みの参照例と重複 |
| Var、FVar | 参照と代入の副作用が混在。編集済みの使用例を優先 |
| FrontEdge | 端上を含む条件と厳密比較を区別した使用例を優先 |
| Command、HitPauseTime | 遷移先や入力定義、停止中の評価条件が必要。条件説明を伴う例を優先 |
| MatchOver、RoundState | 変数の占有、リセット、監視ステートの前提がある。自動掲載しない |

### Q&A

補足7件と参照15件を表示。確認済みの Elecbyte 資料はローカル保存版へ誘導する。質問全体が internal の26項目は非公開を継続する。

| 対象 | 扱い |
| --- | --- |
| AILevel | readme と履歴を表示。mconsole の補足と参照は保留 |
| Const | 座標変換の補足を表示。参照者を限定しすぎる説明、永続領域の補足は保留 |
| Command、LeftEdge、RightEdge、Power、TeamMode、Var | 公開回答の補足を表示。付属する公開参照も表示 |
| CanRecover、FVar、GameHeight、GameWidth、HitPauseTime、HitShakeOver、PI | 公開回答に付随する参照を表示 |
| LifeSet、AnimExist、BackEdge、BottomEdge、FrontEdge、FrontEdgeBodyDist、FrontEdgeDist、IsHomeTeam、RoundState、ScreenHeight、ScreenWidth、TeamSide、TopEdge、WinPerfect | 該当する補足・参照の親が内部項目。既存の公開回答だけを維持 |

### パラメーターと CNS

全 State Controller の表示定義で省略値、必須・代替指定、読み込み順、共通項目、CNS 行を照合する。HitOverRide の StateNo は旧版の省略値と 1.x の必須指定が併存するため、見出しにも環境差を表示する。RemapPal の Source・Dest は既存の世代別指定を維持する。代替書式に含まれる必須値は書式を選ぶまでコメント行にする。継承・派生・未確認の値も自動で有効にしない。

## 3. StateDef

S・C・A・L・U の5ページに `parameter_set: "statedef"` を追加。既存の13項目を名前で `src/data/statedef.json` と対応づけ、既存順、元の候補表・画像、ページ固有の情報を保持する。HitCountPersist、HitDefPersist の旧文にはかぎ括弧の差があるため、原文は各 JSON に保存する。

省略時の Type=S、MoveType=I、Physics=N と各項目の U を区別した。[Elecbyte 1.0](../../public/MUGEN/document/Official/1.0/cns.html#details-on-statedef)、[1.1 Beta 1](../../public/MUGEN/document/Official/1.1b1/cns.html#details-on-statedef)、[CHAOS の State ファイル解説](https://w.atwiki.jp/mugencns/pages/47.html) を照合した。旧文の継承説は原位置に残した。VelSet の公開表記は資料の「数値の組」に留め、旧 int 指定は保存。Juggle の省略は固定値にせず直前の攻撃への依存を表示する。SprPriority の省略時の維持は公式資料による。旧数値範囲のうち根拠の不十分なものは内部に保持する。

読み込み順は既存の数値と疑問符をそのまま採用した。導入時期は未確認。RoundState 3・4 中のパワー変動の報告にも対象バージョンの裏付けが要る。資料照合と HTML の検査を実機確認として扱わない。

StateDef のひな形では例示用のステート番号1000と選択した Type を指定する。ステート本体は別途記述する。Trigger1、IgnoreHitPause、Persistent は付与しない。State 一覧で5件を独立した見出しにまとめ、従来の URL を維持する。

## 確認結果

- `npm run mugen:validate` は全258件、`npm run mugen:test` は422件に成功。原本・旧フィールドの保持を含む。
- `npm run mugen:inventory` は移行済み239件、対象外の Lifebar 19件。対象内の旧形式と未対応履歴はいずれも0件。内部注記774件を保持。
- `npm run build` は263ページを生成。`npm run mugen:check-html` は261 URL、本文のローカル参照4,511件、代表・一覧245ページを検査。
- ローカルプレビューで StateDef の U と一覧、AnimElem を確認。幅390pxでコード欄内のスクロールと本文幅を確認した。U のコピーは14行で、Type は U、Physics は N、MoveType は I。Helper は28行で、継承項目のコメントと共通2項目を確認した。Power の Q&A、Helper の PosType 画像、Lifebar の Combo の画像も確認した。

次の移行対象は Lifebar の19件。サイト共通の UI・UX は別工程で、目的の項目を見つけて条件や省略値を確認し、必要な行をコピーして制作へ戻るまでの操作を PC とモバイルで見直す。実機確認とそのハーネスの構築はサイト全体の作業後に行う。
