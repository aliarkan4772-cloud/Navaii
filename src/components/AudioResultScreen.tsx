/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  Download,
  Library,
  PlusCircle,
  Volume2,
  VolumeX,
  RotateCcw,
  RotateCw,
  CheckCircle2,
  Clock,
  User,
  Layers,
  RefreshCw,
  Loader2,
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

interface AudioResultScreenProps {
  project: AudiobookProject;
  onDownloadMp3: (proj: AudiobookProject) => void;
  onDownloadMergedBook: (proj: AudiobookProject) => Promise<void>;
  onSaveToLibrary: (proj: AudiobookProject) => void;
  onUpdateProject: (updated: AudiobookProject) => Promise<void>;
  onNotify?: (msg: string) => void;
  onCreateAnother: () => void;
  isSavedInLibrary?: boolean;
}

const TONE_OPTIONS: { id: ReadingTone; label: string }[] = [
  { id: 'storytelling', label: 'داستانی' },
  { id: 'calm', label: 'آرام و شبانه' },
  { id: 'formal', label: 'رسمی' },
  { id: 'poetic', label: 'شاعرانه' }
];

const PLAYBACK_SPEEDS = [0.8, 1.0, 1.2, 1.5];

export const AudioResultScreen: React.FC<AudioResultScreenProps> = ({
  project,
  onDownloadMp3,
  onDownloadMergedBook,
  onSaveToLibrary,
  onUpdateProject,
  onNotify,
  onCreateAnother,
  isSavedInLibrary = false
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pendingAutoPlayRef = useRef<boolean>(false);

  const chapters = project.chapters && project.chapters.length > 0 ? project.chapters : null;
  const [activeChapterIndex, setActiveChapterIndex] = useState<number>(0);
  const [autoPlayNext, setAutoPlayNext] = useState<boolean>(true);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(project.durationSeconds || 0);
  const [playbackRate, setPlaybackRate] = useState<number>(project.speed || 1.0);
  const [volume, setVolume] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [hasSaved, setHasSaved] = useState<boolean>(isSavedInLibrary);

  // Download states
  const [isConvertingMp3, setIsConvertingMp3] = useState<boolean>(false);
  const [isMergingBook, setIsMergingBook] = useState<boolean>(false);

  // Single-chapter regeneration state
  const [showRegenPanel, setShowRegenPanel] = useState<boolean>(false);
  const [showPersonalVoicePanel, setShowPersonalVoicePanel] = useState<boolean>(false);
  const [regenText, setRegenText] = useState<string>('');
  const [regenVoiceId, setRegenVoiceId] = useState<string>('Kore');
  const [regenTone, setRegenTone] = useState<ReadingTone>('storytelling');
  const [regenSpeed, setRegenSpeed] = useState<number>(1.0);
  const [isRegenerating, setIsRegenerating] = useState<boolean>(false);
  const [regenProgress, setRegenProgress] = useState<string>('');

  const activeChapter = chapters ? chapters[activeChapterIndex] || chapters[0] : null;
  const activeAudioUrl = activeChapter ? activeChapter.audioUrl : project.audioUrl;
  const activeAudioBlob = activeChapter ? activeChapter.audioBlob : project.audioBlob;
  const activeText = activeChapter ? activeChapter.text : project.text;
  const activeEngine = activeChapter ? activeChapter.engine : project.engine;
  const activeVoiceName = activeChapter ? activeChapter.voiceName : project.voiceName;
  const activeTitle = activeChapter ? activeChapter.title : project.title;

  const isBrowserNative = activeEngine === 'browser';

  const ttsVoices = PERSIAN_VOICES.filter((v) => v.engine !== 'browser');

  useEffect(() => {
    setHasSaved(isSavedInLibrary);
  }, [isSavedInLibrary]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setActiveChapterIndex(0);
    setPlaybackRate(project.speed || 1.0);
    setShowRegenPanel(false);
    setShowPersonalVoicePanel(false);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [project.id]);

  useEffect(() => {
    setCurrentTime(0);
    setDuration(activeChapter ? activeChapter.durationSeconds : project.durationSeconds || 0);
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [activeChapterIndex, activeAudioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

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
      onNotify?.('فصل با موفقیت بازتولید و ذخیره شد.');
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
            setCurrentTime(duration);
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
      audioRef.current.play().catch((err) => {
        console.error('Error playing audio:', err);
      });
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

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
      if (
        audioRef.current.duration &&
        !isNaN(audioRef.current.duration) &&
        isFinite(audioRef.current.duration)
      ) {
        setDuration(audioRef.current.duration);
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (
      audioRef.current &&
      audioRef.current.duration &&
      !isNaN(audioRef.current.duration) &&
      isFinite(audioRef.current.duration)
    ) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    if (audioRef.current && !isBrowserNative) {
      audioRef.current.currentTime = newTime;
    }
  };

  const handleSkip = (seconds: number) => {
    if (audioRef.current && !isBrowserNative) {
      let nextTime = audioRef.current.currentTime + seconds;
      if (nextTime < 0) nextTime = 0;
      if (nextTime > duration) nextTime = duration;
      audioRef.current.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vol = parseFloat(e.target.value);
    setVolume(vol);
    setIsMuted(vol === 0);
    if (audioRef.current) {
      audioRef.current.volume = vol;
    }
  };

  const toggleMute = () => {
    if (audioRef.current) {
      const nextMute = !isMuted;
      setIsMuted(nextMute);
      audioRef.current.muted = nextMute;
    }
  };

  const handleSaveBtn = () => {
    onSaveToLibrary(project);
    setHasSaved(true);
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

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16">
      {/* Hidden real Audio Element */}
      {!isBrowserNative && activeAudioUrl && (
        <audio
          ref={audioRef}
          src={activeAudioUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onCanPlay={handleCanPlay}
          onEnded={handleAudioEnded}
        />
      )}

      {/* Success Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#132A3E] border border-emerald-500/40 flex items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">کتاب صوتی شما آماده است!</h2>
            <p className="text-xs sm:text-sm text-slate-300">
              خروجی با «{getEngineLabel(activeEngine)}» ساخته شد
              {chapters && chapters.length > 1 ? ` (${chapters.length} فصل یکپارچه)` : ''}.
            </p>
          </div>
        </div>

        <span className="hidden sm:inline-flex px-3 py-1 rounded-full bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 text-xs font-semibold">
          {activeAudioBlob?.type?.includes('mpeg') ? 'فرمت MP3 کم‌حجم' : 'خروجی استودیویی'}
        </span>
      </div>

      {/* Main Studio Audio Player Card */}
      <div className="p-6 sm:p-10 rounded-3xl bg-gradient-to-b from-[#111C38] to-[#0D162C] border border-[#D4AF37]/30 shadow-2xl space-y-8">
        {/* Project Header Info + Cover */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 border-b border-slate-800 pb-6">
          <div className="flex items-center gap-4">
            {project.coverImage ? (
              <img
                src={project.coverImage}
                alt={project.title}
                className="w-20 h-28 rounded-xl object-cover border border-[#D4AF37]/50 shadow-lg shrink-0"
              />
            ) : (
              <div className="w-20 h-28 rounded-xl bg-[#0B132B] border border-[#D4AF37]/30 flex flex-col items-center justify-center text-[#D4AF37] shrink-0">
                <BookOpen className="w-7 h-7" />
                <span className="text-[10px] mt-1 text-slate-400">آوا</span>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-xs px-3 py-1 rounded-full bg-[#D4AF37]/10 text-[#D4AF37] font-medium inline-block">
                {chapters && chapters.length > 1
                  ? `فصل ${activeChapterIndex + 1} از ${chapters.length}: ${activeTitle}`
                  : 'پروژه کتاب صوتی آوا'}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {project.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B132B]">
              <User className="w-4 h-4 text-[#D4AF37]" />
              <span>{activeVoiceName}</span>
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B132B]">
              <Clock className="w-4 h-4 text-[#D4AF37]" />
              <span>کل کتاب: ~{formatTime(project.durationSeconds)}</span>
            </span>
          </div>
        </div>

        {/* Audio Player Controls */}
        <div className="space-y-6">
          {/* Progress / Seek Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-slate-300">
              <span>{formatTime(currentTime)}</span>
              <span className="text-[#D4AF37]">{formatTime(duration)}</span>
            </div>

            <input
              id="audio-seek-bar"
              type="range"
              min="0"
              max={duration || 100}
              step="0.1"
              value={currentTime}
              onChange={handleSeek}
              disabled={isBrowserNative}
              className="w-full h-2.5 bg-slate-800 rounded-lg accent-[#D4AF37] cursor-pointer"
            />
          </div>

          {/* Main Play, Skip, Speed & Volume Row */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
            {/* Left side: Volume controls */}
            <div className="flex items-center gap-2 text-slate-400">
              <button
                onClick={toggleMute}
                disabled={isBrowserNative}
                className="p-2 rounded-xl hover:bg-slate-800 hover:text-white transition-colors"
                title="قطع یا وصل صدا"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-5 h-5 text-rose-400" />
                ) : (
                  <Volume2 className="w-5 h-5 text-[#D4AF37]" />
                )}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                disabled={isBrowserNative}
                className="w-20 accent-[#D4AF37] cursor-pointer hidden sm:block"
              />
            </div>

            {/* Center: Play/Pause & Seek buttons */}
            <div className="flex items-center gap-4">
              <button
                onClick={() => handleSkip(-10)}
                disabled={isBrowserNative}
                className="p-3 rounded-2xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-all disabled:opacity-30"
                title="۱۰ ثانیه به عقب"
              >
                <RotateCw className="w-5 h-5" />
              </button>

              <button
                onClick={togglePlayPause}
                id="main-play-btn"
                className="w-16 h-16 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#E6C965] to-[#D4AF37] text-[#0B132B] shadow-xl shadow-[#D4AF37]/30 hover:scale-105 active:scale-95 transition-all flex items-center justify-center"
              >
                {isPlaying ? (
                  <Pause className="w-8 h-8 fill-[#0B132B]" />
                ) : (
                  <Play className="w-8 h-8 fill-[#0B132B] ml-1" />
                )}
              </button>

              <button
                onClick={() => handleSkip(10)}
                disabled={isBrowserNative}
                className="p-3 rounded-2xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-all disabled:opacity-30"
                title="۱۰ ثانیه به جلو"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
            </div>

            {/* Right side: Live playback speed buttons */}
            <div className="flex items-center gap-1 bg-[#0B132B] p-1 rounded-xl border border-slate-800">
              {PLAYBACK_SPEEDS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setPlaybackRate(spd)}
                  className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${
                    Math.abs(playbackRate - spd) < 0.05
                      ? 'bg-[#D4AF37] text-[#0B132B]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Multi-chapter playlist */}
        {chapters && chapters.length > 1 && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0B132B]/90 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Layers className="w-4 h-4 text-[#D4AF37]" />
                <span>فهرست فصل‌های کتاب ({chapters.length} فصل)</span>
              </div>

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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
              {chapters.map((ch, idx) => {
                const isCurrent = idx === activeChapterIndex;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => selectChapter(idx, true)}
                    className={`p-3 rounded-xl border text-right transition-all flex items-center justify-between gap-2 ${
                      isCurrent
                        ? 'bg-[#1D2D5A] border-[#D4AF37] text-white'
                        : 'bg-[#111C38]/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                          isCurrent ? 'bg-[#D4AF37] text-[#0B132B]' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {isCurrent && isPlaying ? <Volume2 className="w-3.5 h-3.5" /> : idx + 1}
                      </span>
                      <span className="text-xs font-semibold truncate">{ch.title}</span>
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

        {/* Active Chapter / Book Transcript + Regenerate Chapter button */}
        <div className="p-5 rounded-2xl bg-[#0B132B]/80 border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              {chapters ? `متن ${activeTitle}:` : 'متن اصلی کتاب صوتی:'} (
              {activeText.split(/\s+/).filter(Boolean).length} واژه)
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowRegenPanel(false);
                  setShowPersonalVoicePanel((prev) => !prev);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 font-semibold flex items-center gap-1.5 transition-all"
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
                className="px-3 py-1.5 rounded-lg bg-[#1D2D5A] hover:bg-[#263C75] text-[#D4AF37] border border-[#D4AF37]/30 font-semibold flex items-center gap-1.5 transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{chapters ? 'بازتولید فقط همین فصل' : 'ویرایش و بازتولید صدا'}</span>
              </button>
            </div>
          </div>

          {showPersonalVoicePanel ? (
            <div className="p-4 rounded-xl bg-[#111C38] border border-emerald-500/40 space-y-4">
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
              <p className="text-xs text-slate-300 leading-relaxed bg-[#0B132B] p-3 rounded-xl border border-slate-800 max-h-36 overflow-y-auto">
                {activeText}
              </p>
              <VoiceRecorderPanel
                title={activeTitle}
                storyText={activeText}
                onSaveRecording={handleSavePersonalVoiceForChapter}
              />
            </div>
          ) : showRegenPanel ? (
            <div className="p-4 rounded-xl bg-[#111C38] border border-[#D4AF37]/40 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  اصلاح اعراب، کسره اضافه، لحن یا گوینده برای «{activeTitle}»
                </span>
              </div>

              <textarea
                rows={4}
                value={regenText}
                onChange={(e) => setRegenText(e.target.value)}
                dir="rtl"
                className="w-full p-3 rounded-xl bg-[#0B132B] border border-slate-700 text-slate-100 text-sm leading-relaxed focus:outline-none focus:border-[#D4AF37]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">گوینده:</label>
                  <select
                    value={regenVoiceId}
                    onChange={(e) => setRegenVoiceId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B132B] border border-slate-700 text-white text-xs"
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
                    className="w-full px-3 py-2 rounded-lg bg-[#0B132B] border border-slate-700 text-white text-xs"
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
                {regenProgress && (
                  <span className="text-xs text-[#D4AF37]">{regenProgress}</span>
                )}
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
            <p className="text-sm sm:text-base text-slate-200 leading-loose max-h-48 overflow-y-auto font-light whitespace-pre-line">
              {activeText}
            </p>
          )}
        </div>

        {/* PRIMARY ACTION BUTTONS */}
        <div className="pt-4 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {chapters && chapters.length > 1 ? (
            <div className="flex flex-col gap-2">
              <button
                onClick={handleDownloadWholeBook}
                disabled={isMergingBook}
                id="download-merged-book-btn"
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#B38F24] text-[#0B132B] font-extrabold text-sm shadow-lg shadow-[#D4AF37]/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isMergingBook ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>دانلود کل کتاب (یک MP3)</span>
              </button>

              <button
                onClick={handleDownloadCurrentMp3}
                disabled={isConvertingMp3}
                className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-all"
              >
                <FileAudio className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>دانلود فقط فصل {activeChapterIndex + 1} (MP3)</span>
              </button>
            </div>
          ) : (
            <button
              onClick={handleDownloadCurrentMp3}
              disabled={isConvertingMp3}
              id="download-mp3-btn"
              className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#B38F24] text-[#0B132B] font-extrabold text-base shadow-lg shadow-[#D4AF37]/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 disabled:opacity-60"
            >
              {isConvertingMp3 ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Download className="w-5 h-5" />
              )}
              <span>دانلود فایل MP3</span>
            </button>
          )}

          <button
            onClick={handleSaveBtn}
            id="save-library-btn"
            disabled={hasSaved}
            className={`w-full py-4 px-6 rounded-2xl font-bold text-base border transition-all flex items-center justify-center gap-2.5 ${
              hasSaved
                ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300 cursor-default'
                : 'bg-[#1D2D5A] hover:bg-[#253970] text-white border-[#D4AF37]/40'
            }`}
          >
            {hasSaved ? (
              <>
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <span>در کتابخانه ذخیره شد</span>
              </>
            ) : (
              <>
                <Library className="w-5 h-5 text-[#D4AF37]" />
                <span>ذخیره در کتابخانه من</span>
              </>
            )}
          </button>

          <button
            onClick={onCreateAnother}
            id="create-another-btn"
            className="w-full py-4 px-6 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-medium text-base border border-slate-700 transition-all flex items-center justify-center gap-2.5"
          >
            <PlusCircle className="w-5 h-5 text-[#D4AF37]" />
            <span>ساخت کتاب صوتی جدید</span>
          </button>
        </div>
      </div>
    </div>
  );
};
