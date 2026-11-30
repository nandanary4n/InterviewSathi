import test from 'node:test';
import assert from 'node:assert/strict';
import { config, getPublicConfig } from './config';

test('Sarvam env vars have empty-safe defaults and never expose API keys publicly', () => {
  assert.equal(config.sarvamSttModel, 'saaras:v3');
  assert.equal(config.sarvamSttRealtimeModel, 'saaras:v3-realtime');
  assert.equal(config.sarvamTtsModel, 'bulbul:v3');
  assert.equal(config.sarvamTtsSpeaker, 'priya');
  assert.equal(config.sarvamLlmModel, 'sarvam-105b-conversations');
  assert.equal(typeof config.sarvamApiKey, 'string');

  const publicCfg = getPublicConfig() as unknown as Record<string, unknown>;
  assert.equal('sarvamApiKey' in publicCfg, false);
  assert.equal('geminiApiKey' in publicCfg, false);
  assert.equal(publicCfg.sarvamSpeaker, 'priya');
  assert.ok(Array.isArray(publicCfg.sarvamSpeakers));
  assert.ok((publicCfg.sarvamSpeakers as string[]).includes('priya'));
  assert.ok((publicCfg.sarvamSpeakers as string[]).includes('ishita'));
});
