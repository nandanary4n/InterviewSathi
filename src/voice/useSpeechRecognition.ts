import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onresult: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export interface UseSpeechRecognitionResult {
  interimText: string;
  finalText: string;
  isListening: boolean;
  lastSpeechTime: number | null;
  isSupported: boolean;
  isRecorderMode: boolean;
  permissionDenied: boolean;
  errorMessage: string | null;
  startListening: (overrideLang?: Language) => void;
  stopListening: () => void;
  resetTranscript: () => void;
  retryPermission: () => void;
  warmUpMic: () => void;
}

function mapRecognitionLang(lang: Language | null): string {
  if (lang === 'hi') return 'hi-IN';
  return 'en-IN';
}

async function blobToBase64(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function useSpeechRecognition(
  lang: Language | null,
  onSpeechDetected?: () => void,
  options?: { sarvamSttEnabled?: boolean; preferSarvamStt?: boolean }
): UseSpeechRecognitionResult {
  const sarvamSttEnabled = Boolean(options?.sarvamSttEnabled);
  const preferSarvamStt = Boolean(options?.preferSarvamStt);

  const [interimText, setInterimText] = useState('');
  const [finalText, setFinalText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [lastSpeechTime, setLastSpeechTime] = useState<number | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasWebSpeech =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const hasMediaRecorder =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof window.MediaRecorder === 'function';

  const isIos =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  // Fast live Web Speech API on Chrome/Edge/Android; Sarvam MediaRecorder on iOS/Firefox/Safari or if Web Speech blinks
  const isRecorderMode =
    sarvamSttEnabled && hasMediaRecorder && (!hasWebSpeech || isIos || preferSarvamStt);
  const isSupported = hasWebSpeech || (sarvamSttEnabled && hasMediaRecorder);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderMimeRef = useRef<string>(isIos ? 'audio/mp4' : 'audio/webm');
  const silenceMonitorRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const shouldListenRef = useRef(false);
  const forceRecorderFallbackRef = useRef(false);
  const lastStartAtRef = useRef(0);
  const rapidEndCountRef = useRef(0);
  const transcriptEpochRef = useRef(0);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const langRef = useRef<Language | null>(lang);
  const onSpeechDetectedRef = useRef(onSpeechDetected);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    onSpeechDetectedRef.current = onSpeechDetected;
  }, [onSpeechDetected]);

  useEffect(() => {
    if (!isSupported) {
      setErrorMessage('Voice works best in Google Chrome or Microsoft Edge');
    } else {
      setErrorMessage((prev) =>
        prev === 'Voice works best in Google Chrome or Microsoft Edge' ? null : prev
      );
    }
  }, [isSupported]);

  const clearRestartTimer = () => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  };

  const stopMediaRecorder = useCallback(async (transcribeOnStop: boolean) => {
    if (silenceMonitorRef.current) {
      clearInterval(silenceMonitorRef.current);
      silenceMonitorRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;

    if (recorder && recorder.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
        try {
          recorder.stop();
        } catch {
          resolve();
        }
      });
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    if (transcribeOnStop && audioChunksRef.current.length > 0) {
      const epochAtStop = transcriptEpochRef.current;
      const chunks = audioChunksRef.current;
      audioChunksRef.current = [];
      const mimeType = chunks[0]?.type || recorderMimeRef.current || 'audio/webm';
      const blob = new Blob(chunks, { type: mimeType });
      if (blob.size > 400) {
        try {
          setInterimText('Transcribing with Sarvam Saaras…');
          const audioBase64 = await blobToBase64(blob);
          const res = await fetch('/api/sarvam/stt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64,
              mimeType,
              lang: langRef.current ?? 'hinglish',
            }),
          });
          if (res.ok && transcriptEpochRef.current === epochAtStop) {
            const data = (await res.json()) as { transcript?: string };
            if (data.transcript?.trim()) {
              setFinalText((prev) => `${prev ? `${prev} ` : ''}${data.transcript!.trim()}`.trim());
              // Offset by 1500ms so App.tsx submits immediately after 1.8s silence + STT
              setLastSpeechTime(Date.now() - 1500);
              onSpeechDetectedRef.current?.();
            } else {
              setErrorMessage('Did not catch any words — tap the mic to speak again.');
            }
          } else if (!res.ok && transcriptEpochRef.current === epochAtStop) {
            setErrorMessage('Voice transcription unavailable — tap the mic or use "Type instead".');
          }
        } catch {
          // Graceful fallback — user can retry or use Type instead
        } finally {
          if (transcriptEpochRef.current === epochAtStop) {
            setInterimText('');
          }
        }
      }
    } else {
      audioChunksRef.current = [];
    }
  }, []);

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    clearRestartTimer();
    const rec = recognitionRef.current;
    if (rec) {
      recognitionRef.current = null;
      try {
        rec.onend = null;
        rec.onerror = null;
        rec.onresult = null;
        rec.abort();
      } catch {
        // Ignore abort race conditions
      }
    }
    if (mediaRecorderRef.current) {
      void stopMediaRecorder(true);
    }
    setIsListening(false);
    setInterimText('');
  }, [stopMediaRecorder]);

  const resetTranscript = useCallback(() => {
    transcriptEpochRef.current += 1;
    setFinalText('');
    setInterimText('');
    setLastSpeechTime(null);
  }, []);

  const startSarvamRecorder = useCallback(async () => {
    if (!hasMediaRecorder) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      if (recorder.mimeType) {
        recorderMimeRef.current = recorder.mimeType;
      }
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setIsListening(true);
      setPermissionDenied(false);
      setErrorMessage(null);

      // Auto-stop after 1.8s of silence once the user has spoken (works on iOS, Safari, Firefox)
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
          }
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);
          let heardVoice = false;
          let voiceHits = 0;
          let lastVoiceAt = Date.now();

          silenceMonitorRef.current = setInterval(() => {
            if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') return;
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) sum += data[i];
            const avg = sum / data.length;
            if (avg > 6) {
              voiceHits += 1;
              if (voiceHits >= 2 && !heardVoice) {
                heardVoice = true;
                onSpeechDetectedRef.current?.();
              }
              lastVoiceAt = Date.now();
            } else {
              voiceHits = 0;
              if (heardVoice && Date.now() - lastVoiceAt >= 1200) {
                shouldListenRef.current = false;
                setIsListening(false);
                void stopMediaRecorder(true);
              }
            }
          }, 150);
        } catch {
          // If AudioContext fails, user can still tap Mic Orb or Done to stop & transcribe
        }
      }
    } catch {
      shouldListenRef.current = false;
      setPermissionDenied(true);
      setIsListening(false);
      setErrorMessage(
        'Microphone access was blocked. Allow microphone permission to speak, or tap "Type instead".'
      );
    }
  }, [hasMediaRecorder, stopMediaRecorder]);

  const startInternal = useCallback(
    (targetLang: Language | null) => {
      if (!isSupported) {
        setErrorMessage('Voice works best in Google Chrome or Microsoft Edge');
        return;
      }

      // Use Sarvam Saaras v3 MediaRecorder when Web Speech API is unavailable, on iOS, when preferred, or after Web Speech blink loop
      if (isRecorderMode || (forceRecorderFallbackRef.current && sarvamSttEnabled && hasMediaRecorder)) {
        void startSarvamRecorder();
        return;
      }

      const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Ctor) return;

      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }

      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = mapRecognitionLang(targetLang);

      recognition.onstart = () => {
        lastStartAtRef.current = Date.now();
        setIsListening(true);
        setPermissionDenied(false);
        setErrorMessage(null);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        rapidEndCountRef.current = 0;
        let nextInterim = '';
        let newlyFinal = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0]?.transcript ?? '';
          if (result.isFinal) {
            newlyFinal += `${transcript} `;
          } else {
            nextInterim += transcript;
          }
        }

        const now = Date.now();
        if (newlyFinal.trim() || nextInterim.trim()) {
          setLastSpeechTime(now);
          onSpeechDetectedRef.current?.();
        }

        if (newlyFinal.trim()) {
          setFinalText((prev) => `${prev ? `${prev} ` : ''}${newlyFinal.trim()}`.trim());
        }
        setInterimText(nextInterim.trim());
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          shouldListenRef.current = false;
          setPermissionDenied(true);
          setIsListening(false);
          setErrorMessage(
            'Microphone access was blocked. Allow microphone permission to speak, or tap "Type instead".'
          );
          return;
        }
        if (event.error === 'audio-capture') {
          shouldListenRef.current = false;
          setIsListening(false);
          setErrorMessage('No microphone detected. Check your mic or use "Type instead".');
          return;
        }
        if (event.error === 'network') {
          setErrorMessage('Voice recognition needs an active internet connection. Use "Type instead" if needed.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimText('');
        if (shouldListenRef.current) {
          const lastedMs = Date.now() - lastStartAtRef.current;
          if (lastedMs < 1500) {
            rapidEndCountRef.current += 1;
          } else {
            rapidEndCountRef.current = 0;
          }

          // Stop Blue/Orange blinking loop: auto-switch to Sarvam MediaRecorder if available
          if (rapidEndCountRef.current >= 2) {
            if (sarvamSttEnabled && hasMediaRecorder) {
              forceRecorderFallbackRef.current = true;
              void startSarvamRecorder();
              return;
            }
            shouldListenRef.current = false;
            setErrorMessage('Browser voice could not stay active. Tap the mic or use "Type instead".');
            return;
          }

          clearRestartTimer();
          restartTimerRef.current = setTimeout(() => {
            if (shouldListenRef.current) {
              startInternal(langRef.current);
            }
          }, 220);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        // Retry once after 250ms in case previous SpeechRecognition session is still tearing down
        if (shouldListenRef.current) {
          clearRestartTimer();
          restartTimerRef.current = setTimeout(() => {
            if (shouldListenRef.current) {
              startInternal(langRef.current);
            }
          }, 250);
        }
      }
    },
    [hasMediaRecorder, isRecorderMode, isSupported, sarvamSttEnabled, startSarvamRecorder]
  );

  const startListening = useCallback(
    (overrideLang?: Language) => {
      if (!isSupported) return;
      if (overrideLang) {
        langRef.current = overrideLang;
      }
      // Ensure every new listening turn starts with a clean transcript
      transcriptEpochRef.current += 1;
      setFinalText('');
      setInterimText('');
      setLastSpeechTime(null);
      shouldListenRef.current = true;
      setPermissionDenied(false);
      startInternal(overrideLang ?? langRef.current);
    },
    [isSupported, startInternal]
  );

  const retryPermission = useCallback(() => {
    setPermissionDenied(false);
    setErrorMessage(null);
    startListening();
  }, [startListening]);

  const warmUpMic = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        stream.getTracks().forEach((t) => t.stop());
        setPermissionDenied(false);
      })
      .catch((err: unknown) => {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setPermissionDenied(true);
          setErrorMessage(
            'Microphone access was blocked. Allow microphone permission to speak, or tap "Type instead".'
          );
        }
      });
  }, []);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    interimText,
    finalText,
    isListening,
    lastSpeechTime,
    isSupported,
    isRecorderMode,
    permissionDenied,
    errorMessage,
    startListening,
    stopListening,
    resetTranscript,
    retryPermission,
    warmUpMic,
  };
}
