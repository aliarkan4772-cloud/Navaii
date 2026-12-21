/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Smartphone, X, Share2, MoreVertical, Copy, Check, WifiOff, ExternalLink } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [isInIframe, setIsInIframe] = useState<boolean>(false);

  useEffect(() => {
    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }
  }, []);

  // Hide completely when already running as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const standaloneUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuideModal(true);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(standaloneUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <>
      <button
        id="pwa-install-btn"
        onClick={handleInstallClick}
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold transition-all shadow-sm"
        title="نصب آوا روی صفحه اصلی موبایل یا دسکتاپ"
      >
        <Smartphone className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">نصب روی گوشی</span>
        <span className="sm:hidden">نصب</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#111C38] border border-[#D4AF37]/40 shadow-2xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37]">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {isIOS ? 'نصب روی آیفون و آیپد' : 'نصب آوا روی گوشی اندروید'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    اجرای تمام‌صفحه با آیکون اختصاصی و پخش آفلاین کتاب‌ها
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInIframe && (
              <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 leading-relaxed space-y-2.5">
                <p>
                  چون الان برنامه را داخل قاب پیش‌نمایش <strong>Google AI Studio</strong> باز کرده‌اید، زدن گزینه نصب از منوی مرورگر صفحه گوگل استودیو را نصب می‌کند. ابتدا با دکمه زیر برنامه را مستقیم در یک تب جدید باز کنید:
                </p>
                <a
                  href={standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>باز کردن مستقیم آوا در تب جدید (برای نصب)</span>
                </a>
              </div>
            )}

            {isIOS ? (
              <ol className="space-y-3 text-sm text-slate-200 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-[#0B132B] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    ۱
                  </span>
                  <span>
                    ابتدا لینک زیر را مستقیم در مرورگر <strong>Safari</strong> باز کنید تا خارج از قاب پیش‌نمایش باشید.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-[#0B132B] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    ۲
                  </span>
                  <span>
                    دکمه اشتراک‌گذاری <Share2 className="w-4 h-4 inline text-[#D4AF37] mx-1" /> را بزنید و گزینه{' '}
                    <strong>Add to Home Screen</strong> را انتخاب کنید.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-slate-200 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-[#0B132B] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    ۱
                  </span>
                  <span>
                    روی دکمه سبز بالا بزنید یا لینک زیر را کپی کرده و در یک تب جدید <strong>Chrome</strong> باز کنید.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#D4AF37] text-[#0B132B] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    ۲
                  </span>
                  <span>
                    در تب جدید، دکمه <strong>«نصب روی گوشی»</strong> یا از منوی سه‌نقطه <MoreVertical className="w-4 h-4 inline text-[#D4AF37]" /> گزینه{' '}
                    <strong>Install app / نصب برنامه</strong> را بزنید.
                  </span>
                </li>
              </ol>
            )}

            <div className="p-3 rounded-xl bg-[#0B132B] border border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-slate-400 truncate dir-ltr">
                {standaloneUrl}
              </span>
              <button
                onClick={handleCopyLink}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>کپی شد</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>کپی لینک</span>
                  </>
                )}
              </button>
            </div>

            <button
              onClick={() => setShowGuideModal(false)}
              className="w-full py-3 rounded-xl bg-[#D4AF37] text-[#0B132B] font-bold text-sm"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600/95 border border-amber-400/50 px-3.5 py-2 text-xs font-bold text-white shadow-xl backdrop-blur-sm">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>حالت آفلاین — کتابخانه ذخیره‌شده در دسترس است</span>
    </div>
  );
};
