import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { QUESTION_BANK } from '../src/data/questionBank';
import { getAllVoiceLineEntries } from '../src/data/voiceLines';
import type { Language } from '../src/types';
import { cleanForSpeech } from '../src/utils/cleanForSpeech';

dotenv.config();

const SARVAM_TTS_URL = 'https://api.sarvam.ai/text-to-speech';
const OUTPUT_ROOT = path.resolve(process.cwd(), 'public', 'audio');
const MANIFEST_PATH = path.join(OUTPUT_ROOT, 'manifest.json');

interface AudioJob {
  id: string;
  lang: Language;
  text: string;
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
  model: string;
  speaker: string;
  generatedAt: string;
  entries: Record<string, ManifestEntry>;
}

function normalizeLookupText(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function buildDemoAudioJobs(): AudioJob[] {
  const jobs: AudioJob[] = [];

  // 1. Every fixed voice line across en, hinglish, and hi
  for (const line of getAllVoiceLineEntries()) {
    jobs.push({
      id: line.id,
      lang: line.lang,
      text: line.text,
    });
  }

  // 2. Every question, follow-up, and hint from questionBank.ts (English spoken questions)
  for (const q of QUESTION_BANK) {
    jobs.push({
      id: `q_${q.id}`,
      lang: 'en',
      text: q.text,
    });
    if (q.followUp?.trim()) {
      jobs.push({
        id: `q_${q.id}_followup`,
        lang: 'en',
        text: q.followUp,
      });
    }
    if (q.hint?.trim()) {
      jobs.push({
        id: `q_${q.id}_hint`,
        lang: 'en',
        text: q.hint,
      });
    }
  }

  return jobs;
}

async function synthesizeWav(params: {
  apiKey: string;
  model: string;
  speaker: string;
  text: string;
  lang: Language;
}): Promise<Buffer> {
  const targetLanguageCode = params.lang === 'hi' ? 'hi-IN' : 'en-IN';
  const cleanedText = cleanForSpeech(params.text, params.lang).text;

  const response = await fetch(SARVAM_TTS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': params.apiKey,
    },
    body: JSON.stringify({
      text: cleanedText,
      target_language_code: targetLanguageCode,
      language_code: targetLanguageCode,
      model: params.model,
      speaker: params.speaker,
      pace: 1.0,
      enable_preprocessing: true,
      speech_sample_rate: 22050,
      output_audio_codec: 'wav',
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Sarvam TTS HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await response.json()) as { audios?: string[]; audio?: string };
  const base64 =
    Array.isArray(data.audios) && typeof data.audios[0] === 'string'
      ? data.audios[0]
      : typeof data.audio === 'string'
        ? data.audio
        : '';

  if (!base64) {
    throw new Error('Sarvam TTS returned empty audio payload');
  }

  return Buffer.from(base64, 'base64');
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  const force = process.argv.includes('--force');
  const dryRun = process.argv.includes('--dry-run');

  const apiKey = (process.env.SARVAM_API_KEY ?? '').trim();
  const model = (process.env.SARVAM_TTS_MODEL ?? 'bulbul:v3').trim() || 'bulbul:v3';
  const speaker = (process.env.SARVAM_TTS_SPEAKER ?? 'priya').trim().toLowerCase() || 'priya';

  if (!dryRun && (!apiKey || apiKey === 'your_sarvam_api_key_here' || apiKey === 'MY_SARVAM_API_KEY')) {
    console.error(
      'Error: SARVAM_API_KEY is required in .env to generate demo audio files (or pass --dry-run to preview jobs).'
    );
    process.exit(1);
  }

  const jobs = buildDemoAudioJobs();
  console.log(
    `[generate-demo-audio] Found ${jobs.length} audio items (model=${model}, speaker=${speaker}, force=${force})`
  );

  if (dryRun) {
    console.log('[generate-demo-audio] Dry run complete. Sample items:');
    for (const job of jobs.slice(0, 6)) {
      console.log(`  - public/audio/${job.lang}/${job.id}.wav  =>  ${cleanForSpeech(job.text, job.lang).text}`);
    }
    return;
  }

  fs.mkdirSync(OUTPUT_ROOT, { recursive: true });

  const entries: Record<string, ManifestEntry> = {};
  let generatedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (const job of jobs) {
    const langDir = path.join(OUTPUT_ROOT, job.lang);
    fs.mkdirSync(langDir, { recursive: true });

    const outPath = path.join(langDir, `${job.id}.wav`);
    const publicFile = `/audio/${job.lang}/${job.id}.wav`;
    const cleanedText = cleanForSpeech(job.text, job.lang).text;
    const key = `${job.lang}:${job.id}`;

    if (!force && fs.existsSync(outPath) && fs.statSync(outPath).size > 100) {
      skippedCount += 1;
      entries[key] = {
        id: job.id,
        lang: job.lang,
        text: job.text,
        cleanedText: normalizeLookupText(cleanedText),
        file: publicFile,
      };
      continue;
    }

    try {
      const wavBuffer = await synthesizeWav({
        apiKey,
        model,
        speaker,
        text: cleanedText,
        lang: job.lang,
      });
      fs.writeFileSync(outPath, wavBuffer);
      generatedCount += 1;
      entries[key] = {
        id: job.id,
        lang: job.lang,
        text: job.text,
        cleanedText: normalizeLookupText(cleanedText),
        file: publicFile,
      };
      console.log(`  ✓ ${publicFile} (${wavBuffer.length} bytes)`);
      // Gentle pacing to respect API rate limits
      await sleep(160);
    } catch (err) {
      failedCount += 1;
      console.error(`  ✗ ${publicFile}: ${err instanceof Error ? err.message : err}`);
    }
  }

  const manifest: AudioManifest = {
    version: 1,
    model,
    speaker,
    generatedAt: new Date().toISOString(),
    entries,
  };

  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(
    `[generate-demo-audio] Done! generated=${generatedCount}, skipped=${skippedCount}, failed=${failedCount}. Manifest saved to public/audio/manifest.json`
  );
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith(path.join('scripts', 'generate-demo-audio.ts'));

if (isDirectRun) {
  main().catch((err) => {
    console.error('[generate-demo-audio] Fatal error:', err);
    process.exit(1);
  });
}
