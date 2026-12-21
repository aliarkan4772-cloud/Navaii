/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { HomeScreen } from './components/HomeScreen';
import { AudiobookCreator } from './components/AudiobookCreator';
import { AudioResultScreen } from './components/AudioResultScreen';
import { UserLibrary } from './components/UserLibrary';
import { SettingsGuideScreen } from './components/SettingsGuideScreen';
import { ProjectDetailsModal } from './components/ProjectDetailsModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import {
  AudiobookProject,
  AudiobookChapter,
  ReadingTone,
  TTSSettings,
  ServerStatusResponse,
  TTSEngine
} from './types';
import {
  getAllProjects,
  saveAudiobookProject,
  renameProject,
  deleteProject,
  downloadProjectMp3,
  downloadMergedBookMp3,
  calculateProjectSizeBytes,
  exportLibraryBackup,
  exportLibraryAsZip,
  downloadSourceCodeZip,
  importLibraryBackup,
  getTTSSettings,
  saveTTSSettings
} from './services/storageService';
import { fetchServerStatus } from './services/ttsService';

export default function App() {
  const [currentTab, setCurrentTab] = useState<'home' | 'create' | 'library' | 'settings' | 'result'>('home');
  const [projects, setProjects] = useState<AudiobookProject[]>([]);
  const [settings, setSettings] = useState<TTSSettings>(getTTSSettings());
  const [serverStatus, setServerStatus] = useState<ServerStatusResponse>({
    elevenlabsConfigured: false,
    openaiConfigured: false,
    googleConfigured: false,
    geminiConfigured: false,
    defaultEngine: 'browser'
  });

  // Currently active generated or inspected audiobook project
  const [activeProject, setActiveProject] = useState<AudiobookProject | null>(null);
  const [isSavedInLibrary, setIsSavedInLibrary] = useState<boolean>(false);

  // Modal inspection
  const [modalProject, setModalProject] = useState<AudiobookProject | null>(null);

  // Initial text and mode to prepopulate creator when clicked from home samples
  const [initialCreateText, setInitialCreateText] = useState<string>('');
  const [initialCreateMode, setInitialCreateMode] = useState<'tts' | 'record'>('tts');

  // Toast alert messages
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const loadAllProjects = async () => {
    try {
      const all = await getAllProjects();
      setProjects(all);
    } catch (err) {
      console.error('Error loading projects from library:', err);
    }
  };

  const loadServerStatus = async () => {
    const status = await fetchServerStatus();
    setServerStatus(status);
  };

  useEffect(() => {
    loadAllProjects();
    loadServerStatus();
  }, []);

  const handleStartCreate = (sampleText?: string, mode: 'tts' | 'record' = 'tts') => {
    setInitialCreateText(sampleText || '');
    setInitialCreateMode(mode);
    setCurrentTab('create');
  };

  const handleAudiobookCreated = async (projectData: {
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
  }) => {
    const newProject: AudiobookProject = {
      id: `ava_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      title: projectData.title,
      text: projectData.text,
      audioBlob: projectData.audioBlob,
      audioUrl: projectData.audioUrl,
      durationSeconds: projectData.durationSeconds,
      voiceId: projectData.voiceId,
      voiceName: projectData.voiceName,
      gender: projectData.gender,
      engine: projectData.engine,
      speed: projectData.speed,
      pitch: projectData.pitch,
      tone: projectData.tone,
      coverImage: projectData.coverImage,
      chapters: projectData.chapters,
      createdAt: new Date().toISOString()
    };
    newProject.fileSize = calculateProjectSizeBytes(newProject);

    setActiveProject(newProject);

    // Auto-save if enabled
    if (settings.autoSaveToLibrary) {
      try {
        await saveAudiobookProject(newProject);
        setIsSavedInLibrary(true);
        await loadAllProjects();
        showToast('کتاب صوتی شما ساخته و در کتابخانه ذخیره شد.');
      } catch (err) {
        console.error('Auto save failed:', err);
        setIsSavedInLibrary(false);
      }
    } else {
      setIsSavedInLibrary(false);
    }

    setCurrentTab('result');
  };

  const handleSaveToLibrary = async (project: AudiobookProject) => {
    try {
      const toSave = { ...project, fileSize: calculateProjectSizeBytes(project) };
      await saveAudiobookProject(toSave);
      setIsSavedInLibrary(true);
      await loadAllProjects();
      showToast('پروژه با موفقیت به کتابخانه اضافه شد.');
    } catch (err) {
      console.error('Error saving to library:', err);
      showToast('خطا در ذخیره‌سازی پروژه در کتابخانه.');
    }
  };

  const handleUpdateProject = async (updated: AudiobookProject) => {
    try {
      const toSave: AudiobookProject = {
        ...updated,
        fileSize: calculateProjectSizeBytes(updated)
      };
      if (isSavedInLibrary || projects.some((p) => p.id === toSave.id)) {
        await saveAudiobookProject(toSave);
        await loadAllProjects();
      }
      if (activeProject && activeProject.id === toSave.id) {
        setActiveProject(toSave);
      }
      if (modalProject && modalProject.id === toSave.id) {
        setModalProject(toSave);
      }
    } catch (err) {
      console.error('Error updating project:', err);
      showToast('خطا در بروزرسانی پروژه.');
    }
  };

  const handleRenameProject = async (id: string, newTitle: string) => {
    const ok = await renameProject(id, newTitle);
    if (ok) {
      await loadAllProjects();
      if (activeProject && activeProject.id === id) {
        setActiveProject({ ...activeProject, title: newTitle });
      }
      if (modalProject && modalProject.id === id) {
        setModalProject({ ...modalProject, title: newTitle });
      }
      showToast('عنوان پروژه با موفقیت تغییر کرد.');
    }
  };

  const handleDeleteProject = async (id: string) => {
    const ok = await deleteProject(id);
    if (ok) {
      await loadAllProjects();
      if (activeProject && activeProject.id === id) {
        setActiveProject(null);
        setCurrentTab('library');
      }
      if (modalProject && modalProject.id === id) {
        setModalProject(null);
      }
      showToast('پروژه از کتابخانه حذف شد.');
    }
  };

  const handleUpdateSettings = (newSettings: TTSSettings) => {
    setSettings(newSettings);
    saveTTSSettings(newSettings);
    showToast('تنظیمات جدید استودیو ذخیره شد.');
  };

  const handleDownloadProject = (proj: AudiobookProject) => {
    const ok = downloadProjectMp3(proj);
    if (!ok) {
      showToast('برای خروجی مرورگر فایل صوتی قابل دانلود وجود ندارد. از گویندگان جمینی یا ضبط شخصی استفاده کنید.');
    }
  };

  const handleDownloadMergedBook = async (proj: AudiobookProject) => {
    try {
      showToast('در حال ادغام فصل‌ها و آماده‌سازی یک فایل MP3 یکپارچه...');
      const ok = await downloadMergedBookMp3(proj, 1.5);
      if (ok) {
        showToast('کل کتاب صوتی به صورت یک فایل یکپارچه MP3 دانلود شد.');
      } else {
        showToast('فایل صوتی قابل ادغامی برای این کتاب یافت نشد.');
      }
    } catch (err) {
      console.error('Merged MP3 download failed:', err);
      showToast('خطا در ادغام و تبدیل فصل‌ها به MP3.');
    }
  };

  const handleExportBackup = async () => {
    try {
      const count = await exportLibraryBackup();
      showToast(`بکاپ کامل کتابخانه (${count} کتاب) دانلود شد.`);
    } catch (err) {
      console.error('Export backup failed:', err);
      showToast('خطا در تهیه فایل پشتیبان کتابخانه.');
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const count = await importLibraryBackup(file);
      await loadAllProjects();
      showToast(`${count} کتاب صوتی با موفقیت از فایل بکاپ بازیابی شد.`);
    } catch (err: any) {
      console.error('Import backup failed:', err);
      showToast(err?.message || 'خطا در بازیابی فایل بکاپ.');
    }
  };

  const handleDownloadLibraryZip = async () => {
    try {
      showToast('در حال بسته‌بندی فایل‌های MP3 و جلد کتاب‌ها در یک فایل ZIP...');
      const count = await exportLibraryAsZip();
      showToast(`فایل ZIP کتابخانه (${count} کتاب صوتی) آماده دانلود شد.`);
    } catch (err: any) {
      showToast(err?.message || 'خطا در ساخت فایل ZIP کتابخانه.');
    }
  };

  const handleDownloadSourceZip = async () => {
    try {
      showToast('در حال آماده‌سازی فایل ZIP سورس‌کد اپلیکیشن...');
      await downloadSourceCodeZip();
      showToast('فایل ZIP سورس‌کد پروژه آوا دانلود شد.');
    } catch (err: any) {
      showToast(err?.message || 'خطا در دانلود فایل ZIP سورس‌کد.');
    }
  };

  return (
    <div className="min-h-screen bg-[#0B132B] text-slate-100 flex flex-col font-['Vazirmatn',sans-serif] selection:bg-[#D4AF37]/30 selection:text-white">
      {/* Top Navigation */}
      <Navbar
        currentTab={currentTab === 'result' ? 'create' : currentTab}
        onSelectTab={(tab) => {
          if (tab === 'create') {
            setInitialCreateText('');
            setInitialCreateMode('tts');
          }
          setCurrentTab(tab);
        }}
        serverStatus={serverStatus}
        projectsCount={projects.length}
        onDownloadLibraryZip={handleDownloadLibraryZip}
        onDownloadSourceZip={handleDownloadSourceZip}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {currentTab === 'home' && (
          <HomeScreen
            onStartCreate={handleStartCreate}
            onOpenLibrary={() => setCurrentTab('library')}
            projectsCount={projects.length}
          />
        )}

        {currentTab === 'create' && (
          <AudiobookCreator
            initialText={initialCreateText}
            initialMode={initialCreateMode}
            settings={settings}
            serverStatus={serverStatus}
            onAudiobookCreated={handleAudiobookCreated}
            onOpenSettings={() => setCurrentTab('settings')}
          />
        )}

        {currentTab === 'result' && activeProject && (
          <AudioResultScreen
            project={activeProject}
            onDownloadMp3={handleDownloadProject}
            onDownloadMergedBook={handleDownloadMergedBook}
            onSaveToLibrary={handleSaveToLibrary}
            onUpdateProject={handleUpdateProject}
            onNotify={showToast}
            onCreateAnother={() => {
              setInitialCreateText('');
              setCurrentTab('create');
            }}
            isSavedInLibrary={isSavedInLibrary}
          />
        )}

        {currentTab === 'library' && (
          <UserLibrary
            projects={projects}
            onOpenProject={(proj) => setModalProject(proj)}
            onDownloadProject={handleDownloadProject}
            onDownloadMergedBook={handleDownloadMergedBook}
            onRenameProject={handleRenameProject}
            onDeleteProject={handleDeleteProject}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onStartCreate={() => {
              setInitialCreateText('');
              setCurrentTab('create');
            }}
          />
        )}

        {currentTab === 'settings' && (
          <SettingsGuideScreen
            serverStatus={serverStatus}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onRefreshStatus={loadServerStatus}
          />
        )}
      </main>

      {/* Project Details Modal */}
      <ProjectDetailsModal
        project={modalProject}
        onClose={() => setModalProject(null)}
        onDownloadMp3={handleDownloadProject}
        onDownloadMergedBook={handleDownloadMergedBook}
        onUpdateProject={handleUpdateProject}
        onNotify={showToast}
        onRename={handleRenameProject}
        onDelete={handleDeleteProject}
      />

      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-6 left-6 z-50 bg-[#1A284D] border border-[#D4AF37]/50 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-fade-in">
          <span className="w-2 h-2 rounded-full bg-[#D4AF37]" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Offline Status Indicator */}
      <OfflineIndicator />

      {/* Minimal Footer */}
      <footer className="border-t border-slate-800/80 bg-[#0B132B] py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>آوا (Ava) — استودیوی تخصصی تبدیل متن فارسی به کتاب صوتی با هوش مصنوعی</span>
          <span className="text-slate-400">طراحی شده با استانداردهای وب راست‌به‌چپ (RTL) و امنیت سمت سرور</span>
        </div>
      </footer>
    </div>
  );
}

