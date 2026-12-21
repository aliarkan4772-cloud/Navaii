/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Square,
  Pause,
  Play,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  User,
  Volume2,
  Scissors,
  Sparkles,
  Loader2,
  Upload
} from 'lucide-react';
import { VoiceGender } from '../types';
import {
  analyzeAudioForTrim,
  trimAudioBlob,
  convertBlobToMp3
} from '../utils/audioUtils';

interface VoiceRecorderPanelProps {
  title: string;
  storyText: string;
  onRecordingStateChange?: (isActive: boolean) => void;
  onSaveRecording: (data: {
    title: string;
    text: string;
    audioBlob: Blob;
    audioUrl: string;
    durationSeconds: number;
    voiceName: string;
    gender: VoiceGender;
  }) => void;
}

type RecordState = 'idle' | 'recording' | 'paused' | 'recorded';

export const VoiceRecorderPanel: React.FC<VoiceRecorderPanelProps> = ({
  title,
  storyText,
  onRecordingStateChange,
  onSaveRecording
}) => {
  const [narratorName, setNarratorName] = useState<string>('صدای خودم (راوی)');
  const [gender, setGender] = useState<VoiceGender>('female');
  const [recordState, setRecordState] = useState<RecordState>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [bars, setBars] = useState<number[]>(new Array(24).fill(8));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [rawBlob, setRawBlob] = useState<Blob | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState<boolean>(false);
  const [previewTime, setPreviewTime] = useState<number>(0);

  // Trim & Waveform state
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [rawDuration, setRawDuration] = useState<number>(0);
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(0);
  const [suggestedStart, setSuggestedStart] = useState<number>(0);
  const [suggestedEnd, setSuggestedEnd] = useState<number>(0);
  const [isProcessingAudio, setIsProcessingAudio] = useState<boolean>(false);
  const [trimAppliedMsg, setTrimAppliedMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const uploadAudioInputRef = useRef<HTMLInputElement | null>(null);
  const elapsedRef = useRef<number>(0);

  const stopVisualizationAndStream = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setBars(new Array(24).fill(8));
  };

  useEffect(() => {
    onRecordingStateChange?.(recordState === 'recording');
  }, [recordState, onRecordingStateChange]);

  useEffect(() => {
    return () => {
      onRecordingStateChange?.(false);
      stopVisualizationAndStream();
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
      }
    };
  }, []);

  const getSupportedMimeType = (): string => {
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
      'audio/ogg'
    ];
    for (const mime of candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    }
    return '';
  };

  const startVisualizer = (stream: MediaStream) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);

      audioContextRef.current = ctx;
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const updateBars = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        const nextBars: number[] = [];
        for (let i = 0; i < 24; i++) {
          const val = dataArray[i % dataArray.length] || 0;
          const pct = Math.max(8, Math.min(100, Math.round((val / 255) * 100)));
          nextBars.push(pct);
        }
        setBars(nextBars);
        rafRef.current = requestAnimationFrame(updateBars);
      };
      rafRef.current = requestAnimationFrame(updateBars);
    } catch {
      // Fallback gracefully if Web Audio API is restricted
    }
  };

  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSeconds(elapsedRef.current);
    }, 1000);
  };

  const handleStartRecording = async () => {
    setErrorMsg(null);
    setTrimAppliedMsg(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(
        'مرورگر شما از ضبط صدا پشتیبانی نمی‌کند. لطفاً از نسخه جدید Chrome، Edge یا Firefox استفاده کنید.'
      );
      return;
    }

    try {
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(null);
        setRecordedBlob(null);
        setRawBlob(null);
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      streamRef.current = stream;
      chunksRef.current = [];
      elapsedRef.current = 0;
      setElapsedSeconds(0);
      setPreviewTime(0);
      setIsPreviewPlaying(false);
      setTrimStart(0);
      setTrimEnd(0);
      setWaveformPeaks([]);

      const mimeType = getSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const finalType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        const url = URL.createObjectURL(blob);
        setRawBlob(blob);
        setRecordedBlob(blob);
        setRecordedUrl(url);
        setRecordState('recorded');
        stopVisualizationAndStream();

        try {
          const analysis = await analyzeAudioForTrim(blob);
          setRawDuration(analysis.durationSeconds);
          setWaveformPeaks(analysis.peaks);
          setSuggestedStart(analysis.suggestedTrimStart);
          setSuggestedEnd(analysis.suggestedTrimEnd);
        } catch {
          setRawDuration(Math.max(1, elapsedRef.current));
        }
      };

      recorder.onerror = () => {
        setErrorMsg('هنگام ضبط صدا خطایی رخ داد. لطفاً دوباره تلاش کنید.');
        stopVisualizationAndStream();
        setRecordState('idle');
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecordState('recording');
      startVisualizer(stream);
      startTimer();
    } catch (err: any) {
      stopVisualizationAndStream();
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setErrorMsg(
          'دسترسی به میکروفون داده نشد. لطفاً در تنظیمات مرورگر اجازه دسترسی به میکروفون را فعال کنید.'
        );
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setErrorMsg('هیچ میکروفونی روی دستگاه شما یافت نشد.');
      } else {
        setErrorMsg('امکان راه‌اندازی میکروفون وجود ندارد. لطفاً اتصال میکروفون را بررسی کنید.');
      }
    }
  };

  const handlePauseOrResume = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;

    if (recordState === 'recording' && recorder.state === 'recording') {
      recorder.pause();
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setBars(new Array(24).fill(8));
      setRecordState('paused');
    } else if (recordState === 'paused' && recorder.state === 'paused') {
      recorder.resume();
      setRecordState('recording');
      if (streamRef.current) {
        startVisualizer(streamRef.current);
      }
      startTimer();
    }
  };

  const handleStopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      stopVisualizationAndStream();
      setRecordState('idle');
    }
  };

  const handleResetRecording = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
    }
    setRawBlob(null);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setElapsedSeconds(0);
    elapsedRef.current = 0;
    setPreviewTime(0);
    setIsPreviewPlaying(false);
    setWaveformPeaks([]);
    setTrimStart(0);
    setTrimEnd(0);
    setTrimAppliedMsg(null);
    setRecordState('idle');
    setErrorMsg(null);
  };

  const handleUploadAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setErrorMsg(null);
    setTrimAppliedMsg(null);
    setIsProcessingAudio(true);

    try {
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
      }

      const url = URL.createObjectURL(file);
      setRawBlob(file);
      setRecordedBlob(file);
      setRecordedUrl(url);
      setRecordState('recorded');

      try {
        const analysis = await analyzeAudioForTrim(file);
        const dur = Math.max(1, Math.round(analysis.durationSeconds));
        setRawDuration(analysis.durationSeconds);
        setElapsedSeconds(dur);
        elapsedRef.current = dur;
        setWaveformPeaks(analysis.peaks);
        setSuggestedStart(analysis.suggestedTrimStart);
        setSuggestedEnd(analysis.suggestedTrimEnd);
        setTrimAppliedMsg('فایل صدای شما روی داستان بارگذاری شد. می‌توانید ابتدا/انتها را برش دهید یا مستقیم ذخیره کنید.');
      } catch {
        setRawDuration(1);
        setElapsedSeconds(1);
      }
    } catch {
      setErrorMsg('خواندن فایل صوتی انتخاب‌شده ناموفق بود. لطفاً فرمت‌های MP3، WAV، M4A یا OGG را امتحان کنید.');
    } finally {
      setIsProcessingAudio(false);
    }
  };

  const applyTrim = async (startVal: number, endVal: number, autoMsg?: string) => {
    if (!rawBlob) return;
    setIsProcessingAudio(true);
    setErrorMsg(null);
    setTrimAppliedMsg(null);
    try {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        setIsPreviewPlaying(false);
      }

      const { blob: trimmedMp3, durationSeconds } = await trimAudioBlob(
        rawBlob,
        startVal,
        endVal,
        true
      );
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
      }
      const nextUrl = URL.createObjectURL(trimmedMp3);
      setRecordedBlob(trimmedMp3);
      setRecordedUrl(nextUrl);
      setElapsedSeconds(durationSeconds);
      setPreviewTime(0);
      setTrimAppliedMsg(
        autoMsg || 'برش صدا انجام شد و خروجی با فرمت کم‌حجم MP3 آماده است.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'خطا در برش فایل صوتی.');
    } finally {
      setIsProcessingAudio(false);
    }
  };

  const handleAutoTrimSilence = async () => {
    setTrimStart(suggestedStart);
    setTrimEnd(suggestedEnd);
    await applyTrim(
      suggestedStart,
      suggestedEnd,
      `سکوت ابتدا (${suggestedStart}ث) و انتها (${suggestedEnd}ث) حذف و به MP3 تبدیل شد.`
    );
  };

  const togglePreviewPlay = () => {
    const audio = previewAudioRef.current;
    if (!audio) return;
    if (isPreviewPlaying) {
      audio.pause();
      setIsPreviewPlaying(false);
    } else {
      audio.play().catch((err) => {
        console.error('Preview playback error:', err);
      });
      setIsPreviewPlaying(true);
    }
  };

  const handleConfirmAndSave = async () => {
    if (!recordedBlob || !recordedUrl) return;
    setIsProcessingAudio(true);
    try {
      let finalBlob = recordedBlob;
      let finalUrl = recordedUrl;
      let finalDuration = Math.max(1, elapsedSeconds);

      if (!finalBlob.type.includes('mpeg') && !finalBlob.type.includes('mp3')) {
        const converted = await convertBlobToMp3(finalBlob, 128);
        finalBlob = converted.blob;
        finalDuration = converted.durationSeconds;
        finalUrl = URL.createObjectURL(finalBlob);
      }

      onSaveRecording({
        title: title.trim() || 'داستان صوتی با صدای خودم',
        text: storyText.trim() || 'روایت صوتی ضبط‌شده با صدای شخصی راوی',
        audioBlob: finalBlob,
        audioUrl: finalUrl,
        durationSeconds: finalDuration,
        voiceName: narratorName.trim() || 'صدای خودم (راوی)',
        gender
      });
    } catch {
      onSaveRecording({
        title: title.trim() || 'داستان صوتی با صدای خودم',
        text: storyText.trim() || 'روایت صوتی ضبط‌شده با صدای شخصی راوی',
        audioBlob: recordedBlob,
        audioUrl: recordedUrl,
        durationSeconds: Math.max(1, elapsedSeconds),
        voiceName: narratorName.trim() || 'صدای خودم (راوی)',
        gender
      });
    } finally {
      setIsProcessingAudio(false);
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} کیلوبایت`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`;
  };

  const maxTrimLimit = Math.max(0.5, Number((rawDuration / 2 - 0.3).toFixed(1)));

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-200 flex items-start gap-2.5 text-xs leading-relaxed">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Narrator Identity */}
      <div className="space-y-3">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>نام راوی (اختیاری)</span>
          </label>
          <input
            type="text"
            value={narratorName}
            onChange={(e) => setNarratorName(e.target.value)}
            disabled={recordState === 'recording' || recordState === 'paused'}
            placeholder="مثلاً: صدای خودم"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E172D] border border-slate-700 focus:border-[#D4AF37] text-white text-sm disabled:opacity-60"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={recordState === 'recording' || recordState === 'paused'}
            onClick={() => setGender('female')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
              gender === 'female'
                ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#D4AF37]'
                : 'bg-[#0E172D] border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            راوی خانم
          </button>
          <button
            type="button"
            disabled={recordState === 'recording' || recordState === 'paused'}
            onClick={() => setGender('male')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
              gender === 'male'
                ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#D4AF37]'
                : 'bg-[#0E172D] border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            راوی آقا
          </button>
        </div>
      </div>

      {/* Studio Recorder Box */}
      <div className="p-5 rounded-2xl bg-[#0B132B] border border-slate-800 space-y-5 text-center">
        {/* Timer Display */}
        <div className="space-y-1">
          <div className="text-3xl font-mono font-extrabold text-white tabular-nums tracking-wider">
            {formatTimer(elapsedSeconds)}
          </div>
          <p className="text-xs text-slate-400">
            {recordState === 'idle' &&
              'برای ضبط داستان با صدای خودتان، دکمه زیر را بزنید و متن سمت راست را بخوانید'}
            {recordState === 'recording' && 'در حال ضبط صدا... با آرامش متن داستان را بخوانید'}
            {recordState === 'paused' && 'ضبط متوقف شده است (موقت)'}
            {recordState === 'recorded' &&
              `ضبط کامل شد (${recordedBlob ? formatSize(recordedBlob.size) : ''})`}
          </p>
        </div>

        {/* Live Waveform Bars (while recording) OR Static Trim Waveform (when recorded) */}
        {recordState !== 'recorded' ? (
          <div className="h-14 flex items-center justify-center gap-1 px-2" aria-hidden="true">
            {bars.map((height, idx) => (
              <div
                key={idx}
                className={`w-1.5 rounded-full transition-all duration-75 ${
                  recordState === 'recording'
                    ? 'bg-gradient-to-t from-[#D4AF37] to-[#F3E5AB]'
                    : recordState === 'paused'
                    ? 'bg-amber-500/50'
                    : 'bg-slate-700'
                }`}
                style={{ height: `${Math.max(10, height)}%` }}
              />
            ))}
          </div>
        ) : (
          waveformPeaks.length > 0 && (
            <div className="h-14 flex items-center justify-center gap-0.5 px-2" aria-hidden="true">
              {waveformPeaks.map((peak, idx) => {
                const posRatio = idx / waveformPeaks.length;
                const startRatio = rawDuration > 0 ? trimStart / rawDuration : 0;
                const endRatio = rawDuration > 0 ? 1 - trimEnd / rawDuration : 1;
                const isTrimmedOut = posRatio < startRatio || posRatio > endRatio;
                return (
                  <div
                    key={idx}
                    className={`w-1 rounded-full transition-colors ${
                      isTrimmedOut ? 'bg-slate-700/50' : 'bg-[#D4AF37]'
                    }`}
                    style={{ height: `${peak}%` }}
                  />
                );
              })}
            </div>
          )
        )}

        {/* Controls per state */}
        {recordState === 'idle' && (
          <div className="space-y-3">
            <input
              ref={uploadAudioInputRef}
              type="file"
              accept="audio/*"
              onChange={handleUploadAudioFile}
              className="hidden"
            />

            <button
              type="button"
              id="start-mic-record-btn"
              onClick={handleStartRecording}
              className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#E6C965] to-[#D4AF37] text-[#0B132B] font-extrabold text-base shadow-xl shadow-[#D4AF37]/20 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2.5"
            >
              <Mic className="w-5 h-5" />
              <span>شروع ضبط با صدای خودم</span>
            </button>

            <button
              type="button"
              id="upload-own-voice-btn"
              disabled={isProcessingAudio}
              onClick={() => uploadAudioInputRef.current?.click()}
              className="w-full py-3 px-5 rounded-xl bg-[#111C38] hover:bg-slate-800 border border-slate-700 hover:border-[#D4AF37]/50 text-slate-200 font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isProcessingAudio ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
              ) : (
                <Upload className="w-4 h-4 text-[#D4AF37]" />
              )}
              <span>آپلود فایل صدای ضبط‌شده خودم (MP3 / WAV / M4A)</span>
            </button>
          </div>
        )}

        {(recordState === 'recording' || recordState === 'paused') && (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handlePauseOrResume}
              className="py-3.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm transition-all flex items-center justify-center gap-2"
            >
              {recordState === 'recording' ? (
                <>
                  <Pause className="w-4 h-4 text-[#D4AF37]" />
                  <span>توقف موقت</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 text-[#D4AF37]" />
                  <span>ادامه ضبط</span>
                </>
              )}
            </button>

            <button
              type="button"
              id="stop-mic-record-btn"
              onClick={handleStopRecording}
              className="py-3.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-rose-950/50"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>پایان ضبط</span>
            </button>
          </div>
        )}

        {recordState === 'recorded' && recordedUrl && (
          <div className="space-y-4 text-right">
            <audio
              ref={previewAudioRef}
              src={recordedUrl}
              onTimeUpdate={() => {
                if (previewAudioRef.current) {
                  setPreviewTime(previewAudioRef.current.currentTime);
                }
              }}
              onEnded={() => {
                setIsPreviewPlaying(false);
                setPreviewTime(0);
              }}
            />

            {/* Inline Preview Player */}
            <div className="p-3.5 rounded-xl bg-[#111C38] border border-slate-700 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={togglePreviewPlay}
                className="w-10 h-10 rounded-full bg-[#D4AF37] text-[#0B132B] flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
                title={isPreviewPlaying ? 'توقف' : 'پخش پیش‌نمایش'}
              >
                {isPreviewPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>

              <div className="flex-1 text-right">
                <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>پیش‌نمایش صدای ضبط‌شده</span>
                </div>
                <div className="text-[11px] font-mono text-slate-400 tabular-nums mt-0.5">
                  {formatTimer(Math.floor(previewTime))} / {formatTimer(elapsedSeconds)}
                </div>
              </div>
            </div>

            {/* Trim Start / End & Auto-Silence Removal */}
            {rawDuration > 1 && (
              <div className="p-4 rounded-xl bg-[#111C38]/80 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Scissors className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>برش ابتدا و انتهای صدا (حذف کلیک)</span>
                  </span>

                  <button
                    type="button"
                    disabled={isProcessingAudio}
                    onClick={handleAutoTrimSilence}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] font-semibold flex items-center gap-1 disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>حذف خودکار سکوت</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>برش از ابتدا</span>
                      <span className="text-[#D4AF37] tabular-nums">{trimStart.toFixed(1)} ثانیه</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max={maxTrimLimit}
                      step="0.1"
                      value={trimStart}
                      onChange={(e) => setTrimStart(parseFloat(e.target.value))}
                      className="w-full accent-[#D4AF37] cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>برش از انتها</span>
                      <span className="text-[#D4AF37] tabular-nums">{trimEnd.toFixed(1)} ثانیه</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max={maxTrimLimit}
                      step="0.1"
                      value={trimEnd}
                      onChange={(e) => setTrimEnd(parseFloat(e.target.value))}
                      className="w-full accent-[#D4AF37] cursor-pointer"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isProcessingAudio}
                  onClick={() => applyTrim(trimStart, trimEnd)}
                  className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isProcessingAudio ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                  ) : (
                    <Scissors className="w-3.5 h-3.5 text-[#D4AF37]" />
                  )}
                  <span>اعمال برش و تبدیل به MP3</span>
                </button>

                {trimAppliedMsg && (
                  <p className="text-[11px] text-emerald-300 leading-relaxed">{trimAppliedMsg}</p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isProcessingAudio}
                onClick={handleResetRecording}
                className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" />
                <span>ضبط مجدد</span>
              </button>

              <button
                type="button"
                id="save-recording-btn"
                disabled={isProcessingAudio}
                onClick={handleConfirmAndSave}
                className="py-3 px-4 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B38F24] text-[#0B132B] font-extrabold text-sm shadow-lg shadow-[#D4AF37]/20 hover:scale-[1.01] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isProcessingAudio ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>ذخیره با فرمت MP3</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
