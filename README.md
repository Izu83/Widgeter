# Widgeter

Cozy, glassy desktop widgets for Windows. Free, no account, no subscription.

## Widgets

| Widget | What it shows |
| --- | --- |
| Clock & calendar | Big time, date, week number, the next three weeks |
| Clock / Analog clock / Date / Month | Small time and date widgets |
| World clocks | Three time zones side by side (editable) |
| Countdown | Days until a date you pick, with quick picks for New Year, Christmas, the weekend… |
| Progress | How much of the day, week, month and year has passed |
| Word clock | The time spelled out in a grid of letters |
| Year in dots | Every day of the year as a dot, today highlighted |
| Weather / Weather mini | Current weather plus a 6-day or 6-hour forecast ([Open-Meteo](https://open-meteo.com), no API key) |
| Sun & moon | Sunrise, sunset, daylight left and tonight’s moon phase |
| Next 24 hours | Temperature curve with chance of rain |
| Air & UV | European air-quality index, UV index and PM2.5 |
| Sticky note | A handwritten-style note (double-click to edit) |
| Photo / Photo (wide) | A picture of your choice |
| Daily words | A gentle thought that changes every day |
| Focus timer | Pomodoro timer with breaks, a soft chime and a notification |
| To-do | A short checklist; click to tick off |
| Hydration | Count glasses of water toward a daily goal |
| Breathe | Guided breathing (calm, box or 4-7-8) |
| App shortcuts (small / wide) | 4 or 8 apps one click away, so the desktop can stay icon-free |
| Now playing | Whatever Windows sees playing (Spotify, browsers, Media Player…), with controls; can tint itself from the album art |
| System | CPU, memory, GPU temperature (NVIDIA) and disk |
| Network | Live download/upload speed with a small graph |
| Batteries | Bluetooth devices that report battery to Windows, plus the laptop battery |
| Brightness | A slider per monitor. Monitors with DDC/CI get their real backlight changed; others are dimmed with a click-through dark layer |
| Volume | Master volume and mute for the default speakers |
| Storage | Free space on each drive |

Every widget comes in 9 themes (Midnight, Lagoon, Dusk, Amethyst, Ember, Honey, Moss, Sakura, Clear glass) and 4 sizes (Tiny, Small, Normal, Large). Right-click → Size changes one widget; Settings → Widget size changes them all.

## Using it

- **Drag** a widget to move it. It snaps to the screen edges and to other widgets.
- **Right-click** a widget for its theme, options, or to remove it.
- The **tray icon** opens the manager (add widgets, set your weather city, 12/24h, size, lock positions, start with Windows).
- Widgets stay on the desktop: they sit behind your apps and stay put when you press Win+D.

## Develop

```powershell
npm install
npm start            # run from source
npm run dist         # build dist\Widgeter-Setup-x.y.z.exe (installer) and dist\Widgeter-Portable-x.y.z.exe
npm run icons        # regenerate assets\icon.png, tray icons and build\icon.ico
npm run art          # regenerate the installer's sidebar and header pictures (build\*.bmp)
npm run site         # refresh the download site in docs\ from the app (widgets, version, sizes)
node scripts/serve.js  # preview in a browser: /src/renderer/manager.html, /docs/index.html
```

Publishing (GitHub Releases, the download site on GitHub Pages, automatic updates, code signing): see [PUBLISHING.md](PUBLISHING.md).

Layout:

- `src/main/` – Electron main process: widget windows, tray, drag/snap, desktop pinning (`desktop.js`, via koffi → user32)
- `src/main/services/` – data: `media.ps1` (Windows media session API), `devices.ps1` (Bluetooth battery), system stats, weather
- `src/renderer/` – widget shell (`widget.*`), widget designs (`widgets.js`), icons, and the manager window
- `src/shared/catalog.js` – widget types, sizes and themes

Settings and layout are saved in `%APPDATA%\Widgeter\config.json`.
