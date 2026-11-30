export type GlobalVoiceCommand = 'repeat' | 'skip' | 'hint' | 'stop' | 'again' | null;

const DONE_PHRASES = [
  'ho gaya',
  'हो गया',
  "that's it",
  'thats it',
  'finished',
  'done',
  'bas',
  'बस',
];

const REPEAT_COMMANDS = ['repeat', 'dobara', 'phir se', 'दोबारा', 'again'];
const SKIP_COMMANDS = ['next question', 'agla sawal', 'अगला', 'skip'];
const HINT_COMMANDS = ['hint', 'help', 'madad', 'मदद'];
const STOP_COMMANDS = ['stop interview', 'end interview', 'band karo', 'khatam', 'खत्म'];

function normalizeForMatch(text: string): string {
  return text.toLowerCase().trim().replace(/[.,!?;।]+$/g, '').trim();
}

/**
 * Checks whether the utterance is a global voice command.
 * Only triggers when the user gives a short command (<= 5 words) or ends cleanly with an explicit command phrase
 * like "stop interview", so saying "help" in the middle of a long interview answer won't misfire.
 */
export function detectGlobalCommand(
  text: string,
  options?: { isReportScreen?: boolean }
): GlobalVoiceCommand {
  const normalized = normalizeForMatch(text);
  if (!normalized) return null;

  const words = normalized.split(/\s+/);

  // Explicit multi-word stop commands work anywhere
  for (const cmd of ['stop interview', 'end interview', 'band karo']) {
    if (normalized === cmd || normalized.endsWith(cmd)) return 'stop';
  }

  // On report screen, "again" / "phir se" means Practice again
  if (options?.isReportScreen) {
    if (words.length <= 4 && (normalized.includes('again') || normalized.includes('phir se') || normalized.includes('दोबारा'))) {
      return 'again';
    }
  }

  // Short utterances (<= 4 words) are treated as direct voice commands
  if (words.length <= 4) {
    for (const cmd of STOP_COMMANDS) {
      if (normalized === cmd || normalized.includes(cmd)) return 'stop';
    }
    for (const cmd of SKIP_COMMANDS) {
      if (normalized === cmd || normalized.includes(cmd)) return 'skip';
    }
    for (const cmd of HINT_COMMANDS) {
      if (normalized === cmd || normalized.includes(cmd)) return 'hint';
    }
    for (const cmd of REPEAT_COMMANDS) {
      if (normalized === cmd || normalized.includes(cmd)) return 'repeat';
    }
  }

  return null;
}

/**
 * Checks if the user spoke a turn-ending done-phrase and returns the cleaned answer text without the trailing phrase.
 */
export function detectDonePhrase(text: string): { isDone: boolean; cleanedText: string } {
  const trimmed = text.trim();
  if (!trimmed) return { isDone: false, cleanedText: '' };

  const lower = trimmed.toLowerCase().replace(/[.,!?;।]+$/g, '').trim();

  for (const phrase of DONE_PHRASES) {
    if (lower === phrase) {
      return { isDone: true, cleanedText: '' };
    }
    const suffixPattern = new RegExp(`(?:^|\\s+)${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'iu');
    if (suffixPattern.test(lower)) {
      const stripped = trimmed
        .replace(/[.,!?;।]+$/g, '')
        .replace(suffixPattern, '')
        .trim();
      return { isDone: true, cleanedText: stripped };
    }
  }

  return { isDone: false, cleanedText: trimmed };
}
