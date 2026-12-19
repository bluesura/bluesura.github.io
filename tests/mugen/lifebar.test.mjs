import test from 'node:test';
import assert from 'node:assert/strict';
import { addFields, loadPlan } from '../../scripts/mugen/batch.mjs';
import { baselineCases, readJSON } from '../../scripts/mugen/files.mjs';
import { createDocumentSchema, defaultSchema } from '../../src/lib/mugen/schema.mjs';
import { guideBody, lifebarParameters } from '../../src/lib/mugen/lifebar.mjs';

const schema = createDocumentSchema('lifebars', readJSON('src/data/engine-versions.json'));
const cases = baselineCases().filter(entry => entry.collection === 'lifebars');
const docs = cases.map(({ name }) => readJSON('src/content/lifebars/' + name + '.json'));
const get = name => docs.find(doc => doc.title === name);

test('all 19 Lifebar baselines remain readable and all five small batches are additive', () => {
  assert.equal(cases.length, 19);
  for (const { name, base } of cases) {
    const original = readJSON(base + '/json/lifebars/' + name + '.json');
    schema.parse(original);
    const current = get(name);
    schema.parse(current);
    assert.equal(current.page.engine, 'mugen');
    if (base === 'tests/mugen/baseline') continue;
    const plan = loadPlan(base.split('/').at(-1));
    const target = plan.documents.find(d => d.name === name);
    assert.equal(target.collection, 'lifebars');
    assert.deepEqual(current, addFields(original, target.additions));
  }
});

test('sections keep their exact fight.def header and guides do not publish placeholder parameters', () => {
  const sections = docs.filter(d => d.lifebar.kind === 'section');
  assert.equal(sections.length, 16);
  assert.equal(sections.flatMap(lifebarParameters).length, 207);
  for (const doc of sections) assert.equal(doc.lifebar.example.code[0], doc.group);
  assert.equal(get('SimulFace').lifebar.example.code[0], '[Simul Face]');
  for (const name of ['Format', 'MakeFont', 'BeginAction']) {
    const guide = get(name);
    assert.deepEqual(lifebarParameters(guide), []);
    assert.doesNotMatch(guideBody(guide.htm), /<h1\b/i);
    assert.equal(!!guide.lifebar.example, name === 'BeginAction');
  }
  assert.match(guideBody(get('MakeFont').htm), /id='apply'>ちょっと応用<\/h3>/);
});

test('copy examples reject old blank slots, mismatched headers, markup, extra lines and unknown sources', () => {
  for (const line of ['P1.Pos = ', 'P1.Pos = ,', 'P1.Pos = 1, ', 'P1.Pos = , 2', 'P1.Pos = ?', 'P1.Pos = <span>1</span>', 'P1.Pos = 1\nX = 2', 'p1.pos = 22, 1']) {
    const candidate = structuredClone(get('LifeBar'));
    candidate.lifebar.example.code.push(line);
    assert.equal(schema.safeParse(candidate).success, false, line);
  }
  for (const change of [
    d => { d.lifebar.example.code[0] = '[Time]'; },
    d => { d.lifebar.example.source = 'missing'; },
    d => { d.lifebar.example.environment.runtime = ['missing']; },
    d => { d.parameter.push(d.parameter[0]); },
    d => { d.page.engine = 'ikemen-go'; },
    d => { delete d.lifebar.example; },
  ]) {
    const candidate = structuredClone(get('LifeBar'));
    change(candidate);
    assert.equal(schema.safeParse(candidate).success, false);
  }
  const action = structuredClone(get('BeginAction'));
  action.lifebar.example.code.push('P1.Pos = 2, 0');
  assert.equal(schema.safeParse(action).success, false);
});

test('component defaults are scoped to MUGEN 1.0 and never inferred from examples or legacy dates', () => {
  const param = (name, key) => lifebarParameters(get(name)).find(p => p.parameter === key);
  for (const p of docs.flatMap(lifebarParameters).filter(p => p.default)) {
    defaultSchema.parse(p.default);
    assert.deepEqual(p.default[0].environment, { engine: 'mugen', runtime: ['mugen-1.0'] });
  }
  assert.equal(param('LifeBar', 'Scale').default[0].value, '1, 1');
  assert.equal(param('FightFx', 'Scale').default, undefined);
  assert.equal(param('Combo', 'DisplayTime').default, undefined);
  assert.equal(param('Round', 'Win.Time').default, undefined);
  assert.equal(get('FightFx').page.introduced_in, 'mugen-1.0-rc6');
  assert.equal(get('FightFx').page.version, '2002.04.14');
  for (const doc of docs.filter(d => d.title !== 'FightFx')) assert.equal(doc.page.introduced_in, null);
});
