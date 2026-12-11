import React, { useEffect, useRef, useState } from 'react';
import {
  Award, Home, Lock, Camera, Globe, MessageSquare, Activity,
  Check, Lightbulb, Clock, MapPin, Eye, EyeOff, Search,
  Zap, Phone, PhoneOff, Skull, ShieldAlert, Flag, Terminal, Bug, X,
  Wifi, WifiOff, RotateCcw, FileText, Monitor, Bell,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { soundFx } from '../utils/audio';

/* ------------------------------------------------------------------ */
/*  Config                                                             */
/* ------------------------------------------------------------------ */

const PASSCODE = 'BLACKOUT';
const CIPHER_TEXT = 'EODFNRXW'; // Caesar shift +3 of "BLACKOUT"
const TOTAL_TIME = 360; // 6 minutes (surprise events pause the clock)
const MAX_HINTS = 5; // shared across the whole game
const XP_REWARD = 600;
const BADGE_ID = 'badge_blackout';

type AppId = 'social' | 'network' | 'portal' | 'messages' | 'trojan';
type Screen = 'lock' | 'home' | AppId | 'win';
type Tone = 'error' | 'ok' | 'warn';
interface FlashMsg { text: string; tone: Tone }
interface RecapItem { label: string; tone: 'good' | 'bad' | 'neutral' }

interface OperationBlackoutProps {
  onComplete: (xp: number, badgeId: string) => void;
  onBackToDashboard: () => void;
  isCompleted?: boolean;
}

interface AppProps {
  onSolved: () => void;
  onPenalty: (seconds: number) => void;
}

const vibrate = (ms: number | number[]) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
};

// Hints are tied to the screen the player is on. Only 5 can be used in total.
const HINTS: Partial<Record<Screen, string[]>> = {
  lock: ['Caesar cipher. Key = 3. Move every letter 3 steps back in the alphabet.'],
  social: [
    'Zoom into the photos. The background says more than the caption.',
    'Hide what reveals where, who, or which network. Leave harmless posts alone. Check the settings too.',
  ],
  network: [
    'Open DevTools with Inspect (F12), then click "Sync profile" on the page so the Network tab records something.',
    'Look for a field in the response that the page never needed to show.',
  ],
  portal: [
    'The address bar carries an ID. Whose is it?',
    'Being logged in is not the same as being allowed. Where should the check live?',
  ],
  messages: [
    'Urgency plus a request for a code is a classic trap.',
    'A real service never asks you to send an OTP back.',
  ],
  trojan: [
    'Ask yourself: why would an FPS booster need your SMS or contacts?',
    'Flag permissions that read messages or files, control the screen, or install other apps. Do not tap Boost.',
  ],
};

/* Surprise events: timings are seconds of play time (the clock pauses during call/strike). */
interface Notif {
  id: string;
  app: string;
  title: string;
  body: string;
  scam: boolean;
  link?: 'strike' | 'penalty';
}

type ScheduledEvent =
  | { id: string; at: number; kind: 'notif'; notif: Notif }
  | { id: string; at: number; kind: 'call' }
  | { id: string; at: number; kind: 'strike' };

const SCHEDULE: ScheduledEvent[] = [
  { id: 'n-mum', at: 20, kind: 'notif', notif: { id: 'mum', app: 'Messages', title: 'Mum', body: 'Dinner at 8? Do not forget your charger 🔌', scam: false } },
  {
    id: 'n-courier',
    at: 55,
    kind: 'notif',
    notif: {
      id: 'courier',
      app: 'SMS · QuickCourier',
      title: 'Parcel on hold',
      body: 'Pay a ₹49 redelivery fee now: dlvr-pay.test/49 or your parcel is sent back.',
      scam: true,
      link: 'strike',
    },
  },
  { id: 'call', at: 110, kind: 'call' },
  {
    id: 'n-bank',
    at: 150,
    kind: 'notif',
    notif: {
      id: 'bank',
      app: 'SMS · BankSecure',
      title: 'Unusual login',
      body: 'Verify within 10 min or your account is frozen: bit.ly/b4nk-verify',
      scam: true,
      link: 'penalty',
    },
  },
  { id: 'strike', at: 215, kind: 'strike' },
];

/* ------------------------------------------------------------------ */
/*  Styles for the live-phone effects (reduced motion respected)       */
/* ------------------------------------------------------------------ */

const BO_CSS = `
@keyframes bo-buzz { 0%,100%{transform:translateX(0)} 15%{transform:translateX(-5px) rotate(-1deg)} 30%{transform:translateX(5px) rotate(1deg)} 45%{transform:translateX(-4px)} 60%{transform:translateX(4px)} 75%{transform:translateX(-2px)} }
@keyframes bo-slide { from{transform:translateY(-130%);opacity:0} to{transform:translateY(0);opacity:1} }
@keyframes bo-ring { 0%{box-shadow:0 0 0 0 rgba(52,211,153,.65)} 100%{box-shadow:0 0 0 26px rgba(52,211,153,0)} }
@keyframes bo-shake { 0%,100%{transform:translate(0,0)} 20%{transform:translate(-6px,2px)} 40%{transform:translate(5px,-3px)} 60%{transform:translate(-4px,-2px)} 80%{transform:translate(3px,3px)} }
@keyframes bo-breathe { 0%,100%{opacity:1} 50%{opacity:.6} }
.bo-buzz{animation:bo-buzz .6s ease-in-out}
.bo-slide{animation:bo-slide .35s ease-out}
.bo-ring{animation:bo-ring 1.2s ease-out infinite}
.bo-shake{animation:bo-shake .35s linear infinite}
.bo-breathe{animation:bo-breathe 1.8s ease-in-out infinite}
.bo-scan{background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 1px,transparent 1px 3px)}
@media (prefers-reduced-motion: reduce){.bo-buzz,.bo-slide,.bo-ring,.bo-shake,.bo-breathe{animation:none}}
`;

/* ------------------------------------------------------------------ */
/*  Small shared pieces                                                */
/* ------------------------------------------------------------------ */

const Flash: React.FC<{ msg: FlashMsg | null }> = ({ msg }) => {
  if (!msg) return null;
  const tones: Record<Tone, string> = {
    error: 'border-red-500/60 bg-red-500/10 text-red-300',
    warn: 'border-cyber-yellow/60 bg-cyber-yellow/10 text-cyber-yellow',
    ok: 'border-cyber-green/60 bg-cyber-green/10 text-cyber-green',
  };
  return (
    <div role="status" className={`mt-3 px-3 py-2 rounded-lg border text-[11px] font-mono ${tones[msg.tone]}`}>
      {msg.text}
    </div>
  );
};

const AppBar: React.FC<{ title: string; icon: LucideIcon }> = ({ title, icon: Icon }) => (
  <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-800 bg-black/40 sticky top-0 z-10">
    <Icon className="w-4 h-4 text-cyber-cyan" />
    <span className="font-display font-bold text-white text-sm">{title}</span>
  </div>
);

const formatTime = (s: number) =>
  `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

/* ------------------------------------------------------------------ */
/*  Lock screen (Caesar cipher passcode)                               */
/* ------------------------------------------------------------------ */

const LockScreen: React.FC<{ onUnlock: () => void }> = ({ onUnlock }) => {
  const [value, setValue] = useState('');
  const [wrong, setWrong] = useState(false);

  const submit = () => {
    if (value.trim().toUpperCase() === PASSCODE) {
      soundFx.playSuccess();
      onUnlock();
    } else {
      soundFx.playError();
      setWrong(true);
      setValue('');
      setTimeout(() => setWrong(false), 700);
    }
  };

  return (
    <div className="h-full flex flex-col items-center justify-between py-8 px-6 bg-gradient-to-b from-slate-900 to-black">
      <div className="text-center">
        <div className="text-5xl font-display font-black text-white">09:41</div>
        <div className="text-[11px] font-mono text-slate-400 mt-1">Saturday</div>
      </div>

      <div className="w-full space-y-3 text-center">
        <Lock className={`w-6 h-6 mx-auto ${wrong ? 'text-red-400' : 'text-cyber-cyan'}`} />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="Passcode"
          aria-label="Passcode"
          autoCapitalize="characters"
          spellCheck={false}
          className={`w-full px-4 py-3 rounded-xl bg-black/60 border text-center text-sm font-mono tracking-[0.3em] text-white uppercase outline-none transition-colors ${
            wrong ? 'border-red-500' : 'border-slate-700 focus:border-cyber-cyan'
          }`}
        />
        <button
          onClick={submit}
          className="w-full py-2.5 rounded-xl bg-cyber-cyan text-black font-display font-black text-xs uppercase tracking-wider"
        >
          Unlock
        </button>
        <div className="h-4 text-[11px] font-mono text-red-400">{wrong ? 'Wrong passcode' : ''}</div>
      </div>

      <div className="-rotate-2 bg-yellow-200 text-slate-900 px-5 py-3 rounded shadow-lg text-center">
        <div className="text-[9px] font-mono opacity-60">taped inside the case</div>
        <div className="font-mono font-bold tracking-[0.25em] text-lg select-all">{CIPHER_TEXT}</div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  App 1: Social media (digital footprint)                            */
/* ------------------------------------------------------------------ */

const POSTS = [
  {
    id: 'p1',
    emoji: '🤖',
    caption: 'Robotics lab check-in 📍 Room 204, Block C. Here till 8 PM!',
    detail: 'Router in the background. A Wi-Fi password sticky note and the label 10.20.4.15 are readable.',
    risky: true,
  },
  {
    id: 'p2',
    emoji: '🎨',
    caption: 'Our new club logo is live! #TechClub',
    detail: 'Logo on a white background. Nothing else is visible.',
    risky: false,
  },
  {
    id: 'p3',
    emoji: '🤳',
    caption: 'Selfie after the hackathon 😎',
    detail: 'The student ID card on the lanyard shows a readable ID number.',
    risky: true,
  },
  {
    id: 'p4',
    emoji: '💻',
    caption: 'My new dashboard setup',
    detail: 'The laptop screen shows the admin panel URL and the username.',
    risky: true,
  },
];

const SocialApp: React.FC<AppProps> = ({ onSolved }) => {
  const [priv, setPriv] = useState<Record<string, boolean>>({});
  const [zoom, setZoom] = useState<Record<string, boolean>>({});
  const [locationOn, setLocationOn] = useState(true);
  const [msg, setMsg] = useState<FlashMsg | null>(null);

  const save = () => {
    const leaking = POSTS.some((p) => p.risky && !priv[p.id]) || locationOn;
    const overblocked = POSTS.some((p) => !p.risky && priv[p.id]);

    if (leaking) {
      soundFx.playError();
      setMsg({ text: 'Your footprint is still leaking.', tone: 'error' });
    } else if (overblocked) {
      soundFx.playError();
      setMsg({ text: 'Too much hidden. Harmless posts can stay public.', tone: 'warn' });
    } else {
      soundFx.playSuccess();
      setMsg({ text: 'Privacy settings saved.', tone: 'ok' });
      onSolved();
    }
  };

  return (
    <div>
      <AppBar title="Chirp · tech_club_aarav" icon={Camera} />
      <div className="p-3 space-y-3">
        {POSTS.map((p) => (
          <div key={p.id} className="rounded-xl border border-slate-800 bg-black/50 overflow-hidden">
            <div className="h-20 flex items-center justify-center text-4xl bg-slate-900">{p.emoji}</div>
            <div className="p-3 space-y-2">
              <p className="text-[12px] text-slate-200">{p.caption}</p>
              {zoom[p.id] && (
                <p className="text-[11px] font-mono text-cyber-yellow bg-cyber-yellow/10 border border-cyber-yellow/30 rounded p-2">
                  {p.detail}
                </p>
              )}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => {
                    soundFx.playClick();
                    setZoom((z) => ({ ...z, [p.id]: !z[p.id] }));
                  }}
                  className="flex items-center gap-1 text-[11px] font-mono text-cyber-cyan"
                >
                  <Search className="w-3.5 h-3.5" /> Zoom
                </button>
                <button
                  onClick={() => {
                    soundFx.playClick();
                    setPriv((v) => ({ ...v, [p.id]: !v[p.id] }));
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-mono ${
                    priv[p.id]
                      ? 'border-cyber-green text-cyber-green bg-cyber-green/10'
                      : 'border-slate-600 text-slate-300'
                  }`}
                >
                  {priv[p.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {priv[p.id] ? 'Private' : 'Public'}
                </button>
              </div>
            </div>
          </div>
        ))}

        <button
          onClick={() => {
            soundFx.playClick();
            setLocationOn((v) => !v);
          }}
          className="w-full flex items-center justify-between px-3 py-3 rounded-xl border border-slate-800 bg-black/50"
        >
          <span className="flex items-center gap-2 text-[12px] text-slate-200">
            <MapPin className="w-4 h-4 text-cyber-magenta" /> Add location to new posts
          </span>
          <span
            className={`w-9 h-5 rounded-full p-0.5 transition-colors ${locationOn ? 'bg-cyber-magenta' : 'bg-slate-700'}`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white transition-transform ${locationOn ? 'translate-x-4' : ''}`}
            />
          </span>
        </button>

        <button
          onClick={save}
          className="w-full py-2.5 rounded-xl bg-cyber-cyan text-black font-display font-black text-xs uppercase tracking-wider"
        >
          Save changes
        </button>
        <Flash msg={msg} />
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  App 2: Desktop-mode browser with DevTools (hidden traffic)         */
/* ------------------------------------------------------------------ */

interface NetReq {
  id: string;
  method: string;
  path: string;
  status: number;
  type: string;
  size: string;
  body: [string, string][];
}

const REQUESTS: NetReq[] = [
  { id: 'r1', method: 'GET', path: '/static/club-logo.png', status: 200, type: 'image', size: '14 kB', body: [['content-type', 'image/png'], ['size', '14 KB']] },
  { id: 'r2', method: 'GET', path: '/api/ping', status: 200, type: 'fetch', size: '0.1 kB', body: [['status', 'ok'], ['uptime', '48h']] },
  {
    id: 'r3',
    method: 'GET',
    path: '/api/profile/17',
    status: 200,
    type: 'fetch',
    size: '0.3 kB',
    body: [
      ['name', 'Aarav'],
      ['role', 'student'],
      ['theme', 'dark'],
      ['recovery_pin', '4821'],
      ['joined', '2024-06-12'],
    ],
  },
  { id: 'r4', method: 'POST', path: '/analytics/track', status: 204, type: 'xhr', size: '0 kB', body: [['event', 'page_view'], ['page', '/profile']] },
];

interface DomLine { id: string; indent: number; code: string; target?: 'welcome' | 'role' | 'sync'; kind?: 'comment' }
const DOM_LINES: DomLine[] = [
  { id: 'd1', indent: 0, code: '<!DOCTYPE html>' },
  { id: 'd2', indent: 0, code: '<html lang="en">' },
  { id: 'd3', indent: 1, code: '<head>' },
  { id: 'd4', indent: 2, code: '<title>Club Portal | Welcome</title>' },
  { id: 'd5', indent: 2, code: '<script src="/static/app.js"></script>' },
  { id: 'd6', indent: 1, code: '</head>' },
  { id: 'd7', indent: 1, code: '<body>' },
  { id: 'd8', indent: 2, code: '<!-- DEBUG: profile API returns every column for convenience. TODO remove before launch -->', kind: 'comment' },
  { id: 'd9', indent: 2, code: '<h1 id="welcome">Welcome back, Aarav 👋</h1>', target: 'welcome' },
  { id: 'd10', indent: 2, code: '<p id="role">Club President · Theme: Dark</p>', target: 'role' },
  { id: 'd11', indent: 2, code: '<button id="sync">Sync profile</button>', target: 'sync' },
  { id: 'd12', indent: 1, code: '</body>' },
  { id: 'd13', indent: 0, code: '</html>' },
];

const domNote = (l: DomLine | undefined): string => {
  if (!l) return 'Click a line in the Elements tree to inspect it.';
  if (l.kind === 'comment')
    return 'A developer note left in the page source. It says the API returns every column "for convenience". Anything the server sends can be read in the browser, even if the page never shows it. Check the Network tab.';
  if (l.id === 'd11') return 'This button calls the profile API. Click it on the page, then watch the Network tab.';
  if (l.id === 'd5') return 'The page loads its own script. Normal.';
  return 'Normal page markup. Nothing suspicious here.';
};

interface ConsoleLine { kind: 'in' | 'out' | 'err'; text: string }

const DesktopBrowser: React.FC<{
  timeLeft: number;
  solved: boolean;
  latestHint: string | null;
  hintsLeft: number;
  onHint: () => void;
  onSolved: () => void;
  onClose: () => void;
}> = ({ timeLeft, solved, latestHint, hintsLeft, onHint, onSolved, onClose }) => {
  const [devOpen, setDevOpen] = useState(false);
  const [tab, setTab] = useState<'elements' | 'console' | 'network'>('elements');
  const [selLine, setSelLine] = useState<string | null>(null);
  const [synced, setSynced] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [msg, setMsg] = useState<FlashMsg | null>(null);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([
    { kind: 'out', text: 'DevTools console (simulation). Type help and press Enter.' },
  ]);
  const [consoleInput, setConsoleInput] = useState('');

  const rows = REQUESTS.filter((r) => r.id !== 'r3' || synced);
  const req = REQUESTS.find((r) => r.id === openId) ?? null;
  const sel = DOM_LINES.find((l) => l.id === selLine);
  const hl = (t: string) =>
    sel?.target === t ? 'outline outline-4 outline-cyan-400 outline-offset-2' : '';

  const runConsole = () => {
    const cmd = consoleInput.trim();
    if (!cmd) return;
    if (cmd === 'clear') {
      setConsoleLines([]);
      setConsoleInput('');
      return;
    }
    const out: ConsoleLine[] = [{ kind: 'in', text: cmd }];
    if (cmd === 'help') out.push({ kind: 'out', text: 'Commands: help · document.title · document.cookie · clear' });
    else if (cmd === 'document.title') out.push({ kind: 'out', text: '"Club Portal | Welcome"' });
    else if (cmd === 'document.cookie') out.push({ kind: 'out', text: '"session=student17; theme=dark"' });
    else out.push({ kind: 'err', text: 'Uncaught ReferenceError: command not recognised. Type help.' });
    setConsoleLines((p) => [...p, ...out]);
    setConsoleInput('');
  };

  const flag = () => {
    if (req?.id === 'r3' && picked === 'recovery_pin') {
      soundFx.playSuccess();
      setMsg({ text: 'Leak confirmed. A secret PIN was sent to every visitor browser.', tone: 'ok' });
      onSolved();
    } else {
      soundFx.playError();
      setMsg({ text: 'That is not the leak. Look for data the page never needed.', tone: 'error' });
    }
  };

  const tabBtn = (id: 'elements' | 'console' | 'network', label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => {
        soundFx.playClick();
        setTab(id);
      }}
      className={`px-3 py-1.5 text-xs font-mono border-b-2 ${
        tab === id ? 'border-cyan-400 text-cyan-200' : 'border-transparent text-slate-300 hover:text-white'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Desktop mode browser with DevTools"
      className="fixed inset-0 z-40 bg-black/80 overflow-auto p-4"
    >
      <div className="max-w-[1100px] mx-auto space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-200">
          <span className="flex items-center gap-2">
            <Monitor className="w-4 h-4 text-cyber-cyan" aria-hidden="true" />
            Desktop mode · scroll sideways on small screens
          </span>
          <span className="flex items-center gap-2">
            <span className="px-2 py-1 rounded border border-slate-600 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {formatTime(timeLeft)}
            </span>
            <button
              type="button"
              onClick={onHint}
              className="px-2 py-1 rounded border border-cyber-yellow/60 text-cyber-yellow flex items-center gap-1"
            >
              <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" /> Hint ({hintsLeft}/{MAX_HINTS})
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onClose();
              }}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" /> Back to phone
            </button>
          </span>
        </div>

        {latestHint && (
          <div className="px-3 py-2 rounded-lg border border-cyber-yellow/40 bg-cyber-yellow/10 text-xs font-mono text-cyber-yellow">
            Hint: {latestHint}
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-slate-600">
          <div className="min-w-[900px] bg-slate-800">
            {/* Tab strip */}
            <div className="flex items-center gap-2 px-3 py-2 bg-slate-900 border-b border-slate-700">
              <span className="flex gap-1.5" aria-hidden="true">
                <i className="w-3 h-3 rounded-full bg-rose-500" />
                <i className="w-3 h-3 rounded-full bg-amber-400" />
                <i className="w-3 h-3 rounded-full bg-emerald-500" />
              </span>
              <div className="ml-3 px-3 py-1 rounded-t bg-slate-800 text-xs text-slate-100 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" /> Club Portal | Welcome
              </div>
            </div>
            {/* Address bar */}
            <div className="flex items-center gap-2 px-3 py-2 bg-slate-800 border-b border-slate-700">
              <div className="flex-1 flex items-center gap-2 bg-slate-950 rounded-full px-3 py-1 text-xs font-mono text-slate-200">
                <Lock className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                club.school.edu/profile
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFx.playScan();
                  setDevOpen((o) => !o);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 ${
                  devOpen ? 'bg-cyan-400 text-black' : 'bg-slate-700 text-white animate-pulse'
                }`}
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" /> Inspect (F12)
              </button>
            </div>

            <div className={`grid ${devOpen ? 'grid-cols-[1fr_32rem]' : 'grid-cols-1'}`}>
              {/* Page */}
              <div className="bg-white text-slate-900 p-8 min-h-[26rem]">
                <p className="text-xs font-bold text-slate-600 mb-6">CLUB PORTAL</p>
                <h1 id="welcome" className={`text-2xl font-bold ${hl('welcome')}`}>
                  Welcome back, Aarav 👋
                </h1>
                <p className={`mt-2 text-sm text-slate-700 inline-block ${hl('role')}`}>
                  Club President · Theme: Dark
                </p>
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playKeyBlip();
                      setSynced(true);
                      setMsg(null);
                    }}
                    className={`px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-bold ${hl('sync')}`}
                  >
                    Sync profile
                  </button>
                  <p className="mt-2 text-xs text-slate-600">
                    {synced ? 'Profile synced. A request was sent to the server.' : 'Nothing has been requested yet.'}
                  </p>
                </div>
                {solved && (
                  <p className="mt-6 text-sm font-bold text-emerald-700 flex items-center gap-1.5">
                    <Check className="w-4 h-4" aria-hidden="true" /> Leak flagged. Nicely done.
                  </p>
                )}
              </div>

              {/* DevTools */}
              {devOpen && (
                <div className="bg-slate-950 border-l border-slate-700 text-slate-100 flex flex-col">
                  <div role="tablist" className="flex border-b border-slate-700 bg-slate-900">
                    {tabBtn('elements', 'Elements')}
                    {tabBtn('console', 'Console')}
                    {tabBtn('network', 'Network')}
                  </div>

                  {tab === 'elements' && (
                    <div className="flex-1 flex flex-col">
                      <div className="max-h-64 overflow-auto py-1" tabIndex={0} aria-label="Elements tree">
                        {DOM_LINES.map((l) => (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => {
                              soundFx.playClick();
                              setSelLine(l.id);
                            }}
                            style={{ paddingLeft: l.indent * 14 + 8 }}
                            className={`block w-full text-left font-mono text-[11px] py-0.5 pr-2 ${
                              selLine === l.id ? 'bg-cyan-900/60' : 'hover:bg-slate-800'
                            } ${l.kind === 'comment' ? 'text-emerald-300' : 'text-slate-100'}`}
                          >
                            {l.code}
                          </button>
                        ))}
                      </div>
                      <div className="border-t border-slate-700 p-3 text-xs leading-relaxed text-slate-200 min-h-[6rem]">
                        {domNote(sel)}
                      </div>
                    </div>
                  )}

                  {tab === 'console' && (
                    <div className="flex-1 flex flex-col">
                      <div className="h-64 overflow-auto p-2 font-mono text-[11px] space-y-1" tabIndex={0} aria-label="Console output">
                        {consoleLines.map((c, i) => (
                          <div
                            key={i}
                            className={c.kind === 'in' ? 'text-cyan-200' : c.kind === 'err' ? 'text-rose-300' : 'text-slate-200'}
                          >
                            {c.kind === 'in' ? '> ' : ''}
                            {c.text}
                          </div>
                        ))}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          runConsole();
                        }}
                        className="border-t border-slate-700 flex items-center gap-2 px-2 py-1.5"
                      >
                        <Terminal className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                        <label htmlFor="bo-console" className="sr-only">Console command</label>
                        <input
                          id="bo-console"
                          value={consoleInput}
                          onChange={(e) => setConsoleInput(e.target.value)}
                          spellCheck={false}
                          autoComplete="off"
                          placeholder="help"
                          className="flex-1 bg-transparent font-mono text-xs text-slate-100 outline-none"
                        />
                      </form>
                    </div>
                  )}

                  {tab === 'network' && (
                    <div className="flex-1 flex flex-col">
                      {!req ? (
                        <div className="max-h-72 overflow-auto" tabIndex={0} aria-label="Network requests">
                          <div className="px-2 py-1 text-[10px] font-mono text-slate-300 flex items-center gap-1.5 border-b border-slate-800">
                            <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true" /> Recording
                          </div>
                          <table className="w-full text-[11px] font-mono">
                            <thead>
                              <tr className="text-left text-slate-300 border-b border-slate-800">
                                <th className="px-2 py-1 font-normal">Name</th>
                                <th className="px-1 py-1 font-normal">Method</th>
                                <th className="px-1 py-1 font-normal">Status</th>
                                <th className="px-1 py-1 font-normal">Type</th>
                                <th className="px-1 py-1 font-normal">Size</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((r) => (
                                <tr
                                  key={r.id}
                                  tabIndex={0}
                                  onClick={() => {
                                    soundFx.playClick();
                                    setOpenId(r.id);
                                    setPicked(null);
                                    setMsg(null);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      setOpenId(r.id);
                                      setPicked(null);
                                      setMsg(null);
                                    }
                                  }}
                                  className="cursor-pointer hover:bg-slate-800 border-b border-slate-900"
                                >
                                  <td className="px-2 py-1 truncate max-w-[10rem]">{r.path}</td>
                                  <td className="px-1 py-1 text-yellow-200">{r.method}</td>
                                  <td className="px-1 py-1">{r.status}</td>
                                  <td className="px-1 py-1">{r.type}</td>
                                  <td className="px-1 py-1">{r.size}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {!synced && (
                            <p className="p-3 text-xs text-slate-300">
                              Only static files so far. Interact with the page (try Sync profile) to record API calls.
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="p-3 space-y-2">
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playClick();
                              setOpenId(null);
                              setPicked(null);
                              setMsg(null);
                            }}
                            className="text-[11px] font-mono text-cyan-300"
                          >
                            ← All requests
                          </button>
                          <div className="rounded border border-slate-700 bg-black/70 p-3 font-mono text-[11px] text-slate-200">
                            <div className="text-slate-300 mb-1">Response · {req.path}</div>
                            <div>{'{'}</div>
                            {req.body.map(([k, v]) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => {
                                  soundFx.playClick();
                                  setPicked(k);
                                }}
                                className={`block w-full text-left pl-4 py-0.5 rounded ${
                                  picked === k ? 'bg-fuchsia-500/30 text-white' : 'hover:bg-white/5'
                                }`}
                              >
                                <span className="text-cyan-300">"{k}"</span>: <span className="text-emerald-300">"{v}"</span>,
                              </button>
                            ))}
                            <div>{'}'}</div>
                          </div>
                          <button
                            type="button"
                            disabled={!picked}
                            onClick={flag}
                            className="w-full py-2 rounded-lg bg-fuchsia-500 text-white font-display font-black text-xs uppercase tracking-wider disabled:opacity-40 flex items-center justify-center gap-1.5"
                          >
                            <Flag className="w-3.5 h-3.5" aria-hidden="true" /> Flag as leak
                          </button>
                        </div>
                      )}
                      <div className="px-3 pb-3">
                        <Flash msg={msg} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  App 3: Portal in browser (AuthN vs AuthZ, OWASP A01)               */
/* ------------------------------------------------------------------ */

const OWN_ID = 17;

const PortalApp: React.FC<AppProps> = ({ onSolved, onPenalty }) => {
  const [url, setUrl] = useState('https://club.school.edu/config?id=17');
  const [viewId, setViewId] = useState(OWN_ID);
  const [step, setStep] = useState(0); // 0 browsing, 1 what failed, 2 best fix
  const [msg, setMsg] = useState<FlashMsg | null>(null);

  const go = () => {
    soundFx.playClick();
    const m = url.match(/id=(\d+)/);
    if (!m) {
      setMsg({ text: 'Page not found.', tone: 'error' });
      return;
    }
    const id = Number(m[1]);
    setViewId(id);
    setMsg(null);
    if (id !== OWN_ID && step === 0) setStep(1);
  };

  const questions = [
    {
      q: 'You are logged in as student #17, yet the server returned data that is not yours. What failed?',
      options: [
        { label: 'Authentication: the login was weak', ok: false },
        { label: 'Authorization: no ownership check (OWASP A01, Broken Access Control)', ok: true },
        { label: 'Encryption: the page was not HTTPS', ok: false },
      ],
    },
    {
      q: 'Best fix?',
      options: [
        { label: 'Hide the config link from student menus', ok: false },
        { label: 'Verify permissions on the server for every request', ok: true },
        { label: 'Use longer IDs that look random', ok: false },
      ],
    },
  ];

  const answer = (ok: boolean) => {
    if (ok) {
      soundFx.playSuccess();
      if (step === 1) {
        setStep(2);
        setMsg(null);
      } else {
        setMsg({ text: 'Vulnerability closed.', tone: 'ok' });
        onSolved();
      }
    } else {
      soundFx.playError();
      onPenalty(10);
      setMsg({ text: 'Not quite. −10s', tone: 'error' });
    }
  };

  return (
    <div>
      <AppBar title="Browser" icon={Globe} />
      <div className="p-3 space-y-3">
        <div className="flex gap-1.5">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && go()}
            aria-label="Address bar"
            spellCheck={false}
            className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-black/60 border border-slate-700 focus:border-cyber-cyan outline-none text-[11px] font-mono text-slate-200"
          />
          <button onClick={go} className="px-3 rounded-lg bg-cyber-cyan text-black text-[11px] font-bold">
            Go
          </button>
        </div>

        <div className="rounded-xl border border-slate-800 bg-black/50 p-3 space-y-2">
          <div className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyber-green/15 text-cyber-green border border-cyber-green/40">
            <Check className="w-3 h-3" /> Logged in as student #{OWN_ID}
          </div>
          {viewId === OWN_ID && (
            <div className="text-[12px] text-slate-200 space-y-1">
              <div className="font-bold text-white">My settings</div>
              <div>Theme: Dark</div>
              <div>Notifications: On</div>
            </div>
          )}
          {viewId === 1 && (
            <div className="text-[11px] font-mono text-red-300 space-y-1">
              <div className="font-bold text-white text-[12px]">SERVER CONFIG (admin)</div>
              <div>db_host = 10.20.4.15</div>
              <div>admin_user = root</div>
              <div>backup_key = ••••••••</div>
            </div>
          )}
          {viewId !== OWN_ID && viewId !== 1 && (
            <div className="text-[12px] text-slate-200 space-y-1">
              <div className="font-bold text-white">Settings of student #{viewId}</div>
              <div>Theme: Light</div>
              <div>Notifications: Off</div>
            </div>
          )}
        </div>

        {step > 0 && (
          <div className="rounded-xl border border-cyber-magenta/50 bg-cyber-magenta/5 p-3 space-y-2">
            <p className="text-[12px] text-white">{questions[step - 1].q}</p>
            {questions[step - 1].options.map((o) => (
              <button
                key={o.label}
                onClick={() => answer(o.ok)}
                className="w-full text-left px-3 py-2 rounded-lg border border-slate-700 text-[11px] text-slate-200 hover:border-cyber-cyan"
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
        <Flash msg={msg} />
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  App 4: Messages (spam, phishing, OTP)                              */
/* ------------------------------------------------------------------ */

interface Sms { id: string; from: string; text: string; scam: boolean; otp?: boolean }

const MESSAGES: Sms[] = [
  { id: 'm1', from: 'CLUB-NOTICE', text: 'Robotics practice moved to Friday, 4 PM. – Mr. Rao', scam: false },
  { id: 'm2', from: '+91 98•••• 0172', text: '🎉 You WON a free phone! Claim now: bit.ly/fr33-ph0ne', scam: true },
  { id: 'm3', from: 'IT-SUPPORT', text: 'URGENT: Your club account locks in 10 minutes. Reply with the OTP you just received to verify.', scam: true },
  { id: 'm4', from: 'SCHOOL-SSO', text: '482913 is your OTP for club login. Never share it with anyone.', scam: false, otp: true },
];

const MessagesApp: React.FC<AppProps> = ({ onSolved, onPenalty }) => {
  const [removed, setRemoved] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [msg, setMsg] = useState<FlashMsg | null>(null);
  const open = MESSAGES.find((m) => m.id === openId) ?? null;

  const keep = () => {
    soundFx.playClick();
    setOpenId(null);
    setMsg(null);
  };

  const report = (m: Sms) => {
    if (!m.scam) {
      soundFx.playError();
      setMsg({ text: 'That one is genuine.', tone: 'warn' });
      return;
    }
    soundFx.playSuccess();
    const next = [...removed, m.id];
    setRemoved(next);
    setOpenId(null);
    setMsg({ text: 'Reported and deleted.', tone: 'ok' });
    if (MESSAGES.filter((x) => x.scam).every((x) => next.includes(x.id))) onSolved();
  };

  const reply = (m: Sms) => {
    if (m.scam || m.otp) {
      soundFx.playError();
      onPenalty(30);
      setOpenId(null);
      setMsg({ text: 'Account compromised. −30s', tone: 'error' });
    } else {
      soundFx.playClick();
      setMsg({ text: 'Reply sent.', tone: 'ok' });
      setOpenId(null);
    }
  };

  return (
    <div>
      <AppBar title="Messages" icon={MessageSquare} />
      <div className="p-3 space-y-2">
        {!open &&
          MESSAGES.filter((m) => !removed.includes(m.id)).map((m) => (
            <button
              key={m.id}
              onClick={() => {
                soundFx.playClick();
                setOpenId(m.id);
                setMsg(null);
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl border border-slate-800 bg-black/50 hover:border-cyber-cyan/60"
            >
              <div className="text-[11px] font-bold text-white">{m.from}</div>
              <div className="text-[11px] text-slate-400 truncate">{m.text}</div>
            </button>
          ))}

        {open && (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-800 bg-black/60 p-3">
              <div className="text-[11px] font-bold text-cyber-cyan mb-1">{open.from}</div>
              <p className="text-[12px] text-slate-200 leading-relaxed">{open.text}</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={keep} className="py-2 rounded-lg border border-slate-600 text-[11px] text-slate-200">
                Keep
              </button>
              <button
                onClick={() => report(open)}
                className="py-2 rounded-lg bg-cyber-magenta text-white text-[11px] font-bold"
              >
                Report spam
              </button>
              <button onClick={() => reply(open)} className="py-2 rounded-lg border border-slate-600 text-[11px] text-slate-200">
                Reply / tap
              </button>
            </div>
          </div>
        )}
        <Flash msg={msg} />
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  App 5: GameBoost (trojan demo)                                     */
/* ------------------------------------------------------------------ */

const PERMS = [
  { id: 'wifi', label: 'View Wi-Fi connections', sus: false },
  { id: 'vibrate', label: 'Control vibration', sus: false },
  { id: 'net', label: 'Full network access', sus: false },
  { id: 'sms', label: 'Read and send SMS messages', sus: true },
  { id: 'contacts', label: 'Read your contacts', sus: true },
  { id: 'access', label: 'Accessibility service (see and control the screen)', sus: true },
  { id: 'install', label: 'Install other apps', sus: true },
  { id: 'files', label: 'Access ALL files and photos', sus: true },
];

const TROJAN_LINES = [
  'Showing: "FPS boosted +40%!" (the part you can see)',
  'Reading your contacts list (312 people)...',
  'Silently forwarding SMS codes to the attacker...',
  'Turning on accessibility: the attacker can tap for you...',
  'Opening a backdoor to stat-collector.evil.test...',
  'Downloading stage 2: ransomware payload...',
];

const TrojanApp: React.FC<AppProps & { onStrike: () => void }> = ({ onSolved, onStrike }) => {
  const [flagged, setFlagged] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [lines, setLines] = useState(0);
  const [msg, setMsg] = useState<FlashMsg | null>(null);

  useEffect(() => {
    if (!running) return;
    if (lines < TROJAN_LINES.length) {
      const t = setTimeout(() => {
        soundFx.playKeyBlip();
        setLines((l) => l + 1);
      }, 900);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setRunning(false);
      setLines(0);
      onStrike();
    }, 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, lines]);

  const uninstall = () => {
    const correct = PERMS.filter((p) => p.sus && flagged.includes(p.id)).length;
    const wrong = flagged.filter((id) => !PERMS.find((p) => p.id === id)?.sus).length;
    if (correct >= 4 && wrong <= 1) {
      soundFx.playSuccess();
      setMsg({ text: 'Trojan removed. A game booster never needs SMS, contacts or screen control.', tone: 'ok' });
      onSolved();
    } else {
      soundFx.playError();
      setMsg({
        text: `Flagged ${correct} of 5 dangerous permissions with ${wrong} wrong. Keep auditing before you uninstall.`,
        tone: 'warn',
      });
    }
  };

  return (
    <div>
      <AppBar title="GameBoost Pro" icon={Zap} />
      <div className="p-3 space-y-3">
        <div className="rounded-xl border border-slate-800 bg-gradient-to-br from-violet-900/60 to-fuchsia-900/40 p-4 text-center space-y-2">
          <Zap className="w-8 h-8 mx-auto text-yellow-300" aria-hidden="true" />
          <p className="text-sm font-bold text-white">Boost your FPS by 40%!</p>
          <p className="text-[11px] text-slate-200">★ 4.9 · 12,403 reviews · "Best app EVER!!!"</p>
          {!running ? (
            <button
              onClick={() => {
                soundFx.playClick();
                setLines(0);
                setRunning(true);
              }}
              className="w-full py-2.5 rounded-xl bg-yellow-300 text-black font-display font-black text-xs uppercase tracking-wider"
            >
              Boost now
            </button>
          ) : (
            <div className="space-y-2 text-left">
              <div className="h-2 rounded-full bg-slate-900 overflow-hidden" aria-hidden="true">
                <div
                  className="h-full bg-yellow-300 transition-all duration-500"
                  style={{ width: `${(lines / TROJAN_LINES.length) * 100}%` }}
                />
              </div>
              <div className="rounded-lg bg-black/80 border border-rose-500/50 p-2 font-mono text-[10px] text-rose-200 space-y-1" aria-live="polite">
                <p className="flex items-center gap-1 text-rose-300 font-bold">
                  <Bug className="w-3 h-3" aria-hidden="true" /> What it is really doing (simulation)
                </p>
                {TROJAN_LINES.slice(0, lines).map((l, i) => (
                  <p key={i}>[!] {l}</p>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-black/50 p-3 space-y-2">
          <p className="text-[11px] font-mono text-cyber-yellow">
            Audit first: tap the flag on every dangerous permission.
          </p>
          {PERMS.map((p) => {
            const on = flagged.includes(p.id);
            return (
              <div key={p.id} className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-200">{p.label}</span>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={`Flag ${p.label}`}
                  onClick={() => {
                    soundFx.playClick();
                    setFlagged((f) => (f.includes(p.id) ? f.filter((x) => x !== p.id) : [...f, p.id]));
                    setMsg(null);
                  }}
                  className={`shrink-0 w-8 h-8 rounded-lg border flex items-center justify-center ${
                    on ? 'border-rose-400 bg-rose-500/20 text-rose-300' : 'border-slate-600 text-slate-300'
                  }`}
                >
                  <Flag className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
          <button
            onClick={uninstall}
            disabled={running}
            className="w-full py-2.5 rounded-xl bg-cyber-magenta text-white font-display font-black text-xs uppercase tracking-wider disabled:opacity-40"
          >
            Uninstall GameBoost
          </button>
        </div>
        <Flash msg={msg} />
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Abraham: a social-engineering phone call                           */
/* ------------------------------------------------------------------ */

interface CallChoice { text: string; kind: 'good' | 'ok' | 'bad'; next: string; note: string }
interface CallNode { line: string; flags?: string[]; choices?: CallChoice[]; end?: 'blocked' | 'tricked' }

const RED_FLAGS = [
  { id: 'unsolicited', label: 'Unsolicited call' },
  { id: 'authority', label: 'Fake authority' },
  { id: 'details', label: 'Knows your details' },
  { id: 'urgency', label: 'Time pressure' },
  { id: 'otp', label: 'Asks for a code' },
  { id: 'secret', label: 'Keep it secret' },
];

const CALL: Record<string, CallNode> = {
  start: {
    line: 'Hi Aarav! Abraham from the school IT desk. Good news: I caught a hacker trying to get into your club account from the robotics lab, Room 204. Bad news: I need to verify you right now.',
    flags: ['unsolicited', 'authority', 'details'],
    choices: [
      { text: 'Oh no, what do I need to do?', kind: 'ok', next: 'otp', note: 'He knew your name and room from your public posts. That is how pretexting builds trust.' },
      { text: 'How did you get my number?', kind: 'good', next: 'push', note: 'Good question. A real helpdesk can answer it calmly.' },
      { text: 'I will call the IT office myself.', kind: 'good', next: 'end_good', note: 'Best move: hang up and call the official number you already know.' },
    ],
  },
  push: {
    line: 'There is no time for questions! Every second you waste, the hacker digs deeper. Just verify yourself.',
    flags: ['urgency'],
    choices: [
      { text: 'Okay, okay. What do you need?', kind: 'ok', next: 'otp', note: 'Pressure is the attacker tool. It stops you from thinking.' },
      { text: 'No. Goodbye.', kind: 'good', next: 'end_good', note: 'Real support never rushes you into secrets.' },
    ],
  },
  otp: {
    line: 'Easy. You just got a 6-digit OTP by SMS. Read it to me so I can freeze the hacker. And do not tell anyone, this is a confidential incident!',
    flags: ['otp', 'urgency', 'secret'],
    choices: [
      { text: 'Read it out: "4 8 2 9 1 3".', kind: 'bad', next: 'end_bad', note: 'That code is the key to your account. Whoever has it IS you.' },
      { text: 'Let me ask my teacher first.', kind: 'good', next: 'end_good', note: 'Asking a trusted person breaks the secrecy trap.' },
      { text: 'No. An OTP is for me only. Hanging up.', kind: 'good', next: 'end_good', note: 'Perfect. No legitimate service asks you to read out an OTP.' },
    ],
  },
  end_good: {
    line: '...Aarav? Wait, do not hang up! (The line goes dead.)',
    end: 'blocked',
  },
  end_bad: {
    line: 'Perfect, thank you Aarav! (His voice suddenly sounds very different.) You have been a huge help.',
    end: 'tricked',
  },
};

const AbrahamCall: React.FC<{ onFinish: (kind: 'declined' | 'blocked' | 'tricked') => void }> = ({ onFinish }) => {
  const [stage, setStage] = useState<'ringing' | 'active' | 'ended'>('ringing');
  const [nodeId, setNodeId] = useState('start');
  const [talk, setTalk] = useState<{ who: 'abe' | 'you' | 'coach'; text: string }[]>([]);
  const [typing, setTyping] = useState(false);
  const [flags, setFlags] = useState<string[]>([]);
  const [result, setResult] = useState<'declined' | 'blocked' | 'tricked'>('blocked');
  const timers = useRef<number[]>([]);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ids = timers.current;
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [talk, typing]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const enter = (id: string) => {
    const node = CALL[id];
    setTyping(false);
    setNodeId(id);
    setTalk((t) => [...t, { who: 'abe', text: node.line }]);
    if (node.flags) setFlags((f) => [...f, ...node.flags!.filter((x) => !f.includes(x))]);
    if (node.end) {
      setResult(node.end);
      later(() => setStage('ended'), 1400);
    }
  };

  const answer = () => {
    soundFx.playClick();
    setStage('active');
    setTyping(true);
    later(() => enter('start'), 900);
  };

  const decline = () => {
    soundFx.playClick();
    setResult('declined');
    setStage('ended');
  };

  const choose = (c: CallChoice) => {
    soundFx.playClick();
    setTalk((t) => [...t, { who: 'you', text: c.text }, { who: 'coach', text: c.note }]);
    setTyping(true);
    later(() => enter(c.next), 1000);
  };

  const node = CALL[nodeId];
  const outcomeText: Record<'declined' | 'blocked' | 'tricked', string> = {
    declined: 'You declined a call from a stranger claiming to be IT. Unknown caller + official-sounding job = be careful. +10s',
    blocked: 'Scam call blocked. You never shared the OTP. +20s',
    tricked: 'You read out the OTP. In real life the attacker would now be logged in as you. −45s',
  };

  return (
    <div className="absolute inset-0 z-30 bg-gradient-to-b from-slate-900 to-black flex flex-col" role="dialog" aria-label="Incoming call from Abraham">
      <div className="pt-8 pb-3 px-4 text-center border-b border-slate-800">
        <div
          className={`w-16 h-16 mx-auto rounded-full bg-indigo-500 flex items-center justify-center text-2xl font-black text-white ${
            stage === 'ringing' ? 'bo-ring' : ''
          }`}
          aria-hidden="true"
        >
          A
        </div>
        <p className="mt-2 text-white font-bold">Abraham</p>
        <p className="text-[11px] font-mono text-slate-300">
          {stage === 'ringing' ? 'IT Desk · unknown number · calling...' : stage === 'active' ? 'IT Desk · on call' : 'Call ended'}
        </p>
        {stage === 'active' && (
          <div className="mt-2 flex flex-wrap justify-center gap-1" aria-label="Red flag radar">
            {RED_FLAGS.map((f) => (
              <span
                key={f.id}
                className={`text-[9px] font-mono px-1.5 py-0.5 rounded-full border ${
                  flags.includes(f.id) ? 'border-rose-400 bg-rose-500/20 text-rose-200' : 'border-slate-700 text-slate-400'
                }`}
              >
                {flags.includes(f.id) ? '⚑ ' : ''}
                {f.label}
              </span>
            ))}
          </div>
        )}
      </div>

      {stage === 'ringing' && (
        <div className="flex-1 flex items-end justify-center gap-10 pb-14">
          <button
            onClick={decline}
            aria-label="Decline call"
            className="w-14 h-14 rounded-full bg-rose-500 text-white flex items-center justify-center"
          >
            <PhoneOff className="w-6 h-6" aria-hidden="true" />
          </button>
          <button
            onClick={answer}
            aria-label="Answer call"
            className="w-14 h-14 rounded-full bg-emerald-500 text-black flex items-center justify-center bo-breathe"
          >
            <Phone className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>
      )}

      {stage === 'active' && (
        <>
          <div ref={scroller} className="flex-1 overflow-y-auto px-3 py-2 space-y-2" aria-live="polite">
            {talk.map((t, i) => (
              <div
                key={i}
                className={`max-w-[88%] rounded-2xl px-3 py-2 text-[12px] leading-relaxed ${
                  t.who === 'abe'
                    ? 'bg-slate-800 text-slate-100'
                    : t.who === 'you'
                    ? 'ml-auto bg-cyan-500 text-black'
                    : 'mx-auto bg-yellow-200/15 border border-yellow-300/40 text-yellow-100 text-[11px]'
                }`}
              >
                {t.who === 'coach' && <span className="font-bold">Coach: </span>}
                {t.text}
              </div>
            ))}
            {typing && <p className="text-[11px] font-mono text-slate-300">Abraham is speaking...</p>}
          </div>
          <div className="p-3 border-t border-slate-800 space-y-1.5">
            {!typing && node.choices
              ? node.choices.map((c) => (
                  <button
                    key={c.text}
                    onClick={() => choose(c)}
                    className="w-full text-left px-3 py-2 rounded-lg border border-slate-600 text-[11px] text-slate-100 hover:border-cyan-300"
                  >
                    {c.text}
                  </button>
                ))
              : <p className="text-[11px] font-mono text-slate-300 text-center">...</p>}
          </div>
        </>
      )}

      {stage === 'ended' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 text-center">
          <p className={`text-sm leading-relaxed ${result === 'tricked' ? 'text-rose-200' : 'text-emerald-200'}`}>
            {outcomeText[result]}
          </p>
          <button
            onClick={() => {
              soundFx.playClick();
              onFinish(result);
            }}
            className="px-5 py-2.5 rounded-xl bg-cyber-cyan text-black font-display font-black text-xs uppercase tracking-wider"
          >
            Back to the phone
          </button>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Ransomware strike (full-screen, clearly a harmless simulation)     */
/* ------------------------------------------------------------------ */

const FILES = [
  'Photos', 'Robotics_notes.docx', 'Hackathon_slides.pptx', 'Club_logo.png',
  'School_ID.jpg', 'Project_code.zip', 'Chats_backup.db', 'Wallpaper.png',
];

const RansomOverlay: React.FC<{
  cause: string;
  onFinish: (r: { paid: boolean; recovered: boolean; skipped: boolean }) => void;
}> = ({ cause, onFinish }) => {
  const [phase, setPhase] = useState<'glitch' | 'locked'>('glitch');
  const [enc, setEnc] = useState(0);
  const [restoredCount, setRestoredCount] = useState(0);
  const [restoring, setRestoring] = useState(false);
  const [restored, setRestored] = useState(false);
  const [disconnected, setDisconnected] = useState(false);
  const [reported, setReported] = useState(false);
  const [paid, setPaid] = useState(false);
  const [secs, setSecs] = useState(60);
  const [msg, setMsg] = useState('');

  const recovered = disconnected && restored && reported;
  const skipRef = useRef(() => {});
  skipRef.current = () => onFinish({ paid, recovered: false, skipped: true });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') skipRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (phase !== 'glitch') return;
    const t = setTimeout(() => setPhase('locked'), 2300);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'locked' || disconnected || restoring || restored || enc >= FILES.length) return;
    const t = setTimeout(() => setEnc((e) => e + 1), 650);
    return () => clearTimeout(t);
  }, [phase, disconnected, restoring, restored, enc]);

  useEffect(() => {
    if (phase !== 'locked' || secs <= 0 || recovered) return;
    const t = setTimeout(() => setSecs((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, secs, recovered]);

  useEffect(() => {
    if (!restoring) return;
    const t = setTimeout(() => {
      if (restoredCount + 1 >= enc) {
        setRestoredCount(enc);
        setRestored(true);
        setRestoring(false);
        soundFx.playSuccess();
      } else {
        setRestoredCount((c) => c + 1);
        soundFx.playKeyBlip();
      }
    }, 350);
    return () => clearTimeout(t);
  }, [restoring, restoredCount, enc]);

  const doDisconnect = () => {
    soundFx.playClick();
    setDisconnected(true);
    setMsg('Network cut. The malware can no longer spread or talk to the attacker.');
  };

  const doRestore = () => {
    if (!disconnected) {
      soundFx.playError();
      setMsg('Disconnect first. Restoring while online lets the malware lock everything again.');
      return;
    }
    soundFx.playClick();
    if (enc === 0) {
      setRestored(true);
      return;
    }
    setRestoring(true);
    setMsg('Restoring from last night clean backup...');
  };

  const doReport = () => {
    soundFx.playClick();
    setReported(true);
    setMsg('Reported to the school IT team and the cyber-crime helpline. Others can now be warned.');
  };

  const doPay = () => {
    soundFx.playError();
    setPaid(true);
    setMsg('Payment sent (pretend). Nothing unlocked. Attackers do not have to keep promises, and paying funds the next attack. −45s');
  };

  const actionBtn = (
    label: string,
    Icon: LucideIcon,
    onClick: () => void,
    done: boolean,
    danger = false
  ) => (
    <button
      type="button"
      onClick={onClick}
      disabled={done}
      className={`w-full px-3 py-2.5 rounded-lg border text-sm font-bold flex items-center gap-2 text-left disabled:opacity-60 ${
        done
          ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
          : danger
          ? 'border-rose-400 bg-rose-950/60 text-rose-100 hover:bg-rose-900'
          : 'border-slate-400 bg-slate-900 text-white hover:bg-slate-800'
      }`}
    >
      {done ? <Check className="w-4 h-4 shrink-0" aria-hidden="true" /> : <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />}
      {label}
    </button>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ransomware simulation"
      className="fixed inset-0 z-[60] bg-black text-red-100 overflow-y-auto bo-scan"
    >
      <div className="sticky top-0 z-10 bg-yellow-300 text-black text-xs sm:text-sm font-bold px-4 py-2 flex items-center justify-between gap-3">
        <span>SIMULATION ONLY. Nothing on your device is being touched. Press Esc any time.</span>
        <button
          type="button"
          autoFocus
          onClick={() => skipRef.current()}
          className="px-3 py-1 rounded bg-black text-yellow-200 shrink-0"
        >
          Exit demo
        </button>
      </div>

      {phase === 'glitch' ? (
        <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4 text-center px-6 bo-shake">
          <ShieldAlert className="w-16 h-16 text-red-500" aria-hidden="true" />
          <h2 className="text-3xl sm:text-5xl font-black text-red-500 tracking-widest">SYSTEM FAILURE</h2>
          <div className="font-mono text-xs sm:text-sm text-red-300 space-y-1">
            <p>kernel: unexpected process "boost_stage2"</p>
            <p>filesystem: access denied</p>
            <p>ENCRYPTING USER FILES...</p>
          </div>
        </div>
      ) : (
        <div className="max-w-5xl mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-4">
            <div className="flex items-center gap-3">
              <Skull className="w-10 h-10 text-red-500 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-red-400">YOUR PHONE IS LOCKED</h2>
                <p className="text-xs font-mono text-red-200">OPERATION BLACKOUT · infection source: {cause}</p>
              </div>
            </div>
            <p className="text-sm text-red-100 leading-relaxed">
              All your files have been encrypted. Pay 0.5 BTC to demo-wallet-0000 to get them back.
              <span className="block text-xs text-red-200 mt-1">(Fake demand. Do not pay real attackers: it rarely works.)</span>
            </p>
            <p className="font-mono text-lg text-red-300" aria-live="off">
              Time left to pay: {formatTime(secs)}
              {secs === 0 && <span className="text-xs ml-2">(Deadlines like this are designed to scare you.)</span>}
            </p>
            <ul className="grid grid-cols-2 gap-2" aria-label="Files">
              {FILES.map((f, i) => {
                const locked = i < enc && i >= restoredCount;
                return (
                  <li
                    key={f}
                    className={`flex items-center gap-2 px-2 py-2 rounded border text-xs font-mono ${
                      locked ? 'border-red-500 bg-red-950/60 text-red-200' : 'border-emerald-500/60 bg-emerald-950/30 text-emerald-100'
                    }`}
                  >
                    {locked ? <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    <span className="truncate">{locked ? `${f}.locked` : f}</span>
                  </li>
                );
              })}
            </ul>
            <p className="text-xs font-mono text-red-200">
              {enc} of {FILES.length} files encrypted
              {disconnected ? ' · spreading stopped' : ''}
            </p>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-lg font-black text-white">What do you do?</h3>
            {recovered ? (
              <div className="rounded-xl border-2 border-emerald-400 bg-emerald-950 p-4 text-emerald-100 space-y-3">
                <p className="font-bold flex items-center gap-2">
                  <Check className="w-5 h-5" aria-hidden="true" /> System recovered
                </p>
                <p className="text-sm leading-relaxed">
                  Disconnect, restore from a clean backup, report it. That is the playbook, and why regular backups matter.
                  {paid ? ' (Paying did not help and cost you time.)' : ''}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onFinish({ paid, recovered: true, skipped: false });
                  }}
                  className="w-full py-2.5 rounded-lg bg-emerald-400 text-black font-black text-sm"
                >
                  Back to the phone
                </button>
              </div>
            ) : (
              <>
                {actionBtn('1. Disconnect from Wi-Fi and mobile data', disconnected ? Wifi : WifiOff, doDisconnect, disconnected)}
                {actionBtn('2. Restore from last night clean backup', RotateCcw, doRestore, restored)}
                {actionBtn('3. Report to IT and the cyber-crime helpline', Flag, doReport, reported)}
                {actionBtn('Pay the ransom (0.5 BTC)', Skull, doPay, paid, true)}
                <p className="min-h-[3rem] text-xs text-red-100 leading-relaxed" aria-live="polite">{msg}</p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Win screen: Digital Smiley                                         */
/* ------------------------------------------------------------------ */

const WinScreen: React.FC<{ timeLeft: number; hintsUsed: number; recap: RecapItem[]; onClaim: () => void }> = ({
  timeLeft,
  hintsUsed,
  recap,
  onClaim,
}) => (
  <div className="h-full flex flex-col items-center justify-center gap-3 px-5 py-4 text-center bg-gradient-to-b from-slate-900 via-black to-black overflow-y-auto">
    <div className="animate-bounce motion-reduce:animate-none">
      <svg viewBox="0 0 120 120" className="w-24 h-24 drop-shadow-[0_0_18px_rgba(250,204,21,0.6)]" aria-hidden="true">
        <circle cx="60" cy="60" r="54" fill="#facc15" stroke="#ca8a04" strokeWidth="4" />
        <ellipse cx="42" cy="48" rx="7" ry="10" fill="#1c1917" />
        <ellipse cx="78" cy="48" rx="7" ry="10" fill="#1c1917" />
        <path d="M30 70 Q60 105 90 70" fill="none" stroke="#1c1917" strokeWidth="6" strokeLinecap="round" />
      </svg>
    </div>
    <div>
      <h2 className="text-xl font-display font-black text-white">Digital Smiley unlocked</h2>
      <p className="text-[11px] font-mono text-slate-300 mt-1">
        Phone secured with {formatTime(timeLeft)} left · {hintsUsed} hint{hintsUsed === 1 ? '' : 's'} used
      </p>
    </div>
    {recap.length > 0 && (
      <ul className="w-full text-left space-y-1" aria-label="What happened tonight">
        {recap.map((r, i) => (
          <li
            key={i}
            className={`text-[11px] font-mono px-2 py-1 rounded border ${
              r.tone === 'good'
                ? 'border-emerald-500/50 text-emerald-200'
                : r.tone === 'bad'
                ? 'border-rose-500/50 text-rose-200'
                : 'border-slate-600 text-slate-200'
            }`}
          >
            {r.tone === 'good' ? '✓ ' : r.tone === 'bad' ? '✗ ' : '• '}
            {r.label}
          </li>
        ))}
      </ul>
    )}
    <button
      onClick={onClaim}
      className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyber-cyan to-cyber-green text-black font-display font-black text-xs uppercase tracking-wider inline-flex items-center gap-2"
    >
      <Award className="w-4 h-4" /> Claim and return to HQ
    </button>
  </div>
);

/* ------------------------------------------------------------------ */
/*  Game                                                               */
/* ------------------------------------------------------------------ */

const APPS: { id: AppId; label: string; icon: LucideIcon; color: string }[] = [
  { id: 'social', label: 'Chirp', icon: Camera, color: 'from-pink-500 to-orange-400' },
  { id: 'network', label: 'Inspect', icon: Activity, color: 'from-cyan-500 to-blue-600' },
  { id: 'portal', label: 'Browser', icon: Globe, color: 'from-emerald-500 to-teal-600' },
  { id: 'messages', label: 'Messages', icon: MessageSquare, color: 'from-green-400 to-lime-500' },
  { id: 'trojan', label: 'GameBoost', icon: Zap, color: 'from-violet-500 to-fuchsia-500' },
];

type Overlay = null | { kind: 'call' } | { kind: 'ransom'; cause: string };

const BlackoutGame: React.FC<
  Pick<OperationBlackoutProps, 'onComplete' | 'onBackToDashboard'> & { onRetry: () => void }
> = ({ onComplete, onBackToDashboard, onRetry }) => {
  const [screen, setScreen] = useState<Screen>('lock');
  const [timeLeft, setTimeLeft] = useState(TOTAL_TIME);
  const [done, setDone] = useState<Record<AppId, boolean>>({
    social: false,
    network: false,
    portal: false,
    messages: false,
    trojan: false,
  });
  const [hintLog, setHintLog] = useState<string[]>([]);
  const [hintCursor, setHintCursor] = useState<Partial<Record<Screen, number>>>({});
  const [hintNote, setHintNote] = useState<string | null>(null);

  const [overlay, setOverlay] = useState<Overlay>(null);
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [banner, setBanner] = useState<{ notif: Notif; key: number } | null>(null);
  const [buzzing, setBuzzing] = useState(false);
  const [recap, setRecap] = useState<RecapItem[]>([]);
  const fired = useRef<Set<string>>(new Set());
  const strikeFired = useRef(false);

  const paused = overlay !== null;
  const failed = timeLeft === 0 && screen !== 'win';

  const addRecap = (label: string, tone: RecapItem['tone']) =>
    setRecap((r) => [...r, { label, tone }]);
  const adjustTime = (delta: number) =>
    setTimeLeft((t) => Math.min(TOTAL_TIME, Math.max(0, t + delta)));

  // Countdown (pauses during call and ransomware strike)
  useEffect(() => {
    if (screen === 'win' || paused) return;
    const t = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [screen, paused]);

  // Win check
  useEffect(() => {
    if (!Object.values(done).every(Boolean)) return;
    const t = setTimeout(() => {
      soundFx.playBadgeUnlock();
      setDesktopOpen(false);
      setScreen('win');
    }, 900);
    return () => clearTimeout(t);
  }, [done]);

  const triggerStrike = (cause: string) => {
    if (strikeFired.current) return;
    strikeFired.current = true;
    setBanner(null);
    setDesktopOpen(false);
    setOverlay({ kind: 'ransom', cause });
    soundFx.playError();
    vibrate([200, 100, 200, 100, 400]);
  };

  const showBanner = (n: Notif) => {
    setBanner({ notif: n, key: Date.now() });
    setBuzzing(true);
    setTimeout(() => setBuzzing(false), 650);
    soundFx.playScan();
    vibrate([120, 60, 120]);
  };

  // Live events: notifications, Abraham call, surprise strike
  useEffect(() => {
    if (screen === 'lock' || screen === 'win' || overlay || desktopOpen) return;
    const elapsed = TOTAL_TIME - timeLeft;
    const next = SCHEDULE.find((e) => !fired.current.has(e.id) && elapsed >= e.at);
    if (!next) return;
    fired.current.add(next.id);
    if (next.kind === 'notif') showBanner(next.notif);
    else if (next.kind === 'call') {
      setBanner(null);
      setOverlay({ kind: 'call' });
      setBuzzing(true);
      setTimeout(() => setBuzzing(false), 650);
      soundFx.playScan();
      vibrate([300, 150, 300, 150, 300]);
    } else triggerStrike('background payload');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, screen, overlay, desktopOpen]);

  // Banner auto-dismiss
  useEffect(() => {
    if (!banner) return;
    const key = banner.key;
    const t = setTimeout(() => {
      setBanner((b) => {
        if (b && b.key === key && b.notif.scam) addRecap(`Ignored a scam message: ${b.notif.title}`, 'neutral');
        return b && b.key === key ? null : b;
      });
    }, 9000);
    return () => clearTimeout(t);
  }, [banner]);

  const bannerAction = (action: 'report' | 'link' | 'dismiss') => {
    if (!banner) return;
    const n = banner.notif;
    setBanner(null);
    if (action === 'dismiss') {
      if (n.scam) addRecap(`Ignored a scam message: ${n.title}`, 'neutral');
      return;
    }
    if (action === 'report') {
      if (n.scam) {
        soundFx.playSuccess();
        adjustTime(8);
        addRecap(`Reported scam: ${n.title} (+8s)`, 'good');
      } else {
        soundFx.playClick();
        addRecap(`Reported a genuine message by mistake: ${n.title}`, 'neutral');
      }
      return;
    }
    // tapped the link
    soundFx.playError();
    if (n.link === 'strike') {
      adjustTime(-20);
      addRecap(`Tapped the ${n.title} link, which installed malware (-20s)`, 'bad');
      triggerStrike('malicious link');
    } else {
      adjustTime(-20);
      addRecap(`Tapped a phishing link: ${n.title} (-20s)`, 'bad');
    }
  };

  const finishRansom = (r: { paid: boolean; recovered: boolean; skipped: boolean }) => {
    setOverlay(null);
    if (r.skipped) addRecap('Skipped the ransomware demo', 'neutral');
    else if (r.paid) {
      adjustTime(-45);
      addRecap('Paid the ransom: files stayed locked (-45s)', 'bad');
    } else if (r.recovered) {
      adjustTime(15);
      addRecap('Ransomware: disconnected, restored from backup, reported (+15s)', 'good');
    }
  };

  const finishCall = (kind: 'declined' | 'blocked' | 'tricked') => {
    setOverlay(null);
    if (kind === 'declined') {
      adjustTime(10);
      addRecap('Declined a call from a stranger posing as IT (+10s)', 'good');
    } else if (kind === 'blocked') {
      adjustTime(20);
      addRecap('Abraham call: refused to share the OTP (+20s)', 'good');
    } else {
      adjustTime(-45);
      addRecap('Abraham call: read out the OTP (-45s)', 'bad');
    }
  };

  const penalty = (secs: number) => adjustTime(-secs);

  const markDone = (id: AppId) => {
    setDone((d) => ({ ...d, [id]: true }));
    setTimeout(() => {
      setScreen((s) => (s === id ? 'home' : s));
      if (id === 'network') setDesktopOpen(false);
    }, 1200);
  };

  const openApp = (id: AppId) => {
    soundFx.playClick();
    if (id === 'network') setDesktopOpen(true);
    else setScreen(id);
  };

  const requestHint = () => {
    soundFx.playClick();
    const target: Screen = desktopOpen ? 'network' : screen;
    if (target === 'home' || target === 'win') {
      setHintNote('Open an app first.');
      return;
    }
    const list = HINTS[target] ?? [];
    const idx = hintCursor[target] ?? 0;
    if (idx >= list.length) {
      setHintNote('No more hints for this screen.');
      return;
    }
    if (hintLog.length >= MAX_HINTS) {
      setHintNote('You are out of hints.');
      return;
    }
    setHintLog((l) => [...l, list[idx]]);
    setHintCursor((c) => ({ ...c, [target]: idx + 1 }));
    setHintNote(null);
  };

  const hintsLeft = MAX_HINTS - hintLog.length;
  const appProps = (id: AppId): AppProps => ({ onSolved: () => markDone(id), onPenalty: penalty });

  const renderApp = (id: AppId) => {
    if (done[id]) {
      return (
        <div className="h-full flex flex-col items-center justify-center gap-2 text-cyber-green">
          <Check className="w-10 h-10" />
          <span className="text-xs font-mono">Secured</span>
        </div>
      );
    }
    if (id === 'social') return <SocialApp {...appProps(id)} />;
    if (id === 'portal') return <PortalApp {...appProps(id)} />;
    if (id === 'messages') return <MessagesApp {...appProps(id)} />;
    if (id === 'trojan') return <TrojanApp {...appProps(id)} onStrike={() => triggerStrike('GameBoost trojan')} />;
    return null;
  };

  const showNav = screen !== 'lock' && screen !== 'win';

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-12 animate-fadeIn">
      <style>{BO_CSS}</style>

      {/* HUD */}
      <div className="bg-cyber-surface border-2 border-cyber-magenta rounded-xl p-4 shadow-neon-magenta flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-display font-black text-white text-glow-magenta">
            OPERATION BLACKOUT
          </h1>
          <p className="text-xs font-mono text-slate-300">One phone. Six minutes. Expect surprises.</p>
        </div>
        <div className="flex items-center gap-2">
          <div
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border font-mono text-sm font-bold ${
              timeLeft <= 60 ? 'border-red-500 text-red-400 animate-pulse' : 'border-slate-700 text-white'
            }`}
          >
            <Clock className="w-4 h-4" /> {formatTime(timeLeft)}
          </div>
          <button
            onClick={requestHint}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-cyber-yellow/50 text-cyber-yellow font-mono text-xs font-bold hover:bg-cyber-yellow/10"
          >
            <Lightbulb className="w-4 h-4" /> Hint ({hintsLeft}/{MAX_HINTS})
          </button>
          <button
            onClick={() => {
              soundFx.playClick();
              onBackToDashboard();
            }}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-300"
          >
            Exit
          </button>
        </div>
      </div>

      {/* Phone */}
      <div className="flex justify-center">
        <div
          className={`relative w-[340px] h-[620px] rounded-[2.5rem] border-4 border-slate-700 bg-slate-950 shadow-neon-cyan overflow-hidden flex flex-col ${
            buzzing ? 'bo-buzz' : ''
          }`}
        >
          <div className="h-6 flex items-center justify-center bg-black shrink-0">
            <div className="w-20 h-3.5 rounded-full bg-slate-900" />
          </div>

          <div className="flex-1 overflow-y-auto">
            {screen === 'lock' && <LockScreen onUnlock={() => setScreen('home')} />}

            {screen === 'home' && (
              <div className="h-full bg-gradient-to-b from-indigo-950 via-slate-950 to-black p-6">
                <div className="text-center text-white font-display font-black text-3xl mt-2 mb-6">09:41</div>
                <div className="grid grid-cols-2 gap-5 justify-items-center">
                  {APPS.map((a) => (
                    <button key={a.id} onClick={() => openApp(a.id)} className="flex flex-col items-center gap-1.5">
                      <span
                        className={`relative w-16 h-16 rounded-2xl bg-gradient-to-br ${a.color} flex items-center justify-center shadow-lg`}
                      >
                        <a.icon className="w-8 h-8 text-white" />
                        {done[a.id] && (
                          <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-cyber-green flex items-center justify-center">
                            <Check className="w-3 h-3 text-black" />
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-slate-200">{a.label}</span>
                    </button>
                  ))}
                </div>
                {done.network ? null : (
                  <p className="mt-6 text-[10px] font-mono text-slate-400 text-center flex items-center justify-center gap-1">
                    <Monitor className="w-3 h-3" aria-hidden="true" /> Inspect opens desktop mode with DevTools
                  </p>
                )}
              </div>
            )}

            {(screen === 'social' || screen === 'portal' || screen === 'messages' || screen === 'trojan') &&
              renderApp(screen)}

            {screen === 'win' && (
              <WinScreen
                timeLeft={timeLeft}
                hintsUsed={hintLog.length}
                recap={recap}
                onClaim={() => onComplete(XP_REWARD, BADGE_ID)}
              />
            )}
          </div>

          {showNav && (
            <div className="h-12 shrink-0 flex items-center justify-center border-t border-slate-800 bg-black">
              <button
                onClick={() => {
                  soundFx.playClick();
                  setScreen('home');
                }}
                aria-label="Home"
                className="w-10 h-8 rounded-full flex items-center justify-center text-slate-300 hover:text-white"
              >
                <Home className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Live notification banner */}
          {banner && !overlay && (
            <div
              key={banner.key}
              role="alert"
              className="bo-slide absolute top-8 inset-x-2 z-20 rounded-2xl bg-white/95 text-slate-900 shadow-2xl p-3"
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600 uppercase">
                <Bell className="w-3 h-3" aria-hidden="true" /> {banner.notif.app} · now
              </div>
              <p className="text-sm font-bold">{banner.notif.title}</p>
              <p className="text-xs leading-relaxed">{banner.notif.body}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {banner.notif.scam ? (
                  <>
                    <button
                      onClick={() => bannerAction('report')}
                      className="px-2.5 py-1 rounded-lg bg-fuchsia-600 text-white text-[11px] font-bold"
                    >
                      Report spam
                    </button>
                    <button
                      onClick={() => bannerAction('link')}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-900 text-[11px] font-bold"
                    >
                      Tap link
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => bannerAction('dismiss')}
                    className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-900 text-[11px] font-bold"
                  >
                    Got it
                  </button>
                )}
                {banner.notif.scam && (
                  <button
                    onClick={() => bannerAction('dismiss')}
                    className="px-2.5 py-1 rounded-lg text-slate-700 text-[11px] font-bold"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            </div>
          )}

          {overlay?.kind === 'call' && <AbrahamCall onFinish={finishCall} />}

          {failed && (
            <div className="absolute inset-0 z-40 bg-black/90 flex flex-col items-center justify-center gap-4 text-center px-8">
              <h2 className="text-2xl font-display font-black text-red-400">Time is up</h2>
              <p className="text-xs font-mono text-slate-300">The phone wiped itself. The breach stands.</p>
              <button
                onClick={onRetry}
                className="px-6 py-3 rounded-xl bg-cyber-magenta text-white font-display font-black text-xs uppercase tracking-wider"
              >
                Try again
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Hint log */}
      {(hintLog.length > 0 || hintNote) && (
        <div className="max-w-[340px] mx-auto space-y-2">
          {hintLog.map((h, i) => (
            <div
              key={i}
              className="px-3 py-2 rounded-lg border border-cyber-yellow/30 bg-cyber-yellow/5 text-[11px] font-mono text-cyber-yellow"
            >
              <span className="font-bold mr-1.5">Hint {i + 1}</span>
              {h}
            </div>
          ))}
          {hintNote && <div className="text-[11px] font-mono text-slate-300">{hintNote}</div>}
        </div>
      )}

      {desktopOpen && !overlay && (
        <DesktopBrowser
          timeLeft={timeLeft}
          solved={done.network}
          latestHint={
            (hintCursor.network ?? 0) > 0 ? (HINTS.network ?? [])[(hintCursor.network ?? 1) - 1] : null
          }
          hintsLeft={hintsLeft}
          onHint={requestHint}
          onSolved={() => markDone('network')}
          onClose={() => setDesktopOpen(false)}
        />
      )}

      {overlay?.kind === 'ransom' && <RansomOverlay cause={overlay.cause} onFinish={finishRansom} />}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Exported screen (same props as before)                             */
/* ------------------------------------------------------------------ */

export const OperationBlackout: React.FC<OperationBlackoutProps> = ({
  onComplete,
  onBackToDashboard,
}) => {
  const [attempt, setAttempt] = useState(0);
  return (
    <BlackoutGame
      key={attempt}
      onComplete={onComplete}
      onBackToDashboard={onBackToDashboard}
      onRetry={() => setAttempt((a) => a + 1)}
    />
  );
};