/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useMemo } from 'react';
import {
  Library,
  Play,
  Download,
  Trash2,
  Edit3,
  Clock,
  Calendar,
  User,
  Search,
  PlusCircle,
  Check,
  X,
  Volume2,
  HardDrive,
  Upload,
  Layers,
  Loader2,
  BookOpen
} from 'lucide-react';
import { AudiobookProject } from '../types';
import { calculateProjectSizeBytes } from '../services/storageService';

interface UserLibraryProps {
  projects: AudiobookProject[];
  onOpenProject: (project: AudiobookProject) => void;
  onDownloadProject: (project: AudiobookProject) => void;
  onDownloadMergedBook?: (project: AudiobookProject) => Promise<void>;
  onRenameProject: (id: string, newTitle: string) => void;
  onDeleteProject: (id: string) => void;
  onExportBackup: () => Promise<void>;
  onImportBackup: (file: File) => Promise<void>;
  onStartCreate: () => void;
}

const TONE_LABELS: Record<string, string> = {
  storytelling: 'داستانی',
  calm: 'آرام و شبانه',
  formal: 'رسمی',
  poetic: 'شاعرانه'
};

export const UserLibrary: React.FC<UserLibraryProps> = ({
  projects,
  onOpenProject,
  onDownloadProject,
  onDownloadMergedBook,
  onRenameProject,
  onDeleteProject,
  onExportBackup,
  onImportBackup,
  onStartCreate
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitleValue, setEditTitleValue] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [mergingId, setMergingId] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const filteredProjects = projects.filter(
    (item) =>
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.voiceName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalLibraryBytes = useMemo(() => {
    return projects.reduce((sum, p) => sum + calculateProjectSizeBytes(p), 0);
  }, [projects]);

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes <= 0) return '۰ کیلوبایت';
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} کیلوبایت`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`;
  };

  const startEditing = (proj: AudiobookProject, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(proj.id);
    setEditTitleValue(proj.title);
  };

  const saveRename = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (editTitleValue.trim()) {
      onRenameProject(id, editTitleValue.trim());
    }
    setEditingId(null);
  };

  const cancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const handleExportClick = async () => {
    setIsExporting(true);
    try {
      await onExportBackup();
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      await onImportBackup(file);
    } finally {
      setIsImporting(false);
      e.target.value = '';
    }
  };

  const formatTime = (secs: number) => {
    if (!secs || isNaN(secs) || secs <= 0) return '۳۰ ثانیه';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    if (m > 0) {
      return `${m} دقیقه و ${s} ثانیه`;
    }
    return `${s} ثانیه`;
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return new Intl.DateTimeFormat('fa-IR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }).format(date);
    } catch {
      return dateStr || 'امروز';
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-16">
      {/* Hidden Backup Import Input */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json,.ava-backup.json,application/json"
        onChange={handleImportFileChange}
        className="hidden"
      />

      {/* Header section */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Library className="w-7 h-7 text-[#D4AF37]" />
            <span>کتابخانه کتاب‌های صوتی من</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            آرشیو پروژه‌های تبدیل‌شده و ضبط‌شده با امکان پخش فصل‌به‌فصل، دانلود MP3 و بکاپ‌گیری کامل.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {projects.length > 0 && (
            <button
              onClick={handleExportClick}
              disabled={isExporting}
              className="px-4 py-2.5 rounded-xl bg-[#111C38] hover:bg-slate-800 border border-slate-700 hover:border-[#D4AF37]/50 text-slate-200 text-xs font-semibold transition-all flex items-center gap-2 disabled:opacity-50"
              title="دریافت فایل پشتیبان از کل کتابخانه (شامل صوت‌ها و جلد کتاب‌ها)"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
              ) : (
                <Download className="w-4 h-4 text-[#D4AF37]" />
              )}
              <span>بکاپ‌گیری (Export)</span>
            </button>
          )}

          <button
            onClick={() => importInputRef.current?.click()}
            disabled={isImporting}
            className="px-4 py-2.5 rounded-xl bg-[#111C38] hover:bg-slate-800 border border-slate-700 hover:border-emerald-500/50 text-slate-200 text-xs font-semibold transition-all flex items-center gap-2 disabled:opacity-50"
            title="بازیابی کتاب‌ها از فایل بکاپ (.ava-backup.json)"
          >
            {isImporting ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            ) : (
              <Upload className="w-4 h-4 text-emerald-400" />
            )}
            <span>بازیابی بکاپ (Import)</span>
          </button>

          <button
            onClick={onStartCreate}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B38F24] text-[#0B132B] font-bold text-xs sm:text-sm shadow-lg shadow-[#D4AF37]/20 hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
          >
            <PlusCircle className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>ساخت کتاب صوتی جدید</span>
          </button>
        </div>
      </div>

      {/* Storage Stats & Search Bar */}
      {projects.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <input
              id="library-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو در عنوان کتاب، متن یا نام گوینده..."
              className="w-full px-5 py-3.5 pr-12 rounded-2xl bg-[#111C38] border border-slate-700 focus:border-[#D4AF37] text-white text-sm focus:outline-none transition-all placeholder:text-slate-500"
            />
            <Search className="w-5 h-5 text-slate-400 absolute right-4 top-4 pointer-events-none" />
          </div>

          <div className="px-4 py-3 rounded-2xl bg-[#111C38] border border-slate-800 flex items-center gap-2.5 text-xs text-slate-300 shrink-0">
            <HardDrive className="w-4 h-4 text-[#D4AF37]" />
            <span>
              حجم کل ({projects.length} کتاب):{' '}
              <strong className="text-white">{formatBytes(totalLibraryBytes)}</strong>
            </span>
          </div>
        </div>
      )}

      {/* Empty State */}
      {projects.length === 0 ? (
        <div className="p-12 sm:p-16 rounded-3xl bg-[#111C38]/60 border border-slate-800 text-center space-y-6 max-w-xl mx-auto">
          <div className="w-20 h-20 rounded-3xl bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37] mx-auto shadow-inner">
            <Library className="w-10 h-10" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-white">کتابخانه شما هنوز خالی است</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              اولین متن فارسی خود را با هوش مصنوعی یا صدای خودتان به کتاب صوتی تبدیل کنید تا در این بخش ذخیره شود، یا فایل بکاپ قبلی خود را بازیابی نمایید.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={onStartCreate}
              id="empty-library-create-btn"
              className="px-8 py-3.5 rounded-2xl bg-[#D4AF37] text-[#0B132B] font-extrabold text-sm shadow-xl shadow-[#D4AF37]/20 hover:scale-105 transition-all inline-flex items-center gap-2"
            >
              <PlusCircle className="w-5 h-5" />
              <span>ساخت اولین کتاب صوتی</span>
            </button>

            <button
              onClick={() => importInputRef.current?.click()}
              disabled={isImporting}
              className="px-6 py-3.5 rounded-2xl bg-[#111C38] border border-slate-700 hover:border-emerald-500/50 text-slate-200 font-semibold text-sm transition-all inline-flex items-center gap-2"
            >
              <Upload className="w-4 h-4 text-emerald-400" />
              <span>بازیابی بکاپ</span>
            </button>
          </div>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#111C38] border border-slate-800 text-center space-y-3">
          <p className="text-base font-semibold text-white">نتیجه‌ای یافت نشد</p>
          <p className="text-sm text-slate-400">
            هیچ پروژه‌ای با عبارت «{searchQuery}» مطابقت ندارد.
          </p>
        </div>
      ) : (
        /* Projects List Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredProjects.map((proj) => {
            const isEditingThis = editingId === proj.id;
            const isConfirmingDelete = confirmDeleteId === proj.id;
            const chapterCount = proj.chapters?.length || 1;
            const projectBytes = calculateProjectSizeBytes(proj);

            return (
              <div
                key={proj.id}
                onClick={() => onOpenProject(proj)}
                className="group p-5 sm:p-6 rounded-2xl bg-[#111C38] border border-slate-800 hover:border-[#D4AF37]/50 transition-all cursor-pointer hover:shadow-xl hover:shadow-[#D4AF37]/5 flex flex-col justify-between space-y-4"
              >
                {/* Top Row: Cover Thumbnail + Title + Rename */}
                <div className="flex items-start gap-4">
                  {proj.coverImage ? (
                    <img
                      src={proj.coverImage}
                      alt={proj.title}
                      className="w-18 h-24 sm:w-20 sm:h-28 rounded-xl object-cover border border-[#D4AF37]/40 shrink-0 shadow-md"
                    />
                  ) : (
                    <div className="w-18 h-24 sm:w-20 sm:h-28 rounded-xl bg-gradient-to-b from-[#1D2D5A] to-[#0B132B] border border-[#D4AF37]/30 shrink-0 flex flex-col items-center justify-center text-[#D4AF37]">
                      <BookOpen className="w-6 h-6" />
                      <span className="text-[10px] mt-1 text-slate-400">آوا</span>
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      {isEditingThis ? (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1.5 flex-1"
                        >
                          <input
                            type="text"
                            value={editTitleValue}
                            onChange={(e) => setEditTitleValue(e.target.value)}
                            className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0B132B] border border-[#D4AF37] text-white text-sm focus:outline-none"
                            autoFocus
                          />
                          <button
                            onClick={(e) => saveRename(proj.id, e)}
                            className="p-1.5 rounded bg-emerald-700 text-white hover:bg-emerald-600"
                            title="ذخیره عنوان جدید"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={cancelRename}
                            className="p-1.5 rounded bg-rose-700 text-white hover:bg-rose-600"
                            title="انصراف"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-[#D4AF37] transition-colors flex items-center gap-2 flex-1 min-w-0">
                          <Volume2 className="w-4 h-4 text-[#D4AF37] shrink-0" />
                          <span className="truncate">{proj.title}</span>
                        </h3>
                      )}

                      {!isEditingThis && (
                        <button
                          onClick={(e) => startEditing(proj, e)}
                          className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 opacity-80 group-hover:opacity-100 transition-opacity shrink-0"
                          title="تغییر نام پروژه"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Badges for chapters, tone, size */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {chapterCount > 1 && (
                        <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-[#D4AF37]/15 text-[#D4AF37] font-semibold">
                          <Layers className="w-3 h-3" />
                          {chapterCount} فصل
                        </span>
                      )}
                      {proj.tone && TONE_LABELS[proj.tone] && (
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                          لحن {TONE_LABELS[proj.tone]}
                        </span>
                      )}
                      {projectBytes > 0 && (
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#0B132B] text-slate-400">
                          {formatBytes(projectBytes)}
                        </span>
                      )}
                    </div>

                    {/* Snippet preview */}
                    <p className="text-xs sm:text-sm text-slate-400 leading-relaxed line-clamp-2 font-light">
                      {proj.text}
                    </p>
                  </div>
                </div>

                {/* Meta details (Date, Voice, Duration) */}
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 pt-2 border-t border-slate-800">
                  <div className="flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>{proj.voiceName || 'صدای استودیو'}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>~{formatTime(proj.durationSeconds)}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    <span>{formatDate(proj.createdAt)}</span>
                  </div>
                </div>

                {/* Bottom Buttons: Open / Play, Download Audio / Merged Book, Delete */}
                <div className="flex items-center justify-between pt-2 gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenProject(proj);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37] text-[#D4AF37] hover:text-[#0B132B] font-bold text-xs transition-all flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>پخش و جزئیات</span>
                    </button>

                    {chapterCount > 1 && onDownloadMergedBook ? (
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          setMergingId(proj.id);
                          try {
                            await onDownloadMergedBook(proj);
                          } finally {
                            setMergingId(null);
                          }
                        }}
                        disabled={mergingId === proj.id}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition-colors flex items-center gap-1.5 disabled:opacity-50"
                        title="دانلود کل کتاب به صورت یک فایل MP3 یکپارچه"
                      >
                        {mergingId === proj.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                        ) : (
                          <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                        )}
                        <span>MP3 یکپارچه</span>
                      </button>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDownloadProject(proj);
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs transition-colors flex items-center gap-1"
                        title="دانلود فایل صوتی"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>دانلود</span>
                      </button>
                    )}
                  </div>

                  {isConfirmingDelete ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5"
                    >
                      <button
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDeleteProject(proj.id);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                      >
                        حذف
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                      >
                        لغو
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(proj.id);
                      }}
                      className="p-2 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
                      title="حذف پروژه از کتابخانه"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
