# Spotter

**Stuck on a screen? It points at the next thing to click.**

Share a window, say what you want to do, and follow the ring. OpenAI's Skydive clicks for you. Spotter shows you where, and you keep the mouse.

![Asked how to see older versions of a Wikipedia article, Spotter rings the View history tab](docs/example.png)

**[Open Spotter](https://ergini.github.io/spotter/)** or [click through the example](https://ergini.github.io/spotter/#example), which needs no key and sends nothing.

It's a web page. Nothing to install, so it doesn't care whether you're on Windows, Mac or Linux. You need Chrome or Edge on a computer.

## How it goes

1. Share one window.
2. Ask, like "how do I add a 19% VAT rate here?"
3. You get one sentence and a ring around the one thing to press.
4. Press it yourself, then Next. Or turn on **Follow along** and it looks again once your screen settles.

**Keep on top** opens a small window that stays above your other apps, so you don't have to switch back and forth.

## You bring the AI

| | What you need |
|---|---|
| Gemini | A key from Google. There's a free tier |
| Claude | An Anthropic API key |
| OpenAI | An OpenAI API key. A ChatGPT plan isn't one |
| OpenRouter | One click to connect, or a key |
| Ollama | Nothing. It runs on your computer |

For Ollama, start it with `OLLAMA_ORIGINS=https://ergini.github.io` and pull a model that can see, such as `qwen3-vl`.

## What leaves your computer

One picture per question, straight from your browser to the AI you picked, with your own key. There's no server of mine in between, no analytics, and nothing loads from anywhere else. The page's [content security policy](index.html) only allows those five addresses.

- **Cover something private** paints it black in the page, before the picture is made. A test opens the sent picture and checks that it's black.
- Your key stays in the browser tab. Tick "Remember" to keep it longer, "Forget everything" to wipe it.
- On Gemini's free tier, Google may use what you send to improve its products. Cover private things, or use a paid key.
- **Follow along** sends a picture each time your screen settles, so switch it off when you're done.
- **Speak** uses your browser maker's speech service.

## What it can't do

- It can't click, type or scroll in your apps. That's the point, and a web page couldn't anyway.
- It can be wrong. The ring is a suggestion, so look before you press anything that sends, pays or deletes.
- Phones can't share their screen with a web page. The example works there.

## How far it's tested

Unit tests and a full browser run (share, ask, ring, cover, next, done) go through GitHub Actions on Windows, macOS and Linux, against a stand-in model.

The pointing was tried on December 16, 2026: five real web pages, with the exact picture and prompt the app sends, answered by Claude Opus 5.5. All five rings landed on the right thing. That's a small test, not a benchmark.

What hasn't been tried yet is a live key with each provider. The Gemini, OpenAI, OpenRouter and Ollama requests are built from their docs. If one of them acts up for you, [open an issue](https://github.com/ergini/spotter/issues) and I'll fix it.

## Run it yourself

No build step. Any static server will do.

```
npm install
npm run serve      # http://127.0.0.1:5180
npm test
npm run test:e2e
```

## Who made this

I'm Ergin. I build AI into the software companies already use, and Spotter is the small free cousin of that work. The grown-up version knows your screens, your rules and your customers. [Here's what that looks like](https://ergini.com/spotter#work), or just [book a free call](https://cal.com/ergini/free-30-min-scoping-call).

More about me at [ergini.com](https://ergini.com).

MIT licence.
