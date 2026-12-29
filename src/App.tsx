import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { PROJECTS, completeCommand, findProject, parseCommand, type Language, type Project } from './terminal';

interface Line { id: number; cmd?: string; cwd?: string; out?: ReactNode }
interface GhData {
  profile: { username: string; url: string; followers: number; publicRepositories: number };
  stats: { total: number; commits: number; pullRequests: number; issues: number };
  languages: Array<{ name: string; color: string; percentage: number }>;
}

const BOOT = [
  'mrambrosia.ir — tty1',
  '[ ok ] mounting /home/amir',
  '[ ok ] loading projects ......... 5 found',
  '[ ok ] fa/en locale ............. ready',
  '[ ok ] no gradients, no rounded corners',
];

const T = {
  en: {
    tagline: 'amir — computer engineering student, frontend developer.',
    tagline2: 'I build small products and Telegram bots. Type `help` or tap a command.',
    help: 'available commands',
    notFound: (c: string) => `command not found: ${c} — try \`help\``,
    opened: (n: string) => `opening ${n} …`,
    noProject: (q: string) => `no such project: ${q} — try \`ls\``,
    langSet: 'language set to English',
    sudo: 'permission granted. amir has been notified. (nice try — see `contact`)',
    exit: 'there is no exit. only `projects`.',
    contactHead: '# ~/.config/contact',
    skillsHead: '# installed packages',
    about: [
      'amir (امیر) — MrAmbrosia.',
      'Computer Engineering student in Iran. Frontend-focused:',
      'JavaScript/TypeScript, React, React Native; Python and Kotlin',
      'when the product needs it. Persian RTL + English LTR by default.',
      'Rule: lightweight, sharp, no overengineering.',
    ],
  },
  fa: {
    tagline: 'امیر — دانشجوی مهندسی کامپیوتر، توسعه‌دهنده‌ی فرانت‌اند.',
    tagline2: 'محصول‌های کوچک و ربات تلگرام می‌سازم. `help` بزن یا روی یک کامند کلیک کن.',
    help: 'کامندهای موجود',
    notFound: (c: string) => `کامند پیدا نشد: ${c} — \`help\` رو بزن`,
    opened: (n: string) => `در حال باز کردن ${n} …`,
    noProject: (q: string) => `چنین پروژه‌ای نیست: ${q} — \`ls\` رو بزن`,
    langSet: 'زبان شد فارسی',
    sudo: 'دسترسی داده شد. به امیر خبر رسید. (تلاش خوبی بود — `contact` رو ببین)',
    exit: 'خروجی در کار نیست. فقط `projects`.',
    contactHead: '# ~/.config/contact',
    skillsHead: '# پکیج‌های نصب‌شده',
    about: [
      'امیر — MrAmbrosia.',
      'دانشجوی مهندسی کامپیوتر در ایران. تمرکز روی فرانت‌اند:',
      'JavaScript/TypeScript و React و React Native؛ پایتون و کاتلین',
      'وقتی محصول لازم داشته باشد. فارسی راست‌چین و انگلیسی چپ‌چین، پیش‌فرض.',
      'قانون: سبک، تیز، بدون اور‌انجینیرینگ.',
    ],
  },
} as const;

const HELP: Array<[string, string, string]> = [
  ['help', 'this list', 'همین لیست'],
  ['whoami / about', 'who is amir', 'امیر کیه'],
  ['projects / ls', 'list projects', 'لیست پروژه‌ها'],
  ['open <project>', 'open a project', 'باز کردن پروژه'],
  ['cat <project>', 'project details', 'جزئیات پروژه'],
  ['skills', 'installed packages', 'مهارت‌ها'],
  ['github / neofetch', 'github stats', 'آمار گیت‌هاب'],
  ['contact', 'how to reach me', 'راه‌های تماس'],
  ['lang fa|en', 'switch language', 'تغییر زبان'],
  ['clear', 'clear terminal', 'پاک کردن ترمینال'],
];

let nextId = 1;

export default function App() {
  const [lang, setLang] = useState<Language>(() => (localStorage.getItem('ambrosia-lang') as Language) || 'fa');
  const [booted, setBooted] = useState(false);
  const [bootLines, setBootLines] = useState<string[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState('');
  const [cwd, setCwd] = useState('~');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [gh, setGh] = useState<GhData | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const t = T[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = 'ltr'; // terminal chrome stays LTR; Persian output blocks are RTL
    localStorage.setItem('ambrosia-lang', lang);
  }, [lang]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { setBootLines(BOOT); setBooted(true); return; }
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      setBootLines(BOOT.slice(0, i));
      if (i >= BOOT.length) { clearInterval(timer); setTimeout(() => setBooted(true), 180); }
    }, 140);
    const skip = () => { clearInterval(timer); setBootLines(BOOT); setBooted(true); };
    window.addEventListener('keydown', skip, { once: true });
    window.addEventListener('pointerdown', skip, { once: true });
    return () => { clearInterval(timer); window.removeEventListener('keydown', skip); window.removeEventListener('pointerdown', skip); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/github', { signal: controller.signal })
      .then(r => (r.ok ? (r.json() as Promise<GhData>) : Promise.reject(new Error('gh'))))
      .then(setGh)
      .catch(() => { /* silently hide github block */ });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [lines, bootLines, booted]);

  const push = useCallback((cmd: string, out: ReactNode, atCwd = cwd) => {
    setLines(prev => [...prev, { id: nextId++, cmd, cwd: atCwd, out }]);
  }, [cwd]);

  const fa = (node: ReactNode) => lang === 'fa'
    ? <div dir="rtl" lang="fa" className="fa-block">{node}</div>
    : <div>{node}</div>;

  const projectTable = () => (
    <div className="table" role="table" aria-label="projects">
      <div className="trow thead"><span>drwxr-xr-x</span><span>name</span><span>kind</span><span>status</span><span>year</span></div>
      {PROJECTS.map(p => (
        <button key={p.slug} className="trow tlink" onClick={() => run(`cat ${p.slug}`)} aria-label={`cat ${p.slug}`}>
          <span>drwxr-xr-x</span><span className="accent">{p.slug}/</span><span>{p.kind}</span>
          <span className="ok">● {p.status}</span><span>{p.year}</span>
        </button>
      ))}
      {fa(<p className="dim">{lang === 'fa' ? 'برای جزئیات: cat <پروژه> — برای باز کردن: open <پروژه>' : 'details: cat <project> — open: open <project>'}</p>)}
    </div>
  );

  const projectDetail = (p: Project) => fa(
    <div>
      <p><span className="accent"># {p.name}</span> <span className="dim">({p.kind} · {p.stack} · {p.year})</span></p>
      <p>{p.summary[lang]}</p>
      <p className="dim">{p.detail[lang]}</p>
      <p><a href={p.href} target="_blank" rel="noreferrer">→ {p.href.replace('https://', '')}</a></p>
    </div>,
  );

  const neofetch = () => {
    if (!gh) return fa(<p className="dim">{lang === 'fa' ? 'آمار گیت‌هاب الان در دسترس نیست — github.com/AmirSenpai' : 'github stats unavailable right now — github.com/AmirSenpai'}</p>);
    const rows: Array<[string, string]> = [
      ['user', 'amir@mrambrosia'],
      ['host', 'mrambrosia.ir'],
      ['contributions (365d)', String(gh.stats.total)],
      ['commits', String(gh.stats.commits)],
      ['pull requests', String(gh.stats.pullRequests)],
      ['public repos', String(gh.profile.publicRepositories)],
      ['followers', String(gh.profile.followers)],
      ['languages', gh.languages.slice(0, 5).map(l => `${l.name} ${l.percentage}%`).join(' · ') || '—'],
    ];
    return (
      <div className="neofetch">
        <pre className="ascii" aria-hidden="true">{'  ███╗   ███╗\n  ████╗ ████║  AMBROSIA\n  ██╔████╔██║\n  ██║╚██╔╝██║  sharp · light · bilingual\n  ██║ ╚═╝ ██║'}</pre>
        <div>{rows.map(([k, v]) => <p key={k}><span className="accent">{k}</span><span className="dim">: </span>{v}</p>)}
        <p><a href="https://github.com/AmirSenpai" target="_blank" rel="noreferrer">→ github.com/AmirSenpai</a></p></div>
      </div>
    );
  };

  const run = useCallback((rawInput: string) => {
    const { name, args } = parseCommand(rawInput);
    if (!name) { push('', null); return; }
    switch (name) {
      case 'clear': setLines([]); return;
      case 'help':
        push(rawInput, fa(<div><p className="accent">{t.help}:</p>{HELP.map(([c, en, faText]) => (
          <p key={c} className="help-row"><button className="cmd-chip inline" onClick={() => run(c.split(' ')[0])}>{c}</button><span className="dim">{lang === 'fa' ? faText : en}</span></p>
        ))}<p className="dim">tab = complete · ↑↓ = history · ctrl+l = clear</p></div>));
        return;
      case 'whoami': case 'about':
        push(rawInput, fa(<div>{t.about.map((l, i) => <p key={i} className={i === 0 ? 'accent' : undefined}>{l}</p>)}</div>));
        return;
      case 'projects': case 'ls':
        push(rawInput, projectTable());
        return;
      case 'cd': {
        const target = (args[0] ?? '~').replace(/\/$/, '');
        if (target === '~' || target === '..' || target === '/') { setCwd('~'); push(rawInput, null); return; }
        if (target === 'projects') { setCwd('~/projects'); push(rawInput, projectTable()); return; }
        const p = findProject(target);
        if (p) { setCwd(`~/projects/${p.slug}`); push(rawInput, projectDetail(p)); return; }
        push(rawInput, fa(<p className="err">cd: no such directory: {target}</p>));
        return;
      }
      case 'cat': {
        const p = args[0] ? findProject(args[0]) : undefined;
        push(rawInput, p ? projectDetail(p) : fa(<p className="err">{t.noProject(args[0] ?? '')}</p>));
        return;
      }
      case 'open': {
        const p = args[0] ? findProject(args[0]) : undefined;
        if (p) { push(rawInput, fa(<p className="ok">{t.opened(p.name)}</p>)); window.open(p.href, '_blank', 'noopener'); }
        else push(rawInput, fa(<p className="err">{t.noProject(args[0] ?? '')}</p>));
        return;
      }
      case 'skills':
        push(rawInput, fa(<div><p className="accent">{t.skillsHead}</p>
          {[['javascript/typescript', 'core'], ['react / react-native / expo', 'core'], ['python (telegram bots)', 'installed'], ['kotlin / jetpack compose', 'installed'], ['supabase / cloudflare', 'installed'], ['vite / git / linux', 'installed']].map(([n, s]) => (
            <p key={n} className="help-row"><span>{n}</span><span className="ok">[{s}]</span></p>))}</div>));
        return;
      case 'contact':
        push(rawInput, fa(<div><p className="accent">{t.contactHead}</p>
          <p>email&nbsp;&nbsp;&nbsp;= <a href="mailto:itsdekusenpai@gmail.com">itsdekusenpai@gmail.com</a></p>
          <p>github&nbsp;&nbsp;= <a href="https://github.com/AmirSenpai" target="_blank" rel="noreferrer">github.com/AmirSenpai</a></p>
          <p>telegram = <a href="https://t.me/ItsDekuSenpai" target="_blank" rel="noreferrer">@ItsDekuSenpai</a></p></div>));
        return;
      case 'github': case 'neofetch':
        push(rawInput, neofetch());
        return;
      case 'lang': {
        const next = args[0] === 'fa' || args[0] === 'en' ? args[0] : (lang === 'fa' ? 'en' : 'fa');
        setLang(next);
        push(rawInput, <p className="ok">{T[next].langSet}</p>);
        return;
      }
      case 'echo': push(rawInput, <p>{args.join(' ')}</p>); return;
      case 'date': push(rawInput, <p>{new Date().toString()}</p>); return;
      case 'pwd': push(rawInput, <p>/home/amir{cwd.slice(1)}</p>); return;
      case 'sudo': push(rawInput, fa(<p className="accent">{t.sudo}</p>)); return;
      case 'exit': push(rawInput, fa(<p>{t.exit}</p>)); return;
      default:
        push(rawInput, fa(<p className="err">{t.notFound(name)}</p>));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, cwd, gh]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = input.trim();
    if (value) { setHistory(h => [value, ...h]); setHistIdx(-1); }
    setInput('');
    run(value);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') { e.preventDefault(); setInput(completeCommand(input)); }
    else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const idx = Math.min(histIdx + 1, history.length - 1);
      if (history[idx]) { setHistIdx(idx); setInput(history[idx]); }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const idx = histIdx - 1;
      setHistIdx(idx);
      setInput(idx >= 0 ? history[idx] : '');
    } else if (e.key.toLowerCase() === 'l' && e.ctrlKey) { e.preventDefault(); setLines([]); }
    else if (e.key.toLowerCase() === 'c' && e.ctrlKey) { push(input + '^C', null); setInput(''); }
  };

  const chips = ['help', 'projects', 'about', 'skills', 'github', 'contact', lang === 'fa' ? 'lang en' : 'lang fa'];

  return (
    <div className="screen" onClick={() => inputRef.current?.focus()}>
      <header className="titlebar">
        <span className="dot" /><span className="dot" /><span className="dot" />
        <span className="title">amir@mrambrosia: {cwd}</span>
        <button className="lang-toggle" aria-label="Switch language" onClick={e => { e.stopPropagation(); setLang(lang === 'fa' ? 'en' : 'fa'); }}>
          {lang === 'fa' ? '[ EN ]' : '[ فا ]'}
        </button>
      </header>

      <main className="terminal" ref={scrollRef} aria-label="MrAmbrosia terminal portfolio">
        {bootLines.map((l, i) => <p key={i} className="dim boot">{l}</p>)}
        {booted && (
          <>
            <h1 className="banner">MRAMBROSIA<span className="accent">_</span></h1>
            {fa(<div className="welcome"><p>{t.tagline}</p><p className="dim">{t.tagline2}</p></div>)}
            <div className="chips" role="group" aria-label="quick commands">
              {chips.map(c => <button key={c} className="cmd-chip" onClick={e => { e.stopPropagation(); run(c); }}>$ {c}</button>)}
            </div>
          </>
        )}

        <div aria-live="polite">
          {lines.map(l => (
            <div key={l.id} className="entry">
              {l.cmd !== undefined && (
                <p className="prompt-line">
                  <span className="user">amir@mrambrosia</span><span className="dim">:</span>
                  <span className="path">{l.cwd}</span><span className="dim">$</span> {l.cmd}
                </p>
              )}
              {l.out}
            </div>
          ))}
        </div>

        {booted && (
          <form className="prompt-line input-line" onSubmit={onSubmit}>
            <label htmlFor="cmd" className="sr-only">Type a command — help, projects, about, contact</label>
            <span className="user">amir@mrambrosia</span><span className="dim">:</span>
            <span className="path">{cwd}</span><span className="dim">$</span>
            <input
              id="cmd" ref={inputRef} value={input} autoFocus autoComplete="off"
              autoCapitalize="off" autoCorrect="off" spellCheck={false}
              onChange={e => setInput(e.target.value)} onKeyDown={onKey}
              placeholder="help" aria-label="terminal command input"
            />
            <span className="cursor" aria-hidden="true" />
          </form>
        )}
      </main>
      <footer className="statusbar">
        <span>● online</span><span>mrambrosia.ir</span><span className="dim">tab complete · ↑ history</span>
        <span className="spacer" /><span>{lang === 'fa' ? 'فا' : 'EN'}</span><span>UTF-8</span>
      </footer>
    </div>
  );
}
