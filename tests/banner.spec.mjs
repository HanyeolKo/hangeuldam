import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const home = 'https://guide.editor.test/';
const editor = 'https://editor.test/hwp/';
const google = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';
const assets = new URL('../public/', import.meta.url);
const valid = { origin: new URL(home).origin, editorUrl: editor, enabled: true,
  publisherId: 'ca-pub-' + '1'.repeat(16), slot: '9876543210' };

// Substitute every origin, including the ad itself. No request reaches Google.
// The test ad inspects only its own document, storage and opener.
const stub = `
  window.adsbygoogle.push = () => {
    const unit = document.querySelector('ins.adsbygoogle');
    if (!unit.clientWidth || !unit.clientHeight) throw Error('Ad unit was hidden');
    window.adProbe = {
      calls: (window.adProbe?.calls || 0) + 1, storage: Object.keys(localStorage),
      opener: !!window.opener, referrer: document.referrer, npa: window.adsbygoogle.requestNonPersonalizedAds,
      inputs: document.querySelectorAll('input, textarea, [contenteditable], #saved-list').length,
      client: unit.dataset.adClient, slot: unit.dataset.adSlot
    };
    indexedDB.databases().then(db => { window.adProbe.databases = db.map(x => x.name); });
    unit.textContent = '테스트 광고';
    unit.dataset.adStatus = 'filled';
  };`;

async function intercept(context, options = {}) {
  const requests = [];
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    requests.push({ url: url.href, method: request.method(), body: request.postData(), headers: await request.allHeaders() });
    if (url.origin === new URL(home).origin) {
      if (url.pathname === '/site.json') return route.fulfill({ json: { ...valid, ...options.config } });
      if (url.pathname === '/') return route.fulfill({ path: fileURLToPath(new URL('start/index.html', assets)) });
      const asset = url.pathname.startsWith('/studio/') || url.pathname === '/icon.svg'
        ? url.pathname.slice(1) : 'start' + url.pathname;
      return route.fulfill({ path: fileURLToPath(new URL(asset, assets)) });
    }
    if (url.href === google + '?client=' + valid.publisherId) {
      if (options.blocked) return route.abort('blockedbyclient');
      return route.fulfill({ contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' },
        body: options.script ?? stub });
    }
    if (url.href.startsWith(editor)) {
      // A synthetic HTTP redirect bypasses Playwright routing on the second
      // request. Use a fresh navigation to keep both test origins offline.
      if (url.pathname === '/hwp/start/') return route.fulfill({ contentType: 'text/html',
        body: '<meta name="referrer" content="no-referrer"><meta http-equiv="refresh" content="0;url=' + home + '">' });
      const path = url.pathname.slice('/hwp/'.length) || 'index.html';
      return route.fulfill({ path: fileURLToPath(new URL(path, assets)) });
    }
    return route.abort('blockedbyclient');
  });
  return requests;
}
test.describe('online guide with simulated ad delivery', () => {
  test.use({ serviceWorkers: 'block' });
  test('one visible responsive banner, no ad on disconnect, no refresh loop on reconnect', async ({ page, context }) => {
    const requests = await intercept(context);
    await page.goto(home);
    const ad = page.locator('ins.adsbygoogle');
    await expect(ad).toHaveText('테스트 광고');
    await expect(ad).toHaveCSS('height', '90px');
    await expect.poll(() => page.evaluate(() => window.adProbe)).toEqual({
      calls: 1, storage: [], databases: [], opener: false, referrer: '', inputs: 0, npa: 1,
      client: valid.publisherId, slot: valid.slot,
    });
    for (const width of [820, 390, 320]) {
      await page.setViewportSize({ width, height: 860 });
      await expect(ad).toHaveCSS('height', width === 820 ? '90px' : '50px');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await context.setOffline(true);
    await expect(page.locator('#banner-position')).toBeEmpty();
    await expect(page.locator('[data-editor]')).toHaveAttribute('href', editor);
    await context.setOffline(false);
    await page.waitForFunction(() => navigator.onLine);
    expect(requests.filter(r => r.url.startsWith(google))).toHaveLength(1);
    await expect(ad).toHaveCount(0);
  });

  test('rejects unissued, disabled, wrong-origin and malformed configurations, and noncanonical URLs', async ({ page, context }) => {
    const options = {};
    const requests = await intercept(context, options);
    for (const config of [{ enabled: false }, { publisherId: '' }, { slot: '123' }, { slot: 9876543210 },
      { publisherId: valid.publisherId + '&extra=1' }, { origin: 'https://wrong.test' }, { editorUrl: home },
      { editorUrl: 'https://unrelated.test/' }, { editorUrl: editor + '?file=secret' }]) {
      options.config = config;
      await page.goto(home, { waitUntil: 'networkidle' });
      await expect(page.locator('#banner-position')).toBeEmpty();
    }
    options.config = {};
    for (const suffix of ['?private=secret', '#sensitive', '#privacy']) {
      await page.goto(home + suffix, { waitUntil: 'networkidle' });
      await expect(page.locator('#banner-position')).toBeEmpty();
    }
    await expect(page.locator('#privacy')).toHaveAttribute('open', '');
    await page.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
    await page.goto('about:blank');
    await page.goto(home, { waitUntil: 'networkidle' });
    expect(await page.evaluate(() => navigator.globalPrivacyControl)).toBe(true);
    await expect(page.locator('#banner-position')).toBeEmpty();
    expect(requests.some(r => r.url.startsWith(google) || r.url.endsWith('/banner.js'))).toBe(false);
    expect(requests.some(r => r.url.endsWith('/site.json'))).toBe(true);
  });

  test('blocked or empty ads collapse and never gate the editor', async ({ page, context }) => {
    const options = { blocked: true };
    const requests = await intercept(context, options);
    await page.goto(home, { waitUntil: 'networkidle' });
    await expect(page.locator('#banner-position')).toBeEmpty();
    options.blocked = false;
    options.script = stub.replace("'filled'", "'unfilled'");
    await page.reload({ waitUntil: 'networkidle' });
    expect(await page.evaluate(() => window.adProbe?.calls)).toBe(1);
    await expect(page.locator('#banner-position')).toBeEmpty();
    expect(requests.filter(r => r.url.startsWith(google))).toHaveLength(2);
    await page.locator('[data-editor]').click();
    await expect(page.locator('#choose-file')).toBeVisible();
    await page.locator('#sample-button').click();
    await expect(page.locator('#page-host svg')).toBeVisible();
    await page.locator('#edit-document').click();
    await expect(page.locator('#edit-document')).toHaveAttribute('aria-pressed', 'true', { timeout: 60000 });
  });

  test('an active guide cannot see the editor opener, saved documents, local data or dropped files', async ({ page, context }) => {
    const requests = await intercept(context);
    await page.goto(editor);
    const marker = 'PRIVATE_LIBRARY_7ff3';
    await page.evaluate(value => localStorage.setItem(value, value), marker);
    await page.locator('#file-input').setInputFiles({
      name: marker + '.hwp', mimeType: 'application/octet-stream',
      buffer: await readFile(new URL('sample.hwp', assets)),
    });
    await expect(page.locator('#page-host svg')).toBeVisible();
    await page.locator('#save-local').click();
    await expect(page.locator('.saved-open')).toContainText(marker);
    await page.locator('#close-document').click();
    const newPage = context.waitForEvent('page');
    await page.locator('#guide-link').click();
    const guide = await newPage;
    await expect(guide.locator('ins.adsbygoogle')).toBeVisible();
    await expect.poll(() => guide.evaluate(() => window.adProbe)).toMatchObject({
      storage: [], databases: [], opener: false, referrer: '', inputs: 0,
    });
    expect(await guide.evaluate(value => {
      let read = false;
      document.addEventListener('drop', () => { read = true; });
      const files = new DataTransfer();
      files.items.add(new File([value], value + '.hwp'));
      const allowed = document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: files, bubbles: true, cancelable: true }));
      return { allowed, read, inText: document.body.textContent.includes(value) };
    }, marker)).toEqual({ allowed: false, read: false, inText: false });
    expect(JSON.stringify(requests)).not.toContain(marker);
    expect(requests.every(request => request.method === 'GET' && !request.body)).toBe(true);
    await expect(page.locator('script[src*="googlesyndication"], ins.adsbygoogle')).toHaveCount(0);
    await expect(page.locator('.saved-open')).toContainText(marker);
  });
});

test('offline guide fallback uses the local manual even if the browser initially reports online', async ({ page, context, baseURL }) => {
  test.setTimeout(240000);
  await page.goto('./');
  await page.locator('#offline-button').click();
  await expect(page.locator('#offline-button')).toHaveText('오프라인 준비 테스트', { timeout: 180000 });
  await page.goto('about:blank');
  const foreign = [];
  context.on('request', request => {
    if (new URL(request.url()).origin !== new URL(baseURL).origin) foreign.push(request.url());
  });
  // Reproduce Chromium's connection signal after a cross-origin SW redirect.
  await page.goto('./#hangeuldam-offline');
  expect(await page.evaluate(() => navigator.onLine)).toBe(true);
  await expect(page).toHaveURL(new URL('./', baseURL).href);
  await expect(page.locator('#guide-link')).toHaveAttribute('href', './start/index.html');
  await expect(page.locator('#offline-status')).toContainText('오프라인 사용 중');
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  await context.setOffline(false);
  await expect(page.locator('#guide-link')).toHaveAttribute('href', './start/');
  await expect(page.locator('#offline-status')).toContainText('오프라인 준비 완료');
  expect(foreign).toEqual([]);
});

test('offline editor opens its local manual without an ad loader, external service or config', async ({ page, context, baseURL }) => {
  test.setTimeout(240000);
  const outside = [];
  context.on('request', request => {
    if (new URL(request.url()).origin !== new URL(baseURL).origin || /\/(site\.json|entry-worker\.js|banner\.js)(\?|$)/.test(request.url())) outside.push(request.url());
  });
  await page.goto('./');
  await page.locator('#offline-button').click();
  await expect(page.locator('#offline-button')).toHaveText('오프라인 준비 테스트', { timeout: 180000 });
  await context.setOffline(true);
  await expect(page.locator('#guide-link')).toHaveAttribute('href', './start/index.html');
  const guidePage = context.waitForEvent('page');
  await page.locator('#guide-link').click();
  const guide = await guidePage;
  await expect(guide.locator('#offline')).toContainText('오프라인 준비 테스트');
  await expect(guide.locator('#banner-position')).toBeEmpty();
  await expect(guide.locator('[data-editor]')).toHaveAttribute('href', new URL('./', baseURL).href);
  await guide.locator('[data-editor]').click();
  await expect(guide.locator('#choose-file')).toBeVisible();
  expect(outside).toEqual([]);
});
