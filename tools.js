// ============================================================================
// HAND AND EDIT. With the hand, pressing on the picture only turns or moves the
// view: nothing can be picked up or opened by accident. With Edit, things can be
// clicked and dragged. The choice is kept for next time.
// ============================================================================
let tool = store(() => localStorage.getItem('studio:tool'), null) === 'hand' ? 'hand' : 'edit';
const handOn = () => tool === 'hand';

function setTool(name) {
  tool = name === 'hand' ? 'hand' : 'edit';
  store(() => localStorage.setItem('studio:tool', tool));
  document.body.classList.toggle('hand', handOn());
  document.querySelectorAll('[data-tool]').forEach(b => { const on = b.dataset.tool === tool; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
  if (!handOn()) return;
  $('vp-hover-tooltip')?.classList.add('hidden');
  if (_vpPickerOpen) vpClosePicker();
  if (selectedId) selectItem(null);
}

Hooks.setup.push(() => {
  const button = (id, name, title) => el('button', { type: 'button', 'data-tool': id, title, on: { click: () => setTool(id) } }, icon(id === 'hand' ? 'hand' : 'pointer'), el('span', { text: name }));
  document.body.append(el('div', { id: 'tool-switch', role: 'group', 'aria-label': 'Hand or edit' },
    button('hand', 'Hand', 'Only look around; nothing can be picked up (H)'), button('edit', 'Edit', 'Click and drag things (E)')));
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, dialog, [contenteditable]') || document.body.classList.contains('walking')) return;
    const to = { KeyH: 'hand', KeyE: 'edit' }[e.code];
    if (to) setTool(to);
  });
  setTool(tool);
});
