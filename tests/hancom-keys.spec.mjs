import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import init, { HwpDocument } from '@rhwp/core';
import { KEYMAP, matchKeymap, findKeymapConflicts, findReservedBindings } from '../public/KEYMAP.js';

const fixtures = process.env.FIXTURE_DIR || fileURLToPath(new URL('../.test-data/fixtures/', import.meta.url));
const MODAL = '.modal-overlay, .cp-overlay, .find-dialog';
test.beforeAll(async () => {
  globalThis.measureTextWidth = (_font, text) => [...text].reduce((width, char) => width + (char.codePointAt(0) > 255 ? 12 : 6), 0);
  await init({ module_or_path: await readFile(new URL('../public/vendor/rhwp_bg.wasm', import.meta.url)) });
});

async function open(page) {
  await page.goto('./');
  await page.locator('#file-input').setInputFiles(path.join(fixtures, 'multipage.hwp'));
  await expect(page.locator('#doc-name')).toHaveText('multipage.hwp');
  await expect(page.locator('#busy-overlay')).toBeHidden();
  await expect(page.locator('#error-banner')).toBeHidden();
}
async function edit(page) {
  await page.locator('#edit-document').click();
  await expect(page.locator('#edit-document')).toHaveAttribute('aria-pressed', 'true', { timeout: 60000 });
  await expect(page.locator('#busy-overlay')).toBeHidden();
  const input = page.frameLocator('#editor-host iframe').locator('textarea[aria-label="문서 편집 입력"]');
  await input.focus();
  await page.keyboard.press('Control+Home');
  return input;
}
async function openEditing(page) { await open(page); return edit(page); }
async function downloadDoc(page, action) {
  const waiting = page.waitForEvent('download');
  await action();
  const file = await waiting;
  const doc = new HwpDocument(new Uint8Array(await readFile(await file.path())));
  try {
    return {
      text: JSON.parse(doc.getTextFileUnicode()), runs: JSON.parse(doc.getPageTextLayout(0)).runs,
      char: JSON.parse(doc.getCharPropertiesAt(0, 0, 1)), para: JSON.parse(doc.getParaPropertiesAt(0, 0)),
    };
  } finally { doc.free(); }
}
async function chordKey(context, page, key, code, modifiers, windowsVirtualKeyCode) {
  const cdp = await context.newCDPSession(page);
  try {
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode, modifiers });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode, modifiers });
  } finally { await cdp.detach(); }
}

// Records keydowns that get past the host's capture handler into Studio. A key the app keymap owns never gets here.
async function watchStudioKeys(page) {
  await page.evaluate(() => {
    const win = document.querySelector('#editor-host iframe').contentWindow;
    win.__reached = [];
    win.addEventListener('keydown', event => win.__reached.push(event.code), true);
    win.document.addEventListener('keydown', event => win.__reached.push(`doc:${event.code}`));
  });
}
const reachedStudio = (page, code) => page.evaluate(codeValue => document.querySelector('#editor-host iframe').contentWindow.__reached.filter(item => item.endsWith(codeValue)).length, code);
const virtualKeyCode = code => /^Key[A-Z]$/.test(code) ? code.charCodeAt(3) : 0;

test('hancom keys: keymap has unique ids, bindings, no conflicts and no browser-reserved chords', () => {
  const ids = KEYMAP.map(entry => entry.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const entry of KEYMAP) expect(entry.keys.length, entry.id).toBeGreaterThanOrEqual(1);
  expect(findKeymapConflicts()).toEqual([]);
  expect(findReservedBindings()).toEqual([]);
  const mod = (code, extra = {}) => ({ mod: true, code, ...extra });
  const clash = [
    { id: 'a', scope: 'editor', keys: [mod('KeyQ')] },
    { id: 'b', scope: 'editor', keys: [{ code: 'KeyQ', ctrl: true, platform: 'other' }] },
    { id: 'c', scope: 'reader', keys: [mod('KeyQ')] },
    { id: 'd', scope: 'editor', keys: [{ code: 'KeyQ', ctrl: true, platform: 'mac' }] },
  ];
  expect(findKeymapConflicts(clash)).toEqual([
    { chord: 'ctrl+KeyQ', platform: 'other', ids: ['a', 'b'] },
    { chord: 'ctrl+KeyQ', platform: 'mac', ids: ['a', 'd'] }, // On Mac, mod matches Ctrl as well as Command, so a Mac Ctrl binding clashes with it.
  ]);
  expect(findReservedBindings([{ id: 'x', keys: [mod('KeyT', { shift: true })] }]).map(item => item.platform).sort()).toEqual(['mac', 'other']);
});

test('hancom keys: every host command exists in the engine and dialog flags match opensDialog', async ({ page }) => {
  await openEditing(page);
  const commands = await page.evaluate(() => document.querySelector('#editor-host iframe').contentWindow.rhwpStudio.automation.listCommands());
  const byId = new Map(commands.map(entry => [entry.id, entry]));
  const problems = [];
  for (const entry of KEYMAP.filter(item => item.command)) {
    const engine = byId.get(entry.command);
    if (!engine) { problems.push(`${entry.id}: missing ${entry.command}`); continue; }
    if (engine.opensDialog && !entry.dialog) problems.push(`${entry.id}: engine opens a dialog`);
  }
  expect(problems).toEqual([]);
});

test('hancom keys: F3 reaches the engine and no longer runs find-again', async ({ page }) => {
  const input = await openEditing(page);
  const frame = page.frameLocator('#editor-host iframe');
  await page.evaluate(() => {
    const doc = document.querySelector('#editor-host iframe').contentDocument;
    window.__f3 = [];
    doc.addEventListener('keydown', event => { if (event.key === 'F3') window.__f3.push({ prevented: event.defaultPrevented }); });
  });
  await input.focus();
  await page.keyboard.press('F3');
  const seen = await page.evaluate(() => window.__f3);
  expect(seen.length).toBe(1);
  expect(seen[0].prevented).toBe(true);
  await expect(frame.locator(MODAL)).toHaveCount(0);
  await expect(page.locator('#error-banner')).toBeHidden();
});

test('hancom keys: Ctrl+L repeats the last search without errors', async ({ page }) => {
  const input = await openEditing(page);
  const frame = page.frameLocator('#editor-host iframe');
  await page.keyboard.press('Control+f');
  await expect(frame.locator('.find-dialog')).toBeVisible();
  await frame.locator('.find-dialog-input').first().fill('가나다');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(frame.locator('.find-dialog')).toHaveCount(0);
  await input.focus();
  const copyEnabled = () => page.evaluate(() => document.querySelector('#editor-host iframe').contentWindow.rhwpStudio.automation.isEnabled('edit:copy'));
  // Collapse the selection left by the first search, then repeat the search from the keyboard.
  await page.keyboard.press('Control+Home');
  await expect.poll(copyEnabled).toBe(false);
  await watchStudioKeys(page);
  await page.keyboard.press('Control+l');
  await expect(frame.locator(MODAL)).toHaveCount(0);
  await expect.poll(copyEnabled).toBe(true);
  expect(await reachedStudio(page, 'KeyL')).toBe(0);
  await page.keyboard.press('Control+l');
  await expect(frame.locator(MODAL)).toHaveCount(0);
  await expect(page.locator('#error-banner')).toBeHidden();
});

for (const [name, keys, appOwned] of [
  ['Alt+G goto', 'Alt+g', 'KeyG'], ['F6 style', 'F6', 'F6'], ['F7 page setup', 'F7', 'F7'],
  ['Ctrl+F10 symbols', 'Control+F10'], ['Alt+F10 symbols', 'Alt+F10', 'F10'], ['Ctrl+H replace', 'Control+h'],
]) {
  test(`hancom keys: ${name} opens an engine dialog and Escape closes it`, async ({ page }) => {
    const input = await openEditing(page);
    const frame = page.frameLocator('#editor-host iframe');
    await input.focus();
    if (appOwned) await watchStudioKeys(page);
    await page.keyboard.press(keys);
    await expect(frame.locator(MODAL).first()).toBeVisible();
    // The app keymap handled the key itself: Studio's own listeners never saw it.
    if (appOwned) expect(await reachedStudio(page, appOwned)).toBe(0);
    await expect(page.locator('#error-banner')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(frame.locator(MODAL)).toHaveCount(0);
  });
}

test('hancom keys: character format shortcuts survive a save and reload', async ({ page }) => {
  const input = await openEditing(page);
  const marker = '서식왕복';
  await page.keyboard.insertText(marker);
  const select = async () => {
    await page.keyboard.press('Home');
    for (let index = 0; index < marker.length; index++) await page.keyboard.press('Shift+ArrowRight');
  };
  await select();
  await page.keyboard.press('Alt+Shift+E');
  await page.keyboard.press('Alt+Shift+E');
  await page.keyboard.press('Alt+Shift+R');
  await page.keyboard.press('Alt+Shift+X');
  await page.keyboard.press('Alt+Shift+P');
  await expect(page.locator('#error-banner')).toBeHidden();
  await select();
  const saved = await downloadDoc(page, () => page.keyboard.press('Control+Shift+s'));
  expect(saved.text).toContain(marker);
  const runs = saved.runs.filter(run => run.text && marker.includes(run.text));
  const base = saved.runs.find(run => run.text === '가나다');
  expect(runs.length).toBeGreaterThan(0);
  expect(runs.every(run => run.strikethrough)).toBe(true);
  // Two enlarges and one shrink leave a net larger size than the surrounding text.
  expect(runs[0].fontSize).toBeGreaterThan(base.fontSize);
});

// Use separate editor sessions for these groups. A single burst of ten
// downloads can be rate-limited by Chromium even after a successful export.
async function formatSession(page) {
  const input = await openEditing(page);
  const marker = '상태확인';
  await page.keyboard.insertText(marker);
  const apply = async (...keys) => {
    await expect(page.locator('#busy-overlay')).toBeHidden();
    await expect(input).toBeFocused();
    await page.keyboard.press('Home');
    for (let index = 0; index < marker.length; index++) await page.keyboard.press('Shift+ArrowRight');
    for (const key of keys) await page.keyboard.press(key);
  };
  const save = () => downloadDoc(page, () => page.keyboard.press('Control+Shift+s'));
  return { apply, save };
}

test('hancom keys: text size and script position shortcuts change the engine state', async ({ page }) => {
  const { apply, save } = await formatSession(page);
  const base = await save();
  expect(base.char.fontSize).toBe(1000);
  await apply('Alt+Shift+E', 'Alt+Shift+E');
  let saved = await save();
  expect(saved.char.fontSize).toBe(1200);
  expect(saved.char.charShapeId).not.toBe(base.char.charShapeId);
  await apply('Alt+Shift+R');
  saved = await save();
  expect(saved.char.fontSize).toBe(1100);
  await apply('Alt+Shift+P');
  saved = await save();
  expect(saved.char.superscript).toBe(true);
  await apply('Alt+Shift+S');
  saved = await save();
  expect(saved.char.subscript).toBe(true);
  await expect(page.locator('#error-banner')).toBeHidden();
});

test('hancom keys: spacing and width shortcuts change the engine state', async ({ page }) => {
  const { apply, save } = await formatSession(page);
  await apply('Alt+Shift+W');
  let saved = await save();
  expect(saved.char.spacings[0]).toBeGreaterThan(0);
  await apply('Alt+Shift+N', 'Alt+Shift+N');
  saved = await save();
  expect(saved.char.spacings[0]).toBeLessThan(0);
  await apply('Alt+Shift+K');
  saved = await save();
  expect(saved.char.ratios[0]).toBeGreaterThan(100);
  await apply('Alt+Shift+J', 'Alt+Shift+J');
  saved = await save();
  expect(saved.char.ratios[0]).toBeLessThan(100);
  await expect(page.locator('#error-banner')).toBeHidden();
});

test('hancom keys: distributed alignment changes the paragraph in the saved file', async ({ page }) => {
  const { apply, save } = await formatSession(page);
  const base = await save();
  expect(base.para.alignment).not.toBe('distribute');
  await apply('Alt+Shift+D');
  const saved = await save();
  expect(saved.para.alignment).toBe('distribute');
  await expect(page.locator('#error-banner')).toBeHidden();
});

test('hancom keys: Alt+C copies a character shape and applies it to another selection', async ({ page }) => {
  await openEditing(page);
  await page.keyboard.insertText('모양원본 모양대상');
  const select = async (from, length) => {
    await page.keyboard.press('Home');
    for (let index = 0; index < from; index++) await page.keyboard.press('ArrowRight');
    for (let index = 0; index < length; index++) await page.keyboard.press('Shift+ArrowRight');
  };
  await select(0, 4);
  await page.keyboard.press('Control+b');
  await page.keyboard.press('Alt+c');
  await select(5, 4);
  await page.keyboard.press('Alt+c');
  await expect(page.locator('#error-banner')).toBeHidden();
  const saved = await downloadDoc(page, () => page.keyboard.press('Control+Shift+s'));
  expect(saved.runs.filter(run => run.bold).map(run => run.text).join('')).toContain('모양대상');
});

test('hancom keys: Korean jamo without a usable event.code still matches through the key fallback', () => {
  const event = (key, code, extra = {}) => ({ key, code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...extra });
  for (const code of ['', undefined, 'Unidentified']) {
    expect(matchKeymap(event('ㅎ', code, { altKey: true }))?.id, `Alt+ㅎ code=${code}`).toBe('edit.goto');
    expect(matchKeymap(event('ㅠ', code, { ctrlKey: true }))?.id, `Ctrl+ㅠ code=${code}`).toBe('format.bold');
    expect(matchKeymap(event('ㄸ', code, { altKey: true, shiftKey: true }))?.id, `Alt+Shift+ㄸ code=${code}`).toBe('format.larger');
  }
  expect(matchKeymap(event('ㅎ', '', { altKey: true, isComposing: true }))).toBeNull();
});

test('hancom keys: Korean layout jamo with Alt opens goto', async ({ page, context }) => {
  const input = await openEditing(page);
  const frame = page.frameLocator('#editor-host iframe');
  await input.focus();
  await chordKey(context, page, 'ㅎ', 'KeyG', 1, virtualKeyCode('KeyG'));
  await expect(frame.locator(MODAL).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(frame.locator(MODAL)).toHaveCount(0);
});

test('hancom keys: help search filters, hides empty groups and runs the first match', async ({ page }) => {
  const input = await openEditing(page);
  await expect(page.locator('html')).toHaveAttribute('data-device', 'desktop');
  const total = KEYMAP.length;
  await page.keyboard.press('F1');
  const search = page.locator('#shortcuts-search');
  await expect(page.locator('#shortcuts-dialog')).toBeVisible();
  await expect(search).toBeFocused();
  await search.fill('정렬');
  await expect(page.locator('.shortcuts-list [data-command]')).toHaveCount(total);
  await expect(page.locator('.shortcuts-list [data-command]:not([hidden])').first()).toBeVisible();
  await expect(page.locator('.shortcuts-list [data-command="file.open"]')).toBeHidden();
  const groups = await page.locator('.shortcuts-list .shortcut-group').evaluateAll(nodes => nodes.map(node => ({ text: node.textContent, hidden: node.hidden })));
  expect(groups.find(group => group.text === '파일').hidden).toBe(true);
  expect(groups.find(group => group.text === '문단 서식').hidden).toBe(false);
  await expect(page.locator('#shortcuts-count')).toHaveText(/^\d+개 표시$/);
  await search.fill('ctrl+b');
  await expect(page.locator('.shortcuts-list [data-command="format.bold"]')).toBeVisible();
  await search.fill('qzxwvnonsense');
  await expect(page.locator('#shortcuts-empty')).toBeVisible();
  await expect(page.locator('#shortcuts-count')).toHaveText('0개 표시');
  await page.keyboard.press('Escape');
  await expect(page.locator('#shortcuts-dialog')).toBeHidden();
  await input.focus();
  await page.keyboard.press('F1');
  await expect(search).toHaveValue('');
  await expect(page.locator('.shortcuts-list [data-command]:not([hidden])')).toHaveCount(total);
});

test('hancom keys: help search Enter runs a command and Ctrl+Z stays in the search box', async ({ page }) => {
  const input = await openEditing(page);
  const marker = '검색실행';
  await page.keyboard.insertText(marker);
  await page.keyboard.press('Home');
  for (let index = 0; index < marker.length; index++) await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('F1');
  const search = page.locator('#shortcuts-search');
  await expect(search).toBeFocused();
  await search.fill('굵게');
  await page.keyboard.press('Control+z');
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(page.locator('#shortcuts-dialog')).toBeVisible();
  await search.fill('굵게');
  await page.keyboard.press('Enter');
  await expect(page.locator('#shortcuts-dialog')).toBeHidden();
  const saved = await downloadDoc(page, () => page.keyboard.press('Control+Shift+s'));
  expect(saved.text).toContain(marker);
  expect(saved.runs.filter(run => run.bold).map(run => run.text).join('')).toContain(marker);
  await expect(page.locator('#error-banner')).toBeHidden();
});

test('hancom keys: help search Enter with an empty or blank query runs nothing', async ({ page }) => {
  await openEditing(page);
  let chooser = 0;
  page.on('filechooser', () => { chooser++; });
  await page.keyboard.press('F1');
  const search = page.locator('#shortcuts-search');
  await expect(search).toBeFocused();
  await page.keyboard.press('Enter');
  await search.fill('   ');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await expect(page.locator('#shortcuts-dialog')).toBeVisible();
  expect(chooser).toBe(0);
});

test('hancom keys: reader mode help search keeps Ctrl+Home and PageUp for the caret', async ({ page }) => {
  await open(page);
  await page.keyboard.press('F1');
  const search = page.locator('#shortcuts-search');
  await expect(search).toBeFocused();
  await search.fill('abcdef');
  await page.keyboard.press('Control+Home');
  expect.soft(await search.evaluate(el => el.selectionStart)).toBe(0);
  await page.keyboard.press('Control+End');
  expect.soft(await search.evaluate(el => el.selectionStart)).toBe(6);
  await page.keyboard.press('PageUp');
  await expect(page.locator('#shortcuts-dialog')).toBeVisible();
  await expect(page.locator('#error-banner')).toBeHidden();
});

test('hancom keys: Ctrl+Z in the help search does not change the document', async ({ page }) => {
  const input = await openEditing(page);
  await page.keyboard.insertText('되돌림');
  await page.keyboard.press('F1');
  await page.locator('#shortcuts-search').fill('abc');
  await page.keyboard.press('Control+z');
  await expect(page.locator('#shortcuts-search')).toHaveValue('');
  await page.keyboard.press('Escape');
  const saved = await downloadDoc(page, () => page.keyboard.press('Control+Shift+s'));
  expect(saved.text).toContain('되돌림');
});

test('hancom keys: mobile help focuses the close button and still filters', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  try {
    await open(page);
    await expect(page.locator('html')).toHaveAttribute('data-device', 'phone');
    await page.keyboard.press('F1');
    await expect(page.locator('#shortcuts-dialog')).toBeVisible();
    await expect(page.locator('#close-shortcuts')).toBeFocused();
    await page.locator('#shortcuts-search').fill('정렬');
    await expect(page.locator('.shortcuts-list [data-command="format.center"]')).toBeVisible();
    await expect(page.locator('.shortcuts-list [data-command="file.open"]')).toBeHidden();
  } finally { await context.close(); }
});
