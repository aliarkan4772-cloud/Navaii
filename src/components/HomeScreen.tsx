/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Headphones, 
  Sparkles, 
  Library, 
  PlusCircle, 
  BookOpen, 
  Volume2, 
  Download, 
  Clock, 
  ShieldCheck, 
  Radio,
  ArrowLeft,
  Wand2,
  Mic
} from 'lucide-react';
import { PERSIAN_SAMPLE_TEXTS } from '../data/persianVoices';

interface HomeScreenProps {
  onStartCreate: (initialText?: string, mode?: 'tts' | 'record') => void;
  onOpenLibrary: () => void;
  projectsCount: number;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onStartCreate,
  onOpenLibrary,
  projectsCount
}) => {
  return (
    <div className="space-y-16 pb-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#111C38] to-[#0D162C] border border-[#D4AF37]/25 p-8 sm:p-12 lg:p-16 shadow-2xl">
        {/* Decorative Gold Subtle Glow */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#D4AF37]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] text-xs sm:text-sm font-medium">
            <Sparkles className="w-4 h-4" />
            <span>اولین استودیوی تخصصی تبدیل متن فارسی به کتاب صوتی با هوش مصنوعی</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight">
            کلمات شما، با{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#D4AF37]">
              صدایی ماندگار
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl mx-auto font-light">
            در استودیوی «آوا»، متون فارسی، مقالات و داستان‌های خود را با گویندگان هوش مصنوعی یا با{' '}
            <strong className="text-white font-semibold">صدای خودتان</strong>{' '}
            (ضبط مستقیم یا آپلود فایل صوتی) به کتاب صوتی استاندارد تبدیل کنید.
          </p>

          {/* Primary & Secondary Action Buttons */}
          <div className="pt-4 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3.5">
            <button
              onClick={() => onStartCreate(undefined, 'tts')}
              id="hero-create-btn"
              className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#B38F24] text-[#0B132B] font-bold text-base shadow-xl shadow-[#D4AF37]/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <PlusCircle className="w-5 h-5" />
              <span>ساخت با هوش مصنوعی</span>
            </button>

            <button
              onClick={() => onStartCreate(undefined, 'record')}
              id="hero-record-own-voice-btn"
              className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-200 border border-emerald-500/50 font-bold text-base shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <Mic className="w-5 h-5 text-emerald-400" />
              <span>گذاشتن صدای خودم روی داستان</span>
            </button>

            <button
              onClick={onOpenLibrary}
              id="hero-library-btn"
              className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-[#1A284D]/80 hover:bg-[#233566] text-white border border-[#D4AF37]/30 font-medium text-base transition-all flex items-center justify-center gap-2"
            >
              <Library className="w-5 h-5 text-[#D4AF37]" />
              <span>کتابخانه من</span>
              {projectsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#D4AF37] text-[#0B132B] text-xs font-bold">
                  {projectsCount}
                </span>
              )}
            </button>
          </div>

          {/* Studio Quality Badges */}
          <div className="pt-8 flex flex-wrap items-center justify-center gap-6 text-xs sm:text-sm text-slate-400">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
              <span>بدون فایل‌های جعلی یا تستی</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Radio className="w-4 h-4 text-[#D4AF37]" />
              <span>پشتیبانی از گوینده زن و مرد فارسی</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Download className="w-4 h-4 text-[#D4AF37]" />
              <span>خروجی استاندارد MP3</span>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Start Sample Texts */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-[#D4AF37]" />
              <span>شروع سریع با متون نمونه فارسی</span>
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              یکی از نمونه‌های زیر را انتخاب کنید تا بلافاصله به استودیوی تولید صدا منتقل شوید:
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PERSIAN_SAMPLE_TEXTS.map((sample, idx) => (
            <div
              key={idx}
              onClick={() => onStartCreate(sample.text)}
              className="group p-6 rounded-2xl bg-[#111C38] border border-slate-800 hover:border-[#D4AF37]/50 transition-all cursor-pointer hover:shadow-lg hover:shadow-[#D4AF37]/5 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs px-2.5 py-1 rounded-lg bg-[#D4AF37]/10 text-[#D4AF37] font-medium">
                    {sample.category}
                  </span>
                  <span className="text-xs text-slate-500 group-hover:text-slate-300 flex items-center gap-1">
                    <span>انتخاب و تبدیل به صدا</span>
                    <ArrowLeft className="w-3.5 h-3.5 transform group-hover:-translate-x-1 transition-transform" />
                  </span>
                </div>
                <h3 className="text-base font-bold text-white group-hover:text-[#D4AF37] transition-colors">
                  {sample.title}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed line-clamp-3 font-light">
                  {sample.text}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                <span>تعداد واژه: ~{sample.text.split(' ').length} کلمه</span>
                <span className="text-[#D4AF37] font-medium group-hover:underline">
                  آماده‌سازی در استودیو &larr;
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Features Overview */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-[#111C38]/80 border border-slate-800 space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37]">
            <Volume2 className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-white">گوینده هوشمند یا صدای خودتان</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            امکان انتخاب میان گویندگان هوش مصنوعی (Gemini AI، ElevenLabs، OpenAI) یا ضبط مستقیم داستان با صدای خودتان از طریق میکروفون.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-[#111C38]/80 border border-slate-800 space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37]">
            <Wand2 className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-white">ویرایش هوشمند متن با جمینی</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            قبل از ضبط، با کمک دستیار هوش مصنوعی جمینی (Gemini) علائم نگارشی و وقفه‌های متن را تنظیم کنید تا خوانش طبیعی‌تر شود.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-[#111C38]/80 border border-slate-800 space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37]">
            <Download className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-white">دانلود MP3 و آرشیو شخصی</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            خروجی صوتی نهایی را بدون افت کیفیت به صورت فایل MP3 دانلود کنید یا در کتابخانه شخصی استودیوی آوا ذخیره نمایید.
          </p>
        </div>
      </section>
    </div>
  );
};
