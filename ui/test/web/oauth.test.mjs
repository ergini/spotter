import { test } from 'node:test';
import assert from 'node:assert/strict';
import { challengeFor, openRouterAuthUrl, exchangeOpenRouterCode } from '../../src/web/lib/oauth.js';

test('the PKCE challenge matches the RFC 7636 example', async () => {
  const c = await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk');
  assert.equal(c, 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});

test('the OpenRouter auth URL carries the challenge and S256', () => {
  const u = new URL(openRouterAuthUrl({ challenge: 'abc', callbackUrl: 'http://127.0.0.1:5180/' }));
  assert.equal(u.origin + u.pathname, 'https://openrouter.ai/auth');
  assert.equal(u.searchParams.get('code_challenge'), 'abc');
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(u.searchParams.get('callback_url'), 'http://127.0.0.1:5180/');
});

test('the exchange sends code and verifier and reads the key', async () => {
  let sent;
  const fetchImpl = async (url, init) => {
    sent = { url, body: JSON.parse(init.body) };
    return { ok: true, json: async () => ({ key: 'sk-or-test' }) };
  };
  const key = await exchangeOpenRouterCode({ code: 'c1', verifier: 'v1', fetchImpl });
  assert.equal(key, 'sk-or-test');
  assert.equal(sent.url, 'https://openrouter.ai/api/v1/auth/keys');
  assert.deepEqual(sent.body, { code: 'c1', code_verifier: 'v1', code_challenge_method: 'S256' });
});
