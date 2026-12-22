// This public page has no file chooser or editor. A local copy under /start/
// doubles as an offline manual and never imports the advertising module.
const editorLinks = document.querySelectorAll('[data-editor]');
const manual = new URL('../', import.meta.url);
const isPublicHome = location.protocol === 'https:' && location.pathname === '/' &&
  new URL(import.meta.url).pathname === '/guide.js' && window.top === window.self;

function revealSection() {
  if (location.hash === '#privacy') document.getElementById('privacy').open = true;
}
window.addEventListener('hashchange', revealSection);
revealSection();

function linkEditor(editor) {
  for (const link of editorLinks) link.href = editor.href;
  document.querySelector('[data-licenses]').href = new URL('licenses.html', editor).href;
}

// Don't accept files or pasted content on the public guide, even by mistake.
for (const event of ['dragenter', 'dragover', 'drop', 'paste']) {
  window.addEventListener(event, e => {
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.dataTransfer && event === 'dragover') e.dataTransfer.dropEffect = 'none';
  }, true);
}

async function initHome() {
  if (!isPublicHome) {
    linkEditor(manual);
    return;
  }
  if (!navigator.onLine) return;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  const cancel = () => controller.abort();
  window.addEventListener('offline', cancel, { once: true });
  window.addEventListener('pagehide', cancel, { once: true });
  try {
    const response = await fetch('./site.json', {
      cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: controller.signal,
    });
    if (!response.ok) return;
    const config = await response.json();
    const editor = new URL(config.editorUrl);
    if (config.origin !== location.origin || !location.hostname.endsWith('.' + editor.hostname) ||
        editor.protocol !== 'https:' || editor.username || editor.password || editor.search || editor.hash ||
        !editor.pathname.endsWith('/') || controller.signal.aborted) return;
    linkEditor(editor);
    // The separate origin's offline entry only redirects to the original editor.
    // No ads, configuration or document data are handed to a service worker.
    if ('serviceWorker' in navigator) {
      const entry = new URL('./entry-worker.js', import.meta.url);
      entry.searchParams.set('editor', editor.href);
      navigator.serviceWorker.register(entry, { scope: './', updateViaCache: 'none' }).catch(() => {});
    }
    if (!navigator.onLine || navigator.globalPrivacyControl === true || config.enabled !== true ||
        typeof config.publisherId !== 'string' || !/^ca-pub-[0-9]{16}$/.test(config.publisherId) ||
        typeof config.slot !== 'string' || !/^[0-9]{10}$/.test(config.slot) ||
        location.search || location.hash || window.name ||
        (document.referrer && new URL(document.referrer).origin + '/' !== document.referrer)) return;
    const { showBanner } = await import('./banner.js');
    if (!controller.signal.aborted && navigator.onLine && !location.search && !location.hash && !window.name) {
      showBanner(config.publisherId, config.slot);
    }
  } finally {
    clearTimeout(timeout);
    window.removeEventListener('offline', cancel);
    window.removeEventListener('pagehide', cancel);
  }
}

initHome().catch(() => {}); // Static content and the editor link work without the ad service.
