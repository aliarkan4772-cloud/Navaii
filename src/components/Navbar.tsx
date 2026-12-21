/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Headphones,
  Library,
  PlusCircle,
  Settings,
  Home,
  CheckCircle2,
  AlertCircle,
  FileArchive,
  Code2,
  ChevronDown,
  Loader2
} from 'lucide-react';
import { ServerStatusResponse } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  currentTab: 'home' | 'create' | 'library' | 'settings';
  onSelectTab: (tab: 'home' | 'create' | 'library' | 'settings') => void;
  serverStatus: ServerStatusResponse;
  projectsCount: number;
  onDownloadLibraryZip: () => Promise<void>;
  onDownloadSourceZip: () => Promise<void>;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  serverStatus,
  projectsCount,
  onDownloadLibraryZip,
  onDownloadSourceZip
}) => {
  const [zipMenuOpen, setZipMenuOpen] = useState<boolean>(false);
  const [downloadingType, setDownloadingType] = useState<'library' | 'source' | null>(null);
  const zipMenuRef = useRef<HTMLDivElement | null>(null);

  const isAnyKeyConfigured =
    serverStatus.geminiConfigured ||
    serverStatus.elevenlabsConfigured ||
    serverStatus.openaiConfigured ||
    serverStatus.googleConfigured;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (zipMenuRef.current && !zipMenuRef.current.contains(e.target as Node)) {
        setZipMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZipMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleLibraryZip = async () => {
    setDownloadingType('library');
    try {
      await onDownloadLibraryZip();
    } finally {
      setDownloadingType(null);
      setZipMenuOpen(false);
    }
  };

  const handleSourceZip = async () => {
    setDownloadingType('source');
    try {
      await onDownloadSourceZip();
    } finally {
      setDownloadingType(null);
      setZipMenuOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-[#0B132B]/90 backdrop-blur-md border-b border-[#D4AF37]/20 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-2">
        {/* Brand & Logo */}
        <div
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-3 cursor-pointer group shrink-0"
        >
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-[#D4AF37] to-[#B38F24] flex items-center justify-center shadow-md shadow-[#D4AF37]/20 group-hover:scale-105 transition-transform">
            <Headphones className="w-6 h-6 text-[#0B132B]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white group-hover:text-[#D4AF37] transition-colors">
                آوا
              </h1>
              <span className="hidden sm:inline-block text-xs px-2 py-0.5 rounded-full bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 font-medium">
                استودیو صوتی
              </span>
            </div>
            <p className="hidden sm:block text-xs text-slate-400 font-light">
              تولید کتاب صوتی فارسی با هوش مصنوعی
            </p>
          </div>
        </div>

        {/* Desktop Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1 bg-[#111C38] p-1.5 rounded-2xl border border-slate-800">
          <button
            onClick={() => onSelectTab('home')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              currentTab === 'home'
                ? 'bg-[#D4AF37] text-[#0B132B] shadow-sm font-semibold'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>خانه</span>
          </button>

          <button
            onClick={() => onSelectTab('create')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              currentTab === 'create'
                ? 'bg-[#D4AF37] text-[#0B132B] shadow-sm font-semibold'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>ساخت کتاب صوتی</span>
          </button>

          <button
            onClick={() => onSelectTab('library')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all relative ${
              currentTab === 'library'
                ? 'bg-[#D4AF37] text-[#0B132B] shadow-sm font-semibold'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Library className="w-4 h-4" />
            <span>کتابخانه من</span>
            {projectsCount > 0 && (
              <span
                className={`min-w-5 h-5 px-1.5 rounded-full text-xs flex items-center justify-center font-bold ${
                  currentTab === 'library'
                    ? 'bg-[#0B132B] text-[#D4AF37]'
                    : 'bg-[#D4AF37] text-[#0B132B]'
                }`}
              >
                {projectsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => onSelectTab('settings')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              currentTab === 'settings'
                ? 'bg-[#D4AF37] text-[#0B132B] shadow-sm font-semibold'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>تنظیمات و راهنما</span>
          </button>
        </nav>

        {/* Top-Right Actions: Install PWA + ZIP Download Dropdown + Status Badge */}
        <div className="flex items-center gap-2 sm:gap-3">
          <PWAInstallButton />

          {/* ZIP Download Button & Dropdown */}
          <div className="relative" ref={zipMenuRef}>
            <button
              id="navbar-zip-btn"
              onClick={() => setZipMenuOpen((prev) => !prev)}
              disabled={downloadingType !== null}
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-bold transition-all shadow-sm disabled:opacity-60"
              title="دانلود فایل ZIP کتاب‌ها یا سورس‌پروژه"
            >
              {downloadingType !== null ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileArchive className="w-4 h-4" />
              )}
              <span>دانلود ZIP</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${zipMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {zipMenuOpen && (
              <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-[#111C38] border border-[#D4AF37]/40 shadow-2xl p-2 space-y-1.5 z-50">
                <button
                  id="download-library-zip-option"
                  onClick={handleLibraryZip}
                  disabled={downloadingType !== null}
                  className="w-full p-3 rounded-xl hover:bg-[#1D2D5A] text-right transition-colors flex items-start gap-3 disabled:opacity-50"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37] shrink-0">
                    <FileArchive className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white flex items-center justify-between gap-2">
                      <span>کل کتابخانه صوتی (ZIP)</span>
                      {projectsCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#D4AF37] text-[#0B132B] text-[10px]">
                          {projectsCount}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      فایل‌های MP3، جلد کتاب‌ها و متن‌ها در یک فایل زیپ
                    </p>
                  </div>
                </button>

                <button
                  id="download-source-zip-option"
                  onClick={handleSourceZip}
                  disabled={downloadingType !== null}
                  className="w-full p-3 rounded-xl hover:bg-[#1D2D5A] text-right transition-colors flex items-start gap-3 disabled:opacity-50 border-t border-slate-800/80"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-400 shrink-0">
                    <Code2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-bold text-white block">
                      سورس‌کد اپلیکیشن (ZIP)
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      دریافت کامل سورس پروژه آوا برای اجرا یا توسعه
                    </p>
                  </div>
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => onSelectTab('settings')}
            className={`hidden lg:flex items-center gap-2 px-3 py-2 rounded-xl text-xs border transition-colors ${
              isAnyKeyConfigured
                ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300 hover:bg-emerald-900/40'
                : 'bg-amber-950/40 border-amber-500/30 text-amber-300 hover:bg-amber-900/40'
            }`}
            title="وضعیت اتصال موتورهای تولید صدا"
          >
            {isAnyKeyConfigured ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span>
              {isAnyKeyConfigured ? 'موتور صوتی متصل' : 'حالت آزمایشی (بدون کلید)'}
            </span>
          </button>

          {/* Mobile quick CTA */}
          <button
            onClick={() => onSelectTab('create')}
            className="md:hidden flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#D4AF37] text-[#0B132B] text-xs font-bold shadow-md shadow-[#D4AF37]/20"
          >
            <PlusCircle className="w-4 h-4" />
            <span>ساخت</span>
          </button>
        </div>
      </div>

      {/* Mobile Bottom Bar for Navigation */}
      <div className="md:hidden flex items-center justify-around bg-[#111C38] border-t border-slate-800 py-2 px-2">
        <button
          onClick={() => onSelectTab('home')}
          className={`flex flex-col items-center gap-1 px-3 py-1 rounded-lg text-xs ${
            currentTab === 'home' ? 'text-[#D4AF37] font-bold' : 'text-slate-400'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>خانه</span>
        </button>

        <button
          onClick={() => onSelectTab('create')}
          className={`flex flex-col items-center gap-1 px-3 py-1 rounded-lg text-xs ${
            currentTab === 'create' ? 'text-[#D4AF37] font-bold' : 'text-slate-400'
          }`}
        >
          <PlusCircle className="w-5 h-5" />
          <span>ساخت صوتی</span>
        </button>

        <button
          onClick={() => onSelectTab('library')}
          className={`flex flex-col items-center gap-1 px-3 py-1 rounded-lg text-xs relative ${
            currentTab === 'library' ? 'text-[#D4AF37] font-bold' : 'text-slate-400'
          }`}
        >
          <Library className="w-5 h-5" />
          <span>کتابخانه</span>
        </button>

        <button
          onClick={() => onSelectTab('settings')}
          className={`flex flex-col items-center gap-1 px-3 py-1 rounded-lg text-xs ${
            currentTab === 'settings' ? 'text-[#D4AF37] font-bold' : 'text-slate-400'
          }`}
        >
          <Settings className="w-5 h-5" />
          <span>تنظیمات</span>
        </button>
      </div>
    </header>
  );
};
