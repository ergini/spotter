# Third-party notices

Spotter is MIT licensed (see [LICENSE](LICENSE)). It includes the parts below.
Each one keeps its own licence, and its copyright notice stays with it.

## Engine: Opensky

- **Opensky** by Saad Kamal and contributors. MIT. The engine under Spotter
  (main process, controls, speech, providers). Its licence is in
  `desktop/LICENSE-OPENSKY`, and it ships with the app.

## Desktop app (bundled in the packages)

| Part | Used for | Licence |
| --- | --- | --- |
| Electron (and Chromium, Node.js) | The app shell | MIT, plus the notices in the Electron distribution |
| koffi | Native calls to the operating system | MIT |
| ws | WebSocket client for speech and realtime providers | MIT |
| tesseract-wasm | Text recognition on the screen | BSD-2-Clause |
| @tesseract.js-data/eng | English recognition data for tesseract-wasm | MIT (package); the trained data comes from the tessdata project, Apache-2.0 |

## Interface (bundled into the app and the browser version)

| Part | Used for | Licence |
| --- | --- | --- |
| coss ui (and Origin UI) | Component source in `ui/src/ui/` | MIT, copyright 2025 coss.com and Origin UI (see `brand/LICENSE-COSS-UI`) |
| Base UI (@base-ui/react) | Accessible primitives under coss ui | MIT |
| React and React DOM | The interface | MIT |
| Lucide (lucide-react) | Icons | ISC |
| class-variance-authority | Variant classes | Apache-2.0 |
| clsx | Class names | MIT |
| tailwind-merge | Class merging | MIT |
| Mona Sans | Typeface, `brand/fonts/` | SIL Open Font License 1.1 |

Tailwind CSS is used at build time only; its generated CSS contains no
Tailwind source code.

## Not bundled

- Electron Builder, Prettier, Vite, TypeScript and the other build tools are
  used to make the packages and are not shipped in them.
- electron-updater is not part of Spotter. Spotter never fetches a build from
  any update feed.
