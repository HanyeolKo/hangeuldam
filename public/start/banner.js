// Imported only by the separate, top-level public home. Never import this
// module into any screen with file, document or document-library access.
export function showBanner(publisherId, slot) {
  const position = document.getElementById('banner-position');
  if (!position || position.hasChildNodes() || position.clientWidth < 250 || !navigator.onLine ||
      navigator.globalPrivacyControl === true || location.search || location.hash || window.name ||
      window.self !== window.top || location.pathname !== '/' || location.protocol !== 'https:') return;
  (window.adsbygoogle = window.adsbygoogle || []).requestNonPersonalizedAds = 1;
  const script = document.createElement('script');
  let closed = false;
  let timeout;
  let observer;
  function close() {
    closed = true;
    clearTimeout(timeout);
    observer?.disconnect();
    script.remove();
    position.replaceChildren();
    window.removeEventListener('offline', close);
    window.removeEventListener('pagehide', close);
  }
  window.addEventListener('offline', close, { once: true });
  window.addEventListener('pagehide', close, { once: true });

  script.async = true;
  script.crossOrigin = 'anonymous';
  script.referrerPolicy = 'no-referrer';
  script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + publisherId;
  script.onerror = close;
  script.onload = () => {
    if (closed || !navigator.onLine || !position.isConnected || position.clientWidth < 250 ||
        location.search || location.hash || window.name) return close();
    const space = document.createElement('aside');
    space.className = 'ad-space';
    space.setAttribute('aria-label', '광고');
    const label = document.createElement('small');
    label.textContent = '광고';
    const unit = document.createElement('ins');
    unit.className = 'adsbygoogle';
    unit.dataset.adClient = publisherId;
    unit.dataset.adSlot = slot;
    space.append(label, unit);
    position.append(space);
    // Let AdSense measure a visible unit. Never simulate a view, auto-refresh
    // an ad on reconnect, or tie editing to the state of an ad.
    observer = new MutationObserver(() => {
      const status = unit.dataset.adStatus;
      if (status === 'unfilled') close();
      if (status === 'filled' || status === 'unfill-optimized') clearTimeout(timeout);
    });
    observer.observe(unit, { attributes: true, attributeFilter: ['data-ad-status'] });
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      if (!unit.dataset.adStatus) close();
    }, 15000);
    try {
      const ads = window.adsbygoogle = window.adsbygoogle || [];
      ads.requestNonPersonalizedAds = 1;
      ads.push({});
    } catch { close(); }
  };
  timeout = setTimeout(close, 10000);
  document.head.append(script);
}
