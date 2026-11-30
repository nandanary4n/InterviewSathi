import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTemplateQuestionTip,
  computeKeywordCoverage,
  computeScores,
  computeSessionMetrics,
  detectFillers,
} from './scoring';
import { detectDonePhrase, detectGlobalCommand } from './voiceCommands';
import { QUESTION_BANK } from '../data/questionBank';

test('detectFillers counts English, Hinglish, and Devanagari fillers accurately', () => {
  const res = detectFillers('Umm I basically matlab you know मतलब like worked on it umm');
  assert.equal(res.total, 7);
  assert.equal(res.breakdown['umm'], 2);
  assert.equal(res.breakdown['you know'], 1);
  assert.equal(res.breakdown['matlab'], 1);
  assert.equal(res.breakdown['मतलब'], 1);
});

test('computeScores follows exact Section 11 formulas and clamps cleanly', () => {
  // Ideal metrics: 0 fillers, 0 fumbles, 130 WPM, 50 avg words, 0.8 coverage
  const ideal = computeScores({
    fillerCount: 0,
    fillerBreakdown: {},
    fumbleCount: 0,
    wordsPerMinute: 130,
    avgAnswerWords: 50,
    totalWords: 250,
    perQuestionCoverage: [0.8],
    avgKeywordCoverage: 0.8,
  });
  assert.equal(ideal.confidence, 10);
  assert.equal(ideal.clarity, 10);
  assert.equal(ideal.answerQuality, 8);

  // Penalized metrics: 6 fillers, 2 fumbles, 80 WPM, 15 avg words, 0.05 coverage
  // Confidence = 10 - 1.8 - 1.5 - 1.5 = 5.2
  // Clarity = 10 - 3 - 0 - 1.2 = 5.8
  // Answer Quality = max(2, 0.5) = 2
  const weak = computeScores({
    fillerCount: 6,
    fillerBreakdown: { umm: 6 },
    fumbleCount: 2,
    wordsPerMinute: 80,
    avgAnswerWords: 15,
    totalWords: 75,
    perQuestionCoverage: [0.05],
    avgKeywordCoverage: 0.05,
  });
  assert.equal(weak.confidence, 5.2);
  assert.equal(weak.clarity, 5.8);
  assert.equal(weak.answerQuality, 2);
});

test('computeSessionMetrics and keyword coverage work end-to-end', () => {
  const t3 = QUESTION_BANK.find((q) => q.id === 'T3')!;
  const cov = computeKeywordCoverage(
    'SQL uses relational tables with fixed schema and joins while NoSQL is flexible document storage',
    t3.keywords
  );
  assert.ok(cov >= 0.7);

  const metrics = computeSessionMetrics(
    [
      {
        question: t3,
        answer: 'SQL uses relational tables with fixed schema and joins while NoSQL is flexible',
        durationMs: 6000,
      },
    ],
    []
  );
  assert.equal(metrics.fillerCount, 0);
  assert.ok(metrics.wordsPerMinute > 100);
});

test('buildTemplateQuestionTip generates localized Hinglish/Hindi/English tips', () => {
  const tipHinglish = buildTemplateQuestionTip(
    'hinglish',
    'umm basically umm I umm built an app',
    0.5,
    'Use STAR'
  );
  assert.ok(tipHinglish.includes('bolne se pehle ek saans lo'));

  const tipHindi = buildTemplateQuestionTip('hi', '', 0, 'Use STAR');
  assert.ok(tipHindi.includes('सवाल'));
});

test('voiceCommands detects done-phrases and global commands in EN/HI/Hinglish', () => {
  assert.deepEqual(detectDonePhrase('I built a Python app bas'), {
    isDone: true,
    cleanedText: 'I built a Python app',
  });
  assert.deepEqual(detectDonePhrase('My answer is finished हो गया'), {
    isDone: true,
    cleanedText: 'My answer is finished',
  });
  assert.equal(detectGlobalCommand('dobara'), 'repeat');
  assert.equal(detectGlobalCommand('agla sawal'), 'skip');
  assert.equal(detectGlobalCommand('मदद'), 'hint');
  assert.equal(detectGlobalCommand('stop interview'), 'stop');
  assert.equal(detectGlobalCommand('phir se', { isReportScreen: true }), 'again');
});
