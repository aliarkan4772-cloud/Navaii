/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as lamejs from '@breezystack/lamejs';

/**
 * Split long Persian text into manageable chunks for TTS synthesis
 * without cutting mid-word or mid-sentence whenever possible.
 */
export function splitPersianTextIntoChunks(text: string, maxChars = 950): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const paragraphs = cleaned.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  const pushCurrent = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = '';
    }
  };

  for (const para of paragraphs) {
    if (para.length <= maxChars) {
      if (current && current.length + para.length + 1 > maxChars) {
        pushCurrent();
      }
      current = current ? `${current}\n${para}` : para;
      continue;
    }

    // Paragraph itself is longer than maxChars -> split by sentence boundaries
    const sentences = para.match(/[^.!?؟؛]+[.!?؟؛]*/g) || [para];
    for (const rawSentence of sentences) {
      const sentence = rawSentence.trim();
      if (!sentence) continue;

      if (sentence.length <= maxChars) {
        if (current && current.length + sentence.length + 1 > maxChars) {
          pushCurrent();
        }
        current = current ? `${current} ${sentence}` : sentence;
        continue;
      }

      // Single sentence still too long -> split by Persian/Latin commas or spaces
      const words = sentence.split(/\s+/);
      for (const word of words) {
        if (current && current.length + word.length + 1 > maxChars) {
          pushCurrent();
        }
        current = current ? `${current} ${word}` : word;
      }
    }
    pushCurrent();
  }

  pushCurrent();
  return chunks;
}

/**
 * Detect chapters from Persian text headings (e.g., فصل اول, بخش ۱, ### عنوان).
 */
export function detectChaptersFromText(text: string): { title: string; text: string }[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const headingRegex = /^(?:#{1,3}\s+(.+)|(?:فصل|بخش|قسمت|باب|گفتار)\s+[^\n:]{1,50}[:：]?.*)$/;

  const chapters: { title: string; text: string }[] = [];
  let currentTitle = 'فصل ۱';
  let currentLines: string[] = [];
  let foundAnyHeading = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (headingRegex.test(line) && line.length <= 80) {
      if (foundAnyHeading && currentLines.join('\n').trim()) {
        chapters.push({
          title: currentTitle.replace(/^#{1,3}\s+/, '').trim(),
          text: currentLines.join('\n').trim()
        });
      } else if (!foundAnyHeading && currentLines.join('\n').trim()) {
        chapters.push({
          title: 'مقدمه',
          text: currentLines.join('\n').trim()
        });
      }
      foundAnyHeading = true;
      currentTitle = line.replace(/^#{1,3}\s+/, '').trim();
      currentLines = [];
    } else {
      currentLines.push(rawLine);
    }
  }

  const remaining = currentLines.join('\n').trim();
  if (remaining) {
    chapters.push({
      title: foundAnyHeading ? currentTitle : 'فصل ۱',
      text: remaining
    });
  }

  if (chapters.length === 0 && text.trim()) {
    return [{ title: 'فصل ۱', text: text.trim() }];
  }

  return chapters;
}

/**
 * Decode any browser-supported audio Blob (WAV, MP3, WebM, OGG, M4A) into an AudioBuffer.
 */
export async function decodeBlobToAudioBuffer(blob: Blob): Promise<AudioBuffer> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    return await ctx.decodeAudioData(arrayBuffer);
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Resample an AudioBuffer to targetSampleRate and mix down to mono Float32Array.
 */
async function normalizeToMono(
  buffer: AudioBuffer,
  targetSampleRate: number
): Promise<Float32Array> {
  const lengthInTarget = Math.max(
    1,
    Math.round((buffer.length / buffer.sampleRate) * targetSampleRate)
  );
  const offline = new OfflineAudioContext(1, lengthInTarget, targetSampleRate);
  const src = offline.createBufferSource();
  src.buffer = buffer;
  src.connect(offline.destination);
  src.start(0);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0);
}

/**
 * Encode Float32Array mono/stereo PCM samples into an MP3 Blob using @breezystack/lamejs.
 */
export async function encodeMonoToMp3(
  samples: Float32Array,
  sampleRate: number,
  kbps = 128
): Promise<Blob> {
  const Mp3EncoderCtor =
    (lamejs as unknown as { Mp3Encoder?: new (c: number, sr: number, br: number) => any })
      .Mp3Encoder ||
    (lamejs as unknown as { default?: { Mp3Encoder?: new (c: number, sr: number, br: number) => any } })
      .default?.Mp3Encoder;

  if (!Mp3EncoderCtor) {
    throw new Error('موتور فشرده‌سازی MP3 در مرورگر در دسترس نیست.');
  }

  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }

  const encoder = new Mp3EncoderCtor(1, sampleRate, kbps);
  const mp3Parts: BlobPart[] = [];
  const blockSize = 1152;
  let blockCount = 0;

  for (let i = 0; i < pcm.length; i += blockSize) {
    const chunk = pcm.subarray(i, i + blockSize);
    const encoded: Int8Array = encoder.encodeBuffer(chunk);
    if (encoded.length > 0) {
      mp3Parts.push(new Uint8Array(encoded));
    }
    blockCount += 1;
    if (blockCount % 160 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const flushed: Int8Array = encoder.flush();
  if (flushed.length > 0) {
    mp3Parts.push(new Uint8Array(flushed));
  }

  return new Blob(mp3Parts, { type: 'audio/mpeg' });
}

/**
 * Encode mono Float32Array PCM samples to standard 16-bit WAV Blob.
 */
export function encodeMonoToWav(samples: Float32Array, sampleRate: number): Blob {
  const numChannels = 1;
  const bytesPerSample = 2;
  const dataLength = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Convert any audio Blob (e.g. WAV or WebM) to compact MP3.
 */
export async function convertBlobToMp3(
  blob: Blob,
  kbps = 128
): Promise<{ blob: Blob; durationSeconds: number }> {
  const buffer = await decodeBlobToAudioBuffer(blob);
  const targetRate = buffer.sampleRate;
  const mono = await normalizeToMono(buffer, targetRate);
  const mp3Blob = await encodeMonoToMp3(mono, targetRate, kbps);
  return {
    blob: mp3Blob,
    durationSeconds: Math.max(1, Math.round(buffer.duration))
  };
}

/**
 * Merge multiple audio Blobs sequentially with an optional silence gap (e.g. 1.5s between chapters).
 */
export async function mergeAudioBlobs(
  blobs: Blob[],
  gapSeconds = 0,
  compressToMp3 = true
): Promise<{ blob: Blob; durationSeconds: number }> {
  if (blobs.length === 0) {
    throw new Error('فایل صوتی برای ادغام وجود ندارد.');
  }

  if (blobs.length === 1 && gapSeconds === 0) {
    const buf = await decodeBlobToAudioBuffer(blobs[0]);
    if (compressToMp3 && !blobs[0].type.includes('mpeg') && !blobs[0].type.includes('mp3')) {
      const mono = await normalizeToMono(buf, buf.sampleRate);
      const mp3Blob = await encodeMonoToMp3(mono, buf.sampleRate, 128);
      return { blob: mp3Blob, durationSeconds: Math.max(1, Math.round(buf.duration)) };
    }
    return { blob: blobs[0], durationSeconds: Math.max(1, Math.round(buf.duration)) };
  }

  const decodedBuffers: AudioBuffer[] = [];
  for (const b of blobs) {
    decodedBuffers.push(await decodeBlobToAudioBuffer(b));
  }

  const targetRate = decodedBuffers[0].sampleRate || 24000;
  const gapSamples = Math.max(0, Math.round(gapSeconds * targetRate));
  const monoTracks: Float32Array[] = [];

  for (const buf of decodedBuffers) {
    monoTracks.push(await normalizeToMono(buf, targetRate));
  }

  const totalLength =
    monoTracks.reduce((acc, arr) => acc + arr.length, 0) +
    gapSamples * Math.max(0, monoTracks.length - 1);

  const merged = new Float32Array(totalLength);
  let cursor = 0;
  for (let i = 0; i < monoTracks.length; i++) {
    merged.set(monoTracks[i], cursor);
    cursor += monoTracks[i].length;
    if (i < monoTracks.length - 1 && gapSamples > 0) {
      cursor += gapSamples;
    }
  }

  const durationSeconds = Math.max(1, Math.round(totalLength / targetRate));
  const outBlob = compressToMp3
    ? await encodeMonoToMp3(merged, targetRate, 128)
    : encodeMonoToWav(merged, targetRate);

  return { blob: outBlob, durationSeconds };
}

/**
 * Trim start and end seconds from an audio Blob with smooth 25ms edge fades.
 */
export async function trimAudioBlob(
  blob: Blob,
  trimStartSec: number,
  trimEndSec: number,
  compressToMp3 = true
): Promise<{ blob: Blob; durationSeconds: number }> {
  const buffer = await decodeBlobToAudioBuffer(blob);
  const rate = buffer.sampleRate;
  const mono = await normalizeToMono(buffer, rate);

  const startIdx = Math.max(0, Math.min(mono.length - 1, Math.round(trimStartSec * rate)));
  const endIdx = Math.max(
    startIdx + Math.round(rate * 0.2),
    Math.min(mono.length, mono.length - Math.round(trimEndSec * rate))
  );

  const sliced = mono.slice(startIdx, endIdx);
  const fadeSamples = Math.min(Math.round(rate * 0.025), Math.floor(sliced.length / 4));
  for (let i = 0; i < fadeSamples; i++) {
    const factor = i / Math.max(1, fadeSamples);
    sliced[i] *= factor;
    sliced[sliced.length - 1 - i] *= factor;
  }

  const durationSeconds = Math.max(1, Math.round(sliced.length / rate));
  const outBlob = compressToMp3
    ? await encodeMonoToMp3(sliced, rate, 128)
    : encodeMonoToWav(sliced, rate);

  return { blob: outBlob, durationSeconds };
}

/**
 * Analyze waveform peaks and detect leading/trailing silence & click bounds.
 */
export async function analyzeAudioForTrim(blob: Blob): Promise<{
  durationSeconds: number;
  suggestedTrimStart: number;
  suggestedTrimEnd: number;
  peaks: number[];
}> {
  const buffer = await decodeBlobToAudioBuffer(blob);
  const rate = buffer.sampleRate;
  const data = buffer.getChannelData(0);
  const durationSeconds = buffer.duration;

  // Build 48 normalized waveform bars
  const barCount = 48;
  const step = Math.max(1, Math.floor(data.length / barCount));
  const peaks: number[] = [];
  for (let b = 0; b < barCount; b++) {
    let maxVal = 0;
    const start = b * step;
    const end = Math.min(data.length, start + step);
    for (let i = start; i < end; i++) {
      const abs = Math.abs(data[i]);
      if (abs > maxVal) maxVal = abs;
    }
    peaks.push(Math.max(6, Math.min(100, Math.round(maxVal * 130))));
  }

  // Skip initial 120ms mic click and trailing 120ms click when scanning for speech
  const threshold = 0.025;
  const initialSkip = Math.min(Math.floor(data.length * 0.25), Math.round(rate * 0.15));
  let firstSpeechSample = initialSkip;
  for (let i = initialSkip; i < data.length; i++) {
    if (Math.abs(data[i]) > threshold) {
      firstSpeechSample = i;
      break;
    }
  }

  let lastSpeechSample = Math.max(firstSpeechSample, data.length - initialSkip);
  for (let i = data.length - initialSkip; i > firstSpeechSample; i--) {
    if (Math.abs(data[i]) > threshold) {
      lastSpeechSample = i;
      break;
    }
  }

  const safetyPad = Math.round(rate * 0.1);
  const safeStart = Math.max(0, firstSpeechSample - safetyPad);
  const safeEnd = Math.min(data.length, lastSpeechSample + safetyPad);

  const suggestedTrimStart = Number((safeStart / rate).toFixed(1));
  const suggestedTrimEnd = Number(((data.length - safeEnd) / rate).toFixed(1));

  return {
    durationSeconds,
    suggestedTrimStart: Math.min(suggestedTrimStart, Math.max(0, durationSeconds - 0.5)),
    suggestedTrimEnd: Math.min(suggestedTrimEnd, Math.max(0, durationSeconds - 0.5)),
    peaks
  };
}
