import assert from 'node:assert/strict';
import test from 'node:test';
import { conditionModel, conditionResult, mountCondition } from '../../src/lib/mugen/condition-comparison.mjs';

const model = {
  fields: ['Life', 'Power', 'StateNo'], focus: 3,
  runs: [
    {name: 'A', points: [[1, 500, 0, 0], [2, 100, 1000, 0], [3, 0, 1500, 5100]]},
    {name: 'B', points: [[1, null, 0, 0], [3, 200, null, 20]]},
  ],
};
const rule = {trigger: 'Life', operator: 'atMost', min: 0, max: 1000, initial: 100, context: 'StateNo'};

test('reusable trigger condition keeps zero distinct from missing points', () => {
  const a = conditionResult(model, rule, 0, '100');
  assert.equal(a.code, 'Trigger1 = Life <= 100');
  assert.deepEqual(a.steps.map(p => p.match), [false,true,true]);
  assert.deepEqual(conditionResult(model,rule,1,'100').steps.map(p=>p.match), [null,null,false]);
  const power = {...rule,trigger:'Power',operator:'multiple',min:1,context:null};
  assert.equal(conditionResult(model,power,0,'1000').code,'Trigger1 = (Power%1000)=0');
  assert.deepEqual(conditionResult(model,power,0,'1000').steps.map(p=>p.match),[true,true,false]);
  assert.equal(conditionResult(model,power,0,'0'),null);
  assert.equal(conditionResult(model,{...power,operator:'atLeast'},0,'10').code,'Trigger1 = Power >= 10');
});

test('no code, unapproved fields, out-of-range, fractions, or duplicate selectors', () => {
  for (const extra of [{trigger:'Life\nTrigger2 = 1'}, {trigger:'Test'}, {operator:'code'}, {min:1024},
      {source:'private'}, {context:'Life'}, {context:undefined}, {context:'Time'}, {operator:'multiple'}])
    assert.throws(()=>conditionModel(model,{...rule,...extra}));
  for (const raw of ['',' 2','1e2','-1','1234','1.5','00','+01','2\nTrigger2 = 1',null,1])
    assert.equal(conditionResult(model,rule,0,raw),null);
  assert.throws(()=>conditionResult(model,rule,4,'1'));
  assert.throws(()=>conditionModel({...model,runs:[{name:'A',points:[[3,2.5,2,1]]}]},rule));
});

test('two optional editors retain their own run and step and never interpolate a gap', t => {
  class Element {
    constructor(tag) { this.tag=tag; this.children=[]; this.style={}; this.dataset={}; }
    append(...nodes) { this.children.push(...nodes.filter(n=>typeof n!=='string')); }
    replaceChildren(...nodes) { this.children=nodes; }
    setAttribute(k,v) { this[k]=v; }
    find(test) { return this.children.flatMap(n=>[...(test(n)?[n]:[]),...n.find(test)]); }
    querySelector() { return this.find(n=>n.type==='range')[0]; }
    querySelectorAll() { return this.find(n=>n.className==='ms-actions')[0].children.filter(n=>n.tag==='button'); }
    dispatchEvent() { this.oninput(); }
    click() { this.onclick(); }
  }
  const old = global.document;
  global.document = {createElement: x=>new Element(x),createElementNS: (_,x)=>new Element(x)};
  t.after(()=>{ if(old) global.document=old; else delete global.document; });
  const a=new Element(), b=new Element();
  let left, right;
  const ui=mountCondition(a,model,rule,item=>left=item);
  mountCondition(b,model,rule,item=>right=item);
  ui.jump(2); ui.selectTrial(1);
  assert.deepEqual(left,{trial:1,step:2,point:undefined});
  assert.equal(right.step,3);
  const param = a.find(n=>n.type==='number')[0];
  param.value='-2'; param.oninput();
  assert.equal(a.find(n=>n.readOnly)[0].value,'');
  assert.ok(a.find(n=>n.textContent==='コピー')[0].disabled);
  assert.equal(b.find(n=>n.readOnly)[0].value,'Trigger1 = Life <= 100');
});
