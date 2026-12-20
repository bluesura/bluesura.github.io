import assert from 'node:assert/strict';
import { test } from 'node:test';
import { documents, readJSON } from '../../scripts/mugen/files.mjs';
import { catalogEntry } from '../../src/lib/mugen/catalog.mjs';
import { fold, matchingArticlePaths, searchCatalog, suggestArticles } from '../../src/lib/mugen/search.mjs';
import { publishedPath, reportLinks } from '../../src/lib/site.mjs';
import { exampleLinks, lifebarParameters, lifebarQuotes, guideOutline } from '../../src/lib/mugen/lifebar.mjs';
import { displaySamples, hasCode, publicCodeSamples } from '../../src/lib/mugen/normalize.mjs';

const common = ['IgnoreHitPause', 'Persistent'].map(name => readJSON('src/data/common/' + name + '.json'));
const docs = documents();
const catalog = docs.map(({ data, path }) => catalogEntry({ data, id: path.split('/').at(-1).replace(/\.json$/, '') }, common));
const query = (value, kind) => searchCatalog(catalog, value, kind);

test('published URLs distinguish section indexes from individual HTML files', () => {
  for (const path of ['/', '/Tools/', '/MUGEN/document/State/', '/MUGEN/document/Trigger/', '/MUGEN/document/Lifebar/']) {
    assert.equal(publishedPath(path), path);
    assert.equal(publishedPath(path.slice(0, -1)), path);
  }
  for (const path of [...catalog.map(entry => entry.url), '/about.html', '/resources.html', '/Tools/cnslint.html']) {
    assert.equal(publishedPath(path), path);
    assert.equal(publishedPath(path.replace(/\.html$/, '/')), path);
  }
});

test('reports share the selected article anchor and omit old fragments and query strings', () => {
  const page = 'https://bluesura.github.io/MUGEN/document/State/Helper.html';
  const title = 'Helper & State';
  const links = reportLinks(title, page + '?q=private#stale', 'parameter-Size.XScale-3');
  assert.equal(links.url, page + '#parameter-Size.XScale-3');
  for (const [href, key] of [[links.issue, 'title'], [links.mail, 'subject']]) {
    const params = new URL(href).searchParams;
    assert.equal(params.get(key), '記事の報告「' + title + '」');
    assert.equal(params.get('body').split('\n')[0], links.url);
  }
  assert.equal(reportLinks(title, page + '#survey').url, page);
});

test('404 suggestions use real article URLs within the requested section', () => {
  const suggest = path => suggestArticles(catalog, '/MUGEN/document/' + path);
  assert.equal(suggest('state/hitoverride.htm')[0].url, '/MUGEN/document/State/HitOverRide.html');
  assert.equal(suggest('Trigger/Pos%20X.html')[0].name, 'PosX');
  assert.equal(suggest('Trigger/time/')[0].name, 'Time');
  assert.equal(suggest('Lifebar/time.html')[0].name, '[Time]');
  assert.ok(suggest('State/hit').length <= 3);
  assert.ok(suggest('Trigger/Helper').every(item => item.kind === 'trigger'));
  for (const path of ['Lifebar/Helper', 'State/index.html', 'State/%', 'State/%2FHitDef', 'Other/Time']) {
    assert.deepEqual(suggest(path), []);
  }
});

test('fight.def links distinguish components, team members and the spelling of old anchors', () => {
  const bar = title => docs.find(d => d.data.title === title).data;
  const links = title => exampleLinks(bar(title).lifebar.example.code, lifebarParameters(bar(title))).filter(Boolean);
  assert.deepEqual(links('LifeBar').filter(link => link.target === 'Range.X').map(link => link.id),
    ['line-P1.Range.X', 'line-P2.Range.X']);
  assert.equal(links('Face').find(link => link.key === 'P1.Face.Spr').target, 'Face.Spr');
  assert.equal(links('Time').find(link => link.key === 'FramesPerCount').target, 'FrameSperCount');
  assert.equal(links('Files').find(link => link.key === 'Font1').target, 'Font【FontNumber】');
  assert.equal(links('BeginAction').length, 0);
});

test('MakeFont lists all five original references with the RC1 history outside the guide steps', () => {
  const font = docs.find(d => d.data.title === 'MakeFont').data;
  const quotes = lifebarQuotes(font);
  assert.equal(quotes.length, 6);
  assert.equal(quotes.at(-1).id, 'history-rc1');
  const { body, steps } = guideOutline(font.htm, quotes);
  assert.deepEqual(steps.map(step => step.label), ['準備', 'データ作成', 'フォント作成', '設定できる文字一覧', 'おまけ']);
  assert.doesNotMatch(body, /引用記事/);
  assert.match(body, /id='apply'>ちょっと応用<\/h3>/);
  // An incomplete migration must not discard the old list.
  for (const quote of quotes.slice(0, -1)) {
    const incomplete = quotes.filter(q => q !== quote);
    assert.match(guideOutline(font.htm, incomplete).body, /引用記事/);
  }
});

test('the catalog covers all four families and only exposes public names and navigation data', () => {
  for (const [kind, count] of Object.entries({ state: 92, statetype: 5, trigger: 142, lifebar: 19 })) {
    assert.equal(query('', kind).articles.length, count);
  }
  for (const [i, entry] of catalog.entries()) {
    assert.equal(entry.url, docs[i].url);
    assert.deepEqual(Object.keys(entry).sort(), ['aliases', 'category', 'kind', 'name', 'params', 'purpose', 'url']);
    assert.equal(new Set(entry.params.map(([, anchor]) => anchor)).size, entry.params.length);
    assert.ok(entry.purpose && entry.name);
    assert.equal(query(entry.name, entry.kind).articles[0].name, entry.name);
  }
  const helper = structuredClone(docs.find(item => item.data.state === 'Helper').data);
  helper.parameter[0].visibility = 'internal';
  helper.parameter[0].parameter = 'NotPublic';
  helper.evidence = { comment: 'NotPublic' };
  const entry = catalogEntry({ id: 'Helper', data: helper }, common);
  assert.ok(!JSON.stringify(entry).includes('NotPublic'));
  assert.deepEqual(entry.params.find(([key]) => key === 'Size.XScale'), ['Size.XScale', 'parameter-Size.XScale-3']);
});

test('exact article names and bracketed sections precede partial matches', () => {
  for (const name of ['Time', 'Name']) {
    assert.deepEqual(query(name).articles.slice(0, 2).map(row => row.name), [name, '[' + name + ']']);
    assert.equal(query('[' + name + ']').articles[0].kind, 'lifebar');
  }
  assert.equal(query('Time').parameters.filter(p => p.rank === 0).length, 18);
  assert.equal(query('Time', 'lifebar').articles[0].name, '[Time]');
  assert.equal(query('Type = A').articles[0].kind, 'statetype');
  assert.ok(query('hitoverride').articles[0].url.endsWith('/HitOverRide.html'));
});

test('query normalization preserves syntax and recognizes public arguments and use cases', () => {
  assert.equal(fold(' ＰｏＳ　Ｘ '), 'posx');
  for (const q of ['Pos X', 'PosX', 'Ｐｏｓ　Ｘ']) {
    const match = query(q).articles[0];
    assert.equal(match.name, 'PosX');
    assert.ok(match.aliases.includes('Pos X'));
  }
  assert.equal(query('GetHitVar(yvel)').articles[0].name, 'GetHitVar');
  assert.equal(query('GetHitVar(notAnArgument)').articles.length, 0);
  assert.deepEqual(query('飛び道具').articles.slice(0, 2).map(item => item.name), ['Helper', 'Projectile']);
});

test('list filters include public parameters omitted from short examples and count each article once', () => {
  const bars = catalog.filter(entry => entry.kind === 'lifebar');
  const paths = matchingArticlePaths(bars, 'Ｒａｎｇｅ．Ｘ');
  assert.deepEqual([...paths].sort(), ['LifeBar', 'PowerBar', 'SimulLifeBar', 'TurnsLifeBar']
    .map(name => '/MUGEN/document/Lifebar/' + name + '.html'));
  assert.ok(matchingArticlePaths(catalog, 'GetHitVar(yvel)').has('/MUGEN/document/Trigger/GetHitVar.html'));
  assert.deepEqual([...matchingArticlePaths(catalog, 'VarSet.value')], ['/MUGEN/document/State/VarSet.html']);
});

test('parameter results link to original anchors, including legacy spelling and alternative syntax', () => {
  assert.ok(query('Size.XScale').parameters[0].url.endsWith('/Helper.html#parameter-Size.XScale-3'));
  assert.equal(query('Range.X').parameters.length, 4);
  assert.ok(query('Range.X').parameters.every(p => p.url.endsWith('.html#Range.X')));
  assert.ok(query('FramesPerCount').parameters[0].url.endsWith('/Time.html#FrameSperCount'));
  assert.deepEqual(query('value').parameters.filter(p => p.name === 'VarSet').map(p => p.url.split('#')[1]),
    ['parameter-value-1', 'parameter--value-3']);
});

test('retain original samples, suppress empty shells and preserve descriptions or illustrations', () => {
  for (const [name, count] of [['HitDef', 6], ['StandBy', 1]]) {
    const data = docs.find(d => (d.data.state ?? d.data.trigger) === name).data;
    assert.equal(publicCodeSamples(data).length, count);
    assert.deepEqual(displaySamples(data), []);
    assert.equal(data.code_sample.length, count);
  }
  const content = { code_sample: [
    { title: '題名のみ', code: [' ', ''], media: { image: [] } },
    { title: '解説', description: '本文', code: [''] },
    { title: '図', media: { image: [{ file: 'example.png' }] }, code: [] },
    { title: '記述', code: ['Trigger1 = 1', ''] },
    { title: '非公開', code: ['Trigger1 = 1'], visibility: 'internal' },
  ] };
  const samples = displaySamples(content);
  assert.deepEqual(samples.map(sample => sample.title), ['解説', '図', '記述']);
  assert.deepEqual(samples.filter(hasCode).map(sample => sample.title), ['記述']);
});
