export type Language = 'en' | 'fa';

export interface Project {
  slug: string;
  name: string;
  kind: string;
  stack: string;
  status: 'live' | 'active';
  year: string;
  href: string;
  summary: Record<Language, string>;
  detail: Record<Language, string>;
}

export const PROJECTS: Project[] = [
  {
    slug: 'atlas', name: 'ATLAS', kind: 'android-app', stack: 'Kotlin / Jetpack Compose',
    status: 'live', year: '2025', href: 'https://myket.ir/app/ir.atlas.mrambrosia',
    summary: { en: 'Offline-first digital library & multi-format reader', fa: 'کتابخانه‌ی دیجیتال و کتاب‌خوان چندقالب، آفلاین‌محور' },
    detail: {
      en: 'A native Android library for books, documents and audiobooks. Local-first: your library lives on your device, no account needed. Includes a focused writing studio.',
      fa: 'کتابخانه‌ی نیتیو اندروید برای کتاب، سند و کتاب صوتی. لوکال‌محور: کتابخانه روی گوشی خودت می‌ماند، بدون حساب کاربری. همراه با استودیوی نوشتن.',
    },
  },
  {
    slug: 'moodify', name: 'Moodify', kind: 'web-app', stack: 'React / Vite / Cloudflare',
    status: 'live', year: '2025', href: 'https://www.moodifyweb.ir/fa/home',
    summary: { en: 'Bilingual browser toolkit for creative & file tasks', fa: 'مجموعه‌ابزار دوزبانه‌ی مرورگری برای کارهای خلاقانه و فایل' },
    detail: {
      en: 'Small tools that run entirely in the browser: make visual pieces, prepare images and documents, export assets. Persian RTL and English LTR, nothing uploaded.',
      fa: 'ابزارهای کوچکی که کامل داخل مرورگر اجرا می‌شوند: ساخت محتوای بصری، آماده‌سازی عکس و سند، خروجی گرفتن. فارسی راست‌چین و انگلیسی چپ‌چین، بدون آپلود.',
    },
  },
  {
    slug: 'mr-gholak', name: 'Mr Gholak', kind: 'web+android', stack: 'React Native / Expo / Supabase',
    status: 'live', year: '2025', href: 'https://webapp.mrgholak.ir',
    summary: { en: 'Persian-first personal finance, local-first', fa: 'مدیریت مالی فارسی‌محور، لوکال‌محور' },
    detail: {
      en: 'مستر قلک — track income and expenses, plan ahead, see clearly what comes in and goes out. Persian RTL interface, financial data stays local-first.',
      fa: 'مستر قلک — دخل‌وخرج را ثبت کن، برنامه بریز و روشن ببین چه پولی می‌آید و می‌رود. رابط فارسی راست‌چین، داده‌ی مالی لوکال‌محور.',
    },
  },
  {
    slug: 'prymoshop', name: 'PrymoShop', kind: 'telegram-shop', stack: 'Python bot / TypeScript panel',
    status: 'active', year: '2026', href: 'https://t.me/PrymoShopBot',
    summary: { en: 'Telegram online shop: wallet checkout, giveaways, admin panel', fa: 'فروشگاه تلگرامی: پرداخت با کیف پول، قرعه‌کشی، پنل مدیریت' },
    detail: {
      en: 'A running Telegram shop with wallet-only checkout, top-up approval flow, giveaways with Stars refunds, coupons, referrals and a TypeScript admin panel (PrymoControl).',
      fa: 'فروشگاه تلگرامی در حال کار با پرداخت فقط از کیف پول، تأیید شارژ، قرعه‌کشی با بازپرداخت استارز، کوپن، رفرال و پنل مدیریت تایپ‌اسکریپتی (PrymoControl).',
    },
  },
  {
    slug: 'feuille-francaise', name: 'Feuille Française', kind: 'telegram-bot', stack: 'Cloudflare Workers / KV',
    status: 'live', year: '2026', href: 'https://t.me/feuillefrancaise_bot',
    summary: { en: 'French tutor bot: placement test, booking requests, admin panel', fa: 'ربات مدرس فرانسه: تعیین سطح، درخواست وقت، پنل مدیریت' },
    detail: {
      en: 'Built for Paeiz, a French tutor: 12-question placement test (A1–B2), booking-request messages with in-bot admin replies, broadcast and stats panel. Runs free on Cloudflare Workers.',
      fa: 'برای پاییز، مدرس فرانسه: تست تعیین سطح ۱۲ سؤالی (A1 تا B2)، درخواست وقت با پاسخ داخل ربات، پیام همگانی و پنل آمار. رایگان روی Cloudflare Workers.',
    },
  },
];

export const COMMANDS = [
  'help', 'about', 'whoami', 'projects', 'ls', 'cd', 'open', 'cat',
  'skills', 'contact', 'github', 'neofetch', 'lang', 'clear', 'echo',
  'date', 'pwd', 'sudo', 'exit',
] as const;

export interface Parsed { name: string; args: string[]; raw: string }

export function parseCommand(input: string): Parsed {
  const raw = input.trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  return { name: (parts[0] ?? '').toLowerCase(), args: parts.slice(1), raw };
}

export function completeCommand(input: string): string {
  const trimmed = input.trimStart();
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) {
    const matches = COMMANDS.filter(c => c.startsWith(parts[0].toLowerCase()));
    return matches.length === 1 ? matches[0] + ' ' : input;
  }
  const [cmd, partial] = [parts[0].toLowerCase(), parts[parts.length - 1].toLowerCase()];
  if (['open', 'cat', 'cd'].includes(cmd)) {
    const pool = [...PROJECTS.map(p => p.slug), 'projects', '..', '~'];
    const matches = pool.filter(s => s.startsWith(partial));
    if (matches.length === 1) {
      parts[parts.length - 1] = matches[0];
      return parts.join(' ');
    }
  }
  if (cmd === 'lang') {
    const matches = ['fa', 'en'].filter(s => s.startsWith(partial));
    if (matches.length === 1) return 'lang ' + matches[0];
  }
  return input;
}

export function findProject(query: string): Project | undefined {
  const q = query.toLowerCase().replace(/\/$/, '');
  return PROJECTS.find(p => p.slug === q || p.name.toLowerCase() === q)
    ?? PROJECTS.find(p => p.slug.startsWith(q));
}
