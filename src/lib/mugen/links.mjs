// Only translate known historical spellings. Keep the original URLs in the source data.
const trigger2002 = '/MUGEN/document/Official/2002.04.14/trigger.html#';
const aliases = new Map([
  [trigger2002 + 'Const', trigger2002 + 'Const%20(*)'],
  [trigger2002 + 'PI', trigger2002 + 'Pi'],
  [trigger2002 + 'TimeMod', trigger2002 + 'TimeMod(*,**,***)'],
  ...['MoveType', 'ProjContact', 'ProjGuarded', 'ProjHit'].map(name =>
    [trigger2002 + name, trigger2002 + name + '(*,***)']),
  ['./../State/HitOverride.html', './../State/HitOverRide.html'],
  ['./../Trigger/Pi.html', './../Trigger/PI.html'],
  ['./../Trigger/GetHitVar(hitshaketime).html', './../Trigger/GetHitVar.html#Parameter'],
  ['./../Trigger/GetHitVar(hittime).html', './../Trigger/GetHitVar.html#Parameter'],
  ['./Round.html#RoundState', '../Trigger/RoundState.html#RoundState'],
]);

export function referenceUrl(url) {
  const wiki = /^\/redirect\/\?url=(homotaro\.s44\.xrea\.com\/pukiwiki\/pukiwiki\.php\?[a-zA-Z0-9]+)&protocol=http$/.exec(url);
  if (wiki) return 'http://' + wiki[1];
  return aliases.get(url) ?? url;
}

export function mediaUrl(src) {
  return src.replace(/^\.\/media\/img\//, '/images/State/')
    .replace(/^\/public\/images\/lifebar\//, '/images/Lifebar/');
}

// Use the locally preserved edition for the reviewed Q&A citations only.
const faqMirrors = new Map([
  ['mugendocs/readme.txt', '1.0/readme.txt'],
  ['mugendocs-11b1/history.html', '1.1b1/history.html'],
  ['mugendocs-11b1/cns.html', '1.1b1/cns.html'],
  ['mugendocs-11b1/trigger.html#pi-math', '1.1b1/trigger.html#pi-math'],
  ...['gamewidth', 'gameheight', 'teammode', 'powermax'].map(key =>
    ['mugendocs/trigger.html#' + key, '1.0/trigger.html#' + key]),
]);
export function questionUrl(url) {
  const key = /^(?:https:\/\/web\.archive\.org\/web\/)?https?:\/\/www\.elecbyte\.com\/(.+)$/.exec(url)?.[1];
  const local = faqMirrors.get(key);
  return local ? '/MUGEN/document/Official/' + local : referenceUrl(url);
}

// Old table cells and Lifebar descriptions contain small fragments of trusted HTML.
// Change only attribute values, leaving examples, whitespace and link labels intact.
export function repairFragment(html) {
  return html?.replace(/(<(?:img|a)\b[^>]*?\s)(src|href)=(["'])([^"']*)\3/gi,
    (_, start, attr, quote, url) => start + attr + '=' + quote +
      (attr.toLowerCase() === 'src' ? mediaUrl(url) : referenceUrl(url)) + quote);
}
