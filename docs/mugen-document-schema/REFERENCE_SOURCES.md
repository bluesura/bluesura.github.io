# MUGEN の資料と確認状況

記事からたどれる原文と、原文で確認できた範囲を記録します。掲載先は[資料室](../../src/pages/resources.astro)です。配布版の表示名と動作確認済みのビルドは別に記録します。

## 対戦中の操作

原文は各 README の「IV. Game HotKeys」です。行番号はリポジトリ内の保存版に対応します。

| 資料 | Pause / ScrollLck | F12 / Ctrl-C / Ctrl-D |
| --- | --- | --- |
| [2002.04.14](../../public/MUGEN/document/Official/2002.04.14/readme.txt#L375) | 382–383 | 399–402 |
| [1.0](../../public/MUGEN/document/Official/1.0/readme.txt#L393) | 400–401 | 418–421 |
| [1.1 Alpha 4](../../public/MUGEN/document/Official/1.1a4/readme.txt#L396) | 403–404 | 421–424 |
| [1.1 Beta 1](../../public/MUGEN/document/Official/1.1b1/readme.txt#L396) | 403–404 | 421–424 |

1.0 と 1.1 Beta 1 の説明に従い、常用キーと `AllowDebugKeys` の影響を受けるデバッグ用キーを分けて案内します。2002.04.14 の記述を Windows 向けの各派生版に一括適用しません。

- 原典は Elecbyte の [1.0 README](https://www.elecbyte.com/mugendocs/readme.txt) と [1.1 Beta 1 README](https://www.elecbyte.com/mugendocs-11b1/readme.txt) です。リンク切れに備えて上記の保存版を参照します。
- [F12 の保存形式](../../src/pages/resources.astro) は未確認です。README には PCX のファイル名が残っています。一方、[1.0 RC4 の変更履歴](../../public/MUGEN/document/Official/1.0/history.html#L397-L406) は PNG 保存の実装を記載しています。実測時には本体・設定ごとにファイル名と実際の形式の両方を記録します。
- コマ送りの観測では [Time](../../public/MUGEN/document/Official/1.0/trigger.html#time) と [GameTime](../../public/MUGEN/document/Official/1.0/trigger.html#gametime) を別々に扱います。録画枚数からゲーム内時間を推定しません。
- 同梱素材の使用前に [1.0 のサンプル一覧と利用条件](../../public/MUGEN/document/Official/1.0/readme.txt#L532) と [1.1 Beta 1 の該当箇所](../../public/MUGEN/document/Official/1.1b1/readme.txt#L535) を確認します。KFM の通常版と高解像度版を区別します。

## 実機未確認の安全上の報告

資料室の `#clipboard-report` は管理者からの報告と [CNS Lint の公開版](../../public/Tools/cnslint.html) の旧版向け警告を基にしています。警告の存在だけでは影響範囲や再現性は確定できません。該当版、症状の概略、避け方、確認状況だけを掲載し、危険な入力や再現手順を含めません。

追記時は出典、対象の版、確認できた事実、未確認点、関連する記事、更新の根拠を記録します。実測を確認できた項目は各記事に根拠と範囲を移し、資料室にはその記事への案内を残します。資料と実測が食い違う場合は両方を残します。[ADOPTION.md](ADOPTION.md) の `evidence` と `tested_on` に従います。
