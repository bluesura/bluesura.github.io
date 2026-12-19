import test from 'node:test';
import assert from 'node:assert/strict';
import { documents, readJSON } from '../../scripts/mugen/files.mjs';
import { copyLines, describeDefault, hasRequirementVariants, parameterLine } from '../../src/lib/mugen/defaults.mjs';
import { publicTemplate, questionExtras, normalizeDocument } from '../../src/lib/mugen/normalize.mjs';
import { createDocumentSchema } from '../../src/lib/mugen/schema.mjs';
import { referenceUrl, repairFragment, questionUrl } from '../../src/lib/mugen/links.mjs';

const docs = documents().map(entry => entry.data);
const registry = readJSON('src/data/engine-versions.json');
const controllers = docs.filter(d => d.category === 'state');
const triggers = docs.filter(d => d.category === 'trigger');
const common = ['IgnoreHitPause', 'Persistent'].map(key => readJSON('src/data/common/' + key + '.json'));

test('legacy paths resolve only inside attributes and preserve query spelling and article labels', () => {
  assert.equal(repairFragment('<img alt="X" src="./media/img/PosType_P1.png">./media/img/PosType_P1.png'),
    '<img alt="X" src="/images/State/PosType_P1.png">./media/img/PosType_P1.png');
  assert.equal(repairFragment("<img src='/public/images/lifebar/Animation.gif'>"), "<img src='/images/Lifebar/Animation.gif'>");
  assert.equal(repairFragment('<a href="./Round.html#RoundState">ココ</a>'), '<a href="../Trigger/RoundState.html#RoundState">ココ</a>');
  assert.equal(referenceUrl('./../Trigger/Pi.html'), './../Trigger/PI.html');
  assert.equal(referenceUrl('./../State/HitOverride.html'), './../State/HitOverRide.html');
  assert.equal(referenceUrl('./../Trigger/GetHitVar(hittime).html'), './../Trigger/GetHitVar.html#Parameter');
  const legacy = controllers.flatMap(d => d.quote ?? []).filter(ref => ref.url.startsWith('/redirect/'));
  assert.equal(legacy.length, 84);
  for (const { url } of legacy) assert.equal(referenceUrl(url), 'http://' + url.slice('/redirect/?url='.length, -'&protocol=http'.length));
  const other = '/redirect/?url=example.org&protocol=http';
  assert.equal(referenceUrl(other), other);
});

test('review covers 37 pages, including templates that have no Q&A metadata', () => {
  const all = [...controllers, ...triggers];
  const templates = all.filter(d => d.sample_code?.code?.length);
  const questions = all.filter(d => d.qanda?.some(q => q.c || q.r));
  assert.equal(templates.length, 14);
  assert.equal(questions.length, 29);
  assert.equal(new Set([...templates, ...questions]).size, 37);
  assert.deepEqual(templates.filter(d => publicTemplate(d).length).map(d => d.trigger), ['AnimElem']);
  assert.deepEqual(publicTemplate({sample_code: {code: ['a'], visibility: 'internal'}}), []);
  assert.ok(publicTemplate(templates.find(d => d.trigger === 'AnimElem')).includes('Trigger1 = AnimElem = 2, = 4'));
});

test('Q&A fields are published independently of the retained original and internal references', () => {
  const qa = triggers.flatMap(d => d.qanda ?? []).filter(q => q.c || q.r);
  for (const item of qa.filter(q => q.visibility === 'internal')) {
    assert.deepEqual(questionExtras(item), { comment: undefined, references: [] });
  }
  const ai = triggers.find(d => d.trigger === 'AILevel').qanda[0];
  assert.equal(ai.r.length, 2);
  const { comment, references } = questionExtras(ai);
  assert.equal(comment, undefined);
  assert.deepEqual(references.map(ref => questionUrl(ref.url)), ['/MUGEN/document/Official/1.0/readme.txt']);
  assert.ok(questionExtras(triggers.find(d => d.trigger === 'Power').qanda[0]).comment);
  const schema = createDocumentSchema('triggers', registry);
  const base = {trigger: 'Example', page: {}};
  for (const invalid of [{sample_code: {code: 'oops'}}, {qanda: [{hide_legacy: ['q']}]}, {qanda: [{r: [{url: 'x'}]}]}]) {
    assert.equal(schema.safeParse({...base, ...invalid}).success, false);
  }
});

test('every controller keeps non-literal, alternate and scoped assignments inactive', () => {
  for (const source of controllers) {
    const view = normalizeDocument(source, common);
    for (const p of view.parameter) {
      if (p.parameter_type !== 'optional' || p.default?.some(d => d.kind !== 'literal' || d.environment)
        || p.constraints?.length || hasRequirementVariants(p)) {
        assert.match(parameterLine(p, view), /^; /, source.state + '.' + p.parameter);
      }
    }
  }
  const override = controllers.find(d => d.state === 'HitOverRide').parameter.find(p => p.parameter === 'StateNo');
  assert.equal(hasRequirementVariants(override), true);
});

test('five StateDef pages use shared definitions while preserving all legacy anchors and priorities', () => {
  const pages = docs.filter(d => d.parameter_set === 'statedef');
  assert.deepEqual(pages.map(d => d.state).sort(), ['A','C','L','S','U']);
  for (const source of pages) {
    const before = structuredClone(source);
    const view = normalizeDocument(source, common);
    assert.deepEqual(source, before);
    assert.equal(view.page.introduced_in, null);
    assert.equal(view.parameter.length, 13);
    assert.deepEqual(view.parameter.map(p => [p.parameter, p.load_priority]), source.parameter.map(p => [p.parameter, p.load_priority]));
    assert.deepEqual(view.parameter.slice(0, 3).map(describeDefault), ['S', 'N', 'I']);
    assert.equal(view.resolvedNotes.filter(note => note.legacy_index === 0).length, 1);
    const lines = copyLines(view, view.parameter);
    assert.equal(lines.length, 14);
    assert.equal(lines[0], '[StateDef 1000]');
    assert.equal(lines[1].replace(/\s+/g, ' '), 'Type = ' + source.state);
    assert.ok(!lines.some(line => /IgnoreHitPause|Persistent|Trigger1/.test(line)));
    for (const key of ['Anim','VelSet','Ctrl','Juggle','SprPriority']) assert.ok(lines.some(l => l.startsWith('; ' + key + ' ')));
    assert.ok(lines.some(l => /^Physics\s*= N$/.test(l)));
  }
});

test('invalid StateDef references and duplicate parameters are rejected without changing the legacy fallback', () => {
  const schema = createDocumentSchema('state-controllers', registry);
  const source = docs.find(d => d.state === 'S');
  const old = readJSON('tests/mugen/baseline/json/state-controllers/S.json');
  assert.ok(schema.safeParse(old).success);
  assert.deepEqual(normalizeDocument(old, common).parameter, old.parameter);
  for (const invalid of [{state:'N'}, {category:'state'}, {parameter_set:'typo'}, {parameter:source.parameter.slice(1)},
    {parameter: [...source.parameter, source.parameter[0]]}]) {
    assert.equal(schema.safeParse({...source, ...invalid}).success, false);
  }
});
