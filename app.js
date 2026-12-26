// what makes this page an app: it installs, starts without internet, and keeps itself up to date
globalThis.OVERGLOW_SITE = true;
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
{ let ask = null; const inside = matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; show(); });
  const show = () => { if (inside || document.getElementById('inst')) return; const b = document.createElement('button'); b.className = 'btn'; b.id = 'inst'; b.textContent = 'Install app'; b.addEventListener('click', async e => { e.stopPropagation(); if (ask) { ask.prompt(); const c = await ask.userChoice; ask = null; if (c.outcome === 'accepted') b.remove(); } else b.textContent = 'In Safari: Share, then Add to Home Screen'; }); document.getElementById('opt')?.before(b); };
  addEventListener('appinstalled', () => document.getElementById('inst')?.remove()); if (ios && !inside) addEventListener('DOMContentLoaded', show); }
