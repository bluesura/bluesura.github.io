// The same module runs in Astro and in a local, self-contained review.
// Accept numeric series only. Article text, raw reports and media stay outside the model.
function exact(object, keys) {
  return object && typeof object === 'object' && !Array.isArray(object)
    && Object.keys(object).every(k => keys.includes(k)) && keys.every(k => Object.hasOwn(object, k));
}

const label = value => typeof value === 'string' && value.trim() && value.length <= 48;
const bounded = (items, max) => Array.isArray(items) && items.length > 0 && items.length <= max;
const unique = items => new Set(items).size === items.length;

export function measurementModel(input) {
  if (!exact(input, ['fields', 'focus', 'runs']) || !bounded(input.fields, 4)
      || !input.fields.every(label) || !unique(input.fields) || !bounded(input.runs, 8))
    throw new TypeError('Invalid measurement configuration');
  const { fields, focus, runs } = input;
  for (const run of runs) {
    if (!exact(run, ['name', 'points']) || !label(run.name) || !bounded(run.points, 500))
      throw new TypeError('Invalid run');
    for (const [i, point] of run.points.entries()) {
      if (!Array.isArray(point) || point.length !== fields.length + 1
          || !Number.isSafeInteger(point[0]) || point[0] < 0
          || (i && point[0] <= run.points[i - 1][0])
          || !point.slice(1).every(v => v === null || (Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER)))
        throw new TypeError('Expected ordered steps with finite numeric values or explicit nulls');
    }
  }
  if (!unique(runs.map(r => r.name)) || (focus !== null && !runs.some(r => r.points.some(p => p[0] === focus))))
    throw new TypeError('Invalid run names or focus');
  return input;
}

// No fallback to a different step on a trial change. A missing point stays missing.
export function stepAxis({ runs }) {
  return [...new Set(runs.flatMap(r => r.points.map(p => p[0])))].sort((a, b) => a - b);
}

export function segments(points, column) {
  const groups = [];
  let previous = null;
  for (const point of points) {
    if (point[column] === null) { previous = null; continue; }
    if (previous === null || previous + 1 !== point[0]) groups.push([]);
    groups.at(-1).push([point[0], point[column]]);
    previous = point[0];
  }
  return groups;
}

const colors = ['#00776b', '#a75500', '#3567af', '#804899'];
const display = x => x == null ? '未測定' : String(x);

function element(tag, parent, text, cls) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
}

function plot(svg, points, column, steps, selected) {
  function draw(tag, attrs, text) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) n.setAttribute(key, value);
    if (text !== undefined) n.textContent = text;
    svg.append(n);
  }
  const groups = segments(points, column);
  const values = groups.flat().map(p => p[1]);
  svg.replaceChildren();
  if (!values.length) { draw('text', {x: 10, y: 58}, '未測定'); return; }
  const lo = Math.min(...values), hi = Math.max(...values);
  const x = step => 59 + 392 * (step - steps[0]) / (steps.at(-1) - steps[0] || 1);
  const y = value => lo === hi ? 50 : 86 - 72 * (value - lo) / (hi - lo);
  const color = colors[column - 1];
  for (const value of new Set([lo, hi])) {
    draw('path', {d: 'M59 '+y(value)+'h392', stroke: '#c6d6e5'});
    draw('text', {x: 50, y: y(value)+5, 'text-anchor': 'end'}, String(value).length > 6 ? value.toPrecision(2) : value);
  }
  draw('path', {d:'M'+x(selected)+' 5v91',stroke:'#425a72','stroke-dasharray':'3 4'});
  for (const group of groups) {
    draw('polyline', {points: group.map(([s,v]) => x(s)+','+y(v)).join(' '), stroke:color, 'stroke-width':3, fill:'none'});
    for (const [s,v] of group)
      draw('circle', {cx:x(s), cy:y(v), r:s === selected ? 6 : 2.8, fill:color, stroke:'white'});
  }
}

export function mountComparison(root, input, onSelect = () => {}) {
  const { fields, runs, focus } = measurementModel(input);
  const steps = stepAxis(input);
  let trial = 0, pos = Math.max(0, steps.indexOf(focus));
  const body = document.createElement('div');
  body.className = 'ms-view';
  const tabs = element('div', body, undefined, 'ms-actions');
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','試行を選択');
  const buttons = runs.map(({name}, i) => {
    const btn = element('button', tabs, name);
    btn.type = 'button';
    btn.onclick = () => { trial = i; render(pos); };
    return btn;
  });
  const title = element('strong', tabs);
  const charts = fields.map((field, i) => {
    const row = element('div', body, undefined, 'ms-field');
    const info = element('div', row);
    element('b', info, field);
    const value = element('strong', info);
    value.style.color = colors[i];
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox','0 0 470 103');
    svg.setAttribute('aria-hidden','true');
    svg.onclick = e => {
      const box = svg.getBoundingClientRect();
      const fraction = ((e.clientX - box.left) * 470 / box.width - 59) / 392;
      const goal = steps[0] + fraction * (steps.at(-1) - steps[0]);
      render(steps.reduce((best,s,k) => Math.abs(goal-s) < Math.abs(goal-steps[best]) ? k : best, 0));
    };
    row.append(svg);
    return {svg, value};
  });
  const slider = element('input', body);
  slider.type = 'range'; slider.min = '0'; slider.max = String(steps.length - 1);
  slider.setAttribute('aria-label', '観測ステップ');
  slider.oninput = () => render(Number(slider.value));
  const tools = element('div', body, undefined, 'ms-actions');
  const control = (caption, action) => {
    const b = element('button', tools, caption);
    b.type = 'button'; b.onclick = action; return b;
  };
  const prev = control('← 前へ', () => render(pos - 1));
  const next = control('次へ →', () => render(pos + 1));
  if (focus !== null) control('ステップ '+focus+' へ', () => render(steps.indexOf(focus)));
  const note = element('div', body, undefined, 'ms-note');
  note.setAttribute('role','status');
  element('small', body, '各グラフの縦軸は別の目盛りです。横軸はステップです。欠測区間は線をつなぎません。');
  function render(index) {
    pos = Math.max(0, Math.min(steps.length - 1, index));
    const step = steps[pos], {points,name} = runs[trial];
    const point = points.find(p => p[0] === step);
    const prior = points.find(p => p[0] === step - 1);
    buttons.forEach((b,i) => b.setAttribute('aria-pressed',String(trial === i)));
    title.textContent = 'ステップ '+step;
    slider.value = String(pos);
    slider.setAttribute('aria-valuetext', title.textContent);
    prev.disabled = pos === 0;
    next.disabled = pos === steps.length - 1;
    const changes = fields.map((field,i) => {
      charts[i].value.textContent = display(point?.[i+1]);
      plot(charts[i].svg, points, i+1, steps, step);
      const old = prior ? display(prior[i+1])+' → ' : '';
      return field+' '+old+display(point?.[i+1]);
    });
    note.textContent = name+' · '+title.textContent+'　'+(point ? changes.join(' ／ ') : 'この試行では未測定です。');
    onSelect({trial, step, point});
  }
  render(pos);
  root.replaceChildren(body);
}
