export const contact = {
  email: 'suteadddayov@gmail.com',
  issues: 'https://github.com/bluesura/bluesura.github.io/issues',
  feedback: 'https://docs.google.com/forms/d/e/1FAIpQLSd88pIqXSasRprkPGCCcHWAblUdVBd0C-HPS-Gii7OU02Rgqw/viewform',
  improvement: 'https://docs.google.com/forms/d/e/1FAIpQLSduC8DJrOCDl9ml3st4cUTmjcoE1lRxnjkHDvhSziJ5ispTuQ/viewform',
};

export const tools = [
  { name: 'CNS Lint', href: '/Tools/cnslint.html', use: 'キャラの記述をチェックする' },
  { name: 'Image Ratio Adjuster', href: '/Tools/image-ratio-adjuster.html', use: '画像のサイズと縦横比を調整する' },
  { name: 'Emoji Art Generator', href: '/Tools/emoji-art-generator.html', use: '画像を絵文字で描き直す' },
  { name: 'PureCanvas', href: '/Tools/PureCanvas.html', use: '参考画像やメモをボードに並べる' },
];

// Astro uses directory-style routes at build time even for pages emitted as .html.
// Match complete index paths so that Lifebar/LifeBar.html stays a detail page.
export function publishedPath(pathname) {
  const path = pathname.replace(/\/$/, '');
  if (!path || /^\/(?:Tools|MUGEN\/document\/(?:State|Trigger|Lifebar))$/.test(path)) return path + '/';
  return /\.[a-z0-9]+$/i.test(path) ? path : path + '.html';
}

// Only a published page and an existing article anchor belong in a report.
// Local search terms, editor contents and preview hosts stay on the device.
export function reportLinks(title, page, anchor = '') {
  const url = new URL(page);
  url.search = '';
  url.hash = anchor;
  const subject = encodeURIComponent('記事の報告「' + title + '」');
  const body = encodeURIComponent(url.href + '\n\n気になった箇所\n\nMUGEN のバージョンと実際の挙動\n');
  return {
    url: url.href,
    issue: contact.issues + '/new?title=' + subject + '&body=' + body,
    mail: 'mailto:' + contact.email + '?subject=' + subject + '&body=' + body,
  };
}
