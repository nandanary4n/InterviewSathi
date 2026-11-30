import type { Request, Response, NextFunction } from 'express';
import { config } from '../config';

interface IpWindow {
  timestamps: number[];
}

const ipWindows = new Map<string, IpWindow>();
const MAX_TRACKED_IPS = 2000;
const WINDOW_MS = 60_000;

let dailyCount = 0;
let dailyDateKey = getLocalDateKey();

function getLocalDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function pruneStaleIps(now: number): void {
  if (ipWindows.size < MAX_TRACKED_IPS) return;
  for (const [ip, entry] of ipWindows.entries()) {
    const recent = entry.timestamps.filter((ts) => now - ts < WINDOW_MS);
    if (recent.length === 0) {
      ipWindows.delete(ip);
    } else {
      entry.timestamps = recent;
    }
  }
}

/**
 * Protects /api/ai/* endpoints:
 * - Returns HTTP 503 API_KEY_REQUIRED in demo mode
 * - Enforces per-IP per-minute rate limit and global daily limit (HTTP 429 AI_LIMIT_REACHED)
 */
export function aiGuard(req: Request, res: Response, next: NextFunction): void {
  if (config.mode === 'demo') {
    res.status(503).json({
      error: 'API_KEY_REQUIRED',
      message: 'Set SARVAM_API_KEY or GEMINI_API_KEY to enable full AI mode',
    });
    return;
  }

  const now = Date.now();
  const todayKey = getLocalDateKey();
  if (todayKey !== dailyDateKey) {
    dailyDateKey = todayKey;
    dailyCount = 0;
  }

  // Global daily cap
  if (dailyCount >= config.aiDailyLimit) {
    res.status(429).json({
      error: 'AI_LIMIT_REACHED',
      message: 'Daily AI limit reached — continuing in Demo Mode',
    });
    return;
  }

  // Per-IP per-minute cap (TTS sentences need higher burst allowance than LLM turns)
  pruneStaleIps(now);
  const ip = getClientIp(req);
  const isTts = req.baseUrl === '/api/tts' || req.baseUrl === '/api/sarvam';
  const perMinuteLimit = isTts
    ? Math.max(90, config.aiRateLimitPerMinute * 4)
    : config.aiRateLimitPerMinute;
  const entry = ipWindows.get(ip) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => now - ts < WINDOW_MS);

  if (entry.timestamps.length >= perMinuteLimit) {
    ipWindows.set(ip, entry);
    res.status(429).json({
      error: 'AI_LIMIT_REACHED',
      message: 'Too many requests — please slow down',
    });
    return;
  }

  entry.timestamps.push(now);
  ipWindows.set(ip, entry);
  dailyCount += 1;

  next();
}
