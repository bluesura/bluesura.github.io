import { groups } from '../lib/mugen/catalog.mjs';
import { searchCatalog, suggestArticles } from '../lib/mugen/search.mjs';
import { catalog, type Entry } from './catalog-data';

const search = document.querySelector<HTMLLabelElement>('.catalog-search')!;
const input = search.querySelector('input')!;
const panel = document.getElementById('reference-index')!;
const results = document.getElementById('matches')!;
const count = document.getElementById('result-count')!;
const filters = panel.querySelector<HTMLElement>('.group-buttons')!;
const openButton = document.querySelector<HTMLButtonElement>('#open-index')!;
const dialog = document.querySelector<HTMLDialogElement>('#index-dialog')!;
const dialogBar = dialog.querySelector('.dialog-bar')!;
const narrow = matchMedia('(max-width: 960px)');
const saved = history.state?.catalog;
let group = saved?.group ?? '';
let entries: Entry[];
let indexScroll: number | undefined = saved?.scroll;
let shortcutOrigin: HTMLElement | undefined;

function positionResults(top?: number) {
  const active = results.querySelector<HTMLElement>('[aria-current="page"]');
  const previous = active?.previousElementSibling as HTMLElement | null;
  results.scrollTop = top ?? (!input.value && previous ? previous.offsetTop : 0);
}

function placeIndex() {
  if (narrow.matches) {
    dialogBar.prepend(search);
    dialog.append(panel);
  } else {
    dialog.close();
    document.getElementById('search-home')!.append(search);
    document.getElementById('index-home')!.append(panel);
  }
}
function openIndex() {
  if (narrow.matches && !dialog.open) {
    dialog.showModal();
    positionResults(indexScroll);
  }
  input.focus({ preventScroll: true });
  input.select();
}
function restoreFocus(fallback?: HTMLElement) {
  const origin = shortcutOrigin;
  shortcutOrigin = undefined;
  (origin?.isConnected ? origin : fallback)?.focus({ preventScroll: true });
}
function remember() {
  const catalog = { group, query: input.value, scroll: results.clientHeight ? results.scrollTop : indexScroll,
    open: dialog.open, body: !!results.querySelector('[data-body-results]'),
    expanded: Object.fromEntries(Array.from(results.querySelectorAll('details'), d => [d.dataset.rank, d.open])) };
  history.replaceState({ ...history.state, catalog }, '');
}
function row(entry: Entry) {
  const link = document.createElement('a');
  link.className = 'result';
  link.href = entry.url;
  if (entry.url === location.pathname) link.setAttribute('aria-current', 'page');
  const title = document.createElement('b');
  title.textContent = entry.parameter ?? entry.name;
  const kind = document.createElement('small');
  kind.textContent = groups[entry.kind].label;
  const label = document.createElement('span');
  label.textContent = entry.parameter ? entry.name : entry.purpose;
  link.append(title, kind, label);
  return link;
}

// Pagefind is available after a production build. Keep the text local and only
// show matches whose paths are in the public catalog, even with an old index.
async function searchBody(button: HTMLButtonElement, restoreScroll?: number) {
  button.disabled = true;
  button.textContent = '本文を検索中…';
  const query = input.value.trim();
  const path = '/pagefind/pagefind.js';
  try {
    const pagefind = await import(/* @vite-ignore */ path);
    const { results: hits }: { results: { data(): Promise<{ url: string }> }[] } = await pagefind.search(query);
    const pages = await Promise.all(hits.map(hit => hit.data()));
    if (!button.isConnected) return;
    const byPath = new Map(entries.filter(item => !group || item.kind === group).map(item => [item.url, item]));
    const matches = pages.map(page => byPath.get(page.url)).filter((entry): entry is Entry => !!entry);
    const back = document.createElement('button');
    back.type = 'button';
    back.dataset.bodyResults = '';
    back.textContent = '索引の結果に戻る';
    back.addEventListener('click', () => {
      render();
      input.focus({ preventScroll: true });
    });
    count.textContent = '本文の一致　' + matches.length + '件';
    results.replaceChildren(back, ...matches.map(row));
    results.scrollTop = restoreScroll ?? 0;
    if (restoreScroll == null) back.focus({ preventScroll: true });
  } catch {
    button.textContent = '本文検索を再試行';
    button.disabled = false;
  }
}

function render(restore = false) {
  const { articles, parameters } = searchCatalog(entries, input.value, group);
  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.group === group));
  }
  count.textContent = '記事 ' + articles.length + '件' + (parameters.length ? ' ・ 項目 ' + parameters.length + '件' : '');
  const matches = document.createDocumentFragment();
  const first = articles.filter(entry => entry.rank <= 1);
  matches.append(...first.map(row));
  for (const rank of [0, 1]) {
    const items = parameters.filter(entry => entry.rank === rank);
    if (!items.length) continue;
    const section = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = (rank === 0 ? '項目名の一致　' : '項目名の部分一致　') + items.length + '件';
    section.open = restore && saved?.expanded?.[rank] != null ? saved.expanded[rank] : !first.length && (rank === 0 || items.length === parameters.length);
    section.dataset.rank = String(rank);
    section.append(summary, ...items.map(row));
    matches.append(section);
  }
  matches.append(...articles.slice(first.length).map(row));
  if (!matches.childElementCount) {
    const message = document.createElement('p');
    message.textContent = '一致する項目がありません。語句を短くするか、分野別の一覧を開いてください。';
    matches.append(message);
  }
  if (import.meta.env.PROD && input.value.trim()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '記事の本文も検索';
    button.addEventListener('click', () => searchBody(button));
    matches.prepend(button);
  }
  results.replaceChildren(matches);
  positionResults(restore ? saved?.scroll : undefined);
  const body = results.querySelector('button');
  if (restore && saved?.body && body) searchBody(body, saved.scroll);
}

function init(items: Entry[]) {
  entries = items;
  const suggestions = document.getElementById('suggestions');
  if (suggestions) {
    const possible = suggestArticles(entries, location.pathname);
    for (const item of possible) {
      const link = document.createElement('a');
      link.href = item.url;
      const name = document.createElement('strong');
      const purpose = document.createElement('span');
      name.textContent = item.name;
      purpose.textContent = item.purpose;
      link.append(name, purpose);
      suggestions.querySelector('.destination-list')!.append(link);
    }
    suggestions.hidden = !possible.length;
  }
  input.value = saved?.query ?? '';
  search.hidden = openButton.hidden = filters.hidden = false;
  document.documentElement.classList.add('search-ready');
  placeIndex();
  narrow.addEventListener('change', placeIndex);
  openButton.addEventListener('click', openIndex);
  results.addEventListener('scroll', () => { indexScroll = results.scrollTop; }, { passive: true });
  dialogBar.querySelector('button')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (narrow.matches) restoreFocus(openButton);
    else shortcutOrigin = undefined;
  });
  if (saved?.open && narrow.matches) openIndex();
  render(true);
  filters.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest('button');
    if (!button) return;
    group = button.dataset.group;
    render();
  });
  input.addEventListener('input', () => render());
  input.addEventListener('keydown', event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Enter' || event.key === 'ArrowDown') {
      const first = results.querySelector<HTMLAnchorElement>(':scope > a, details[open] a');
      if (!first) return;
      event.preventDefault();
      if (event.key === 'Enter') first.click();
      else first.focus();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (dialog.open) {
        dialog.close();
        return;
      }
      input.value = '';
      if (shortcutOrigin?.isConnected) restoreFocus();
      else input.blur();
      render();
    }
  });
  document.addEventListener('keydown', event => {
    const target = event.target as HTMLElement;
    if (event.key !== '/' || event.isComposing || event.metaKey || event.ctrlKey || event.altKey
      || target.closest('input, textarea, select, [contenteditable]') || !getSelection()?.isCollapsed) return;
    event.preventDefault();
    if (!dialog.open) shortcutOrigin = target === document.body ? undefined : target;
    openIndex();
  });
  input.addEventListener('blur', () => {
    if (!narrow.matches) shortcutOrigin = undefined;
  });
  for (const example of document.querySelectorAll<HTMLButtonElement>('[data-query]')) {
    example.hidden = false;
    example.addEventListener('click', () => {
      group = '';
      input.value = example.dataset.query!;
      openIndex();
      render();
    });
  }
  document.addEventListener('click', event => {
    const link = (event.target as HTMLElement).closest('a');
    if (!link) return;
    remember();
    // Hash navigation within the current document never unloads the dialog.
    if (dialog.open && link.pathname === location.pathname && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      dialog.close();
    }
  }, true);
  window.addEventListener('pagehide', remember);
}

catalog
  .then(init)
  .catch(() => { count.textContent = '一覧から探す'; });
