/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import JSZip from 'jszip';
import { AudiobookProject, TTSSettings } from '../types';
import { convertBlobToMp3, mergeAudioBlobs } from '../utils/audioUtils';

const DB_NAME = 'Ava_Audiobook_DB';
const DB_VERSION = 1;
const PROJECTS_STORE = 'projects';
const SETTINGS_KEY = 'ava_tts_settings_v1';

const DEFAULT_SETTINGS: TTSSettings = {
  defaultEngine: 'gemini',
  defaultVoiceId: 'Kore',
  defaultSpeed: 1.0,
  defaultPitch: 0,
  defaultTone: 'storytelling',
  compressToMp3: true,
  autoSaveToLibrary: true,
};

// Open IndexedDB database
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        const store = db.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('gender', 'gender', { unique: false });
      }
    };
  });
}

function hydrateProjectUrls(item: AudiobookProject): AudiobookProject {
  if (item.audioBlob) {
    item.audioUrl = URL.createObjectURL(item.audioBlob);
  }
  if (item.chapters && item.chapters.length > 0) {
    item.chapters = item.chapters.map((ch) => {
      if (ch.audioBlob) {
        return { ...ch, audioUrl: URL.createObjectURL(ch.audioBlob) };
      }
      return ch;
    });
  }
  return item;
}

// Save a project to IndexedDB
export async function saveAudiobookProject(project: AudiobookProject): Promise<AudiobookProject> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(PROJECTS_STORE, 'readwrite');
    const store = transaction.objectStore(PROJECTS_STORE);

    const request = store.put(project);
    request.onsuccess = () => resolve(project);
    request.onerror = () => reject(request.error);
  });
}

// Get all saved projects
export async function getAllProjects(): Promise<AudiobookProject[]> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(PROJECTS_STORE, 'readonly');
      const store = transaction.objectStore(PROJECTS_STORE);
      const request = store.getAll();

      request.onsuccess = () => {
        const results: AudiobookProject[] = request.result || [];
        results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const processed = results.map(hydrateProjectUrls);
        resolve(processed);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn('Could not open IndexedDB, returning empty library:', err);
    return [];
  }
}

// Get a single project by ID
export async function getProjectById(id: string): Promise<AudiobookProject | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(PROJECTS_STORE, 'readonly');
    const store = transaction.objectStore(PROJECTS_STORE);
    const request = store.get(id);

    request.onsuccess = () => {
      const item: AudiobookProject | undefined = request.result;
      resolve(item ? hydrateProjectUrls(item) : undefined);
    };
    request.onerror = () => reject(request.error);
  });
}

// Rename a project
export async function renameProject(id: string, newTitle: string): Promise<boolean> {
  const item = await getProjectById(id);
  if (!item) return false;
  item.title = newTitle;
  await saveAudiobookProject(item);
  return true;
}

// Delete a project
export async function deleteProject(id: string): Promise<boolean> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(PROJECTS_STORE, 'readwrite');
    const store = transaction.objectStore(PROJECTS_STORE);
    const request = store.delete(id);

    request.onsuccess = () => resolve(true);
    request.onerror = () => reject(request.error);
  });
}

function getAudioExtension(mimeType?: string): string {
  if (!mimeType) return 'mp3';
  const lower = mimeType.toLowerCase();
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('webm')) return 'webm';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mp4') || lower.includes('m4a') || lower.includes('aac')) return 'm4a';
  return 'mp3';
}

function triggerBlobDownload(blobOrUrl: Blob | string, filename: string) {
  const url = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (typeof blobOrUrl !== 'string') {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
}

function sanitizeFileName(title: string): string {
  return (
    (title || 'Ava_Audiobook')
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9_\u0600-\u06FF]/g, '') || 'Ava_Audiobook'
  );
}

// Download project audio file (optionally converting WAV/WebM to MP3 if requested)
export function downloadProjectMp3(project: AudiobookProject): boolean {
  let url = project.audioUrl;
  if (project.audioBlob) {
    url = URL.createObjectURL(project.audioBlob);
  }
  if (!url) {
    return false;
  }

  const ext = getAudioExtension(project.audioBlob?.type);
  const filename = `${sanitizeFileName(project.title)}_${project.id.slice(0, 4)}.${ext}`;
  triggerBlobDownload(url, filename);
  return true;
}

// Download single chapter or convert a project's blob explicitly to compact MP3
export async function downloadBlobAsMp3(
  blob: Blob,
  title: string,
  suffix = ''
): Promise<void> {
  let mp3Blob = blob;
  if (!blob.type.includes('mpeg') && !blob.type.includes('mp3')) {
    const converted = await convertBlobToMp3(blob, 128);
    mp3Blob = converted.blob;
  }
  const filename = `${sanitizeFileName(title)}${suffix ? `_${suffix}` : ''}.mp3`;
  triggerBlobDownload(mp3Blob, filename);
}

// Merge all chapters of a multi-chapter book with 1.5s pause between chapters and download as one MP3
export async function downloadMergedBookMp3(
  project: AudiobookProject,
  gapSeconds = 1.5
): Promise<boolean> {
  const chapters = project.chapters?.filter((ch) => Boolean(ch.audioBlob)) || [];
  if (chapters.length === 0) {
    if (project.audioBlob) {
      await downloadBlobAsMp3(project.audioBlob, project.title, 'full');
      return true;
    }
    return false;
  }

  const blobs = chapters.map((ch) => ch.audioBlob as Blob);
  const { blob: mergedMp3 } = await mergeAudioBlobs(blobs, gapSeconds, true);
  triggerBlobDownload(mergedMp3, `${sanitizeFileName(project.title)}_FullBook.mp3`);
  return true;
}

// Compute approximate IndexedDB byte size of all projects
export function calculateProjectSizeBytes(project: AudiobookProject): number {
  let total = project.audioBlob?.size || 0;
  if (project.chapters && project.chapters.length > 0) {
    for (const ch of project.chapters) {
      total += ch.audioBlob?.size || 0;
    }
  }
  return total;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function base64ToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

// Export entire library (projects, chapters, covers, audio blobs) as a portable JSON backup file
export async function exportLibraryBackup(): Promise<number> {
  const projects = await getAllProjects();
  const serialized = await Promise.all(
    projects.map(async (proj) => {
      const audioDataUrl = proj.audioBlob ? await blobToBase64(proj.audioBlob) : undefined;
      const chapters = proj.chapters
        ? await Promise.all(
            proj.chapters.map(async (ch) => ({
              ...ch,
              audioBlob: undefined,
              audioUrl: '',
              audioDataUrl: ch.audioBlob ? await blobToBase64(ch.audioBlob) : undefined
            }))
          )
        : undefined;

      return {
        ...proj,
        audioBlob: undefined,
        audioUrl: '',
        audioDataUrl,
        chapters
      };
    })
  );

  const backupPayload = {
    app: 'Ava Persian Audiobook Studio',
    version: 2,
    exportedAt: new Date().toISOString(),
    projects: serialized
  };

  const jsonBlob = new Blob([JSON.stringify(backupPayload)], { type: 'application/json' });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(jsonBlob, `Ava_Library_Backup_${dateStamp}.ava-backup.json`);
  return projects.length;
}

// Export entire audiobook library as a clean organized ZIP archive (MP3 audio files, covers, texts)
export async function exportLibraryAsZip(): Promise<number> {
  const projects = await getAllProjects();
  if (projects.length === 0) {
    throw new Error('کتابخانه شما هنوز خالی است. ابتدا یک کتاب صوتی بسازید.');
  }

  const zip = new JSZip();
  const manifest: Array<{
    folder: string;
    id: string;
    title: string;
    voiceName: string;
    durationSeconds: number;
    chaptersCount: number;
    createdAt: string;
  }> = [];

  for (let i = 0; i < projects.length; i++) {
    const proj = projects[i];
    const indexPrefix = String(i + 1).padStart(2, '0');
    const folderName = `${indexPrefix}_${sanitizeFileName(proj.title)}`;
    const folder = zip.folder(folderName);
    if (!folder) continue;

    // Save text transcript
    folder.file('text.txt', proj.text || '');

    // Save cover image if present
    if (proj.coverImage && proj.coverImage.startsWith('data:image/')) {
      const base64Part = proj.coverImage.split(',')[1];
      if (base64Part) {
        const isPng = proj.coverImage.startsWith('data:image/png');
        folder.file(isPng ? 'cover.png' : 'cover.jpg', base64Part, { base64: true });
      }
    }

    // Save chapters or single audio as MP3 when possible
    if (proj.chapters && proj.chapters.length > 0) {
      for (let c = 0; c < proj.chapters.length; c++) {
        const ch = proj.chapters[c];
        if (!ch.audioBlob) continue;
        let audioBlob = ch.audioBlob;
        if (!audioBlob.type.includes('mpeg') && !audioBlob.type.includes('mp3')) {
          try {
            const converted = await convertBlobToMp3(audioBlob, 128);
            audioBlob = converted.blob;
          } catch {
            // Keep original blob if browser cannot decode
          }
        }
        const ext = getAudioExtension(audioBlob.type);
        const chName = `${String(c + 1).padStart(2, '0')}_${sanitizeFileName(ch.title)}.${ext}`;
        folder.file(chName, audioBlob);
      }
    } else if (proj.audioBlob) {
      let audioBlob = proj.audioBlob;
      if (!audioBlob.type.includes('mpeg') && !audioBlob.type.includes('mp3')) {
        try {
          const converted = await convertBlobToMp3(audioBlob, 128);
          audioBlob = converted.blob;
        } catch {
          // Keep original blob if browser cannot decode
        }
      }
      const ext = getAudioExtension(audioBlob.type);
      folder.file(`${sanitizeFileName(proj.title)}.${ext}`, audioBlob);
    }

    const info = {
      id: proj.id,
      title: proj.title,
      voiceName: proj.voiceName,
      engine: proj.engine,
      tone: proj.tone,
      speed: proj.speed,
      durationSeconds: proj.durationSeconds,
      chaptersCount: proj.chapters?.length || 1,
      createdAt: proj.createdAt
    };
    folder.file('info.json', JSON.stringify(info, null, 2));
    manifest.push({
      folder: folderName,
      id: proj.id,
      title: proj.title,
      voiceName: proj.voiceName,
      durationSeconds: proj.durationSeconds,
      chaptersCount: proj.chapters?.length || 1,
      createdAt: proj.createdAt
    });
  }

  zip.file('Ava_Library_Manifest.json', JSON.stringify(manifest, null, 2));

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(zipBlob, `Ava_Audiobooks_Library_${dateStamp}.zip`);
  return projects.length;
}

// Download the full clean application source code as a ZIP archive from server
export async function downloadSourceCodeZip(): Promise<void> {
  const res = await fetch('/api/export-source-zip');
  if (!res.ok) {
    throw new Error('خطا در دریافت فایل ZIP سورس پروژه از سرور.');
  }
  const blob = await res.blob();
  triggerBlobDownload(blob, 'Ava_Audiobook_Studio_Source.zip');
}

// Import library backup JSON file and restore projects into IndexedDB
export async function importLibraryBackup(file: File): Promise<number> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const items = Array.isArray(parsed?.projects) ? parsed.projects : [];
  if (items.length === 0) {
    throw new Error('فایل بکاپ معتبر نیست یا هیچ کتابی در آن یافت نشد.');
  }

  let importedCount = 0;
  for (const raw of items) {
    const audioBlob = raw.audioDataUrl ? await base64ToBlob(raw.audioDataUrl) : undefined;
    const chapters = Array.isArray(raw.chapters)
      ? await Promise.all(
          raw.chapters.map(async (ch: any) => {
            const chBlob = ch.audioDataUrl ? await base64ToBlob(ch.audioDataUrl) : undefined;
            return {
              id: ch.id,
              index: ch.index,
              title: ch.title,
              text: ch.text,
              audioBlob: chBlob,
              audioUrl: chBlob ? URL.createObjectURL(chBlob) : '',
              durationSeconds: ch.durationSeconds || 0,
              voiceId: ch.voiceId,
              voiceName: ch.voiceName,
              engine: ch.engine,
              speed: ch.speed || 1.0,
              tone: ch.tone
            };
          })
        )
      : undefined;

    const restored: AudiobookProject = {
      id: raw.id || `ava_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: raw.title || 'کتاب بازیابی‌شده',
      text: raw.text || '',
      audioBlob,
      audioUrl: audioBlob ? URL.createObjectURL(audioBlob) : '',
      durationSeconds: raw.durationSeconds || 0,
      voiceId: raw.voiceId || 'Kore',
      voiceName: raw.voiceName || 'آوا',
      gender: raw.gender || 'female',
      engine: raw.engine || 'gemini',
      speed: raw.speed || 1.0,
      pitch: raw.pitch || 0,
      tone: raw.tone,
      coverImage: raw.coverImage,
      chapters,
      createdAt: raw.createdAt || new Date().toISOString()
    };

    await saveAudiobookProject(restored);
    importedCount += 1;
  }

  return importedCount;
}

// Settings management in localStorage
export function getTTSSettings(): TTSSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
    }
  } catch (err) {
    console.error('Error loading settings:', err);
  }
  return DEFAULT_SETTINGS;
}

export function saveTTSSettings(settings: TTSSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.error('Error saving settings:', err);
  }
}
