# Publishing Widgeter

Everything below is free except code signing, which is optional.

## What a build makes

`npm run dist` writes two files to `dist\`:

| File | For |
| --- | --- |
| `Widgeter-Setup-1.0.0.exe` | The installer. Lets people pick "just me" or "everyone" and the folder, adds a Start menu entry, starts Widgeter when it finishes, and updates itself later. Its uninstaller takes Widgeter out of startup and asks before deleting the user's widgets, photos and settings. |
| `Widgeter-Portable-1.0.0.exe` | One file, nothing installed. Doesn't update itself. |

The installer's pictures come from `npm run art` (`build\installerSidebar.bmp`, `uninstallerSidebar.bmp`, `installerHeader.bmp`), the icon from `npm run icons` (`build\icon.ico`), and the licence page from `LICENSE.txt`.

## 1. Put the code on GitHub

The repository is https://github.com/Izu83/Widgeter. To set up a fresh copy:

```powershell
git add .
git commit -m "Widgeter 1.0.0"
git branch -M main
git remote add origin https://github.com/Izu83/Widgeter.git
git push -u origin main
```

## 2. Turn on automatic updates

The `build` section of `package.json` names the repository, so the installed app knows where to look for new versions:

```json
"publish": [{ "provider": "github", "owner": "Izu83", "repo": "Widgeter" }]
```

Without this the app still works; Settings → About just says updates aren't set up.

## 3. Release a version

1. Create a GitHub token with permission to write releases (github.com → Settings → Developer settings → Fine-grained tokens → this repository → Contents: read and write).
2. In PowerShell:

   ```powershell
   $env:GH_TOKEN = "the token"
   npm run release
   ```

   This builds both files and uploads them, with `latest.yml` (which the updater reads), to a **draft** release on GitHub.
3. On GitHub, open Releases, write a few lines about what changed, and press **Publish release**.

For the next version, raise `"version"` in `package.json` (1.0.1, 1.1.0, …) and repeat step 3. Installed copies download it in the background, show a "Widgeter update ready" notification, and switch to it the next time Widgeter starts (or straight away from the tray menu).

## 4. Put the download site online

The site lives in `docs\` and shows the app's real widgets running live. Refresh it after changing widgets or the version:

```powershell
npm run site
```

Commit and push, then on GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/docs` → Save**. A minute later it's at `https://izu83.github.io/Widgeter/`.

The download buttons work out the repository from that address and fetch the latest release's files, version and sizes from GitHub, so nothing needs editing per release. If the repository moves, change `<meta name="widgeter-repo">` in `docs\index.html`.

To preview it locally: `node scripts/serve.js`, then open http://127.0.0.1:5178/docs/index.html.

## 5. The "Windows protected your PC" warning

Windows SmartScreen warns about downloads that aren't code-signed, and about new files few people have run yet. People can still click **More info → Run anyway** (the site explains this). Ways to make it go away:

- **SignPath Foundation**: free code signing for open-source projects that qualify. Apply on their site.
- **Azure Artifact Signing** (previously Trusted Signing): Microsoft's signing service, a small monthly fee. Check whether it's available to individuals in your country. electron-builder supports it through `win.azureSignOptions`.
- **A code-signing certificate** from a certificate authority: works everywhere, but costs a yearly fee.

Signing is set up in `package.json` → `build.win`; electron-builder then signs the app, the installer and the uninstaller on every build.

## 6. Optional: winget

Once a release is public, people could install it with `winget install Widgeter` if you submit it to the winget catalog. Microsoft's `wingetcreate new <installer URL>` tool walks you through it and opens the pull request to `microsoft/winget-pkgs`.

## Good to know

- **Weather** comes from Open-Meteo's free API, which is for non-commercial use and asks for credit. Both are covered (Settings → About and the site's footer). If Widgeter ever earns money, look at their paid plans.
- **Logs** are in `%APPDATA%\Widgeter\logs\widgeter.log` (Settings → About → Logs). Ask people to attach it when they report a problem.
- `dist\`, `out\` and `release\` are build output and stay out of git. `docs\app\` is a copy of the widget renderer that `npm run site` keeps in step with `src\`.
