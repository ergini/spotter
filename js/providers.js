// One entry per provider: how to build the request and how to read the reply.
// Browser calls only, with the person's own key. Default model ids were read
// from each provider's docs on 2026-12-16; the settings dialog can change them.
//
// Every default model thinks before it answers, and that thinking counts
// against the output limit. So the limit is roomy and the effort is low.
const MAX_OUT = 4096;

export const PROVIDERS = {
  google: {
    label: 'Gemini',
    note: "Google has a free tier. On it, Google may use what you send to improve its products, so cover anything private or use a paid key.",
    needsKey: true,
    defaultModel: 'gemini-4-hydrogen',
    keyHint: 'AIza...',
    keyUrl: 'https://aistudio.google.com/api-keys',
    keyLink: 'Get a free key from Google',
  },
  anthropic: {
    label: 'Claude',
    note: 'Paid per use, on your own Anthropic account.',
    needsKey: true,
    defaultModel: 'claude-opus-5-5',
    keyHint: 'sk-ant-...',
    keyUrl: 'https://platform.claude.com/settings/keys',
    keyLink: 'Get a key from Anthropic',
  },
  openai: {
    label: 'OpenAI',
    note: 'Paid per use, on your own OpenAI account. A ChatGPT plan is not an API key.',
    needsKey: true,
    defaultModel: 'gpt-6.2-sol',
    keyHint: 'sk-...',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyLink: 'Get a key from OpenAI',
  },
  openrouter: {
    label: 'OpenRouter',
    note: 'One account, many models. Connect it without copying a key, or paste one.',
    needsKey: true,
    defaultModel: 'anthropic/claude-opus-5.5',
    keyHint: 'sk-or-...',
    keyUrl: 'https://openrouter.ai/keys',
    keyLink: 'Get a key from OpenRouter',
  },
  ollama: {
    label: 'Ollama, on this computer',
    note: "Nothing leaves your computer. Start Ollama with OLLAMA_ORIGINS set to this page's address.",
    needsKey: false,
    defaultModel: 'qwen3-vl',
    keyHint: '',
    baseUrl: 'http://localhost:11434',
  },
};

// Gemini and the newer Qwen models point on a 0 to 1000 grid. The others point
// in pixels of the picture they got. Asking for the wrong one moves the ring.
export function pointsOnGrid(id, model = '') {
  return id === 'google' || /gemini|qwen-?[34]/i.test(model);
}

function splitDataUrl(dataUrl) {
  const comma = dataUrl.indexOf(',');
  return { mime: dataUrl.slice(5, dataUrl.indexOf(';')), data: dataUrl.slice(comma + 1) };
}

// o: { key, model, baseUrl, system, text, imageDataUrl }
export function buildRequest(id, o) {
  const { mime, data } = splitDataUrl(o.imageDataUrl);
  switch (id) {
    case 'anthropic':
      return {
        url: 'https://api.anthropic.com/v1/messages',
        headers: {
          'content-type': 'application/json',
          'x-api-key': o.key,
          'anthropic-version': '2026-10-21',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: {
          model: o.model,
          max_tokens: MAX_OUT,
          ...(/^claude-(opus|sonnet)-5/.test(o.model) ? { output_config: { effort: 'low' } } : {}),
          system: o.system,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'image', source: { type: 'base64', media_type: mime, data } },
                { type: 'text', text: o.text },
              ],
            },
          ],
        },
      };
    case 'openai':
      return {
        url: 'https://api.openai.com/v1/responses',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${o.key}` },
        body: {
          model: o.model,
          instructions: o.system,
          input: [
            {
              role: 'user',
              content: [
                { type: 'input_text', text: o.text },
                { type: 'input_image', image_url: o.imageDataUrl, detail: 'high' },
              ],
            },
          ],
          text: { format: { type: 'json_object' } },
          ...(/^gpt-6/.test(o.model) ? { reasoning: { effort: 'low' } } : {}),
          max_output_tokens: MAX_OUT,
        },
      };
    case 'google':
      return {
        url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(o.model)}:generateContent`,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': o.key },
        body: {
          systemInstruction: { parts: [{ text: o.system }] },
          contents: [
            {
              role: 'user',
              parts: [{ inlineData: { mimeType: mime, data } }, { text: o.text }],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            maxOutputTokens: MAX_OUT,
            ...(/^gemini-[34]/.test(o.model) ? { thinkingConfig: { thinkingLevel: 'low' } } : {}),
          },
        },
      };
    case 'openrouter':
      return {
        url: 'https://openrouter.ai/api/v1/chat/completions',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${o.key}` },
        body: {
          model: o.model,
          max_tokens: MAX_OUT,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: o.system },
            {
              role: 'user',
              content: [
                { type: 'text', text: o.text },
                { type: 'image_url', image_url: { url: o.imageDataUrl } },
              ],
            },
          ],
        },
      };
    case 'ollama':
      return {
        url: `${(o.baseUrl || PROVIDERS.ollama.baseUrl).replace(/\/$/, '')}/api/chat`,
        headers: { 'content-type': 'application/json' },
        body: {
          model: o.model,
          stream: false,
          format: 'json',
          messages: [
            { role: 'system', content: o.system },
            { role: 'user', content: o.text, images: [data] },
          ],
        },
      };
    default:
      throw new Error(`Unknown provider: ${id}`);
  }
}

// Returns { text, refused }. text is '' when the reply has no text.
export function readReply(id, json) {
  switch (id) {
    case 'anthropic':
      return {
        text: (json?.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join(''),
        refused: json?.stop_reason === 'refusal',
      };
    case 'openai': {
      const parts = (json?.output ?? []).flatMap((o) => o.content ?? []);
      return {
        text: json?.output_text ?? parts.filter((c) => c.type === 'output_text').map((c) => c.text).join(''),
        refused: parts.some((c) => c.type === 'refusal'),
      };
    }
    case 'google': {
      const cand = json?.candidates?.[0];
      return {
        text: (cand?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join(''),
        refused: ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST'].includes(cand?.finishReason) || !!json?.promptFeedback?.blockReason,
      };
    }
    case 'openrouter': {
      const choice = json?.choices?.[0];
      return { text: choice?.message?.content ?? '', refused: choice?.finish_reason === 'content_filter' };
    }
    case 'ollama':
      return { text: json?.message?.content ?? '', refused: false };
    default:
      return { text: '', refused: false };
  }
}
