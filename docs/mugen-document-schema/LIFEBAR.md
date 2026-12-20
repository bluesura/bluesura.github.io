# Lifebar 移行記録

対象は Elecbyte MUGEN の設定16件と解説3件です。設定の207項目を従来の名前と順序で掲載し、一覧から全19件と既存の Tips に移動できます。新しい項目は[現行ガイド](../../src/data/about_mugen-template-all.md)に従います。

## 比較基準

先に LifeBar・Round・BeginAction でスキーマ、生成ページ、旧リンクと既存テストを確認しました。初回の比較基準は `tests/mugen/baseline`、他の16件は次の各 `tests/mugen/batches/<id>` に保存しています。追加内容は同名の `scripts/mugen/plans/<id>.json` にあります。

| ID | 対象 |
| --- | --- |
| lifebar-resources | Files、FightFx、PowerBar |
| lifebar-match | Time、Combo、WinIcon |
| lifebar-portraits | Face、SimulFace、TurnsFace、SimulLifeBar |
| lifebar-names | Name、SimulName、TurnsName、TurnsLifeBar |
| lifebar-guides | Format、MakeFont |

## 表示と根拠

- 設定16件と BeginAction に編集用の部分例を載せています。画像番号、フォント、座標などは利用する素材に合わせて調整します。空欄や旧世代の記述が混在する旧書式は「旧資料・書式一覧」で参照できます。
- [MUGEN 1.0 同梱の fight.def](https://github.com/fanyer/mugen/blob/b6885c654ba830157f5dd4f257bebfa738300df3/data/fight.def#L455-L596) の説明に基づき、表示部品の省略値を `src/lib/mugen/lifebar.mjs` で共用しています。`parameter[].default` があれば優先します。FightFx の Scale と Combo の DisplayTime は部品共通の扱いから除外しました。設定例の数値だけでは省略値を確定しません。
- [1.0 RC6 の履歴](../../public/MUGEN/document/Official/1.0/history.html#version-1-0-rc6) に基づき FightFx の追加ビルドを登録しました。他の18件は未確定です。旧 `page.version` は原資料として残しています。
- Round の旧 Q&A にあった時系列表を公開し、`./Round.html#RoundState` を元の表に戻しました。トリガーへの参照は表の直前にあります。旧資料の Win.Time は 0、同梱例は 60 です。省略時の値と表のフレーム数は実機未確認です。
- BeginAction と MakeFont の旧見出しはページ見出しに統合し、画像・動画への参照、文字表、応用例のアンカーを維持します。Format は printf の参考表です。各書式指定子の対応範囲は未確認です。
- MakeFont の旧本文にある出典5件は、更新履歴とともに `quote` で管理します。旧 `htm` は原資料として残し、5件の題名とリンク先がすべて公開用の出典と一致するときだけ、本文中の引用欄を末尾の「引用記事」にまとめます。

## 再検査

`npm run mugen:validate` と `npm run mugen:test` で新旧データと追加差分を確認します。`npm run build` の後に `npm run mugen:check-html` で全記事と一覧、リンク先、画像、設定例、項目別の本文と省略値、旧書式と解説本文を照合します。`npm run mugen:inventory` の集計には共通の省略値を含め、解説記事の空欄は除きます。実機検証は後続工程です。
