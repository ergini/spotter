# Local models

You can run a model on your own computer, so the screenshot never leaves it. Spotter does not install models for you.

## Ollama

1. Install [Ollama](https://ollama.com/download) and start it.
2. Pull a model that accepts pictures, for example `ollama pull qwen3-vl:2b-instruct`. Text-only models can't read your screen.
3. In Spotter, choose **Ollama** in Settings and pick the installed model. Save.

Ollama must be running on this computer. Spotter doesn't send your screen to any other server in this setup.

## Any OpenAI-compatible server

Choose **OpenAI-compatible API** and enter the base URL of a server on your own machine, such as a local inference server. Enter the model ID the server lists. Check that the model accepts pictures before you rely on it.

## Checking what you send

Local models keep screenshots on your computer. A server you point at a remote address does not. Read its own documentation to know where it sends data.
