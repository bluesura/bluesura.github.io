// Normalize only the search key. Never rewrite the spelling used for display, links or copying.
export const fold = value => value.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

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
