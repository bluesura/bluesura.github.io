// Add colour to text nodes only. A comparison operator must never become HTML.
function highlight(element: Element) {
  if (element.childElementCount) return;
  const text = element.textContent!;
  const pattern = /"[^"]*"|;.*$|^\s*\[[^\]]+\]|^\s*[\w.]+(?=\s*=)|\b\d+(?:\.\d+)?\b/g;
  let start = 0;
  for (const token of text.matchAll(pattern)) {
    if (start === 0) element.replaceChildren();
    const span = document.createElement('span');
    span.textContent = token[0];
    span.className = token[0][0] === ';' ? 'comment' : /^\d/.test(token[0]) ? 'number'
      : token[0].trimStart().startsWith('[') ? 'section-name' : 'keyword';
    element.append(text.slice(start, token.index), span);
    start = token.index! + token[0].length;
  }
  if (start) element.append(text.slice(start));
}

function setup(block: HTMLElement) {
  const code = block.querySelector<HTMLElement>('.code')!;
  const lines = Array.from(code.querySelectorAll('li'));
  const source = lines.map(line => line.textContent).join('\n');
  const status = block.querySelector<HTMLElement>('.copy-status')!;
  const editor = block.querySelector('textarea');
  const copy = block.querySelector<HTMLButtonElement>('[data-copy]')!;
  const edit = block.querySelector<HTMLButtonElement>('[data-edit]')!;
  const reset = block.querySelector<HTMLButtonElement>('[data-reset]')!;
  const wrap = block.querySelector<HTMLButtonElement>('[data-wrap]')!;
  block.querySelector<HTMLElement>('.code-actions')!.hidden = false;
  for (const line of lines) highlight(line.querySelector(':scope > a:only-child') ?? line);
  function setWrap(on: boolean) {
    block.classList.toggle('wrapped', on);
    wrap.setAttribute('aria-pressed', String(on));
    wrap.textContent = on ? '折り返し解除' : '折り返す';
    if (editor) editor.wrap = on ? 'soft' : 'off';
  }
  setWrap(matchMedia('(max-width: 640px)').matches && source.split('\n').some(line => line.length > 32));
  wrap.addEventListener('click', () => setWrap(!block.classList.contains('wrapped')));
  if (editor) {
    editor.value = source;
    function mode(editing: boolean) {
      editor!.hidden = !editing;
      code.hidden = editing;
      edit.setAttribute('aria-pressed', String(editing));
      edit.textContent = editing ? '原文を表示' : editor!.value === source ? '編集' : '編集を続ける';
      copy.textContent = editing ? '編集内容をコピー' : 'コピー';
      status.textContent = '';
      if (editing) editor!.focus();
    }
    edit.addEventListener('click', () => mode(editor.hidden));
    editor.addEventListener('input', () => {
      reset.hidden = editor.value === source;
      status.textContent = '';
    });
    reset.addEventListener('click', () => {
      editor.value = source;
      reset.hidden = true;
      mode(false);
      edit.focus();
      status.textContent = '原文に戻しました。';
    });
    // A fragment always identifies the original line, even during an edit.
    document.addEventListener('click', event => {
      if ((event.target as Element).closest('a[href^="#line-"]')) mode(false);
    });
    window.addEventListener('hashchange', () => {
      if (!editor.hidden && location.hash.startsWith('#line-')) {
        mode(false);
        document.getElementById(location.hash.slice(1))?.scrollIntoView();
      }
    });
  }
  let timer: number;
  const plain = document.createElement('textarea');
  plain.readOnly = true;
  plain.setAttribute('aria-label', '手動コピー用の記述');
  plain.rows = 4;
  for (const button of block.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    button.addEventListener('click', async () => {
      const line = button.dataset.copy ? lines[Number(button.dataset.copy)] : null;
      const editing = editor && !editor.hidden;
      const text = editing ? editor.value : line?.textContent ?? source;
      clearTimeout(timer);
      plain.remove();
      status.textContent = '';
      if (!text.trim()) {
        status.textContent = 'コピーする記述がありません。';
        return;
      }
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = (editing ? '編集内容を' : line ? '指定の行を' : '') + 'コピーしました。';
        timer = window.setTimeout(() => { status.textContent = ''; }, 3000);
      } catch {
        if (editing) editor.select();
        else {
          // The rendered list can contain line numbers and collapsed alignment spaces.
          plain.value = text;
          code.before(plain);
          plain.focus();
          plain.select();
          plain.addEventListener('blur', () => plain.remove(), { once: true });
        }
        status.textContent = '記述を選択しました。端末のコピー操作を使ってください。';
      }
    });
  }
}
document.querySelectorAll<HTMLElement>('.code-block').forEach(setup);
