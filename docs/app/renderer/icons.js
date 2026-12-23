// SVG icons. UI glyphs are 24px stroke icons; weather icons are soft, gradient-filled 64px art.
(function () {
  const stroke = (body, extra = '') =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;

  const UI = {
    volume: stroke('<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>'),
    volumeLow: stroke('<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/>'),
    mute: stroke('<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5"/>'),
    plus: stroke('<path d="M12 5v14M5 12h14"/>', 'style="stroke-width:2.2"'),
    minus: stroke('<path d="M5 12h14"/>', 'style="stroke-width:2.2"'),
    check: stroke('<path d="m5.5 12.5 4 4 9-9.5"/>', 'style="stroke-width:2.4"'),
    link: stroke('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    drive: stroke('<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7 14h.01M11 14h6"/>'),
    app: stroke('<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M9 12h6M12 9v6"/>'),
    folder: stroke('<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
    globe: stroke('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.3 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.3-3.5-8.5s1-5.9 3.5-8.5z"/>'),
    note: stroke('<path d="M6 3.5h8.5l4 4V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5z"/><path d="M8.5 11.5h7M8.5 15h5"/>'),
    leaf: stroke('<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19 13 11"/>'),
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.6v12.8c0 .9 1 1.5 1.8 1l10-6.4c.7-.5.7-1.5 0-2l-10-6.4C9 4.1 8 4.7 8 5.6z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.4"/><rect x="13.5" y="5" width="4" height="14" rx="1.4"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 6.6v10.8c0 .8.9 1.3 1.6.8l7.6-5.4c.6-.4.6-1.2 0-1.6L6.6 5.8C5.9 5.3 5 5.8 5 6.6z"/><rect x="16" y="5.5" width="3" height="13" rx="1.3"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.6v10.8c0 .8-.9 1.3-1.6.8l-7.6-5.4c-.6-.4-.6-1.2 0-1.6l7.6-5.4c.7-.5 1.6 0 1.6.8z"/><rect x="5" y="5.5" width="3" height="13" rx="1.3"/></svg>',
    music: stroke('<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
    pin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5a7 7 0 0 0-7 7c0 5 6 11.3 6.3 11.6.4.4 1 .4 1.4 0 .3-.3 6.3-6.6 6.3-11.6a7 7 0 0 0-7-7zm0 9.6a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z"/></svg>',
    headphones: stroke('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="6.5" rx="1.8"/><rect x="16.5" y="14" width="4.5" height="6.5" rx="1.8"/>'),
    earbuds: stroke('<path d="M7.5 4.5a3.5 3.5 0 0 1 3.5 3.5v1.5a3 3 0 0 1-2 2.8V19a1.5 1.5 0 0 1-3 0v-7.2A3.5 3.5 0 0 1 7.5 4.5z"/><path d="M16.5 4.5A3.5 3.5 0 0 0 13 8v1.5a3 3 0 0 0 2 2.8V19a1.5 1.5 0 0 0 3 0v-7.2a3.5 3.5 0 0 0-1.5-7.3z"/>'),
    mouse: stroke('<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v3.5"/>'),
    keyboard: stroke('<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M6 13.5h.01M18 13.5h.01M9 14.5h6"/>'),
    gamepad: stroke('<path d="M7.5 7h9a4.5 4.5 0 0 1 4.4 3.6l.9 4.8a2.6 2.6 0 0 1-4.5 2.2L15.5 15h-7l-1.8 2.6a2.6 2.6 0 0 1-4.5-2.2l.9-4.8A4.5 4.5 0 0 1 7.5 7z"/><path d="M8 10v3M6.5 11.5h3"/><path d="M15.5 11h.01M17.5 12.5h.01"/>'),
    phone: stroke('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
    speaker: stroke('<rect x="5.5" y="2.5" width="13" height="19" rx="3"/><circle cx="12" cy="14" r="3.5"/><path d="M12 7h.01"/>'),
    watch: stroke('<rect x="6" y="6" width="12" height="12" rx="3.5"/><path d="M9 6l.6-3h4.8l.6 3M9 18l.6 3h4.8l.6-3"/>'),
    laptop: stroke('<rect x="4.5" y="5" width="15" height="10.5" rx="1.8"/><path d="M2.5 19h19"/>'),
    battery: stroke('<rect x="2.5" y="7.5" width="16" height="9" rx="2.5"/><path d="M21.5 10.5v3"/>'),
    bluetooth: stroke('<path d="M7 7l10 10-5 4.5v-19L17 7 7 17"/>'),
    sun: stroke('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'),
    moon: stroke('<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>'),
    down: stroke('<path d="M12 5v14M6 13l6 6 6-6"/>'),
    gift: stroke('<rect x="4" y="11" width="16" height="9" rx="2"/><path d="M3 7.5h18V11H3zM12 7.5V20M12 7.5C7 7.5 6.5 3 9 3s3 4.5 3 4.5S12.5 3 15 3s2 4.5-3 4.5z"/>'),
    umbrella: stroke('<path d="M3.5 12a8.5 8.5 0 0 1 17 0zM12 12v6.5a2 2 0 0 0 4 0M12 3.5v-1"/>'),
    flag: stroke('<path d="M6 21V4M6 5c4-2.5 7 2.5 12 0v8c-5 2.5-8-2.5-12 0"/>'),
    eye: stroke('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
    mic: stroke('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
    micOff: stroke('<path d="M9 9v2a3 3 0 0 0 5 2.2M15 10V6a3 3 0 0 0-5.7-1.3M5.5 11.5A6.5 6.5 0 0 0 16 16.7M18.5 11.5a6.5 6.5 0 0 1-.6 2.7M12 18v3M4 4l16 16"/>'),
    cup: stroke('<path d="M4.5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM16.5 10.5H18a2.5 2.5 0 0 1 0 5h-1.5M8 3.5c-1 1.2 1 1.8 0 3M12.5 3.5c-1 1.2 1 1.8 0 3"/>'),
    camera: stroke('<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8.5 7 10 4.5h4L15.5 7"/><circle cx="12" cy="13.5" r="3.5"/>'),
    download: stroke('<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M4.5 19.5h15"/>'),
    chart: stroke('<path d="M4 19.5h16M7 16v-4M12 16V6M17 16v-7"/>'),
    gear: stroke(`<circle cx="12" cy="12" r="2.8"/><path d="${Array.from({ length: 32 }, (_, i) => {
      const a = ((i - 1.5) / 32) * 2 * Math.PI, r = i % 4 < 2 ? 9.2 : 6.9; // eight teeth
      return `${i ? 'L' : 'M'}${(12 + r * Math.sin(a + (i % 4 === 0 ? 0.05 : i % 4 === 1 ? -0.05 : 0))).toFixed(2)} ${(12 - r * Math.cos(a)).toFixed(2)}`;
    }).join('')}z"/>`),
    monitor: stroke('<rect x="3" y="4.5" width="18" height="12" rx="2.5"/><path d="M8.5 20.5h7M12 16.5v4"/>'),
    mixer: stroke('<path d="M6 4v8M6 16v4M12 4v3M12 11v9M18 4v9M18 17v3M4 14h4M10 9h4M16 15h4"/>'),
    lock: stroke('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
    power: stroke('<path d="M12 3.5v8M7 6.5a8 8 0 1 0 10 0"/>'),
    trash: stroke('<path d="M5 7h14M10 11v6M14 11v6M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7"/>'),
    copy: stroke('<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V7A2.5 2.5 0 0 0 13 4.5H7A2.5 2.5 0 0 0 4.5 7v6A2.5 2.5 0 0 0 7 15.5h1.5"/>'),
    rain: stroke('<path d="M7 14a4 4 0 1 1 .8-7.9A5 5 0 0 1 17.3 8 3 3 0 0 1 17 14zM8 17l-1 3M12.5 17l-1 3M17 17l-1 3"/>'),
    waves: stroke('<path d="M2.5 8c2.4-2 4-2 6.3 0s4 2 6.4 0 4-2 6.3 0M2.5 13c2.4-2 4-2 6.3 0s4 2 6.4 0 4-2 6.3 0M2.5 18c2.4-2 4-2 6.3 0s4 2 6.4 0 4-2 6.3 0"/>'),
    wind: stroke('<path d="M3 9h11a2.5 2.5 0 1 0-2.5-2.5M3 13h15.5a2.5 2.5 0 1 1-2.5 2.5M3 17h8a2 2 0 1 1-2 2"/>'),
    flame: stroke('<path d="M12 3c1 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5.3 1.5 1 2.3 1.8 2.5C10 9 10.5 5.5 12 3z"/>'),
    drop: stroke('<path d="M12 3.5S5.5 10.5 5.5 15a6.5 6.5 0 0 0 13 0C18.5 10.5 12 3.5 12 3.5z"/>'),
    up: stroke('<path d="M12 19V5M6 11l6-6 6 6"/>'),
    reset: stroke('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4.5v4h4"/>'),
    skip: stroke('<path d="M6 6l7 6-7 6V6zM17 6v12"/>'),
    image: stroke('<rect x="3" y="4.5" width="18" height="15" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5.5-5.5 3.5 3.5 2.5-2.5L21 18"/>'),
    edit: stroke('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/>'),
    sunrise: stroke('<path d="M4 18h16M7 14a5 5 0 0 1 10 0M12 4v4M9.5 6.5 12 4l2.5 2.5"/>'),
    sunset: stroke('<path d="M4 18h16M7 14a5 5 0 0 1 10 0M12 8V4M9.5 5.5 12 8l2.5-2.5"/>'),
    bolt: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.2 2.6 5.6 13.2c-.4.6 0 1.3.7 1.3H11l-1.3 6.6c-.2.9 1 1.4 1.5.6l7.6-10.6c.4-.6 0-1.3-.7-1.3H13.4l1.3-6.6c.2-.9-1-1.4-1.5-.6z"/></svg>',
  };

  function deviceIcon(name = '') {
    const n = name.toLowerCase();
    if (/buds|airpods|pods|earbud|wf-|freebuds|galaxy buds|pixel buds|tws/.test(n)) return UI.earbuds;
    if (/head|wh-|bose|jbl|sony|beats|sennheiser|arctis|hyperx|cloud|audio|hands-free|qc\d/.test(n)) return UI.headphones;
    if (/mouse|mx master|mx anywhere|mx ergo|deathadder|viper|g\d{3}|pebble|trackball/.test(n)) return UI.mouse;
    if (/key|kbd|mx keys|k\d{3}|craft/.test(n)) return UI.keyboard;
    if (/controller|xbox|dualsense|dualshock|wireless controller|gamepad|joy-con|pro controller|8bitdo/.test(n)) return UI.gamepad;
    if (/phone|iphone|galaxy s|pixel \d/.test(n)) return UI.phone;
    if (/watch|band|fit/.test(n)) return UI.watch;
    if (/speaker|soundlink|boom|charge|flip|sonos/.test(n)) return UI.speaker;
    if (/this pc|laptop/.test(n)) return UI.laptop;
    return UI.bluetooth;
  }

  // ------------------------------------------------------------------ weather art
  let uid = 0;

  function defs(id) {
    return `<defs>
      <radialGradient id="sun${id}" cx="40%" cy="35%" r="70%">
        <stop offset="0" stop-color="#FFF3B0"/><stop offset=".55" stop-color="#FFD045"/><stop offset="1" stop-color="#FF9F2E"/>
      </radialGradient>
      <radialGradient id="glow${id}" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="#FFC94A" stop-opacity=".55"/><stop offset="1" stop-color="#FFC94A" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="cloud${id}" x1="0" y1="14" x2="0" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D6DCE8"/>
      </linearGradient>
      <linearGradient id="dark${id}" x1="0" y1="14" x2="0" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#C3CAD8"/><stop offset="1" stop-color="#8A93A6"/>
      </linearGradient>
      <linearGradient id="moon${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FFFDF2"/><stop offset="1" stop-color="#D9D3F2"/>
      </linearGradient>
      <filter id="sh${id}" x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" flood-color="#000" flood-opacity=".28"/>
      </filter>
    </defs>`;
  }

  const sun = (id, t = '') => `<g transform="${t}">
      <circle cx="32" cy="32" r="22" fill="url(#glow${id})"/>
      <circle cx="32" cy="32" r="13" fill="url(#sun${id})" filter="url(#sh${id})"/></g>`;
  const moon = (id, t = '') => `<g transform="${t}" filter="url(#sh${id})">
      <path d="M36 15.5a16 16 0 1 0 13.2 24.7A13.5 13.5 0 0 1 36 15.5z" fill="url(#moon${id})"/></g>`;
  const cloud = (id, t = '', fill = 'cloud') => `<g transform="${t}" fill="url(#${fill}${id})" filter="url(#sh${id})">
      <circle cx="24" cy="33" r="10"/><circle cx="35" cy="27.5" r="13"/><circle cx="45.5" cy="35" r="8.5"/>
      <rect x="14" y="33" width="40" height="12.5" rx="6.25"/></g>`;
  const rain = (n = 3, color = '#6FB8FF') => [[24, 50], [33, 51], [42, 50]].slice(0, n)
    .map(([x, y]) => `<path d="M${x} ${y}l-2.5 7" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`).join('');
  const snow = () => [[24, 52], [33, 55], [42, 52], [28.5, 59], [37.5, 59]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3" fill="#fff"/>`).join('');
  const bolt = id => `<path d="M33 45l-6.5 9.5h5.5L29 63l9.5-11.5h-5.5L36 45z" fill="#FFD24A" filter="url(#sh${id})"/>`;
  const fog = () => [[14, 49, 36], [20, 55, 32], [12, 61, 28]]
    .map(([x, y, w]) => `<path d="M${x} ${y}h${w}" stroke="rgba(255,255,255,.75)" stroke-width="3" stroke-linecap="round"/>`).join('');

  function weatherKind(code) {
    if (code === 0) return 'clear';
    if (code === 1) return 'mostly-clear';
    if (code === 2) return 'partly';
    if (code === 3) return 'overcast';
    if (code === 45 || code === 48) return 'fog';
    if (code >= 51 && code <= 57) return 'drizzle';
    if (code >= 61 && code <= 67) return code >= 65 ? 'heavy-rain' : 'rain';
    if (code >= 71 && code <= 77) return 'snow';
    if (code >= 80 && code <= 82) return 'showers';
    if (code >= 85 && code <= 86) return 'snow';
    if (code >= 95) return 'thunder';
    return 'partly';
  }

  const CONDITIONS = {
    0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Foggy', 48: 'Icy fog',
    51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle',
    61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain',
    71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains',
    80: 'Light showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers', 86: 'Snow showers',
    95: 'Thunderstorm', 96: 'Thunder & hail', 99: 'Thunder & hail',
  };

  function weatherIcon(code, isDay = true) {
    const id = ++uid;
    const kind = weatherKind(code);
    const orb = isDay ? sun : moon;
    let body;
    switch (kind) {
      case 'clear': body = isDay ? sun(id, 'translate(0 0)') : moon(id, 'translate(-2 0)'); break;
      case 'mostly-clear': body = orb(id, 'translate(-6 -6)') + cloud(id, 'translate(10 12) scale(.62)'); break;
      case 'partly': body = orb(id, 'translate(-9 -9) scale(1)') + cloud(id, 'translate(3 6) scale(.86)'); break;
      case 'overcast': body = cloud(id, 'translate(-6 -8) scale(.85)', 'dark') + cloud(id, 'translate(4 2) scale(.9)'); break;
      case 'fog': body = cloud(id, 'translate(0 -8)') + fog(); break;
      case 'drizzle': body = cloud(id, 'translate(0 -6)') + rain(2, '#8CC8FF'); break;
      case 'rain': body = cloud(id, 'translate(0 -6)') + rain(3); break;
      case 'heavy-rain': body = cloud(id, 'translate(0 -6)', 'dark') + rain(3, '#4FA3FF'); break;
      case 'showers': body = orb(id, 'translate(-10 -12) scale(.9)') + cloud(id, 'translate(0 -6)') + rain(3); break;
      case 'snow': body = cloud(id, 'translate(0 -8)') + snow(); break;
      case 'thunder': body = cloud(id, 'translate(0 -10)', 'dark') + bolt(id); break;
      default: body = cloud(id);
    }
    return `<svg viewBox="0 0 64 64" overflow="visible">${defs(id)}${body}</svg>`;
  }

  window.Icons = { UI, deviceIcon, weatherIcon, weatherKind, condition: c => CONDITIONS[c] || '—' };
})();
