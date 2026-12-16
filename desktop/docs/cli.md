# Command line

The engine that Spotter is built on, Opensky, includes a command-line program. Run it from the source tree after `npm ci`:

```sh
npm run cli -- "what is on screen?"
```

It sends one request through the provider you configured, using the same engine as the app. It does not draw the bar or the overlay. The command line is not part of the release checks, so use it with care on a computer where a click would matter.
