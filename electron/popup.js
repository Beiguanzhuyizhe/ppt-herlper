const element = selector => document.querySelector(selector);
let id, timer;

function act(kind, question) {
  if (id) window.popup.act({ id, kind, question });
}
function resetTimer() {
  clearTimeout(timer);
  timer = setTimeout(() => act('close'), 120000);
}

const unsubscribe = window.popup.onView(view => {
  id = view.id;
  element('small').hidden = view.topmost !== false;
  const disabled = view.loading || !view.history.length;
  element('strong').textContent = (view.source === 'ocr' ? 'OCR · ' : '剪贴板 · ') + view.term;
  element('#save').disabled = disabled || view.saved;
  element('#save').textContent = view.saved ? '已收录' : '收录';
  element('input').disabled = element('form button').disabled = disabled;
  const lines = view.history.map(m => (m.role === 'user' ? '你问 · ' : '') + m.content);
  if (view.error) lines.push(view.error);
  if (view.loading) lines.push('正在查询…');
  const body = element('main');
  body.textContent = lines.join('\n\n');
  body.scrollTop = body.scrollHeight;
  resetTimer();
});
element('#close').onclick = () => act('close');
element('#save').onclick = () => act('collect');
element('form').onsubmit = event => {
  event.preventDefault();
  const input = element('input');
  if (!input.disabled && input.value.trim()) {
    act('ask', input.value);
    input.value = '';
  }
};
for (const event of ['pointermove', 'keydown', 'wheel']) window.addEventListener(event, resetTimer);
window.addEventListener('pagehide', () => {
  clearTimeout(timer);
  unsubscribe();
});
