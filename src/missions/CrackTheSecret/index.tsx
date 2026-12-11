import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyRound, Lock, Unlock, Cpu, CheckCircle2, BookOpen, ArrowRight,
  Minus, Plus, Eye, EyeOff, Wand2, ListChecks, Check, X, Zap, Send, Lightbulb,
} from 'lucide-react';
import { soundFx } from '../../utils/audio';
import type { LogEntry } from '../../types';
import { HintDrawer } from '../../components/common/HintDrawer';
import { ConceptModal } from '../../components/common/ConceptModal';
import { TerminalLog } from '../../components/common/TerminalLog';

interface Mission04Props {
  onComplete: (xp: number, badgeId: string) => void;
  onBackToDashboard: () => void;
  isCompleted?: boolean;
}

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const INTERCEPTED = 'KHOOR';
const SOLUTION = 'HELLO';
const ATTACK_PLAINTEXT = 'THIS IS NOT SECURE';
const ATTACK_SLOW_MS = 350;
const GUESSES_PER_SECOND = 1e10; // a fast offline attack on a leaked password database

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900';

const mod26 = (n: number) => ((n % 26) + 26) % 26;

/** Caesar shift. encrypt = move forward by key, decrypt = move back by key. */
const caesar = (text: string, key: number, op: 'encrypt' | 'decrypt'): string => {
  const k = op === 'encrypt' ? key : -key;
  return text
    .split('')
    .map(ch => {
      const c = ch.charCodeAt(0);
      if (c >= 65 && c <= 90) return String.fromCharCode(mod26(c - 65 + k) + 65);
      if (c >= 97 && c <= 122) return String.fromCharCode(mod26(c - 97 + k) + 97);
      return ch;
    })
    .join('');
};

const COMMON_PASSWORDS = [
  'password', '123456', '12345678', 'qwerty', 'letmein', 'admin', 'welcome',
  'iloveyou', 'abc123', 'monkey', 'dragon', 'football', 'sunshine', 'princess',
];
const PATTERNS = ['qwerty', 'asdf', '1234', '4321', 'abcd', '0000', '1111', 'zxcv'];

type Level = { name: string; color: string; bar: string; index: number };
const LEVELS: Level[] = [
  { name: 'Very weak', color: 'text-rose-300', bar: 'bg-rose-500', index: 0 },
  { name: 'Weak', color: 'text-orange-300', bar: 'bg-orange-500', index: 1 },
  { name: 'Fair', color: 'text-yellow-200', bar: 'bg-yellow-400', index: 2 },
  { name: 'Strong', color: 'text-emerald-300', bar: 'bg-emerald-400', index: 3 },
  { name: 'Excellent', color: 'text-cyan-200', bar: 'bg-cyan-300', index: 4 },
];

interface PasswordReport {
  bits: number;
  level: Level;
  crackTime: string;
  isCommon: boolean;
  hasPattern: boolean;
  checks: { id: string; label: string; ok: boolean }[];
}

const formatDuration = (sec: number): string => {
  if (sec < 0.001) return 'instantly';
  if (sec < 1) return 'less than a second';
  if (sec < 60) return `${Math.round(sec)} seconds`;
  if (sec < 3600) return `${Math.round(sec / 60)} minutes`;
  if (sec < 86400) return `${Math.round(sec / 3600)} hours`;
  const days = sec / 86400;
  if (days < 365) return `${Math.round(days)} days`;
  const years = days / 365;
  if (years < 1000) return `${Math.round(years)} years`;
  if (years < 1e6) return `${Math.round(years / 1000).toLocaleString()} thousand years`;
  if (years < 1e9) return `${Math.round(years / 1e6).toLocaleString()} million years`;
  return 'longer than the age of the universe';
};

const evaluatePassword = (pw: string): PasswordReport => {
  const hasLower = /[a-z]/.test(pw);
  const hasUpper = /[A-Z]/.test(pw);
  const hasDigit = /[0-9]/.test(pw);
  const hasSymbol = /[^A-Za-z0-9]/.test(pw);
  const stripped = pw.toLowerCase().replace(/[0-9!@#$%^&*._-]+$/, '');
  const isCommon = pw.length > 0 && (COMMON_PASSWORDS.includes(pw.toLowerCase()) || COMMON_PASSWORDS.includes(stripped));
  const lower = pw.toLowerCase();
  const hasPattern = PATTERNS.some(p => lower.includes(p)) || /(.)\1\1/.test(pw);

  const pool = (hasLower ? 26 : 0) + (hasUpper ? 26 : 0) + (hasDigit ? 10 : 0) + (hasSymbol ? 33 : 0);
  let bits = pw.length > 0 && pool > 0 ? pw.length * Math.log2(pool) : 0;
  if (hasPattern) bits = Math.max(0, bits - 14);
  if (isCommon) bits = Math.min(bits, 12);

  let idx = 0;
  if (bits >= 80) idx = 4;
  else if (bits >= 60) idx = 3;
  else if (bits >= 40) idx = 2;
  else if (bits >= 28) idx = 1;

  const seconds = bits === 0 ? 0 : Math.pow(2, bits - 1) / GUESSES_PER_SECOND;

  return {
    bits,
    level: LEVELS[idx],
    crackTime: pw.length === 0 ? '' : formatDuration(seconds),
    isCommon,
    hasPattern,
    checks: [
      { id: 'len', label: 'At least 12 characters long', ok: pw.length >= 12 },
      { id: 'mix', label: 'Mixes upper and lower case letters', ok: hasLower && hasUpper },
      { id: 'num', label: 'Includes a number', ok: hasDigit },
      { id: 'sym', label: 'Includes a symbol (! # $ ...)', ok: hasSymbol },
      { id: 'common', label: 'Not a common password or pattern', ok: pw.length > 0 && !isCommon && !hasPattern },
    ],
  };
};

const generatePassword = (): string => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*?';
  const arr = new Uint32Array(16);
  try {
    crypto.getRandomValues(arr);
  } catch {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 4294967296);
  }
  return Array.from(arr, n => chars[n % chars.length]).join('');
};

/** One letter tile. */
const Tile: React.FC<{ ch: string; tone: 'cipher' | 'plain' | 'ok' | 'dim' }> = ({ ch, tone }) => {
  const tones = {
    cipher: 'bg-slate-900 border-fuchsia-400/70 text-fuchsia-200',
    plain: 'bg-slate-900 border-cyan-400/70 text-cyan-200',
    ok: 'bg-emerald-950 border-emerald-400 text-emerald-200',
    dim: 'bg-slate-900 border-slate-600 text-slate-300',
  };
  return (
    <span
      className={`w-9 h-11 sm:w-10 sm:h-12 rounded-lg border-2 flex items-center justify-center font-mono font-black text-lg transition-colors duration-300 ${tones[tone]}`}
    >
      {ch}
    </span>
  );
};

/** A whole message as tiles (spaces become gaps). */
const TileRow: React.FC<{ text: string; tone: 'cipher' | 'plain' | 'ok' | 'dim'; label: string }> = ({ text, tone, label }) => (
  <div role="img" aria-label={`${label}: ${text}`} className="flex flex-wrap gap-1.5">
    {text.split('').map((ch, i) =>
      ch === ' ' ? <span key={i} className="w-3" aria-hidden="true" /> : <Tile key={i} ch={ch.toUpperCase()} tone={tone} />
    )}
  </div>
);

/* ------------------------------------------------------------------ */
/*  STEPS                                                              */
/* ------------------------------------------------------------------ */

const STEP_INFO = [
  {
    id: 'read',
    title: 'Read the secret',
    heading: 'Step 1 of 4 · Read the secret message',
    idea:
      'A Caesar cipher hides a message by moving every letter forward in the alphabet by a secret number called the KEY. To read it, move every letter back by the same number.',
    todo: [
      `Look at the scrambled message: ${INTERCEPTED.split('').join(' ')}.`,
      'Use the − and + buttons (or the slider) to choose a KEY.',
      'Watch the bottom row of tiles. Stop when it spells a real English word.',
    ],
  },
  {
    id: 'send',
    title: 'Send your own',
    heading: 'Step 2 of 4 · Lock a message and send it',
    idea:
      'Both people share the same secret key. The sender locks (encrypts) the message with it and the receiver unlocks (decrypts) it with the same key. A wrong key just gives gibberish.',
    todo: [
      'Type any short message (at least 3 letters).',
      'Pick a secret KEY above 0 and watch your message turn into scrambled letters.',
      "Now play the friend: set the RECEIVER'S KEY. Match the sender's key to read the message.",
    ],
  },
  {
    id: 'attack',
    title: 'Break it',
    heading: 'Step 3 of 4 · Be the attacker',
    idea:
      'You are an attacker who does not know the key. A Caesar cipher only has 25 possible keys, so you can simply try them all. This is called a brute-force attack.',
    todo: [
      'Press "Launch attack (slow motion)" and watch each key being tried.',
      'The attack stops when one key gives a readable sentence.',
      'Then try "Real computer speed" to see how fast a computer really does this.',
    ],
  },
  {
    id: 'password',
    title: 'Password strength',
    heading: 'Step 4 of 4 · Build a password that survives',
    idea:
      'Passwords face the same problem as the Caesar cipher: the fewer possibilities, the faster they are guessed. Length and variety make the number of possibilities explode.',
    todo: [
      'Try one of the example passwords to see how weak ones fall instantly.',
      'Type your own test password (never your real one) and watch the meter.',
      'Keep going until the meter reaches "Strong" or better.',
    ],
  },
];

const HINTS: string[][] = [
  [
    'Each letter in the cipher was moved FORWARD by the key. To read it you move BACK by the key.',
    'Try KEY = 1 and 2 first. Do the bottom tiles look like a word yet?',
    'The first letter K is the 11th letter of the alphabet. Going back 3 places lands on H.',
    'Set the key to 3. K→H, H→E, O→L, O→L, R→O spells HELLO.',
  ],
  [
    'Start by typing a message such as MEET ME AT NOON.',
    'Choose a KEY greater than 0. The scrambled row changes every time you move it.',
    'The receiver needs the SAME number as the sender. Slide the receiver key until the message is readable.',
    'Both keys must match. If the receiver key is different, you only get gibberish.',
  ],
  [
    'Press "Launch attack (slow motion)". The attacker tries key 1, then 2, then 3 and so on.',
    'Look for the row that turns green. That row is a real sentence.',
    'Try "Real computer speed": all 25 keys are checked at once.',
    'Use "New secret" to get a different hidden key and try again.',
  ],
  [
    'Click "password123" first. It is on every hacker word list.',
    'Longer is stronger than clever. Each extra character multiplies the guesses needed.',
    'Mix upper case, lower case, numbers and symbols, and avoid patterns like 1234 or qwerty.',
    'Press "Generate a random one" to see what a Strong password looks like.',
  ],
];

/* ------------------------------------------------------------------ */
/*  COMPONENT                                                          */
/* ------------------------------------------------------------------ */

export const CrackTheSecretMission: React.FC<Mission04Props> = ({
  onComplete,
  onBackToDashboard,
}) => {
  const [activeStep, setActiveStep] = useState(0);
  const [showConcept, setShowConcept] = useState(false);

  // Step 1
  const [key1, setKey1] = useState(0);
  const [done1, setDone1] = useState(false);

  // Step 2
  const [plain2, setPlain2] = useState('MEET ME AT NOON');
  const [key2, setKey2] = useState(0);
  const [recvKey, setRecvKey] = useState(0);
  const [done2, setDone2] = useState(false);

  // Step 3
  const [secretKey, setSecretKey] = useState(() => 4 + Math.floor(Math.random() * 19));
  const [attempts, setAttempts] = useState<number[]>([]);
  const [running, setRunning] = useState(false);
  const [done3, setDone3] = useState(false);

  // Step 4
  const [pw, setPw] = useState('');
  const [showPw, setShowPw] = useState(true);
  const [done4, setDone4] = useState(false);

  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: '1',
      timestamp: new Date().toLocaleTimeString(),
      type: 'info',
      message: `[RADIO_INTERCEPT] Scrambled packet "${INTERCEPTED}" received on 433MHz.`,
    },
    {
      id: '2',
      timestamp: new Date().toLocaleTimeString(),
      type: 'warning',
      message: '[CIPHER] Letter-shift (Caesar) signature detected. Find the key to read it.',
    },
  ]);

  const addLog = (message: string, type: LogEntry['type']) => {
    setLogs(prev => [
      ...prev,
      { id: Math.random().toString(), timestamp: new Date().toLocaleTimeString(), type, message },
    ]);
  };

  /* ---------------- derived values ---------------- */

  const decoded1 = useMemo(() => caesar(INTERCEPTED, key1, 'decrypt'), [key1]);
  const solved1 = decoded1 === SOLUTION;

  const letters2 = plain2.replace(/[^A-Za-z]/g, '').length;
  const cipher2 = useMemo(() => caesar(plain2, key2, 'encrypt'), [plain2, key2]);
  const received2 = useMemo(() => caesar(cipher2, recvKey, 'decrypt'), [cipher2, recvKey]);
  const delivered2 = letters2 >= 3 && key2 >= 1 && recvKey === key2;

  const cipher3 = useMemo(() => caesar(ATTACK_PLAINTEXT, secretKey, 'encrypt'), [secretKey]);
  const found3 = attempts.includes(secretKey);

  const report = useMemo(() => evaluatePassword(pw), [pw]);
  const strongEnough = pw.length > 0 && report.level.index >= 3;

  /* ---------------- effects: latch completion ---------------- */

  useEffect(() => {
    if (solved1 && !done1) {
      soundFx.playSuccess();
      setDone1(true);
      addLog(`[DECODED] "${INTERCEPTED}" with KEY=${key1} reads "${SOLUTION}".`, 'success');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solved1]);

  useEffect(() => {
    if (delivered2 && !done2) {
      soundFx.playSuccess();
      setDone2(true);
      addLog(`[DELIVERED] Message locked and unlocked with the same KEY=${key2}.`, 'success');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delivered2]);

  // Slow-motion attack loop
  useEffect(() => {
    if (!running) return;
    if (attempts.includes(secretKey)) {
      setRunning(false);
      return;
    }
    const t = setTimeout(() => {
      soundFx.playKeyBlip();
      setAttempts(a => [...a, a.length + 1]);
    }, ATTACK_SLOW_MS);
    return () => clearTimeout(t);
  }, [running, attempts, secretKey]);

  useEffect(() => {
    if (found3 && !done3) {
      soundFx.playSuccess();
      setDone3(true);
      addLog(`[CRACKED] Key ${secretKey} found. "${ATTACK_PLAINTEXT}" recovered without knowing the key.`, 'success');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found3]);

  useEffect(() => {
    if (strongEnough && !done4) {
      soundFx.playSuccess();
      setDone4(true);
      addLog(`[PASSWORD] Rated "${report.level.name}" (~${Math.round(report.bits)} bits). Hard to guess.`, 'success');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strongEnough]);

  /* ---------------- steps / navigation ---------------- */

  const doneFlags = [done1, done2, done3, done4];
  const doneCount = doneFlags.filter(Boolean).length;
  const firstIncomplete = doneFlags.findIndex(d => !d);
  const unlockedUpTo = firstIncomplete === -1 ? 3 : firstIncomplete;
  const allDone = doneCount === 4;
  const info = STEP_INFO[activeStep];

  const goToStep = (i: number) => {
    if (i > unlockedUpTo) {
      soundFx.playError();
      return;
    }
    soundFx.playClick();
    setActiveStep(i);
  };

  const goNext = () => {
    soundFx.playClick();
    setActiveStep(s => Math.min(3, s + 1));
  };

  const handleFinish = () => {
    if (!allDone) {
      soundFx.playError();
      addLog('[INCOMPLETE] Finish all four steps first.', 'warning');
      return;
    }
    soundFx.playSuccess();
    onComplete(350, 'badge_m4');
  };

  /* ---------------- step 3 actions ---------------- */

  const launchSlow = () => {
    soundFx.playScan();
    setAttempts([]);
    setRunning(true);
    addLog('[ATTACK] Brute force started. Trying key 1, 2, 3 ...', 'info');
  };

  const launchFast = () => {
    soundFx.playScan();
    setRunning(false);
    setAttempts(Array.from({ length: 25 }, (_, i) => i + 1));
    addLog('[ATTACK] All 25 keys tested at computer speed in under a millisecond.', 'info');
  };

  const newSecret = () => {
    soundFx.playClick();
    setRunning(false);
    setAttempts([]);
    setSecretKey(4 + Math.floor(Math.random() * 19));
  };

  const caesarBits = Math.log2(25);
  const meterPct = Math.min(100, (report.bits / 128) * 100);
  const yourPct = Math.min(100, (report.bits / 128) * 100);
  const caesarPct = (caesarBits / 128) * 100;

  const lastLog = logs[logs.length - 1]?.message ?? '';

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 animate-fadeIn">
      <div className="sr-only" role="status" aria-live="polite">{lastLog}</div>

      {/* Header */}
      <header className="bg-cyber-surface border border-cyber-cyan/30 rounded-xl p-6 shadow-neon-cyan">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan font-bold">
                MISSION 04 // 10 MIN
              </span>
              <span className="text-xs font-mono text-cyber-cyan bg-cyber-cyan/10 px-2 py-0.5 rounded border border-cyber-cyan/30">
                OPERATIVE LEVEL
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-display font-black text-white text-glow-cyan">
              CRACK THE SECRET
            </h1>
            <p className="text-sm font-mono text-slate-300 mt-1 max-w-2xl">
              Read a secret message, lock your own, break a weak code like an attacker, then learn why strong passwords matter.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                soundFx.playClick();
                setShowConcept(true);
              }}
              className={`px-3 py-2 rounded-lg bg-cyber-dark border border-slate-600 hover:border-cyber-cyan/60 text-xs font-mono text-cyber-cyan flex items-center gap-1.5 transition-all ${focusRing}`}
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              THEORY BRIEFING
            </button>
            <button
              onClick={() => {
                soundFx.playClick();
                onBackToDashboard();
              }}
              className={`px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 hover:text-white transition-all ${focusRing}`}
            >
              DASHBOARD
            </button>
          </div>
        </div>
      </header>

      {/* Step tracker */}
      <section aria-labelledby="m4-steps-title" className="bg-cyber-surface border border-slate-700 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 id="m4-steps-title" className="text-sm font-bold text-white flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-cyber-cyan" aria-hidden="true" />
            Mission steps
            <span className="text-xs font-mono font-normal text-slate-300">({doneCount} of 4 done)</span>
          </h2>
          <button
            onClick={handleFinish}
            disabled={!allDone}
            className={`px-5 py-2 rounded-lg bg-gradient-to-r from-cyber-cyan to-cyber-green text-black font-display font-black text-xs tracking-wide hover:shadow-neon-green transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 ${focusRing}`}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            {allDone ? 'COMPLETE MISSION 04 & CLAIM BADGE' : 'Finish all steps to complete'}
          </button>
        </div>

        <ol className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {STEP_INFO.map((s, i) => {
            const locked = i > unlockedUpTo;
            const isActive = i === activeStep;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => goToStep(i)}
                  aria-current={isActive ? 'step' : undefined}
                  aria-disabled={locked}
                  className={`w-full text-left rounded-lg border p-3 flex items-center gap-2 transition-all ${focusRing} ${
                    doneFlags[i]
                      ? 'border-emerald-500/60 bg-emerald-950/30'
                      : isActive
                      ? 'border-cyan-400 bg-cyan-950/40'
                      : locked
                      ? 'border-slate-700 bg-black/20 cursor-not-allowed'
                      : 'border-slate-600 bg-black/20 hover:border-cyan-400/60'
                  }`}
                >
                  <span
                    className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${
                      doneFlags[i] ? 'bg-emerald-400 text-slate-950' : isActive ? 'bg-cyan-300 text-slate-950' : 'bg-slate-700 text-slate-200'
                    }`}
                    aria-hidden="true"
                  >
                    {doneFlags[i] ? <Check className="w-3.5 h-3.5" /> : locked ? <Lock className="w-3 h-3" /> : i + 1}
                  </span>
                  <span className={`text-sm font-semibold ${doneFlags[i] ? 'text-emerald-200' : locked ? 'text-slate-400' : 'text-white'}`}>
                    {s.title}
                  </span>
                  <span className="sr-only">
                    {doneFlags[i] ? '(completed)' : locked ? '(locked)' : isActive ? '(current step)' : '(available)'}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main column */}
        <div className="lg:col-span-8 space-y-6">

          {/* Instructions card */}
          <section aria-labelledby="m4-instr-title" className="bg-cyber-surface border border-cyan-400/40 rounded-xl p-5 space-y-4">
            <h2 id="m4-instr-title" className="text-base font-display font-black text-white">{info.heading}</h2>
            <div className="rounded-lg bg-black/30 border border-slate-600 p-3 text-sm text-slate-100 leading-relaxed flex gap-2">
              <Lightbulb className="w-4 h-4 text-yellow-300 shrink-0 mt-1" aria-hidden="true" />
              <p>
                <span className="font-bold text-yellow-200">The idea: </span>
                {info.idea}
              </p>
            </div>
            <div>
              <p className="text-xs font-mono font-bold text-cyan-200 mb-1.5">WHAT TO DO</p>
              <ol className="space-y-1.5">
                {info.todo.map((t, i) => (
                  <li key={i} className="flex gap-2 text-sm text-slate-100">
                    <span className="w-5 h-5 shrink-0 rounded-full bg-cyan-300 text-slate-950 text-xs font-bold flex items-center justify-center mt-0.5" aria-hidden="true">
                      {i + 1}
                    </span>
                    <span>{t}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* ---------------- STEP 1 ---------------- */}
          {activeStep === 0 && (
            <section aria-label="Step 1 activity" className="bg-cyber-surface border border-slate-700 rounded-xl p-5 space-y-5">
              {/* Message columns */}
              <div>
                <p className="text-xs font-mono font-bold text-fuchsia-200 mb-2">SCRAMBLED MESSAGE (what you intercepted)</p>
                <div className="flex flex-wrap gap-2">
                  {INTERCEPTED.split('').map((ch, i) => (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <Tile ch={ch} tone="cipher" />
                      <span className="text-[11px] font-mono text-yellow-200 flex items-center gap-0.5" aria-hidden="true">
                        ↓ back {key1}
                      </span>
                      <Tile ch={decoded1[i]} tone={solved1 ? 'ok' : 'plain'} />
                    </div>
                  ))}
                </div>
                <p className="text-xs font-mono font-bold text-cyan-200 mt-2">REAL MESSAGE (what you decoded)</p>
              </div>

              {/* Key control */}
              <div className="bg-black/40 rounded-xl border border-slate-600 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm font-bold text-white flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-yellow-300" aria-hidden="true" />
                    Secret KEY
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease key"
                      onClick={() => { soundFx.playKeyBlip(); setKey1(k => mod26(k - 1)); }}
                      className={`w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center ${focusRing}`}
                    >
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <span className="w-14 text-center text-2xl font-mono font-black text-yellow-200" aria-live="polite">{key1}</span>
                    <button
                      type="button"
                      aria-label="Increase key"
                      onClick={() => { soundFx.playKeyBlip(); setKey1(k => mod26(k + 1)); }}
                      className={`w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center ${focusRing}`}
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <label htmlFor="m4-key1" className="sr-only">Key from 0 to 25</label>
                <input
                  id="m4-key1"
                  type="range"
                  min={0}
                  max={25}
                  value={key1}
                  onChange={e => { soundFx.playKeyBlip(); setKey1(parseInt(e.target.value, 10)); }}
                  className="w-full accent-yellow-300 cursor-pointer"
                />
                {/* Worked example */}
                <p className="text-xs font-mono text-slate-200 leading-relaxed">
                  Example, first letter: <strong>K</strong> is letter #{INTERCEPTED.charCodeAt(0) - 64} of the alphabet.
                  Going back {key1} gives letter #{mod26(INTERCEPTED.charCodeAt(0) - 65 - key1) + 1}, which is{' '}
                  <strong>{decoded1[0]}</strong>.
                </p>
              </div>

              {/* Alphabet strip */}
              <div>
                <p className="text-xs font-mono font-bold text-slate-200 mb-1.5">LETTER MAP FOR KEY {key1} (top letter becomes the bottom letter)</p>
                <div className="bg-black/50 p-2 rounded-lg border border-slate-700 overflow-x-auto" role="img" aria-label={`Alphabet map: each letter moved back ${key1} places`}>
                  <div className="flex gap-1 w-max">
                    {ALPHABET.split('').map(ch => {
                      const used = INTERCEPTED.includes(ch);
                      return (
                        <div key={ch} className="flex flex-col items-center gap-1">
                          <span className={`w-6 text-center text-xs font-mono font-bold rounded ${used ? 'bg-fuchsia-400 text-slate-950' : 'text-slate-300'}`}>{ch}</span>
                          <span className="text-slate-400 text-[10px]" aria-hidden="true">↓</span>
                          <span className={`w-6 text-center text-xs font-mono font-bold rounded ${used ? 'bg-cyan-300 text-slate-950' : 'text-yellow-200'}`}>
                            {caesar(ch, key1, 'decrypt')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div aria-live="polite" className={`rounded-lg border p-3 text-sm flex items-center gap-2 ${solved1 ? 'border-emerald-400 bg-emerald-950/40 text-emerald-100' : 'border-slate-600 bg-black/30 text-slate-100'}`}>
                {solved1 ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Decoded! With key {key1}, "{INTERCEPTED}" reads "{SOLUTION}".
                  </>
                ) : (
                  <>Reads "{decoded1}" so far. Not a real word yet, so keep moving the key.</>
                )}
              </div>
            </section>
          )}

          {/* ---------------- STEP 2 ---------------- */}
          {activeStep === 1 && (
            <section aria-label="Step 2 activity" className="bg-cyber-surface border border-slate-700 rounded-xl p-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Sender */}
                <div className="rounded-xl border border-fuchsia-400/50 bg-black/30 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Lock className="w-4 h-4 text-fuchsia-300" aria-hidden="true" />
                    You (the sender)
                  </h3>
                  <div>
                    <label htmlFor="m4-plain" className="text-xs font-mono text-slate-200 block mb-1">Your message</label>
                    <input
                      id="m4-plain"
                      value={plain2}
                      maxLength={20}
                      onChange={e => setPlain2(e.target.value.toUpperCase())}
                      placeholder="Type a message"
                      className={`w-full bg-black/70 border border-slate-500 rounded-lg px-3 py-2 text-sm font-mono text-cyan-200 tracking-wider ${focusRing}`}
                    />
                  </div>
                  <div>
                    <label htmlFor="m4-key2" className="text-xs font-mono text-slate-200 flex justify-between mb-1">
                      <span>Secret key</span>
                      <span className="font-bold text-yellow-200">{key2}</span>
                    </label>
                    <input
                      id="m4-key2"
                      type="range"
                      min={0}
                      max={25}
                      value={key2}
                      onChange={e => { soundFx.playKeyBlip(); setKey2(parseInt(e.target.value, 10)); }}
                      className="w-full accent-yellow-300 cursor-pointer"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-mono font-bold text-fuchsia-200 mb-1.5">Sent over the internet (scrambled)</p>
                    {plain2.trim() ? <TileRow text={cipher2} tone="cipher" label="Scrambled message" /> : <p className="text-xs text-slate-300">Type a message to begin.</p>}
                  </div>
                </div>

                {/* Receiver */}
                <div className="rounded-xl border border-cyan-400/50 bg-black/30 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Unlock className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                    Your friend (the receiver)
                  </h3>
                  <div>
                    <label htmlFor="m4-rkey" className="text-xs font-mono text-slate-200 flex justify-between mb-1">
                      <span>Receiver's key</span>
                      <span className="font-bold text-yellow-200">{recvKey}</span>
                    </label>
                    <input
                      id="m4-rkey"
                      type="range"
                      min={0}
                      max={25}
                      value={recvKey}
                      onChange={e => { soundFx.playKeyBlip(); setRecvKey(parseInt(e.target.value, 10)); }}
                      className="w-full accent-cyan-300 cursor-pointer"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-mono font-bold text-cyan-200 mb-1.5">What your friend sees</p>
                    {plain2.trim() ? (
                      <TileRow text={received2} tone={delivered2 ? 'ok' : 'plain'} label="Unlocked message" />
                    ) : (
                      <p className="text-xs text-slate-300">Waiting for a message.</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs font-mono text-slate-300" aria-hidden="true">
                <Send className="w-3.5 h-3.5" /> Same key on both sides = readable. Different keys = gibberish.
              </div>

              <div aria-live="polite" className={`rounded-lg border p-3 text-sm ${delivered2 ? 'border-emerald-400 bg-emerald-950/40 text-emerald-100' : 'border-slate-600 bg-black/30 text-slate-100'}`}>
                {delivered2 ? (
                  <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />Message delivered. Both sides used key {key2}.</span>
                ) : letters2 < 3 ? (
                  'Type at least 3 letters to continue.'
                ) : key2 === 0 ? (
                  'A key of 0 changes nothing. Slide the sender key above 0.'
                ) : (
                  `The receiver is using key ${recvKey}, but the message was locked with a different key. Adjust the receiver's key.`
                )}
              </div>
            </section>
          )}

          {/* ---------------- STEP 3 ---------------- */}
          {activeStep === 2 && (
            <section aria-label="Step 3 activity" className="bg-cyber-surface border border-slate-700 rounded-xl p-5 space-y-4">
              <div>
                <p className="text-xs font-mono font-bold text-fuchsia-200 mb-2">INTERCEPTED MESSAGE (key unknown)</p>
                <TileRow text={cipher3} tone="cipher" label="Intercepted message" />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={launchSlow}
                  disabled={running}
                  className={`px-4 py-2 rounded-lg bg-cyber-magenta/20 border border-cyber-magenta/60 text-fuchsia-100 text-xs font-mono font-bold hover:bg-cyber-magenta/30 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 ${focusRing}`}
                >
                  <Cpu className="w-4 h-4" aria-hidden="true" />
                  Launch attack (slow motion)
                </button>
                <button
                  type="button"
                  onClick={launchFast}
                  disabled={running}
                  className={`px-4 py-2 rounded-lg bg-cyan-400/15 border border-cyan-400/60 text-cyan-100 text-xs font-mono font-bold hover:bg-cyan-400/25 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 ${focusRing}`}
                >
                  <Zap className="w-4 h-4" aria-hidden="true" />
                  Real computer speed
                </button>
                <button
                  type="button"
                  onClick={newSecret}
                  disabled={running}
                  className={`px-4 py-2 rounded-lg bg-slate-800 text-slate-100 text-xs font-mono font-bold hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
                >
                  New secret
                </button>
              </div>

              {/* Progress */}
              <div>
                <div className="flex justify-between text-xs font-mono text-slate-200 mb-1">
                  <span>Keys tried</span>
                  <span>{found3 ? Math.min(attempts.length, secretKey) : attempts.length} / 25</span>
                </div>
                <div className="h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700" aria-hidden="true">
                  <div
                    className={`h-full transition-all duration-300 ${found3 ? 'bg-emerald-400' : 'bg-fuchsia-400'}`}
                    style={{ width: `${((found3 ? Math.min(attempts.length, secretKey) : attempts.length) / 25) * 100}%` }}
                  />
                </div>
              </div>

              {/* Attempts */}
              <div className="max-h-72 overflow-y-auto bg-black/60 rounded-lg border border-slate-700 p-2 font-mono text-xs space-y-1" tabIndex={0} aria-label="Attack attempts, newest first">
                {attempts.length === 0 && (
                  <p className="text-slate-300 p-2">No attempts yet. Press a launch button above.</p>
                )}
                {[...attempts].reverse().map(k => {
                  const hit = k === secretKey;
                  return (
                    <div
                      key={k}
                      className={`flex items-center justify-between gap-2 px-2 py-1 rounded ${
                        hit ? 'bg-emerald-950 border border-emerald-400 text-emerald-100 font-bold' : 'text-slate-200'
                      }`}
                    >
                      <span className="text-slate-300 w-16 shrink-0">Key {k}</span>
                      <span className="flex-1 tracking-wider break-all">{caesar(cipher3, k, 'decrypt')}</span>
                      {hit ? (
                        <span className="text-[10px] bg-emerald-400 text-slate-950 px-1.5 rounded font-bold shrink-0">READABLE</span>
                      ) : (
                        <X className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                      )}
                    </div>
                  );
                })}
              </div>

              <div aria-live="polite" className={`rounded-lg border p-3 text-sm ${found3 ? 'border-emerald-400 bg-emerald-950/40 text-emerald-100' : 'border-slate-600 bg-black/30 text-slate-100'}`}>
                {found3 ? (
                  <span className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Cracked! The key was {secretKey}. With only 25 keys to try, a computer finishes everything in under a millisecond. A secret that can be guessed this quickly is not a secret.
                    </span>
                  </span>
                ) : running ? (
                  'Attacker is testing keys...'
                ) : (
                  'Waiting for you to launch the attack.'
                )}
              </div>
            </section>
          )}

          {/* ---------------- STEP 4 ---------------- */}
          {activeStep === 3 && (
            <section aria-label="Step 4 activity" className="bg-cyber-surface border border-slate-700 rounded-xl p-5 space-y-5">
              <div className="rounded-lg bg-yellow-950/30 border border-yellow-500/50 p-3 text-xs text-yellow-100 leading-relaxed">
                <strong>Practice only.</strong> Never type a password you really use. This tool only estimates strength, and anything you type stays on this page.
              </div>

              <div>
                <label htmlFor="m4-pw" className="text-xs font-mono font-bold text-slate-100 block mb-1">TEST PASSWORD</label>
                <div className="flex gap-2">
                  <input
                    id="m4-pw"
                    type={showPw ? 'text' : 'password'}
                    value={pw}
                    onChange={e => setPw(e.target.value)}
                    spellCheck={false}
                    autoComplete="off"
                    placeholder="Type a test password..."
                    className={`flex-1 min-w-0 bg-black/70 border border-slate-500 rounded-lg px-3 py-2 text-base font-mono text-cyan-200 ${focusRing}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(s => !s)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className={`px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 ${focusRing}`}
                  >
                    {showPw ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 mt-2">
                  <span className="text-xs font-mono text-slate-300 self-center">Try:</span>
                  {['password123', 'Summer2024!', 'blue pancake rocket violin'].map(ex => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => { soundFx.playClick(); setPw(ex); }}
                      className={`text-xs font-mono px-2.5 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 ${focusRing}`}
                    >
                      {ex}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => { soundFx.playScan(); setPw(generatePassword()); }}
                    className={`text-xs font-mono px-2.5 py-1 rounded-full bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-100 border border-cyan-400/60 flex items-center gap-1 ${focusRing}`}
                  >
                    <Wand2 className="w-3 h-3" aria-hidden="true" />
                    Generate a random one
                  </button>
                </div>
              </div>

              {/* Strength meter */}
              <div aria-live="polite">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-mono font-bold text-slate-100">STRENGTH</span>
                  <span className={`text-sm font-mono font-black ${pw ? report.level.color : 'text-slate-300'}`}>
                    {pw ? report.level.name : 'Type to begin'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
                  {LEVELS.map(l => (
                    <div key={l.name} className={`h-2.5 rounded-full ${pw && report.level.index >= l.index ? l.bar : 'bg-slate-700'}`} />
                  ))}
                </div>
                {pw && (
                  <p className="mt-3 text-sm text-slate-100 leading-relaxed">
                    A fast attacker (10 billion guesses per second) would crack this in{' '}
                    <strong className={report.level.color}>{report.crackTime}</strong>.
                    {report.isCommon && ' It appears on common password lists, so it would be guessed almost at once.'}
                    {!report.isCommon && report.hasPattern && ' Predictable patterns (like 1234 or aaa) make it easier to guess.'}
                  </p>
                )}
              </div>

              {/* Checklist */}
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {report.checks.map(c => (
                  <li key={c.id} className={`flex items-center gap-2 text-sm ${c.ok ? 'text-emerald-200' : 'text-slate-300'}`}>
                    {c.ok ? <Check className="w-4 h-4 shrink-0" aria-hidden="true" /> : <X className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />}
                    {c.label}
                    <span className="sr-only">{c.ok ? '(met)' : '(not met)'}</span>
                  </li>
                ))}
              </ul>

              {/* Keyspace comparison */}
              <div className="rounded-xl bg-black/40 border border-slate-600 p-4 space-y-3">
                <p className="text-xs font-mono font-bold text-slate-100">HOW MANY GUESSES? (bars show "bits": every +1 bit doubles the work)</p>
                {[
                  { label: 'Caesar cipher (25 keys)', bits: caesarBits, pct: caesarPct, bar: 'bg-fuchsia-400' },
                  { label: 'Your password', bits: report.bits, pct: yourPct, bar: pw ? report.level.bar : 'bg-slate-600' },
                  { label: 'Modern encryption (AES-128)', bits: 128, pct: 100, bar: 'bg-cyan-300' },
                ].map(r => (
                  <div key={r.label}>
                    <div className="flex justify-between text-xs font-mono text-slate-200 mb-1">
                      <span>{r.label}</span>
                      <span>{Math.round(r.bits)} bits</span>
                    </div>
                    <div className="h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700" aria-hidden="true">
                      <div className={`h-full ${r.bar} transition-all duration-500`} style={{ width: `${Math.max(2, r.pct)}%` }} />
                    </div>
                  </div>
                ))}
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  This is a simplified estimate that assumes random characters. Real passphrases are only strong if the words are chosen at random.
                </p>
              </div>

              <div aria-live="polite" className={`rounded-lg border p-3 text-sm ${done4 ? 'border-emerald-400 bg-emerald-950/40 text-emerald-100' : 'border-slate-600 bg-black/30 text-slate-100'}`}>
                {done4 ? (
                  <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />Strong password built. Longer and more varied means exponentially harder to crack.</span>
                ) : (
                  'Goal: reach "Strong" or better. Try making it longer and mixing letter types.'
                )}
              </div>
            </section>
          )}

          {/* Step footer: continue */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-xs font-mono text-slate-300">
              {doneFlags[activeStep] ? 'Step complete.' : 'Complete this step to move on.'}
            </p>
            {activeStep < 3 && (
              <button
                type="button"
                onClick={goNext}
                disabled={!doneFlags[activeStep]}
                className={`px-5 py-2 rounded-lg bg-cyber-cyan text-black font-display font-black text-xs tracking-wide disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 ${doneFlags[activeStep] ? 'animate-pulse motion-reduce:animate-none' : ''} ${focusRing}`}
              >
                Next step
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {allDone && (
            <section className="rounded-xl border border-emerald-400 bg-emerald-950/30 p-5 text-sm text-emerald-100 space-y-2" aria-label="Mission summary">
              <p className="font-bold flex items-center gap-2"><CheckCircle2 className="w-4 h-4" aria-hidden="true" />All four steps done. What you learned:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>A cipher turns readable text into scrambled text using a key.</li>
                <li>A small number of possible keys can be broken by trying all of them.</li>
                <li>Passwords work the same way: longer and more varied means far more possibilities to guess.</li>
              </ul>
              <p>Press "Complete mission 04" at the top to claim your badge.</p>
            </section>
          )}
        </div>

        {/* Side column */}
        <div className="lg:col-span-4 space-y-6">
          <HintDrawer hints={HINTS[activeStep]} />
          <TerminalLog logs={logs} title="MISSION_04 // CIPHER_TELEMETRY" maxHeight="max-h-60" />
        </div>
      </div>

      <ConceptModal
        isOpen={showConcept}
        onClose={() => setShowConcept(false)}
        title="CRYPTOGRAPHY: CIPHERS, KEYS & PASSWORD STRENGTH"
        conceptName="Keyspace: why more possibilities means more security"
        points={[
          {
            title: 'Plaintext vs Ciphertext',
            desc: 'Plaintext is the readable original message. Ciphertext is the scrambled version produced by an algorithm and a secret key.',
          },
          {
            title: 'Why the Caesar cipher is weak',
            desc: 'It has only 25 possible keys, so an attacker can try them all (brute force) in less than a millisecond. Security depends on how many keys an attacker must try, called the keyspace.',
          },
          {
            title: 'Passwords are keys too',
            desc: 'Each extra character, and each extra kind of character, multiplies the number of guesses needed. Long, random and unique passwords push the cracking time from seconds to centuries. Common passwords and patterns get tried first.',
          },
          {
            title: 'Modern cryptography (AES)',
            desc: 'Modern ciphers like AES use keys with 2^128 to 2^256 possibilities, which makes brute force impossible with current computers. Never invent your own cipher.',
          },
        ]}
        takeaway="More possible keys means more time for an attacker. Use long, random, unique passwords (a password manager helps) and standard, tested encryption."
      />
    </div>
  );
};