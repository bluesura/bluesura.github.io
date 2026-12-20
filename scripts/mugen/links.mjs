import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'parse5';
import { attr, findAll, textContent } from './html.mjs';
import { pathFromRoot } from './files.mjs';

const origin = 'https://bluesura.github.io';
const headResources = new Set(['icon', 'apple-touch-icon', 'manifest', 'stylesheet', 'modulepreload']);

function resourceLinks(node) {
  if (node.tagName === 'a' || (node.tagName === 'link' && headResources.has(attr(node, 'rel')))) return [attr(node, 'href')];
  if (node.tagName === 'video') return [attr(node, 'src'), attr(node, 'poster')];
  if (['img', 'source', 'iframe', 'script'].includes(node.tagName)) return [attr(node, 'src')];
  return [];
}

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
      const id = attr(node, 'id');
      if (id && targets.has(id)) problems.push(route + ' (duplicate target #' + id + ')');
      if (id) targets.add(id);
      if (node.tagName === 'a' && attr(node, 'name')) targets.add(attr(node, 'name'));
    }
    anchors.set(route, targets);
  }
  const sitemap = readFileSync(pathFromRoot('dist/sitemap-0.xml'), 'utf8');
  for (const route of [...routes, ...toolRoutes]) {
    const tree = read(route);
    index(route, tree);
    const tool = toolRoutes.includes(route);
    const article = route.startsWith('/MUGEN/document/') && !route.endsWith('/index.html');
    const canonical = origin + route.replace(/\/index\.html$/, '/');
    const listed = sitemap.includes('<loc>' + canonical + '</loc>');
    if (listed !== (route !== '/404.html')) problems.push(route + ' (sitemap)');
    let scope = tree;
    if (tool) {
      scope = findAll(tree, n => n.tagName === 'nav' && attr(n, 'class')?.split(' ').includes('tool-links'))[0];
      if (!scope || !findAll(scope, n => attr(n, 'href') === '/Tools/').length) throw new Error(route + ': missing return link');
    } else {
      if (!anchors.get(route).has('main-inner')) throw new Error(route + ': missing #main-inner');
      const indexed = findAll(tree, n => attr(n, 'data-pagefind-body') !== undefined);
      if (indexed.length !== Number(article) || (article && indexed[0].tagName !== 'article')) problems.push(route + ' (search scope)');
      if (['/index.html', '/404.html', '/Tools/index.html'].includes(route)) {
        const main = findAll(tree, n => attr(n, 'id') === 'main-inner')[0];
        const destinations = new Set(findAll(main, n => n.tagName === 'a').map(n => attr(n, 'href')));
        const lists = ['/MUGEN/document/State/#Controllers', '/MUGEN/document/State/#StateDef', '/MUGEN/document/Trigger/', '/MUGEN/document/Lifebar/'];
        const required = route === '/404.html' ? lists : route === '/Tools/index.html' ? toolRoutes : [...lists, ...toolRoutes];
        for (const href of required) if (!destinations.has(href)) problems.push(route + ' (missing link ' + href + ')');
      }
      const links = findAll(tree, n => attr(n, 'rel') === 'canonical');
      if (route === '/404.html') {
        if (links.length || !findAll(tree, n => attr(n, 'name') === 'robots' && attr(n, 'content') === 'noindex').length) problems.push(route + ' (noindex)');
      } else if (links.length !== 1 || attr(links[0], 'href') !== canonical) problems.push(route + ' (canonical URL)');
      if (article) {
        const fields = findAll(tree, n => attr(n, 'id') === 'report-url');
        if (fields.length !== 1 || textContent(fields[0]) !== canonical) problems.push(route + ' (report URL)');
      }
    }
    const elements = findAll(scope, n => n.tagName);
    for (const node of elements) {
      for (const name of ['for', 'aria-controls', 'aria-labelledby', 'aria-describedby']) {
        const ids = attr(node, name);
        if (!ids) continue;
        for (const id of ids.split(/\s+/)) {
          if (!anchors.get(route).has(id)) problems.push(route + ' (' + name + ' → #' + id + ')');
        }
      }
    }
    // The tools have independent app bundles. Only check their shared navigation assets here.
    if (tool) {
      const styles = findAll(tree, n => attr(n, 'rel') === 'stylesheet' && attr(n, 'href') === '/styles/tool-links.css');
      if (styles.length !== 1) problems.push(route + ' (tool navigation stylesheet)');
      elements.push(...styles);
    }
    for (const raw of elements.flatMap(resourceLinks)) {
      if (raw === undefined) continue;
      const url = new URL(raw, origin + route);
      if (url.origin !== origin) continue;
      // A GitHub Pages 404 can be served at any directory depth.
      if (route === '/404.html' && !raw.startsWith('#') && new URL(raw, origin + '/missing/deep/path').href !== url.href) {
        problems.push(route + ' → ' + raw + ' (relative 404 reference)');
      }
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
