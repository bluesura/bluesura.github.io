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

## 条件式を試せる表示

Trigger の解説でも、ステートコントローラーの発動条件の説明でも、同じ部品に `condition` を渡せます。省略すると従来のグラフと表を表示します。以下は架空の数値を使った例です。

```astro
<MeasurementComparison
  title="体力が100以下になるステップ（模擬データ）"
  measurement={{
    fields: ['Life', 'Power', 'StateNo'],
    focus: 2,
    runs: [
      { name: '例 A', points: [[1, 150, 0, 0], [2, 100, 50, 5000], [3, 95, 60, 5000]] },
      { name: '例 B', points: [[1, 160, 0, 0], [2, null, 60, 5000], [3, 110, 65, 5000]] },
    ],
  }}
  condition={{ trigger: 'Life', operator: 'atMost', min: 0, max: 1000, initial: 100, context: 'StateNo' }}
/>
```

使える比較は次の4通りです。入力範囲はデモで試す数値に合わせて記事ごとに決めます。

| operator | 意味 | 出力する条件式の例 |
| --- | --- | --- |
| `equal` | 等しい | `Trigger1 = Time = 2` |
| `atLeast` | 以上 | `Trigger1 = Power >= 1000` |
| `atMost` | 以下 | `Trigger1 = Life <= 100` |
| `multiple` | 指定値で割った余りが0 | `Trigger1 = (GameTime%27)=0` |

- `trigger` には `fields` にある Time、GameTime、Life、Power、StateNo、Anim、AnimTime、HitCount、Ctrl のいずれかを指定します。その列に使える値は整数と `null` です。自由記述の式やコントローラー本体は受け取りません。
- `min`、`initial`、`max` はこの順に小さいか等しい整数で、−999999〜999999 に収めます。`multiple` の最小値は1以上です。入力が不正な間は条件式を空にしてコピーを無効にします。
- `context` には選択位置と直前のステップの値を表示する別の列を指定します。グラフからは外れ、表には残ります。不要なら `null` を指定します。
- 欠測は「未測定」のまま保持し、成立件数に含めません。JavaScript が無効な場合も初期条件と数値表を参照できます。
- [比較と操作の処理](../../src/lib/mugen/condition-comparison.mjs)と[テスト](../../tests/mugen/condition-comparison.test.mjs)は、選択中の試行を維持し、複数のデモを同じページに置く場合にも対応しています。

この指定は Astro 部品の引数です。記事の JSON スキーマを変更する必要はありません。既存記事にデモを自動挿入する処理もありません。
