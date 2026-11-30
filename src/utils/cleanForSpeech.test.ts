import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanForSpeech, smallIntToWords, splitIntoSentences } from './cleanForSpeech';

test('smallIntToWords converts 0..100 cleanly for English and Hindi', () => {
  assert.equal(smallIntToWords(0, 'en'), 'zero');
  assert.equal(smallIntToWords(5, 'en'), 'five');
  assert.equal(smallIntToWords(15, 'en'), 'fifteen');
  assert.equal(smallIntToWords(42, 'en'), 'forty two');
  assert.equal(smallIntToWords(100, 'en'), 'one hundred');
  assert.equal(smallIntToWords(5, 'hi'), 'पांच');
  assert.equal(smallIntToWords(2026, 'en'), '2026');
});

test('cleanForSpeech strips emojis, markdown, brackets, dashes, and slashes', () => {
  const input = '🎉 **Great job!** (Answer 1/5) — Try `SQL` / Python — non-tech -> result!';
  const result = cleanForSpeech(input, 'en');

  assert.equal(result.text.includes('🎉'), false);
  assert.equal(result.text.includes('*'), false);
  assert.equal(result.text.includes('`'), false);
  assert.equal(result.text.includes('('), false);
  assert.equal(result.text.includes('—'), false);
  assert.equal(result.text.includes('/'), false);
  assert.ok(result.text.includes('one out of five'));
  assert.ok(result.text.includes('SQL or Python'));
  assert.ok(result.text.includes('non tech'));
});

test('cleanForSpeech converts small numbers and decimals to words and splits sentences', () => {
  const input = 'You scored 8.5 in clarity. We have 5 questions left! Ready?';
  const result = cleanForSpeech(input, 'en');

  assert.ok(result.text.includes('eight point five'));
  assert.ok(result.text.includes('five questions'));
  assert.deepEqual(result.sentences, [
    'You scored eight point five in clarity.',
    'We have five questions left!',
    'Ready?',
  ]);
});

test('splitIntoSentences handles Devanagari danda punctuation cleanly', () => {
  const sentences = splitIntoSentences(
    'अच्छा, पहले हम दो बातें करेंगे। फिर पांच सवाल होंगे।'
  );
  assert.deepEqual(sentences, [
    'अच्छा, पहले हम दो बातें करेंगे।',
    'फिर पांच सवाल होंगे।',
  ]);
});
