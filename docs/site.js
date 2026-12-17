// Widgeter site: live widgets, the theme picker, layout fitting, entrances and download links.
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------- live widgets
  // The visitor's own clock style; widgets run on sample data otherwise.
  const hour12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12;
  let mondayFirst = true;
  try {
    const info = new Intl.Locale(navigator.language).getWeekInfo?.() || new Intl.Locale(navigator.language).weekInfo;
    if (info) mondayFirst = info.firstDay === 1;
  } catch {}
  const src = (type, theme) =>
    `app/renderer/widget.html?type=${encodeURIComponent(type)}&preview=1&theme=${encodeURIComponent(theme)}` +
    `&clock24=${hour12 ? 0 : 1}&mon=${mondayFirst ? 1 : 0}${reduce ? '&calm=1' : ''}`;
  for (const wf of $$('.wf')) {
    const frame = $('iframe', wf);
    if (frame && !frame.src) frame.src = src(wf.dataset.type, wf.dataset.theme);
  }

  // ---------------------------------------------------------- theme picker
  const themes = window.WIDGETER_THEMES || [];
  const host = $('#swatches');
  const deskFrames = $$('#board .wf');
  const mix = { sky: '#151a3c', moon: '#f1c86a', h1: '#2c3c96', h2: '#1b2766', h3: '#0f1430' };
  const darken = (hex, f) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * f));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  };
  function paintWallpaper(t) {
    const p = t ? { sky: darken(t.blobs[1] || t.base, .55), moon: t.blobs[2] || mix.moon, h1: t.blobs[0], h2: t.blobs[1], h3: t.base } : mix;
    const root = document.documentElement.style;
    root.setProperty('--wp-sky', p.sky); root.setProperty('--wp-moon', p.moon);
    root.setProperty('--wp-h1', p.h1); root.setProperty('--wp-h2', p.h2); root.setProperty('--wp-h3', p.h3);
  }
  for (const t of themes) {
    host.insertAdjacentHTML('beforeend',
      `<button type="button" aria-pressed="false" data-theme="${t.id}"><i style="--a:${t.blobs[0]};--b:${t.blobs[2] || t.base}"></i>${t.name}</button>`);
  }
  host.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    $$('button', host).forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    const id = btn.dataset.theme;
    const t = themes.find(x => x.id === id);
    paintWallpaper(t);
    // one widget after another, so the colour seems to travel across the desktop
    deskFrames.forEach((wf, i) => setTimeout(() => {
      const frame = $('iframe', wf);
      frame.contentWindow?.postMessage({ widgeterTheme: id === 'mix' ? wf.dataset.theme : id }, '*');
    }, reduce ? 0 : i * 70));
  });

  // ---------------------------------------------------------- fitting the desk and gallery to the screen
  const board = $('#board');
  const desk = $('.desk');
  function fit() {
    // the desk: shrink the board (never grow it) to the space the wallpaper leaves
    board.style.setProperty('--fit', 1);
    const pad = parseFloat(getComputedStyle(desk).paddingLeft) * 2;
    const room = desk.clientWidth - pad;
    const natural = board.scrollWidth;
    board.style.setProperty('--fit', Math.min(1, room / natural).toFixed(3));
    // the gallery on phones: two columns, wide widgets filling both
    for (const grid of $$('.grid')) {
      const two = getComputedStyle(grid).gridTemplateColumns.split(' ').length === 2 && innerWidth <= 700;
      const col = two ? (grid.clientWidth - 12) / 2 : 210;
      grid.style.setProperty('--gz', two ? Math.min(1, (col * 2 + 12) / 436).toFixed(3) : 1);
    }
  }
  fit();
  new ResizeObserver(fit).observe(document.body);

  // ---------------------------------------------------------- entrances: each part of a section in turn
  const rise = $$('[data-rise]');
  if ('IntersectionObserver' in window) {
    const groups = new Map();
    for (const el of rise) {
      const sec = el.closest('section, footer') || document.body;
      const i = groups.get(sec) || 0;
      groups.set(sec, i + 1);
      el.style.setProperty('--d', Math.min(i, 6) * 80 + 'ms');
    }
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px' });
    rise.forEach(el => io.observe(el));
  } else {
    rise.forEach(el => el.classList.add('in'));
  }
  // never leave anything hidden if the observer misses it
  setTimeout(() => rise.forEach(el => el.getBoundingClientRect().top < innerHeight && el.classList.add('in')), 1200);

  // ---------------------------------------------------------- downloads from GitHub Releases
  let repo = ($('meta[name="widgeter-repo"]')?.content || '').trim();
  if (!repo && location.hostname.endsWith('.github.io')) {
    const owner = location.hostname.split('.')[0];
    const first = location.pathname.split('/').filter(Boolean)[0];
    repo = first ? `${owner}/${first}` : `${owner}/${location.hostname}`;
  }
  if (!repo) return; // local preview: links stay on the page

  const gh = `https://github.com/${repo}`;
  $$('[data-gh]').forEach(a => { a.href = gh + a.dataset.gh; });
  // The download buttons already point straight at the files of the newest release
  // (…/releases/latest/download/<file>), so a click downloads at once. Below only fills in version and sizes.

  fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
    .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
    .then(rel => {
      const version = String(rel.tag_name || '').replace(/^v/, '');
      const find = re => (rel.assets || []).find(a => re.test(a.name));
      const files = { setup: find(/setup.*\.exe$/i), portable: find(/portable.*\.exe$/i), zip: find(/\.zip$/i) };
      if (version) $$('[data-version]').forEach(el => { el.textContent = version; });
      for (const [kind, asset] of Object.entries(files)) {
        if (!asset) continue;
        $$(`[data-dl="${kind}"]`).forEach(a => { a.href = asset.browser_download_url; });
        $$(`[data-size="${kind}"]`).forEach(el => { el.textContent = Math.round(asset.size / 1048576) + ' MB'; });
      }
    })
    .catch(() => {}); // the links work anyway; only the version and sizes stay as printed
})();
