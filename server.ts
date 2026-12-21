import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import JSZip from 'jszip';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';

const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// speechMetadata and speechConfig require v1beta (SDK 3.0+ defaults to v1).
const audioAi = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isTransientGeminiError(err: any): boolean {
  const status = err?.status || err?.code || err?.error?.code;
  if ([429, 500, 502, 503, 504].includes(Number(status))) return true;
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('resource_exhausted') ||
    msg.includes('429') ||
    msg.includes('timed out') ||
    msg.includes('econnreset')
  );
}

function formatGeminiErrorForUser(err: any): { status: number; message: string } {
  const rawMsg = String(err?.message || err || '');
  const lower = rawMsg.toLowerCase();

  if (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  ) {
    return {
      status: 503,
      message:
        'سرویس هوش مصنوعی جمینی در این لحظه به دلیل شلوغی موقت پاسخگو نیست. لطفاً چند ثانیه دیگر دوباره امتحان کنید یا موقتاً از بخش «ضبط با صدای خودتان» / «صدای مرورگر» استفاده نمایید.'
    };
  }

  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'سهمیه درخواست‌های لحظه‌ای سرویس جمینی پر شده است. لطفاً کمی صبر کرده و دوباره تلاش کنید.'
    };
  }

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'کلید API سرویس Gemini معتبر نیست یا مجوز دسترسی ندارد. لطفاً تنظیمات کلید را بررسی کنید.'
    };
  }

  return {
    status: 500,
    message: 'خطای موقت در ارتباط با سرویس جمینی رخ داد. لطفاً چند لحظه دیگر دوباره تلاش کنید.'
  };
}

// Helper: check API key status
app.get('/api/status', (req, res) => {
  const elevenlabsConfigured = Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_API_KEY.trim() !== '');
  const openaiConfigured = Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim() !== '');
  const googleConfigured = Boolean((process.env.GOOGLE_TTS_API_KEY || process.env.GOOGLE_API_KEY) && (process.env.GOOGLE_TTS_API_KEY || process.env.GOOGLE_API_KEY)?.trim() !== '');
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== '');

  let defaultEngine: 'gemini' | 'elevenlabs' | 'openai' | 'google' | 'browser' = 'browser';
  if (geminiConfigured) defaultEngine = 'gemini';
  else if (elevenlabsConfigured) defaultEngine = 'elevenlabs';
  else if (openaiConfigured) defaultEngine = 'openai';
  else if (googleConfigured) defaultEngine = 'google';

  res.json({
    elevenlabsConfigured,
    openaiConfigured,
    googleConfigured,
    geminiConfigured,
    defaultEngine
  });
});

// Real TTS Synthesis endpoint
app.post('/api/tts', async (req, res) => {
  try {
    const { text, voiceId, engine, speed = 1.0, pitch = 0, tone = 'storytelling' } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({
        error: true,
        code: 'EMPTY_TEXT',
        message: 'لطفاً متن فارسی مورد نظر برای تبدیل به صدا را وارد کنید.'
      });
    }

    // 0. Gemini Native TTS Engine (uses GEMINI_API_KEY)
    if (engine === 'gemini') {
      if (!audioAi) {
        return res.status(400).json({
          error: true,
          code: 'MISSING_GEMINI_KEY',
          message: 'کلید API سرویس Gemini در سرور تنظیم نشده است (متغیر GEMINI_API_KEY).'
        });
      }

      const validVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
      const chosenVoice = validVoices.includes(voiceId) ? voiceId : 'Kore';

      const numericSpeed = Number(speed) || 1.0;
      const numericPitch = Number(pitch) || 0;

      const toneStyles: Record<string, string> = {
        storytelling: 'Warm, expressive Persian audiobook storyteller with engaging narrative inflection, clear Farsi pronunciation, and natural emotional pauses',
        calm: 'Soft, soothing, serene late-night Persian audiobook narrator with gentle unhurried flow and comforting warmth',
        formal: 'Clear, authoritative, articulate formal Persian narrator suitable for history, science, and documentary literature',
        poetic: 'Lyrical, melodic Persian poetry recital with graceful cadence, delicate pauses, and heartfelt expression'
      };

      let style = toneStyles[tone] || toneStyles.storytelling;
      if (numericSpeed < 0.85) style += ', slow and deliberate pacing';
      else if (numericSpeed > 1.2) style += ', brisk and energetic pacing';
      if (numericPitch <= -2) style += ', deeper vocal tone';
      else if (numericPitch >= 2) style += ', brighter vocal tone';

      // Retry transient 503/high-demand errors and fall back from flash-lite-tts to flash-tts
      const modelCandidates = [
        { model: 'gemini-3.8-flash-lite-tts', retries: 2 },
        { model: 'gemini-3.8-flash-tts', retries: 2 },
      ];

      let base64Audio: string | undefined;
      let lastErr: any;

      for (const candidate of modelCandidates) {
        for (let attempt = 0; attempt < candidate.retries; attempt++) {
          try {
            const interaction = await audioAi.interactions.create({
              model: candidate.model,
              input: [
                {
                  type: 'text',
                  text: text.trim(),
                  annotations: [
                    {
                      type: 'speech_metadata',
                      style,
                    },
                  ],
                },
              ],
              response_format: { type: 'audio' },
              generation_config: {
                speech_config: [
                  {
                    voice: chosenVoice,
                  },
                ],
              },
              store: false,
            });

            base64Audio = interaction.output_audio?.data;
            if (base64Audio) break;
          } catch (err: any) {
            lastErr = err;
            if (isTransientGeminiError(err)) {
              const waitMs = 1000 * (attempt + 1);
              console.warn(`Gemini TTS ${candidate.model} attempt ${attempt + 1} failed with transient error, retrying in ${waitMs}ms...`);
              await sleep(waitMs);
              continue;
            }
            throw err;
          }
        }
        if (base64Audio) break;
      }

      if (!base64Audio) {
        if (lastErr) {
          const mapped = formatGeminiErrorForUser(lastErr);
          return res.status(mapped.status).json({
            error: true,
            code: 'GEMINI_TTS_UNAVAILABLE',
            message: mapped.message
          });
        }
        return res.status(500).json({
          error: true,
          code: 'GEMINI_TTS_EMPTY',
          message: 'پاسخ صوتی از سرویس جمینی دریافت نشد. لطفاً دوباره تلاش کنید.'
        });
      }

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', wavBuffer.length.toString());
      return res.send(wavBuffer);
    }

    // 1. ElevenLabs TTS Engine
    if (engine === 'elevenlabs') {
      const apiKey = process.env.ELEVENLABS_API_KEY;
      if (!apiKey || !apiKey.trim()) {
        return res.status(400).json({
          error: true,
          code: 'MISSING_ELEVENLABS_KEY',
          message: 'کلید API سرویس ElevenLabs در سرور تنظیم نشده است (متغیر ELEVENLABS_API_KEY). لطفاً کلید خود را در تنظیمات محیطی وارد کنید یا از گویندگان جمینی استفاده نمایید.'
        });
      }

      const elevenUrl = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`;
      const response = await fetch(elevenUrl, {
        method: 'POST',
        headers: {
          'Accept': 'audio/mpeg',
          'Content-Type': 'application/json',
          'xi-api-key': apiKey
        },
        body: JSON.stringify({
          model_id: 'eleven_multilingual_v2',
          text: text,
          voice_settings: {
            stability: 0.55,
            similarity_boost: 0.75,
            style: 0.2,
            use_speaker_boost: true
          }
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('ElevenLabs API Error:', response.status, errorText);
        return res.status(response.status).json({
          error: true,
          code: 'ELEVENLABS_API_ERROR',
          message: `خطا در دریافت صدا از ElevenLabs: ${response.statusText}. لطفاً اعتبار یا کلید API خود را بررسی کنید.`
        });
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', buffer.length.toString());
      return res.send(buffer);
    }

    // 2. OpenAI TTS Engine
    if (engine === 'openai') {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey || !apiKey.trim()) {
        return res.status(400).json({
          error: true,
          code: 'MISSING_OPENAI_KEY',
          message: 'کلید API سرویس OpenAI در سرور تنظیم نشده است (متغیر OPENAI_API_KEY). لطفاً از گویندگان جمینی یا مرورگر استفاده کنید.'
        });
      }

      const response = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'tts-1',
          input: text,
          voice: voiceId || 'nova',
          speed: Number(speed) || 1.0,
          response_format: 'mp3'
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('OpenAI TTS Error:', response.status, errorText);
        return res.status(response.status).json({
          error: true,
          code: 'OPENAI_API_ERROR',
          message: `خطا در برقراری ارتباط با OpenAI TTS: ${response.statusText}. لطفاً اعتبار یا وضعیت کلید را بررسی کنید.`
        });
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', buffer.length.toString());
      return res.send(buffer);
    }

    // 3. Google Cloud TTS Engine
    if (engine === 'google') {
      const apiKey = process.env.GOOGLE_TTS_API_KEY || process.env.GOOGLE_API_KEY;
      if (!apiKey || !apiKey.trim()) {
        return res.status(400).json({
          error: true,
          code: 'MISSING_GOOGLE_KEY',
          message: 'کلید API سرویس Google Cloud TTS در سرور تنظیم نشده است (متغیر GOOGLE_TTS_API_KEY). لطفاً از گویندگان جمینی استفاده نمایید.'
        });
      }

      const response = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          input: { text },
          voice: {
            languageCode: 'fa-IR',
            name: voiceId || 'fa-IR-Standard-A'
          },
          audioConfig: {
            audioEncoding: 'MP3',
            speakingRate: Number(speed) || 1.0,
            pitch: Number(pitch) || 0
          }
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Google Cloud TTS Error:', response.status, errorText);
        return res.status(response.status).json({
          error: true,
          code: 'GOOGLE_TTS_ERROR',
          message: `خطا در ارتباط با سرویس گوگل: ${response.statusText}.`
        });
      }

      const data = await response.json();
      if (!data.audioContent) {
        return res.status(500).json({
          error: true,
          message: 'فایل صوتی در پاسخ سرور گوگل یافت نشد.'
        });
      }

      const buffer = Buffer.from(data.audioContent, 'base64');
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', buffer.length.toString());
      return res.send(buffer);
    }

    return res.status(400).json({
      error: true,
      message: 'موتور تبدیل متن به صدا نامعتبر است.'
    });
  } catch (err: any) {
    console.error('Server TTS Error:', err);
    if (isTransientGeminiError(err) || String(err?.message || '').includes('API_KEY')) {
      const mapped = formatGeminiErrorForUser(err);
      return res.status(mapped.status).json({
        error: true,
        message: mapped.message
      });
    }
    return res.status(500).json({
      error: true,
      message: err?.message || 'خطای داخلی سرور در تولید کتاب صوتی.'
    });
  }
});

// Gemini AI text editor/assistant for Persian Audiobook narration
app.post('/api/optimize-text', async (req, res) => {
  try {
    const { text, mode = 'diacritics' } = req.body;
    if (!text) {
      return res.status(400).json({ error: true, message: 'متن خالی است.' });
    }

    if (!audioAi && !ai) {
      return res.status(400).json({
        error: true,
        message: 'کلید GEMINI_API_KEY در سرور تنظیم نشده است.'
      });
    }

    let prompt = '';
    if (mode === 'diacritics') {
      prompt = `شما یک ویراستار و گوینده حرفه‌ای کتاب‌های صوتی فارسی هستید.
متن فارسی زیر را برای خوانش صوتی روان (TTS) ویرایش کنید:
1. علائم نگارشی (نقطه، کاما، علامت سؤال) را به درستی و به صورت دقیق قرار دهید تا وقفه‌های گفتاری طبیعی باشند.
2. کلماتی که ممکن است توسط ربات اشتباه تلفظ شوند را با حرکات یا اعراب ضروری روشن کنید یا املای روان‌تر بنویسید.
3. هیچ توضیحی به پاسخ اضافه نکنید، فقط و فقط متن نهایی ویرایش‌شده و آماده گویندگی را برگردانید.

متن ورودی:
${text}`;
    } else if (mode === 'chapterize') {
      prompt = `شما یک سردبیر کتاب صوتی هستید. متن فارسی زیر را بررسی کرده و آن را به بخش‌های مرتب با عنوان‌های کوتاه و زیبا تقسیم‌بندی کنید تا شنونده به راحتی آن را گوش دهد. فقط متن ساختاریافته فارسی را برگردانید:

${text}`;
    } else {
      prompt = `متن فارسی زیر را برای ضبط کتاب صوتی ویرایش ادبی و روان‌سازی کنید. فقط متن نهایی را برگردانید:\n\n${text}`;
    }

    const textModels = ['gemini-helium', 'gemini-4-hydrogen'];
    let optimizedText = '';
    let lastErr: any;

    for (const model of textModels) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          if (audioAi) {
            const interaction = await audioAi.interactions.create({
              model,
              input: prompt,
              store: false,
            });
            optimizedText = interaction.output_text?.trim() || '';
          } else if (ai) {
            const response = await ai.models.generateContent({
              model,
              contents: prompt,
            });
            optimizedText = response.text?.trim() || '';
          }
          if (optimizedText) break;
        } catch (err: any) {
          lastErr = err;
          if (isTransientGeminiError(err)) {
            await sleep(900 * (attempt + 1));
            continue;
          }
          throw err;
        }
      }
      if (optimizedText) break;
    }

    if (!optimizedText && lastErr) {
      const mapped = formatGeminiErrorForUser(lastErr);
      return res.status(mapped.status).json({
        error: true,
        message: mapped.message
      });
    }

    return res.json({ optimizedText: optimizedText || text });
  } catch (err: any) {
    console.error('Optimize Text Error:', err);
    const mapped = formatGeminiErrorForUser(err);
    return res.status(mapped.status).json({
      error: true,
      message: mapped.message || 'خطا در ویرایش هوشمند متن.'
    });
  }
});

// Export clean application source code as a ZIP archive (excludes secrets, .env, node_modules, dist)
app.get('/api/export-source-zip', async (_req, res) => {
  try {
    const rootDir = path.resolve(process.cwd());
    const zip = new JSZip();
    const excludedDirs = new Set(['node_modules', 'dist', '.git', '.aistudio', 'assets', '.cache', 'tmp']);
    const excludedFiles = new Set(['.DS_Store', 'Thumbs.db']);

    const addDirectoryToZip = async (currentDir: string) => {
      const entries = await fs.promises.readdir(currentDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isSymbolicLink()) continue;

        const fullPath = path.resolve(currentDir, entry.name);
        if (!fullPath.startsWith(rootDir + path.sep)) continue;

        if (entry.isDirectory()) {
          if (excludedDirs.has(entry.name)) continue;
          await addDirectoryToZip(fullPath);
        } else if (entry.isFile()) {
          if (excludedFiles.has(entry.name)) continue;
          if (entry.name === '.env' || (entry.name.startsWith('.env.') && entry.name !== '.env.example')) {
            continue;
          }
          if (entry.name.endsWith('.pem') || entry.name.endsWith('.key') || entry.name.endsWith('.log')) {
            continue;
          }

          const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/');
          const content = await fs.promises.readFile(fullPath);
          zip.file(relPath, content);
        }
      }
    };

    await addDirectoryToZip(rootDir);

    const zipBuffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 }
    });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="Ava_Audiobook_Studio_Source.zip"');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', zipBuffer.length.toString());
    return res.send(zipBuffer);
  } catch (err: any) {
    console.error('Export Source ZIP Error:', err);
    return res.status(500).json({
      error: true,
      message: 'خطا در آماده‌سازی فایل ZIP سورس پروژه.'
    });
  }
});

// Vite Middleware for Development / Static serving for Production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    // Self-cleaning stub if a browser already registered dev-sw.js from an earlier session
    app.get('/dev-sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.send(
        `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
    } catch (_) {}
  })());
});`
      );
    });

    app.get('/manifest.webmanifest', (_req, res) => {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.json({
        id: '/',
        name: 'آوا — استودیوی ساخت کتاب صوتی هوشمند',
        short_name: 'آوا استودیو',
        description: 'ساخت، ویرایش و گوش دادن به کتاب‌های صوتی فارسی با هوش مصنوعی و ضبط شخصی',
        theme_color: '#0B132B',
        background_color: '#0B132B',
        display: 'standalone',
        orientation: 'portrait',
        dir: 'rtl',
        lang: 'fa',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      });
    });

    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      // Never return HTML for missing static assets or API paths
      if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/assets/') ||
        /\.[a-z0-9]+$/i.test(req.path)
      ) {
        return res.status(404).end();
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ava Persian Audiobook Server running on http://localhost:${PORT}`);
  });
}

startServer();
