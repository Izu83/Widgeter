// Cozy things and small games: desk cat, plant, fireplace, aquarium, snow globe, sounds,
// dice, decision wheel, noughts & crosses and pairs.
(function () {
  const W = window.Widgets;
  const { UI } = window.Icons;
  const { $, esc, clamp, dayKey, daily, everySecond, pillSlider, pillHTML } = window.WidgetKit;
  const calm = () => document.body.classList.contains('calm');
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const restart = (node, cls) => { node.classList.remove(cls); void node.getBoundingClientRect(); node.classList.add(cls); };

  // ---------------------------------------------------------------- desk cat
  const COATS = {
    ginger: ['#e9a15b', '#cf7f3b', '#fbe3c4'], grey: ['#9aa3b2', '#76808f', '#e6e9ef'],
    black: ['#3b3d49', '#2a2b35', '#74778a'], cream: ['#f1e4d0', '#d9c4a4', '#fffaf0'],
  };
  W.pet = (el, ctx) => {
    let happy = 0, last = null;
    const asleep = () => { const h = new Date().getHours(); return !ctx.demo && (h >= 22 || h < 7); };
    function render() {
      const [fur, dark, light] = COATS[ctx.options.coat] || COATS.ginger;
      const sleeping = asleep() && Date.now() > happy;
      last = sleeping;
      const eyes = sleeping || Date.now() < happy
        ? `<path d="M70 65q7 ${sleeping ? 5 : -6} 14 0M96 65q7 ${sleeping ? 5 : -6} 14 0" fill="none" stroke="#2a2230" stroke-width="2.6" stroke-linecap="round"/>`
        : '<g class="ceyes"><ellipse cx="77" cy="64" rx="4.6" ry="6" fill="#2a2230"/><ellipse cx="103" cy="64" rx="4.6" ry="6" fill="#2a2230"/><circle cx="78.6" cy="61.5" r="1.5" fill="#fff"/><circle cx="104.6" cy="61.5" r="1.5" fill="#fff"/></g>';
      el.className = 'content' + (sleeping ? ' asleep' : '');
      el.innerHTML = `<button class="cat" data-nodrag title="Pet ${esc(ctx.options.name || 'the cat')}"><svg viewBox="0 0 180 146">
          <ellipse cx="90" cy="134" rx="66" ry="9" fill="rgba(0,0,0,.2)"/>
          <path class="ctail" d="M134 126c26 2 32-20 20-32" fill="none" stroke="${dark}" stroke-width="12" stroke-linecap="round"/>
          <g class="cbody"><path d="M40 134c-7-36 16-58 50-58s57 22 50 58z" fill="${fur}"/><path d="M68 134c-4-24 6-38 22-38s26 14 22 38z" fill="${light}" opacity=".8"/></g>
          <ellipse cx="74" cy="132" rx="13" ry="7" fill="${light}"/><ellipse cx="106" cy="132" rx="13" ry="7" fill="${light}"/>
          <g class="chead"><path d="M58 54 61 24 84 40zM122 54 119 24 96 40z" fill="${fur}"/><path d="M64 46 65.5 32 76 40zM116 46 114.5 32 104 40z" fill="#f0a3a3" opacity=".75"/>
            <ellipse cx="90" cy="63" rx="36" ry="29" fill="${fur}"/><path d="M84 36h3v9h-3zM89 35h3v11h-3zM94 36h3v9h-3z" fill="${dark}"/>
            <ellipse cx="90" cy="77" rx="13" ry="9" fill="${light}"/><path d="M86.5 72h7l-3.5 4z" fill="#d9757c"/><path d="M90 76v2q-4 4-7 1M90 78q4 4 7 1" fill="none" stroke="#5a4048" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M62 72l-14-3M62 77l-14 2M118 72l14-3M118 77l14 2" stroke="rgba(255,255,255,.65)" stroke-width="1.4" stroke-linecap="round"/>${eyes}</g></svg>
          ${sleeping ? '<span class="zz">z</span><span class="zz two">z</span>' : ''}</button>
        <div class="cname2"><b>${esc(ctx.options.name || 'Biscuit')}</b><span class="small muted">${sleeping ? 'fast asleep' : Date.now() < happy ? 'purring' : 'keeping you company'}</span></div>`;
      $(el, '.cat').onclick = () => {
        happy = Date.now() + 2600;
        render();
        for (let i = 0; i < 4; i++) {
          const h = document.createElement('span');
          h.className = 'heart';
          h.textContent = '♥';
          h.style.cssText = `left:${32 + Math.random() * 36}%;animation-delay:${i * 0.18}s`;
          $(el, '.cat').appendChild(h);
        }
        setTimeout(render, 2650);
      };
    }
    everySecond(() => { if (Date.now() > happy && last !== asleep()) render(); });
    return { settings: render };
  };

  // ---------------------------------------------------------------- little plant
  W.plant = (el, ctx) => daily(function render() {
    const waters = Number(ctx.options.waters) || 0;
    const today = dayKey();
    const done = ctx.options.last === today;
    const away = ctx.options.last ? Math.round((new Date(today) - new Date(ctx.options.last)) / 864e5) : 0;
    const thirsty = away >= 3;
    const g = Math.min(waters, 14);
    const h = 8 + g * 5.2; // the stem grows a little with every watering
    const leaves = Math.min(8, Math.ceil(g / 1.5));
    const top = 104 - h;
    const leaf = i => {
      const y = 100 - ((i + 0.8) / Math.max(leaves, 3)) * h * 0.92, side = i % 2 ? 1 : -1, s = 0.55 + (1 - i / 9) * 0.5;
      return `<path d="M0 0C6-12 22-14 30-8 24 3 10 6 0 0z" fill="${i % 2 ? '#7cc06a' : '#5fae5c'}" transform="translate(90 ${y.toFixed(1)}) scale(${(side * s).toFixed(2)} ${s.toFixed(2)}) rotate(${thirsty ? 38 : -8})"/>`;
    };
    const flower = (x, y, r, c) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="${-r}" rx="${r * 0.62}" ry="${r * 0.9}" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="${r * 0.55}" fill="#ffd866"/></g>`;
    const text = done ? (g >= 10 ? 'In bloom' : 'Watered today') : thirsty ? 'I’m thirsty…' : waters ? 'Ready for a drink' : 'Give it some water';
    el.innerHTML = `<svg class="${thirsty ? 'droop' : ''}" viewBox="0 0 180 150">
        <g class="sway">${g ? `<path d="M90 106C${86 + g / 3} ${106 - h * 0.4} ${94 - g / 3} ${106 - h * 0.7} 90 ${top}" fill="none" stroke="#4f9a50" stroke-width="4" stroke-linecap="round"/>${Array.from({ length: leaves }, (_, i) => leaf(i)).join('')}` : '<circle cx="90" cy="103" r="3" fill="#8a5a34"/>'}
          ${g >= 10 ? flower(90, top - 4, 9, '#ff9fb4') : g >= 7 ? `<circle cx="90" cy="${top - 2}" r="5" fill="#ff9fb4"/>` : ''}${g >= 12 ? flower(72, top + 22, 6, '#ffc3cf') : ''}${g >= 14 ? flower(109, top + 30, 6, '#ffc3cf') : ''}</g>
        <path d="M62 104h56l-7 36a6 6 0 0 1-6 5H75a6 6 0 0 1-6-5z" fill="#c9764f"/><rect x="58" y="100" width="64" height="11" rx="4" fill="#dd8a60"/></svg>
      <div class="pfoot"><div><b>${text}</b><span class="small muted">Watered ${waters} ${waters === 1 ? 'time' : 'times'}</span></div>
        <button class="btn glass" data-nodrag ${done ? 'disabled' : ''} title="Water it">${UI.drop}</button></div>`;
    $(el, 'button').onclick = () => { ctx.setOptions({ waters: waters + 1, last: today }); render(); restart($(el, 'svg'), 'grew'); };
  });

  // ---------------------------------------------------------------- fireplace
  W.fire = el => {
    el.innerHTML = `<div class="fglow"></div><svg viewBox="0 0 210 210" preserveAspectRatio="xMidYMax slice">
        <defs><linearGradient id="fl1" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffb03a"/><stop offset=".55" stop-color="#f0641e"/><stop offset="1" stop-color="#c9341a" stop-opacity=".2"/></linearGradient>
          <linearGradient id="fl2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff0b0"/><stop offset=".6" stop-color="#ffc03d"/><stop offset="1" stop-color="#ff8a2a" stop-opacity=".3"/></linearGradient></defs>
        <g class="fl a"><path d="M105 172c-40 0-52-32-36-62 6 10 10 14 16 14-6-28 6-52 24-68 0 22 26 36 32 62 3-6 4-10 4-16 16 32 2 70-40 70z" fill="url(#fl1)"/></g>
        <g class="fl b"><path d="M78 172c-24 0-30-20-20-40 5 6 7 8 11 8-2-18 6-30 16-40 2 18 18 26 18 46 0 16-9 26-25 26z" fill="url(#fl1)" opacity=".85"/></g>
        <g class="fl c"><path d="M134 172c-22 0-30-18-22-36 5 5 8 6 11 5-3-16 4-28 12-36 3 16 20 24 20 42 0 16-8 25-21 25z" fill="url(#fl1)" opacity=".85"/></g>
        <g class="fl d"><path d="M105 172c-22 0-28-18-20-36 4 5 7 7 10 6-3-16 4-28 12-38 2 14 18 22 20 40 2 18-6 28-22 28z" fill="url(#fl2)"/></g>
        <g><rect x="42" y="164" width="126" height="17" rx="8.5" fill="#6b4129" transform="rotate(-6 105 172)"/><rect x="42" y="166" width="126" height="17" rx="8.5" fill="#54311f" transform="rotate(7 105 174)"/>
          <circle cx="48" cy="181" r="7" fill="#8a5a3a"/><circle cx="163" cy="181" r="7" fill="#7a4d31"/></g></svg>
      ${[12, 34, 52, 66, 80].map((x, i) => `<span class="spark2" style="left:${x + 6}%;animation-delay:${i * -1.3}s;animation-duration:${3 + (i % 3)}s"></span>`).join('')}`;
  };

  // ---------------------------------------------------------------- aquarium
  W.aquarium = el => {
    const FISH = [['#ff9d5c', '#ffd3a8', 1], ['#6fc7ff', '#d2f0ff', 0.8], ['#ffd45e', '#fff1b8', 0.7], ['#f486a8', '#ffd0dd', 0.9], ['#a9e07a', '#e2f8c9', 0.6]];
    el.innerHTML = `<svg class="weeds" viewBox="0 0 436 210" preserveAspectRatio="none">
        <path d="M0 188q60-14 130-4t150-2 156 2v26H0z" fill="#d9bd86" opacity=".6"/>
        <g class="weed" stroke="#4fae7c" stroke-width="7" stroke-linecap="round" fill="none"><path d="M44 196c-12-26 12-38 0-66s10-30 4-44"/><path d="M66 198c10-20-8-32 4-56"/></g>
        <g class="weed two" stroke="#3b9470" stroke-width="7" stroke-linecap="round" fill="none"><path d="M384 196c12-24-10-36 2-60s-6-28 0-40"/><path d="M362 198c-8-18 8-26-2-46"/></g></svg>
      ${[18, 55, 82].map((x, i) => `<span class="bub" style="left:${x}%;animation-delay:${i * -2.4}s"></span>`).join('')}
      ${FISH.map(([c, f, s], i) => `<div class="fish" data-i="${i}"><svg viewBox="0 0 60 36" style="width:${54 * s}px"><path class="fin" d="M14 18 1 6q4 12 0 24z" fill="${c}"/><ellipse cx="33" cy="18" rx="22" ry="13" fill="${c}"/><path d="M26 6q8-7 14-1-6 1-8 3z" fill="${f}"/><path d="M24 20q6 7 13 1" fill="${f}" opacity=".8"/><circle cx="45" cy="15" r="2.6" fill="#17212b"/></svg></div>`).join('')}`;
    const fish = [...el.querySelectorAll('.fish')].map((node, i) => ({ node, x: 60 + i * 72, y: 40 + ((i * 47) % 110), t: 0 }));
    const go = (f, x, y, secs) => {
      f.node.firstChild.style.transform = `scaleX(${x < f.x ? -1 : 1})`;
      f.x = x; f.y = y;
      f.node.style.transitionDuration = secs + 's';
      f.node.style.transform = `translate(${x}px, ${y}px)`;
    };
    fish.forEach(f => go(f, f.x, f.y, 0));
    const wander = f => {
      if (!calm()) go(f, 10 + Math.random() * 370, 14 + Math.random() * 140, 5 + Math.random() * 4);
      clearTimeout(f.t);
      f.t = setTimeout(() => wander(f), 4500 + Math.random() * 5000);
    };
    fish.forEach(wander);
    // a click drops food; drags that move the widget don't count
    let down = null;
    el.addEventListener('pointerdown', e => { down = [e.screenX, e.screenY]; });
    el.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.screenX - down[0], e.screenY - down[1]) > 3) return;
      const r = el.getBoundingClientRect();
      const x = clamp(((e.clientX - r.left) / r.width) * 436, 30, 400);
      for (let i = 0; i < 6; i++) {
        const p = document.createElement('span');
        p.className = 'food';
        p.style.cssText = `left:${x - 14 + Math.random() * 28}px;animation-delay:${Math.random() * 0.5}s`;
        el.appendChild(p);
        setTimeout(() => p.remove(), 3400);
      }
      fish.forEach((f, i) => {
        clearTimeout(f.t);
        setTimeout(() => go(f, clamp(x - 50 + Math.random() * 60, 4, 380), 60 + Math.random() * 60, 1.4 + i * 0.25), 250);
        f.t = setTimeout(() => wander(f), 4200 + i * 400);
      });
    });
  };

  // ---------------------------------------------------------------- snow globe
  W.snowglobe = (el, ctx) => {
    el.innerHTML = `<button class="globe" data-nodrag title="Shake it"><svg viewBox="0 0 180 180">
        <defs><radialGradient id="gb" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#bcd9f2" stop-opacity=".5"/><stop offset="1" stop-color="#24405e" stop-opacity=".55"/></radialGradient><clipPath id="gc"><circle cx="90" cy="82" r="68"/></clipPath></defs>
        <circle cx="90" cy="82" r="70" fill="url(#gb)"/>
        <g clip-path="url(#gc)"><path d="M10 122q40-16 82-8t82-2v50H10z" fill="#f2f7fc"/>
          <path d="M48 118l13-24 13 24zM51 104l10-20 10 20zM54 92l7-15 7 15z" fill="#3f7f63"/><rect x="59" y="117" width="4" height="7" fill="#6a4a34"/>
          <rect x="92" y="92" width="36" height="28" fill="#b5614a"/><path d="M87 94l23-20 23 20z" fill="#f2f7fc"/><rect x="104" y="104" width="11" height="16" fill="#5a3428"/><rect x="96" y="98" width="6" height="6" fill="#ffd873"/><rect x="118" y="98" width="6" height="6" fill="#ffd873"/></g></svg>
        <canvas width="272" height="272"></canvas>
        <svg class="front" viewBox="0 0 180 180"><circle cx="90" cy="82" r="70" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2"/><path d="M44 52a56 56 0 0 1 26-22" stroke="rgba(255,255,255,.75)" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M46 142h88l10 26a5 5 0 0 1-5 7H41a5 5 0 0 1-5-7z" fill="#7a5238"/><path d="M46 142h88l3 8H43z" fill="#96694a"/></svg></button>`;
    const g = $(el, 'canvas').getContext('2d');
    const R = 136;
    const ground = x => 206 - Math.sin(x / 60) * 6;
    const flakes = Array.from({ length: 90 }, () => ({ x: Math.random() * 272, y: ground(0) + Math.random() * 20, vx: 0, vy: 0, r: 1.6 + Math.random() * 2.6, down: true }));
    let raf = 0, until = 0;
    function frame() {
      g.clearRect(0, 0, 272, 272);
      g.fillStyle = 'rgba(255,255,255,.92)';
      let moving = false;
      for (const f of flakes) {
        if (!f.down) {
          moving = true;
          const wild = Date.now() < until;
          f.vx = f.vx * 0.97 + (Math.random() - 0.5) * (wild ? 1.2 : 0.16);
          f.vy = f.vy * 0.97 + (wild ? (Math.random() - 0.5) * 1.2 : 0.02 + f.r * 0.006);
          f.x += f.vx; f.y += f.vy;
          const dx = f.x - R, dy = f.y - R, d = Math.hypot(dx, dy);
          if (d > R - 6) { f.x = R + (dx / d) * (R - 7); f.y = R + (dy / d) * (R - 7); f.vx *= -0.4; f.vy *= -0.4; }
          if (!wild && f.y > ground(f.x)) f.down = true;
        }
        g.beginPath(); g.arc(f.x, f.y, f.r, 0, 7); g.fill();
      }
      raf = moving ? requestAnimationFrame(frame) : 0;
    }
    function shake(strong) {
      until = Date.now() + 900;
      for (const f of flakes) { f.down = false; f.vx = (Math.random() - 0.5) * strong; f.vy = -Math.random() * strong; }
      if (!raf) raf = requestAnimationFrame(frame);
    }
    if (calm() || ctx.demo) flakes.forEach((f, i) => { if (i % 3) { const a = Math.random() * 6.3, d = Math.random() * 118; f.x = R + Math.cos(a) * d; f.y = R + Math.sin(a) * d - 8; } });
    if (calm()) frame(); else shake(ctx.demo ? 3 : 8);
    $(el, '.globe').onclick = () => { restart($(el, '.globe'), 'shaken'); shake(14); };
  };

  // ---------------------------------------------------------------- cozy sounds
  // Every sound is made here from random noise, so there are no recordings to download.
  const SOUNDS = { rain: ['Rain', UI.rain], waves: ['Waves', UI.waves], wind: ['Wind', UI.wind], fire: ['Fire', UI.flame] };

  function soundBuffer(ac, kind) {
    const secs = { rain: 5, waves: 11, wind: 8, fire: 9 }[kind];
    const rate = ac.sampleRate, len = Math.floor(secs * rate), fade = Math.floor(rate / 2);
    const buf = ac.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const raw = new Float32Array(len + fade);
      let low = 0, low2 = 0;
      for (let i = 0; i < raw.length; i++) {
        const white = Math.random() * 2 - 1;
        low += (white - low) * 0.03;       // rumble
        low2 += (white - low2) * 0.25;     // hiss with the top taken off
        const t = i / rate;
        if (kind === 'rain') raw[i] = low2 * 0.5 + white * 0.07;
        else if (kind === 'waves') { const s = (1 - Math.cos((2 * Math.PI * t) / secs)) / 2; raw[i] = (low * 2.4 + low2 * 0.35 * s) * (0.12 + s * s); }
        else if (kind === 'wind') raw[i] = low * 2.6 * (0.55 + 0.3 * Math.sin((2 * Math.PI * t) / secs) + 0.15 * Math.sin((6 * Math.PI * t) / secs + ch));
        else raw[i] = low * 0.9;
      }
      if (kind === 'fire') {
        for (let n = 0; n < secs * 9; n++) { // crackles
          const at = Math.floor(Math.random() * len), size = 200 + Math.random() * 1400, loud = 0.15 + Math.random() ** 3 * 0.8;
          for (let i = 0; i < size && at + i < raw.length; i++) raw[at + i] += (Math.random() * 2 - 1) * loud * Math.exp((-6 * i) / size);
        }
      }
      // blend the end into the beginning, so the loop has no click
      const out = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) out[i] = i < fade ? raw[i] * (i / fade) + raw[len + i] * (1 - i / fade) : raw[i];
    }
    return buf;
  }

  W.sounds = (el, ctx) => {
    el.innerHTML = `<div class="sgrid">${Object.entries(SOUNDS).map(([k, [name, icon]]) => `<button data-nodrag data-k="${k}" title="${name}">${icon}<span>${name}</span></button>`).join('')}</div>${pillHTML(UI.volume)}`;
    let ac = null, master = null;
    const playing = new Map(), buffers = new Map();
    const level = () => ((ctx.options.level ?? 50) / 100) ** 1.6;
    const slider = pillSlider($(el, '.pill'), v => { ctx.setOptions({ level: v }); if (master) master.gain.setTargetAtTime(level(), ac.currentTime, 0.05); });
    slider.set(ctx.options.level ?? 50);
    function toggle(kind) {
      const b = $(el, `[data-k="${kind}"]`);
      if (playing.has(kind)) {
        const { src, gain } = playing.get(kind);
        playing.delete(kind);
        gain.gain.setTargetAtTime(0, ac.currentTime, 0.25);
        src.stop(ac.currentTime + 1.5);
      } else {
        if (!ac) { ac = new AudioContext(); master = ac.createGain(); master.gain.value = level(); master.connect(ac.destination); }
        ac.resume();
        if (!buffers.has(kind)) buffers.set(kind, soundBuffer(ac, kind));
        const src = ac.createBufferSource(), gain = ac.createGain();
        src.buffer = buffers.get(kind);
        src.loop = true;
        gain.gain.value = 0;
        gain.gain.setTargetAtTime(0.9, ac.currentTime, 0.4);
        src.connect(gain).connect(master);
        src.start();
        playing.set(kind, { src, gain });
      }
      b.classList.toggle('on', playing.has(kind));
      // let the audio device sleep when nothing plays
      if (!playing.size) setTimeout(() => { if (!playing.size) ac.suspend(); }, 1600);
    }
    if (ctx.demo) $(el, '[data-k="rain"]').classList.add('on');
    else el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => toggle(b.dataset.k); });
  };

  // ---------------------------------------------------------------- dice & coin
  const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  W.dice = (el, ctx) => {
    let values = [5, 3], heads = true, busy = false, note = 'Tap to roll';
    const mode = () => ctx.options.mode || 'two';
    const die = n => `<div class="die">${Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n].includes(i + 1) ? 'on' : ''}"></i>`).join('')}</div>`;
    const d6 = () => 1 + Math.floor(Math.random() * 6);
    function render() {
      const m = mode();
      el.innerHTML = `<button class="dstage${busy ? ' roll' : ''}" data-nodrag title="Roll">${m === 'coin' ? `<div class="coin">${heads ? '★' : '1'}</div>` : (m === 'one' ? values.slice(0, 1) : values).map(die).join('')}</button>
        <div class="dnote small muted">${busy ? '…' : note}</div>
        <div class="dseg">${[['one', '1 die'], ['two', '2 dice'], ['coin', 'Coin']].map(([k, t]) => `<button data-nodrag data-m="${k}" class="${k === m ? 'on' : ''}">${t}</button>`).join('')}</div>`;
      $(el, '.dstage').onclick = roll;
      el.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { if (busy) return; note = b.dataset.m === 'coin' ? 'Tap to flip' : 'Tap to roll'; ctx.setOptions({ mode: b.dataset.m }); render(); }; });
    }
    function roll() {
      if (busy) return;
      busy = true;
      let n = 0;
      render();
      const spin = setInterval(() => {
        values = [d6(), d6()]; heads = Math.random() < 0.5;
        const stage = $(el, '.dstage');
        stage.innerHTML = mode() === 'coin' ? `<div class="coin">${heads ? '★' : '1'}</div>` : (mode() === 'one' ? values.slice(0, 1) : values).map(die).join('');
        if (++n < 8) return;
        clearInterval(spin);
        busy = false;
        note = mode() === 'coin' ? (heads ? 'Heads' : 'Tails') : mode() === 'one' ? `You rolled ${values[0]}` : `${values[0]} + ${values[1]} = ${values[0] + values[1]}`;
        render();
      }, 80);
    }
    render();
    return { settings() { if (!busy) render(); } };
  };

  // ---------------------------------------------------------------- decision wheel
  const WHEEL = ['#e07a5f', '#5b9bd5', '#e9b44c', '#6fb07f', '#b07cc6', '#d9738f', '#4fa8a0', '#c98f5a', '#7f8fd9', '#9aaf5b'];
  W.decide = (el, ctx) => {
    let angle = 0, spinning = false;
    const items = () => ((ctx.options.items || []).length > 1 ? ctx.options.items : ['Pizza', 'Pasta', 'Sushi', 'Tacos', 'Soup', 'Salad']).slice(0, 10);
    function render() {
      if (spinning) return;
      const list = items(), a = 360 / list.length;
      const at = (deg, r) => { const t = ((deg - 90) * Math.PI) / 180; return `${(70 + r * Math.cos(t)).toFixed(2)} ${(70 + r * Math.sin(t)).toFixed(2)}`; };
      el.innerHTML = `<button class="wheel" data-nodrag title="Spin"><svg viewBox="0 0 140 140" style="transform:rotate(${angle}deg)">${list.map((t, i) => `
          <path d="M70 70L${at(i * a, 68)}A68 68 0 ${a > 180 ? 1 : 0} 1 ${at((i + 1) * a, 68)}Z" fill="${WHEEL[i % WHEEL.length]}"/>
          <text transform="rotate(${(i + 0.5) * a - 90} 70 70)" x="131" y="73" text-anchor="end">${esc([...t].length > 9 ? [...t].slice(0, 8).join('') + '…' : t)}</text>`).join('')}</svg><i class="hub"></i><i class="needle"></i></button>
        <div class="wres ellipsis">${esc(ctx.options.title || 'Tap to spin')}</div>`;
      $(el, '.wheel').onclick = spin;
    }
    function spin() {
      if (spinning) return;
      spinning = true;
      const list = items(), a = 360 / list.length;
      const win = Math.floor(Math.random() * list.length);
      // land the winner under the needle at the top, somewhere inside its slice
      const rest = 360 - (win + 0.2 + Math.random() * 0.6) * a;
      angle = Math.ceil(angle / 360) * 360 + 360 * 4 + rest;
      const svg = $(el, '.wheel svg'), res = $(el, '.wres');
      res.textContent = '…';
      svg.style.transition = 'transform 3.4s cubic-bezier(.12,.7,.12,1)';
      svg.style.transform = `rotate(${angle}deg)`;
      setTimeout(() => { spinning = false; angle %= 360; res.textContent = list[win]; restart(res, 'pop2'); svg.style.transition = 'none'; svg.style.transform = `rotate(${angle}deg)`; }, 3500);
    }
    render();
    return { settings: render };
  };

  // ---------------------------------------------------------------- noughts & crosses
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  W.tictactoe = (el, ctx) => {
    let board = ctx.demo ? ['x', '', 'o', '', 'x', '', '', '', 'o'] : Array(9).fill(''), over = null, wait = false;
    const winner = () => LINES.find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]);
    const free = () => board.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
    const finishing = who => { for (const l of LINES) { const mine = l.filter(i => board[i] === who), gap = l.filter(i => !board[i]); if (mine.length === 2 && gap.length === 1) return gap[0]; } return -1; };
    function check() {
      const line = winner();
      if (!line && free().length) return false;
      over = { line: line || [], text: !line ? 'A draw' : board[line[0]] === 'x' ? 'You win!' : 'PC wins' };
      if (line) { const k = board[line[0]] === 'x' ? 'you' : 'pc'; ctx.setOptions({ [k]: (ctx.options[k] || 0) + 1 }); }
      return true;
    }
    function reply() {
      wait = false;
      // it slips now and then, so it can be beaten
      const smart = Math.random() < 0.82 ? [finishing('o'), finishing('x'), board[4] ? -1 : 4].find(i => i >= 0) : undefined;
      board[smart ?? pick(free())] = 'o';
      check();
      render();
    }
    function render() {
      el.innerHTML = `<div class="tthead"><span>${over ? over.text : 'Your turn'}</span><span class="small muted num">You ${ctx.options.you || 0} · PC ${ctx.options.pc || 0}</span></div>
        <div class="ttgrid">${board.map((v, i) => `<button data-nodrag data-i="${i}" class="${v}${over && over.line.includes(i) ? ' win' : ''}">${v === 'x' ? '✕' : v === 'o' ? '◯' : ''}</button>`).join('')}</div>`;
      el.querySelectorAll('[data-i]').forEach(b => {
        b.onclick = () => {
          if (over) { board = Array(9).fill(''); over = null; render(); return; }
          if (wait || board[b.dataset.i]) return;
          board[b.dataset.i] = 'x';
          if (!check()) { wait = true; setTimeout(reply, 450); }
          render();
        };
      });
    }
    render();
    return { settings: render };
  };

  // ---------------------------------------------------------------- pairs
  W.memory = (el, ctx) => {
    const PICS = ['🍓', '🌙', '🍄', '🐝', '🌵', '🍵', '🧦', '🐚', '🍂', '⛄'];
    let cards = [], open = [], moves = 0;
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    function deal() {
      const six = shuffle([...PICS]).slice(0, 6);
      cards = shuffle([...six, ...six]).map(p => ({ p, found: false }));
      open = []; moves = 0;
      if (ctx.demo) { const twin = cards.findIndex((c, i) => i > 0 && c.p === cards[0].p); cards[0].found = cards[twin].found = true; moves = 4; }
      render();
    }
    const won = () => cards.every(c => c.found);
    function render() {
      const best = ctx.options.best;
      el.innerHTML = `<div class="tthead"><span>${won() ? 'All found!' : 'Pairs'}</span><span class="small muted num">${moves} ${moves === 1 ? 'move' : 'moves'}${best ? ` · best ${best}` : ''}</span></div>
        <div class="mgrid2">${cards.map((c, i) => `<button data-nodrag data-i="${i}" class="${c.found ? 'found' : ''}${open.includes(i) ? ' open' : ''}">${c.found || open.includes(i) ? c.p : ''}</button>`).join('')}</div>`;
      el.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => flip(Number(b.dataset.i)); });
    }
    function flip(i) {
      if (won()) return deal();
      if (open.length === 2) open = []; // the last two didn't match: turn them back
      if (cards[i].found || open.includes(i)) return render();
      open.push(i);
      if (open.length === 2) {
        moves++;
        const [a, b] = open;
        if (cards[a].p === cards[b].p) {
          cards[a].found = cards[b].found = true;
          open = [];
          if (won() && (!ctx.options.best || moves < ctx.options.best)) ctx.setOptions({ best: moves });
        }
      }
      render();
    }
    deal();
  };
})();
