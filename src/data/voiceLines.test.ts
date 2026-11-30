import test from 'node:test';
import assert from 'node:assert/strict';
import { getAllVoiceLineEntries, VOICE_LINES } from './voiceLines';
import { splitIntoSentences } from '../utils/cleanForSpeech';

const FORBIDDEN_SYMBOLS = /[—–/()[\]{}*#`→•|0-9०-९]/;
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

test('every voice line in voiceLines.ts has max 2 sentences, no digits, no symbols, and no name placeholders', () => {
  const entries = getAllVoiceLineEntries();
  assert.ok(entries.length >= 50);

  for (const entry of entries) {
    assert.ok(entry.text.trim().length > 0, `${entry.id}/${entry.lang} must not be empty`);
    assert.equal(
      FORBIDDEN_SYMBOLS.test(entry.text),
      false,
      `${entry.id}/${entry.lang} contains forbidden symbol or digit: "${entry.text}"`
    );
    assert.equal(
      EMOJI_PATTERN.test(entry.text),
      false,
      `${entry.id}/${entry.lang} contains emoji: "${entry.text}"`
    );
    assert.equal(
      entry.text.includes('${') || entry.text.includes('{name}'),
      false,
      `${entry.id}/${entry.lang} must not contain name placeholders`
    );

    const sentences = splitIntoSentences(entry.text);
    assert.ok(
      sentences.length >= 1 && sentences.length <= 2,
      `${entry.id}/${entry.lang} should have 1-2 short sentences, got ${sentences.length}: "${entry.text}"`
    );
  }
});

test('VOICE_LINES covers all essential interview stages in en, hinglish, and hi', () => {
  const requiredIds = [
    'greeting',
    'process_explain',
    'ask_name',
    'ask_role',
    'track_clarify',
    'confirm_setup',
    'interview_start',
    'ack_1',
    'encourage_dont_know',
    'followup_elaborate',
    'followup_challenge',
    'interview_complete',
  ] as const;

  for (const id of requiredIds) {
    assert.ok(VOICE_LINES[id].en);
    assert.ok(VOICE_LINES[id].hinglish);
    assert.ok(VOICE_LINES[id].hi);
  }
});
