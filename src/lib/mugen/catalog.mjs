import { lifebarHeading, lifebarParameters } from './lifebar.mjs';
import { normalizeDocument } from './normalize.mjs';

export const groups = {
  state: { label: 'State', path: 'State' },
  statetype: { label: 'StateDef', path: 'State' },
  trigger: { label: 'Trigger', path: 'Trigger' },
  lifebar: { label: 'Lifebar', path: 'Lifebar' },
};

// Public URLs use the original file spelling and the pre-filter parameter index.
export function parameterAnchor(param, index, lifebar = false) {
  return lifebar ? param.parameter
    : 'parameter-' + param.parameter.replace(/[^a-zA-Z0-9_.-]+/g, '-') + '-' + (param.anchor_index ?? index);
}

const uses = {
  Helper: '飛び道具や分身を別のステートで動かす',
  Projectile: '飛び道具の移動・攻撃・消滅をまとめて設定する',
  HitDef: '攻撃を当てたときのダメージや吹き飛ばしを決める',
  GetHitVar: '被弾したときの速度やダメージを調べる',
  Time: '現在のステートの経過時間を調べる',
  '[Time]': '残り時間の表示とカウントの速さを変える',
};

export function catalogEntry({ id, data }, common) {
  const bar = Boolean(data.lifebar);
  const doc = bar ? data : normalizeDocument(data, common);
  const kind = bar ? 'lifebar' : doc.category;
  const name = bar ? lifebarHeading(doc) : kind === 'statetype' ? 'Type = ' + doc.state : doc.state || doc.trigger;
  const params = (bar ? lifebarParameters(doc) : doc.parameter).filter(p => p.parameter);
  const aliases = new Set([id]);
  if (name === 'Helper' || name === 'Projectile') aliases.add('飛び道具');
  if (kind === 'state') aliases.add('Type = ' + name);
  if (kind === 'statetype') aliases.add('StateDef ' + name);
  for (const line of doc.syntax ?? []) {
    const syntax = line.split(';')[0].trim();
    if (syntax) aliases.add(syntax);
  }
  if (name === 'GetHitVar') {
    for (const [key] of params[0].possible_value.slice(1)) aliases.add(name + '(' + key + ')');
  }
  aliases.delete(name);
  return {
    kind, name, url: '/MUGEN/document/' + groups[kind].path + '/' + id + '.html',
    purpose: uses[name] ?? doc.page.category[1], category: doc.page.category[0],
    aliases: [...aliases].filter(Boolean),
    params: params.map((p, index) => [p.parameter, parameterAnchor(p, index, bar)]),
  };
}
