import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'parse5';
import { attr, findAll, textContent } from './html.mjs';
import { pathFromRoot } from './files.mjs';

const origin = 'https://bluesura.github.io';

// Resolve against the requesting article, not the working directory. A set of the
// actual filenames also catches links that only work on case-insensitive systems.
export function checkSiteLinks(routes, toolRoutes) {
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
  const sitemap = readFileSync(pathFromRoot('dist/sitemap-0.xml'), 'utf8');
  for (const route of [...routes, ...toolRoutes]) {
    const tree = read(route);
    index(route, tree);
    const canonical = origin + route.replace(/\/index\.html$/, '/');
    const listed = sitemap.includes('<loc>' + canonical + '</loc>');
    if (listed !== (route !== '/404.html')) problems.push(route + ' (sitemap)');
    let scope = tree;
    if (toolRoutes.includes(route)) {
      scope = findAll(tree, n => n.tagName === 'nav' && attr(n, 'class')?.split(' ').includes('tool-links'))[0];
      if (!scope || !findAll(scope, n => attr(n, 'href') === '/Tools/').length) throw new Error(route + ': missing return link');
    } else {
      if (!anchors.get(route).has('main-inner')) throw new Error(route + ': missing #main-inner');
      const links = findAll(tree, n => attr(n, 'rel') === 'canonical');
      if (route === '/404.html') {
        if (links.length || !findAll(tree, n => attr(n, 'name') === 'robots' && attr(n, 'content') === 'noindex').length) problems.push(route + ' (noindex)');
      } else if (links.length !== 1 || attr(links[0], 'href') !== canonical) problems.push(route + ' (canonical URL)');
      if (route.startsWith('/MUGEN/document/') && !route.endsWith('/index.html')) {
        const fields = findAll(tree, n => attr(n, 'id') === 'report-url');
        if (fields.length !== 1 || textContent(fields[0]) !== canonical) problems.push(route + ' (report URL)');
      }
    }
    for (const node of findAll(scope, n => ['a', 'img', 'source', 'video', 'iframe'].includes(n.tagName))) {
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
