/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CoverThemeId = 'royal-gold' | 'emerald-classic' | 'midnight-poetry' | 'crimson-literary';

export const COVER_THEMES: {
  id: CoverThemeId;
  label: string;
  bgTop: string;
  bgBottom: string;
  accent: string;
  text: string;
}[] = [
  {
    id: 'royal-gold',
    label: 'سرمه‌ای و طلایی',
    bgTop: '#0B132B',
    bgBottom: '#1C2541',
    accent: '#D4AF37',
    text: '#F8FAFC'
  },
  {
    id: 'emerald-classic',
    label: 'زمرد ادبی',
    bgTop: '#062C22',
    bgBottom: '#0F4C3A',
    accent: '#E2C06B',
    text: '#F0FDF4'
  },
  {
    id: 'midnight-poetry',
    label: 'لاجوردی شاعرانه',
    bgTop: '#141133',
    bgBottom: '#2A225A',
    accent: '#F5C469',
    text: '#F5F3FF'
  },
  {
    id: 'crimson-literary',
    label: 'زرشکی کلاسیک',
    bgTop: '#2E0A16',
    bgBottom: '#54162B',
    accent: '#E8C476',
    text: '#FFF1F2'
  }
];

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['کتاب صوتی آوا'];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 4);
}

/**
 * Generate an artistic 480x640 Persian audiobook cover Data URL using HTML5 Canvas.
 */
export function generatePersianBookCover(options: {
  title: string;
  narrator?: string;
  themeId?: CoverThemeId;
}): string {
  const theme =
    COVER_THEMES.find((t) => t.id === options.themeId) || COVER_THEMES[0];

  const width = 480;
  const height = 640;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle radial glow behind title
  const glow = ctx.createRadialGradient(
    width / 2,
    height * 0.4,
    20,
    width / 2,
    height * 0.4,
    260
  );
  glow.addColorStop(0, `${theme.accent}33`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Ornamental outer & inner frame
  ctx.strokeStyle = `${theme.accent}AA`;
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  ctx.strokeStyle = `${theme.accent}44`;
  ctx.lineWidth = 1;
  ctx.strokeRect(34, 34, width - 68, height - 68);

  // Decorative Persian diamond motif at top
  const cx = width / 2;
  ctx.save();
  ctx.translate(cx, 92);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(-14, -14, 28, 28);
  ctx.fillStyle = `${theme.accent}44`;
  ctx.fillRect(-7, -7, 14, 14);
  ctx.restore();

  // Horizontal divider lines beside motif
  ctx.strokeStyle = `${theme.accent}66`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(64, 92);
  ctx.lineTo(cx - 34, 92);
  ctx.moveTo(cx + 34, 92);
  ctx.lineTo(width - 64, 92);
  ctx.stroke();

  // Book Title (RTL Vazirmatn)
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.text;
  ctx.font = '700 34px Vazirmatn, sans-serif';

  const lines = wrapTextLines(ctx, options.title || 'کتاب صوتی آوا', width - 104);
  const lineHeight = 52;
  const startY = height * 0.42 - ((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, idx) => {
    ctx.fillText(line, cx, startY + idx * lineHeight);
  });

  // Gold accent bar below title
  const barY = startY + lines.length * lineHeight + 16;
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 50, barY);
  ctx.lineTo(cx + 50, barY);
  ctx.stroke();

  // Narrator subtitle
  if (options.narrator) {
    ctx.fillStyle = theme.accent;
    ctx.font = '500 18px Vazirmatn, sans-serif';
    ctx.fillText(`با صدای ${options.narrator}`, cx, barY + 42, width - 96);
  }

  // Footer studio mark
  ctx.fillStyle = `${theme.text}99`;
  ctx.font = '400 14px Vazirmatn, sans-serif';
  ctx.fillText('استودیوی کتاب صوتی آوا', cx, height - 56);

  return canvas.toDataURL('image/jpeg', 0.88);
}

/**
 * Resize and crop an uploaded cover image file cleanly to 480x640 JPEG data URL.
 */
export function processUploadedCoverImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن فایل تصویر ناموفق بود.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('فرمت تصویر نامعتبر است.'));
      img.onload = () => {
        const targetW = 480;
        const targetH = 640;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('خطا در پردازش تصویر.'));
          return;
        }

        const targetRatio = targetW / targetH;
        const srcRatio = img.width / img.height;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (srcRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }

        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
