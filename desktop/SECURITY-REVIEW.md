# Security review: Spotter desktop engine

Reviewed 2026-12-16 from the code in `desktop/app`. Line numbers are for this
revision. Spotter moves the person's mouse and keyboard, so the review covers
every place where the app reaches the network, starts a program, writes a file
or accepts a message.

## Fixed in this pass

- **Only the bar may call the engine.** Overlay and the review window load the
  same preload, which exposes `window.sky`. Every `ipcMain` handler now checks
  `event.sender` against the bar: `fromBar` at `app/main.js:194`, applied in
  `setupHandler` (`app/main.js:154`) and to `settings`, `voice`, `result`,
  `audio`, `warm`, `command`, `stop` and `hide`. Before, the overlay could have
  sent commands or read settings.
- **No update download or install.** The updater (`app/updates.js`) only reads
  `api.github.com/repos/ergini/spotter/releases/latest` and opens a release page
  built from the version alone. `electron-updater` is removed from
  `package.json` and the lockfile.
- **Input in "show" mode is refused at the driver boundary.** `app/controls/gate.js`
  wraps the driver's `move`, `click`, `scroll`, `press`, `type` and `paste`.
  `app/controls/guard.js` also refuses the accessibility press in "show" mode.
- **The guide HTML escapes everything** and emits no script (`app/guide.js`).

## Network calls (all from the main process)

| Where | What | Notes |
|---|---|---|
| `app/updates.js:31` | `GET api.github.com/.../releases/latest` | `redirect: "error"`, 12 s timeout, no secrets sent. The only update traffic. |
| `app/vercel.js:7` | `GET ai-gateway.vercel.sh/.../models` | Key sent by the user's choice. |
| `app/deepseek.js:6` | `GET api.deepseek.com/.../models` | Same. |
| `app/openrouter.js:5` | `GET openrouter.ai/api/v1/models` | Public list. |
| `app/trustedrouter.js:7` | `GET api.trustedrouter.com/.../models` | Same. |
| `app/local-services.js:12` | `http://127.0.0.1:<port>` | Loopback only; ports can be overridden by `SPOTTER_*_PORT`. |
| `app/realtime.js:67` | `wss://api.openai.com/v1/realtime` | The provider the person picked. |
| `app/gemini-wire.js:17` | `wss://generativelanguage.googleapis.com/...` | **Open:** the Google key goes in the URL query (`?key=`). It can end up in logs or proxies. Moving it to a header needs a check against Google's protocol, not done here. |
| `app/gemini-wire.js:106` | `wss://openrouter.ai/api/alpha/realtime` | Bearer key in the header. |
| `app/codex.js` | local `codex app-server` over stdio | No network from Spotter itself; the CLI talks to OpenAI. |
| `app/controls/map.js`, `app/gnome.js` | none | Local only. |

Custom gateways pass `normalizeBaseUrl` (`app/gateway-url.js`): https, or http
on loopback only, no credentials, no query. Nothing is sent anywhere else. There
is no telemetry or analytics code.

## Child processes

| Where | Program | Arguments |
|---|---|---|
| `app/main.js:~690` | `/usr/bin/open -a <name>` (mac) | Name from the fixed `programs` table, no shell. |
| `app/main.js:~698` | `spawn(<.exe>)` (Windows) | Fixed table entries only. |
| `app/windows-apps.js` | `spawn` of a Windows app found by known paths | Fixed table. |
| `app/controls/windows.js:282` | `powershell.exe -Command <script>` | `script` is a constant (`windows.js:9`); `shell: false`; env limited to system folders. |
| `app/controls/linux.js:11,103` | `execFile` / `spawn` of the window and app list | Fixed names from the table. |
| `app/linux.js:132-227` | `hyprctl`, `wlrctl`, `xdotool`, `wtype`, `grim` | Argument arrays, no shell. The Hyprland `dispatch` string at `linux.js:174` interpolates only validated numbers. |
| `app/wayland.js:36-123` | `niri`, `swaymsg`, `wl-copy`, `grim` | Argument arrays. |
| `app/gnome.js:108` | `/usr/bin/python3 -I gnome-portal.py` | `-I` isolated mode, no shell. |
| `app/codex.js:49` | `codex app-server --stdio` | **Open:** the CLI is found through `~/.local/bin`, the standalone folder and then every `PATH` entry (`codex.js:13-27`). Whatever `codex` is first on the person's PATH runs. This is how Opensky worked, and it is the person's own machine. |
| `app/headless/*.js` | `xdotool`, `hyprctl`, `open` | Argument arrays. The headless CLI is not the desktop app. |

No `exec` with a shell string is used by the engine.

## Files written

| Where | What | Mode |
|---|---|---|
| `app/main.js:~1212,~1529` | `preferences.json` (settings, encrypted keys) | 0600 when created. An existing file keeps its mode. |
| `app/main.js:1675` | GNOME portal session token | 0600 |
| `app/workflows.js:96` | saved workflows, written to a temp name then renamed | 0600, `wx` |
| `app/login.js:147-148` | autostart entry, only if it carries Spotter's own marker (`X-Spotter-Managed`) | default |
| `app/main.js:945` | screen recording, WebM, into the Videos folder | default |
| `app/main.js:1592` | guide HTML, to the path the person picks in the save dialog | 0644 |
| `app/headless/capture.js:250` | temporary capture folder, removed afterwards | `mkdtemp` |

Keys are stored only through `safeStorage` in the main process. The bar never
receives them (`app/preload.js` allowlists channels by name).

## IPC surface

- `app/preload.js` exposes `window.sky` with two allowlists, `send` and `invoke`,
  plus `on` for `ui`, `mark` and `clear`. Added in this pass: `next`, `skip`,
  `dropGuide`, `mode`, `copyTyped`, `saveGuide`, `openGuide`.
- `app/controls/review.js` and `review-preload.js` keep Opensky's own channels
  (`opensky:review`, `opensky:painted`). Both check `event.senderFrame` against
  the review panel's main frame.
- `main.js` display-capture handler accepts only the bar's main frame (`main.js:~1691`).

## Other notes

- `shell.openExternal` is called only with constants or URLs built from the
  origin check in `main.js:118-119` (ChatGPT sign-in).
- `app/main.js:~1181` `settings()` returns no key material.
- `app/controls/map.js:14-20` removes control names that look like secrets before
  they reach a model.
- Password fields are excluded from the accessibility snapshot on mac and Windows
  (`mac.js:242`, `windows.js:82,104`). The engine has no focus query, so it cannot
  yet tell whether typing goes into a password field. In "do" mode typing always
  asks (see `app/controls/dial.js`).
