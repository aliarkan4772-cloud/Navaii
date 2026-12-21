/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { VoiceOption } from '../types';

export const PERSIAN_VOICES: VoiceOption[] = [
  // --- Gemini AI TTS (Built-in Server Key) ---
  {
    id: 'Kore',
    name: 'Kore (Gemini AI)',
    persianName: 'آوا (Kore) — صدای زن گرم و داستان‌گو (Gemini AI)',
    gender: 'female',
    engine: 'gemini',
    description: 'گوینده پیش‌فرض استودیوی آوا با لحنی گرم، طبیعی و آماده تولید فایل صوتی بدون نیاز به کلید اضافی',
    sampleText: 'در دل شب‌های آرام، صدای کلمات مانند نسیمی لطیف بر جان می‌نشیند و قصه‌های کهن را زنده می‌کند.'
  },
  {
    id: 'Zephyr',
    name: 'Zephyr (Gemini AI)',
    persianName: 'نسیم (Zephyr) — صدای زن لطیف و شاعرانه (Gemini AI)',
    gender: 'female',
    engine: 'gemini',
    description: 'صدای زنانه روشن و آرامش‌بخش، ایده‌آل برای شعر، متون ادبی و روایت‌های احساسی',
    sampleText: 'زندگی رسم خوشایندی است؛ بال و پری دارد به وسعت رویا و آهنگ لطیف کلمات.'
  },
  {
    id: 'Charon',
    name: 'Charon (Gemini AI)',
    persianName: 'سهراب (Charon) — صدای مرد عمیق و باصلابت (Gemini AI)',
    gender: 'male',
    engine: 'gemini',
    description: 'صدای مردانه عمیق و متین، مناسب برای رمان‌های بلند، تاریخ، فلسفه و کتاب‌های مرجع',
    sampleText: 'تاریخ انسان، کتابی است نوشته با قلم اراده و رنگ‌آمیزی‌شده با رویاهای بی‌مانند.'
  },
  {
    id: 'Puck',
    name: 'Puck (Gemini AI)',
    persianName: 'رادین (Puck) — صدای مرد پرانرژی و روان (Gemini AI)',
    gender: 'male',
    engine: 'gemini',
    description: 'صدای مردانه شاداب و صمیمی برای پادکست، مقالات آموزشی و کتاب‌های توسعه فردی',
    sampleText: 'هر سفری با یک قدم کوچک آغاز می‌شود، و هر کتابی با یک واژه ساده شکل می‌گیرد.'
  },
  {
    id: 'Fenrir',
    name: 'Fenrir (Gemini AI)',
    persianName: 'کیان (Fenrir) — صدای مرد گیرا و مستندگو (Gemini AI)',
    gender: 'male',
    engine: 'gemini',
    description: 'صدای مردانه استودیویی و جدی برای مستندها، داستان‌های معمایی و نریشن حرفه‌ای',
    sampleText: 'باران به آرامی بر شیشه‌های پنجره می‌کوبید و چراغ مطالعه، صفحات کتاب قدیمی را روشن می‌کرد.'
  },

  // --- ElevenLabs Multilingual v2 ---
  {
    id: 'EXAVITQu4vr4xnSDxMaL',
    name: 'Sarah (ElevenLabs)',
    persianName: 'سارا — صدای زن طبیعی (ElevenLabs)',
    gender: 'female',
    engine: 'elevenlabs',
    description: 'صدای زنانه گرم، شیوا و مناسب برای رمان، داستان‌های ادبی و نریشن رسمی',
    sampleText: 'در دل شب‌های آرام، صدای کلمات مانند نسیمی لطیف بر جان می‌نشیند و قصه‌های کهن را زنده می‌کند.'
  },
  {
    id: 'ErXwobaYiN019PkySvjV',
    name: 'Arash / Antoni (ElevenLabs)',
    persianName: 'آرش — صدای مرد باصلابت (ElevenLabs)',
    gender: 'male',
    engine: 'elevenlabs',
    description: 'صدای مردانه عمیق، متین و مناسب برای کتاب‌های تاریخی، فلسفی و پادکست',
    sampleText: 'تاریخ انسان، کتابی است نوشته با قلم اراده و رنگ‌آمیزی‌شده با رویاهای بی‌مانند.'
  },

  // --- OpenAI TTS ---
  {
    id: 'nova',
    name: 'Nova (OpenAI HD)',
    persianName: 'نوا — صدای زنانه روشن و گویا (OpenAI)',
    gender: 'female',
    engine: 'openai',
    description: 'صدای شاداب و بسیار طبیعی برای خوانش متون عمومی و آموزشی با تلفظ دقیق فارسی',
    sampleText: 'سلام! به استودیوی آوا خوش آمدید. ما کلمات شما را به کتاب‌های صوتی جذاب تبدیل می‌کنیم.'
  },
  {
    id: 'onyx',
    name: 'Onyx (OpenAI HD)',
    persianName: 'دانیال — صدای مردانه بم و گیرا (OpenAI)',
    gender: 'male',
    engine: 'openai',
    description: 'صدای مردانه استودیویی با لحنی جدی و پرکشش برای روایت داستان‌های بلند',
    sampleText: 'هر سفری با یک قدم کوچک آغاز می‌شود، و هر کتابی با یک واژه ساده شکل می‌گیرد.'
  },
  {
    id: 'shimmer',
    name: 'Shimmer (OpenAI)',
    persianName: 'شیدا — صدای زنانه آرامش‌بخش (OpenAI)',
    gender: 'female',
    engine: 'openai',
    description: 'صدای زنانه ملایم و صمیمی، ایده‌آل برای متون روانشناسی و شعر معاصر',
    sampleText: 'گاهی سکوت، زیباترین موسیقی جهان است؛ اما کلمات مهربان، دل‌ها را به هم نزدیک می‌کنند.'
  },
  {
    id: 'echo',
    name: 'Echo (OpenAI)',
    persianName: 'کاوه — صدای مردانه کلاسیک (OpenAI)',
    gender: 'male',
    engine: 'openai',
    description: 'صدای مردانه متوازن برای انواع متون ادبی و علمی',
    sampleText: 'دانش، روشنایی مسیری است که به سوی آینده‌ای روشن‌تر گام برمی‌داریم.'
  },

  // --- Google Cloud TTS ---
  {
    id: 'fa-IR-Standard-A',
    name: 'Google Standard A',
    persianName: 'مریم — صدای زنانه رسمی (Google Cloud)',
    gender: 'female',
    engine: 'google',
    description: 'صدای رسمی استاندارد گوگل به زبان فارسی برای خوانش سریع و دقیق',
    sampleText: 'این یک نمونه صدا از سرویس ابری گوگل است که متن فارسی را با سرعت و وضوح بالا می‌خواند.'
  },
  {
    id: 'fa-IR-Standard-B',
    name: 'Google Standard B',
    persianName: 'امیر — صدای مردانه رسمی (Google Cloud)',
    gender: 'male',
    engine: 'google',
    description: 'صدای رسمی مردانه برای اخبار، گزارش‌ها و کتاب‌های مرجع',
    sampleText: 'کتابخانه آوا بستری امن و پایدار برای نگهداری و شنیدن آثار صوتی شماست.'
  },

  // --- Browser Native SpeechSynthesis (Zero-config Fallback) ---
  {
    id: 'browser-fa-female',
    name: 'Persian Female (Browser Native)',
    persianName: 'صدای زنانه مرورگر (بدون نیاز به کلید API)',
    gender: 'female',
    engine: 'browser',
    description: 'سنتز گفتار داخلی دستگاه شما، بدون نیاز به اینترنت یا کلید API سرور',
    sampleText: 'این صدا مستقیماً توسط مرورگر شما تولید می‌شود و برای تست فوری استودیوی آوا آماده است.'
  },
  {
    id: 'browser-fa-male',
    name: 'Persian Male (Browser Native)',
    persianName: 'صدای مردانه مرورگر (بدون نیاز به کلید API)',
    gender: 'male',
    engine: 'browser',
    description: 'صدای مردانه سیستم داخلی، سریع و بدون تأخیر سرور',
    sampleText: 'شما می‌توانید پس از تست با صدای مرورگر، کلید API خود را برای صدای استودیویی اضافه کنید.'
  }
];

export const PERSIAN_SAMPLE_TEXTS = [
  {
    title: 'حکایت سعدی (گلستان)',
    category: 'ادبیات کهن',
    text: 'دو تن رنج بیهوده بردند و سعی بی‌فایده کردند: یکی آن که اندوخت و نخورد، و دیگر آن که آموخت و نکرد. علم چندان که بیشتر خوانی، چون عمل در تو نیست نادانی. نه محقق بود نه دانشمند، چارپایی بر او کتابی چند.'
  },
  {
    title: 'شعر معاصر (سهراب سپهری)',
    category: 'شعر و احساس',
    text: 'زندگی رسم خوشایندی است. زندگی بال و پری دارد با وسعت مرگ، پرشی دارد اندازه عشق. زندگی چیزی نیست که لب طاقچه عادت از یاد من و تو برود. زندگی، هندسه ساده و یکسان نفس‌هاست.'
  },
  {
    title: 'مقدمه کتاب روانشناسی',
    category: 'آموزشی و توسعه فردی',
    text: 'بزرگ‌ترین دگرگونی در زندگی انسان زمانی رخ می‌دهد که شجاعت روبرو شدن با افکار درونی خود را پیدا کند. ذهن ما مانند باغی است که اگر گل‌های امید در آن نکاریم، علف‌های هرزِ تردید جای آن را خواهند گرفت.'
  },
  {
    title: 'رمان کوتاه (داستان شب)',
    category: 'داستان و رمان',
    text: 'باران به آرامی بر شیشه‌های پنجره می‌کوبید. در گوشه اتاق، چراغ مطالعه طلایی‌رنگ روشن بود و صفحات کتابی قدیمی را روشن می‌کرد. او نفس عمیقی کشید و فهمید که سفر تازه‌ای در پیش دارد.'
  }
];
