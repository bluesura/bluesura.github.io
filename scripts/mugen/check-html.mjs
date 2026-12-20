import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { parse, parseFragment } from 'parse5';
import { readArticle, findAll, attr, compactText, textContent } from './html.mjs';
import { baselineCases, collections, documents, readJSON, pathFromRoot, afterImageGifFiles } from './files.mjs';
import { normalizeDocument, effectiveNotes, isPublicNote, effectiveDescription, publicTemplate, questionExtras, displaySamples, hasCode } from '../../src/lib/mugen/normalize.mjs';
import { catalogEntry } from '../../src/lib/mugen/catalog.mjs';
import { copyLines, describeDefault, hasRequirementVariants } from '../../src/lib/mugen/defaults.mjs';
import { effectiveParameters } from '../../src/lib/mugen/parameters.mjs';
import { referenceUrl, mediaUrl, questionUrl } from '../../src/lib/mugen/links.mjs';
import { checkSiteLinks } from './links.mjs';
import { tools } from '../../src/lib/site.mjs';
import { exampleLinks, guideBody, lifebarParameters, lifebarQuotes } from '../../src/lib/mugen/lifebar.mjs';

function checkLifebar(rendered, source, legacy) {
  const tree = parseFragment(rendered.html);
  const byId = id => findAll(tree, node => attr(node, 'id') === id);
  const byClass = (node, cls) => findAll(node, n => attr(n, 'class') === cls);
  const lines = id => byId(id).flatMap(node => byClass(node, 'code')).flatMap(code => findAll(code, n => n.tagName === 'li').map(compactText));
  const name = source.title;
  const example = source.lifebar?.example;
  assert.equal(findAll(tree, n => n.tagName === 'h1').length, 1, name + ': duplicate heading');
  assert.equal(byId(name).length, 1, name + ': missing article anchor');
  assert.deepEqual(lines('FightDef'), example?.code ?? [], name + ': copyable example');
  assert.equal(findAll(tree, n => attr(n, 'data-copy-example') !== undefined).length, Number(!!example), name + ': copy action');
  assert.deepEqual(lines('SampleCode'), (legacy.sample_code?.code ?? []).map(line => compactText(parseFragment(line))), name + ': legacy syntax');
  const entries = byClass(tree, 'parameter-entry');
  const parameters = lifebarParameters(source);
  for (const link of exampleLinks(example?.code ?? [], parameters).filter(Boolean)) {
    assert.equal(byId(link.id).length, 1, name + ': example line ' + link.key);
    assert.ok(findAll(byId(link.id)[0], n => attr(n, 'href') === '#' + link.target).length, name + ': example target');
    assert.ok(rendered.links.some(item => item.href === '#' + link.id), name + ': example backlink');
  }
  assert.equal(entries.length, parameters.length, name + ': parameter count');
  for (const [i, p] of parameters.entries()) {
    const label = name + '.' + p.parameter;
    const headings = byId(p.parameter);
    assert.equal(headings.length, 1, label + ': legacy anchor');
    const purpose = p.value.some(Boolean) ? ' = ' + p.value.join(', ') : '';
    assert.equal(compactText(headings[0]), (p.parameter + purpose).replace(/\s+/g, ' ').trim(), label + ': label');
    assert.equal(compactText(byClass(entries[i], 'parameter-description')[0]), compactText(parseFragment(p.description)), label + ': description');
    assert.deepEqual(byClass(entries[i], 'default-value').map(compactText), p.default ? [describeDefault(p)] : [], label + ': default');
    if (parameters.length > 1) assert.ok(rendered.links.some(link => link.href === '#' + p.parameter), label + ': directory');
  }
  const quotes = lifebarQuotes(source);
  const headings = findAll(tree, n => n.tagName === 'h2' && compactText(n) === '引用記事');
  assert.equal(headings.length, Number(quotes.length > 0), name + ': citation heading count');
  const citations = byId('Quote').flatMap(node => findAll(node, n => n.tagName === 'cite'));
  const urls = quotes.map(q => referenceUrl(q.url)).filter(Boolean);
  assert.equal(new Set(urls).size, urls.length, name + ': duplicate citation URL');
  const renderedQuotes = citations.map(node => {
    const link = findAll(node, n => n.tagName === 'a')[0];
    return [textContent(node), link ? attr(link, 'href') : ''];
  });
  assert.deepEqual(renderedQuotes, quotes.map(q => [q.title || q.url, referenceUrl(q.url)]), name + ': public citations');
  if (legacy.htm) assert.equal(compactText(byClass(byId('Guide')[0], 'lifebar-body')[0]), compactText(parseFragment(guideBody(legacy.htm, quotes))), name + ': guide text');
  if (legacy.qanda?.length) {
    assert.equal(byId('RoundState').length, 1);
    for (const item of legacy.qanda) assert.ok(compactText(byId('QandA')[0]).includes(compactText(parseFragment(item.a))), name + ': timeline');
  }
}

const manifest = readJSON('tests/mugen/baseline/manifest.json');
for (const route of manifest.routes) assert.ok(existsSync(pathFromRoot(`dist${route}`)), `Missing route: ${route}`);
const siteRoutes = ['/index.html', '/Tools/index.html', '/resources.html', '/about.html', '/404.html'];
const localReferences = checkSiteLinks([...manifest.routes, ...siteRoutes], tools.map(tool => tool.href));
console.log(`Resolved ${localReferences} local links and media references including site navigation and tool return links.`);
const common = ['IgnoreHitPause', 'Persistent'].map(name => readJSON(`src/data/common/${name}.json`));
const catalog = readJSON('dist/MUGEN/document/catalog.json');
const entries = new Map(catalog.map(entry => [entry.url, entry]));
assert.equal(entries.size, catalog.length, 'duplicate search result URL');
assert.equal(entries.size, documents().length, 'search index size');
const pagefind = readJSON('dist/pagefind/pagefind-entry.json');
assert.equal(pagefind.languages.ja.page_count, catalog.length, 'Pagefind must index only the detail articles');

// All copy targets must come from the rendered, public code. AnimElem is the
// exception to whole-block copying: each independent condition gets a button.
let copyBlocks = 0;
function checkCopyControls(document, url) {
  const blocks = findAll(document, node => attr(node, 'class') === 'code-block');
  for (const block of blocks) {
    const code = findAll(block, node => attr(node, 'class') === 'code');
    assert.equal(code.length, 1, url + ': ambiguous code block');
    const lines = findAll(code[0], node => node.tagName === 'li').map(textContent);
    assert.ok(lines.some(line => line.trim()), url + ': empty copy block');
    const actions = findAll(block, node => attr(node, 'data-copy') !== undefined);
    const single = url.endsWith('/Trigger/AnimElem.html') && attr(block.parentNode, 'id') === 'SampleCode';
    const expected = single ? lines.flatMap((line, index) =>
      line.trim() && !line.trimStart().startsWith(';') ? [String(index)] : []) : [''];
    assert.deepEqual(actions.map(node => attr(node, 'data-copy')), expected, url + ': wrong copy targets');
    assert.equal(findAll(block, node => node.tagName === 'textarea').length,
      findAll(block, node => attr(node, 'data-edit') !== undefined).length, url + ': missing editor or button');
    copyBlocks++;
  }
}
const sampleNodes = document => {
  const section = findAll(document, node => attr(node, 'id') === 'CodeSample')[0];
  return section ? findAll(section, node => node.tagName === 'div' && node.childNodes?.some(child => child.tagName === 'h3')) : [];
};
const qandaNodes = document => {
  const section = findAll(document, node => attr(node, 'id') === 'QandA')[0];
  const container = section && findAll(section, node => node.tagName === 'div' && node.childNodes?.some(child => child.tagName === 'h3'))[0];
  if (!container) return [];
  const entries = [];
  let nodes;
  for (const node of container.childNodes ?? []) {
    if (node.tagName === 'h3') {
      if (nodes?.length) entries.push({ childNodes: nodes });
      nodes = [node];
    } else if (nodes) {
      nodes.push(node);
      if (node.tagName === 'hr') { entries.push({ childNodes: nodes }); nodes = undefined; }
    }
  }
  if (nodes?.length) entries.push({ childNodes: nodes });
  return entries;
};
const stringLeaves = value => typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(stringLeaves) : [];
const results = [];
const cases = [...baselineCases(), ...Object.keys(collections).map(collection => ({ collection, name: 'index' }))];
for (const { collection, name, base } of cases) {
  const html = readFileSync(pathFromRoot(`dist/MUGEN/document/${collections[collection]}/${name}.html`), 'utf8');
  const rendered = readArticle(html);
  if (name === 'index') {
    const tree = parse(html);
    const rows = findAll(tree, node => attr(node, 'data-list-entry') !== undefined);
    const indexUrls = rows.map(row => {
      assert.equal(attr(row, 'hidden'), undefined, collection + ': item hidden before JavaScript');
      return attr(findAll(row, node => node.tagName === 'a')[0], 'href');
    });
    assert.deepEqual(indexUrls.sort(), catalog.map(item => item.url)
      .filter(url => url.startsWith('/MUGEN/document/' + collections[collection] + '/')).sort(), collection + ': static article index');
    for (const entry of documents().filter(entry => entry.collection === collection)) {
      if (collection === 'lifebars') {
        assert.ok(rendered.links.some(link => link.href === entry.url && link.text.includes(entry.data.lifebar.summary)), 'Missing Lifebar index entry: ' + entry.url);
        continue;
      }
      assert.ok(rendered.links.some(link => link.href === entry.url), `${collection}: missing index link ${entry.url}`);
      if (entry.data.category === 'statetype') {
        const group = findAll(tree, node => attr(node, 'id') === 'StateDef')[0];
        const section = findAll(group, node => attr(node, 'class') === 'section' && findAll(node, link => attr(link, 'href') === entry.url).length)[0];
        assert.ok(section, `${entry.url}: StateDef grouping`);
        assert.equal(compactText(section.childNodes.find(n => n.tagName === 'h3')), 'Type = ' + entry.data.state);
        assert.equal(compactText(section.childNodes.find(n => n.tagName === 'div')), compactText(parseFragment(effectiveDescription(entry.data))));
        assert.equal(findAll(section, n => attr(n, 'class') === 'code').length, 0);
        continue;
      }
      if (entry.data.documentation) {
        const section = findAll(tree, node => node.tagName === 'div' && attr(node, 'class') === 'section' && findAll(node, child => child.tagName === 'h2' && findAll(child, link => attr(link, 'href') === entry.url).length).length)[0];
        const description = section?.childNodes.find(node => node.tagName === 'div');
        assert.ok(description, `${entry.url}: missing index description`);
        assert.equal(compactText(description), compactText(parseFragment(effectiveDescription(entry.data))), `${entry.url}: edited index description`);
        if (entry.data.documentation.syntax) {
          const code = findAll(section, node => attr(node, 'class') === 'code')[0];
          assert.deepEqual(findAll(code, node => node.tagName === 'li').map(compactText), entry.data.documentation.syntax.map(line => compactText(parseFragment(line))), `${entry.url}: edited index syntax`);
        }
      }
      if (collection === 'state-controllers') {
        const section = findAll(tree, node => node.tagName === 'div' && attr(node, 'class') === 'section' && findAll(node, child => child.tagName === 'h2' && findAll(child, link => attr(link, 'href') === entry.url).length).length)[0];
        assert.ok(section, `Missing index section: ${entry.url}`);
        const lines = findAll(section, node => node.tagName === 'li').map(textContent);
        for (const hidden of (entry.data.parameter ?? []).filter(parameter => parameter.visibility === 'internal')) {
          assert.ok(!lines.some(line => line.trim().startsWith(hidden.parameter + ' ')), `${entry.url}: internal index parameter leaked`);
        }
        for (const parameter of effectiveParameters(entry.data, common)) {
          const label = parameter.value?.join(', ');
          if (entry.data.parameter?.some(item => item.parameter === parameter.parameter && item.documentation?.value)) {
            assert.ok(lines.some(line => line.trim().startsWith(parameter.parameter) && line.includes(label)), `${entry.url}: index lost edited parameter label`);
          }
        }
        for (const shared of common) assert.equal(lines.filter(line => line.trim().toLowerCase().startsWith(shared.parameter.toLowerCase())).length, entry.data.category === 'state' ? 1 : 0, `${entry.url}: index common parameter ${shared.parameter}`);
      }
    }
    results.push({ collection, name, generated: true }); continue;
  }
  const legacy = readJSON(`${base}/json/${collection}/${name}.json`);
  const before = readJSON(`${base}/rendered/${collection}/${name}.json`);
  const source = readJSON(`src/content/${collection}/${name}.json`);
  const current = normalizeDocument(source, common);
  const visibleSamples = displaySamples(source);
  const samplesRemoved = source.code_sample?.length && visibleSamples.length === 0;
  if (source.parameter_set === 'statedef') {
    assert.deepEqual(rendered.code.map(line => line.replace(/\s+/g, ' ')), copyLines(current, current.parameter).map(line => line.replace(/\s+/g, ' ')), `${name}: StateDef template`);
    assert.ok(rendered.sections.includes('LoadParameter'), `${name}: StateDef load order`);
  }
  const hidden = [source, ...(source.parameter ?? [])].flatMap(value => effectiveNotes(value).filter(note => !isPublicNote(note)));
  const sourceNotes = [source, ...(source.parameter ?? [])].flatMap(effectiveNotes);
  const hasOnlyInternalNotes = sourceNotes.length > 0 && sourceNotes.every(note => !isPublicNote(note));
  const internalSampleIndices = (source.code_sample ?? []).flatMap((sample, i) => sample.visibility === 'internal' ? [i] : []);
  const internalQandAIndices = (source.qanda ?? []).flatMap((item, i) => item.visibility === 'internal' ? [i] : []);
  const internalParameterIndices = (source.parameter ?? []).flatMap((item, i) => item.visibility === 'internal' ? [i] : []);
  const oldDocument = internalSampleIndices.length || internalQandAIndices.length || internalParameterIndices.length ? parse(readFileSync(pathFromRoot(`${base}/html/${collection}/${name}.html`), 'utf8')) : undefined;
  const oldSampleNodes = internalSampleIndices.length ? sampleNodes(oldDocument) : [];
  const oldQandANodes = internalQandAIndices.length ? qandaNodes(oldDocument) : [];
  const oldParameterNodes = internalParameterIndices.length ? findAll(oldDocument, node => attr(node, 'class') === 'parameter-entry') : [];
  const hiddenLegacyFragments = (source.parameter ?? []).flatMap(parameter =>
    (parameter.documentation?.hide_legacy ?? []).flatMap(field => stringLeaves(parameter[field]).map(parseFragment))
  );
  const hiddenFragments = [
    ...hidden.map(note => parseFragment(note.content)),
    ...hiddenLegacyFragments,
    ...internalSampleIndices.flatMap(i => oldSampleNodes[i] ? [oldSampleNodes[i]] : []),
    ...internalQandAIndices.flatMap(i => oldQandANodes[i] ? [oldQandANodes[i]] : []),
    ...internalParameterIndices.flatMap(i => oldParameterNodes[i] ? [oldParameterNodes[i]] : []),
  ];
  const hiddenLinks = hiddenFragments.flatMap(tree => findAll(tree, node => attr(node, 'href')).map(node => ({ href: attr(node, 'href'), text: compactText(node) })));
  hiddenLinks.push(...(source.quote ?? []).filter(item => item.visibility === 'internal').map(item => ({ href: item.url, text: item.title })));
  if (source.documentation?.associated_state !== undefined) {
    for (const state of legacy.associated_state ?? []) {
      if (!source.documentation.associated_state.includes(state)) hiddenLinks.push({ href: `./../State/${state}.html`, text: state });
    }
  }
  if (source.documentation?.associated_trigger !== undefined) {
    for (const trigger of legacy.associated_trigger ?? []) {
      if (!source.documentation.associated_trigger.includes(trigger)) hiddenLinks.push({ href: `./../Trigger/${trigger}.html`, text: trigger });
    }
  }
  for (const i of internalParameterIndices) {
    const heading = oldParameterNodes[i] && findAll(oldParameterNodes[i], node => node.tagName === 'h3')[0];
    const href = heading && '#' + attr(heading, 'id');
    hiddenLinks.push(...before.links.filter(link => link.href === href));
  }
  const hiddenMedia = hiddenFragments.flatMap(tree => findAll(tree, node => attr(node, 'src')).map(node => attr(node, 'src')).filter(Boolean));
  hiddenMedia.push(...(source.images ?? []).filter(image => image.visibility === 'internal').map(image => `/images/${collections[collection]}/${image.src}`));
  for (const id of before.sections) assert.ok(
    rendered.sections.includes(id)
      || (id === 'CodeSample' && samplesRemoved)
      || (id === 'QandA' && internalQandAIndices.length > 0 && !current.qanda.length)
      || (id === 'Version' && hasOnlyInternalNotes),
    `${name}: lost section #${id}`,
  );
  for (const link of before.links) assert.ok(
    rendered.links.some(candidate => candidate.href === referenceUrl(link.href) && candidate.text === link.text)
      || (!link.href && !link.text && name === 'StandBy' && rendered.text.includes('引用記事の登録はありません。'))
      || (!link.href && !link.text && name === 'BeginAction' && rendered.sections.includes('Quote'))
      || hiddenLinks.some(candidate => candidate.href === link.href && candidate.text === link.text)
      || (link.href === '#CodeSample' && samplesRemoved)
      || (link.href === '#Version' && hasOnlyInternalNotes),
    `${name}: lost link ${link.href}`,
  );
  for (const src of before.media.filter(Boolean)) {
    const gif = collection === 'state-controllers' && name === 'AfterImage'
      && afterImageGifFiles[src.replace(/^https:\/\/www\.youtube\.com\/embed\//, '')];
    if (gif) {
      assert.ok(rendered.media.includes(`/images/State/${gif}`), `${name}: missing replacement GIF ${gif}`);
      assert.ok(!rendered.media.includes(src), `${name}: still embedding ${src}`);
    } else assert.ok(rendered.media.includes(mediaUrl(src)) || hiddenMedia.includes(src), `${name}: lost media ${src}`);
  }
  const text = compactText(parseFragment(current.description));
  assert.ok(rendered.text.includes(text), `${name}: lost effective description`);
  for (const [index, entry] of (legacy.version ?? []).entries()) {
    const mapped = source.notes?.find(note => note.legacy_index === index);
    const publicContent = mapped ? (isPublicNote(mapped) ? mapped.content : undefined) : entry.content;
    if (publicContent) assert.ok(rendered.text.includes(compactText(parseFragment(publicContent))), `${name}: lost public history`);
  }
  if (collection === 'lifebars') checkLifebar(rendered, source, legacy);
  if (source.category === 'state') {
    assert.deepEqual(rendered.code.map(line => line.replace(/\s+/g, ' ')), copyLines(current, current.parameter).map(line => line.replace(/\s+/g, ' ')), `${name}: copy text differs from model`);
    const tree = parse(html);
    for (const id of ['Parameter', 'DefaultParameter', 'LoadParameter']) {
      const section = findAll(tree, node => attr(node, 'id') === id)[0];
      assert.ok(section, `${name}: missing ${id}`);
      for (const shared of common) assert.ok(textContent(section).toLowerCase().includes(shared.parameter.toLowerCase()), `${name}: ${id} missing ${shared.parameter}`);
    }
    if (name === 'Helper') assert.ok(rendered.code.some(line => /^; Size.XScale/.test(line)), 'Helper inherited assignment must be commented');
  }
  const document = parse(html);
  const url = '/MUGEN/document/' + collections[collection] + '/' + name + '.html';
  checkCopyControls(document, url);
  const entry = entries.get(url);
  assert.deepEqual(entry, catalogEntry({ id: name, data: source }, common), name + ': search entry');
  const ids = new Set(findAll(document, node => attr(node, 'id')).map(node => attr(node, 'id')));
  for (const [, anchor] of entry.params) {
    assert.ok(ids.has(anchor), name + ': missing search target ' + anchor);
    if (collection === 'state-controllers') {
      for (const prefix of ['line-', 'order-']) {
        assert.ok(ids.has(prefix + anchor), name + ': missing cross-reference ' + prefix + anchor);
      }
    }
  }
  if (collection === 'state-controllers') {
    const block = findAll(document, node => attr(node, 'id') === 'DefaultParameter')[0];
    assert.deepEqual(findAll(block, n => n.tagName === 'li').map(textContent), copyLines(current, current.parameter), name + ': exact copy including whitespace');
  }
  if (collection !== 'lifebars') {
    const templates = findAll(document, node => attr(node, 'id') === 'SampleCode');
    const lines = publicTemplate(source);
    assert.equal(templates.length, Number(lines.length > 0), `${name}: template publication`);
    if (lines.length) {
      assert.deepEqual(findAll(templates[0], node => node.tagName === 'li').map(textContent), lines, `${name}: template`);
      if (source.sample_code.description) assert.ok(compactText(templates[0]).includes(source.sample_code.description), `${name}: template instructions`);
    }
  }
  if (collection !== 'lifebars' && source.code_sample) {
    const samples = sampleNodes(document);
    assert.equal(samples.length, visibleSamples.length, `${name}: wrong visible sample count`);
    if (samplesRemoved) {
      assert.ok(!rendered.links.some(link => link.href === '#CodeSample'), name + ': empty samples in navigation');
      if (current.code_sample.length) assert.ok(ids.has('CodeSample'), name + ': legacy samples anchor');
    }
    for (const [i, sample] of visibleSamples.entries()) {
      assert.equal(compactText(samples[i].childNodes.find(node => node.tagName === 'h3')), sample.title.trim(), `${name}: public sample order/title`);
      const lines = findAll(samples[i], node => attr(node, 'class') === 'code').flatMap(code => findAll(code, node => node.tagName === 'li').map(textContent));
      assert.deepEqual(lines, hasCode(sample) ? sample.code.map(line => textContent(parseFragment(line))) : [], `${name}: public sample code changed`);
      if (sample.description) {
        const expectedDescription = parseFragment(sample.description);
        assert.ok(compactText(samples[i]).includes(compactText(expectedDescription)), `${name}: sample description missing`);
        const iframeAttrs = tree => findAll(tree, node => node.tagName === 'iframe').map(node => ({ src: attr(node, 'src') ?? '', srcdoc: attr(node, 'srcdoc') ?? '' }));
        assert.deepEqual(iframeAttrs(samples[i]), iframeAttrs(expectedDescription), `${name}: sample iframe changed`);
      }
    }
  }
  if (collection !== 'lifebars' && source.qanda) {
    const entries = qandaNodes(document);
    assert.equal(entries.length, current.qanda.length, `${name}: wrong public Q&A count`);
    for (const [i, item] of current.qanda.entries()) {
      const heading = findAll(entries[i], node => node.tagName === 'h3')[0];
      assert.equal(compactText(heading), item.q.trim(), `${name}: public Q&A order/question`);
      const { comment, references } = questionExtras(item);
      const extras = node => attr(node, 'class')?.split(' ').some(c => c === 'faq-comment' || c === 'faq-references');
      const answer = { childNodes: entries[i].childNodes.filter(node => !['h3', 'hr'].includes(node.tagName) && !extras(node)) };
      assert.equal(compactText(answer), compactText(parseFragment(item.a)), `${name}: public Q&A answer changed`);
      const extraNodes = entries[i].childNodes.filter(extras);
      assert.deepEqual(extraNodes.filter(n => n.tagName === 'div').map(compactText),
        comment ? [compactText(parseFragment(comment))] : [], `${name}: Q&A supplement`);
      const links = extraNodes.flatMap(n => findAll(n, child => child.tagName === 'a'));
      assert.deepEqual(links.map(n => [compactText(n), attr(n, 'href')]),
        references.map(ref => [ref.title, questionUrl(ref.url)]), `${name}: Q&A references`);
    }
  }
  if (source.documentation) {
    if (source.documentation.syntax) {
      const syntax = findAll(document, node => attr(node, 'id') === 'syntax')[0];
      assert.deepEqual(findAll(syntax, node => node.tagName === 'li').map(compactText), source.documentation.syntax.map(line => compactText(parseFragment(line))), `${name}: edited article syntax`);
    }
    if (source.documentation.associated_state !== undefined) {
      const associated = findAll(document, node => attr(node, 'class') === 'associated-trigger');
      const stateLinks = associated.flatMap(node => findAll(node, child => child.tagName === 'a' && attr(child, 'href')?.startsWith('./../State/')));
      assert.deepEqual(stateLinks.map(compactText), source.documentation.associated_state, `${name}: edited associated states`);
    }
    if (source.documentation.associated_trigger !== undefined) {
      const associated = findAll(document, node => attr(node, 'class') === 'associated-trigger');
      const triggerLinks = associated.flatMap(node => findAll(node, child => child.tagName === 'a' && attr(child, 'href')?.startsWith('./../Trigger/')));
      assert.deepEqual(triggerLinks.map(compactText), source.documentation.associated_trigger, `${name}: edited associated triggers`);
      for (const link of triggerLinks) {
        const href = attr(link, 'href');
        assert.equal(href, `./../Trigger/${compactText(link)}.html`, `${name}: edited trigger link target`);
        assert.ok(existsSync(pathFromRoot(`dist/MUGEN/document/Trigger/${compactText(link)}.html`)), `${name}: edited trigger destination missing`);
      }
    }
    const description = findAll(document, node => attr(node, 'class') === 'description' && attr(node, 'itemprop') === 'articleBody')[0];
    assert.ok(description, `${name}: missing article description`);
    // Associated links are rendered separately in the same container.
    const prose = { childNodes: description.childNodes.filter(node => attr(node, 'class') !== 'associated-trigger') };
    assert.equal(compactText(prose), text, `${name}: edited article description`);
    const descriptionMetadata = findAll(document, node => node.tagName === 'meta' && [attr(node, 'name'), attr(node, 'property')].some(value => ['description', 'og:description', 'twitter:description'].includes(value)));
    assert.equal(descriptionMetadata.length, 3, `${name}: missing description metadata`);
    for (const meta of descriptionMetadata) {
      assert.equal(attr(meta, 'content'), current.description.replace(/<[^>]*>?/gm, ''), `${name}: stale description metadata`);
    }
    if (source.documentation.evidence?.comment) assert.ok(!html.includes(source.documentation.evidence.comment), `${name}: description evidence leaked`);
  }
  const parameterEntries = findAll(document, node => attr(node, 'class') === 'parameter-entry');
  if (collection !== 'lifebars') {
    const parameters = current.parameter.filter(p => p.parameter);
    assert.equal(parameterEntries.length, parameters.length, `${name}: parameter count`);
    const order = findAll(document, node => attr(node, 'class') === 'load-order-table');
    assert.equal(order.length, Number(source.category !== 'trigger' && current.parameter.length > 0), `${name}: loading table`);
    if (order.length) {
      const rows = findAll(order[0], node => node.tagName === 'tr').slice(1);
      const compact = value => value.trim().replace(/\s+/g, ' ');
      assert.deepEqual(rows.map(row => findAll(row, n => n.tagName === 'code').map(compactText)),
        current.parameter.map(p => [compact(p.parameter), compact((p.load_priority ?? ['?']).join(', '))]), `${name}: loading order`);
    }
    for (const [i, p] of parameters.entries()) {
      const meta = cls => findAll(parameterEntries[i], node => attr(node, 'class') === cls).map(compactText);
      const expected = describeDefault(p).trim().replace(/\s+/g, ' ');
      assert.deepEqual(meta('default-value'), expected ? [expected] : [], `${name}.${p.parameter}: default`);
      const label = hasRequirementVariants(p) ? '省略可否はバージョンによる' :
        ({ required: '省略不可', instead: '代替書式' })[p.parameter_type];
      assert.deepEqual(meta('parameter-requirement'), label ? [label] : [], `${name}.${p.parameter}: requirement`);
    }
  }
  for (const i of internalParameterIndices) {
    const key = source.parameter[i].parameter;
    if (current.parameter.some(parameter => parameter.parameter === key)) continue;
    assert.ok(!parameterEntries.some(entry => compactText(findAll(entry, node => node.tagName === 'h3')[0]).startsWith(`${key} =`)), `${name}: internal parameter heading leaked`);
    assert.ok(!rendered.code.some(line => line.replace(/^;\s*/, '').split('=')[0].trim() === key), `${name}: internal parameter copy line leaked`);
    const loading = findAll(document, node => attr(node, 'id') === 'LoadParameter')[0];
    // Trigger pages have no controller loading-order section.
    if (source.category === 'state') assert.ok(loading, `${name}: missing controller loading section`);
    if (loading) assert.ok(!findAll(loading, node => node.tagName === 'th').some(node => compactText(node) === key), `${name}: internal parameter loading row leaked`);
  }
  for (const [index, parameter] of current.parameter.filter(parameter => parameter.parameter).entries()) {
    const requirementVariants = parameter.variants?.filter(variant => variant.parameter_type !== undefined) ?? [];
    if (requirementVariants.length) {
      const entry = parameterEntries[index];
      assert.ok(entry, `${name}: missing variant parameter ${parameter.parameter}`);
      const badge = findAll(entry, node => attr(node, 'class') === 'parameter-requirement')[0];
      if (requirementVariants.some(variant => variant.parameter_type !== parameter.parameter_type)) {
        assert.equal(compactText(badge), '省略可否はバージョンによる', `${name}: unconditional requirement badge`);
      }
      const variants = findAll(entry, node => attr(node, 'class') === 'variant-body');
      const requirements = { required: '省略不可', optional: '省略可', instead: '代替書式' };
      for (const [variantIndex, variant] of parameter.variants.entries()) {
        if (variant.parameter_type) assert.ok(compactText(variants[variantIndex]).replace(/\s+/g, '').includes(`指定${requirements[variant.parameter_type]}`), `${name}: missing scoped requirement`);
      }
    }
    const editorial = source.parameter?.find(item => item.parameter === parameter.parameter)?.documentation;
    if (!editorial) continue;
    const entry = parameterEntries[index];
    assert.ok(entry, `${name}: missing edited parameter ${parameter.parameter}`);
    const heading = findAll(entry, node => node.tagName === 'h3')[0];
    const purpose = parameter.value?.filter(Boolean).length ? ` = ${parameter.value.join(', ')}` : '';
    assert.equal(compactText(heading), `${parameter.parameter}${purpose}`, `${name}: edited assignment heading`);
    const description = findAll(entry, node => attr(node, 'class') === 'parameter-description')[0];
    assert.equal(compactText(description), compactText(parseFragment(parameter.description)), `${name}: edited description`);
    if (editorial.possible_value !== undefined) {
      const candidates = findAll(entry, node => attr(node, 'class') === 'possible-value')[0];
      assert.ok(candidates, `${name}: edited candidates missing`);
      if (Array.isArray(editorial.possible_value[0])) {
        const rows = findAll(candidates, node => node.tagName === 'tr');
        assert.deepEqual(rows.map(row => findAll(row, node => ['td', 'th'].includes(node.tagName)).map(compactText)), editorial.possible_value.map(row => row.map(cell => compactText(parseFragment(cell)))), `${name}: edited candidate table`);
      } else {
        for (const value of editorial.possible_value) assert.ok(compactText(candidates).includes(value), `${name}: edited candidate missing`);
      }
    }
    if (editorial.evidence?.comment) assert.ok(!html.includes(editorial.evidence.comment), `${name}: editorial evidence leaked`);
    if (['VelAdd', 'VelSet'].includes(name)) assert.ok(!compactText(entry).includes('乗算速度') && !compactText(entry).includes('ターゲット'), `${name}: old error is still public`);
  }
  assert.equal(findAll(document, node => attr(node, 'class')?.split(' ').includes('evidence')).length, 0, `${name}: evidence leaked into HTML`);
  const renderedNotes = findAll(document, node => attr(node, 'class') === 'specification-note');
  const publicNoteParents = [source, ...(source.parameter ?? []).filter(parameter => parameter.visibility !== 'internal')];
  assert.equal(renderedNotes.length, publicNoteParents.flatMap(value => effectiveNotes(value).filter(isPublicNote)).length, `${name}: wrong public note count`);
  for (const note of publicNoteParents.flatMap(value => effectiveNotes(value).filter(isPublicNote))) {
    assert.ok(renderedNotes.some(node => compactText(node).includes(compactText(parseFragment(note.content)))), `${name}: public note content missing`);
  }
  for (const note of hidden) assert.ok(!renderedNotes.some(node => compactText(node).includes(compactText(parseFragment(note.content)))), `${name}: internal note leaked`);
  if (name === 'Helper') {
    const value = source.parameter.find(p => p.parameter === 'Name').default[0].display;
    assert.ok(rendered.text.includes(value), 'Helper name format lost from documentation');
    assert.ok(rendered.code.some(line => line.includes(value)), 'Helper name format lost from copy output');
  }
  for (const { href } of rendered.links.filter(link => link.href.startsWith('#source-'))) assert.ok(ids.has(href.slice(1)), `${name}: dangling evidence link ${href}`);
  results.push({ collection, name, preserved: true, sections: rendered.sections, code: rendered.code });
}
mkdirSync(pathFromRoot('artifacts/mugen'), { recursive: true });
writeFileSync(pathFromRoot('artifacts/mugen/html-report.json'), JSON.stringify({ routes: manifest.routes.length, siteRoutes, tools: tools.map(t => t.href), localReferences, copyBlocks, pages: results }, null, 2) + '\n');
console.log(`Checked ${copyBlocks} copy blocks, ${siteRoutes.length} site pages and ${tools.length} tool entry points.`);
console.log(`Checked ${manifest.routes.length} existing routes and ${results.length} representative/index pages.`);
