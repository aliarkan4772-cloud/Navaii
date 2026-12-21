/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Settings,
  Key,
  Terminal,
  Download,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Shield,
  Radio,
  Server,
  FileCode,
  Sliders,
  RefreshCw
} from 'lucide-react';
import { ServerStatusResponse, TTSSettings, ReadingTone } from '../types';
import { PERSIAN_VOICES } from '../data/persianVoices';

interface SettingsGuideScreenProps {
  serverStatus: ServerStatusResponse;
  settings: TTSSettings;
  onUpdateSettings: (newSettings: TTSSettings) => void;
  onRefreshStatus: () => void;
}

export const SettingsGuideScreen: React.FC<SettingsGuideScreenProps> = ({
  serverStatus,
  settings,
  onUpdateSettings,
  onRefreshStatus
}) => {
  const isAnyStudioEngineConfigured =
    serverStatus.elevenlabsConfigured ||
    serverStatus.openaiConfigured ||
    serverStatus.googleConfigured;

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-16">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Settings className="w-7 h-7 text-[#D4AF37]" />
            <span>تنظیمات و راهنمای استودیوی آوا</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            وضعیت اتصال موتورهای صوتی، راهنمای قرار دادن کلید API و تنظیمات پیش‌فرض گوینده.
          </p>
        </div>

        <button
          onClick={onRefreshStatus}
          className="px-4 py-2.5 rounded-xl bg-[#111C38] border border-slate-700 hover:border-[#D4AF37]/50 text-xs font-semibold text-white transition-all flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4 text-[#D4AF37]" />
          <span>بروزرسانی وضعیت سرور</span>
        </button>
      </div>

      {/* SECTION 1: LIVE SERVER STATUS & CONNECTED TTS ENGINES */}
      <section className="space-y-4">
        <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
          <Server className="w-5 h-5 text-[#D4AF37]" />
          <span>۱. کدام سرویس‌های تبدیل متن به گفتار (TTS) متصل هستند؟</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {/* Gemini AI TTS Status Card */}
          <div className={`p-5 rounded-2xl border transition-all ${
            serverStatus.geminiConfigured
              ? 'bg-emerald-950/20 border-emerald-500/40'
              : 'bg-[#111C38] border-slate-800'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-white text-base">Gemini AI TTS</span>
              {serverStatus.geminiConfigured ? (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                  متصل
                </span>
              ) : (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400">
                  بدون کلید
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              گویندگان هوشمند زن و مرد آوا، نسیم، سهراب، رادین و کیان با پشتیبانی از لحن‌های داستانی و فشرده‌سازی MP3.
            </p>
          </div>

          {/* ElevenLabs Status Card */}
          <div className={`p-5 rounded-2xl border transition-all ${
            serverStatus.elevenlabsConfigured
              ? 'bg-emerald-950/20 border-emerald-500/40'
              : 'bg-[#111C38] border-slate-800'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-white text-base">ElevenLabs v2</span>
              {serverStatus.elevenlabsConfigured ? (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                  متصل
                </span>
              ) : (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400">
                  بدون کلید
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              تولید گفتار چندزبانه (v2) با گوینده‌های زن (سارا) و مرد (آرش).
            </p>
          </div>

          {/* OpenAI TTS Card */}
          <div className={`p-5 rounded-2xl border transition-all ${
            serverStatus.openaiConfigured
              ? 'bg-emerald-950/20 border-emerald-500/40'
              : 'bg-[#111C38] border-slate-800'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-white text-base">OpenAI TTS</span>
              {serverStatus.openaiConfigured ? (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                  متصل
                </span>
              ) : (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400">
                  بدون کلید
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              صداهای باکیفیت Nova (زن)، Onyx (مرد) و Shimmer با تلفظ روان فارسی.
            </p>
          </div>

          {/* Google Cloud TTS Card */}
          <div className={`p-5 rounded-2xl border transition-all ${
            serverStatus.googleConfigured
              ? 'bg-emerald-950/20 border-emerald-500/40'
              : 'bg-[#111C38] border-slate-800'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-white text-base">Google Cloud fa-IR</span>
              {serverStatus.googleConfigured ? (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                  متصل
                </span>
              ) : (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400">
                  بدون کلید
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              صدای استاندارد رسمی زن و مرد گوگل به زبان فارسی (Standard-A / B).
            </p>
          </div>

          {/* Browser Native Fallback Card */}
          <div className="p-5 rounded-2xl bg-[#1D2D5A]/80 border border-[#D4AF37]/40">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-white text-base">مرورگر و میکروفون</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] font-bold">
                همیشه فعال
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              ضبط صدای شخصی با تله‌پرامپتر خودکار، حذف سکوت ابتدا/انتها و سنتز گفتار داخلی مرورگر.
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 2: WHERE TO PLACE API KEYS */}
      <section className="space-y-4">
        <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
          <Key className="w-5 h-5 text-[#D4AF37]" />
          <span>۲. کلیدهای API را کجا قرار دهیم؟ (امنیت سمت سرور)</span>
        </h2>

        <div className="p-6 rounded-2xl bg-[#111C38] border border-slate-800 space-y-4">
          <p className="text-sm text-slate-300 leading-relaxed">
            استودیوی «آوا» تمام درخواست‌های تولید صدا را از طریق سرور امن Node.js/Express پردازش می‌کند تا هیچ کلید محرمانه‌ای در کدهای فرانت‌اند (مرورگر کاربران) افشا نشود.
          </p>

          <div className="p-4 rounded-xl bg-[#0B132B] font-mono text-xs text-slate-300 border border-slate-800 overflow-x-auto">
            <p className="text-slate-500 mb-2"># فایل .env یا پنل Secrets در محیط اجرا:</p>
            <p className="text-emerald-400">ELEVENLABS_API_KEY="your_elevenlabs_api_key_here"</p>
            <p className="text-emerald-400">OPENAI_API_KEY="your_openai_api_key_here"</p>
            <p className="text-emerald-400">GOOGLE_TTS_API_KEY="your_google_cloud_tts_key_here"</p>
            <p className="text-amber-400 mt-2"># برای دستیار هوشمند ویرایش متن و تولید گفتار جمینی:</p>
            <p className="text-[#D4AF37]">GEMINI_API_KEY="your_gemini_api_key_here"</p>
          </div>

          <div className="flex items-start gap-3 text-xs text-slate-400 bg-amber-950/30 border border-amber-500/30 p-3.5 rounded-xl">
            <Shield className="w-5 h-5 text-[#D4AF37] shrink-0" />
            <span>
              <strong>نکته:</strong> اگر هیچ‌کدام از کلیدهای بالا تنظیم نشده باشد، برنامه به صورت خودکار از <strong>صدای داخلی مرورگر (Zero-config Fallback)</strong> استفاده می‌کند تا همواره قابل تست و کارآمد باشد.
            </span>
          </div>
        </div>
      </section>

      {/* SECTION 3: HOW TO RUN AND EXPORT */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Run Instructions */}
        <div className="p-6 rounded-2xl bg-[#111C38] border border-slate-800 space-y-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Terminal className="w-5 h-5 text-[#D4AF37]" />
            <span>۳. راهنمای اجرا (How to Run)</span>
          </h3>
          <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc list-inside leading-relaxed">
            <li>دستور <code className="bg-slate-800 px-1.5 py-0.5 rounded text-[#D4AF37]">npm install</code> برای نصب وابستگی‌ها</li>
            <li>دستور <code className="bg-slate-800 px-1.5 py-0.5 rounded text-[#D4AF37]">npm run dev</code> برای اجرای سرور Full-Stack (پورت 3000)</li>
            <li>دستور <code className="bg-slate-800 px-1.5 py-0.5 rounded text-[#D4AF37]">npm run build</code> برای ساخت نسخه تولیدی (Production Bundled)</li>
          </ul>
        </div>

        {/* Export Instructions */}
        <div className="p-6 rounded-2xl bg-[#111C38] border border-slate-800 space-y-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Download className="w-5 h-5 text-[#D4AF37]" />
            <span>۴. راهنمای بکاپ‌گیری و خروجی MP3</span>
          </h3>
          <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc list-inside leading-relaxed">
            <li>در صفحه کتابخانه می‌توانید کل کتابخانه (شامل صداها و تصویر جلد کتاب‌ها) را در یک فایل <code className="bg-slate-800 px-1.5 py-0.5 rounded text-[#D4AF37]">.ava-backup.json</code> ذخیره و بازیابی کنید.</li>
            <li>خروجی‌های حجیم WAV جمینی در مرورگر به فرمت کم‌حجم <strong>MP3</strong> تبدیل می‌شوند و کتاب‌های چندفصلی با ۱.۵ ثانیه مکث قابل ادغام به یک فایل یکپارچه هستند.</li>
          </ul>
        </div>
      </section>

      {/* SECTION 4: FULLY FUNCTIONAL vs CONFIGURATION REQUIRED */}
      <section className="space-y-4">
        <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <span>۵. قابلیت‌های فعال استودیو</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-emerald-950/20 border border-emerald-500/40 space-y-3">
            <h3 className="font-bold text-emerald-300 text-base">بخش‌های کاملاً فعال و آماده استفاده:</h3>
            <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc list-inside leading-relaxed">
              <li>تبدیل خودکار WAV به MP3 کم‌حجم و پردازش خودکار متن‌های طولانی (Chunking)</li>
              <li>فصل‌بندی کتاب‌ها، پخش خودکار فصل بعدی و ادغام کل فصل‌ها در یک فایل MP3</li>
              <li>تنظیم سرعت، لحن خوانش (داستانی، آرام و شبانه، رسمی، شاعرانه) و بازتولید تک‌فصل</li>
              <li>تله‌پرامپتر خودکار و برش سکوت ابتدا/انتها در ضبط با صدای شخصی</li>
              <li>طراحی یا آپلود جلد کتاب و بکاپ‌گیری کامل از کتابخانه</li>
            </ul>
          </div>

          <div className="p-6 rounded-2xl bg-amber-950/20 border border-amber-500/40 space-y-3">
            <h3 className="font-bold text-amber-300 text-base">بخش‌های نیازمند پیکربندی (در صورت تمایل به سرویس‌های جانبی):</h3>
            <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc list-inside leading-relaxed">
              <li>وارد کردن کلید <code>ELEVENLABS_API_KEY</code> برای صدای طبیعی و گرم سارا و آرش</li>
              <li>وارد کردن کلید <code>OPENAI_API_KEY</code> برای گویندگان Nova، Onyx و Shimmer</li>
              <li>وارد کردن کلید <code>GOOGLE_TTS_API_KEY</code> برای گویندگان استاندارد گوگل</li>
              <li>در صورت عدم تنظیم، گویندگان جمینی و صدای مرورگر بی‌وقفه در دسترس هستند.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* SECTION 5: DEFAULT APP SETTINGS */}
      <section className="p-6 rounded-2xl bg-[#111C38] border border-slate-800 space-y-6">
        <h2 className="text-lg font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-4">
          <Sliders className="w-5 h-5 text-[#D4AF37]" />
          <span>تنظیمات پیش‌فرض استودیو</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 block">
              گوینده پیش‌فرض در ساخت کتاب صوتی:
            </label>
            <select
              value={settings.defaultVoiceId}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultVoiceId: e.target.value
                })
              }
              className="w-full px-4 py-3 rounded-xl bg-[#0B132B] border border-slate-700 text-white text-sm"
            >
              {PERSIAN_VOICES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.persianName} ({v.engine})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 block">
              سرعت پیش‌فرض خوانش:
            </label>
            <select
              value={settings.defaultSpeed}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultSpeed: parseFloat(e.target.value)
                })
              }
              className="w-full px-4 py-3 rounded-xl bg-[#0B132B] border border-slate-700 text-white text-sm"
            >
              <option value="0.75">آهسته (0.75x)</option>
              <option value="1.0">طبیعی (1.0x)</option>
              <option value="1.25">کمی سریع (1.25x)</option>
              <option value="1.5">سریع (1.5x)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 block">
              لحن پیش‌فرض گوینده:
            </label>
            <select
              value={settings.defaultTone || 'storytelling'}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultTone: e.target.value as ReadingTone
                })
              }
              className="w-full px-4 py-3 rounded-xl bg-[#0B132B] border border-slate-700 text-white text-sm"
            >
              <option value="storytelling">داستانی (گرم و روایی)</option>
              <option value="calm">آرام و شبانه (ملایم)</option>
              <option value="formal">رسمی (مستند و دقیق)</option>
              <option value="poetic">شاعرانه (لطیف و آهنگین)</option>
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.compressToMp3 !== false}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  compressToMp3: e.target.checked
                })
              }
              className="w-4 h-4 accent-[#D4AF37] rounded cursor-pointer"
            />
            <div>
              <span className="text-sm font-semibold text-white block">
                فشرده‌سازی خودکار خروجی به فرمت MP3 کم‌حجم
              </span>
              <span className="text-xs text-slate-400">
                فایل‌های سنگین WAV جمینی و ضبط شخصی به MP3 ۱۲۸kbps تبدیل می‌شوند تا فضای مرورگر سریع پر نشود.
              </span>
            </div>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoSaveToLibrary !== false}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  autoSaveToLibrary: e.target.checked
                })
              }
              className="w-4 h-4 accent-[#D4AF37] rounded cursor-pointer"
            />
            <span className="text-xs font-medium text-slate-300">
              ذخیره خودکار در کتابخانه پس از ساخت
            </span>
          </label>
        </div>
      </section>
    </div>
  );
};
