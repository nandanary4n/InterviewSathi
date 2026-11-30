import test from 'node:test';
import assert from 'node:assert/strict';
import { safeParseJson } from './safeParseJson';

test('safeParseJson parses direct JSON', () => {
  const result = safeParseJson('{"ack":"Good.","followUp":null}', { ack: '', followUp: null });
  assert.deepEqual(result, { ack: 'Good.', followUp: null });
});

test('safeParseJson parses fenced markdown JSON block', () => {
  const raw = 'Sure, here is the response:\n```json\n{"name":"Riya","reply":"Hello!"}\n```';
  const result = safeParseJson(raw, { name: 'Friend', reply: '' });
  assert.deepEqual(result, { name: 'Riya', reply: 'Hello!' });
});

test('safeParseJson extracts outermost braces from noisy LLM output', () => {
  const raw = 'Thinking done -> {"summary":"Great job","perQuestion":[]} <- end';
  const result = safeParseJson(raw, { summary: '', perQuestion: [] });
  assert.deepEqual(result, { summary: 'Great job', perQuestion: [] });
});

test('safeParseJson returns typed fallback on invalid or empty input', () => {
  const fallback = { ack: 'fallback', followUp: null };
  assert.deepEqual(safeParseJson('not valid json at all', fallback), fallback);
  assert.deepEqual(safeParseJson('', fallback), fallback);
  assert.deepEqual(safeParseJson(undefined, fallback), fallback);
});
