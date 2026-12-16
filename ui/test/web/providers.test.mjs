import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROVIDERS, buildRequest, pointsOnGrid, readReply } from '../../src/web/lib/providers.js';

const img = 'data:image/jpeg;base64,QUJD';
const base = { key: 'k-test', model: 'm-test', system: 'SYS', text: 'TXT', imageDataUrl: img };

test('every provider has a default model and a label', () => {
  for (const p of Object.values(PROVIDERS)) {
    assert.ok(p.label && p.defaultModel);
  }
});

test('anthropic: browser header, base64 image, key in x-api-key', () => {
  const r = buildRequest('anthropic', base);
  assert.equal(r.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(r.headers['x-api-key'], 'k-test');
  assert.equal(r.headers['anthropic-dangerous-direct-browser-access'], 'true');
  assert.equal(r.body.system, 'SYS');
  const [image, text] = r.body.messages[0].content;
  assert.deepEqual(image.source, { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' });
  assert.equal(text.text, 'TXT');
});

test('openai: responses endpoint with the picture as a data URL and JSON output', () => {
  const r = buildRequest('openai', base);
  assert.equal(r.url, 'https://api.openai.com/v1/responses');
  assert.equal(r.headers.authorization, 'Bearer k-test');
  assert.equal(r.body.input[0].content[1].image_url, img);
  assert.deepEqual(r.body.text.format, { type: 'json_object' });
});

test('google: key in x-goog-api-key header, inline image, JSON mime type', () => {
  const r = buildRequest('google', base);
  assert.match(r.url, /models\/m-test:generateContent$/);
  assert.equal(r.headers['x-goog-api-key'], 'k-test');
  assert.equal(r.body.contents[0].parts[0].inlineData.data, 'QUJD');
  assert.equal(r.body.generationConfig.responseMimeType, 'application/json');
});

test('openrouter: chat completions with an image_url part', () => {
  const r = buildRequest('openrouter', base);
  assert.equal(r.url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(r.body.messages[1].content[1].image_url.url, img);
});

test('ollama: local address, no key, images as bare base64', () => {
  const r = buildRequest('ollama', { ...base, key: '', baseUrl: 'http://localhost:11434/' });
  assert.equal(r.url, 'http://localhost:11434/api/chat');
  assert.equal(r.body.stream, false);
  assert.deepEqual(r.body.messages[1].images, ['QUJD']);
});

test('unknown providers throw', () => {
  assert.throws(() => buildRequest('nope', base));
});

test('readReply reads each provider shape and flags refusals', () => {
  assert.deepEqual(readReply('anthropic', { content: [{ type: 'text', text: 'A' }, { type: 'text', text: 'B' }] }), { text: 'AB', refused: false });
  assert.equal(readReply('anthropic', { stop_reason: 'refusal', content: [] }).refused, true);
  assert.equal(readReply('openai', { output: [{ content: [{ type: 'output_text', text: 'hi' }] }] }).text, 'hi');
  assert.equal(readReply('openai', { output: [{ content: [{ type: 'refusal' }] }] }).refused, true);
  assert.equal(readReply('google', { candidates: [{ content: { parts: [{ text: '{"say":"x"}' }] } }] }).text, '{"say":"x"}');
  assert.equal(readReply('google', { candidates: [{ finishReason: 'SAFETY' }] }).refused, true);
  assert.equal(readReply('openrouter', { choices: [{ message: { content: 'yo' } }] }).text, 'yo');
  assert.equal(readReply('ollama', { message: { content: '{}' } }).text, '{}');
  assert.deepEqual(readReply('ollama', null), { text: '', refused: false });
});

test('a 0 to 1000 grid for Gemini and newer Qwen, pixels for the rest', () => {
  assert.equal(pointsOnGrid('google', 'gemini-4-hydrogen'), true);
  assert.equal(pointsOnGrid('openrouter', 'google/gemini-4-neon'), true);
  assert.equal(pointsOnGrid('ollama', 'qwen3-vl'), true);
  assert.equal(pointsOnGrid('ollama', 'qwen2.5vl'), false);
  assert.equal(pointsOnGrid('anthropic', 'claude-opus-5-5'), false);
  assert.equal(pointsOnGrid('openai', 'gpt-6.2-sol'), false);
});

test('thinking models get room to finish, and low effort only where it exists', () => {
  const a = buildRequest('anthropic', { ...base, model: 'claude-opus-5-5' });
  assert.ok(a.body.max_tokens >= 4096);
  assert.deepEqual(a.body.output_config, { effort: 'low' });
  assert.equal(buildRequest('anthropic', { ...base, model: 'claude-opus-4-1' }).body.output_config, undefined);
  assert.deepEqual(buildRequest('openai', { ...base, model: 'gpt-6.2-sol' }).body.reasoning, { effort: 'low' });
  assert.equal(buildRequest('google', { ...base, model: 'gemini-4-hydrogen' }).body.generationConfig.thinkingConfig.thinkingLevel, 'low');
});

test('Gemini thoughts are not read as the answer', () => {
  const json = { candidates: [{ content: { parts: [{ text: 'hmm', thought: true }, { text: '{"say":"x"}' }] } }] };
  assert.equal(readReply('google', json).text, '{"say":"x"}');
});
