import React, { useEffect, useState } from 'react';
import {
  X, Bug, FileWarning, Gift, Lock, Database,
  ChevronLeft, ChevronRight, Check, RotateCcw, SkipForward,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { soundFx } from '../utils/audio';

interface AttackBriefingModalProps {
  onClose: () => void;
}

/* ------------------------------------------------------------------ */
/*  Content                                                            */
/* ------------------------------------------------------------------ */

interface AttackPage {
  id: string;
  title: string;
  tag: string;
  icon: LucideIcon;
  iconColor: string; // full class strings so Tailwind keeps them
  border: string;
  summary: string;
  how: string[];
  defend: string[];
  example?: string;
}

const ATTACK_PAGES: AttackPage[] = [
  {
    id: 'malware',
    title: 'Malware',
    tag: 'The umbrella term',
    icon: Bug,
    iconColor: 'text-cyber-cyan',
    border: 'border-cyber-cyan/40',
    summary:
      'Malware is any software built to harm a device, steal data or take control of a system. Viruses, trojans and ransomware are all kinds of malware, alongside worms and spyware.',
    how: [
      'Arrives through email attachments, fake downloads, malicious ads or infected USB drives.',
      'Runs quietly once opened and often hides from the user.',
      'May steal passwords, watch activity or lock files.',
    ],
    defend: [
      'Keep the operating system and apps updated.',
      'Install software only from official sources.',
      'Run antivirus and think before opening attachments.',
    ],
  },
  {
    id: 'virus',
    title: 'Virus',
    tag: 'Needs a host file',
    icon: FileWarning,
    iconColor: 'text-cyber-yellow',
    border: 'border-cyber-yellow/40',
    summary:
      'A virus attaches itself to a legitimate file or program. It spreads when someone runs or shares the infected file.',
    how: [
      'Needs a host file and a person to run it.',
      'Copies itself into other files and devices.',
      'Can corrupt files, slow systems or deliver other malware.',
    ],
    defend: [
      'Scan downloads and removable drives.',
      'Avoid cracked or pirated software.',
      'Keep offline backups of important work.',
    ],
    example: 'The 1986 Brain virus is often cited as the first PC virus. It spread on floppy disks.',
  },
  {
    id: 'trojan',
    title: 'Trojan',
    tag: 'Disguised as something useful',
    icon: Gift,
    iconColor: 'text-cyber-green',
    border: 'border-cyber-green/40',
    summary:
      'A trojan pretends to be something useful, like a free game or a PDF tool, but carries a hidden payload. Unlike a virus it does not copy itself. It relies on you installing it.',
    how: [
      'Disguised as a useful app, crack or update.',
      'Once installed, it can open a backdoor, steal data or install more malware.',
      'Often spread by email and fake download sites.',
    ],
    defend: [
      'Download from official stores and check the publisher.',
      'Do not run installers from unknown links.',
      'Use a standard account for daily work, not an admin account.',
    ],
    example:
      'Emotet began as a banking trojan and later became a way to deliver other malware, until a coordinated takedown in 2021.',
  },
  {
    id: 'ransomware',
    title: 'Ransomware',
    tag: 'Attacks availability',
    icon: Lock,
    iconColor: 'text-cyber-magenta',
    border: 'border-cyber-magenta/40',
    summary:
      'Ransomware encrypts your files and demands payment for the key. The data still exists, but you cannot use it.',
    how: [
      'Usually enters through phishing emails or unpatched systems.',
      'Encrypts files, then shows a ransom note.',
      'Some groups also steal data first and threaten to publish it.',
    ],
    defend: [
      'Keep offline, tested backups.',
      'Patch systems promptly.',
      'Report incidents to your IT team or the authorities. Paying does not guarantee your files come back.',
    ],
    example: 'WannaCry in 2017 spread worldwide and disrupted hospitals, including in the UK.',
  },
];

const SQL_PAGE_INDEX = ATTACK_PAGES.length; // last page is the simulation
const TOTAL_PAGES = ATTACK_PAGES.length + 1;

/* ------------------------------------------------------------------ */
/*  SQL injection visualization (pre-run, nothing to type)             */
/* ------------------------------------------------------------------ */

type Mode = 'vulnerable' | 'secure';
type Tone = 'ok' | 'bad' | 'warn';

interface Seg { kind: 'sql' | 'input' | 'dead'; text: string }
interface RowCheck { username: string; match: boolean; why: string }
interface Outcome { tone: Tone; title: string; detail: string }
interface ModeResult {
  query: Seg[];
  params?: string[];
  rows: RowCheck[];
  outcome: Outcome;
  takeaway: string;
}
interface Scenario {
  id: string;
  label: string;
  attack: boolean;
  user: string;
  pass: string;
  vulnerable: ModeResult;
  secure: ModeResult;
}

const Q_START = "SELECT * FROM users WHERE username = '";
const Q_MID = "' AND password = '";
const Q_END = "'";
const Q_PARAM = 'SELECT * FROM users WHERE username = ? AND password = ?';

const secureQuery = (u: string, p: string) => ({
  query: [{ kind: 'sql', text: Q_PARAM }] as Seg[],
  params: [JSON.stringify(u), JSON.stringify(p)],
});

const SCENARIOS: Scenario[] = [
  {
    id: 'normal',
    label: 'Normal login',
    attack: false,
    user: 'aarav',
    pass: 'robot123',
    vulnerable: {
      query: [
        { kind: 'sql', text: Q_START },
        { kind: 'input', text: 'aarav' },
        { kind: 'sql', text: Q_MID },
        { kind: 'input', text: 'robot123' },
        { kind: 'sql', text: Q_END },
      ],
      rows: [
        { username: 'admin', match: false, why: "username is not 'aarav'" },
        { username: 'aarav', match: true, why: 'username and password both match' },
      ],
      outcome: { tone: 'ok', title: 'Welcome, aarav', detail: 'Exactly one row matched, so the login is valid.' },
      takeaway: 'With ordinary input, the pasted text behaves like data and nothing unusual happens.',
    },
    secure: {
      ...secureQuery('aarav', 'robot123'),
      rows: [
        { username: 'admin', match: false, why: "username is not 'aarav'" },
        { username: 'aarav', match: true, why: 'username and password both match' },
      ],
      outcome: { tone: 'ok', title: 'Welcome, aarav', detail: 'Exactly one row matched, so the login is valid.' },
      takeaway: 'Safe code gives the same result for honest users.',
    },
  },
  {
    id: 'wrong',
    label: 'Wrong password',
    attack: false,
    user: 'aarav',
    pass: 'wrong',
    vulnerable: {
      query: [
        { kind: 'sql', text: Q_START },
        { kind: 'input', text: 'aarav' },
        { kind: 'sql', text: Q_MID },
        { kind: 'input', text: 'wrong' },
        { kind: 'sql', text: Q_END },
      ],
      rows: [
        { username: 'admin', match: false, why: "username is not 'aarav'" },
        { username: 'aarav', match: false, why: 'password does not match' },
      ],
      outcome: { tone: 'warn', title: 'Login failed', detail: 'No row matched, so access is denied.' },
      takeaway: 'This is what a failed login should look like. The attacks below break exactly this check.',
    },
    secure: {
      ...secureQuery('aarav', 'wrong'),
      rows: [
        { username: 'admin', match: false, why: "username is not 'aarav'" },
        { username: 'aarav', match: false, why: 'password does not match' },
      ],
      outcome: { tone: 'warn', title: 'Login failed', detail: 'No row matched, so access is denied.' },
      takeaway: 'Same denial as before.',
    },
  },
  {
    id: 'comment',
    label: "Attack: comment out the check",
    attack: true,
    user: "admin'--",
    pass: 'anything',
    vulnerable: {
      query: [
        { kind: 'sql', text: Q_START },
        { kind: 'input', text: "admin'--" },
        { kind: 'dead', text: Q_MID },
        { kind: 'dead', text: 'anything' },
        { kind: 'dead', text: Q_END },
      ],
      rows: [
        { username: 'admin', match: true, why: "username = 'admin' is true, and the password check is ignored" },
        { username: 'aarav', match: false, why: "username is not 'admin'" },
      ],
      outcome: {
        tone: 'bad',
        title: 'Logged in as admin without the password',
        detail: 'The -- marker turned the password check into a comment.',
      },
      takeaway: "The attacker's quote closed the text early, and -- told the database to ignore the rest of the query.",
    },
    secure: {
      ...secureQuery("admin'--", 'anything'),
      rows: [
        { username: 'admin', match: false, why: "no username is exactly the text admin'--" },
        { username: 'aarav', match: false, why: "no username is exactly the text admin'--" },
      ],
      outcome: {
        tone: 'warn',
        title: 'Login failed',
        detail: 'The quote and dashes were treated as plain text. The attack failed.',
      },
      takeaway: 'Parameters travel separately from the SQL, so they can only ever be data.',
    },
  },
  {
    id: 'always-true',
    label: 'Attack: always-true condition',
    attack: true,
    user: 'admin',
    pass: "' OR '1'='1",
    vulnerable: {
      query: [
        { kind: 'sql', text: Q_START },
        { kind: 'input', text: 'admin' },
        { kind: 'sql', text: Q_MID },
        { kind: 'input', text: "' OR '1'='1" },
        { kind: 'sql', text: Q_END },
      ],
      rows: [
        { username: 'admin', match: true, why: "'1'='1' is always true, so the OR makes the whole condition true" },
        { username: 'aarav', match: true, why: "'1'='1' is always true, so the OR makes the whole condition true" },
      ],
      outcome: {
        tone: 'bad',
        title: 'Every row matched, and the app logs in as the first: admin',
        detail: 'The attacker added a condition that is true for every row.',
      },
      takeaway: 'The pink text is no longer data. It became part of the query logic.',
    },
    secure: {
      ...secureQuery('admin', "' OR '1'='1"),
      rows: [
        { username: 'admin', match: false, why: "password is not exactly the text ' OR '1'='1" },
        { username: 'aarav', match: false, why: "username is not 'admin'" },
      ],
      outcome: {
        tone: 'warn',
        title: 'Login failed',
        detail: 'The input was compared as a plain password and did not match. The attack failed.',
      },
      takeaway: 'Parameterized queries remove the whole problem instead of trying to filter bad characters.',
    },
  },
];

const STEPS = 4;
const STEP_MS = 1500;
const ATTACK_IDS = SCENARIOS.filter((s) => s.attack).map((s) => s.id);

const TONE_CLASS: Record<Tone, string> = {
  ok: 'border-cyber-green/60 bg-cyber-green/10 text-cyber-green',
  bad: 'border-red-500/60 bg-red-500/10 text-red-300',
  warn: 'border-cyber-yellow/60 bg-cyber-yellow/10 text-cyber-yellow',
};

const StepCard: React.FC<{ n: number; title: string; children: React.ReactNode }> = ({ n, title, children }) => (
  <div className="rounded-xl border border-slate-800 bg-black/40 p-4 space-y-2 animate-fadeIn">
    <div className="flex items-center gap-2">
      <span className="w-5 h-5 rounded bg-cyber-cyan text-black text-[11px] font-bold flex items-center justify-center">
        {n}
      </span>
      <span className="text-xs font-display font-bold text-white">{title}</span>
    </div>
    {children}
  </div>
);

const SqlInjectionLab: React.FC = () => {
  const [mode, setMode] = useState<Mode>('vulnerable');
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [stage, setStage] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [seen, setSeen] = useState<string[]>([]);

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const result = scenario[mode];

  // Auto-advance one step at a time while playing
  useEffect(() => {
    if (!playing) return;
    if (stage >= STEPS) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStage((s) => s + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, stage]);

  // When the last step appears: record it and play a matching sound
  useEffect(() => {
    if (stage !== STEPS) return;
    const key = `${mode}:${scenarioId}`;
    setSeen((prev) => (prev.includes(key) ? prev : [...prev, key]));
    if (result.outcome.tone === 'bad') soundFx.playGlitch();
    else if (scenario.attack || result.outcome.tone === 'ok') soundFx.playSuccess();
    else soundFx.playError();
  }, [stage, mode, scenarioId, scenario.attack, result.outcome.tone]);

  const restart = () => {
    soundFx.playClick();
    setStage(1);
    setPlaying(true);
  };

  const step = () => {
    soundFx.playClick();
    setPlaying(false);
    setStage((s) => Math.min(STEPS, s + 1));
  };

  const pickScenario = (id: string) => {
    soundFx.playClick();
    setScenarioId(id);
    setStage(1);
    setPlaying(true);
  };

  const pickMode = (m: Mode) => {
    soundFx.playClick();
    setMode(m);
    setStage(1);
    setPlaying(true);
  };

  const sawAttackWork = seen.some((k) => k.startsWith('vulnerable:') && ATTACK_IDS.includes(k.split(':')[1]));
  const sawBlocked = seen.some((k) => k.startsWith('secure:') && ATTACK_IDS.includes(k.split(':')[1]));

  const segClass: Record<Seg['kind'], string> = {
    sql: 'text-slate-300',
    input: 'text-cyber-magenta font-bold',
    dead: 'text-slate-600 line-through',
  };

  return (
    <div className="space-y-4">
      <p className="text-xs sm:text-sm font-mono text-slate-300 leading-relaxed">
        Sites ask a database a question using what you type. When that text is pasted straight into the query, it can
        change the question itself. This is the Injection category in the OWASP Top 10. Pick a scenario and watch it run.
        Nothing here touches a real database.
      </p>

      {/* Code version */}
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Code version">
        {(['vulnerable', 'secure'] as Mode[]).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => pickMode(m)}
            className={`py-2 rounded-lg border text-xs font-mono font-bold transition-all ${
              mode === m
                ? m === 'vulnerable'
                  ? 'border-red-500 bg-red-500/15 text-red-300'
                  : 'border-cyber-green bg-cyber-green/15 text-cyber-green'
                : 'border-slate-700 text-slate-400 hover:border-slate-500'
            }`}
          >
            {m === 'vulnerable' ? 'Vulnerable code' : 'Secure code (parameterized)'}
          </button>
        ))}
      </div>

      {/* Scenario picker */}
      <div className="flex flex-wrap gap-2">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            onClick={() => pickScenario(s.id)}
            className={`px-3 py-1.5 rounded-full border text-[11px] font-mono transition-all ${
              scenarioId === s.id
                ? s.attack
                  ? 'border-cyber-magenta bg-cyber-magenta/20 text-white'
                  : 'border-cyber-cyan bg-cyber-cyan/20 text-white'
                : s.attack
                  ? 'border-cyber-magenta/40 text-cyber-magenta hover:border-cyber-magenta'
                  : 'border-slate-700 text-slate-300 hover:border-slate-500'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Playback controls */}
      <div className="flex items-center gap-2">
        <button
          onClick={restart}
          className="px-3 py-1.5 rounded-lg border border-slate-700 text-[11px] font-mono text-slate-200 hover:border-cyber-cyan flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Replay
        </button>
        <button
          onClick={step}
          disabled={stage >= STEPS}
          className="px-3 py-1.5 rounded-lg border border-slate-700 text-[11px] font-mono text-slate-200 hover:border-cyber-cyan flex items-center gap-1.5 disabled:opacity-30 disabled:pointer-events-none"
        >
          <SkipForward className="w-3.5 h-3.5" /> Next step
        </button>
        <span className="text-[11px] font-mono text-slate-500 ml-auto">
          Step {stage} of {STEPS}
        </span>
      </div>

      {/* Visualization flow */}
      <div className="space-y-3">
        <StepCard n={1} title="What the user submits">
          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="rounded-lg bg-black/60 border border-slate-700 px-3 py-2">
              <div className="text-slate-500">username</div>
              <div className="text-white break-all">{scenario.user}</div>
            </div>
            <div className="rounded-lg bg-black/60 border border-slate-700 px-3 py-2">
              <div className="text-slate-500">password</div>
              <div className="text-white break-all">{scenario.pass}</div>
            </div>
          </div>
        </StepCard>

        {stage >= 2 && (
          <StepCard n={2} title="Query the server builds">
            <code className="block text-[11px] font-mono leading-relaxed break-words">
              {result.query.map((seg, i) => (
                <span key={i} className={segClass[seg.kind]}>
                  {seg.text}
                </span>
              ))}
            </code>
            {mode === 'secure' && result.params ? (
              <div className="text-[11px] font-mono text-slate-400 space-y-0.5">
                <div>
                  param 1 = <span className="text-cyber-green">{result.params[0]}</span>
                </div>
                <div>
                  param 2 = <span className="text-cyber-green">{result.params[1]}</span>
                </div>
                <p className="text-[10px] text-slate-500 pt-1">Sent separately from the SQL, so it can only be data.</p>
              </div>
            ) : (
              <p className="text-[10px] font-mono text-slate-500">
                <span className="text-cyber-magenta">Pink</span> is what the user typed.{' '}
                <span className="text-slate-600 line-through">Struck through</span> is ignored by the database.
              </p>
            )}
          </StepCard>
        )}

        {stage >= 3 && (
          <StepCard n={3} title="Database checks each row">
            <div className="space-y-1.5">
              {result.rows.map((r) => {
                const bad = scenario.attack && mode === 'vulnerable' && r.match;
                return (
                  <div
                    key={r.username}
                    className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px] font-mono ${
                      r.match
                        ? bad
                          ? 'border-red-500/50 bg-red-500/10 text-red-300'
                          : 'border-cyber-green/50 bg-cyber-green/10 text-cyber-green'
                        : 'border-slate-800 text-slate-400'
                    }`}
                  >
                    {r.match ? <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" /> : <X className="w-3.5 h-3.5 mt-0.5 shrink-0" />}
                    <span>
                      <span className="font-bold">{r.username}</span>: {r.why}
                    </span>
                  </div>
                );
              })}
            </div>
          </StepCard>
        )}

        {stage >= 4 && (
          <StepCard n={4} title="What the app does">
            <div className={`rounded-lg border p-3 space-y-1 ${TONE_CLASS[result.outcome.tone]}`}>
              <div className="text-xs font-bold">{result.outcome.title}</div>
              <p className="text-[11px] font-mono leading-relaxed">{result.outcome.detail}</p>
            </div>
            <p className="text-[11px] font-mono text-cyber-cyan leading-relaxed">{result.takeaway}</p>
          </StepCard>
        )}
      </div>

      {/* Progress */}
      <div className="flex flex-wrap gap-2 text-[11px] font-mono">
        <span
          className={`px-2.5 py-1 rounded-full border flex items-center gap-1 ${
            sawAttackWork ? 'border-red-500/60 text-red-300' : 'border-slate-700 text-slate-500'
          }`}
        >
          {sawAttackWork && <Check className="w-3 h-3" />} Saw an attack work on vulnerable code
        </span>
        <span
          className={`px-2.5 py-1 rounded-full border flex items-center gap-1 ${
            sawBlocked ? 'border-cyber-green/60 text-cyber-green' : 'border-slate-700 text-slate-500'
          }`}
        >
          {sawBlocked && <Check className="w-3 h-3" />} Saw it fail on secure code
        </span>
      </div>

      {sawAttackWork && sawBlocked && (
        <div className="rounded-lg border border-cyber-green/60 bg-cyber-green/10 p-3 text-xs font-mono text-cyber-green leading-relaxed">
          The fix is not filtering odd characters. It is keeping data and SQL separate with parameterized queries, and
          giving the database account only the permissions it needs.
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Modal                                                              */
/* ------------------------------------------------------------------ */

export const AttackBriefingModal: React.FC<AttackBriefingModalProps> = ({ onClose }) => {
  const [pageIdx, setPageIdx] = useState(0);
  const isLast = pageIdx === TOTAL_PAGES - 1;
  const isSql = pageIdx === SQL_PAGE_INDEX;
  const page = isSql ? null : ATTACK_PAGES[pageIdx];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const next = () => {
    soundFx.playClick();
    if (isLast) onClose();
    else setPageIdx((i) => i + 1);
  };

  const back = () => {
    soundFx.playClick();
    setPageIdx((i) => Math.max(0, i - 1));
  };

  const Icon = isSql ? Database : page!.icon;
  const iconColor = isSql ? 'text-cyber-magenta' : page!.iconColor;
  const title = isSql ? 'SQL injection' : page!.title;
  const tag = isSql ? 'Animated walkthrough' : page!.tag;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Attack briefings"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-cyber-surface border border-cyber-cyan/40 rounded-xl shadow-neon-cyan overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-cyber-border shrink-0">
          <span className="text-xs font-mono text-cyber-muted">
            Attack briefing {pageIdx + 1} of {TOTAL_PAGES}
          </span>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div key={pageIdx} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-black/50 border border-slate-800">
              <Icon className={`w-6 h-6 ${iconColor}`} />
            </div>
            <div>
              <h2 className="text-2xl font-display font-black text-white">{title}</h2>
              <div className="text-xs font-mono text-cyber-cyan">{tag}</div>
            </div>
          </div>

          {isSql ? (
            <SqlInjectionLab />
          ) : (
            page && (
              <>
                <p className="text-xs sm:text-sm font-mono text-slate-300 leading-relaxed">{page.summary}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className={`rounded-xl border ${page.border} bg-black/40 p-4`}>
                    <h3 className="text-sm font-display font-bold text-white mb-2">How it works</h3>
                    <ul className="space-y-2 text-xs font-mono text-slate-300 leading-relaxed list-disc pl-4">
                      {page.how.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-cyber-green/40 bg-black/40 p-4">
                    <h3 className="text-sm font-display font-bold text-white mb-2">How to defend</h3>
                    <ul className="space-y-2 text-xs font-mono text-slate-300 leading-relaxed list-disc pl-4">
                      {page.defend.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {page.example && (
                  <p className="text-xs font-mono text-cyber-yellow leading-relaxed">
                    <span className="font-bold">In the real world: </span>
                    {page.example}
                  </p>
                )}
              </>
            )
          )}
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-cyber-border shrink-0">
          <button
            onClick={back}
            disabled={pageIdx === 0}
            className="px-4 py-2 rounded-lg border border-slate-700 text-xs font-mono text-slate-300 hover:text-white hover:border-slate-500 flex items-center gap-1 disabled:opacity-30 disabled:pointer-events-none"
          >
            <ChevronLeft className="w-4 h-4" /> BACK
          </button>

          <div className="flex items-center gap-2" role="tablist" aria-label="Briefing pages">
            {Array.from({ length: TOTAL_PAGES }).map((_, i) => (
              <button
                key={i}
                role="tab"
                aria-selected={i === pageIdx}
                aria-label={`Go to page ${i + 1}`}
                onClick={() => {
                  soundFx.playClick();
                  setPageIdx(i);
                }}
                className={`h-2 rounded-full transition-all ${
                  i === pageIdx ? 'w-6 bg-cyber-cyan' : 'w-2 bg-slate-700 hover:bg-slate-500'
                }`}
              />
            ))}
          </div>

          <button
            onClick={next}
            className="px-4 py-2 rounded-lg bg-cyber-cyan/10 border border-cyber-cyan/40 text-cyber-cyan text-xs font-display font-black uppercase tracking-wider hover:bg-cyber-cyan/20 flex items-center gap-1"
          >
            {isLast ? 'CLOSE' : 'NEXT'}
            {!isLast && <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};