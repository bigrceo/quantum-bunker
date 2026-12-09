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
/* Reveal on scroll: anything marked .blurin or .reveal gets .in once it enters the viewport. */
(() => {
  const show = () => { for (const e of document.querySelectorAll('.blurin:not(.in),.reveal:not(.in)')) { const r = e.getBoundingClientRect(); if (r.top < innerHeight * 0.94 && r.bottom > 0) e.classList.add('in'); } };
  addEventListener('scroll', show, { passive: true }); addEventListener('resize', show); addEventListener('load', show);
  let n = 0; const t = setInterval(() => { show(); if (++n > 40) clearInterval(t); }, 150); show();
})();
