import express, { Router, type Request, type Response } from 'express';
import { config } from '../config';
import { synthesizeSarvamSpeech } from '../services/sarvam';

export const ttsRouter = Router();

function sanitizeLang(raw: unknown): 'en' | 'hi' | 'hinglish' {
  if (raw === 'en' || raw === 'hi' || raw === 'hinglish') return raw;
  return 'hinglish';
}

export async function handleSarvamTtsRequest(req: Request, res: Response): Promise<void> {
  if (!config.sarvamEnabled) {
    res.status(503).json({
      error: 'SARVAM_API_KEY_REQUIRED',
      message: 'SARVAM_API_KEY not set',
    });
    return;
  }

  const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!rawText) {
    res.status(400).json({ error: 'INVALID_INPUT', message: 'text is required' });
    return;
  }

  const text = rawText.slice(0, 1200);
  const lang = sanitizeLang(req.body?.lang);
  const speaker = typeof req.body?.speaker === 'string' ? req.body.speaker : undefined;
  const pace = typeof req.body?.pace === 'number' ? req.body.pace : 1.0;

  try {
    const result = await synthesizeSarvamSpeech({
      text,
      lang,
      speaker,
      pace,
      codec: 'wav',
    });
    res.json(result);
  } catch (err) {
    console.error('[TTS error]', err instanceof Error ? err.message : err);
    res.status(502).json({
      error: 'SARVAM_TTS_UNAVAILABLE',
      message: 'Sarvam TTS unavailable — falling back to browser voice',
    });
  }
}

// POST /api/tts — Sarvam Bulbul v3 synthesis per sentence (pace 1.0, enable_preprocessing true)
ttsRouter.post('/', express.json({ limit: '16kb' }), handleSarvamTtsRequest);
