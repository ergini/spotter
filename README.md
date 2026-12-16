# Spotter

**Stuck in an app? Spotter rings the next thing to press, and you press it.**

![The Spotter window next to a rung button on screen](docs/app.png)

Spotter is a free desktop helper for Mac, Windows and Linux. You say what you want in plain words, and a dial decides how much it does for you. It stays on top of your other windows, so you don't have to keep switching back to it.

Not affiliated with OpenAI. Spotter is not Skydive, and it works with more than one AI.

## Download

Stable links, so they never change. Each one goes to the newest release.

| System | File |
| --- | --- |
| Mac, Apple silicon | [Spotter-mac-arm64.dmg](https://github.com/ergini/spotter/releases/latest/download/Spotter-mac-arm64.dmg) |
| Mac, Intel | [Spotter-mac-x64.dmg](https://github.com/ergini/spotter/releases/latest/download/Spotter-mac-x64.dmg) |
| Windows, 64-bit | [Spotter-win-x64-setup.exe](https://github.com/ergini/spotter/releases/latest/download/Spotter-win-x64-setup.exe) |
| Linux, 64-bit | [Spotter-linux-x64.AppImage](https://github.com/ergini/spotter/releases/latest/download/Spotter-linux-x64.AppImage) |

There are also ZIP and tar.gz versions of each, and [SHA256SUMS](https://github.com/ergini/spotter/releases/latest/download/SHA256SUMS) to check your download. All files are on the [releases page](https://github.com/ergini/spotter/releases).

**The Mac and Windows files are not signed yet.** Your system will warn you the first time. These are the steps.

**Mac.** Open the `.dmg` and drag Spotter into Applications. Then try to open it once. macOS blocks it the first time. Open **System Settings**, go to **Privacy & Security**, scroll to **Security**, and click **Open Anyway**. It stays available for about an hour after that first try. Enter your login password and click **OK**. Apple's own steps are on [its help page for opening an app from an unknown developer](https://support.apple.com/guide/mac-help/mh40616/mac).

**Windows.** Run the setup file. When Microsoft Defender SmartScreen says **Windows protected your PC**, click **More info**, then **Run anyway**. You only need to do this once for that file. Microsoft describes the warning on its [SmartScreen page](https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/). Keep Windows Security turned on.

**Linux.** Make the AppImage executable (`chmod +x Spotter-linux-x64.AppImage`) and run it.

Check the file against SHA256SUMS before you open it. On a Mac, `shasum -a 256 <file>`. On Windows, `certutil -hashfile <file> SHA256`.

## The dial

Spotter has three positions. It starts on **Show me**.

- **Show me.** You ask, it rings the next thing to click. You click it, then say Next. It finds the step after that. It never touches your mouse or keyboard.
- **Ask me.** It does the steps itself, and asks before each one that changes something.
- **Do it.** It does the steps itself, and still asks before typing, before any button whose name sounds final (Send, Pay, Delete, OK, Yes and their cousins in eight other languages), and before any button it can't read the name of.

That last check goes by the button's name, so it isn't a guarantee. Stay with it while it works. Stop works at any time, and grabbing the mouse pauses it.

## Guides

Any run can be saved as a guide: one HTML file with a ringed picture for each step, to send to a colleague who needs the same thing done. Pictures stay in memory until you save, and starting a new run replaces them.

![A saved guide with one ringed picture per step](docs/guide.png)

## Try it in the browser

The browser version does **Show me** only, and needs nothing installed. Open [ergini.github.io/spotter](https://ergini.github.io/spotter/). It works on Chrome and Edge, on any computer.

## Which AI it works with

You pick it. Bring your own key for Google Gemini, OpenAI, OpenRouter (Claude and most others), Vercel AI Gateway, DeepSeek, TrustedRouter or any OpenAI-compatible API. Use the ChatGPT plan you already pay for, through OpenAI's Codex CLI. Or run a model on your own computer with Ollama.

Keys are encrypted with your system's own key storage, and the interface never gets to see them.

## What is sent where

- **When you type a question**, your question and a picture of your main screen go to the AI you picked, and again after each step so it can see what changed.
- **When voice is on**, it depends on the AI. The live voice models from Google and OpenAI get your microphone and pictures of your screen for as long as it listens. Settings says which one does what, next to the model.
- **With Ollama**, none of it leaves your computer.
- **Nothing comes to me.** Spotter has no server, no account, no telemetry and no analytics.

The only other connections are to your provider's model list and, if you switch on the daily check or press the button, to GitHub to see if there is a newer version. It opens the release page. It never downloads or installs anything by itself.

Every place where the app reaches the network, starts a program or writes a file is listed in [desktop/SECURITY-REVIEW.md](desktop/SECURITY-REVIEW.md).

## How it compares with Skydive

OpenAI launched [Skydive](https://openai.com/index/meet-skydive/) on December 14, 2026. From OpenAI's own pages today:

- Skydive is in the ChatGPT desktop app for Mac only, on macOS 26 or later. Windows is "coming soon".
- It is for paid ChatGPT plans, and it is not available in the EEA, the UK or Switzerland for Pro users. See [OpenAI's help article on Skydive on your Mac](https://help.openai.com/en/articles/20001745-using-skydive-on-your-mac).
- It clicks and types for you, after you give it Screen Recording and Accessibility permissions.

Spotter differs in these ways. It is MIT licensed and free. It runs on Mac, Windows and Linux. It works with the AI you choose, including a local model. Its default mode doesn't touch your computer: it rings the next thing and you press it.

## What it can't do

- It sees your main screen only. What isn't on it, it can't see.
- It can be wrong. A ring is a suggestion. Look before you press anything that sends, pays or deletes.
- It doesn't know your company's rules, and it's only as good as the model you pick. Small local models miss more often.
- Wayland on Linux is limited. X11 works best. See [desktop/docs/linux.md](desktop/docs/linux.md).
- The Mac and Windows files are not signed, so you have to approve them the first time.

## How far it's tested

Spotter is new. Here is what has been run, and what hasn't.

- **Checked automatically, on Ubuntu, Windows and macOS.** Every change starts the real app, asks a question, and checks that the ring lands on the right button, that Next moves on, that the run saves as a guide, and that nothing was clicked or typed for the person. The AI in that check is a stand-in with fixed answers. [See the runs](https://github.com/ergini/spotter/actions).
- **Not checked yet.** Each AI provider with a real key, long jobs in **Do it**, voice, more than one monitor, and Wayland desktops. If one of them misbehaves for you, [tell me](https://github.com/ergini/spotter/issues) and I'll fix it.

## Build it yourself

You need Node.js 24 or newer.

```
cd ui && npm ci --ignore-scripts && npm run build:desktop
cd ../desktop && npm ci --ignore-scripts && node node_modules/electron/install.js
npm start
```

Tests: `cd desktop && npm run check` and `cd ui && npm test`. The real app is started and driven by `npm run smoke` on each platform in CI. To package, use `npm run pack` for an unpacked build, or `npm run dist` for installers. The guides in [desktop/docs](desktop/docs) explain the commands and the local models.

## Credits

The engine under Spotter is [Opensky](https://github.com/saadkamal/opensky) by Saad Kamal and contributors, MIT. I added the dial, guides and the interface.

Third-party parts and their licences are in [NOTICE.md](NOTICE.md). The Opensky licence is in [desktop/LICENSE-OPENSKY](desktop/LICENSE-OPENSKY).

## Who made this

I'm Ergin. I build AI into companies' own software, and Spotter is the free, small version of that. [If you want that for your team, start with a free call on ergini.com](https://ergini.com).

Security problems: see [SECURITY.md](SECURITY.md). Contributions: see [CONTRIBUTING.md](CONTRIBUTING.md).

MIT licence. See [LICENSE](LICENSE).
