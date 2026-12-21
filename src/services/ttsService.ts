/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ServerStatusResponse, TTSRequestPayload, TTSEngine } from '../types';
import {
  splitPersianTextIntoChunks,
  mergeAudioBlobs,
  convertBlobToMp3
} from '../utils/audioUtils';

export async function fetchServerStatus(): Promise<ServerStatusResponse> {
  try {
    const res = await fetch('/api/status');
    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.warn('Could not reach backend /api/status, using default client status:', err);
    return {
      elevenlabsConfigured: false,
      openaiConfigured: false,
      googleConfigured: false,
      geminiConfigured: false,
      defaultEngine: 'browser'
    };
  }
}

export interface TTSGenerationResult {
  audioBlob?: Blob;
  audioUrl: string;
  durationSeconds: number;
  engineUsed: TTSEngine;
  chunkCount?: number;
}

export interface GenerateSpeechOptions {
  compressToMp3?: boolean;
  onProgress?: (message: string) => void;
}

async function synthesizeSingleChunk(payload: TTSRequestPayload): Promise<Blob> {
  const { text, voiceId, engine, speed = 1.0, pitch = 0, tone = 'storytelling' } = payload;

  const maxAttempts = 2;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text,
          voiceId,
          engine,
          speed,
          pitch,
          tone
        })
      });

      if (!res.ok) {
        let errorMsg = `خطا در دریافت صدا از سرور (کد ${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson.message) {
            errorMsg = errJson.message;
          }
        } catch {
          // ignore JSON parse error
        }

        if ((res.status === 503 || res.status === 429) && attempt < maxAttempts - 1) {
          await new Promise((r) => setTimeout(r, 1800));
          continue;
        }
        throw new Error(errorMsg);
      }

      const contentType = res.headers.get('Content-Type') || 'audio/mpeg';
      const arrayBuffer = await res.arrayBuffer();
      return new Blob([arrayBuffer], { type: contentType });
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxAttempts - 1 && !lastError.message.includes('تنظیم نشده')) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      throw lastError;
    }
  }

  throw lastError || new Error('خطا در دریافت صدا از سرور.');
}

export async function generatePersianSpeech(
  payload: TTSRequestPayload,
  options: GenerateSpeechOptions = {}
): Promise<TTSGenerationResult> {
  const { text, voiceId, engine, speed = 1.0, pitch = 0, tone = 'storytelling' } = payload;
  const { compressToMp3 = true, onProgress } = options;

  // If engine is 'browser', use browser SpeechSynthesis as zero-config live fallback
  if (engine === 'browser') {
    return new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return reject(new Error('مرورگر شما از قابلیت گفتار داخلی پشتیبانی نمی‌کند.'));
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'fa-IR';
      utterance.rate = speed;

      const voices = window.speechSynthesis.getVoices();
      const faVoice = voices.find((v) => v.lang.toLowerCase().includes('fa'));
      if (faVoice) {
        utterance.voice = faVoice;
      }

      const wordCount = text.trim().split(/\s+/).length;
      const estimatedSeconds = Math.max(3, Math.round(wordCount / 2.2 / speed));

      resolve({
        audioUrl: '',
        durationSeconds: estimatedSeconds,
        engineUsed: 'browser',
        chunkCount: 1
      });
    });
  }

  // Split long text into manageable chunks to avoid timeouts/token truncation
  const chunks = splitPersianTextIntoChunks(text, 950);
  const chunkBlobs: Blob[] = [];

  for (let i = 0; i < chunks.length; i++) {
    if (chunks.length > 1) {
      onProgress?.(`در حال تولید بخش ${i + 1} از ${chunks.length} متن طولانی...`);
    } else {
      onProgress?.(`در حال پردازش گفتار فارسی با موتور ${engine.toUpperCase()}...`);
    }

    const chunkBlob = await synthesizeSingleChunk({
      text: chunks[i],
      voiceId,
      engine,
      speed,
      pitch,
      tone
    });
    chunkBlobs.push(chunkBlob);
  }

  let finalBlob: Blob;
  let durationSeconds = 0;

  if (chunkBlobs.length > 1) {
    onProgress?.(
      compressToMp3
        ? 'در حال اتصال بخش‌ها و فشرده‌سازی به فرمت کم‌حجم MP3...'
        : 'در حال اتصال یکپارچه بخش‌های صوتی...'
    );
    const merged = await mergeAudioBlobs(chunkBlobs, 0, compressToMp3);
    finalBlob = merged.blob;
    durationSeconds = merged.durationSeconds;
  } else {
    const rawBlob = chunkBlobs[0];
    if (compressToMp3 && !rawBlob.type.includes('mpeg') && !rawBlob.type.includes('mp3')) {
      onProgress?.('در حال تبدیل خروجی به فرمت کم‌حجم MP3...');
      const converted = await convertBlobToMp3(rawBlob, 128);
      finalBlob = converted.blob;
      durationSeconds = converted.durationSeconds;
    } else {
      finalBlob = rawBlob;
      const urlForMeasure = URL.createObjectURL(finalBlob);
      durationSeconds = await measureAudioDuration(urlForMeasure);
      URL.revokeObjectURL(urlForMeasure);
    }
  }

  const audioUrl = URL.createObjectURL(finalBlob);

  return {
    audioBlob: finalBlob,
    audioUrl,
    durationSeconds,
    engineUsed: engine,
    chunkCount: chunks.length
  };
}

function measureAudioDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    audio.addEventListener('loadedmetadata', () => {
      const dur = audio.duration;
      if (dur && !isNaN(dur) && isFinite(dur)) {
        resolve(Math.round(dur));
      } else {
        resolve(0);
      }
    });
    audio.addEventListener('error', () => {
      resolve(0);
    });
    // Fallback timeout in case loadedmetadata doesn't fire
    setTimeout(() => {
      resolve(0);
    }, 5000);
  });
}

export async function optimizePersianText(text: string, mode: 'diacritics' | 'chapterize' | 'clean' = 'diacritics'): Promise<string> {
  const res = await fetch('/api/optimize-text', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text, mode })
  });

  if (!res.ok) {
    let msg = 'خطا در برقراری ارتباط با دستیار هوش مصنوعی (Gemini)';
    try {
      const data = await res.json();
      if (data.message) msg = data.message;
    } catch (e) {}
    throw new Error(msg);
  }

  const data = await res.json();
  return data.optimizedText || text;
}
