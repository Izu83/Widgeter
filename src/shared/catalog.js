// Widget types and themes, shared by the main process (require) and renderers (<script>).
(function (root) {
  const SMALL = 210;
  const GAP = 16;
  const WIDE = SMALL * 2 + GAP;

  const CATEGORIES = [
    { id: 'time', name: 'Time & date' },
    { id: 'weather', name: 'Weather & sky' },
    { id: 'personal', name: 'Personal' },
    { id: 'cozy', name: 'Cozy & fun' },
    { id: 'system', name: 'Music, controls & system', tab: 'System' },
  ];

  // editable: the widget has settings in the "Edit…" window
  const WIDGETS = {
    'clock-cal':     { cat: 'time', name: 'Clock & calendar', desc: 'Big time, date and the next few weeks', w: WIDE, h: SMALL, data: [] },
    'clock':         { cat: 'time', name: 'Clock', desc: 'Just the time, nice and big', w: SMALL, h: SMALL, data: [] },
    'analog':        { cat: 'time', name: 'Analog clock', desc: 'Smooth sweeping hands', w: SMALL, h: SMALL, data: [] },
    'flip':          { cat: 'time', name: 'Flip clock', desc: 'Digits that fold over every minute', w: WIDE, h: SMALL, data: [] },
    'rings':         { cat: 'time', name: 'Time rings', desc: 'Hours, minutes and seconds as rings', w: SMALL, h: SMALL, data: [], defaultTheme: 'aurora' },
    'binary':        { cat: 'time', name: 'Binary clock', desc: 'The time in lights, for the curious', w: SMALL, h: SMALL, data: [] },
    'daydial':       { cat: 'time', name: '24-hour dial', desc: 'Where you are between night and day', w: SMALL, h: SMALL, data: ['weather'], defaultTheme: 'dusk' },
    'wordclock':     { cat: 'time', name: 'Word clock', desc: 'The time, spelled out in letters', w: SMALL, h: SMALL, data: [] },
    'world':         { cat: 'time', name: 'World clocks', desc: 'Three cities, side by side', w: WIDE, h: SMALL, data: [], editable: true },
    'date':          { cat: 'time', name: 'Date', desc: 'Today, tear-off calendar style', w: SMALL, h: SMALL, data: [] },
    'week':          { cat: 'time', name: 'This week', desc: 'Seven days in a row, today lit up', w: WIDE, h: SMALL, data: [] },
    'calendar':      { cat: 'time', name: 'Month', desc: 'The whole month at a glance', w: SMALL, h: SMALL, data: [] },
    'year':          { cat: 'time', name: 'Year in dots', desc: 'Every day of the year, one dot each', w: WIDE, h: SMALL, data: [] },
    'countdown':     { cat: 'time', name: 'Countdown', desc: 'Days until something good', w: SMALL, h: SMALL, data: [], editable: true },
    'since':         { cat: 'time', name: 'Days since', desc: 'How long you’ve kept something going', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'moss' },
    'dates':         { cat: 'time', name: 'Birthdays & dates', desc: 'The next ones coming up, every year', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'peach' },
    'progress':      { cat: 'time', name: 'Progress', desc: 'How much of the day and year is gone', w: SMALL, h: SMALL, data: [] },
    'workday':       { cat: 'time', name: 'Workday', desc: 'Time left until you’re done', w: SMALL, h: SMALL, data: [], editable: true },
    'alarm':         { cat: 'time', name: 'Alarm', desc: 'A gentle alarm for the days you pick', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'storm' },
    'timer':         { cat: 'time', name: 'Timer', desc: 'Tea, pasta, laundry', w: SMALL, h: SMALL, data: [], defaultTheme: 'ember' },
    'stopwatch':     { cat: 'time', name: 'Stopwatch', desc: 'With lap times', w: SMALL, h: SMALL, data: [] },

    'weather':       { cat: 'weather', name: 'Weather', desc: 'Now, plus daily or hourly forecast', w: WIDE, h: SMALL, data: ['weather'] },
    'weather-small': { cat: 'weather', name: 'Weather mini', desc: 'Current conditions at a glance', w: SMALL, h: SMALL, data: ['weather'] },
    'forecast':      { cat: 'weather', name: 'Five days', desc: 'Lows and highs as coloured bars', w: SMALL, h: SMALL, data: ['weather'], defaultTheme: 'storm' },
    'temps':         { cat: 'weather', name: 'Next 24 hours', desc: 'Temperature curve and chance of rain', w: WIDE, h: SMALL, data: ['weather'] },
    'rain':          { cat: 'weather', name: 'Rain', desc: 'Will you need an umbrella?', w: SMALL, h: SMALL, data: ['weather'], defaultTheme: 'lagoon' },
    'wind':          { cat: 'weather', name: 'Wind', desc: 'A compass with speed and gusts', w: SMALL, h: SMALL, data: ['weather'] },
    'comfort':       { cat: 'weather', name: 'Air details', desc: 'Humidity, pressure, clouds, visibility', w: SMALL, h: SMALL, data: ['weather'] },
    'wear':          { cat: 'weather', name: 'What to wear', desc: 'Dress for today’s weather', w: SMALL, h: SMALL, data: ['weather'], defaultTheme: 'peach' },
    'sun':           { cat: 'weather', name: 'Sun & moon', desc: 'Sunrise, sunset and tonight’s moon', w: SMALL, h: SMALL, data: ['weather'] },
    'moon':          { cat: 'weather', name: 'Moon', desc: 'Tonight’s phase and the next full moon', w: SMALL, h: SMALL, data: [], defaultTheme: 'dusk' },
    'air':           { cat: 'weather', name: 'Air & UV', desc: 'Air quality and today’s UV index', w: SMALL, h: SMALL, data: ['weather'] },

    'note':          { cat: 'personal', name: 'Sticky note', desc: 'A little note to yourself', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'honey' },
    'note-wide':     { cat: 'personal', name: 'Sticky note (wide)', desc: 'More room for longer thoughts', w: WIDE, h: SMALL, data: [], editable: true, defaultTheme: 'honey' },
    'todo':          { cat: 'personal', name: 'To-do', desc: 'A short list you can tick off', w: SMALL, h: SMALL, data: [], editable: true },
    'agenda':        { cat: 'personal', name: 'Daily plan', desc: 'Your day by the hour, with reminders', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'storm' },
    'habits':        { cat: 'personal', name: 'Habits', desc: 'Tick today, see the whole week', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'moss' },
    'goal':          { cat: 'personal', name: 'Goal', desc: 'Savings, pages, kilometres: fill the ring', w: SMALL, h: SMALL, data: [], editable: true },
    'counter':       { cat: 'personal', name: 'Counter', desc: 'Count anything, one tap at a time', w: SMALL, h: SMALL, data: [], editable: true },
    'mood':          { cat: 'personal', name: 'Mood', desc: 'How today feels, and the last two weeks', w: SMALL, h: SMALL, data: [], defaultTheme: 'sakura' },
    'focus':         { cat: 'personal', name: 'Focus timer', desc: 'Pomodoro with soft breaks', w: SMALL, h: SMALL, data: [], editable: true },
    'eyes':          { cat: 'personal', name: 'Eye breaks', desc: 'A nudge to look away from the screen', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'moss' },
    'water':         { cat: 'personal', name: 'Hydration', desc: 'Count your glasses of water', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'lagoon' },
    'breathe':       { cat: 'personal', name: 'Breathe', desc: 'A calm breathing guide', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'dusk' },
    'photo':         { cat: 'personal', name: 'Photo', desc: 'A picture you love', w: SMALL, h: SMALL, data: [], editable: true },
    'photo-wide':    { cat: 'personal', name: 'Photo (wide)', desc: 'A bigger picture you love', w: WIDE, h: SMALL, data: [], editable: true },
    'slideshow':     { cat: 'personal', name: 'Slideshow', desc: 'Pictures from a folder, one after another', w: WIDE, h: SMALL, data: [], editable: true },
    'quote':         { cat: 'personal', name: 'Daily words', desc: 'A gentle thought, new every day', w: WIDE, h: SMALL, data: [] },
    'word':          { cat: 'personal', name: 'Word of the day', desc: 'A lovely word and what it means', w: SMALL, h: SMALL, data: [], defaultTheme: 'cocoa' },
    'shortcuts':     { cat: 'personal', name: 'App shortcuts', desc: 'Four apps, one click away', w: SMALL, h: SMALL, data: [], editable: true },
    'shortcuts-wide':{ cat: 'personal', name: 'App shortcuts (wide)', desc: 'Eight apps, so your desktop can stay icon-free', w: WIDE, h: SMALL, data: [], editable: true },
    'links':         { cat: 'personal', name: 'Web links', desc: 'Six favourite sites', w: SMALL, h: SMALL, data: [], editable: true },
    'calc':          { cat: 'personal', name: 'Calculator', desc: 'Quick sums without opening an app', w: SMALL, h: SMALL, data: [] },
    'currency':      { cat: 'personal', name: 'Currencies', desc: 'Daily exchange rates for three currencies', w: SMALL, h: SMALL, data: ['rates'], editable: true },

    'pet':           { cat: 'cozy', name: 'Desk cat', desc: 'Naps at night, likes to be petted', w: SMALL, h: SMALL, data: [], editable: true, defaultTheme: 'peach' },
    'plant':         { cat: 'cozy', name: 'Little plant', desc: 'Water it every day and watch it grow', w: SMALL, h: SMALL, data: [], defaultTheme: 'moss' },
    'fire':          { cat: 'cozy', name: 'Fireplace', desc: 'A warm fire for cold evenings', w: SMALL, h: SMALL, data: [], defaultTheme: 'cocoa' },
    'aquarium':      { cat: 'cozy', name: 'Aquarium', desc: 'Tap the glass to feed the fish', w: WIDE, h: SMALL, data: [], defaultTheme: 'lagoon' },
    'snowglobe':     { cat: 'cozy', name: 'Snow globe', desc: 'Click to shake it', w: SMALL, h: SMALL, data: [], defaultTheme: 'storm' },
    'sounds':        { cat: 'cozy', name: 'Cozy sounds', desc: 'Rain, waves, wind and fire to mix', w: SMALL, h: SMALL, data: [], defaultTheme: 'dusk' },
    'dice':          { cat: 'cozy', name: 'Dice & coin', desc: 'Roll one, roll two, or flip a coin', w: SMALL, h: SMALL, data: [], defaultTheme: 'cherry' },
    'decide':        { cat: 'cozy', name: 'Decision wheel', desc: 'Can’t choose? Give it a spin', w: SMALL, h: SMALL, data: [], editable: true },
    'tictactoe':     { cat: 'cozy', name: 'Noughts & crosses', desc: 'A quick game against your PC', w: SMALL, h: SMALL, data: [] },
    'memory':        { cat: 'cozy', name: 'Pairs', desc: 'Find the matching pictures', w: SMALL, h: SMALL, data: [], defaultTheme: 'amethyst' },

    'media':         { cat: 'system', name: 'Now playing', desc: 'Spotify, browsers, any app that plays', w: WIDE, h: SMALL, data: ['media'], defaultTheme: 'auto' },
    'volume':        { cat: 'system', name: 'Volume', desc: 'Master volume and mute', w: SMALL, h: SMALL, data: ['audio'] },
    'mic':           { cat: 'system', name: 'Microphone', desc: 'See and switch your mic mute', w: SMALL, h: SMALL, data: ['mic'] },
    'brightness':    { cat: 'system', name: 'Brightness', desc: 'A slider for each of your monitors', w: SMALL, h: SMALL, data: ['brightness'] },
    'awake':         { cat: 'system', name: 'Stay awake', desc: 'Keep the screen on for a while', w: SMALL, h: SMALL, data: ['awake'], defaultTheme: 'cocoa' },
    'quick':         { cat: 'system', name: 'Quick tools', desc: 'Screenshot, files, settings and more', w: SMALL, h: SMALL, data: [] },
    'power':         { cat: 'system', name: 'Power', desc: 'Lock, sleep, restart, shut down', w: SMALL, h: SMALL, data: [], defaultTheme: 'cherry' },
    'clipboard':     { cat: 'system', name: 'Clipboard', desc: 'The last things you copied, one click back', w: WIDE, h: SMALL, data: ['clipboard'] },
    'system':        { cat: 'system', name: 'System', desc: 'CPU, memory, GPU and disk', w: SMALL, h: SMALL, data: ['system'] },
    'perf':          { cat: 'system', name: 'Performance', desc: 'CPU, memory and GPU over time', w: WIDE, h: SMALL, data: ['system'], defaultTheme: 'aurora' },
    'topapps':       { cat: 'system', name: 'Hungry apps', desc: 'What’s using the most memory', w: SMALL, h: SMALL, data: ['topapps'] },
    'network':       { cat: 'system', name: 'Network', desc: 'Live download and upload speed', w: SMALL, h: SMALL, data: ['network'] },
    'ping':          { cat: 'system', name: 'Connection', desc: 'How quickly the internet answers', w: SMALL, h: SMALL, data: ['ping'] },
    'devices':       { cat: 'system', name: 'Batteries', desc: 'Bluetooth headphones, mice, keyboards', w: SMALL, h: SMALL, data: ['devices'] },
    'storage':       { cat: 'system', name: 'Storage', desc: 'How full each drive is', w: SMALL, h: SMALL, data: ['system'] },
    'bin':           { cat: 'system', name: 'Recycle Bin', desc: 'See what’s in it, and empty it', w: SMALL, h: SMALL, data: ['bin'] },
  };

  const THEMES = [
    { id: 'midnight', name: 'Midnight', base: '#0b0c10', blobs: ['#2b2e38', '#1a1c22', '#3a3d48'], silk: 0.22 },
    { id: 'storm',    name: 'Storm',    base: '#10181f', blobs: ['#3a5368', '#263a4a', '#6d8ba0'], silk: 0.18 },
    { id: 'lagoon',   name: 'Lagoon',   base: '#05282d', blobs: ['#0f7680', '#0a4652', '#2aa39b'], silk: 0.16 },
    { id: 'aurora',   name: 'Aurora',   base: '#08142a', blobs: ['#14806a', '#4a3aa8', '#2fbf8a'], silk: 0.18 },
    { id: 'dusk',     name: 'Dusk',     base: '#10163a', blobs: ['#2c3c96', '#5a48b8', '#1b2766'], silk: 0.16 },
    { id: 'amethyst', name: 'Amethyst', base: '#22093a', blobs: ['#6a2a92', '#a54cc6', '#3a1460'], silk: 0.16 },
    { id: 'sakura',   name: 'Sakura',   base: '#2c1020', blobs: ['#b4517e', '#e79ab8', '#5a1e3e'], silk: 0.16 },
    { id: 'cherry',   name: 'Cherry',   base: '#26070e', blobs: ['#98203a', '#c9455a', '#4c0f1e'], silk: 0.14 },
    { id: 'peach',    name: 'Peach',    base: '#2e1612', blobs: ['#c0654e', '#dd9468', '#6a2f34'], silk: 0.14 },
    { id: 'ember',    name: 'Ember',    base: '#24100a', blobs: ['#9c401c', '#d27a2a', '#4f1e10'], silk: 0.14 },
    { id: 'honey',    name: 'Honey',    base: '#261a06', blobs: ['#a8741a', '#d9a83c', '#5a3c0e'], silk: 0.14 },
    { id: 'cocoa',    name: 'Cocoa',    base: '#1a110d', blobs: ['#5e4032', '#85604a', '#33211a'], silk: 0.14 },
    { id: 'moss',     name: 'Moss',     base: '#0c1c14', blobs: ['#2c6447', '#6f9a52', '#163a2a'], silk: 0.14 },
    { id: 'custom',   name: 'Your colour', base: '#0b2327', blobs: ['#2f6b77', '#1f4a53', '#4f95a3'], silk: 0.16, custom: true },
    { id: 'clear',    name: 'Clear glass', base: 'rgba(28,30,38,0.30)', blobs: [], silk: 0.10, clear: true },
    { id: 'auto',     name: 'From artwork', base: '#101216', blobs: ['#3a3d48', '#24262e', '#4a4d58'], silk: 0.14, mediaOnly: true },
  ];

  const MARGIN = 14; // transparent space around each card inside its window, for the shadow

  /** Card colours made from one picked colour. Lightness is held down so white text stays readable. */
  function tint(hex) {
    const m = /^#([0-9a-f]{6})$/i.exec(hex || '');
    const n = m ? parseInt(m[1], 16) : 0x3f7f8c;
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(v => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
    const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const s = !d ? 0 : d / (1 - Math.abs(2 * l - 1));
    const hsl = (sat, light) => {
      const f = k => {
        const t = (k + h * 2) % 12;
        return Math.round(255 * (light - sat * Math.min(light, 1 - light) * Math.max(-1, Math.min(t - 3, 9 - t, 1)))).toString(16).padStart(2, '0');
      };
      return '#' + f(0) + f(8) + f(4);
    };
    const sat = Math.min(s, 0.75), light = Math.min(Math.max(l, 0.2), 0.42);
    return { base: hsl(sat, light * 0.28), blobs: [hsl(sat, light), hsl(sat, light * 0.65), hsl(sat, light * 1.25)] };
  }

  const api = { tint, WIDGETS, THEMES, CATEGORIES, MARGIN, GAP, SMALL, WIDE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CATALOG = api;
})(typeof window !== 'undefined' ? window : globalThis);
