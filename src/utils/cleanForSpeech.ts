export type SpeechLanguage = 'en' | 'hi' | 'hinglish';

export interface CleanedSpeech {
  text: string;
  sentences: string[];
}

const EN_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen',
];

const EN_TENS = [
  '', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety',
];

const HI_SMALL: Record<number, string> = {
  0: 'शून्य',
  1: 'एक',
  2: 'दो',
  3: 'तीन',
  4: 'चार',
  5: 'पांच',
  6: 'छह',
  7: 'सात',
  8: 'आठ',
  9: 'नौ',
  10: 'दस',
  11: 'ग्यारह',
  12: 'बारह',
  13: 'तेरह',
  14: 'चौदह',
  15: 'पंद्रह',
  16: 'सोलह',
  17: 'सत्रह',
  18: 'अठारह',
  19: 'उन्नीस',
  20: 'बीस',
  25: 'पच्चीस',
  30: 'तीस',
  40: 'चालीस',
  50: 'पचास',
  60: 'साठ',
  70: 'सत्तर',
  80: 'अस्सी',
  90: 'नब्बे',
  100: 'सौ',
};

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

export function smallIntToWords(n: number, lang: SpeechLanguage = 'en'): string {
  if (!Number.isInteger(n) || n < 0 || n > 100) {
    return String(n);
  }
  if (lang === 'hi' && HI_SMALL[n]) {
    return HI_SMALL[n];
  }
  if (n < 20) return EN_ONES[n];
  if (n === 100) return 'one hundred';
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return ones === 0 ? EN_TENS[tens] : `${EN_TENS[tens]} ${EN_ONES[ones]}`;
}

function convertSmallNumbersToWords(input: string, lang: SpeechLanguage): string {
  // Normalize Devanagari digits to ASCII first for uniform small-number handling
  let text = input.replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] ?? d);

  // Convert simple ratios like 1/5 or 8/10 before slash replacement
  text = text.replace(/\b(\d{1,3})\s*\/\s*(\d{1,3})\b/g, (match, aStr: string, bStr: string) => {
    const a = Number.parseInt(aStr, 10);
    const b = Number.parseInt(bStr, 10);
    if (a >= 0 && a <= 100 && b >= 1 && b <= 100) {
      const connector = lang === 'hi' ? 'में से' : 'out of';
      return `${smallIntToWords(a, lang)} ${connector} ${smallIntToWords(b, lang)}`;
    }
    return match;
  });

  // Convert simple decimals like 7.5 or 8.2 (score values 0.0 - 100.9)
  text = text.replace(/\b(\d{1,2})\.(\d)\b/g, (match, wholeStr: string, decStr: string) => {
    const whole = Number.parseInt(wholeStr, 10);
    const dec = Number.parseInt(decStr, 10);
    if (whole >= 0 && whole <= 100 && dec >= 0 && dec <= 9) {
      const pointWord = lang === 'hi' ? 'दशमलव' : 'point';
      return `${smallIntToWords(whole, lang)} ${pointWord} ${smallIntToWords(dec, lang)}`;
    }
    return match;
  });

  // Convert standalone small integers 0..100 (leave years like 2026 or large IDs untouched)
  text = text.replace(/\b(\d{1,3})\b/g, (match, numStr: string) => {
    const value = Number.parseInt(numStr, 10);
    if (value >= 0 && value <= 100) {
      return smallIntToWords(value, lang);
    }
    return match;
  });

  return text;
}

/**
 * Splits cleaned spoken text into natural sentences for sequential TTS playback.
 */
export function splitIntoSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  // Protect common short abbreviations from splitting
  const protectedText = normalized.replace(
    /\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|e\.g|i\.e)\./gi,
    '$1__DOT__'
  );

  const rawParts = protectedText
    .split(/(?<=[.!?।])\s+/)
    .map((part) => part.replace(/__DOT__/g, '.').trim())
    .filter(Boolean);

  return rawParts.length > 0 ? rawParts : [normalized];
}

/**
 * Cleans any text so it sounds completely natural when spoken aloud:
 * - Strips emojis, markdown syntax, brackets, dashes, and awkward symbols
 * - Converts slashes into natural spoken connectors
 * - Converts small numbers (0-100 and simple decimals) to words
 * - Splits into clean sentences for sequential synthesis
 */
export function cleanForSpeech(
  rawText: string,
  lang: SpeechLanguage = 'en'
): CleanedSpeech {
  if (!rawText || typeof rawText !== 'string') {
    return { text: '', sentences: [] };
  }

  let text = rawText;

  // 1. Strip emojis, pictographs, and variation selectors
  text = text.replace(/[\p{Extended_Pictographic}\uFE0E\uFE0F\u200D]/gu, '');

  // 2. Strip markdown links [label](url) -> label
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  // 3. Strip markdown headings, blockquotes, and list bullets at line starts
  text = text
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '');

  // 4. Strip inline markdown markers (**bold**, *italic*, __bold__, _italic_, `code`, ~~strike~~)
  text = text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_`~#]/g, '');

  // 5. Convert small numbers (including X/Y ratios and decimals) to spoken words
  text = convertSmallNumbersToWords(text, lang);

  // 6. Replace brackets/parentheses cleanly without dropping readable words inside them
  text = text.replace(/[()[\]{}<>]/g, ' ');

  // 7. Replace arrows, pipes, bullets, and em/en/double dashes with natural pauses
  text = text
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s*--\s*/g, ', ')
    .replace(/\s*[→←↔⇒|•·]\s*/g, ', ')
    // Hyphens surrounded by spaces -> comma pause; intra-word hyphens (non-tech) -> space
    .replace(/\s+-\s+/g, ', ')
    .replace(/([A-Za-z\u0900-\u097F])-([A-Za-z\u0900-\u097F])/g, '$1 $2');

  // 8. Replace slashes with natural spoken connectors
  text = text
    .replace(/\bAI\s*\/\s*ML\b/gi, 'AI and ML')
    .replace(/\bUI\s*\/\s*UX\b/gi, 'UI and UX')
    .replace(/\bCI\s*\/\s*CD\b/gi, 'CI and CD')
    .replace(/\s*\/\s*/g, lang === 'hi' ? ' या ' : ' or ');

  // 9. Remove remaining spoken-unfriendly symbols (& -> and, % -> percent, strip @ ^ $ etc.)
  text = text
    .replace(/\s*&\s*/g, lang === 'hi' ? ' और ' : ' and ')
    .replace(/%/g, lang === 'hi' ? ' प्रतिशत' : ' percent')
    .replace(/[@^$\\=+]/g, ' ');

  // 10. Clean up whitespace and stray/repeated punctuation
  text = text
    .replace(/\r?\n+/g, '. ')
    .replace(/\s+([,.;!?।])/g, '$1')
    .replace(/,\s*,+/g, ', ')
    .replace(/,\s*([.!?।])/g, '$1')
    .replace(/([.!?।])\s*,/g, '$1 ')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip stray leading punctuation
  text = text.replace(/^[,;:\s]+/, '').trim();

  const sentences = splitIntoSentences(text);
  return {
    text: sentences.join(' '),
    sentences,
  };
}

export function cleanTextForSpeech(rawText: string, lang: SpeechLanguage = 'en'): string {
  return cleanForSpeech(rawText, lang).text;
}
