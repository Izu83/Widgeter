// Widget types and themes, shared by the main process (require) and renderers (<script>).
(function (root) {
  const SMALL = 210;
  const GAP = 16;
  const WIDE = SMALL * 2 + GAP;

  const CATEGORIES = [
    { id: 'time', name: 'Time & date' },
    { id: 'weather', name: 'Weather & sky' },
    { id: 'personal', name: 'Personal' },
    { id: 'system', name: 'Music, controls & system' },
  ];

  // editable: the widget has settings in the "Edit…" window
  const WIDGETS = {
    'clock-cal':     { cat: 'time', name: 'Clock & calendar', desc: 'Big time, date and the next few weeks', w: WIDE, h: SMALL, data: [] },
    'clock':         { cat: 'time', name: 'Clock', desc: 'Just the time, nice and big', w: SMALL, h: SMALL, data: [] },
    'analog':        { cat: 'time', name: 'Analog clock', desc: 'Smooth sweeping hands', w: SMALL, h: SMALL, data: [] },
    'date':          { cat: 'time', name: 'Date', desc: 'Today, tear-off calendar style', w: SMALL, h: SMALL, data: [] },
    'calendar':      { cat: 'time', name: 'Month', desc: 'The whole month at a glance', w: SMALL, h: SMALL, data: [] },
    'world':         { cat: 'time', name: 'World clocks', desc: 'Three cities, side by side', w: WIDE, h: SMALL, data: [], editable: true },
    'countdown':     { cat: 'time', name: 'Countdown', desc: 'Days until something good', w: SMALL, h: SMALL, data: [], editable: true },
    'progress':      { cat: 'time', name: 'Progress', desc: 'How much of the day and year is gone', w: SMALL, h: SMALL, data: [] },
    'wordclock':     { cat: 'time', name: 'Word clock', desc: 'The time, spelled out in letters', w: SMALL, h: SMALL, data: [] },
    'year':          { cat: 'time', name: 'Year in dots', desc: 'Every day of the year, one dot each', w: WIDE, h: SMALL, data: [] },

    'weather':       { cat: 'weather', name: 'Weather', desc: 'Now, plus daily or hourly forecast', w: WIDE, h: SMALL, data: ['weather'] },
    'weather-small': { cat: 'weather', name: 'Weather mini', desc: 'Current conditions at a glance', w: SMALL, h: SMALL, data: ['weather'] },
    'sun':           { cat: 'weather', name: 'Sun & moon', desc: 'Sunrise, sunset and tonight’s moon', w: SMALL, h: SMALL, data: ['weather'] },
    'temps':         { cat: 'weather', name: 'Next 24 hours', desc: 'Temperature curve and chance of rain', w: WIDE, h: SMALL, data: ['weather'] },
    'air':           { cat: 'weather', name: 'Air & UV', desc: 'Air quality and today’s UV index', w: SMALL, h: SMALL, data: ['weather'] },

    'note':          { cat: 'personal', name: 'Sticky note', desc: 'A little note to yourself', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'honey' },
    'photo':         { cat: 'personal', name: 'Photo', desc: 'A picture you love', w: SMALL, h: SMALL, data: [], editable: true },
    'photo-wide':    { cat: 'personal', name: 'Photo (wide)', desc: 'A bigger picture you love', w: WIDE, h: SMALL, data: [], editable: true },
    'quote':         { cat: 'personal', name: 'Daily words', desc: 'A gentle thought, new every day', w: WIDE, h: SMALL, data: [] },
    'focus':         { cat: 'personal', name: 'Focus timer', desc: 'Pomodoro with soft breaks', w: SMALL, h: SMALL, data: [], editable: true },
    'todo':          { cat: 'personal', name: 'To-do', desc: 'A short list you can tick off', w: SMALL, h: SMALL, data: [], editable: true },
    'water':         { cat: 'personal', name: 'Hydration', desc: 'Count your glasses of water', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'lagoon' },
    'breathe':       { cat: 'personal', name: 'Breathe', desc: 'A calm breathing guide', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'dusk' },
    'shortcuts':     { cat: 'personal', name: 'App shortcuts', desc: 'Four apps, one click away', w: SMALL, h: SMALL, data: [], editable: true },
    'shortcuts-wide':{ cat: 'personal', name: 'App shortcuts (wide)', desc: 'Eight apps, so your desktop can stay icon-free', w: WIDE, h: SMALL, data: [], editable: true },

    'media':         { cat: 'system', name: 'Now playing', desc: 'Spotify, browsers, any app that plays', w: WIDE, h: SMALL, data: ['media'], defaultTheme: 'auto' },
    'system':        { cat: 'system', name: 'System', desc: 'CPU, memory, GPU and disk', w: SMALL, h: SMALL, data: ['system'] },
    'network':       { cat: 'system', name: 'Network', desc: 'Live download and upload speed', w: SMALL, h: SMALL, data: ['network'] },
    'devices':       { cat: 'system', name: 'Batteries', desc: 'Bluetooth headphones, mice, keyboards', w: SMALL, h: SMALL, data: ['devices'] },
    'brightness':    { cat: 'system', name: 'Brightness', desc: 'A slider for each of your monitors', w: SMALL, h: SMALL, data: ['brightness'] },
    'volume':        { cat: 'system', name: 'Volume', desc: 'Master volume and mute', w: SMALL, h: SMALL, data: ['audio'] },
    'storage':       { cat: 'system', name: 'Storage', desc: 'How full each drive is', w: SMALL, h: SMALL, data: ['system'] },
  };

  const THEMES = [
    { id: 'midnight', name: 'Midnight', base: '#0b0c10', blobs: ['#2b2e38', '#1a1c22', '#3a3d48'], silk: 0.22 },
    { id: 'lagoon',   name: 'Lagoon',   base: '#05282d', blobs: ['#0f7680', '#0a4652', '#2aa39b'], silk: 0.16 },
    { id: 'dusk',     name: 'Dusk',     base: '#10163a', blobs: ['#2c3c96', '#5a48b8', '#1b2766'], silk: 0.16 },
    { id: 'amethyst', name: 'Amethyst', base: '#22093a', blobs: ['#6a2a92', '#a54cc6', '#3a1460'], silk: 0.16 },
    { id: 'ember',    name: 'Ember',    base: '#24100a', blobs: ['#9c401c', '#d27a2a', '#4f1e10'], silk: 0.14 },
    { id: 'honey',    name: 'Honey',    base: '#261a06', blobs: ['#a8741a', '#d9a83c', '#5a3c0e'], silk: 0.14 },
    { id: 'moss',     name: 'Moss',     base: '#0c1c14', blobs: ['#2c6447', '#6f9a52', '#163a2a'], silk: 0.14 },
    { id: 'sakura',   name: 'Sakura',   base: '#2c1020', blobs: ['#b4517e', '#e79ab8', '#5a1e3e'], silk: 0.16 },
    { id: 'clear',    name: 'Clear glass', base: 'rgba(28,30,38,0.30)', blobs: [], silk: 0.10, clear: true },
    { id: 'auto',     name: 'From artwork', base: '#101216', blobs: ['#3a3d48', '#24262e', '#4a4d58'], silk: 0.14, mediaOnly: true },
  ];

  const MARGIN = 14; // transparent space around each card inside its window, for the shadow

  const api = { WIDGETS, THEMES, CATEGORIES, MARGIN, GAP, SMALL, WIDE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CATALOG = api;
})(typeof window !== 'undefined' ? window : globalThis);
