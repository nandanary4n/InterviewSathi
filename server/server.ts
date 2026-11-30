import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { config, getPublicConfig } from './config';
import { aiGuard } from './middleware/aiGuard';
import { aiRouter } from './routes/ai';
import { sarvamRouter } from './routes/sarvam';
import { ttsRouter } from './routes/tts';

// Prevent server crashes from unexpected async rejections or uncaught errors
process.on('uncaughtException', (err) => {
  console.error('[Interview Saathi] Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Interview Saathi] Unhandled Rejection:', reason);
});

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  // Mount TTS & Sarvam routes before global 64kb JSON limit so /tts (16kb) and /stt (5mb) enforce route-level limits
  app.use('/api/tts', aiGuard, ttsRouter);
  app.use('/api/sarvam', aiGuard, sarvamRouter);

  app.use(express.json({ limit: '64kb' }));

  // Health & public config endpoints
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: config.mode, sarvamVoice: config.sarvamEnabled });
  });

  app.get('/api/config', (_req: Request, res: Response) => {
    res.json(getPublicConfig());
  });

  // Protected AI endpoints (returns 503 in Demo Mode, 429 on limit exceeded)
  app.use('/api/ai', aiGuard, aiRouter);

  // Clean JSON 404 for unknown API paths
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'API route not found' });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    // Development: mount Vite as middleware inside Express
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production: serve built static assets from dist/ with SPA fallback
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));

    const indexPath = path.join(distDir, 'index.html');
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(500).send('Frontend build not found. Run npm run build first.');
      }
    });
  }

  // Global Express error middleware
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Interview Saathi] Express error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Unexpected server error' });
    }
  });

  app.listen(config.port, '0.0.0.0', () => {
    if (config.mode === 'full') {
      const voiceLabel = config.sarvamEnabled
        ? `Sarvam ${config.sarvamTtsModel} (${config.sarvamTtsSpeaker}) + ${config.sarvamSttModel}`
        : 'Browser female voice';
      const llmLabel =
        config.llmProvider === 'sarvam'
          ? config.sarvamLlmModel
          : config.geminiModel;
      console.log(
        `Interview Saathi running in FULL AI mode (LLM: ${llmLabel}, Voice: ${voiceLabel}) on http://0.0.0.0:${config.port}`
      );
    } else if (config.reason === 'FORCED_DEMO') {
      console.log(
        `Interview Saathi running in DEMO mode (FORCE_DEMO_MODE=true) on http://0.0.0.0:${config.port}`
      );
    } else {
      console.log(
        `Interview Saathi running in DEMO mode (no SARVAM_API_KEY or GEMINI_API_KEY) on http://0.0.0.0:${config.port}`
      );
    }
  });
}

startServer().catch((err) => {
  console.error('[Interview Saathi] Failed to start server:', err);
  process.exit(1);
});
