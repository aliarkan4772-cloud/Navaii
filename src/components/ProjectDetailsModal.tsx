/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Play,
  Pause,
  Download,
  FileText,
  Volume2,
  Trash2,
  Edit3,
  Check,
  Layers,
  RefreshCw,
  Loader2,
  Upload,
  BookOpen,
  Sparkles,
  FileAudio,
  Mic
} from 'lucide-react';
import { AudiobookProject, ReadingTone, VoiceGender } from '../types';
import { PERSIAN_VOICES } from '../data/persianVoices';
import { generatePersianSpeech } from '../services/ttsService';
import { downloadBlobAsMp3 } from '../services/storageService';
import { VoiceRecorderPanel } from './VoiceRecorderPanel';
import {
  COVER_THEMES,
  generatePersianBookCover,
  processUploadedCoverImage
} from '../utils/coverUtils';

interface ProjectDetailsModalProps {
  project: AudiobookProject | null;
  onClose: () => void;
  onDownloadMp3: (project: AudiobookProject) => void;
  onDownloadMergedBook: (project: AudiobookProject) => Promise<void>;
  onUpdateProject: (updated: AudiobookProject) => Promise<void>;
  onNotify?: (msg: string) => void;
  onRename: (id: string, newTitle: string) => void;
  onDelete: (id: string) => void;
}

const TONE_OPTIONS: { id: ReadingTone; label: string }[] = [
  { id: 'storytelling', label: 'داستانی' },
  { id: 'calm', label: 'آرام و شبانه' },
  { id: 'formal', label: 'رسمی' },
  { id: 'poetic', label: 'شاعرانه' }
];

const PLAYBACK_SPEEDS = [0.8, 1.0, 1.2, 1.5];

export const ProjectDetailsModal: React.FC<ProjectDetailsModalProps> = ({
  project,
  onClose,
  onDownloadMp3,
  onDownloadMergedBook,
  onUpdateProject,
  onNotify,
  onRename,
  onDelete
}) => {
  // All hooks must remain strictly above any early return
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pendingAutoPlayRef = useRef<boolean>(false);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const [activeChapterIndex, setActiveChapterIndex] = useState<number>(0);
  const [autoPlayNext, setAutoPlayNext] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(project?.durationSeconds || 0);
  const [playbackRate, setPlaybackRate] = useState<number>(project?.speed || 1.0);
  const [isEditingTitle, setIsEditingTitle] = useState<boolean>(false);
  const [editTitle, setEditTitle] = useState<string>(project?.title || '');
  const [confirmingDelete, setConfirmingDelete] = useState<boolean>(false);

  const [isMergingBook, setIsMergingBook] = useState<boolean>(false);
  const [isConvertingMp3, setIsConvertingMp3] = useState<boolean>(false);

  // Single-chapter regeneration state
  const [showRegenPanel, setShowRegenPanel] = useState<boolean>(false);
  const [showPersonalVoicePanel, setShowPersonalVoicePanel] = useState<boolean>(false);
  const [regenText, setRegenText] = useState<string>('');
  const [regenVoiceId, setRegenVoiceId] = useState<string>('Kore');
  const [regenTone, setRegenTone] = useState<ReadingTone>('storytelling');
  const [regenSpeed, setRegenSpeed] = useState<number>(1.0);
  const [isRegenerating, setIsRegenerating] = useState<boolean>(false);
  const [regenProgress, setRegenProgress] = useState<string>('');

  const chapters =
    project?.chapters && project.chapters.length > 0 ? project.chapters : null;
  const activeChapter = chapters ? chapters[activeChapterIndex] || chapters[0] : null;
  const activeAudioUrl = activeChapter ? activeChapter.audioUrl : project?.audioUrl || '';
  const activeAudioBlob = activeChapter ? activeChapter.audioBlob : project?.audioBlob;
  const activeText = activeChapter ? activeChapter.text : project?.text || '';
  const activeEngine = activeChapter ? activeChapter.engine : project?.engine || 'gemini';
  const activeVoiceName = activeChapter ? activeChapter.voiceName : project?.voiceName || '';
  const activeTitle = activeChapter ? activeChapter.title : project?.title || '';

  const isBrowserNative = activeEngine === 'browser';

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setActiveChapterIndex(0);
    setDuration(project?.durationSeconds || 0);
    setPlaybackRate(project?.speed || 1.0);
    setEditTitle(project?.title || '');
    setIsEditingTitle(false);
    setConfirmingDelete(false);
    setShowRegenPanel(false);
    setShowPersonalVoicePanel(false);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [project?.id]);

  useEffect(() => {
    setCurrentTime(0);
    setDuration(activeChapter ? activeChapter.durationSeconds : project?.durationSeconds || 0);
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [activeChapterIndex, activeAudioUrl, project?.durationSeconds]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  if (!project) return null;

  const ttsVoices = PERSIAN_VOICES.filter((v) => v.engine !== 'browser');

  const getEngineLabel = (engine: string) => {
    switch (engine) {
      case 'gemini':
        return 'هوش مصنوعی جمینی';
      case 'recording':
        return 'ضبط شخصی (صدای شما)';
      case 'browser':
        return 'مرورگر';
      default:
        return engine.toUpperCase();
    }
  };

  const selectChapter = (idx: number, shouldPlay = true) => {
    if (idx === activeChapterIndex) {
      if (shouldPlay && !isPlaying) togglePlayPause();
      return;
    }
    pendingAutoPlayRef.current = shouldPlay;
    setActiveChapterIndex(idx);
    setIsPlaying(shouldPlay);
  };

  const togglePlayPause = () => {
    if (isBrowserNative) {
      if (!('speechSynthesis' in window)) return;
      if (isPlaying) {
        window.speechSynthesis.cancel();
        setIsPlaying(false);
      } else {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(activeText);
        utterance.lang = 'fa-IR';
        utterance.rate = playbackRate;
        utterance.onend = () => {
          if (chapters && autoPlayNext && activeChapterIndex < chapters.length - 1) {
            setActiveChapterIndex((prev) => prev + 1);
          } else {
            setIsPlaying(false);
          }
        };
        utterance.onerror = () => setIsPlaying(false);
        window.speechSynthesis.speak(utterance);
        setIsPlaying(true);
      }
      return;
    }

    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.play().catch(console.error);
      setIsPlaying(true);
    }
  };

  const handleAudioEnded = () => {
    if (chapters && autoPlayNext && activeChapterIndex < chapters.length - 1) {
      pendingAutoPlayRef.current = true;
      setActiveChapterIndex((prev) => prev + 1);
    } else {
      setIsPlaying(false);
    }
  };

  const handleCanPlay = () => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
      if (pendingAutoPlayRef.current) {
        pendingAutoPlayRef.current = false;
        audioRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (audioRef.current && !isBrowserNative) {
      audioRef.current.currentTime = time;
    }
  };

  const handleSaveTitle = () => {
    if (editTitle.trim()) {
      onRename(project.id, editTitle.trim());
    }
    setIsEditingTitle(false);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processUploadedCoverImage(file);
      await onUpdateProject({ ...project, coverImage: dataUrl });
      onNotify?.('تصویر جلد کتاب بروزرسانی شد.');
    } catch (err: any) {
      onNotify?.(err?.message || 'خطا در پردازش تصویر جلد.');
    } finally {
      e.target.value = '';
    }
  };

  const handleGenerateCoverTheme = async (themeIndex: number) => {
    const theme = COVER_THEMES[themeIndex] || COVER_THEMES[0];
    const dataUrl = generatePersianBookCover({
      title: project.title,
      narrator: project.voiceName.split('—')[0].trim(),
      themeId: theme.id
    });
    await onUpdateProject({ ...project, coverImage: dataUrl });
    onNotify?.(`جلد جدید با طرح «${theme.label}» ذخیره شد.`);
  };

  const openRegenPanel = () => {
    setRegenText(activeText);
    const currentVoiceId = activeChapter ? activeChapter.voiceId : project.voiceId;
    const validVoice = ttsVoices.find((v) => v.id === currentVoiceId);
    setRegenVoiceId(validVoice ? validVoice.id : 'Kore');
    setRegenTone((activeChapter?.tone || project.tone || 'storytelling') as ReadingTone);
    setRegenSpeed(activeChapter?.speed || project.speed || 1.0);
    setShowRegenPanel(true);
  };

  const handleRegenerateChapter = async () => {
    if (!regenText.trim()) return;
    const voiceObj = ttsVoices.find((v) => v.id === regenVoiceId) || ttsVoices[0];

    setIsRegenerating(true);
    setRegenProgress('در حال بازتولید این فصل...');
    try {
      const result = await generatePersianSpeech(
        {
          text: regenText.trim(),
          voiceId: voiceObj.id,
          engine: voiceObj.engine,
          speed: regenSpeed,
          pitch: project.pitch || 0,
          tone: regenTone
        },
        {
          compressToMp3: true,
          onProgress: (msg) => setRegenProgress(msg)
        }
      );

      let updatedProject: AudiobookProject;
      if (chapters && activeChapter) {
        const nextChapters = chapters.map((ch, idx) =>
          idx === activeChapterIndex
            ? {
                ...ch,
                text: regenText.trim(),
                audioBlob: result.audioBlob,
                audioUrl: result.audioUrl,
                durationSeconds: result.durationSeconds || ch.durationSeconds,
                voiceId: voiceObj.id,
                voiceName: voiceObj.persianName,
                engine: result.engineUsed,
                speed: regenSpeed,
                tone: regenTone
              }
            : ch
        );
        const totalDur = nextChapters.reduce((sum, c) => sum + (c.durationSeconds || 0), 0);
        updatedProject = {
          ...project,
          chapters: nextChapters,
          durationSeconds: totalDur,
          audioBlob: activeChapterIndex === 0 ? result.audioBlob : project.audioBlob,
          audioUrl: activeChapterIndex === 0 ? result.audioUrl : project.audioUrl,
          text: nextChapters.map((c) => `${c.title}\n${c.text}`).join('\n\n')
        };
      } else {
        updatedProject = {
          ...project,
          text: regenText.trim(),
          audioBlob: result.audioBlob,
          audioUrl: result.audioUrl,
          durationSeconds: result.durationSeconds || project.durationSeconds,
          voiceId: voiceObj.id,
          voiceName: voiceObj.persianName,
          gender: voiceObj.gender,
          engine: result.engineUsed,
          speed: regenSpeed,
          tone: regenTone
        };
      }

      await onUpdateProject(updatedProject);
      setShowRegenPanel(false);
      setIsPlaying(false);
      onNotify?.('فصل با موفقیت بازتولید و در کتابخانه ذخیره شد.');
    } catch (err: any) {
      onNotify?.(err?.message || 'خطا در بازتولید فصل.');
    } finally {
      setIsRegenerating(false);
      setRegenProgress('');
    }
  };

  const handleSavePersonalVoiceForChapter = async (rec: {
    title: string;
    text: string;
    audioBlob: Blob;
    audioUrl: string;
    durationSeconds: number;
    voiceName: string;
    gender: VoiceGender;
  }) => {
    let updatedProject: AudiobookProject;
    if (chapters && activeChapter) {
      const nextChapters = chapters.map((ch, idx) =>
        idx === activeChapterIndex
          ? {
              ...ch,
              audioBlob: rec.audioBlob,
              audioUrl: rec.audioUrl,
              durationSeconds: rec.durationSeconds || ch.durationSeconds,
              voiceId: 'personal-mic',
              voiceName: rec.voiceName,
              engine: 'recording' as const,
              speed: 1.0
            }
          : ch
      );
      const totalDur = nextChapters.reduce((sum, c) => sum + (c.durationSeconds || 0), 0);
      updatedProject = {
        ...project,
        chapters: nextChapters,
        durationSeconds: totalDur,
        audioBlob: activeChapterIndex === 0 ? rec.audioBlob : project.audioBlob,
        audioUrl: activeChapterIndex === 0 ? rec.audioUrl : project.audioUrl
      };
    } else {
      updatedProject = {
        ...project,
        audioBlob: rec.audioBlob,
        audioUrl: rec.audioUrl,
        durationSeconds: rec.durationSeconds || project.durationSeconds,
        voiceId: 'personal-mic',
        voiceName: rec.voiceName,
        gender: rec.gender,
        engine: 'recording',
        speed: 1.0
      };
    }

    await onUpdateProject(updatedProject);
    setShowPersonalVoicePanel(false);
    setIsPlaying(false);
    onNotify?.('صدای خودتان با موفقیت روی این داستان ذخیره شد.');
  };

  const handleDownloadCurrentMp3 = async () => {
    if (!activeAudioBlob) {
      onDownloadMp3(project);
      return;
    }
    setIsConvertingMp3(true);
    try {
      const suffix = chapters ? `ch${activeChapterIndex + 1}` : '';
      await downloadBlobAsMp3(activeAudioBlob, project.title, suffix);
      onNotify?.('فایل MP3 با موفقیت دانلود شد.');
    } catch {
      onDownloadMp3(project);
    } finally {
      setIsConvertingMp3(false);
    }
  };

  const handleDownloadWholeBook = async () => {
    setIsMergingBook(true);
    try {
      await onDownloadMergedBook(project);
    } finally {
      setIsMergingBook(false);
    }
  };

  const formatTime = (secs: number) => {
    if (!secs || isNaN(secs) || !isFinite(secs) || secs < 0) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return new Intl.DateTimeFormat('fa-IR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(date);
    } catch {
      return dateStr || 'امروز';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        onChange={handleCoverUpload}
        className="hidden"
      />

      {!isBrowserNative && activeAudioUrl && (
        <audio
          ref={audioRef}
          src={activeAudioUrl}
          onTimeUpdate={() => {
            if (audioRef.current) {
              setCurrentTime(audioRef.current.currentTime);
            }
          }}
          onLoadedMetadata={() => {
            if (
              audioRef.current &&
              !isNaN(audioRef.current.duration) &&
              isFinite(audioRef.current.duration)
            ) {
              setDuration(audioRef.current.duration);
            }
          }}
          onCanPlay={handleCanPlay}
          onEnded={handleAudioEnded}
        />
      )}

      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#111C38] border border-[#D4AF37]/30 shadow-2xl p-6 sm:p-8 space-y-6">
        {/* Modal Header with Cover & Title */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="flex items-start gap-4 min-w-0">
            <div className="space-y-1.5 shrink-0">
              {project.coverImage ? (
                <img
                  src={project.coverImage}
                  alt={project.title}
                  className="w-20 h-28 rounded-xl object-cover border border-[#D4AF37]/50 shadow-lg"
                />
              ) : (
                <div className="w-20 h-28 rounded-xl bg-[#0B132B] border border-[#D4AF37]/30 flex flex-col items-center justify-center text-[#D4AF37]">
                  <BookOpen className="w-6 h-6" />
                  <span className="text-[10px] mt-1 text-slate-400">بدون جلد</span>
                </div>
              )}

              <div className="flex items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px]"
                  title="آپلود تصویر جلد"
                >
                  <Upload className="w-3 h-3" />
                </button>
                {COVER_THEMES.map((t, idx) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleGenerateCoverTheme(idx)}
                    title={`طرح جلد: ${t.label}`}
                    className="w-3.5 h-3.5 rounded-full border border-white/30"
                    style={{ background: t.bgBottom }}
                  />
                ))}
              </div>
            </div>

            <div className="min-w-0 space-y-1">
              {isEditingTitle ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="px-3 py-1 rounded-lg bg-[#0B132B] border border-[#D4AF37] text-white text-base"
                    autoFocus
                  />
                  <button
                    onClick={handleSaveTitle}
                    className="p-1.5 rounded bg-emerald-700 text-white"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-bold text-white truncate">
                    {project.title}
                  </h2>
                  <button
                    onClick={() => setIsEditingTitle(true)}
                    className="text-slate-400 hover:text-white shrink-0"
                    title="تغییر نام پروژه"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
              )}
              <p className="text-xs text-slate-400">
                زمان ثبت: {formatDate(project.createdAt)}
              </p>
              {chapters && chapters.length > 1 && (
                <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 text-[#D4AF37]">
                  <Layers className="w-3.5 h-3.5" />
                  فصل {activeChapterIndex + 1} از {chapters.length}: {activeTitle}
                </span>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
            title="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Audio Player Compact Box */}
        <div className="p-5 rounded-2xl bg-[#0B132B] border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-white">
              {chapters ? `پخش ${activeTitle}:` : 'پخش صوت تولید شده:'}
            </span>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-[#111C38] p-1 rounded-lg border border-slate-800">
                {PLAYBACK_SPEEDS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setPlaybackRate(spd)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all ${
                      Math.abs(playbackRate - spd) < 0.05
                        ? 'bg-[#D4AF37] text-[#0B132B]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
              <span className="text-xs px-2.5 py-1 rounded bg-[#D4AF37]/10 text-[#D4AF37]">
                {getEngineLabel(activeEngine)}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs font-mono text-slate-400 tabular-nums">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
            <input
              type="range"
              min="0"
              max={duration || 100}
              step="0.1"
              value={currentTime}
              onChange={handleSeek}
              disabled={isBrowserNative}
              className="w-full h-2 bg-slate-800 rounded-lg accent-[#D4AF37] cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              onClick={togglePlayPause}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B38F24] text-[#0B132B] font-bold text-sm shadow-md flex items-center gap-2"
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
              <span>{isPlaying ? 'توقف پخش' : 'پخش کتاب صوتی'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {chapters && chapters.length > 1 && (
                <button
                  onClick={handleDownloadWholeBook}
                  disabled={isMergingBook}
                  className="px-4 py-2 rounded-xl bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
                >
                  {isMergingBook ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>دانلود کل کتاب (MP3 یکپارچه)</span>
                </button>
              )}

              <button
                onClick={handleDownloadCurrentMp3}
                disabled={isConvertingMp3}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
              >
                {isConvertingMp3 ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                ) : (
                  <FileAudio className="w-4 h-4 text-[#D4AF37]" />
                )}
                <span>{chapters ? `دانلود MP3 فصل ${activeChapterIndex + 1}` : 'دانلود فایل MP3'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Multi-chapter playlist */}
        {chapters && chapters.length > 1 && (
          <div className="p-4 rounded-2xl bg-[#0B132B]/80 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#D4AF37]" />
                فصل‌های کتاب ({chapters.length} فصل)
              </span>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoPlayNext}
                  onChange={(e) => setAutoPlayNext(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#D4AF37] rounded cursor-pointer"
                />
                <span>پخش خودکار فصل بعدی</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto">
              {chapters.map((ch, idx) => {
                const isCurrent = idx === activeChapterIndex;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => selectChapter(idx, true)}
                    className={`p-2.5 rounded-xl border text-right transition-all flex items-center justify-between gap-2 ${
                      isCurrent
                        ? 'bg-[#1D2D5A] border-[#D4AF37] text-white'
                        : 'bg-[#111C38] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded flex items-center justify-center text-[11px] font-bold shrink-0 ${
                          isCurrent ? 'bg-[#D4AF37] text-[#0B132B]' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {isCurrent && isPlaying ? <Volume2 className="w-3 h-3" /> : idx + 1}
                      </span>
                      <span className="text-xs font-medium truncate">{ch.title}</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {formatTime(ch.durationSeconds)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Voice Settings Details Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-xl bg-[#0B132B]/80 border border-slate-800">
            <span className="text-xs text-slate-400 block mb-1">نام گوینده فارسی</span>
            <span className="text-sm font-bold text-white truncate block">
              {activeVoiceName}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0B132B]/80 border border-slate-800">
            <span className="text-xs text-slate-400 block mb-1">جنسیت گوینده</span>
            <span className="text-sm font-bold text-[#D4AF37] block">
              {project.gender === 'female' ? 'زن (Female)' : 'مرد (Male)'}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0B132B]/80 border border-slate-800">
            <span className="text-xs text-slate-400 block mb-1">سرعت تولید</span>
            <span className="text-sm font-bold text-white block">
              {activeChapter?.speed || project.speed}x
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0B132B]/80 border border-slate-800">
            <span className="text-xs text-slate-400 block mb-1">کل مدت زمان</span>
            <span className="text-sm font-bold text-white block">
              {formatTime(project.durationSeconds)}
            </span>
          </div>
        </div>

        {/* Full Text Box + Single Chapter Regeneration */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#D4AF37]" />
              <span>
                {chapters ? `متن ${activeTitle}` : 'متن کامل کتاب صوتی'} (
                {activeText.split(/\s+/).filter(Boolean).length} واژه):
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowRegenPanel(false);
                  setShowPersonalVoicePanel((prev) => !prev);
                }}
                className="px-3 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-semibold flex items-center gap-1.5"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{chapters ? 'صدای خودم روی این فصل' : 'گذاشتن صدای خودم'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPersonalVoicePanel(false);
                  if (showRegenPanel) setShowRegenPanel(false);
                  else openRegenPanel();
                }}
                className="px-3 py-1 rounded-lg bg-[#1D2D5A] hover:bg-[#263C75] text-[#D4AF37] border border-[#D4AF37]/30 text-xs font-semibold flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{chapters ? 'بازتولید فقط همین فصل' : 'ویرایش و بازتولید صدا'}</span>
              </button>
            </div>
          </div>

          {showPersonalVoicePanel ? (
            <div className="p-4 rounded-2xl bg-[#0B132B] border border-emerald-500/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <Mic className="w-4 h-4" />
                  ضبط یا آپلود صدای خودتان برای «{activeTitle}»
                </span>
                <button
                  type="button"
                  onClick={() => setShowPersonalVoicePanel(false)}
                  className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  بستن
                </button>
              </div>
              <div className="p-3 rounded-xl bg-[#111C38] border border-slate-800 max-h-36 overflow-y-auto text-xs text-slate-300 leading-relaxed">
                {activeText}
              </div>
              <VoiceRecorderPanel
                title={activeTitle}
                storyText={activeText}
                onSaveRecording={handleSavePersonalVoiceForChapter}
              />
            </div>
          ) : showRegenPanel ? (
            <div className="p-4 rounded-2xl bg-[#0B132B] border border-[#D4AF37]/40 space-y-3">
              <span className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                اصلاح متن یا کسره اضافه و بازتولید «{activeTitle}»
              </span>

              <textarea
                rows={4}
                value={regenText}
                onChange={(e) => setRegenText(e.target.value)}
                dir="rtl"
                className="w-full p-3 rounded-xl bg-[#111C38] border border-slate-700 text-slate-100 text-sm leading-relaxed focus:outline-none focus:border-[#D4AF37]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">گوینده:</label>
                  <select
                    value={regenVoiceId}
                    onChange={(e) => setRegenVoiceId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#111C38] border border-slate-700 text-white text-xs"
                  >
                    {ttsVoices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.persianName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">لحن خوانش:</label>
                  <select
                    value={regenTone}
                    onChange={(e) => setRegenTone(e.target.value as ReadingTone)}
                    className="w-full px-3 py-2 rounded-lg bg-[#111C38] border border-slate-700 text-white text-xs"
                  >
                    {TONE_OPTIONS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    سرعت: {regenSpeed}x
                  </label>
                  <input
                    type="range"
                    min="0.75"
                    max="1.5"
                    step="0.05"
                    value={regenSpeed}
                    onChange={(e) => setRegenSpeed(parseFloat(e.target.value))}
                    className="w-full accent-[#D4AF37] cursor-pointer mt-1.5"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {regenProgress && <span className="text-xs text-[#D4AF37]">{regenProgress}</span>}
                <div className="flex items-center gap-2 mr-auto">
                  <button
                    type="button"
                    onClick={() => setShowRegenPanel(false)}
                    disabled={isRegenerating}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                  >
                    انصراف
                  </button>
                  <button
                    type="button"
                    onClick={handleRegenerateChapter}
                    disabled={isRegenerating || !regenText.trim()}
                    className="px-5 py-2 rounded-xl bg-[#D4AF37] text-[#0B132B] font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isRegenerating ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>در حال تولید...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>تولید مجدد این فصل</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#0B132B] border border-slate-800 max-h-56 overflow-y-auto text-sm text-slate-200 leading-loose font-light whitespace-pre-line">
              {activeText}
            </div>
          )}
        </div>

        {/* Modal Footer actions */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-800">
          {confirmingDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-rose-300">حذف شود؟</span>
              <button
                onClick={() => {
                  onDelete(project.id);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                بله، حذف کن
              </button>
              <button
                onClick={() => setConfirmingDelete(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
              >
                انصراف
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmingDelete(true)}
              className="px-4 py-2 rounded-xl bg-rose-950/50 hover:bg-rose-900 text-rose-300 text-xs font-medium flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>حذف این پروژه</span>
            </button>
          )}

          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B132B] font-bold text-sm"
          >
            بستن پنجره
          </button>
        </div>
      </div>
    </div>
  );
};
