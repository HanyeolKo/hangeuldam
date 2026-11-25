import { KEYMAP, matchKeymap, keyLabels } from './KEYMAP.js';

// State and app operations stay owned by app.js. The registry resolves only known commands.
export function createShortcuts({ getState, getEditor, isFullscreen, leaveFullscreen, onError, onStatus }) {
  const $ = id => document.getElementById(id);
  const dialog = $('shortcuts-dialog');
  let invoker = null, restoreFocus = true;
  const frame = () => getEditor()?.element;
  const automation = () => frame()?.contentWindow?.rhwpStudio?.automation;
  const input = () => frame()?.contentDocument?.querySelector('textarea[aria-label="문서 편집 입력"]');
  const click = id => { const button = $(id); if (button && !button.disabled) button.click(); };
  const editorCommand = entry => {
    const api = automation();
    if (!api?.isEnabled(entry.command)) return;
    input()?.focus({ preventScroll: true });
    const result = api.execute(entry.command, undefined, { allowDialog: Boolean(entry.dialog) });
    if (result?.ok === false && result.reason !== 'disabled') throw new Error(result.message || '편집 명령을 실행하지 못했습니다.');
  };
  const documentZoom = (command, reader) => getState().editing ? editorCommand({ command }) : reader();
  const page = value => { $('page-input').value = String(value); $('page-input').dispatchEvent(new Event('change')); };
  const handlers = {
    open: () => click('open-file'), download: () => click('download-hwp'), local: () => click('save-local'),
    original: () => click('download-original'), close: () => click('close-document'), edit: () => click('edit-document'),
    fullscreen: () => click('toggle-fullscreen'), text: () => click('toggle-text'),
    zoomIn: () => documentZoom('view:zoom-in', () => click('zoom-in')),
    zoomOut: () => documentZoom('view:zoom-out', () => click('zoom-out')),
    actualSize: () => documentZoom('view:zoom-100', () => {
      // The host owns the zoom value; its explicit event also supports menu/touch actions.
      window.dispatchEvent(new CustomEvent('hangeuldam:readerzoom', { detail: 1 }));
    }),
    fit: () => documentZoom('view:zoom-fit-width', () => click('fit-page')),
    previous: () => click('prev-page'), next: () => click('next-page'), first: () => page(1),
    last: () => page(Number($('page-input').max)), help: () => show(), editorCommand,
  };

  function enabled(entry) {
    const state = getState();
    if (entry.id === 'help.shortcuts') return true;
    if (entry.id === 'file.open') return !state.operationLocked;
    if (state.busy || !state.current) return false;
    if (entry.scope === 'reader' && state.editing) return false;
    if (entry.nativeEditing) return false; // Native editing requires the original trusted key event.
    if (entry.scope === 'editor') return state.editing && Boolean(automation()?.isEnabled(entry.command));
    if (entry.id === 'page.previous') return !$('prev-page').disabled;
    if (entry.id === 'page.next') return !$('next-page').disabled;
    return true;
  }

  function execute(entry) {
    if (!enabled(entry)) return false;
    try { handlers[entry.handler](entry); return true; }
    catch (error) { onError(error.message); return false; }
  }

  // Lower-case, whitespace-free text so a query matches the label, group, id or any key spelling.
  const squash = text => String(text).toLowerCase().replace(/\s+/g, '');
  function searchText(entry) {
    const parts = [entry.label, entry.group, entry.id];
    for (const binding of entry.keys) {
      const tokens = keyLabels(binding), key = tokens[tokens.length - 1];
      parts.push(tokens.join('+'), binding.code);
      const primary = binding.mod ? [['ctrl'], ['cmd']] : [[binding.ctrl && 'ctrl', binding.meta && 'cmd'].filter(Boolean)];
      for (const base of primary) for (const altName of binding.alt ? ['alt', 'option'] : [null]) {
        const shift = binding.shift ? 'shift' : null;
        parts.push([...base, altName, shift, key].filter(Boolean).join('+'), [...base, shift, altName, key].filter(Boolean).join('+'));
      }
    }
    return squash(parts.join(' '));
  }
  function applyFilter() {
    const query = squash($('shortcuts-search').value);
    let shown = 0, group = null, groupShown = 0;
    const closeGroup = () => { if (group) group.hidden = groupShown === 0; };
    for (const item of dialog.querySelector('.shortcuts-list').children) {
      if (item.classList.contains('shortcut-group')) { closeGroup(); group = item; groupShown = 0; continue; }
      const match = !query || (item.dataset.search || '').includes(query);
      item.hidden = !match;
      if (match) { shown++; groupShown++; }
    }
    closeGroup();
    $('shortcuts-count').textContent = `${shown}개 표시`;
    $('shortcuts-empty').hidden = shown > 0;
  }
  $('shortcuts-search').addEventListener('input', applyFilter);
  $('shortcuts-search').addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (!squash($('shortcuts-search').value)) return; // An empty query must never run the first command.
    const run = [...dialog.querySelectorAll('.shortcuts-list [data-command]')]
      .filter(row => !row.hidden).map(row => row.querySelector('.shortcut-run')).find(button => button && !button.hidden && !button.disabled);
    run?.click();
  });

  function renderHelp() {
    const list = dialog.querySelector('.shortcuts-list');
    list.replaceChildren();
    let previousGroup;
    for (const entry of KEYMAP) {
      if (entry.group !== previousGroup) {
        const group = document.createElement('div'); group.className = 'shortcut-group';
        const title = document.createElement('dt'); title.textContent = entry.group;
        group.append(title); list.append(group); previousGroup = entry.group;
      }
      const row = document.createElement('div'); row.dataset.command = entry.id; row.dataset.search = searchText(entry);
      const term = document.createElement('dt'); term.textContent = entry.label;
      const description = document.createElement('dd');
      const bindings = document.createElement('span'); bindings.className = 'shortcut-bindings';
      // Equivalent numpad/plus bindings need not duplicate the same help label.
      const displayed = new Set();
      for (const binding of entry.keys) {
        const tokens = keyLabels(binding), text = `${binding.platform || ''}:${tokens.join('+')}`;
        if (displayed.has(text)) continue;
        if (displayed.size) bindings.append(document.createTextNode(' / '));
        displayed.add(text);
        const chord = document.createElement('span'); chord.className = 'shortcut-chord';
        if (binding.platform) { const platform = document.createElement('span'); platform.className = 'shortcut-platform'; platform.textContent = binding.platform === 'mac' ? 'Mac: ' : 'Windows·Linux: '; chord.append(platform); }
        tokens.forEach((token, index) => {
          if (index) chord.append(document.createTextNode(' + '));
          const key = document.createElement('kbd'); key.textContent = token; chord.append(key);
        });
        bindings.append(chord);
      }
      const run = document.createElement('button'); run.type = 'button'; run.className = 'shortcut-run';
      run.textContent = '실행'; run.setAttribute('aria-label', `${entry.label} 실행`); run.disabled = !enabled(entry);
      if (entry.id === 'help.shortcuts' || entry.nativeKeyboard || entry.nativeEditing) run.hidden = true;
      run.addEventListener('click', () => {
        // Close and remove inert synchronously to preserve the user's clipboard/file-picker gesture.
        restoreFocus = false; dialog.close(); $('editor-host').inert = getState().busy;
        execute(entry);
      });
      description.append(bindings, run);
      if (entry.nativeKeyboard) { const note = document.createElement('small'); note.textContent = '키보드 또는 브라우저 메뉴 사용'; description.append(note); }
      if (entry.nativeEditing) { const note = document.createElement('small'); note.textContent = entry.note || '편집 영역에서 키보드로 사용'; description.append(note); }
      row.append(term, description); list.append(row);
    }
    applyFilter();
  }

  function show(event) {
    invoker = event?.currentTarget?.focus ? event.currentTarget : document.activeElement;
    restoreFocus = true; $('shortcuts-search').value = ''; renderHelp();
    if (!dialog.open) dialog.showModal();
    $('editor-host').inert = true;
    // Touch devices would raise a soft keyboard for the search box, so only desktop starts there.
    if (document.documentElement.dataset.device === 'desktop') $('shortcuts-search').focus({ preventScroll: true });
    else $('close-shortcuts').focus({ preventScroll: true });
  }
  $('shortcuts-button').onclick = show;
  $('document-shortcuts').onclick = show;
  $('close-shortcuts').onclick = () => dialog.close();
  dialog.addEventListener('cancel', event => { event.preventDefault(); dialog.close(); });
  dialog.addEventListener('close', () => {
    $('editor-host').inert = getState().busy;
    if (restoreFocus && getState().editing && !getState().busy && !frame()?.contentDocument?.querySelector('.modal-overlay, .cp-overlay, .find-dialog')) input()?.focus({ preventScroll: true });
    else if (restoreFocus && invoker?.isConnected) invoker.focus({ preventScroll: true });
  });
  $('shortcuts-intro').textContent = `${KEYMAP.length}개 명령 · PC·모바일·태블릿 모두 같은 단축키를 사용합니다. ⌘·⌥ 표시는 Mac 키 조합입니다. 기본 이동·선택 키도 아래에서 확인하세요. 실행 버튼이 있는 명령은 터치로도 사용할 수 있습니다. F3·F5 블록 키와 표 키는 편집기가 직접 처리합니다.`;
  dialog.querySelector('.shortcuts-note').textContent = '편집 명령은 편집 영역에 커서를 둔 상태에서 사용합니다. 회색 실행 버튼은 현재 상태에서 사용할 수 없는 명령입니다. 복사·잘라내기·붙여넣기는 키보드 또는 브라우저 메뉴를 사용하며 클립보드 권한이 필요할 수 있습니다. 한글 조합 중에는 단축키를 실행하지 않습니다. Esc는 열린 대화상자를 먼저 닫고, 다음에 전체화면을 종료합니다.';

  function handle(event) {
    if (event.isComposing || event.keyCode === 229 || event.getModifierState?.('AltGraph')) return false;
    const entry = matchKeymap(event, entry => entry.scope !== 'reader' || !getState().editing);
    const consume = () => { event.preventDefault(); event.stopImmediatePropagation(); };
    if (dialog.open) {
      if (event.target === $('shortcuts-search') && entry) {
        // The search box keeps its own undo history; Ctrl+F stays in the box instead of opening the editor's find dialog.
        if (entry.id === 'edit.undo' || entry.id === 'edit.redo') return true;
        if (entry.id === 'edit.find') { consume(); $('shortcuts-search').focus(); return true; }
        // Page navigation keys (Ctrl+Home/End, PageUp/Down) belong to the text box caret here.
        if (entry.scope === 'reader') return true;
      }
      if ((entry && !entry.nativeKeyboard && !entry.nativeEditing && entry.id !== 'edit.selectAll') || event.key === 'Escape') { consume(); if (event.key === 'Escape') dialog.close(); }
      return true;
    }
    const source = event.target?.ownerDocument || document;
    const fromEditor = source === frame()?.contentDocument;
    if (fromEditor && source.querySelector('.modal-overlay, .cp-overlay, .find-dialog')) {
      // Keep typing, clipboard, and Escape inside the editor's active dialog.
      if (entry && entry.scope !== 'editor') { consume(); return true; }
      return false;
    }
    if (event.key === 'Escape') {
      if (isFullscreen()) { consume(); void leaveFullscreen(); return true; }
      if (getState().busy) { consume(); click('cancel-load'); return true; }
      return false;
    }
    if (!entry) return false;
    const target = event.target;
    const typing = target?.isContentEditable || target?.matches?.('input,textarea,select');
    const editorInput = fromEditor && target === input();
    if (entry.scope === 'reader' && (typing || getState().editing)) return false;
    if (entry.scope === 'editor' && (!fromEditor || !getState().editing || (typing && !editorInput))) return false;
    if (entry.nativeKeyboard || entry.nativeEditing) return false;
    consume();
    if (!event.repeat) execute(entry);
    return true;
  }
  window.addEventListener('keydown', handle, true);
  return {
    bindEditor(element) {
      // Window capture precedes Studio's document listener; one command runs exactly once.
      element.contentWindow.addEventListener('keydown', handle, true);
    },
    show,
    execute(id) { const entry = KEYMAP.find(item => item.id === id); return entry ? execute(entry) : false; },
  };
}
