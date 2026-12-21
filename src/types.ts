/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type VoiceGender = 'female' | 'male';

export type TTSEngine = 'gemini' | 'elevenlabs' | 'openai' | 'google' | 'browser' | 'recording';

export type ReadingTone = 'storytelling' | 'calm' | 'formal' | 'poetic';

export interface VoiceOption {
  id: string;
  name: string;
  persianName: string;
  gender: VoiceGender;
  engine: TTSEngine;
  description: string;
  sampleText: string;
}

export interface AudiobookChapter {
  id: string;
  index: number;
  title: string;
  text: string;
  audioBlob?: Blob;
  audioUrl: string;
  durationSeconds: number;
  voiceId: string;
  voiceName: string;
  engine: TTSEngine;
  speed: number;
  tone?: ReadingTone;
}

export interface AudiobookProject {
  id: string;
  title: string;
  text: string;
  audioBlob?: Blob;
  audioUrl: string;
  durationSeconds: number;
  voiceId: string;
  voiceName: string;
  gender: VoiceGender;
  engine: TTSEngine;
  speed: number;
  pitch: number;
  tone?: ReadingTone;
  coverImage?: string;
  chapters?: AudiobookChapter[];
  createdAt: string; // ISO date or Persian formatted string
  fileSize?: number;
}

export interface TTSSettings {
  defaultEngine: TTSEngine;
  defaultVoiceId: string;
  defaultSpeed: number;
  defaultPitch: number;
  defaultTone: ReadingTone;
  compressToMp3: boolean;
  autoSaveToLibrary: boolean;
}

export interface TTSRequestPayload {
  text: string;
  voiceId: string;
  engine: TTSEngine;
  speed: number;
  pitch?: number;
  tone?: ReadingTone;
}

export interface ServerStatusResponse {
  elevenlabsConfigured: boolean;
  openaiConfigured: boolean;
  googleConfigured: boolean;
  geminiConfigured: boolean;
  defaultEngine: TTSEngine;
}
