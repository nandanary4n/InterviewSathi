import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DemoBrain,
  extractNormalizedTopics,
  parseConfirmResponse,
  parseLanguageResponse,
  parseNameResponse,
  parseRoleResponse,
  parseTrackClarification,
  selectNextMainQuestion,
  updateTopicMemory,
} from './DemoBrain';
import { QUESTION_BANK } from '../data/questionBank';
import type { InterviewSession } from '../types';

test('parseLanguageResponse handles EN, HI, Hinglish, Devanagari, and unclear fallback', () => {
  assert.deepEqual(parseLanguageResponse('English please'), { language: 'en', unclear: false });
  assert.deepEqual(parseLanguageResponse('हिंदी में बात करें'), { language: 'hi', unclear: false });
  assert.deepEqual(parseLanguageResponse('Hinglish dono mix'), { language: 'hinglish', unclear: false });
  assert.deepEqual(parseLanguageResponse('नमस्ते जी'), { language: 'hi', unclear: false });
  assert.deepEqual(parseLanguageResponse('anything works'), { language: 'hinglish', unclear: true });
});

test('parseNameResponse extracts name from EN, Hinglish, Devanagari, short reply, and fallback', () => {
  assert.equal(parseNameResponse('My name is Riya Sharma'), 'Riya');
  assert.equal(parseNameResponse("I'm Aarav"), 'Aarav');
  assert.equal(parseNameResponse('Mera naam Vikram hai'), 'Vikram');
  assert.equal(parseNameResponse('मेरा नाम प्रिया है'), 'प्रिया');
  assert.equal(parseNameResponse('Kabir'), 'Kabir');
  assert.equal(parseNameResponse('I would like to practice for a job today please'), 'Friend');
});

test('parseRoleResponse detects tech, nontech, ambiguous roles, titles, and experience levels', () => {
  const py = parseRoleResponse('Python developer fresher, interested in SQL and machine learning');
  assert.equal(py.track, 'tech');
  assert.equal(py.role, 'Python Developer');
  assert.equal(py.level, 'Fresher');
  assert.equal(py.needsTrackClarification, false);

  const sales = parseRoleResponse('I have 3 years experience in sales and customer support');
  assert.equal(sales.track, 'nontech');
  assert.equal(sales.role, 'Sales Executive');
  assert.equal(sales.level, 'Experienced');

  const unclear = parseRoleResponse('I want a good job after graduation');
  assert.equal(unclear.needsTrackClarification, true);
  assert.equal(parseTrackClarification('something else').track, 'nontech');
  assert.equal(parseTrackClarification('technical role').track, 'tech');
});

test('parseConfirmResponse recognizes yes and no in EN/HI/Hinglish', () => {
  assert.equal(parseConfirmResponse('Haan shuru karein').confirmed, true);
  assert.equal(parseConfirmResponse('हाँ ठीक है').confirmed, true);
  assert.equal(parseConfirmResponse('Nahi ruko change karna hai').wantsChange, true);
});

test('topicMemory normalizes Hindi/Hinglish synonyms and guides relevance selection without repeats', () => {
  const topics = extractNormalizedTopics('Mujhe grahak se baat aur bechna pasand hai, database bhi');
  assert.ok(topics.includes('customer'));
  assert.ok(topics.includes('sales'));
  assert.ok(topics.includes('sql'));

  const memory = updateTopicMemory({}, 'Python machine learning data python');
  const q1 = selectNextMainQuestion(1, 'tech', ['C1'], memory, () => 0);
  assert.ok(q1);
  assert.ok(q1.tags.includes('python') || q1.tags.includes('ml'));

  const q2 = selectNextMainQuestion(2, 'tech', ['C1', q1.id], memory, () => 0);
  assert.ok(q2);
  assert.notEqual(q2.id, q1.id);
});

test('DemoBrain follow-up rules trigger in priority order (dont know, mentioned topic, <15 words, project, low coverage)', async () => {
  const brain = new DemoBrain(() => 0);
  const c1 = QUESTION_BANK.find((q) => q.id === 'C1')!;

  const baseSession: InterviewSession = {
    id: 's1',
    startedAt: new Date().toISOString(),
    lang: 'hinglish',
    name: 'Aarav',
    role: 'Python Developer',
    track: 'tech',
    level: 'Fresher',
    topicMemory: { python: 2 },
    usedQuestionIds: ['C1'],
    currentQuestionIndex: 0,
    totalMainQuestions: 5,
    currentQuestion: c1,
    isFollowUpPending: false,
    currentFollowUpText: null,
    followUpsUsedForCurrent: false,
    answers: [],
    fumbles: [],
    transcript: [],
  };

  // Rule 1: don't know -> encouragement + next question (no follow-up)
  const r1 = await brain.nextTurn(baseSession, 'Sorry mujhe pata nahi hai');
  assert.equal(r1.followUp, null);
  assert.ok(r1.nextQuestion);
  assert.ok(r1.ack.toLowerCase().includes('koi baat nahi'));
  assert.equal(r1.ackVoiceId, 'encourage_dont_know');

  // Rule 2: mentions unused question tag ("react") -> "You mentioned react. ..."
  const r2 = await brain.nextTurn(
    baseSession,
    'I studied computer science and I built web apps with React for my college club every week.'
  );
  assert.ok(r2.followUp?.startsWith('You mentioned react.'));
  assert.equal(r2.referencedQuestionId, 'T11');

  // Rule 3: <15 words without tag match -> ask to elaborate
  const r3 = await brain.nextTurn(baseSession, 'I am Aarav from Jaipur and I like learning.');
  assert.equal(r3.followUpVoiceId, 'followup_elaborate');
  assert.ok(r3.followUp && r3.followUp.toLowerCase().includes('example'));

  // Rule 4: mentions project/college (>15 words, no tag match) -> ask challenge
  const r4 = await brain.nextTurn(
    baseSession,
    'I graduated from my college in Indore last month where I spent several months working hard on a final year internship.'
  );
  assert.equal(r4.followUpVoiceId, 'followup_challenge');
  assert.ok(r4.followUp && r4.followUp.toLowerCase().includes('challenge'));

  // Max 1 follow-up per main question
  const afterFollowUp = await brain.nextTurn(
    { ...baseSession, followUpsUsedForCurrent: true },
    'Short answer'
  );
  assert.equal(afterFollowUp.followUp, null);
  assert.ok(afterFollowUp.nextQuestion);
});
