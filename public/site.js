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
  addEventListener('scroll', () => document.getElementById('top')?.classList.toggle('s', scrollY > 30), { passive: true });
})();
