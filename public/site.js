/* Explorer and source links, filled from the brand config. */
(() => {
  const b = window.BRAND, ex = (a) => `${b.explorer}/address/${a}`;
  const map = { bunker: ex(b.bunker) + '?tab=contract', vault: ex(b.vault) + '?tab=contract', canary: ex(b.canary), github: b.github };
  for (const a of document.querySelectorAll('a[data-x]')) {
    const k = a.dataset.x; if (!map[k]) { a.remove(); continue; }
    a.href = map[k];
    if (!a.textContent.trim()) a.textContent = b[k].slice(0, 6) + '…' + b[k].slice(-4) + ' ↗';
  }
  for (const a of document.querySelectorAll('a[data-tx]')) { a.href = `${b.explorer}/tx/${a.dataset.tx}`; if (!a.textContent.trim()) a.textContent = a.dataset.tx.slice(0, 10) + '… ↗'; }
  for (const e of document.querySelectorAll('[data-addr]')) e.textContent = b[e.dataset.addr];
  addEventListener('scroll', () => document.getElementById('top')?.classList.toggle('s', scrollY > 30), { passive: true });
})();
/* Reveal on scroll, and again each time: .in comes off once the element has fully left the viewport. */
(() => {
  const show = () => { for (const e of document.querySelectorAll('.blurin,.reveal')) { const r = e.getBoundingClientRect(), on = e.classList.contains('in');
    if (!on && r.top < innerHeight * 0.94 && r.bottom > 0) e.classList.add('in');
    else if (on && (r.bottom < -40 || r.top > innerHeight + 40)) e.classList.remove('in'); } };
  addEventListener('scroll', show, { passive: true }); addEventListener('resize', show); addEventListener('load', show);
  let n = 0; const t = setInterval(() => { show(); if (++n > 40) clearInterval(t); }, 150); show();
})();
/* Scroll scrub: each picture gets --sc from -1 (entering from below) to 1 (leaving above). */
(() => {
  const els = [...document.querySelectorAll('.edge-bg img,.cta img,.stick img,.card img,.hero .bird,.hero-pic')];
  let tick = 0;
  const run = () => { tick = 0; for (const e of els) { const r = (e.closest('.edge,.cta,.rail,.card,.hero') || e).getBoundingClientRect();
    const p = ((innerHeight / 2) - (r.top + r.height / 2)) / (innerHeight / 2 + r.height / 2);
    e.style.setProperty('--sc', Math.max(-1, Math.min(1, p)).toFixed(3)); } };
  const req = () => { if (!tick) tick = requestAnimationFrame(run); };
  addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); run();
})();
/* The hero film never stays paused. */
(() => { const v = document.getElementById('hv'); if (!v) return; const go = () => v.play().catch(() => {});
  v.addEventListener('pause', go); document.addEventListener('visibilitychange', () => { if (!document.hidden) go(); }); addEventListener('focus', go); go(); })();
/* Docs index: the section being read is marked in the side list. */
(() => { const links = [...document.querySelectorAll('.docs aside a')]; if (!links.length) return;
  const secs = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const mark = () => { let cur = secs[0]; for (const s of secs) if (s.getBoundingClientRect().top < innerHeight * 0.35) cur = s;
    for (const a of links) a.classList.toggle('cur', a.getAttribute('href') === '#' + cur.id); };
  addEventListener('scroll', mark, { passive: true }); mark(); })();
