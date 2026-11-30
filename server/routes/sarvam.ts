import express, { Router } from 'express';
import { config } from '../config';
import { transcribeSarvamAudio } from '../services/sarvam';
import { handleSarvamTtsRequest } from './tts';

export const sarvamRouter = Router();

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/x-wav',
]);

function sanitizeLang(raw: unknown): 'en' | 'hi' | 'hinglish' {
  if (raw === 'en' || raw === 'hi' || raw === 'hinglish') return raw;
  return 'hinglish';
}

// POST /api/sarvam/tts — alias for /api/tts
sarvamRouter.post('/tts', express.json({ limit: '16kb' }), handleSarvamTtsRequest);

// POST /api/sarvam/stt — Saaras v3 speech-to-text (accepts base64 audio up to 4MB)
sarvamRouter.post('/stt', express.json({ limit: '5mb' }), async (req, res) => {
  if (!config.sarvamEnabled) {
    res.status(503).json({
      error: 'SARVAM_API_KEY_REQUIRED',
      message: 'SARVAM_API_KEY not set',
    });
    return;
  }

  const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
  const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
  const lang = sanitizeLang(req.body?.lang);

  if (!audioBase64 || audioBase64.length > 5_000_000) {
    res.status(400).json({ error: 'INVALID_INPUT', message: 'Valid audioBase64 is required' });
    return;
  }

  const mimeType = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : 'audio/webm';

  try {
    const audioBuffer = Buffer.from(audioBase64, 'base64');
    if (audioBuffer.length < 100) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Audio clip too short' });
      return;
    }

    const result = await transcribeSarvamAudio({ audioBuffer, mimeType, lang });
    res.json(result);
  } catch (err) {
    console.error('[Sarvam /stt error]', err instanceof Error ? err.message : err);
    res.status(502).json({
      error: 'SARVAM_STT_UNAVAILABLE',
      message: 'Sarvam STT unavailable',
    });
  }
});
