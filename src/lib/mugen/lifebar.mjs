import { repairFragment } from './links.mjs';
import { publicQuotes } from './normalize.mjs';

export const lifebarTopics = {
  resources: '読み込むファイルとエフェクト',
  gauges: '体力・パワーゲージ',
  portraits: '顔画像',
  names: 'キャラクター名',
  match: '試合進行とカウンター',
  guides: 'アニメーション・書式・フォント',
};

export const elementSource = 'https://github.com/fanyer/mugen/blob/b6885c654ba830157f5dd4f257bebfa738300df3/data/fight.def#L455-L596';
// These are omission rules for display elements only, not the assignments in a motif.
const elementDefaults = new Map([
  ['Font', { kind: 'derived', display: 'フォント番号を省略すると文字は表示されません。RGB の省略値は 256, 256, 256 です' }],
  ['Offset', { kind: 'literal', value: '0, 0' }],
  ['DisplayTime', { kind: 'derived', display: 'Spr・Font は1フレーム、Anim はアニメーションの1ループ分' }],
  ['Facing', { kind: 'literal', value: 1, display: 'Font には適用されません' }],
  ['VFacing', { kind: 'literal', value: 1, display: 'Font には適用されません' }],
  ['LayerNo', { kind: 'derived', display: '通常は 0。部品によって異なります' }],
  ['Scale', { kind: 'literal', value: '1, 1', display: 'Font には適用されません' }],
]);

export function lifebarParameters(doc) {
  return doc.parameter.filter(p => p.parameter && p.visibility !== 'internal').map(p => {
    const element = doc.title !== 'FightFx' && !(doc.title === 'Combo' && p.parameter === 'DisplayTime')
      && elementDefaults.get(p.parameter);
    return {
      ...p, description: repairFragment(p.description),
      default: p.default ?? (element ? [{ ...element, environment: { engine: 'mugen', runtime: ['mugen-1.0'] } }] : undefined),
    };
  });
}

export function lifebarHeading(doc) {
  return doc.lifebar?.kind === 'section' ? doc.group : doc.page.subtitle;
}

// Match the most specific public field first (e.g. Face.Spr before Spr).
// Keep each player's line distinct even when it points to the same explanation.
export function exampleLinks(lines, parameters) {
  const names = parameters.map(p => p.parameter).sort((a, b) => b.length - a.length);
  return lines.map(line => {
    const key = line.match(/^\s*([\w.]+)\s*=/)?.[1];
    if (!key) return;
    const field = key.replace(/^Font\d+$/i, 'Font【FontNumber】').toLowerCase();
    const target = names.find(name => field === name.toLowerCase() || field.endsWith('.' + name.toLowerCase()));
    if (target) return { id: 'line-' + key, target, key };
  });
}

export function lifebarQuotes(doc) {
  return publicQuotes(doc).filter(item => item.title.trim() !== '-' && (item.url || item.title));
}

export function guideOutline(html, quotes) {
  const steps = [];
  const body = guideBody(html, quotes).replace(/<h2>([^<]+)<\/h2>/gi, (_, label) => {
    const id = 'guide-step-' + (steps.length + 1);
    steps.push({ id, label });
    return `<h2 id="${id}">${label}</h2>`;
  });
  return { body, steps };
}

export function guideBody(html, quotes = []) {
  // MakeFont's original HTML stays intact in the source. Only move a list
  // when every link and title is already present in the public bibliography.
  const inlineQuotes = /<section><div><h2>引用記事<\/h2><ul>(.*?)<\/ul><\/div><\/section>/;
  const link = /<li><a href='([^']+)' target='_blank'>([^<]+)<\/a><\/li>/g;
  const body = html.replace(inlineQuotes, (section, items) => {
    const remaining = items.replace(link, (entry, href, title) =>
      quotes.some(q => q.url === href.replaceAll('&amp;', '&') && q.title === title) ? '' : entry);
    return remaining.trim() ? section : '';
  });
  // The page heading already holds the original title and anchor.
  return repairFragment(body.replace(/^<h1\b[^>]*>[^<]*<\/h1>/i, '')
    .replace("<h3 id='apply'>ちょっと応用</h2>", "<h3 id='apply'>ちょっと応用</h3>"));
}
