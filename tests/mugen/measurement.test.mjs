import test from 'node:test';
import assert from 'node:assert/strict';
import { measurementModel, stepAxis, segments, mountComparison } from '../../src/lib/mugen/measurement.mjs';

const model = {
  fields: ['位置 X', '速度 X'], focus: 6,
  runs: [
    { name: 'A', points: [[4, -1.5, 0], [5, 0, null], [6, 3, 3], [8, 7, 2]] },
    { name: 'B', points: [[5, 0, 1], [6, 1, 1]] },
  ],
};

test('numeric series keep zero, negative and fractional values, break at every gap', () => {
  assert.deepEqual(stepAxis(measurementModel(model)), [4,5,6,8]);
  assert.deepEqual(segments(model.runs[0].points,1), [[[4,-1.5],[5,0],[6,3]],[[8,7]]]);
  assert.deepEqual(segments(model.runs[0].points,2), [[[4,0]],[[6,3]],[[8,2]]]);
});

test('reject private fields, malformed values and ambiguous steps', () => {
  for (const x of [{...model, ticket:'private'}, {...model, focus:7}, {...model, fields:['x','x']},
                   {...model, runs:[...model.runs,model.runs[0]]}])
    assert.throws(() => measurementModel(x));
  for (const points of [[],[[2,1]],[[2,0,Infinity]],[[2,1,'1']],[[1,1,1],[1,1,2]],[[2,1,1],[1,1,1]]])
    assert.throws(() => measurementModel({...model,focus:null,runs:[{name:'A',points}]}));
});

test('two instances keep separate cursors, and switching runs never invents a point', t => {
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.style = {}; }
    append(el) { this.children.push(el); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(k,v) { this[k] = v; }
    getBoundingClientRect() { return {left:0,width:470}; }
    find(tag) { return this.children.flatMap(n => [...(n.tag===tag ? [n] : []),...n.find(tag)]); }
  }
  global.document = {createElement: tag => new Element(tag), createElementNS: (_,tag) => new Element(tag)};
  t.after(() => delete global.document);
  const a = new Element(), b = new Element();
  let selected, other;
  mountComparison(a, model, item => selected = item);
  mountComparison(b, model, item => other = item);
  assert.equal(selected.step,6);
  const [,trial,prev,next,focus] = a.find('button');
  next.onclick(); trial.onclick();
  assert.equal(selected.step,8); assert.equal(selected.point,undefined);
  assert.equal(other.step,6); assert.equal(other.trial,0);
  prev.onclick(); assert.deepEqual(selected.point,[6,1,1]);
  a.find('svg')[0].onclick({clientX:59}); assert.equal(selected.step,4);
  focus.onclick(); assert.equal(selected.step,6);
  const [range] = a.find('input'); range.value='1'; range.oninput();
  assert.equal(selected.step,5);
});
