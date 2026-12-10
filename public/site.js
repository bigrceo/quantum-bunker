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
/* Live monitor: the canary's balance against its baseline, one sample per reading, scrolling without a stop. */
(() => { const box = document.querySelector('[data-monitor]'); if (!box) return;
  const svg = box.querySelector('svg'), line = svg.querySelector('.line'), area = svg.querySelector('.area'), base = svg.querySelector('.base'), head = svg.querySelector('.head'), grid = svg.querySelector('.grid');
  const W = 1200, H = 360, SPAN = 90000, HEADX = 1020, pts = []; let baseline = 0;
  for (let i = 1; i < 6; i++) { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('x1', 0); l.setAttribute('x2', W); l.setAttribute('y1', i * 60); l.setAttribute('y2', i * 60); l.setAttribute('stroke', 'rgba(255,255,255,.06)'); l.setAttribute('vector-effect', 'non-scaling-stroke'); grid.appendChild(l); }
  const y = (v) => H - (baseline ? Math.min(1.45, v / baseline) / 1.6 : 0) * H;
  addEventListener('canary', (e) => { const d = e.detail, t = Date.now(); if (!baseline) { baseline = d.bal; for (let k = 12; k > 0; k--) pts.push({ t: t - k * 7000, v: d.bal, b: 0 }); }
    pts.push({ t, v: d.bal, b: d.block }); while (pts.length > 60) pts.shift();
    for (const el of document.querySelectorAll('[data-mon-base]')) el.textContent = baseline.toLocaleString('en-US', { maximumFractionDigits: 3 }) + ' HYPE';
    for (const el of document.querySelectorAll('[data-mon-bal]')) el.textContent = d.bal.toLocaleString('en-US', { maximumFractionDigits: 3 }) + ' HYPE';
    const ax = box.querySelector('[data-mon-axis]'); ax.innerHTML = pts.filter(p => p.b).slice(-4).map(p => '<span>block ' + p.b.toLocaleString('en-US') + '</span>').join(''); });
  const draw = () => { requestAnimationFrame(draw); if (!pts.length) return; const now = Date.now(), x = (t) => HEADX - (now - t) / SPAN * W;
    const last = pts[pts.length - 1], seq = pts.concat([{ t: now, v: last.v }]);
    let d = ''; seq.forEach((p, i) => { d += (i ? 'L' : 'M') + x(p.t).toFixed(1) + ' ' + y(p.v).toFixed(1); });
    line.setAttribute('d', d); area.setAttribute('d', d + 'L' + HEADX + ' ' + H + 'L' + x(seq[0].t).toFixed(1) + ' ' + H + 'Z');
    base.setAttribute('y1', y(baseline)); base.setAttribute('y2', y(baseline)); head.setAttribute('x1', HEADX); head.setAttribute('x2', HEADX);
    box.style.setProperty('--head', (HEADX / W * 100) + '%'); box.style.setProperty('--by', (y(baseline) / H * 100) + '%'); };
  draw(); })();
