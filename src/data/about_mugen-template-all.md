# MUGEN ドキュメントJSONテンプレート仕様ガイド (改訂版)

### Lifebar の設定・解説

`src/content/lifebars/` では旧フィールドを保持し、`page.engine` は `mugen`、`page.introduced_in` は根拠のあるビルド ID または `null` とします。[Lifebar の移行記録](../../docs/mugen-document-schema/LIFEBAR.md) に対象範囲と検証手順があります。

- `lifebar.kind` は `section`（fight.def の設定）または `guide`（`htm` の解説）です。`lifebar.topic` は `resources`、`gauges`、`portraits`、`names`、`match`、`guides` のいずれかです。解説には `guides` を使います。`lifebar.summary` は一覧と本文冒頭に共用する短い説明です。
- 設定には `lifebar.example` が必須です。`description` に目的・前提、`environment` にエンジンと対象系列、`source` に公開する `quote[].id`、`code` に改行ごとの文字列配列を指定します。先頭行は `group` と同じ見出し、以降は値の入った設定行です。解説では BeginAction に限り番号付き見出しと5項目のフレーム行を使えます。
- `sample_code.code` の旧書式は閲覧用です。コピー対象は `lifebar.example.code` のみです。項目名を従来のアンカーとして使います。解説に残る空の `parameter` は表示しません。

> 統合レビュー後の追加仕様は [公開項目と StateDef](../../docs/mugen-document-schema/INTEGRATION_REVIEW.md) を参照してください。旧フィールドと内部資料は引き続き保持します。

### StateDef の姿勢指定

既存の `category: "statetype"` に `parameter_set: "statedef"` を追加します。`state` は S / C / A / L / U のいずれかです。既存の13項目を原位置に残し、`src/data/statedef.json` から名前で共通の表示順・省略値・読み込み順・説明を取得します。各ページの `parameter[].documentation` は同名の共通訂正より優先します。ステートコントローラー専用の共通2項目は追加しません。ひな形の Type は選択した姿勢です。省略値は全5ページで S です。

> 2026-09-06: 旧形式を維持したまま v2 の任意フィールドを段階導入しています。新しい入力規則・新旧の優先順位は [v2 採用仕様](../../docs/mugen-document-schema/ADOPTION.md)、移行状況は [STATUS.md](../../docs/mugen-document-schema/STATUS.md) を参照してください。以下の旧フィールドは引き続き有効です。

> 2026-09-07: `research` と `visibility: internal` の注記、`evidence` / `load_priority_evidence` は JSON に保持し、HTML へ出力しません。検証済みと公開可否は別に管理します。具体的な既定値の書式を曖昧な説明へ置き換えないでください。

> 2026-09-08: `parameter[].documentation` の `value` / `description` で、旧文を原位置に残して公開用ラベル・本文を訂正できます。指定項目のみ表示に優先し、`documentation.evidence` は内部記録です。[説明の訂正手順](../../docs/mugen-document-schema/EDITORIAL_GUIDE.md) を参照してください。

> 2026-09-09: ルートの `documentation: { description, evidence? }` でページ概要も訂正できます。旧 `description` を保持し、詳細・一覧・説明用メタ情報には公開本文を使います。`code_sample[].visibility: "internal"` は、例を JSON に保持したまま HTML から外します。

> 2026-10-01: `parameter[].documentation.parameter_type` に `required` / `optional` / `instead` を指定すると、旧 `parameter_type` を保持したまま公開見出しと CNS コピペ欄の必須・任意扱いを訂正できます。`Width` の旧必須表記と公式資料の任意指定の差に使用しています。

> 2026-10-02: 引用元の `quote[].visibility: "internal"` は JSON 内の参照だけに使い、HTML の引用記事一覧から外します。省略時は従来どおり公開します。

> 2026-10-02: `parameter[].documentation.type` で公開する型を訂正できます。旧 `type` は原位置に保持します。`AppendToClipboard.Params` の旧 `string` を数値式へ訂正する用途です。

> 2026-10-03: `parameter[].variants[].parameter_type` で環境別の必須・任意・代替指定を記録できます。RemapPal の1.0必須 / 1.1任意が使用例です。異なる指定条件を持つ項目は見出しで世代依存を示し、CNS欄は環境確認付きのコメント行にします。

> 2026-10-03: `parameter[].visibility` / `arguments[].visibility` は `public` / `internal`。省略時は公開です。内部項目は詳細・一覧・CNS欄・読み込み順表へ出力せず、説明・省略値・読み込み順・検証記録をJSONへ保持します。AfterImage.Alphaが使用例です。

> 2026-10-04: `parameter[].documentation.possible_value` で公開候補リスト・表を訂正できます。旧候補は原位置に保持します。非空文字列の配列か、非空文字列の行配列を指定し、混在形式は拒否します。`hide_legacy` に旧 `possible_value` を含めても、明示した訂正表は表示します。AssertSpecialが使用例です。

> 2026-10-04: ルートの `documentation.syntax` / `documentation.associated_state` で公開構文・関連ステコンを訂正できます。旧配列は原位置に保持し、詳細・Trigger一覧の構文には訂正値を使います。syntaxは非空文字列の非空配列、associated_stateは非空文字列の配列で、`[]`なら関連ステコンを非表示にします。descriptionは引き続き必須です。SysVar/SysFVarの旧式中代入・未定義関連IDの訂正が使用例です。

> 2026-10-06: `documentation.associated_trigger` で公開する関連トリガーのリンクも訂正できます。旧 `associated_trigger` は原位置に保持し、未指定なら従来の配列、`[]`なら関連トリガーを非表示にします。非空文字列の配列を使用し、descriptionは必須です。BackEdgeの存在しないCameraPosページへのリンクをCameraPosXへ訂正しています。

> 2026-10-06: `documentation.associated_trigger` で公開する関連トリガーのリンクも訂正できます。旧 `associated_trigger` は原位置に保持し、未指定なら従来の配列、`[]`なら関連トリガーを非表示にします。非空文字列の配列を使用し、descriptionは必須です。BackEdgeの存在しないCameraPosページへのリンクをCameraPosXへ訂正しています。

このドキュメントは、`mugen-template-all.json` の各フィールドに入力すべき情報を定義した仕様書です。
LLM（大規模言語モデル）への指示や、ドキュメントデータベース構築時のリファレンスとして利用してください。

## 基本フォーマットルール
*   **HTMLタグ:** `description` や `summary` 等のテキストフィールドでは `<p>`, `<code>`, `<ul>`, `<b>` などのHTMLタグが使用可能です。
*   **配列:** `[]` で囲まれた項目は複数設定可能です。
*   **空データ:** 該当情報がない場合は空文字 `""` または空配列 `[]` とします。
*   **単語:** tickはフレームという言葉に置き換えます。

---

## 1. `page` オブジェクト (メタデータ)
ドキュメントページ全体の管理情報です。

| キー | 説明 | 入力例 |
| :--- | :--- | :--- |
| `title` | ページの親タイトル（大分類）。 | `"MUGEN State Controller"`, `"MUGEN Trigger"` |
| `subtitle` | このページの主題（小分類）。 | `"HitDef"`, `"Alive"` |
| `target` | 対象となるオブジェクト（実行者）。 | `"実行者自身"`, `"ステート実行者自身"` |
| `category` | 検索用カテゴリタグ（配列）。 | `["攻撃", "ダメージ"]`, `["ステータス", "生存判定"]` |
| `version` | 実装されたMUGENバージョン（YYYY.MM.DD形式推奨）。 | `"2002.04.14"`, `"1.0"`, `"1.1"` |
| `update` | 文書の最終更新日。 | `"2025.01.01"` |
| `type` | ドキュメントの種類。通常は `"document"`。 | `"document"` |
| `level` | ドキュメントの深度レベル（1:基礎 ～ 5:詳細）。 | `"3"` |
| `contributor` | **[追記]** ドキュメントの貢献者・作成者（配列）。 | `["AuthorName"]` |

---

## 2. 基本識別子・概要
ドキュメントの核となる識別情報と説明です。

| キー | 説明 | 入力例 |
| :--- | :--- | :--- |
| `title` | 項目名（ファイル名や機能名）。 | `"HitDef"`, `"AfterImage"` |
| `group` | **[非推奨]** 旧仕様のプロパティ。 | `"HitDef"` |
| `category` | 機能分類。`state`, `trigger` など。 | `"state"`, `"trigger"` |
| `state` | ステートコン名（ステコンの場合のみ）。 | `"HitDef"` |
| `trigger` | トリガー名（トリガーの場合のみ）。 | `"Const"` |
| `summary` | **[非推奨]** 簡潔な要約（1行程度）。 | `"<p>指定した番号が存在するか判定します。</p>"` |
| `description` | 詳細な説明文。HTMLタグ使用推奨。 | `"<p><code>AIR</code>ファイルで設定されている...</p>"` |
| `htm` | **[追記]** 補足用の生HTMLデータが必要な場合に使用。 | `"<div class='note'>...</div>"` |

### 画像・構文定義

| キー | 説明 | 構造・例 |
| :--- | :--- | :--- |
| `images` | **[追記]** 解説用のトップレベル画像（フロー図など）。 | `[{"src": "path.png", "width": "100", "height": "100", "alt": "図解"}]` |
| `syntax` | 使用構文。トリガーの場合に特に重要。 | `["Const(Data.Life)", "Const(Data.Attack)"]` |

---

## 3. パラメータ構成 (`parameter` 関連)

ステートコントローラー等の引数定義です。全体の構成定義と、詳細定義に分かれます。

### 3.1 パラメータ構成概略 (`default_parameter`, `load_parameter`) **[追記]**

| キー | 説明 | 入力例 |
| :--- | :--- | :--- |
| `default_parameter` | **[非推奨]** 必須・任意引数のサマリ情報。 | |
| └ `required_parameter` | **[非推奨]** 必須パラメータ名のリスト。 | `["Attr", "HitFlag"]` |
| └ `optional_parameter` | **[非推奨]** 省略可能なパラメータ名のリスト。 | `["GuardFlag", "Time"]` |
| └ `instead_parameter` | **[非推奨]** 代替可能なパラメータ（どちらか必須など）。 | `["Time / Value"]` |
| **`load_parameter`** | **[非推奨]** 読み込み順序に特段の意味がある場合に使用。 | |
| └ `parameter` | **[非推奨]** 読み込まれるパラメータ順序のリスト。 | `["Attr", "Damage", "Time"]` |

### 3.2 パラメータ詳細 (`parameter` 配列)

個々のパラメータの詳細仕様です。

| キー | 説明 | 入力例 |
| :--- | :--- | :--- |
| `parameter` | パラメータ名。 | `"Attr"`, `"Damage"` |
| `value` | 値の意味（ラベル）。 | `["ヒットダメージ", "ガードダメージ"]` |
| `type` | データの型（int, float, string, boolean）。 | `["int", "int"]` |
| `description` | 詳細説明。HTML可。 | `"<p>ヒット時のダメージを指定します。</p>"` |
| `min_value` / `max_value` | 数値の最小・最大制限。 | `["0"]`, `["255"]` |
| `parameter_type` | 必須か任意か。 | `"required"`, `"optional"` |
| `default_value` | 省略時の既定値。 | `["0, 0"]` |
| `possible_value` | 選択肢リスト（`[値, 説明]` の配列）。 | `[["S", "立ち"], ["C", "屈み"]]` |
| `load_priority` | 読み込み・処理の優先度。 | `["1"]` |
| `associated_trigger` | **[追記]** このパラメータに関連するトリガー。 | `["GetHitVar(damage)"]` |
| `media` | 解説用の画像・動画情報オブジェクト。 | (下記参照) |

**`media` オブジェクト構造:**
```json
"media": {
    "image": [ {"title": "図解", "file": "fig.png", "width": "...", "height": "..."} ],
    "video": [ {"title": "例", "file": "video.mp4"} ],
    "youtube": [ {"title": "挙動例", "file": "YoutubeID"} ]
}
```

---

## 4. 関連・履歴情報

| キー | 説明 | 入力例 |
| :--- | :--- | :--- |
| `associated_trigger` | 関連するトリガー名ID。 | `["MoveContact", "InGuardDist"]` |
| `associated_state` | 関連するステートコン名ID。 | `["ReversalDef"]` |
| `quote` | 出典・参考文献（Wikiなど）。 | `[{"title": "Wiki", "url": "http://..."}]` |

### バージョン管理 (`version`)
機能の実装や仕様変更が行われたバージョンを記録します。

```json
"version": [
    {
        "no": "MUGEN 1.0",
        "content": "AILevelトリガーが正常に機能するよう修正されました。",
        "blockquote": "http://official.site/update_log"
    },
    {
        "no": "MUGEN 1.1 Beta 1",
        "content": "Zoom機能（Camera設定）に関わるパラメータが追加されました。",
        "blockquote": ""
    }
]
```

---

## 5. サンプルコード・FAQ

### コード記述 (`sample_code` vs `code_sample`)

*   **`sample_code` [追記]:** 最も標準的な構文の「ひな形」を記述します。
    State・Trigger では確認後に `sample_code.visibility` を `"public"` にした場合のみ表示します。省略時と `"internal"` は保存のみです。`sample_code.description` に使い方の補足をプレーンテキストで追加できます。Lifebar の設定一覧にはこの規則を適用しません。
    ```json
    "sample_code": {
        "code": [
            "[State 100, HitDef]",
            "Type = HitDef",
            "Trigger1 = !Time",
            "Attr = S, NA"
        ]
    }
    ```

*   **`code_sample`:** 具体的な使用例（ユースケース）を複数記述します。

    `visibility: "internal"` の例は公開しません。本文・画像・動画・空白以外のコードがすべて欠けている例は、題名だけを表示せず原本に残します。解説や図だけの例はその内容を表示し、空のコード枠とコピー操作を省きます。表示できる例がない場合は使用例の目次も省きます。

    ```json
    "code_sample": [
        {
            "title": "喰らい状態の時に残像を消す",
            "description": "ステートが自動で移行しても消去されます。",
            "code": [
                "[State -2, 残像消去]",
                "Type = AfterImage",
                "Trigger1 = MoveType = H",
                "Time = 0"
            ],
            "media": { ... },
            "visibility": "public"
        }
    ]
    ```

    `visibility` は `public` / `internal`。省略時は公開します。誤りや前提不足が見つかった既存例は、コードや説明を削除せず `internal` にして検証・訂正まで HTML から外せます。検証済みでも掲載不要な例は内部のまま保持できます。

### FAQ (`qanda`) **[改訂]**
質問 (`q`)、回答 (`a`) に加え、補足 (`c`) や参照 (`r`) が設定可能です。

`qanda[].visibility: "internal"` は補足・参照を含む質問全体を非表示にします。公開する質問では `hide_legacy: ["c"]` や `["r"]` で旧補足または旧参照を個別に保留できます。`r[].visibility: "internal"` は該当する参照だけを非表示にします。内部の検証記録は `evidence` に保存してください。

```json
"qanda": [
    {
        "q": "他のキャラクターの残像が表示されない。",
        "c": "設定ミスが原因の場合が多いです。",
        "a": "<p>mugen.cfgのAfterImageMaxの数値を増やしてください。</p>",
        "r": [
            {"title": "Config設定", "url": "http://..."}
        ]
    }
]
```

---

## 付録: MUGEN・IKEMEN バージョン年表

ドキュメント作成時に `version` フィールドへ記入する際の参考資料です。

| 公開時期 (年月日) | バージョン名 | 区分 | 概要・主な特徴 |
| :--- | :--- | :--- | :--- |
| 1999-07-27 | **DOS MUGEN**<br>(初期公開) | 公式 | 初期の一般公開。MUGENの歴史的起点。 |
| 2001-05-02 | **DOS 最終**<br>(v2001.04.14 Beta) | 公式 | DOS系の最終版扱いとして整理されることが多い。 |
| 2001-11-04 | **Linux版 初期**<br>(v2001.11.01 Beta) | 公式 | Linux移行の最初期バージョン。 |
| 2002-04-21 | **Linux版 最終公開**<br>(v2002.04.14 Beta) | 公式 | Elecbyteが一般公開した最後のLinuxベータ版。 |
| 2002年ごろ | **WinMUGEN**<br>(v2002.04.14) | 公式 | 当初は寄付者向け非公開配布。後に広く流通し、非公式パッチ文化の土台となった**「無印」**版。 |
| 2004年 | **No Limit Patch**<br>(WinMUGENハック) | 非公式 | WinMUGENの制限（登録人数等）を解除するハックが普及した時期。 |
| 2007年 | **WinMUGEN Plus**<br>(WinMUGENハック) | 非公式 | 高解像度化や制限解除を含んだハック版。長らく事実上の標準として使われた。 |
| 2003年〜2009年 | (公式活動停止期間) | — | 公式の沈黙により、コミュニティ主導の制作・改造が加速した期間。 |
| 2009-09-21 | **MUGEN 1.0 RC1** | 公式 | **Elecbyte復活**。以降RCを重ねてHD画質対応などの機能拡張が行われた。 |
| 2011-01-18 | **MUGEN 1.0**<br>(安定版) | 公式 | 1.0系列の正式版。「最後の安定版」として現在も参照される。 |
| 2013-05 | **MUGEN 1.1 alpha**<br>(流出ビルド) | 公式 | 正式公開前にalpha 4などが流出した時期。 |
| 2013-08-07 | **MUGEN 1.1 Beta 1** | 公式 | **Zoom機能**やPNG透過など描画周りが強化されたバージョン。 |
| 2013-08-11 | **MUGEN 1.1 Beta 1 Patch 1** | 公式 | **公的に入手できる最後の公式リリース**。以降、Elecbyteは再び沈黙。 |
| 2010-07-10 | **IKEMEN**<br>(旧版/Vanilla) | 派生 | MUGEN互換の別実装エンジン。**ネット対戦**機能を備え、新時代の起点となった。 |
| 2016年ごろ〜 | **IKEMEN GO** | 派生 | プログラミング言語Goで**完全に書き直された**現代版IKEMEN。 |
| 2023-01-20 | **IKEMEN GO Rollback** | 派生 | 快適なネット対戦を実現するRollback netcodeのオープンαが話題化。 |
| 2023-10-28 | **IKEMEN GO v0.99.0** | 派生 | GitHub上のリリースタグ。現在はNightlyビルド等で開発が継続中。 |

> 2026-10-09: `documentation.parameter_anchor_indices` はパラメーター名から非負整数への任意マップです。新項目の追加後も既存の見出しリンクを維持する必要がある場合に、旧アンカーの位置番号を固定します。共通項目の合成・内部項目の除外後も優先されます。CNS・公開メタ情報には出力しません。未指定なら従来の位置番号を使います。
