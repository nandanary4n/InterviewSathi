import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../types';
import { cleanForSpeech } from '../utils/cleanForSpeech';

export interface UseSpeechOptions {
  sarvamEnabled?: boolean;
  speaker?: string;
}

export interface SpeakCallOptions {
  voiceId?: string;
  speaker?: string;
}

export interface SpeechSegment {
  text: string;
  lang: Language;
  voiceId?: string;
  speaker?: string;
}

export interface UseSpeechResult {
  isSpeaking: boolean;
  currentText: string;
  spokenWordIndex: number;
  activeEngine: 'prerecorded' | 'sarvam' | 'browser';
  speak: (
    text: string,
    lang: Language,
    optionsOrSpeaker?: string | SpeakCallOptions
  ) => Promise<void>;
  speakSequence: (segments: SpeechSegment[]) => Promise<void>;
  cancel: () => void;
  unlockAudio: () => void;
}

interface ManifestEntry {
  id: string;
  lang: Language;
  text: string;
  cleanedText: string;
  file: string;
}

interface AudioManifest {
  version: number;
  model?: string;
  speaker?: string;
  entries?: Record<string, ManifestEntry>;
}

const SENTENCE_GAP_MS = 200;
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const FEMALE_VOICE_HINTS = [
  'neerja',
  'swara',
  'heera',
  'veena',
  'lekha',
  'priya',
  'aditi',
  'kavya',
  'raveena',
  'samantha',
  'zira',
  'karen',
  'moira',
  'victoria',
  'tessa',
  'google हिन्दी',
  'google uk english female',
  'female',
  'woman',
];

const MALE_VOICE_HINTS = ['ravi', 'prabhat', 'madhur', 'david', 'mark', 'daniel', 'male', 'alex'];

function normalizeLookupText(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

function findWordIndexAtChar(text: string, charIndex: number): number {
  const words = text.trim().split(/\s+/);
  let cursor = 0;
  for (let i = 0; i < words.length; i++) {
    const start = text.indexOf(words[i], cursor);
    if (start === -1) break;
    const end = start + words[i].length;
    if (charIndex <= end) {
      return i;
    }
    cursor = end;
  }
  return Math.max(0, words.length - 1);
}

function countCaptionWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0;
}

/**
 * Scores available browser TTS voices, strongly preferring natural female Indian English / Hindi voices.
 */
function selectBestFemaleVoice(
  voices: SpeechSynthesisVoice[],
  lang: Language
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const preferredLangPrefixes =
    lang === 'hi' ? ['hi-in', 'hi', 'en-in', 'en'] : ['en-in', 'en-gb', 'en-us', 'en'];

  let bestVoice: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;

  for (const voice of voices) {
    const vLang = voice.lang.toLowerCase();
    const vName = voice.name.toLowerCase();
    let score = 0;

    const langIdx = preferredLangPrefixes.findIndex((p) => vLang === p || vLang.startsWith(p));
    if (langIdx !== -1) {
      score += (preferredLangPrefixes.length - langIdx) * 30;
    }

    if (FEMALE_VOICE_HINTS.some((hint) => vName.includes(hint))) {
      score += 45;
    }
    if (vName.includes('natural') || vName.includes('neural') || vName.includes('google')) {
      score += 18;
    }
    if (MALE_VOICE_HINTS.some((hint) => vName.includes(hint))) {
      score -= 35;
    }

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestVoice ?? voices[0];
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

/**
 * Voice synthesis hook implementing the 3-tier waterfall:
 *   1. Pre-recorded audio file (public/audio/{lang}/{id}.wav via manifest.json)
 *   2. Server /api/tts (Sarvam Bulbul v3 per sentence with 200ms gaps)
 *   3. Natural female browser voice fallback (per sentence with 200ms gaps)
 * Runs cleanForSpeech() on all spoken text and keeps word-highlighted captions in sync.
 */
export function useSpeech(options?: UseSpeechOptions): UseSpeechResult {
  const sarvamEnabled = Boolean(options?.sarvamEnabled);
  const defaultSpeaker = (options?.speaker || 'priya').toLowerCase();

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentText, setCurrentText] = useState('');
  const [spokenWordIndex, setSpokenWordIndex] = useState(-1);
  const [activeEngine, setActiveEngine] = useState<'prerecorded' | 'sarvam' | 'browser'>(
    sarvamEnabled ? 'sarvam' : 'browser'
  );

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const manifestRef = useRef<AudioManifest | null>(null);
  const manifestByTextRef = useRef<Map<string, ManifestEntry>>(new Map());
  const sessionTokenRef = useRef<number>(0);

  const activeCancelRef = useRef<(() => void) | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const persistentAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef(false);
  const audioUrlRef = useRef<string | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const sarvamEnabledRef = useRef(sarvamEnabled);
  const defaultSpeakerRef = useRef(defaultSpeaker);

  useEffect(() => {
    sarvamEnabledRef.current = sarvamEnabled;
    setActiveEngine(sarvamEnabled ? 'sarvam' : 'browser');
  }, [sarvamEnabled]);

  useEffect(() => {
    defaultSpeakerRef.current = defaultSpeaker;
  }, [defaultSpeaker]);

  // Load pre-recorded audio manifest once on mount
  useEffect(() => {
    let active = true;
    fetch('/audio/manifest.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AudioManifest | null) => {
        if (!active || !data || !data.entries) return;
        manifestRef.current = data;
        const byText = new Map<string, ManifestEntry>();
        for (const entry of Object.values(data.entries)) {
          if (entry?.cleanedText && entry?.file) {
            byText.set(`${entry.lang}:${entry.cleanedText}`, entry);
          }
        }
        manifestByTextRef.current = byText;
      })
      .catch(() => {
        // Manifest optional — falls through smoothly to /api/tts or browser voice
      });
    return () => {
      active = false;
    };
  }, []);

  // Load browser speech synthesis voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  const cleanupCurrentPlayback = useCallback(() => {
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (gapTimerRef.current) {
      clearTimeout(gapTimerRef.current);
      gapTimerRef.current = null;
    }
    if (wordTimerRef.current) {
      clearInterval(wordTimerRef.current);
      wordTimerRef.current = null;
    }
    if (fetchAbortRef.current) {
      fetchAbortRef.current.abort();
      fetchAbortRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.src = '';
      } catch {
        // ignore
      }
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, []);

  const cancel = useCallback(() => {
    sessionTokenRef.current += 1;
    cleanupCurrentPlayback();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsSpeaking(false);
    setSpokenWordIndex(-1);
    if (activeCancelRef.current) {
      const fn = activeCancelRef.current;
      activeCancelRef.current = null;
      fn();
    }
  }, [cleanupCurrentPlayback]);

  const waitGap = useCallback((ms: number, token: number): Promise<boolean> => {
    return new Promise((resolve) => {
      if (sessionTokenRef.current !== token) {
        resolve(false);
        return;
      }
      gapTimerRef.current = setTimeout(() => {
        gapTimerRef.current = null;
        resolve(sessionTokenRef.current === token);
      }, ms);
    });
  }, []);

  const lookupPrerecordedFile = useCallback(
    (cleanedText: string, lang: Language, voiceId?: string, requestedSpeaker?: string): string | null => {
      const manifest = manifestRef.current;
      if (!manifest?.entries) return null;

      // If Sarvam live TTS is active and user explicitly chose a different speaker than the pre-recorded one, prefer live /api/tts
      if (
        sarvamEnabledRef.current &&
        requestedSpeaker &&
        manifest.speaker &&
        requestedSpeaker.toLowerCase() !== manifest.speaker.toLowerCase()
      ) {
        return null;
      }

      // 1. Exact ID lookup (lang:voiceId, falling back to en:voiceId for English bank questions)
      if (voiceId) {
        const direct = manifest.entries[`${lang}:${voiceId}`] ?? manifest.entries[`en:${voiceId}`];
        if (direct?.file && direct.file.startsWith('/audio/')) {
          return direct.file;
        }
      }

      // 2. Normalized text lookup
      const norm = normalizeLookupText(cleanedText);
      const byText =
        manifestByTextRef.current.get(`${lang}:${norm}`) ??
        manifestByTextRef.current.get(`en:${norm}`);
      if (byText?.file && byText.file.startsWith('/audio/')) {
        return byText.file;
      }

      return null;
    },
    []
  );

  const unlockAudio = useCallback(() => {
    if (typeof window === 'undefined' || audioUnlockedRef.current) return;
    try {
      if (!persistentAudioRef.current) {
        persistentAudioRef.current = new Audio();
      }
      const audio = persistentAudioRef.current;
      // Do not interrupt if real speech audio has already started on this element
      if (audioRef.current === audio && audio.src && !audio.src.startsWith('data:audio/wav')) {
        audioUnlockedRef.current = true;
        return;
      }
      audio.src = SILENT_WAV_DATA_URI;
      audio.muted = true;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (audio.src.startsWith('data:audio/wav')) {
            audio.pause();
          }
          audio.muted = false;
          audioUnlockedRef.current = true;
        }).catch(() => {
          audio.muted = false;
        });
      }
    } catch {
      // ignore
    }
  }, []);

  const playAudioSource = useCallback(
    (
      src: string,
      revokeOnEnd: boolean,
      wordOffset: number,
      wordCount: number,
      token: number
    ): Promise<boolean> => {
      return new Promise((resolve) => {
        if (sessionTokenRef.current !== token) {
          if (revokeOnEnd) URL.revokeObjectURL(src);
          resolve(false);
          return;
        }

        if (!persistentAudioRef.current) {
          persistentAudioRef.current = new Audio();
        }
        const audio = persistentAudioRef.current;
        audio.onended = null;
        audio.onerror = null;
        audio.muted = false;
        audio.src = src;
        audioRef.current = audio;
        if (revokeOnEnd) {
          audioUrlRef.current = src;
        }

        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          if (wordTimerRef.current) {
            clearInterval(wordTimerRef.current);
            wordTimerRef.current = null;
          }
          if (revokeOnEnd && audioUrlRef.current === src) {
            URL.revokeObjectURL(src);
            audioUrlRef.current = null;
          }
          if (audioRef.current === audio) {
            audioRef.current = null;
          }
          if (activeCancelRef.current === cancelThis) {
            activeCancelRef.current = null;
          }
          resolve(ok);
        };

        const cancelThis = () => finish(false);
        activeCancelRef.current = cancelThis;

        if (wordCount > 0) {
          setSpokenWordIndex(wordOffset);
          wordTimerRef.current = setInterval(() => {
            if (!audio.duration || !Number.isFinite(audio.duration)) return;
            const progress = Math.min(0.999, Math.max(0, audio.currentTime / audio.duration));
            setSpokenWordIndex(wordOffset + Math.floor(progress * wordCount));
          }, 80);
        }

        audio.onended = () => {
          if (wordCount > 0) {
            setSpokenWordIndex(wordOffset + wordCount - 1);
          }
          finish(true);
        };
        audio.onerror = () => finish(false);

        audio.play().catch(() => finish(false));
      });
    },
    []
  );

  const fetchServerTtsSentence = useCallback(
    async (
      sentence: string,
      lang: Language,
      speaker: string,
      token: number
    ): Promise<{ blobUrl: string } | null> => {
      if (sessionTokenRef.current !== token) return null;

      const controller = new AbortController();
      fetchAbortRef.current = controller;
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: sentence, lang, speaker, pace: 1.0 }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        if (controller.signal.aborted || sessionTokenRef.current !== token) return null;
        if (!res.ok) return null;

        const payload = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!payload.audioBase64) return null;

        const blobUrl = base64ToBlobUrl(payload.audioBase64, payload.mimeType || 'audio/wav');
        return { blobUrl };
      } catch {
        clearTimeout(timeoutId);
        return null;
      } finally {
        if (fetchAbortRef.current === controller) {
          fetchAbortRef.current = null;
        }
      }
    },
    []
  );

  const speakSentenceWithBrowser = useCallback(
    (
      sentence: string,
      lang: Language,
      wordOffset: number,
      wordCount: number,
      token: number
    ): Promise<boolean> => {
      setActiveEngine('browser');

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return new Promise((resolve) => {
          if (sessionTokenRef.current !== token) {
            resolve(false);
            return;
          }
          setSpokenWordIndex(wordOffset);
          fallbackTimerRef.current = setTimeout(() => {
            fallbackTimerRef.current = null;
            resolve(sessionTokenRef.current === token);
          }, 260);
        });
      }

      return new Promise((resolve) => {
        if (sessionTokenRef.current !== token) {
          resolve(false);
          return;
        }

        let started = false;
        let settled = false;
        let maxDurationTimer: ReturnType<typeof setTimeout> | null = null;

        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          if (fallbackTimerRef.current) {
            clearTimeout(fallbackTimerRef.current);
            fallbackTimerRef.current = null;
          }
          if (maxDurationTimer) {
            clearTimeout(maxDurationTimer);
            maxDurationTimer = null;
          }
          if (activeCancelRef.current === cancelThis) {
            activeCancelRef.current = null;
          }
          resolve(ok);
        };

        const cancelThis = () => finish(false);
        activeCancelRef.current = cancelThis;

        const utterance = new SpeechSynthesisUtterance(sentence);
        const voices = voicesRef.current.length
          ? voicesRef.current
          : window.speechSynthesis.getVoices();
        const chosenVoice = selectBestFemaleVoice(voices, lang);
        if (chosenVoice) {
          utterance.voice = chosenVoice;
          utterance.lang = chosenVoice.lang;
        } else {
          utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
        }

        utterance.rate = 0.98;
        utterance.pitch = 1.02;

        utterance.onstart = () => {
          started = true;
          if (fallbackTimerRef.current) {
            clearTimeout(fallbackTimerRef.current);
            fallbackTimerRef.current = null;
          }
          setSpokenWordIndex(wordOffset);
        };

        utterance.onboundary = (event: SpeechSynthesisEvent) => {
          if (event.name === 'word' || typeof event.charIndex === 'number') {
            const localIdx = findWordIndexAtChar(sentence, event.charIndex);
            setSpokenWordIndex(wordOffset + Math.min(Math.max(0, wordCount - 1), localIdx));
          }
        };

        utterance.onend = () => finish(true);
        utterance.onerror = () => finish(true);

        try {
          window.speechSynthesis.speak(utterance);
        } catch {
          finish(true);
          return;
        }

        // Safety fallback for headless / voice-less environments
        fallbackTimerRef.current = setTimeout(() => {
          if (!started && !settled) {
            try {
              window.speechSynthesis.cancel();
            } catch {
              // ignore
            }
            finish(true);
          }
        }, 2000);

        // Hard cap so hung Chrome speechSynthesis never locks isSpeaking forever
        maxDurationTimer = setTimeout(() => {
          if (!settled) {
            try {
              window.speechSynthesis.cancel();
            } catch {
              // ignore
            }
            finish(true);
          }
        }, 15000);
      });
    },
    []
  );

  const speakSingleSegment = useCallback(
    async (
      segment: SpeechSegment,
      segmentWordOffset: number,
      segmentWordCount: number,
      token: number
    ): Promise<boolean> => {
      if (sessionTokenRef.current !== token) return false;

      const cleaned = cleanForSpeech(segment.text, segment.lang);
      if (!cleaned.text || cleaned.sentences.length === 0) return true;

      const speaker = (segment.speaker || defaultSpeakerRef.current).toLowerCase();

      // Tier 1: Pre-recorded audio file (public/audio/{lang}/{id}.wav)
      const prerecordedFile = lookupPrerecordedFile(
        cleaned.text,
        segment.lang,
        segment.voiceId,
        speaker
      );
      if (prerecordedFile) {
        setActiveEngine('prerecorded');
        const played = await playAudioSource(
          prerecordedFile,
          false,
          segmentWordOffset,
          segmentWordCount,
          token
        );
        if (sessionTokenRef.current !== token) return false;
        if (played) return true;
      }

      // Compute proportional caption word ranges per sentence so word highlight stays synced
      const sentences = cleaned.sentences;
      const sentenceCleanedWordCounts = sentences.map((s) => Math.max(1, countCaptionWords(s)));
      const totalCleanedWords = sentenceCleanedWordCounts.reduce((sum, n) => sum + n, 0);

      let cursor = segmentWordOffset;
      const sentenceRanges = sentences.map((s, idx) => {
        const allocated =
          idx === sentences.length - 1
            ? Math.max(1, segmentWordOffset + segmentWordCount - cursor)
            : Math.max(1, Math.round((sentenceCleanedWordCounts[idx] / totalCleanedWords) * segmentWordCount));
        const range = { sentence: s, offset: cursor, count: allocated };
        cursor += allocated;
        return range;
      });

      // Tier 2: /api/tts (Sarvam Bulbul v3) — synthesize whole short segment in one call to keep voice consistent
      if (sarvamEnabledRef.current) {
        if (cleaned.text.length <= 500) {
          const singleAudio = await fetchServerTtsSentence(cleaned.text, segment.lang, speaker, token);
          if (sessionTokenRef.current !== token) {
            if (singleAudio) URL.revokeObjectURL(singleAudio.blobUrl);
            return false;
          }
          if (singleAudio) {
            setActiveEngine('sarvam');
            const played = await playAudioSource(
              singleAudio.blobUrl,
              true,
              segmentWordOffset,
              segmentWordCount,
              token
            );
            if (sessionTokenRef.current !== token) return false;
            if (played) return true;
          }
        }

        let serverFailed = false;
        // Prefetch first sentence
        let nextFetchPromise: Promise<{ blobUrl: string } | null> | null =
          fetchServerTtsSentence(sentenceRanges[0].sentence, segment.lang, speaker, token);

        for (let i = 0; i < sentenceRanges.length; i++) {
          if (sessionTokenRef.current !== token) return false;

          const currentFetch = nextFetchPromise;
          // Prefetch next sentence while fetching/playing current to keep pauses crisp at ~200ms
          nextFetchPromise =
            i + 1 < sentenceRanges.length
              ? fetchServerTtsSentence(sentenceRanges[i + 1].sentence, segment.lang, speaker, token)
              : null;

          const audioData = currentFetch ? await currentFetch : null;
          if (sessionTokenRef.current !== token) {
            if (audioData) URL.revokeObjectURL(audioData.blobUrl);
            return false;
          }

          if (!audioData) {
            serverFailed = true;
            // Play remaining sentences from i onward via Tier 3 browser fallback
            for (let j = i; j < sentenceRanges.length; j++) {
              if (sessionTokenRef.current !== token) return false;
              const r = sentenceRanges[j];
              await speakSentenceWithBrowser(r.sentence, segment.lang, r.offset, r.count, token);
              if (j < sentenceRanges.length - 1) {
                const ok = await waitGap(SENTENCE_GAP_MS, token);
                if (!ok) return false;
              }
            }
            break;
          }

          setActiveEngine('sarvam');
          const played = await playAudioSource(
            audioData.blobUrl,
            true,
            sentenceRanges[i].offset,
            sentenceRanges[i].count,
            token
          );

          if (sessionTokenRef.current !== token) return false;

          if (!played) {
            // Autoplay blocked or codec error -> fall back to browser voice for remaining sentences
            serverFailed = true;
            for (let j = i; j < sentenceRanges.length; j++) {
              if (sessionTokenRef.current !== token) return false;
              const r = sentenceRanges[j];
              await speakSentenceWithBrowser(r.sentence, segment.lang, r.offset, r.count, token);
              if (j < sentenceRanges.length - 1) {
                const ok = await waitGap(SENTENCE_GAP_MS, token);
                if (!ok) return false;
              }
            }
            break;
          }

          if (i < sentenceRanges.length - 1) {
            const ok = await waitGap(SENTENCE_GAP_MS, token);
            if (!ok) return false;
          }
        }

        if (!serverFailed) return true;
        return sessionTokenRef.current === token;
      }

      // Tier 3: Natural female browser voice fallback — sequential per sentence with 200ms gap
      for (let i = 0; i < sentenceRanges.length; i++) {
        if (sessionTokenRef.current !== token) return false;
        const r = sentenceRanges[i];
        await speakSentenceWithBrowser(r.sentence, segment.lang, r.offset, r.count, token);
        if (i < sentenceRanges.length - 1) {
          const ok = await waitGap(SENTENCE_GAP_MS, token);
          if (!ok) return false;
        }
      }

      return sessionTokenRef.current === token;
    },
    [
      fetchServerTtsSentence,
      lookupPrerecordedFile,
      playAudioSource,
      speakSentenceWithBrowser,
      waitGap,
    ]
  );

  const speakSequence = useCallback(
    async (segments: SpeechSegment[]): Promise<void> => {
      const validSegments = segments.filter((s) => s.text.trim().length > 0);
      if (validSegments.length === 0) return;

      cancel();
      const token = sessionTokenRef.current;

      const combinedDisplayText = validSegments.map((s) => s.text.trim()).join(' ');
      setCurrentText(combinedDisplayText);
      setSpokenWordIndex(-1);
      setIsSpeaking(true);

      let wordOffset = 0;
      try {
        for (let i = 0; i < validSegments.length; i++) {
          if (sessionTokenRef.current !== token) break;
          const seg = validSegments[i];
          const segWords = countCaptionWords(seg.text);

          const ok = await speakSingleSegment(seg, wordOffset, segWords, token);
          wordOffset += segWords;

          if (!ok || sessionTokenRef.current !== token) break;

          if (i < validSegments.length - 1) {
            const gapOk = await waitGap(SENTENCE_GAP_MS, token);
            if (!gapOk) break;
          }
        }
      } finally {
        if (sessionTokenRef.current === token) {
          setIsSpeaking(false);
          setSpokenWordIndex(-1);
        }
      }
    },
    [cancel, speakSingleSegment, waitGap]
  );

  const speak = useCallback(
    async (
      text: string,
      lang: Language,
      optionsOrSpeaker?: string | SpeakCallOptions
    ): Promise<void> => {
      const cleanRaw = text.trim();
      if (!cleanRaw) return;

      const opts: SpeakCallOptions =
        typeof optionsOrSpeaker === 'string'
          ? { speaker: optionsOrSpeaker }
          : (optionsOrSpeaker ?? {});

      await speakSequence([
        {
          text: cleanRaw,
          lang,
          voiceId: opts.voiceId,
          speaker: opts.speaker,
        },
      ]);
    },
    [speakSequence]
  );

  useEffect(() => {
    return () => {
      cancel();
    };
  }, [cancel]);

  return {
    isSpeaking,
    currentText,
    spokenWordIndex,
    activeEngine,
    speak,
    speakSequence,
    cancel,
    unlockAudio,
  };
}
