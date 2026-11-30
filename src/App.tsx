import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createBrain } from './brain/brainFactory';
import type { LiveCoachCard } from './components/HintCard';
import { selectNextMainQuestion, updateTopicMemory } from './brain/DemoBrain';
import { Header } from './components/Header';
import { SettingsModal } from './components/SettingsModal';
import { ToastContainer } from './components/ToastContainer';
import { TranscriptPanel } from './components/TranscriptPanel';
import {
  GREETING_PROMPT,
  getAskNamePrompt,
  getAskRolePrompt,
  getAskWhatToChangePrompt,
  getConfirmPrompt,
  getInterviewCompleteMsg,
  getInterviewStartAck,
  getProcessExplanation,
  getSkipAck,
  getTrackClarifyPrompt,
  getVoicePreviewPrompt,
} from './data/prompts';
import { InterviewScreen } from './screens/InterviewScreen';
import { ReportScreen } from './screens/ReportScreen';
import { SetupScreen, type SetupUiStep } from './screens/SetupScreen';
import { WelcomeScreen } from './screens/WelcomeScreen';
import type {
  AppConfig,
  AppSettings,
  ExperienceLevel,
  FumbleEvent,
  InterviewReport,
  InterviewSession,
  Language,
  Question,
  ToastMessage,
  Track,
  TranscriptLine,
} from './types';
import { detectFillers, detectStumbleRepeat } from './utils/scoring';
import {
  loadPastSessions,
  loadSettings,
  saveSessionReport,
  saveSettings,
} from './utils/storage';
import { detectDonePhrase, detectGlobalCommand } from './utils/voiceCommands';
import { useSpeech } from './voice/useSpeech';
import { useSpeechRecognition } from './voice/useSpeechRecognition';

type AppScreen = 'welcome' | 'setup' | 'interview' | 'report';

const DEFAULT_CONFIG: AppConfig = {
  mode: 'demo',
  aiFeatures: false,
  reason: 'API_KEY_REQUIRED',
  languages: ['en', 'hi', 'hinglish'],
  comingSoon: ['Tamil', 'Telugu', 'Bengali', 'Marathi', 'Kannada', 'Gujarati'],
};

function formatTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [showDemoBanner, setShowDemoBanner] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Conversation flow state
  const [screen, setScreen] = useState<AppScreen>('welcome');
  const [setupStep, setSetupStep] = useState<SetupUiStep>('language');
  const [lang, setLang] = useState<Language>('hinglish');
  const [hasChosenLanguage, setHasChosenLanguage] = useState(false);

  // Setup profile
  const [candidateName, setCandidateName] = useState('Friend');
  const [candidateRole, setCandidateRole] = useState('Software Developer');
  const [candidateTrack, setCandidateTrack] = useState<Track>('tech');
  const [candidateLevel, setCandidateLevel] = useState<ExperienceLevel>('Fresher');
  const [setupTopics, setSetupTopics] = useState<Record<string, number>>({});

  // Live prompts, session, report, past sessions
  const [saathiText, setSaathiText] = useState(GREETING_PROMPT);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [pastSessions, setPastSessions] = useState<InterviewReport[]>(() => loadPastSessions());
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeHints, setActiveHints] = useState<LiveCoachCard[]>([]);

  // Refs for timers & preventing stale closures inside voice callbacks
  const answerStartTimeRef = useRef<number>(Date.now());
  const hintsShownForQuestionRef = useRef<number>(0);
  const fillerTimestampsRef = useRef<number[]>([]);
  const lastFillerCountRef = useRef<number>(0);
  const silenceHintTriggeredRef = useRef<boolean>(false);
  const submittingRef = useRef<boolean>(false);
  const screenRef = useRef<AppScreen>(screen);
  const sessionRef = useRef<InterviewSession | null>(session);
  const setupStepRef = useRef<SetupUiStep>(setupStep);
  const langRef = useRef<Language>(lang);
  const saathiTextRef = useRef<string>(saathiText);

  useEffect(() => { screenRef.current = screen; }, [screen]);
  useEffect(() => { sessionRef.current = session; }, [session]);
  useEffect(() => { setupStepRef.current = setupStep; }, [setupStep]);
  useEffect(() => { langRef.current = lang; }, [lang]);
  useEffect(() => { saathiTextRef.current = saathiText; }, [saathiText]);

  const addToast = useCallback((text: string, variant: ToastMessage['variant'] = 'info') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, text, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleLockedFeatureClick = useCallback(() => {
    addToast(
      'Add SARVAM_API_KEY or GEMINI_API_KEY to .env to unlock full AI mode. See README.',
      'warning'
    );
  }, [addToast]);

  // Load server config from GET /api/config
  useEffect(() => {
    let active = true;
    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AppConfig | null) => {
        if (active) {
          if (data && (data.mode === 'demo' || data.mode === 'full')) {
            setConfig(data);
          }
          setConfigLoaded(true);
        }
      })
      .catch(() => {
        if (active) setConfigLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Brain factory instance
  const brain = useMemo(
    () =>
      createBrain(config, {
        smartFollowUpsEnabled: settings.smartFollowUpsEnabled,
        onFallback: (msg) => addToast(msg, 'warning'),
      }),
    [config, settings.smartFollowUpsEnabled, addToast]
  );

  // Voice TTS & STT hooks (uses Sarvam Bulbul v3 female voice + Saaras v3 STT when SARVAM_API_KEY is active)
  const speech = useSpeech({
    sarvamEnabled: Boolean(config.sarvamVoice),
    speaker: settings.voiceSpeaker,
  });

  const handleSpeechDetected = useCallback(() => {
    // Barge-in if user starts speaking while Saathi is talking
    if (speech.isSpeaking) {
      speech.cancel();
    }
  }, [speech]);

  const recognition = useSpeechRecognition(
    hasChosenLanguage ? lang : null,
    handleSpeechDetected,
    {
      sarvamSttEnabled: Boolean(config.sarvamVoice),
      preferSarvamStt: settings.useSarvamStt,
    }
  );

  const appendTranscript = useCallback((speaker: 'saathi' | 'user', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const entry: TranscriptLine = {
      id: makeId(speaker),
      speaker,
      text: clean,
      timestamp: formatTime(),
    };
    setTranscript((prev) => [...prev, entry]);
    setSession((prev) => (prev ? { ...prev, transcript: [...prev.transcript, entry] } : prev));
  }, []);

  /**
   * Speaks Saathi text while pausing recognition so the app never hears itself,
   * then optionally resumes listening cleanly.
   */
  const speakAndListen = useCallback(
    async (
      text: string,
      speakLang: Language,
      options?: { listenAfter?: boolean; overrideRecLang?: Language; voiceId?: string; keepSilenceFlag?: boolean }
    ) => {
      const listenAfter = options?.listenAfter ?? true;
      recognition.stopListening();
      recognition.resetTranscript();
      setSaathiText(text);
      appendTranscript('saathi', text);

      await speech.speak(text, speakLang, { voiceId: options?.voiceId });

      // Reset turn timing & fumble trackers for the new user turn
      answerStartTimeRef.current = Date.now();
      if (!options?.keepSilenceFlag) {
        silenceHintTriggeredRef.current = false;
      }
      fillerTimestampsRef.current = [];
      lastFillerCountRef.current = 0;

      if (listenAfter && recognition.isSupported && !recognition.permissionDenied) {
        recognition.startListening(options?.overrideRecLang ?? speakLang);
      }
    },
    [appendTranscript, recognition, speech]
  );

  // Update persisted settings
  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  // =====================================================
  // INTERVIEW LIFECYCLE HANDLERS
  // =====================================================

  const finishInterviewAndBuildReport = useCallback(
    async (finalSession: InterviewSession) => {
      recognition.stopListening();
      speech.cancel();
      setIsProcessing(true);
      setActiveHints([]);

      try {
        const built = await brain.buildReport(finalSession);
        const updatedPast = saveSessionReport(built);
        setPastSessions(updatedPast);
        setReport(built);
        setScreen('report');

        const closingIntro = getInterviewCompleteMsg(finalSession.lang);
        appendTranscript('saathi', `${closingIntro} ${built.summary}`);
        await speech.speakSequence([
          { text: closingIntro, lang: finalSession.lang, voiceId: 'interview_complete' },
          { text: built.summary, lang: finalSession.lang },
        ]);

        // Listen on report screen for voice commands ("again" / "phir se")
        if (recognition.isSupported && !recognition.permissionDenied) {
          recognition.resetTranscript();
          recognition.startListening(finalSession.lang);
        }
      } finally {
        setIsProcessing(false);
        submittingRef.current = false;
      }
    },
    [appendTranscript, brain, recognition, speech]
  );

  const startInterviewSession = useCallback(
    async (profile: {
      name: string;
      role: string;
      track: Track;
      level: ExperienceLevel;
      lang: Language;
      topics: Record<string, number>;
    }) => {
      const openingQuestion = selectNextMainQuestion(0, profile.track, [], profile.topics);
      if (!openingQuestion) return;

      const newSession: InterviewSession = {
        id: makeId('session'),
        startedAt: new Date().toISOString(),
        lang: profile.lang,
        name: profile.name,
        role: profile.role,
        track: profile.track,
        level: profile.level,
        topicMemory: { ...profile.topics },
        usedQuestionIds: [openingQuestion.id],
        currentQuestionIndex: 0,
        totalMainQuestions: 5,
        currentQuestion: openingQuestion,
        isFollowUpPending: false,
        currentFollowUpText: null,
        followUpsUsedForCurrent: false,
        answers: [],
        fumbles: [],
        transcript: [...transcript],
      };

      setSession(newSession);
      setScreen('interview');
      setActiveHints([]);
      hintsShownForQuestionRef.current = 0;

      const introAck = getInterviewStartAck(profile.lang);
      const openingUtterance = `${introAck} ${openingQuestion.text}`.trim();
      recognition.stopListening();
      recognition.resetTranscript();
      setSaathiText(openingUtterance);
      appendTranscript('saathi', openingUtterance);

      await speech.speakSequence([
        { text: introAck, lang: profile.lang, voiceId: 'interview_start' },
        { text: openingQuestion.text, lang: 'en', voiceId: `q_${openingQuestion.id}` },
      ]);

      answerStartTimeRef.current = Date.now();
      silenceHintTriggeredRef.current = false;
      fillerTimestampsRef.current = [];
      lastFillerCountRef.current = 0;

      if (recognition.isSupported && !recognition.permissionDenied) {
        recognition.startListening(profile.lang);
      }
    },
    [appendTranscript, recognition, speech, transcript]
  );

  // Trigger calm fumble pop-up card (does NOT stop mic or interrupt interviewer!)
  const triggerHint = useCallback(
    (
      reason: FumbleEvent['reason'],
      detail: string,
      cardSpec?: Partial<Omit<LiveCoachCard, 'id'>>
    ) => {
      const curSession = sessionRef.current;
      if (!curSession || !curSession.currentQuestion) return;

      if (reason !== 'manual_hint' && hintsShownForQuestionRef.current >= 2) {
        return;
      }

      hintsShownForQuestionRef.current += 1;
      const curLang = curSession.lang;
      const defaultStarter =
        curLang === 'hi'
          ? 'हाँ जी, मेरे अनुभव में मैंने...'
          : curLang === 'hinglish'
            ? 'Haan ji, mere experience mein maine...'
            : 'In my experience, what I focused on was...';

      const card: LiveCoachCard = {
        id: makeId('hint'),
        kind: cardSpec?.kind ?? (reason === 'fillers' ? 'breathe' : 'starter'),
        title: cardSpec?.title ?? (reason === 'fillers' ? 'Breathe & Relax' : 'How to Start'),
        message: cardSpec?.message ?? curSession.currentQuestion.hint,
        starter: cardSpec?.starter ?? defaultStarter,
      };

      setActiveHints((prev) => [...prev.slice(-1), card]);
      setTimeout(() => {
        setActiveHints((prev) => prev.filter((item) => item.id !== card.id));
      }, 9000);

      const fumble: FumbleEvent = {
        questionId: curSession.currentQuestion.id,
        questionText: curSession.currentQuestion.text,
        reason,
        detail,
        timestamp: formatTime(),
      };

      setSession((prev) =>
        prev ? { ...prev, fumbles: [...prev.fumbles, fumble] } : prev
      );
    },
    []
  );

  // =====================================================
  // HANDLE USER ANSWER DURING SETUP
  // =====================================================
  const handleSetupAnswer = useCallback(
    async (rawInput: string) => {
      const cleaned = rawInput.trim();
      if (!cleaned || submittingRef.current) return;

      // Global commands during setup
      const cmd = detectGlobalCommand(cleaned);
      if (cmd === 'repeat') {
        recognition.resetTranscript();
        await speakAndListen(saathiTextRef.current, langRef.current);
        return;
      }
      if (cmd === 'stop') {
        recognition.stopListening();
        speech.cancel();
        setScreen('welcome');
        return;
      }

      submittingRef.current = true;
      setIsProcessing(true);
      recognition.stopListening();
      recognition.resetTranscript();
      appendTranscript('user', cleaned);

      const currentStep = setupStepRef.current;

      try {
        if (currentStep === 'language') {
          const result = await brain.parseSetup('language', cleaned, langRef.current);
          const chosenLang: Language = result.language ?? 'hinglish';
          setLang(chosenLang);
          setHasChosenLanguage(true);

          // Step 2: Explain process automatically, then move straight to Step 3 (Name)
          setSetupStep('explain');
          const explanationVoiceId = result.languageWasUnclear
            ? 'process_explain_unclear'
            : 'process_explain';
          const explanation =
            result.reply || getProcessExplanation(chosenLang, Boolean(result.languageWasUnclear));
          setIsProcessing(false);
          await speakAndListen(explanation, chosenLang, {
            listenAfter: false,
            voiceId: result.reply ? undefined : explanationVoiceId,
          });

          setSetupStep('name');
          const askName = getAskNamePrompt(chosenLang);
          await speakAndListen(askName, chosenLang, {
            listenAfter: true,
            overrideRecLang: chosenLang,
            voiceId: 'ask_name',
          });
          return;
        }

        if (currentStep === 'name') {
          const result = await brain.parseSetup('name', cleaned, langRef.current);
          const parsedName = result.name || 'Friend';
          setCandidateName(parsedName);
          setSetupStep('role');
          const askRole = getAskRolePrompt(langRef.current, parsedName);
          setIsProcessing(false);
          await speakAndListen(askRole, langRef.current, { voiceId: 'ask_role' });
          return;
        }

        if (currentStep === 'role') {
          const result = await brain.parseSetup('role', cleaned, langRef.current);
          const nextTopics = updateTopicMemory(setupTopics, cleaned);
          setSetupTopics(nextTopics);

          const nextRole = result.role || 'Software Developer';
          const nextLevel = result.level || 'Fresher';
          setCandidateRole(nextRole);
          setCandidateLevel(nextLevel);

          if (result.needsTrackClarification && !result.track) {
            setSetupStep('track_clarify');
            const clarify = getTrackClarifyPrompt(langRef.current);
            setIsProcessing(false);
            await speakAndListen(clarify, langRef.current, { voiceId: 'track_clarify' });
            return;
          }

          const nextTrack = result.track ?? 'tech';
          setCandidateTrack(nextTrack);
          setSetupStep('confirm');
          const confirmMsg = getConfirmPrompt(langRef.current, candidateName, nextRole, nextLevel);
          setIsProcessing(false);
          await speakAndListen(confirmMsg, langRef.current, { voiceId: 'confirm_setup' });
          return;
        }

        if (currentStep === 'track_clarify') {
          const result = await brain.parseSetup('track_clarify', cleaned, langRef.current);
          const nextTrack: Track = result.track ?? 'nontech';
          const updatedRole =
            candidateRole && candidateRole !== 'Software Developer' && candidateRole !== 'Customer Service Executive'
              ? candidateRole
              : result.role || (nextTrack === 'tech' ? 'Software Developer' : 'Customer Service Executive');

          setCandidateTrack(nextTrack);
          setCandidateRole(updatedRole);
          setSetupStep('confirm');
          const confirmMsg = getConfirmPrompt(langRef.current, candidateName, updatedRole, candidateLevel);
          setIsProcessing(false);
          await speakAndListen(confirmMsg, langRef.current, { voiceId: 'confirm_setup' });
          return;
        }

        if (currentStep === 'confirm') {
          const result = await brain.parseSetup('confirm', cleaned, langRef.current);
          if (result.wantsChange) {
            const changeMsg = getAskWhatToChangePrompt(langRef.current);
            setIsProcessing(false);
            await speakAndListen(changeMsg, langRef.current, { voiceId: 'ask_what_to_change' });
            return;
          }
          setIsProcessing(false);
          await startInterviewSession({
            name: candidateName,
            role: candidateRole,
            track: candidateTrack,
            level: candidateLevel,
            lang: langRef.current,
            topics: setupTopics,
          });
          return;
        }
      } finally {
        setIsProcessing(false);
        submittingRef.current = false;
      }
    },
    [
      appendTranscript,
      brain,
      candidateLevel,
      candidateName,
      candidateRole,
      candidateTrack,
      recognition,
      setupTopics,
      speakAndListen,
      speech,
      startInterviewSession,
    ]
  );

  // =====================================================
  // HANDLE USER ANSWER DURING INTERVIEW
  // =====================================================
  const handleInterviewAnswer = useCallback(
    async (rawInput: string, options?: { skipped?: boolean }) => {
      const curSession = sessionRef.current;
      if (!curSession || !curSession.currentQuestion || submittingRef.current) return;

      const cleaned = rawInput.trim();
      const isSkipped = Boolean(options?.skipped);

      // Check global voice commands first (unless explicitly skipped via button)
      if (!isSkipped && cleaned) {
        const cmd = detectGlobalCommand(cleaned);
        if (cmd === 'repeat') {
          recognition.resetTranscript();
          const repeatTarget =
            curSession.isFollowUpPending && curSession.currentFollowUpText
              ? curSession.currentFollowUpText
              : curSession.currentQuestion.text;
          await speakAndListen(repeatTarget, 'en', { overrideRecLang: curSession.lang });
          return;
        }
        if (cmd === 'hint') {
          recognition.resetTranscript();
          triggerHint('manual_hint', 'Requested hint');
          return;
        }
        if (cmd === 'stop') {
          await finishInterviewAndBuildReport(curSession);
          return;
        }
        if (cmd === 'skip') {
          await handleInterviewAnswer('', { skipped: true });
          return;
        }
      }

      submittingRef.current = true;
      setIsProcessing(true);
      recognition.stopListening();
      recognition.resetTranscript();
      setActiveHints([]);

      const durationMs = Math.max(1500, Date.now() - answerStartTimeRef.current);
      if (cleaned) {
        appendTranscript('user', cleaned);
      } else if (isSkipped) {
        appendTranscript('user', '(Skipped question)');
      }

      // Update topicMemory and answers list
      const updatedMemory = cleaned
        ? updateTopicMemory(curSession.topicMemory, cleaned)
        : curSession.topicMemory;

      let updatedAnswers = [...curSession.answers];
      if (curSession.isFollowUpPending) {
        // Attach follow-up response to the latest AnswerRecord
        const lastIdx = updatedAnswers.length - 1;
        if (lastIdx >= 0) {
          updatedAnswers[lastIdx] = {
            ...updatedAnswers[lastIdx],
            followUpQuestion: curSession.currentFollowUpText ?? undefined,
            followUpAnswer: cleaned,
            durationMs: updatedAnswers[lastIdx].durationMs + durationMs,
          };
        }
      } else {
        updatedAnswers.push({
          question: curSession.currentQuestion,
          answer: cleaned,
          durationMs,
          skipped: isSkipped,
        });
      }

      const workingSession: InterviewSession = {
        ...curSession,
        topicMemory: updatedMemory,
        answers: updatedAnswers,
        followUpsUsedForCurrent: curSession.isFollowUpPending
          ? true
          : curSession.followUpsUsedForCurrent,
      };

      try {
        let ack = '';
        let ackVoiceId: string | undefined;
        let followUp: string | null = null;
        let followUpVoiceId: string | undefined;
        let nextQuestion: Question | null = null;
        let referencedQuestionId: string | undefined;

        if (isSkipped) {
          ack = getSkipAck(curSession.lang);
          ackVoiceId = 'skip_ack';
          const nextIdx = curSession.currentQuestionIndex + 1;
          nextQuestion =
            nextIdx < curSession.totalMainQuestions
              ? selectNextMainQuestion(
                  nextIdx,
                  curSession.track,
                  curSession.usedQuestionIds,
                  updatedMemory
                )
              : null;
        } else {
          const turn = await brain.nextTurn(workingSession, cleaned);
          ack = turn.ack;
          ackVoiceId = turn.ackVoiceId;
          followUp = turn.followUp;
          followUpVoiceId = turn.followUpVoiceId;
          nextQuestion = turn.nextQuestion;
          referencedQuestionId = turn.referencedQuestionId;
        }

        // Case A: Ask one follow-up on the current question
        if (followUp && !workingSession.followUpsUsedForCurrent) {
          const nextUsedIds = referencedQuestionId
            ? Array.from(new Set([...workingSession.usedQuestionIds, referencedQuestionId]))
            : workingSession.usedQuestionIds;

          const nextSessionState: InterviewSession = {
            ...workingSession,
            usedQuestionIds: nextUsedIds,
            isFollowUpPending: true,
            currentFollowUpText: followUp,
            followUpsUsedForCurrent: true,
          };

          setSession(nextSessionState);
          setIsProcessing(false);

          const combinedCaption = `${ack} ${followUp}`.trim();
          setSaathiText(combinedCaption);
          appendTranscript('saathi', combinedCaption);

          await speech.speakSequence([
            ...(ack ? [{ text: ack, lang: curSession.lang, voiceId: ackVoiceId }] : []),
            { text: followUp, lang: followUpVoiceId?.startsWith('q_') ? 'en' : curSession.lang, voiceId: followUpVoiceId },
          ]);

          answerStartTimeRef.current = Date.now();
          silenceHintTriggeredRef.current = false;
          fillerTimestampsRef.current = [];
          lastFillerCountRef.current = 0;

          if (recognition.isSupported && !recognition.permissionDenied) {
            recognition.resetTranscript();
            recognition.startListening(curSession.lang);
          }
          return;
        }

        // Case B: Move to next main question
        if (nextQuestion) {
          const nextIdx = workingSession.currentQuestionIndex + 1;
          const nextUsedIds = Array.from(
            new Set([...workingSession.usedQuestionIds, nextQuestion.id])
          );

          const nextSessionState: InterviewSession = {
            ...workingSession,
            usedQuestionIds: nextUsedIds,
            currentQuestionIndex: nextIdx,
            currentQuestion: nextQuestion,
            isFollowUpPending: false,
            currentFollowUpText: null,
            followUpsUsedForCurrent: false,
          };

          hintsShownForQuestionRef.current = 0;
          setSession(nextSessionState);
          setIsProcessing(false);

          const combinedCaption = `${ack} ${nextQuestion.text}`.trim();
          setSaathiText(combinedCaption);
          appendTranscript('saathi', combinedCaption);

          await speech.speakSequence([
            ...(ack ? [{ text: ack, lang: curSession.lang, voiceId: ackVoiceId }] : []),
            { text: nextQuestion.text, lang: 'en', voiceId: `q_${nextQuestion.id}` },
          ]);

          answerStartTimeRef.current = Date.now();
          silenceHintTriggeredRef.current = false;
          fillerTimestampsRef.current = [];
          lastFillerCountRef.current = 0;

          if (recognition.isSupported && !recognition.permissionDenied) {
            recognition.resetTranscript();
            recognition.startListening(curSession.lang);
          }
          return;
        }

        // Case C: Interview complete -> build and show report
        setSession(workingSession);
        await finishInterviewAndBuildReport(workingSession);
      } finally {
        setIsProcessing(false);
        submittingRef.current = false;
      }
    },
    [
      appendTranscript,
      brain,
      config.sarvamVoice,
      finishInterviewAndBuildReport,
      recognition,
      speakAndListen,
      speech,
      triggerHint,
    ]
  );

  // =====================================================
  // VOICE TURN-TAKING & FUMBLE HELPER EFFECTS
  // =====================================================

  // 1. Detect done-phrases, global voice commands, and rapid fillers as user speaks
  useEffect(() => {
    const combined = `${recognition.finalText} ${recognition.interimText}`.trim();
    if (!combined || isProcessing || speech.isSpeaking) return;

    // Report screen voice command ("again" / "phir se")
    if (screen === 'report') {
      const cmd = detectGlobalCommand(recognition.finalText, { isReportScreen: true });
      if (cmd === 'again' && report) {
        recognition.resetTranscript();
        startInterviewSession({
          name: report.name,
          role: report.role,
          track: report.track,
          level: report.level,
          lang: report.lang,
          topics: setupTopics,
        });
      }
      return;
    }

    if (screen !== 'setup' && screen !== 'interview') return;
    if (screen === 'setup' && setupStep === 'explain') return;

    // Check global commands on finalText
    if (recognition.finalText.trim()) {
      const globalCmd = detectGlobalCommand(recognition.finalText);
      if (globalCmd) {
        if (screen === 'setup') {
          handleSetupAnswer(recognition.finalText);
        } else {
          handleInterviewAnswer(recognition.finalText);
        }
        return;
      }

      // Check done-phrase on finalText
      const doneCheck = detectDonePhrase(recognition.finalText);
      if (doneCheck.isDone) {
        const answerToSubmit = doneCheck.cleanedText || recognition.finalText;
        if (screen === 'setup') {
          handleSetupAnswer(answerToSubmit);
        } else {
          handleInterviewAnswer(answerToSubmit);
        }
        return;
      }
    }

    // Fumble helper: 2+ filler words within 12s OR repeated word/phrase stumble during interview
    if (screen === 'interview' && settings.fumbleHintsEnabled) {
      const { total, breakdown } = detectFillers(combined);
      if (total > lastFillerCountRef.current) {
        const delta = total - lastFillerCountRef.current;
        const now = Date.now();
        for (let i = 0; i < delta; i++) {
          fillerTimestampsRef.current.push(now);
        }
        lastFillerCountRef.current = total;
        fillerTimestampsRef.current = fillerTimestampsRef.current.filter((t) => now - t <= 12_000);

        if (fillerTimestampsRef.current.length >= 2) {
          fillerTimestampsRef.current = [];
          const top = Object.entries(breakdown).sort((a, b) => b[1] - a[1])[0];
          const curLang = sessionRef.current?.lang ?? langRef.current;
          const specificDetail = top ? `Repeated filler "${top[0]}" (${top[1]}x)` : 'Repeated filler words while answering';
          const breatheStarter =
            curLang === 'hi'
              ? 'इसका मुख्य कारण यह था कि...'
              : curLang === 'hinglish'
                ? 'Iska main reason yeh tha ki...'
                : 'The main thing I worked on was...';
          triggerHint('fillers', specificDetail, {
            kind: 'breathe',
            title: 'Breathe & Relax',
            message: top
              ? `Take one calm breath — pause silently instead of "${top[0]}" (${top[1]}x).`
              : 'Take one calm breath — a 1-second silent pause sounds confident.',
            starter: breatheStarter,
          });
        }
      }

      const repeatedPhrase = detectStumbleRepeat(combined);
      if (repeatedPhrase && hintsShownForQuestionRef.current === 0) {
        const curLang = sessionRef.current?.lang ?? langRef.current;
        const resetStarter =
          curLang === 'hi'
            ? 'सरल शब्दों में कहूँ तो...'
            : curLang === 'hinglish'
              ? 'Simple words mein bolun toh...'
              : 'To put it simply, I handled...';
        triggerHint('fillers', `Repeated "${repeatedPhrase}" while speaking`, {
          kind: 'reset',
          title: 'Reset Your Flow',
          message: `No rush — drop "${repeatedPhrase}" and start a fresh short sentence.`,
          starter: resetStarter,
        });
      }
    }
  }, [
    handleInterviewAnswer,
    handleSetupAnswer,
    isProcessing,
    recognition,
    report,
    screen,
    settings.fumbleHintsEnabled,
    setupStep,
    setupTopics,
    speech.isSpeaking,
    startInterviewSession,
    triggerHint,
  ]);

  // 2. Responsive turn-taking: auto-submit ~1.5-2s after speaking stops, and gentle check-in if silent >6s
  useEffect(() => {
    if (
      (screen !== 'setup' && screen !== 'interview') ||
      (screen === 'setup' && setupStep === 'explain') ||
      isProcessing ||
      speech.isSpeaking
    ) {
      return;
    }

    const spokenText = `${recognition.finalText} ${recognition.interimText}`.trim();

    const interval = setInterval(() => {
      if (submittingRef.current || speech.isSpeaking) return;

      // Case A: User has not started speaking yet -> gentle check-in after 6s (interview only, once per question)
      if (!spokenText) {
        if (
          screen === 'interview' &&
          !silenceHintTriggeredRef.current &&
          Date.now() - answerStartTimeRef.current >= 6000
        ) {
          silenceHintTriggeredRef.current = true;
          clearInterval(interval);
          if (settings.fumbleHintsEnabled) {
            triggerHint('silence', 'No response after 6 seconds');
          }
          const curLang = sessionRef.current?.lang ?? langRef.current;
          const nudge =
            curLang === 'hi'
              ? 'कोई जल्दी नहीं है। क्या आपको सुझाव चाहिए, या हम अगले सवाल पर चलें?'
              : curLang === 'hinglish'
                ? 'Koi jaldi nahi hai. Kya aapko hint chahiye, ya hum agle sawaal par chalein?'
                : 'Take your time. Would you like a hint, or should we move to the next question?';
          void speakAndListen(nudge, curLang, { keepSilenceFlag: true });
        }
        return;
      }

      if (!recognition.lastSpeechTime) return;
      const silentMs = Date.now() - recognition.lastSpeechTime;
      const hasPendingInterim = Boolean(recognition.interimText.trim());
      const submitAfterMs =
        screen === 'setup'
          ? hasPendingInterim
            ? 2800
            : 2200
          : hasPendingInterim
            ? 4200
            : 3500;

      if (silentMs >= submitAfterMs) {
        clearInterval(interval);
        if (screen === 'setup') {
          handleSetupAnswer(spokenText);
        } else {
          handleInterviewAnswer(spokenText);
        }
      }
    }, 300);

    return () => clearInterval(interval);
  }, [
    handleInterviewAnswer,
    handleSetupAnswer,
    isProcessing,
    recognition.finalText,
    recognition.interimText,
    recognition.lastSpeechTime,
    screen,
    settings.fumbleHintsEnabled,
    setupStep,
    speakAndListen,
    speech.isSpeaking,
    triggerHint,
  ]);

  // =====================================================
  // ENTRY / NAVIGATION HANDLERS
  // =====================================================

  const startSetupFlow = useCallback(async () => {
    speech.unlockAudio();
    if (recognition.isRecorderMode) {
      recognition.warmUpMic();
    }
    setTranscript([]);
    setSession(null);
    setReport(null);
    setActiveHints([]);
    setHasChosenLanguage(false);
    setSetupTopics({});
    setSetupStep('language');
    setScreen('setup');
    await speakAndListen(GREETING_PROMPT, 'hinglish', { listenAfter: true, voiceId: 'greeting' });
  }, [recognition, speakAndListen, speech]);

  // Optional ?autostart=1 support for quick verification
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (autoStartedRef.current) return;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        autoStartedRef.current = true;
        startSetupFlow();
      }
    }
  }, [startSetupFlow]);

  const handleMicOrbClick = useCallback(() => {
    speech.unlockAudio();
    if (speech.isSpeaking) {
      // Immediate barge-in
      speech.cancel();
      if (recognition.isSupported && !recognition.permissionDenied) {
        recognition.startListening(hasChosenLanguage ? lang : undefined);
      }
      return;
    }

    if (recognition.isListening) {
      const current = `${recognition.finalText} ${recognition.interimText}`.trim();
      if (current) {
        if (screen === 'setup') handleSetupAnswer(current);
        else if (screen === 'interview') handleInterviewAnswer(current);
      } else {
        recognition.stopListening();
      }
    } else {
      recognition.startListening(hasChosenLanguage ? lang : undefined);
    }
  }, [
    handleInterviewAnswer,
    handleSetupAnswer,
    hasChosenLanguage,
    lang,
    recognition,
    screen,
    speech,
  ]);

  const handleHeaderLanguageChange = useCallback(
    (nextLang: Language) => {
      setLang(nextLang);
      setHasChosenLanguage(true);
      setSession((prev) => (prev ? { ...prev, lang: nextLang } : prev));
      addToast(
        nextLang === 'en'
          ? 'Language set to English'
          : nextLang === 'hi'
            ? 'भाषा हिंदी सेट की गई'
            : 'Language set to Hinglish'
      );
    },
    [addToast]
  );

  const handleResetToWelcome = useCallback(() => {
    speech.cancel();
    recognition.stopListening();
    setScreen('welcome');
  }, [recognition, speech]);

  const handleDoneButton = useCallback(
    (overrideText?: string) => {
      if (!overrideText && recognition.isRecorderMode && recognition.isListening) {
        recognition.stopListening();
        return;
      }
      const text = (overrideText ?? `${recognition.finalText} ${recognition.interimText}`).trim();
      if (!text) {
        addToast('Speak your answer first, or tap Skip / Type instead.', 'info');
        return;
      }
      handleInterviewAnswer(text);
    },
    [addToast, handleInterviewAnswer, recognition.finalText, recognition.interimText]
  );

  const handlePracticeAgain = useCallback(() => {
    const base = report ?? session;
    if (!base) {
      startSetupFlow();
      return;
    }
    startInterviewSession({
      name: base.name,
      role: base.role,
      track: base.track,
      level: base.level,
      lang: base.lang,
      topics: setupTopics,
    });
  }, [report, session, setupTopics, startInterviewSession, startSetupFlow]);

  const handleChangeRole = useCallback(async () => {
    setSetupStep('role');
    setScreen('setup');
    const askRole = getAskRolePrompt(lang, candidateName);
    await speakAndListen(askRole, lang, { voiceId: 'ask_role' });
  }, [candidateName, lang, speakAndListen]);

  return (
    <div className="flex min-h-dvh flex-col bg-[#0F1226] text-white">
      <Header
        config={config}
        configLoaded={configLoaded}
        lang={lang}
        captionsEnabled={settings.captionsEnabled}
        showDemoBanner={showDemoBanner}
        onDismissDemoBanner={() => setShowDemoBanner(false)}
        onLanguageChange={handleHeaderLanguageChange}
        onToggleCaptions={() => handleUpdateSettings({ captionsEnabled: !settings.captionsEnabled })}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onLogoClick={handleResetToWelcome}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {screen === 'welcome' && (
        <WelcomeScreen
          isSpeechSupported={recognition.isSupported}
          pastSessions={pastSessions}
          onStart={startSetupFlow}
          onOpenPastSession={(past) => {
            setReport(past);
            setScreen('report');
          }}
        />
      )}

      {screen === 'setup' && (
        <SetupScreen
          step={setupStep}
          lang={lang}
          name={candidateName}
          role={candidateRole}
          track={candidateTrack}
          level={candidateLevel}
          saathiPrompt={saathiText}
          isSaathiSpeaking={speech.isSpeaking}
          spokenWordIndex={speech.spokenWordIndex}
          isListening={recognition.isListening}
          isProcessing={isProcessing}
          userFinalText={recognition.finalText}
          userInterimText={recognition.interimText}
          isSpeechSupported={recognition.isSupported}
          permissionDenied={recognition.permissionDenied}
          speechError={recognition.errorMessage}
          captionsEnabled={settings.captionsEnabled}
          transcriptCount={transcript.length}
          onMicOrbClick={handleMicOrbClick}
          onSubmitAnswer={handleSetupAnswer}
          onRepeat={() => speakAndListen(saathiText, lang)}
          onRetryMic={recognition.retryPermission}
          onOpenTranscript={() => setIsTranscriptOpen(true)}
          onUpdateProfile={(patch) => {
            if (patch.name !== undefined) setCandidateName(patch.name);
            if (patch.role !== undefined) setCandidateRole(patch.role);
            if (patch.track !== undefined) setCandidateTrack(patch.track);
            if (patch.level !== undefined) setCandidateLevel(patch.level);
            if (patch.lang !== undefined) {
              setLang(patch.lang);
              setHasChosenLanguage(true);
            }
          }}
          onConfirmStart={() =>
            startInterviewSession({
              name: candidateName,
              role: candidateRole,
              track: candidateTrack,
              level: candidateLevel,
              lang,
              topics: setupTopics,
            })
          }
        />
      )}

      {screen === 'interview' && session && (
        <InterviewScreen
          session={session}
          saathiText={saathiText}
          isSaathiSpeaking={speech.isSpeaking}
          spokenWordIndex={speech.spokenWordIndex}
          isListening={recognition.isListening}
          isProcessing={isProcessing}
          userFinalText={recognition.finalText}
          userInterimText={recognition.interimText}
          activeHints={activeHints}
          isSpeechSupported={recognition.isSupported}
          isRecorderMode={recognition.isRecorderMode}
          permissionDenied={recognition.permissionDenied}
          speechError={recognition.errorMessage}
          captionsEnabled={settings.captionsEnabled}
          onMicOrbClick={handleMicOrbClick}
          onDone={handleDoneButton}
          onRequestHint={() => triggerHint('manual_hint', 'Requested hint')}
          onDismissHint={(id) => setActiveHints((prev) => prev.filter((item) => item.id !== id))}
          onSkip={() => handleInterviewAnswer('', { skipped: true })}
          onEndInterview={() => finishInterviewAndBuildReport(session)}
          onRetryMic={recognition.retryPermission}
          onOpenTranscript={() => setIsTranscriptOpen(true)}
        />
      )}

      {screen === 'report' && report && (
        <ReportScreen
          report={report}
          config={config}
          isSpeaking={speech.isSpeaking}
          pastSessions={pastSessions}
          onListenSummary={() => speech.speak(report.summary, report.lang)}
          onStopSpeaking={speech.cancel}
          onPracticeAgain={handlePracticeAgain}
          onChangeRole={handleChangeRole}
          onSelectPastSession={(past) => setReport(past)}
          onLockedFeatureClick={handleLockedFeatureClick}
        />
      )}

      <TranscriptPanel
        isOpen={isTranscriptOpen}
        lines={session ? session.transcript : transcript}
        onClose={() => setIsTranscriptOpen(false)}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        config={config}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onLockedFeatureClick={handleLockedFeatureClick}
        onSarvamLockedClick={() =>
          addToast(
            'Add SARVAM_API_KEY to .env to unlock Sarvam Bulbul v3 female voices & Saaras v3.',
            'warning'
          )
        }
        onPreviewVoice={(speaker) => {
          const sample = getVoicePreviewPrompt(lang);
          void speech.speak(sample, lang, { voiceId: 'voice_preview', speaker });
        }}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}
