# 測定値の比較部品

[MeasurementComparison.astro](../../src/components/content/MeasurementComparison.astro) は、ステップのそろった複数の数値を個別の目盛りで表示します。試行を切り替えても選択中のステップを維持します。グラフのクリック、スライダー、前後のボタン、指定ステップへのジャンプに対応し、JavaScript が使えない場合も表で参照できます。

## 使い方

次の数値は部品の使い方を示す架空の値です。既存の記事やドキュメント JSON に組み込む処理はありません。

```astro
---
import MeasurementComparison from '../components/content/MeasurementComparison.astro';
---
<MeasurementComparison
  title="座標と速度の比較（模擬データ）"
  measurement={{
    fields: ['位置 X', '速度 X'],
    focus: 6,
    runs: [
      { name: '例 A', points: [[4, -1.5, 0], [5, 0, null], [6, 3, 3]] },
      { name: '例 B', points: [[5, 0, 1], [6, 1, 1]] },
    ],
  }}
/>
```

- `fields` は1〜4個の異なる項目名です。必要に応じて単位を添えます。
- `runs` は1〜8試行です。名前は重複できません。各試行には1〜500点を指定します。
- 各点は非負の整数のステップ番号に続けて、項目順に数値または欠測を示す `null` を並べます。ステップ番号は昇順で重複を許しません。負数や小数、0は測定値として保持します。
- `focus` はいずれかの試行に存在する初期ステップです。指定する位置がない場合は `null` を使います。
- 選択位置は全試行のステップの和集合から選びます。欠測値と飛び越した区間は線を切り、他の試行や前後の点から値を補いません。

[描画処理](../../src/lib/mugen/measurement.mjs) と [スタイル](../../src/styles/measurement.css) はローカルでの表示確認にも利用できます。`mountComparison(root, measurement, onSelect)` の第3引数には、選択した試行番号（0始まり）、ステップ、該当する点を `{trial, step, point}` で受け取る関数を渡せます。試行にそのステップがないときは `point` が `undefined` です。

## 掲載範囲

入力値は表と HTML 属性に含まれます。表示用に確認した数値とラベルだけを渡し、生の記録や非公開の情報を置かないでください。掲載の判断、仕様の検証、画像との対応はこの部品の外で行います。既存の `npm run mugen:test` で [共通部品のテスト](../../tests/mugen/measurement.test.mjs) を実行できます。
