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
  for (const e of document.querySelectorAll('[data-brandv]')) e.textContent = b[e.dataset.brandv];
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
/* Live monitor, laid out like a trading terminal: chart with a value axis, audit list, streaming readings. */
(() => { const box = document.querySelector('[data-monitor]'); if (!box) return;
  const $ = (q) => box.querySelector(q), svg = $('svg'), line = $('.line'), area = $('.area'), base = $('.base'), cross = $('.cross'), grid = $('.grid'), chart = $('.term-chart');
  const W = 1000, H = 400, SPAN = 72000, pts = []; let baseline = 0, hover = null;
  const fmt = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const top = () => baseline * 1.6, y = (v) => H - Math.min(top(), v) / top() * H * 0.94 - H * 0.03;
  const NS = 'http://www.w3.org/2000/svg', HY = '<img class="hy" src="/img/hype.svg" alt="HYPE">';
  const setup = () => { grid.innerHTML = ''; const ys = $('[data-mon-y]'); ys.innerHTML = '';
    for (let k = 1; k <= 4; k++) { const v = top() * k / 5, l = document.createElementNS(NS, 'line'); l.setAttribute('x1', 0); l.setAttribute('x2', W); l.setAttribute('y1', y(v)); l.setAttribute('y2', y(v)); l.setAttribute('stroke', 'rgba(255,255,255,.055)'); l.setAttribute('vector-effect', 'non-scaling-stroke'); grid.appendChild(l);
      const s = document.createElement('span'); s.textContent = fmt(v); s.style.top = (y(v) / H * 100) + '%'; ys.appendChild(s); }
    base.setAttribute('y1', y(baseline)); base.setAttribute('y2', y(baseline)); chart.style.setProperty('--by', (y(baseline) / H * 100) + '%'); };
  const feed = $('[data-mon-feed]');
  const row = (p) => { const tr = document.createElement('tr'); tr.dataset.t = p.t; const d = baseline ? (p.v - baseline) / baseline * 100 : 0;
    tr.innerHTML = '<td data-age></td><td>' + p.b.toLocaleString('en-US') + '</td><td>' + HY + fmt(p.v) + '</td><td>' + (Math.abs(d) < 0.0005 ? 'at baseline' : (d > 0 ? '+' : '') + d.toFixed(2) + '%') + '</td><td class="' + (p.dead ? 'bad' : 'ok') + '">' + (p.dead ? 'Key derived' : 'Untouched') + '</td>';
    feed.prepend(tr); while (feed.children.length > 6) feed.lastChild.remove(); };
  addEventListener('canary', (e) => { const d = e.detail, t = Date.now(); if (!baseline) { baseline = d.bal; setup(); }
    pts.push({ t, v: d.bal, b: d.block, dead: d.dead }); while (pts.length > 80) pts.shift(); row(pts[pts.length - 1]);
    for (const el of document.querySelectorAll('[data-mon-base]')) el.innerHTML = HY + baseline.toLocaleString('en-US', { maximumFractionDigits: 3 });
    $('[data-mon-bal]').textContent = fmt(d.bal); const st = $('[data-mon-status]'); st.textContent = d.dead ? 'Key derived' : 'Alive'; st.className = d.dead ? 'bad' : 'ok'; });
  chart.addEventListener('pointermove', (e) => { const r = chart.getBoundingClientRect(); hover = (e.clientX - r.left) / r.width; });
  chart.addEventListener('pointerleave', () => { hover = null; });
  const hh = (t) => new Date(t).toLocaleTimeString('en-GB');
  let lastAxis = 0;
  const draw = () => { requestAnimationFrame(draw); if (!pts.length) return; const now = Date.now(), x = (t) => W - (now - t) / SPAN * W;
    const first = pts[0], last = pts[pts.length - 1], x0 = Math.max(0, x(first.t)); let d = 'M' + x0.toFixed(1) + ' ' + y(first.v).toFixed(1);
    for (let i = 1; i < pts.length; i++) d += 'H' + x(pts[i].t).toFixed(1) + 'V' + y(pts[i].v).toFixed(1);
    d += 'H' + W; line.setAttribute('d', d); area.setAttribute('d', d + 'V' + H + 'H' + x0.toFixed(1) + 'Z');
    chart.style.setProperty('--ny', (y(last.v) / H * 100) + '%');
    for (const td of feed.querySelectorAll('[data-age]')) { const s = Math.round((now - +td.parentElement.dataset.t) / 1000); td.textContent = s < 1 ? 'now' : s + 's'; }
    if (now - lastAxis > 1000) { lastAxis = now; const xs = $('[data-mon-x]'); xs.innerHTML = ''; for (let k = 0; k < 5; k++) { const s = document.createElement('span'); s.textContent = hh(now - SPAN * (1 - k / 4)); xs.appendChild(s); } }
    const tip = $('[data-mon-tip]');
    if (hover == null) { cross.setAttribute('visibility', 'hidden'); tip.hidden = true; } else { const t = now - SPAN * (1 - hover); let p = null; for (const q of pts) if (q.t <= t) p = q;
      cross.setAttribute('visibility', 'visible'); cross.setAttribute('x1', hover * W); cross.setAttribute('x2', hover * W);
      tip.hidden = !p; if (p) { tip.style.left = (hover * 100) + '%'; tip.dataset.side = hover > 0.7 ? 'l' : 'r'; tip.innerHTML = '<b>' + HY + fmt(p.v) + '</b><span>' + hh(t) + ' · block ' + p.b.toLocaleString('en-US') + '</span>'; } } };
  draw(); })();
