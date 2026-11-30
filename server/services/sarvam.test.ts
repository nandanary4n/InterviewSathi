import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectSarvamTtsLanguage,
  mapSarvamLanguageCode,
  normalizeSarvamSpeaker,
} from './sarvam';

test('mapSarvamLanguageCode routes Hindi to hi-IN and English/Hinglish to en-IN', () => {
  assert.equal(mapSarvamLanguageCode('hi'), 'hi-IN');
  assert.equal(mapSarvamLanguageCode('en'), 'en-IN');
  assert.equal(mapSarvamLanguageCode('hinglish'), 'en-IN');
});

test('detectSarvamTtsLanguage detects Devanagari script even under hinglish', () => {
  assert.equal(detectSarvamTtsLanguage('नमस्ते, शुरू करें?', 'hinglish'), 'hi-IN');
  assert.equal(detectSarvamTtsLanguage('Bahut badhiya! Let us start.', 'hinglish'), 'en-IN');
  assert.equal(detectSarvamTtsLanguage('Tell me about yourself.', 'en'), 'en-IN');
  assert.equal(detectSarvamTtsLanguage('Tell me about yourself.', 'hi'), 'hi-IN');
});

test('normalizeSarvamSpeaker allows valid female voices and safely falls back to priya', () => {
  assert.equal(normalizeSarvamSpeaker('Priya'), 'priya');
  assert.equal(normalizeSarvamSpeaker('ISHITA'), 'ishita');
  assert.equal(normalizeSarvamSpeaker('ritu'), 'ritu');
  assert.equal(normalizeSarvamSpeaker('kavya'), 'kavya');
  assert.equal(normalizeSarvamSpeaker('invalid-speaker'), 'priya');
  assert.equal(normalizeSarvamSpeaker(''), 'priya');
  assert.equal(normalizeSarvamSpeaker(undefined), 'priya');
});
