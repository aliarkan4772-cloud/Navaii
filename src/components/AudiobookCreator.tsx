/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Sliders,
  Sparkles,
  Play,
  AlertCircle,
  Loader2,
  FileText,
  HelpCircle,
  Radio,
  BookOpen,
  User,
  Wand2,
  Mic,
  Lock,
  Image as ImageIcon,
  Upload,
  Layers,
  ArrowUp
} from 'lucide-react';
import { PERSIAN_VOICES, PERSIAN_SAMPLE_TEXTS } from '../data/persianVoices';
import {
  VoiceOption,
  TTSEngine,
  TTSSettings,
  ServerStatusResponse,
  ReadingTone,
  AudiobookChapter
} from '../types';
import { generatePersianSpeech, optimizePersianText } from '../services/ttsService';
import { VoiceRecorderPanel } from './VoiceRecorderPanel';
import { detectChaptersFromText } from '../utils/audioUtils';
import {
  COVER_THEMES,
  CoverThemeId,
  generatePersianBookCover,
  processUploadedCoverImage
} from '../utils/coverUtils';

interface AudiobookCreatorProps {
  initialText?: string;
  initialMode?: 'tts' | 'record';
  settings: TTSSettings;
  serverStatus: ServerStatusResponse;
  onAudiobookCreated: (projectData: {
    title: string;
    text: string;
    audioBlob?: Blob;
    audioUrl: string;
    durationSeconds: number;
    voiceId: string;
    voiceName: string;
    gender: 'female' | 'male';
    engine: TTSEngine;
    speed: number;
    pitch: number;
    tone?: ReadingTone;
    coverImage?: string;
    chapters?: AudiobookChapter[];
  }) => void;
  onOpenSettings: () => void;
}

const TONE_OPTIONS: { id: ReadingTone; label: string; hint: string }[] = [
  { id: 'storytelling', label: 'داستانی', hint: 'گرم و روایی' },
  { id: 'calm', label: 'آرام و شبانه', hint: 'ملایم و آرامش‌بخش' },
  { id: 'formal', label: 'رسمی', hint: 'مستند و دقیق' },
  { id: 'poetic', label: 'شاعرانه', hint: 'آهنگین و لطیف' }
];

export const AudiobookCreator: React.FC<AudiobookCreatorProps> = ({
  initialText = '',
  initialMode = 'tts',
  settings,
  serverStatus,
  onAudiobookCreated,
  onOpenSettings
}) => {
  const isEngineAvailable = useCallback(
    (engine: TTSEngine): boolean => {
      if (engine === 'gemini') return serverStatus.geminiConfigured;
      if (engine === 'elevenlabs') return serverStatus.elevenlabsConfigured;
      if (engine === 'openai') return serverStatus.openaiConfigured;
      if (engine === 'google') return serverStatus.googleConfigured;
      return true;
    },
    [serverStatus]
  );

  const getInitialVoiceId = () => {
    const preferred = PERSIAN_VOICES.find((v) => v.id === settings.defaultVoiceId);
    if (preferred && isEngineAvailable(preferred.engine)) {
      return preferred.id;
    }
    const firstAvailable = PERSIAN_VOICES.find((v) => isEngineAvailable(v.engine));
    return firstAvailable ? firstAvailable.id : 'browser-fa-female';
  };

  const [creationMode, setCreationMode] = useState<'tts' | 'record'>(initialMode);

  useEffect(() => {
    setCreationMode(initialMode);
  }, [initialMode]);
  const [largeReaderText, setLargeReaderText] = useState<boolean>(false);
  const [title, setTitle] = useState<string>('کتاب صوتی جدید آوا');
  const [text, setText] = useState<string>(initialText || PERSIAN_SAMPLE_TEXTS[0].text);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(getInitialVoiceId);
  const [speed, setSpeed] = useState<number>(settings.defaultSpeed || 1.0);
  const [pitch, setPitch] = useState<number>(settings.defaultPitch || 0);
  const [tone, setTone] = useState<ReadingTone>(settings.defaultTone || 'storytelling');
  const [compressToMp3, setCompressToMp3] = useState<boolean>(
    settings.compressToMp3 !== undefined ? settings.compressToMp3 : true
  );

  // Multi-chapter state
  const detectedChapters = useMemo(() => detectChaptersFromText(text), [text]);
  const [multiChapterEnabled, setMultiChapterEnabled] = useState<boolean>(true);

  // Book Cover state
  const [coverTheme, setCoverTheme] = useState<CoverThemeId>('royal-gold');
  const [customCoverDataUrl, setCustomCoverDataUrl] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  // Teleprompter auto-scroll state (in record mode)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [autoScrollEnabled, setAutoScrollEnabled] = useState<boolean>(true);
  const [scrollSpeed, setScrollSpeed] = useState<number>(2);
  const [isRecordingActive, setIsRecordingActive] = useState<boolean>(false);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationStep, setGenerationStep] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);
  const [optimizingMsg, setOptimizingMsg] = useState<string | null>(null);

  useEffect(() => {
    const currentVoice = PERSIAN_VOICES.find((v) => v.id === selectedVoiceId);
    if (!currentVoice || !isEngineAvailable(currentVoice.engine)) {
      const nextAvailable = PERSIAN_VOICES.find((v) => isEngineAvailable(v.engine));
      if (nextAvailable) {
        setSelectedVoiceId(nextAvailable.id);
      }
    }
  }, [serverStatus, selectedVoiceId, isEngineAvailable]);

  useEffect(() => {
    if (initialText) {
      setText(initialText);
      const words = initialText.split(' ');
      const firstFewWords = words.slice(0, 4).join(' ');
      if (firstFewWords) {
        setTitle(`کتاب صوتی: ${firstFewWords}...`);
      }
    }
  }, [initialText]);

  // Teleprompter smooth auto-scroll when recording is active
  useEffect(() => {
    if (creationMode !== 'record' || !isRecordingActive || !autoScrollEnabled) return;

    let rafId: number;
    let lastTime = performance.now();
    let fraction = 0;

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      if (textareaRef.current) {
        const pxPerSec = scrollSpeed * 12; // 12 to 60 px/sec
        fraction += dt * pxPerSec;
        if (fraction >= 1) {
          const step = Math.floor(fraction);
          textareaRef.current.scrollTop += step;
          fraction -= step;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [creationMode, isRecordingActive, autoScrollEnabled, scrollSpeed]);

  const selectedVoice: VoiceOption =
    PERSIAN_VOICES.find((v) => v.id === selectedVoiceId) || PERSIAN_VOICES[0];

  const previewCoverUrl = useMemo(() => {
    if (customCoverDataUrl) return customCoverDataUrl;
    const narratorShort =
      creationMode === 'record'
        ? 'صدای شخصی راوی'
        : selectedVoice.persianName.split('—')[0].trim();
    return generatePersianBookCover({
      title: title || 'کتاب صوتی آوا',
      narrator: narratorShort,
      themeId: coverTheme
    });
  }, [customCoverDataUrl, title, coverTheme, creationMode, selectedVoice.persianName]);

  const characterCount = text.length;
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const estimatedDurationSeconds = Math.max(3, Math.round(wordCount / 2.2 / speed));

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    if (mins > 0) {
      return `حدود ${mins} دقیقه و ${remainingSecs} ثانیه`;
    }
    return `حدود ${remainingSecs} ثانیه`;
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processUploadedCoverImage(file);
      setCustomCoverDataUrl(processed);
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'خطا در بارگذاری تصویر جلد.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSplitParagraphsAsChapters = () => {
    const paragraphs = text
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (paragraphs.length <= 1) {
      setErrorMsg('برای تقسیم‌بندی، متن باید حداقل دو پاراگراف با یک خط فاصله داشته باشد.');
      return;
    }
    const formatted = paragraphs
      .map((p, idx) => `فصل ${idx + 1}\n${p}`)
      .join('\n\n');
    setText(formatted);
    setMultiChapterEnabled(true);
    setErrorMsg(null);
  };

  const handleOptimizeText = async (mode: 'diacritics' | 'chapterize') => {
    if (!text.trim()) {
      setErrorMsg('لطفاً ابتدا متن فارسی مورد نظر را وارد کنید.');
      return;
    }
    setErrorMsg(null);
    setIsOptimizing(true);
    setOptimizingMsg(
      mode === 'diacritics'
        ? 'در حال تنظیم علائم نگارشی و وقفه‌های گفتاری با هوش مصنوعی جمینی...'
        : 'در حال فصل‌بندی و ساختاردهی به متن با جمینی...'
    );

    try {
      const result = await optimizePersianText(text, mode);
      setText(result);
      if (mode === 'chapterize') {
        setMultiChapterEnabled(true);
      }
      setOptimizingMsg(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'خطا در ویرایش هوشمند متن.');
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleGenerateSpeech = async () => {
    if (!text.trim()) {
      setErrorMsg('لطفاً متن فارسی مورد نظر برای ساخت کتاب صوتی را وارد کنید.');
      return;
    }
    if (text.length < 5) {
      setErrorMsg('متن وارد شده بسیار کوتاه است. لطفاً متن کامل‌تری بنویسید.');
      return;
    }
    if (!isEngineAvailable(selectedVoice.engine)) {
      setErrorMsg(
        'این موتور صوتی در سرور پیکربندی نشده است. لطفاً یکی از گویندگان آماده (مانند جمینی یا مرورگر) را انتخاب کنید یا صدای خودتان را ضبط نمایید.'
      );
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);

    const isMultiChapter =
      multiChapterEnabled &&
      detectedChapters.length > 1 &&
      selectedVoice.engine !== 'browser';

    try {
      if (isMultiChapter) {
        const builtChapters: AudiobookChapter[] = [];
        let totalDuration = 0;

        for (let i = 0; i < detectedChapters.length; i++) {
          const ch = detectedChapters[i];
          setGenerationStep(
            `در حال تولید فصل ${i + 1} از ${detectedChapters.length}: ${ch.title}`
          );

          const res = await generatePersianSpeech(
            {
              text: ch.text,
              voiceId: selectedVoice.id,
              engine: selectedVoice.engine,
              speed,
              pitch,
              tone
            },
            {
              compressToMp3,
              onProgress: (msg) => {
                setGenerationStep(
                  `فصل ${i + 1} از ${detectedChapters.length} — ${msg}`
                );
              }
            }
          );

          const chDur = res.durationSeconds || Math.max(3, Math.round(ch.text.split(/\s+/).length / 2.2 / speed));
          totalDuration += chDur;

          builtChapters.push({
            id: `ch_${Date.now()}_${i}`,
            index: i,
            title: ch.title,
            text: ch.text,
            audioBlob: res.audioBlob,
            audioUrl: res.audioUrl,
            durationSeconds: chDur,
            voiceId: selectedVoice.id,
            voiceName: selectedVoice.persianName,
            engine: selectedVoice.engine,
            speed,
            tone
          });
        }

        setGenerationStep('تمام فصل‌ها با موفقیت آماده شدند!');

        onAudiobookCreated({
          title: title || 'کتاب صوتی آوا',
          text,
          audioBlob: builtChapters[0]?.audioBlob,
          audioUrl: builtChapters[0]?.audioUrl || '',
          durationSeconds: totalDuration,
          voiceId: selectedVoice.id,
          voiceName: selectedVoice.persianName,
          gender: selectedVoice.gender,
          engine: selectedVoice.engine,
          speed,
          pitch,
          tone,
          coverImage: previewCoverUrl,
          chapters: builtChapters
        });
      } else {
        setGenerationStep('ارسال متن به سرور و آماده‌سازی صدا...');

        const result = await generatePersianSpeech(
          {
            text,
            voiceId: selectedVoice.id,
            engine: selectedVoice.engine,
            speed,
            pitch,
            tone
          },
          {
            compressToMp3,
            onProgress: (msg) => setGenerationStep(msg)
          }
        );

        setGenerationStep('صدا با موفقیت تولید شد! در حال انتقال به پخش‌کننده...');

        onAudiobookCreated({
          title: title || 'کتاب صوتی آوا',
          text,
          audioBlob: result.audioBlob,
          audioUrl: result.audioUrl,
          durationSeconds: result.durationSeconds || estimatedDurationSeconds,
          voiceId: selectedVoice.id,
          voiceName: selectedVoice.persianName,
          gender: selectedVoice.gender,
          engine: selectedVoice.engine,
          speed,
          pitch,
          tone,
          coverImage: previewCoverUrl
        });
      }
    } catch (err: any) {
      console.error('TTS generation failed:', err);
      setErrorMsg(
        err.message ||
          'خطا در تولید کتاب صوتی. لطفاً اتصال به سرور یا کلید API در بخش تنظیمات را بررسی کنید.'
      );
    } finally {
      setIsGenerating(false);
      setGenerationStep('');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-16">
      {/* Header / Title Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Radio className="w-7 h-7 text-[#D4AF37]" />
            <span>استودیوی ساخت کتاب صوتی</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            متن‌های کوتاه یا چندفصلی را با گوینده هوش مصنوعی تولید کنید یا داستان را با تله‌پرامپتر و صدای خودتان ضبط نمایید.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onOpenSettings}
            className="px-4 py-2 rounded-xl bg-[#111C38] border border-slate-700 hover:border-[#D4AF37]/50 text-xs font-medium text-slate-300 hover:text-white transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <HelpCircle className="w-4 h-4 text-[#D4AF37]" />
            <span>راهنمای موتورهای صوتی</span>
          </button>
        </div>
      </div>

      {/* Error Alert Box */}
      {errorMsg && (
        <div
          id="tts-error-banner"
          className="p-4 rounded-2xl bg-rose-950/60 border border-rose-500/50 text-rose-200 flex items-start gap-3 shadow-lg"
        >
          <AlertCircle className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1 flex-1">
            <p className="font-bold text-sm">خطا در تولید کتاب صوتی:</p>
            <p className="text-xs sm:text-sm leading-relaxed">{errorMsg}</p>
          </div>
          <button
            onClick={() => setErrorMsg(null)}
            className="text-xs px-2 py-1 rounded bg-rose-900/50 hover:bg-rose-900 text-rose-200"
          >
            بستن
          </button>
        </div>
      )}

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* LEFT COLUMN (7 cols): Title, Cover, Text Editor, Chapters & AI Optimizer */}
        <div className="lg:col-span-7 space-y-5">
          {/* Project Title & Cover Row */}
          <div className="p-4 rounded-2xl bg-[#111C38] border border-slate-800 flex flex-col sm:flex-row gap-4 items-stretch sm:items-center">
            {/* Cover Thumbnail Preview */}
            <div className="w-20 h-28 rounded-xl overflow-hidden border border-[#D4AF37]/40 shrink-0 bg-[#0B132B] mx-auto sm:mx-0">
              {previewCoverUrl ? (
                <img
                  src={previewCoverUrl}
                  alt="جلد کتاب صوتی"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#D4AF37]">
                  <ImageIcon className="w-6 h-6" />
                </div>
              )}
            </div>

            <div className="flex-1 space-y-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  عنوان پروژه کتاب صوتی
                </label>
                <input
                  id="audiobook-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: فصل اول رمان راز شب..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B132B] border border-slate-700 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] text-white text-sm sm:text-base font-medium transition-all"
                />
              </div>

              {/* Cover Theme Selector + Upload */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-400">طرح جلد:</span>
                {COVER_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setCustomCoverDataUrl(null);
                      setCoverTheme(t.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg border transition-colors ${
                      !customCoverDataUrl && coverTheme === t.id
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] font-semibold'
                        : 'bg-[#0B132B] border-slate-700 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}

                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1"
                >
                  <Upload className="w-3 h-3 text-[#D4AF37]" />
                  <span>آپلود تصویر جلد</span>
                </button>
              </div>
            </div>
          </div>

          {/* Persian Text Area & Teleprompter Controls */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#D4AF37]" />
                <span>
                  {creationMode === 'record'
                    ? 'متن داستان (تله‌پرامپتر هنگام ضبط)'
                    : 'متن فارسی برای خوانش صوتی'}
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                {creationMode === 'record' && (
                  <button
                    type="button"
                    onClick={() => setLargeReaderText((prev) => !prev)}
                    className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                      largeReaderText
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37]/50 text-[#D4AF37]'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {largeReaderText ? 'متن عادی' : 'بزرگ‌نمایی متن'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setText(PERSIAN_SAMPLE_TEXTS[0].text)}
                  className="text-xs px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors"
                >
                  نمونه ادبی
                </button>
                <button
                  type="button"
                  onClick={() => setText(PERSIAN_SAMPLE_TEXTS[1].text)}
                  className="text-xs px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors"
                >
                  نمونه شعر
                </button>
                <button
                  type="button"
                  onClick={() => setText('')}
                  className="text-xs px-2.5 py-1 rounded-lg bg-rose-950/40 hover:bg-rose-900/40 text-rose-300 transition-colors"
                >
                  پاک کردن
                </button>
              </div>
            </div>

            {/* Teleprompter Bar when in personal record mode */}
            {creationMode === 'record' && (
              <div className="p-3 rounded-xl bg-[#111C38] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-slate-200 font-medium">
                  <input
                    type="checkbox"
                    checked={autoScrollEnabled}
                    onChange={(e) => setAutoScrollEnabled(e.target.checked)}
                    className="accent-[#D4AF37] w-4 h-4 rounded"
                  />
                  <span>اسکرول خودکار تله‌پرامپتر هنگام ضبط</span>
                </label>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">سرعت اسکرول:</span>
                    <input
                      type="range"
                      min="1"
                      max="5"
                      step="1"
                      value={scrollSpeed}
                      onChange={(e) => setScrollSpeed(parseInt(e.target.value, 10))}
                      className="w-20 accent-[#D4AF37] cursor-pointer"
                    />
                    <span className="text-[#D4AF37] font-bold tabular-nums">{scrollSpeed}x</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (textareaRef.current) textareaRef.current.scrollTop = 0;
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1"
                  >
                    <ArrowUp className="w-3 h-3 text-[#D4AF37]" />
                    <span>ابتدا</span>
                  </button>
                </div>
              </div>
            )}

            <div className="relative">
              <textarea
                ref={textareaRef}
                id="persian-text-area"
                rows={11}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="متن فارسی خود را در اینجا بنویسید یا جای‌گذاری (Paste) کنید... متون طولانی به صورت خودکار بخش‌بندی می‌شوند و با نوشتن «فصل ۱» یا «فصل ۲» می‌توانید کتاب چندفصلی بسازید."
                className={`w-full p-4 sm:p-5 pb-12 rounded-2xl bg-[#111C38] border border-slate-700 focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/30 text-white leading-loose font-normal resize-y transition-all placeholder:text-slate-500 ${
                  largeReaderText && creationMode === 'record'
                    ? 'text-xl sm:text-2xl'
                    : 'text-base sm:text-lg'
                }`}
              />

              {/* Word & Character Counter Badge */}
              <div className="absolute bottom-3 left-3 bg-[#0B132B]/90 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-slate-400 flex flex-wrap items-center gap-3 tabular-nums">
                <span>
                  کاراکتر: <strong className="text-slate-200">{characterCount}</strong>
                </span>
                <span>
                  واژه: <strong className="text-slate-200">{wordCount}</strong>
                </span>
                {characterCount > 950 && (
                  <span className="text-emerald-400">پردازش خودکار چندتکه‌ای فعال</span>
                )}
                <span className="text-[#D4AF37]">
                  زمان تخمینی: {formatDuration(estimatedDurationSeconds)}
                </span>
              </div>
            </div>
          </div>

          {/* Detected Multi-Chapter Preview Box */}
          {creationMode === 'tts' && detectedChapters.length > 1 && (
            <div className="p-4 rounded-2xl bg-[#111C38] border border-[#D4AF37]/35 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Layers className="w-4 h-4 text-[#D4AF37]" />
                  <span>{detectedChapters.length} فصل در متن شناسایی شد</span>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={multiChapterEnabled}
                    onChange={(e) => setMultiChapterEnabled(e.target.checked)}
                    className="accent-[#D4AF37] w-4 h-4"
                  />
                  <span>تولید فصل‌به‌فصل (با پخش خودکار و دانلود یکپارچه)</span>
                </label>
              </div>

              {multiChapterEnabled && (
                <div className="flex flex-wrap gap-2">
                  {detectedChapters.map((ch, idx) => (
                    <span
                      key={idx}
                      className="text-xs px-2.5 py-1 rounded-lg bg-[#0B132B] border border-slate-800 text-slate-300"
                    >
                      {idx + 1}. {ch.title}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* AI Helper Bar (Gemini Diacritics, Punctuation & Chapterize) */}
          <div className="p-4 rounded-2xl bg-[#111C38]/90 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wand2 className="w-5 h-5 text-[#D4AF37]" />
                <span className="text-sm font-bold text-white">
                  بهینه‌سازی هوشمند متن (Gemini AI)
                </span>
              </div>
              <span className="text-xs text-slate-400">بهبود تلفظ و فصل‌بندی</span>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={isOptimizing || !text.trim()}
                onClick={() => handleOptimizeText('diacritics')}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                {isOptimizing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                )}
                <span>تنظیم اعراب و علائم نگارشی</span>
              </button>

              <button
                type="button"
                disabled={isOptimizing || !text.trim()}
                onClick={() => handleOptimizeText('chapterize')}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>فصل‌بندی هوشمند با جمینی</span>
              </button>

              <button
                type="button"
                disabled={!text.trim()}
                onClick={handleSplitParagraphsAsChapters}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                <Layers className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>تبدیل پاراگراف‌ها به فصل</span>
              </button>
            </div>

            {optimizingMsg && (
              <div className="flex items-center gap-2 text-xs text-[#D4AF37] pt-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{optimizingMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Mode Switcher + AI Voice Selector OR Personal Voice Recorder */}
        <div className="lg:col-span-5 space-y-5">
          {/* Creation Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#111C38] border border-slate-800">
            <button
              type="button"
              id="mode-ai-tts-btn"
              onClick={() => {
                setErrorMsg(null);
                setCreationMode('tts');
              }}
              className={`py-3 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                creationMode === 'tts'
                  ? 'bg-[#D4AF37] text-[#0B132B] shadow-md'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>گوینده هوش مصنوعی</span>
            </button>

            <button
              type="button"
              id="mode-personal-record-btn"
              onClick={() => {
                setErrorMsg(null);
                setCreationMode('record');
              }}
              className={`py-3 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                creationMode === 'record'
                  ? 'bg-[#D4AF37] text-[#0B132B] shadow-md'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span>ضبط با صدای خودتان</span>
            </button>
          </div>

          {creationMode === 'record' ? (
            <div className="p-6 rounded-2xl bg-[#111C38] border border-slate-800 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Mic className="w-5 h-5 text-[#D4AF37]" />
                  <span>ضبط داستان با صدای شخصی</span>
                </h3>
                <span className="text-xs text-slate-400">میکروفون + برش سکوت</span>
              </div>

              <VoiceRecorderPanel
                title={title}
                storyText={text}
                onRecordingStateChange={setIsRecordingActive}
                onSaveRecording={(rec) => {
                  onAudiobookCreated({
                    title: rec.title,
                    text: rec.text,
                    audioBlob: rec.audioBlob,
                    audioUrl: rec.audioUrl,
                    durationSeconds: rec.durationSeconds,
                    voiceId: 'personal-mic',
                    voiceName: rec.voiceName,
                    gender: rec.gender,
                    engine: 'recording',
                    speed: 1.0,
                    pitch: 0,
                    coverImage: previewCoverUrl
                  });
                }}
              />
            </div>
          ) : (
            /* AI Voice Selector Box */
            <div className="p-6 rounded-2xl bg-[#111C38] border border-slate-800 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <User className="w-5 h-5 text-[#D4AF37]" />
                  <span>انتخاب گوینده فارسی</span>
                </h3>
                <span className="text-xs text-[#D4AF37] font-medium">
                  {selectedVoice.gender === 'female' ? 'صدای زن' : 'صدای مرد'}
                </span>
              </div>

              {/* Voice Cards */}
              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                {PERSIAN_VOICES.map((voice) => {
                  const isAvailable = isEngineAvailable(voice.engine);
                  const isSelected = voice.id === selectedVoiceId && isAvailable;
                  return (
                    <div
                      key={voice.id}
                      onClick={() => {
                        if (isAvailable) {
                          setErrorMsg(null);
                          setSelectedVoiceId(voice.id);
                        } else {
                          setErrorMsg(
                            `موتور ${voice.engine.toUpperCase()} نیاز به تنظیم کلید API در سرور دارد. لطفاً از گویندگان آماده (Gemini AI یا مرورگر) استفاده کنید یا وضعیت را در «راهنمای موتورهای صوتی» ببینید.`
                          );
                        }
                      }}
                      className={`p-3.5 rounded-xl border transition-all ${
                        !isAvailable
                          ? 'bg-[#0B132B]/50 border-slate-800/70 opacity-60 cursor-not-allowed'
                          : isSelected
                          ? 'bg-[#1D2D5A] border-[#D4AF37] shadow-md shadow-[#D4AF37]/10 cursor-pointer'
                          : 'bg-[#0E172D] border-slate-800 hover:border-slate-700 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              isSelected
                                ? 'bg-[#D4AF37]'
                                : isAvailable
                                ? 'bg-slate-600'
                                : 'bg-slate-700'
                            }`}
                          />
                          <span className="font-bold text-sm text-white truncate">
                            {voice.persianName}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                          {isAvailable ? (
                            <span className="text-emerald-400 font-medium">آماده</span>
                          ) : (
                            <span className="text-amber-400/90 flex items-center gap-1">
                              <Lock className="w-3 h-3" />
                              <span>نیازمند کلید</span>
                            </span>
                          )}
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-400 uppercase">{voice.engine}</span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-400 font-light leading-relaxed">
                        {voice.description}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Reading Tone Selector */}
              <div className="space-y-2.5 pt-4 border-t border-slate-800">
                <span className="text-xs font-semibold text-white block">لحن خوانش گوینده:</span>
                <div className="grid grid-cols-2 gap-2">
                  {TONE_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTone(t.id)}
                      className={`p-2.5 rounded-xl border text-right transition-all ${
                        tone === t.id
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                          : 'bg-[#0B132B] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold">{t.label}</div>
                      <div className="text-[11px] text-slate-400">{t.hint}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Speed, Pitch & MP3 Compression */}
              <div className="space-y-4 pt-4 border-t border-slate-800">
                <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#D4AF37]" />
                  <span>تنظیمات سرعت و کیفیت خروجی</span>
                </h4>

                {/* Speed Slider */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>سرعت خوانش</span>
                    <span className="font-bold text-[#D4AF37] tabular-nums">
                      {speed.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.75"
                    max="1.5"
                    step="0.05"
                    value={speed}
                    onChange={(e) => setSpeed(parseFloat(e.target.value))}
                    className="w-full accent-[#D4AF37] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>آهسته (0.75x)</span>
                    <span>طبیعی (1.0x)</span>
                    <span>سریع (1.5x)</span>
                  </div>
                </div>

                {/* Pitch Slider */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>زیر و بمی صدا (Pitch)</span>
                    <span className="font-bold text-[#D4AF37] tabular-nums">
                      {pitch > 0 ? `+${pitch}` : pitch}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-5"
                    max="5"
                    step="1"
                    value={pitch}
                    onChange={(e) => setPitch(parseInt(e.target.value, 10))}
                    className="w-full accent-[#D4AF37] cursor-pointer"
                  />
                </div>

                {/* MP3 Compression Toggle */}
                <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#0B132B] border border-slate-800 cursor-pointer text-xs">
                  <div>
                    <div className="font-semibold text-white">فشرده‌سازی خودکار به MP3 کم‌حجم</div>
                    <div className="text-[11px] text-slate-400">
                      کاهش شدید حجم خروجی برای ذخیره بهتر در حافظه مرورگر
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={compressToMp3}
                    onChange={(e) => setCompressToMp3(e.target.checked)}
                    className="accent-[#D4AF37] w-4 h-4 shrink-0"
                  />
                </label>
              </div>

              {/* GENERATE AUDIO MAIN CTA BUTTON */}
              <div className="pt-2">
                <button
                  type="button"
                  id="generate-tts-btn"
                  disabled={isGenerating || !text.trim()}
                  onClick={handleGenerateSpeech}
                  className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#E6C965] to-[#D4AF37] text-[#0B132B] font-extrabold text-base sm:text-lg shadow-xl shadow-[#D4AF37]/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin text-[#0B132B] shrink-0" />
                      <span className="text-sm truncate">
                        {generationStep || 'در حال تولید کتاب صوتی...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Play className="w-6 h-6 fill-[#0B132B]" />
                      <span>
                        {multiChapterEnabled && detectedChapters.length > 1
                          ? `تولید کتاب (${detectedChapters.length} فصل)`
                          : 'تولید صدا (ساخت کتاب صوتی)'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
