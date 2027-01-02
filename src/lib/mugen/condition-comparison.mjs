import { measurementModel, mountComparison, stepAxis } from './measurement.mjs';

// Only complete, argument-free integer trigger names can reach the copy field.
const triggers = new Set(['Time', 'GameTime', 'StateNo', 'Life', 'Power', 'Anim', 'AnimTime', 'HitCount', 'Ctrl']);
const labels = new Map([['equal', 'と等しい'], ['atLeast', '以上'], ['atMost', '以下'], ['multiple', 'の倍数']]);
const keys = ['trigger', 'operator', 'min', 'max', 'initial', 'context'];

export function conditionModel(input, rule) {
  const { fields, runs } = measurementModel(input);
  if (!rule || Array.isArray(rule) || typeof rule !== 'object' ||
      Object.keys(rule).some(key => !keys.includes(key)) || !keys.every(key => Object.hasOwn(rule, key))) {
    throw new TypeError('Expected a condition with explicit limits and no extra fields');
  }
  const { trigger, operator, min, max, initial, context } = rule;
  if (!triggers.has(trigger) || !fields.includes(trigger) || !labels.has(operator) ||
      (context !== null && (!fields.includes(context) || context === trigger)) ||
      ![min, max, initial].every(Number.isSafeInteger) || min < -999999 || max > 999999 ||
      min > initial || initial > max || (operator === 'multiple' && min < 1)) {
    throw new TypeError('Invalid trigger, context, comparison or range');
  }
  const column = fields.indexOf(trigger) + 1;
  for (const run of runs) {
    if (run.points.some(p => p[column] !== null && !Number.isSafeInteger(p[column]))) {
      throw new TypeError('Condition requires integer observations');
    }
  }
  return rule;
}

// Treat missing samples as unknown. No expression parsing or execution.
export function conditionResult(input, rule, trial, raw) {
  const { trigger, operator, min, max } = conditionModel(input, rule);
  if (!Number.isInteger(trial) || !input.runs[trial]) throw new RangeError('Invalid trial');
  if (typeof raw !== 'string' || !/^(?:0|-?[1-9][0-9]{0,5})$/.test(raw)) return null;
  const n = Number(raw);
  if (n < min || n > max) return null;
  const symbol = {equal: '=', atLeast: '>=', atMost: '<='}[operator];
  const code = 'Trigger1 = ' + (operator === 'multiple' ? '(' + trigger + '%' + n + ')=0' :
    trigger + ' ' + symbol + ' ' + n);
  const column = input.fields.indexOf(trigger) + 1;
  const values = new Map(input.runs[trial].points.map(p => [p[0], p[column]]));
  const steps = stepAxis(input).map(step => {
    const value = values.get(step);
    const match = value == null ? null : operator === 'multiple' ? value % n === 0 :
      operator === 'atLeast' ? value >= n : operator === 'atMost' ? value <= n : value === n;
    return { step, match };
  });
  return { code, steps };
}

function el(tag, parent, text, className) {
  const child = document.createElement(tag);
  if (text !== undefined) child.textContent = text;
  if (className) child.className = className;
  parent.append(child);
  return child;
}

function button(parent, title, action) {
  const control = el('button', parent, title);
  control.type = 'button';
  control.onclick = action;
  return control;
}

// All controls belong to one instance. Navigation outside the widget is the caller's decision.
export function mountCondition(root, input, rule, onSelect = () => {}) {
  const { trigger, operator, min, max, initial, context } = conditionModel(input, rule);
  const axis = stepAxis(input);
  const contextIndex = context === null ? -1 : input.fields.indexOf(context);
  const shown = { ...input, fields: input.fields.filter((_, i) => i !== contextIndex),
    runs: input.runs.map(run => ({ name: run.name,
      points: run.points.map(p => p.filter((_, i) => contextIndex < 0 || i !== contextIndex + 1)) })) };
  const wrapper = document.createElement('div');
  wrapper.className = 'mc-demo';
  const chart = el('div', wrapper);
  const panel = el('div', wrapper, undefined, 'mc-panel');
  const line = el('div', panel, undefined, 'mc-row');
  const state = el('strong', line);
  const jumps = el('div', line, undefined, 'mc-actions');
  const edit = el('div', panel, undefined, 'mc-row');
  const label = el('label', edit, trigger + ' が ');
  const field = el('input', label);
  field.type = 'number';
  field.min = String(min); field.max = String(max); field.step = '1';
  field.value = String(initial);
  label.append(' ' + labels.get(operator) + (operator === 'equal' ? 'とき' : 'のとき'));
  const codeRow = el('div', panel, undefined, 'mc-row mc-code');
  const code = el('input', codeRow);
  code.readOnly = true;
  code.setAttribute('aria-label', 'コピーする CNS の条件式');
  const copy = button(codeRow, 'コピー', async () => {
    const text = code.value;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (text === code.value) notice.textContent = 'コピーしました';
    } catch {
      if (text !== code.value) return;
      code.focus(); code.select();
      notice.textContent = '選択した行を手動でコピーしてください。';
    }
  });
  const notice = el('output', panel);
  const message = el('p', panel);
  message.setAttribute('role', 'status');
  const list = el('div', panel, undefined, 'mc-steps');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', '条件を調べるステップ');
  el('small', panel, '緑の下線は条件成立、青い枠は選択中の位置です。番号を押すとグラフも移動します。');
  const jump = step => {
    const index = axis.indexOf(step);
    if (index < 0) return;
    const slider = chart.querySelector('input[type=range]');
    slider.value = String(index);
    slider.dispatchEvent(new Event('input'));
  };
  const buttons = axis.map(step => button(list, String(step), () => jump(step)));
  if (input.focus !== null) {
    for (const [diff, title] of [[-1, '直前'], [0, '基準点'], [1, '直後']]) {
      const step = input.focus + diff;
      if (axis.includes(step)) button(jumps, title, () => jump(step)).title = 'ステップ ' + step;
    }
  }
  let selected;
  function refresh() {
    const { trial, step } = selected;
    const result = conditionResult(input, rule, trial, field.value);
    notice.textContent = '';
    field.setAttribute('aria-invalid', String(!result));
    copy.disabled = !result;
    code.value = result?.code ?? '';
    list.hidden = !result;
    if (!result) {
      message.textContent = min + '〜' + max + ' の整数を入力してください。';
      return;
    }
    let hit = 0, missing = 0, current;
    result.steps.forEach(({step: s, match}, i) => {
      const b = buttons[i];
      const status = match === null ? '未測定' : match ? '成立' : '不成立';
      if (match) hit++;
      if (match === null) missing++;
      if (s === step) current = status;
      b.title = 'ステップ ' + s + '　' + status;
      b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', String(s === step));
      b.dataset.match = String(match);
    });
    message.textContent = 'ステップ ' + step + '　' + current + '　／　成立 ' + hit + ' か所' +
      (missing ? '　未測定 ' + missing + ' か所' : '');
  }
  button(edit, '使用例に戻す', () => { field.value = String(initial); refresh(); });
  mountComparison(chart, shown, ({ trial, step }) => {
    selected = { trial, step };
    const points = input.runs[trial].points;
    const at = s => points.find(p => p[0] === s);
    const now = at(step);
    if (context !== null) {
      const previous = at(step - 1)?.[contextIndex + 1], current = now?.[contextIndex + 1];
      state.textContent = context + ' ' + (current == null ? '未測定' :
        previous == null || previous === current ? current : previous + ' → ' + current);
    } else state.textContent = 'ステップ ' + step;
    refresh();
    onSelect({ trial, step, point: now });
  });
  field.oninput = refresh;
  root.replaceChildren(wrapper);
  return { jump, selectTrial(i) {
    if (Number.isInteger(i) && input.runs[i]) chart.querySelectorAll('.ms-actions button')[i].click();
  } };
}
