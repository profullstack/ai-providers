import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AiRouter, assertPrompt } from '../src/index.js';

const ok = { name: 'fake', generate: async () => ({ text: 'ok', model: 'm' }) };

test('a request with "prompt" instead of "user" is refused, naming the field', async () => {
  const ai = new AiRouter({ primary: [ok] });
  await assert.rejects(ai.generateText({ prompt: 'hi' }), /"prompt" is not a request field/);
});

test('an empty request is refused before any provider is called', async () => {
  let called = false;
  const ai = new AiRouter({ primary: [{ name: 'p', generate: async () => { called = true; return { text: 'x' }; } }] });
  await assert.rejects(ai.generateText({ user: '   ' }), /empty prompt/);
  await assert.rejects(ai.generateObject({ name: 'X', schema: (v) => v }), /empty prompt/);
  assert.equal(called, false);
});

test('user or messages pass', () => {
  assertPrompt({ user: 'hi' });
  assertPrompt({ messages: [{ role: 'user', content: 'hi' }] });
});
