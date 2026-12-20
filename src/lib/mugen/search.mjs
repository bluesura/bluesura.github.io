// Normalize only the search key. Never rewrite the spelling used for display, links or copying.
export const fold = value => value.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

// A list has one row per article even when several parameters match.
export function matchingArticlePaths(entries, query) {
  const { articles, parameters } = searchCatalog(entries, query);
  return new Set([...articles, ...parameters].map(match => match.url.split('#')[0]));
}

// GitHub Pages serves the same 404.html at any missing path. Only offer
// links from the local catalog, without forwarding an arbitrary request URL.
export function suggestArticles(entries, pathname) {
  let path;
  try { path = decodeURIComponent(pathname); } catch { return []; }
  const match = path.match(/^\/MUGEN\/document\/(State|Trigger|Lifebar)\/([^/]{1,80})\/?$/i);
  if (!match) return [];
  const name = match[2].replace(/\.html?$/i, '');
  if (!fold(name) || fold(name) === 'index') return [];
  const group = '/mugen/document/' + match[1].toLowerCase() + '/';
  const sameGroup = entries.filter(item => item.url.toLowerCase().startsWith(group));
  return searchCatalog(sameGroup, name).articles.filter(item => item.rank <= 3).slice(0, 3);
}

export function searchCatalog(entries, query, filter = '') {
  const key = fold(query);
  const articles = [], parameters = [];
  for (const entry of entries) {
    if (filter && entry.kind !== filter) continue;
    const name = fold(entry.name);
    const aliases = entry.aliases.map(fold);
    const rank = !key || name === key ? 0 : aliases.includes(key) ? 1
      : name.startsWith(key) ? 2 : name.includes(key) ? 3
      : fold(entry.purpose + entry.category).includes(key) || aliases.some(alias => alias.includes(key)) ? 4 : -1;
    if (rank !== -1) articles.push({ ...entry, rank });
    if (!key) continue;
    for (const [parameter, anchor] of entry.params) {
      const value = fold(parameter);
      if (value.includes(key) || fold(entry.name + '.' + parameter) === key) {
        parameters.push({ ...entry, parameter, url: entry.url + '#' + anchor, rank: value === key ? 0 : 1 });
      }
    }
  }
  const byRank = (a, b) => a.rank - b.rank;
  return { articles: articles.sort(byRank), parameters: parameters.sort(byRank) };
}
