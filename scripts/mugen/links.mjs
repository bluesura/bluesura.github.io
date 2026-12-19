import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'parse5';
import { attr, findAll } from './html.mjs';
import { pathFromRoot } from './files.mjs';

const origin = 'https://bluesura.github.io';

// Resolve against the requesting article, not the working directory. A set of the
// actual filenames also catches links that only work on case-insensitive systems.
export function checkArticleLinks(routes) {
  const files = new Set(readdirSync(pathFromRoot('dist'), { recursive: true })
    .map(file => '/' + file.replaceAll('\\', '/')));
  const anchors = new Map();
  const problems = [];
  const refs = [];
  const read = route => parse(readFileSync(pathFromRoot('dist' + route), 'utf8'));
  function index(route, tree) {
    const targets = new Set();
    for (const node of findAll(tree, node => node.tagName)) {
      if (attr(node, 'id')) targets.add(attr(node, 'id'));
      if (node.tagName === 'a' && attr(node, 'name')) targets.add(attr(node, 'name'));
    }
    anchors.set(route, targets);
  }
  for (const route of routes) {
    const tree = read(route);
    index(route, tree);
    const main = findAll(tree, node => attr(node, 'id') === 'main-inner')[0];
    if (!main) throw new Error(route + ': missing #main-inner');
    for (const node of findAll(main, n => ['a', 'img', 'source', 'video', 'iframe'].includes(n.tagName))) {
      const raw = attr(node, node.tagName === 'a' ? 'href' : 'src');
      if (raw === undefined) continue;
      const url = new URL(raw, origin + route);
      if (url.origin !== origin) continue;
      const file = decodeURIComponent(url.pathname.replace(/\/$/, '/index.html'));
      refs.push({ route, raw, file, fragment: decodeURIComponent(url.hash.slice(1)) });
    }
  }
  for (const { file, fragment, route, raw } of refs) {
    if (!raw || !files.has(file)) problems.push(route + ' → ' + raw + ' (file)');
    else if (fragment && file.endsWith('.html')) {
      if (!anchors.has(file)) index(file, read(file));
      if (!anchors.get(file).has(fragment)) problems.push(route + ' → ' + raw + ' (anchor)');
    }
  }
  if (problems.length) throw new Error('Unresolved local references:\n' + problems.join('\n'));
  return refs.length;
}
