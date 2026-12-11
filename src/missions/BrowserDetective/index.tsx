import React, { useState } from 'react';
import {
  Radio, Server, AlertTriangle, CheckCircle2, Code, BookOpen, Check,
  Lock, RotateCw, ArrowLeft, ArrowRight, Terminal, X, ShieldCheck, ListChecks,
} from 'lucide-react';
import { soundFx } from '../../utils/audio';
import type { LogEntry, NetworkLogItem } from '../../types';
import { HintDrawer } from '../../components/common/HintDrawer';
import { ConceptModal } from '../../components/common/ConceptModal';
import { TerminalLog } from '../../components/common/TerminalLog';

interface Mission02Props {
  onComplete: (xp: number, badgeId: string) => void;
  onBackToDashboard: () => void;
  isCompleted?: boolean;
}

/* ------------------------------------------------------------------ */
/*  CONSTANTS & HELPERS                                                */
/* ------------------------------------------------------------------ */

type AvatarColor = 'cyan' | 'green' | 'magenta' | 'yellow';
type DetailTab = 'headers' | 'payload' | 'response';

interface ProfileData {
  username: string;
  bio: string;
  avatar: AvatarColor;
}

const HOST = 'school-portal.internal.net';
const PAGE_URL = `https://${HOST}/profile`;
const API_PATH = '/api/v1/user/profile';

const INITIAL_PROFILE: ProfileData = {
  username: 'alex_matrix',
  bio: 'Robotics engineer & cybersecurity recruit.',
  avatar: 'cyan',
};

/** Static class map (Tailwind cannot see dynamically built class names). */
const AVATAR_STYLES: Record<AvatarColor, { bg: string; label: string }> = {
  cyan: { bg: 'bg-cyan-400', label: 'Cyan' },
  green: { bg: 'bg-emerald-400', label: 'Green' },
  magenta: { bg: 'bg-fuchsia-400', label: 'Magenta' },
  yellow: { bg: 'bg-yellow-300', label: 'Yellow' },
};

const DETAIL_TABS: { id: DetailTab; label: string }[] = [
  { id: 'headers', label: 'Headers' },
  { id: 'payload', label: 'Payload' },
  { id: 'response', label: 'Response' },
];

type FieldLevel = 'safe' | 'warn' | 'critical';

/** What the player learns when they click a field in the Response tab. */
const FIELD_INFO: Record<string, { level: FieldLevel; text: string }> = {
  id: { level: 'safe', text: 'Public record identifier. Normal to see in a profile response.' },
  username: { level: 'safe', text: 'The display name the user chose. Expected.' },
  avatar: { level: 'safe', text: 'A theme preference. Expected.' },
  bio: { level: 'safe', text: 'Text the user typed into their own profile. Expected.' },
  role: { level: 'safe', text: 'Account type. Low risk.' },
  updatedAt: { level: 'safe', text: 'Timestamp metadata. Low risk.' },
  serverClusterNode: {
    level: 'warn',
    text: 'Reveals internal server naming. It is not a credential, but it helps an attacker map your infrastructure. Keep looking for something worse.',
  },
  internalNote: {
    level: 'critical',
    text: 'Contains an emergency recovery PIN. Credentials and internal notes must never be sent to the browser.',
  },
};

const LEVEL_STYLES: Record<FieldLevel, { box: string; label: string }> = {
  safe: { box: 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200', label: 'Safe' },
  warn: { box: 'border-yellow-500/60 bg-yellow-950/40 text-yellow-200', label: 'Suspicious' },
  critical: { box: 'border-rose-400 bg-rose-950/50 text-rose-100', label: 'Critical leak' },
};

const DIAGNOSIS_OPTIONS = [
  {
    id: 0,
    text: 'It is fine as long as the webpage does not show the text on screen.',
    correct: false,
    feedback: 'Hiding a field in the page changes nothing. The data still travels in the response, and DevTools shows it.',
  },
  {
    id: 1,
    text: 'Anyone who opens DevTools can read the raw JSON, whatever the page displays.',
    correct: true,
    feedback: 'Correct. Hiding data in the UI is not security. The server must decide what leaves the building.',
  },
  {
    id: 2,
    text: 'Hackers cannot read JSON because HTTP is completely encrypted.',
    correct: false,
    feedback: 'Encryption protects data in transit, but the browser decrypts it. The user (or malware on their machine) sees everything the server sent.',
  },
];

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900';

const stamp = () =>
  `${new Date().toLocaleTimeString()}.${Math.floor(Math.random() * 900 + 100)}`;

/** Builds one simulated request/response pair. */
const buildRequest = (
  method: 'GET' | 'POST',
  data: ProfileData,
  patched: boolean,
  id: string
): NetworkLogItem => ({
  id,
  method,
  url: API_PATH,
  status: 200,
  statusText: 'OK',
  timestamp: stamp(),
  requestHeaders:
    method === 'GET'
      ? {
          Host: HOST,
          'User-Agent': 'CyberQuestBrowser/2.4 (X11; CyberOS)',
          Accept: 'application/json',
        }
      : {
          Host: HOST,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
  ...(method === 'POST'
    ? { requestBody: { username: data.username, avatar: data.avatar, bio: data.bio } }
    : {}),
  responseHeaders: {
    'Content-Type': 'application/json; charset=utf-8',
    Server: 'Kestrel/8.0 (Unix)',
    'Cache-Control': 'no-store',
  },
  responseBody: {
    id: 'usr_9021',
    username: data.username,
    avatar: data.avatar,
    bio: data.bio,
    role: 'student',
    ...(patched
      ? {}
      : {
          internalNote: 'CONFIDENTIAL: Emergency recovery PIN: 9812 - Do not expose to client!',
          serverClusterNode: 'node-us-east-04.corp',
        }),
    ...(method === 'POST' ? { updatedAt: new Date().toISOString() } : {}),
  },
  hasVulnerability: !patched,
});

/* ------------------------------------------------------------------ */
/*  COMPONENT                                                          */
/* ------------------------------------------------------------------ */

export const BrowserDetectiveMission: React.FC<Mission02Props> = ({
  onComplete,
  onBackToDashboard,
}) => {
  // Web page state: what the user is typing vs what the "server" has saved
  const [draft, setDraft] = useState<ProfileData>(INITIAL_PROFILE);
  const [saved, setSaved] = useState<ProfileData>(INITIAL_PROFILE);
  const [pageNotice, setPageNotice] = useState('');

  // Browser / DevTools state
  const [devtoolsOpen, setDevtoolsOpen] = useState(false);
  const [devtoolsOpened, setDevtoolsOpened] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>('headers');
  const [selectedTrafficId, setSelectedTrafficId] = useState('req_1');
  const [inspected, setInspected] = useState<{ key: string; level: FieldLevel; text: string } | null>(null);

  // Mission progress
  const [backendFixApplied, setBackendFixApplied] = useState(false);
  const [identifiedLeak, setIdentifiedLeak] = useState(false);
  const [explanationChosen, setExplanationChosen] = useState<number | null>(null);
  const [diagnosisChoice, setDiagnosisChoice] = useState<number | null>(null);
  const [verifiedFixedRequest, setVerifiedFixedRequest] = useState(false);
  const [showConcept, setShowConcept] = useState(false);

  // Simulated network traffic (newest first)
  const [trafficLogs, setTrafficLogs] = useState<NetworkLogItem[]>(() => [
    buildRequest('GET', INITIAL_PROFILE, false, 'req_1'),
  ]);

  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: '1',
      timestamp: new Date().toLocaleTimeString(),
      type: 'info',
      message: '[BROWSER] Student portal loaded. Page request recorded.',
    },
    {
      id: '2',
      timestamp: new Date().toLocaleTimeString(),
      type: 'info',
      message: '[GUIDE] Open DevTools from the browser toolbar to start investigating.',
    },
  ]);

  const addLog = (message: string, type: LogEntry['type']) => {
    setLogs(prev => [
      ...prev,
      {
        id: Math.random().toString(),
        timestamp: new Date().toLocaleTimeString(),
        type,
        message,
      },
    ]);
  };

  const selectedItem = trafficLogs.find(t => t.id === selectedTrafficId) || trafficLogs[0];
  const diagnosed = explanationChosen === 1;
  const missionCompleted = identifiedLeak && diagnosed && verifiedFixedRequest;

  /* ---------------- handlers ---------------- */

  const toggleDevtools = () => {
    soundFx.playClick();
    const next = !devtoolsOpen;
    setDevtoolsOpen(next);
    if (next && !devtoolsOpened) {
      setDevtoolsOpened(true);
      addLog('[DEVTOOLS] Network panel opened. Select a request to inspect it.', 'success');
    }
  };

  /** Used by both "Save changes" (POST) and the reload button (GET). */
  const sendRequest = (method: 'GET' | 'POST') => {
    const data = method === 'POST' ? draft : saved;
    if (method === 'POST') setSaved(draft);

    const req = buildRequest(
      method,
      data,
      backendFixApplied,
      `req_${Date.now()}_${Math.floor(Math.random() * 1000)}`
    );
    setTrafficLogs(prev => [req, ...prev]);
    setSelectedTrafficId(req.id);
    setInspected(null);
    setPageNotice(method === 'POST' ? 'Profile saved.' : 'Page reloaded.');

    if (backendFixApplied) {
      soundFx.playSuccess();
      setVerifiedFixedRequest(true);
      addLog(`[HTTP 200 OK] ${method} ${API_PATH} returned a clean payload.`, 'success');
    } else {
      soundFx.playError();
      addLog(`[HTTP 200 OK] ${method} ${API_PATH} sent extra internal fields to the browser.`, 'danger');
    }
  };

  const handleSelectField = (key: string) => {
    const info = FIELD_INFO[key] ?? { level: 'safe' as FieldLevel, text: 'Unrecognised field.' };
    setInspected({ key, ...info });
    if (key === 'internalNote') {
      soundFx.playSuccess();
      if (!identifiedLeak) {
        setIdentifiedLeak(true);
        addLog("[VULNERABILITY IDENTIFIED] Field 'internalNote' exposes a recovery PIN.", 'success');
      }
    } else {
      soundFx.playClick();
      addLog(`[INSPECT] Field '${key}': ${info.level === 'warn' ? 'suspicious, keep looking.' : 'looks normal.'}`, 'info');
    }
  };

  const handleDiagnosis = (optId: number) => {
    const opt = DIAGNOSIS_OPTIONS.find(o => o.id === optId);
    if (!opt) return;
    setDiagnosisChoice(optId);
    if (opt.correct) {
      soundFx.playSuccess();
      setExplanationChosen(1);
      addLog('[CORRECT DIAGNOSIS] Client-side hiding is not security; the server must restrict data.', 'success');
    } else {
      soundFx.playError();
      addLog('[INCORRECT] Remember: DevTools shows everything sent over the wire.', 'danger');
    }
  };

  const handleToggleFix = () => {
    if (!diagnosed) return;
    soundFx.playClick();
    setBackendFixApplied(b => !b);
    addLog(`[SERVER CONFIG] Response sanitizer ${!backendFixApplied ? 'ENABLED' : 'DISABLED'}`, 'info');
  };

  const handleFinish = () => {
    if (!missionCompleted) {
      soundFx.playError();
      addLog('[INCOMPLETE] Finish all four steps first.', 'warning');
      return;
    }
    soundFx.playSuccess();
    onComplete(350, 'badge_m2');
  };

  const onTabKeyDown = (e: React.KeyboardEvent) => {
    const idx = DETAIL_TABS.findIndex(t => t.id === detailTab);
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % DETAIL_TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + DETAIL_TABS.length) % DETAIL_TABS.length;
    else return;
    e.preventDefault();
    const next = DETAIL_TABS[nextIdx].id;
    setDetailTab(next);
    document.getElementById(`dt-tab-${next}`)?.focus();
  };

  /* ---------------- derived step data ---------------- */

  const steps = [
    {
      id: 'open',
      title: 'Open DevTools',
      instruction: 'Click the DevTools button in the browser toolbar. The Network panel lists every request the page makes.',
      done: devtoolsOpened,
    },
    {
      id: 'inspect',
      title: 'Find the leaked field',
      instruction: 'Select a request, open its Response tab, and click fields one at a time. Ask: would a normal user ever need this?',
      done: identifiedLeak,
    },
    {
      id: 'diagnose',
      title: 'Explain the risk',
      instruction: 'Pick the reason this is dangerous in the Diagnosis panel.',
      done: diagnosed,
    },
    {
      id: 'patch',
      title: 'Patch and verify',
      instruction: 'Turn on the server sanitizer, then save the profile or reload the page and check the new response is clean.',
      done: verifiedFixedRequest,
    },
  ];
  const doneCount = steps.filter(s => s.done).length;
  const currentStepIndex = steps.findIndex(s => !s.done);
  const progressPct = Math.round((doneCount / steps.length) * 100);

  const hints = [
    'Use the DevTools button in the browser toolbar, then stay on the Network tab.',
    'Click "Save changes" or the reload button on the page to create more requests. Each one shows up in the Network list.',
    'Select a request, switch to the Response tab, and click fields one by one to inspect them.',
    'The field holding a recovery PIN is the critical leak. The page never displays it, yet it still reaches your browser.',
    'After the diagnosis, enable the server sanitizer, then save or reload and confirm the new response no longer contains that field.',
  ];

  const lastLog = logs[logs.length - 1]?.message ?? '';

  /* ---------------- render ---------------- */

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 animate-fadeIn">
      {/* Screen reader announcements for every log message */}
      <div className="sr-only" role="status" aria-live="polite">{lastLog}</div>

      {/* Mission header */}
      <header className="bg-cyber-surface border border-cyber-cyan/30 rounded-xl p-6 shadow-neon-cyan">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan font-bold">
                Mission 02 · 15 min
              </span>
              <span className="text-xs font-mono text-cyber-cyan bg-cyber-cyan/10 px-2 py-0.5 rounded border border-cyber-cyan/30">
                Operative level
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-display font-black text-white text-glow-cyan">
              Eavesdrop on your browser
            </h1>
            <p className="text-sm font-mono text-slate-300 mt-1 max-w-2xl">
              A student portal looks harmless on screen. Open DevTools, read the traffic behind the page, and fix what the server is giving away.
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
              Theory briefing
            </button>
            <button
              onClick={() => {
                soundFx.playClick();
                onBackToDashboard();
              }}
              className={`px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 hover:text-white transition-all ${focusRing}`}
            >
              Dashboard
            </button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ============ LEFT: EMBEDDED BROWSER ============ */}
        <section
          aria-label="Simulated web browser"
          className="lg:col-span-8 rounded-xl overflow-hidden border border-slate-600 shadow-panel bg-slate-900 self-start"
        >
          {/* Title bar + tab strip */}
          <div className="bg-slate-950 px-3 pt-2 flex items-end gap-3">
            <div className="flex gap-1.5 pb-2.5" aria-hidden="true">
              <span className="w-3 h-3 rounded-full bg-rose-500" />
              <span className="w-3 h-3 rounded-full bg-amber-400" />
              <span className="w-3 h-3 rounded-full bg-emerald-500" />
            </div>
            <div
              className="flex items-center gap-2 bg-slate-800 border border-slate-600 border-b-0 rounded-t-lg px-3 py-1.5 text-xs text-slate-100 max-w-[17rem]"
              aria-label="Open tab: Student Portal, Edit Profile"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-300 shrink-0" aria-hidden="true" />
              <span className="truncate">Student Portal – Edit profile</span>
              <X className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
            </div>
          </div>

          {/* Toolbar: nav buttons, address bar, DevTools toggle */}
          <div className="bg-slate-800 px-3 py-2 flex items-center gap-2 border-b border-slate-700">
            <button
              type="button"
              aria-disabled="true"
              aria-label="Back (unavailable in this simulation)"
              className="p-1.5 rounded text-slate-500 cursor-not-allowed"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-disabled="true"
              aria-label="Forward (unavailable in this simulation)"
              className="p-1.5 rounded text-slate-500 cursor-not-allowed"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => sendRequest('GET')}
              aria-label="Reload page (sends a new GET request)"
              title="Reload page"
              className={`p-1.5 rounded text-slate-200 hover:bg-slate-700 ${focusRing}`}
            >
              <RotateCw className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex-1 flex items-center gap-2 bg-slate-950 border border-slate-600 rounded-full px-3 py-1.5 min-w-0">
              <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <input
                readOnly
                value={PAGE_URL}
                aria-label="Address bar (read only)"
                className="bg-transparent text-xs font-mono text-slate-200 w-full min-w-0 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={toggleDevtools}
              aria-expanded={devtoolsOpen}
              aria-controls="devtools-panel"
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 border transition-all ${focusRing} ${
                devtoolsOpen
                  ? 'bg-cyan-300 text-slate-950 border-cyan-200'
                  : 'bg-slate-900 text-cyan-200 border-cyan-500/60 hover:bg-slate-700'
              } ${currentStepIndex === 0 ? 'animate-pulse motion-reduce:animate-none' : ''}`}
            >
              <Terminal className="w-4 h-4" aria-hidden="true" />
              DevTools
            </button>
          </div>

          {/* Page viewport (light, like a real website) */}
          <div
            className="bg-slate-50 text-slate-900 max-h-[26rem] overflow-y-auto"
            tabIndex={0}
            aria-label="Web page content: Student Portal"
          >
            <div className="bg-indigo-700 text-white px-5 py-3 flex items-center justify-between">
              <span className="font-bold tracking-tight">Westbridge Student Portal</span>
              <nav aria-label="Portal sections" className="flex gap-4 text-sm">
                <span className="text-indigo-200">Dashboard</span>
                <span className="font-semibold underline underline-offset-4" aria-current="page">Profile</span>
                <span className="text-indigo-200">Grades</span>
              </nav>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-5 gap-6">
              {/* Form */}
              <div className="md:col-span-3 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Edit your profile</h2>

                <div>
                  <label htmlFor="m2-username" className="block text-sm font-medium text-slate-800 mb-1">
                    Username
                  </label>
                  <input
                    id="m2-username"
                    type="text"
                    value={draft.username}
                    onChange={e => setDraft(d => ({ ...d, username: e.target.value }))}
                    className="w-full bg-white border border-slate-400 rounded-md px-3 py-2 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                  />
                </div>

                <div>
                  <label htmlFor="m2-bio" className="block text-sm font-medium text-slate-800 mb-1">
                    Bio or motto
                  </label>
                  <textarea
                    id="m2-bio"
                    value={draft.bio}
                    onChange={e => setDraft(d => ({ ...d, bio: e.target.value }))}
                    rows={2}
                    className="w-full bg-white border border-slate-400 rounded-md px-3 py-2 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                  />
                </div>

                <div>
                  <span id="m2-avatar-label" className="block text-sm font-medium text-slate-800 mb-1">
                    Avatar colour
                  </span>
                  <div role="radiogroup" aria-labelledby="m2-avatar-label" className="flex flex-wrap gap-2">
                    {(Object.keys(AVATAR_STYLES) as AvatarColor[]).map(color => {
                      const active = draft.avatar === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            soundFx.playClick();
                            setDraft(d => ({ ...d, avatar: color }));
                          }}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm border focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                            active
                              ? 'border-indigo-700 bg-indigo-50 text-indigo-900 font-semibold'
                              : 'border-slate-400 bg-white text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          <span className={`w-4 h-4 rounded-full border border-slate-500 ${AVATAR_STYLES[color].bg}`} aria-hidden="true" />
                          {AVATAR_STYLES[color].label}
                          {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => sendRequest('POST')}
                    className="px-4 py-2 rounded-md bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-600"
                  >
                    Save changes
                  </button>
                  <span role="status" className="text-sm text-emerald-700 font-medium">
                    {pageNotice}
                  </span>
                </div>
              </div>

              {/* What the user sees */}
              <aside className="md:col-span-2" aria-label="Profile preview">
                <div className="rounded-lg border border-slate-300 bg-white p-4 text-center shadow-sm">
                  <div
                    className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold text-slate-900 border-2 border-slate-600 ${AVATAR_STYLES[saved.avatar].bg}`}
                    aria-hidden="true"
                  >
                    {saved.username.charAt(0).toUpperCase() || '?'}
                  </div>
                  <p className="mt-2 font-bold text-slate-900 break-words">{saved.username || 'Unnamed'}</p>
                  <p className="text-sm text-slate-700 break-words">{saved.bio}</p>
                  <p className="mt-2 text-xs text-slate-600">Role: student</p>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  This is everything the page shows. Nothing here looks private.
                </p>
              </aside>
            </div>
          </div>

          {/* Docked DevTools */}
          {devtoolsOpen && (
            <div id="devtools-panel" className="border-t-4 border-slate-600 bg-slate-950 text-slate-200">
              {/* DevTools top bar */}
              <div className="flex items-center justify-between bg-slate-900 border-b border-slate-700 px-3">
                <div className="flex items-center" role="tablist" aria-label="DevTools panels">
                  <span className="px-3 py-2 text-xs text-slate-500" aria-hidden="true">Elements</span>
                  <span className="px-3 py-2 text-xs text-slate-500" aria-hidden="true">Console</span>
                  <button
                    role="tab"
                    aria-selected="true"
                    className={`px-3 py-2 text-xs font-semibold text-cyan-200 border-b-2 border-cyan-300 flex items-center gap-1.5 ${focusRing}`}
                  >
                    <Radio className="w-3.5 h-3.5 motion-safe:animate-pulse" aria-hidden="true" />
                    Network
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400">{trafficLogs.length} requests</span>
                  <button
                    type="button"
                    onClick={toggleDevtools}
                    aria-label="Close DevTools"
                    className={`p-1 rounded text-slate-300 hover:text-white hover:bg-slate-700 ${focusRing}`}
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 md:h-[22rem]">
                {/* Request list */}
                <div className="md:col-span-2 border-b md:border-b-0 md:border-r border-slate-700 overflow-y-auto max-h-56 md:max-h-none">
                  <div className="grid grid-cols-[3.5rem_1fr_2.5rem_auto] gap-2 px-3 py-1.5 text-[11px] text-slate-400 border-b border-slate-800 sticky top-0 bg-slate-950">
                    <span>Method</span><span>Name</span><span>Status</span><span>Time</span>
                  </div>
                  <ul aria-label="Recorded network requests">
                    {trafficLogs.map(req => {
                      const active = req.id === selectedItem.id;
                      return (
                        <li key={req.id}>
                          <button
                            type="button"
                            aria-current={active ? 'true' : undefined}
                            onClick={() => {
                              soundFx.playClick();
                              setSelectedTrafficId(req.id);
                              setInspected(null);
                            }}
                            className={`w-full grid grid-cols-[3.5rem_1fr_2.5rem_auto] gap-2 px-3 py-2 text-left text-xs font-mono border-b border-slate-800 ${focusRing} ${
                              active ? 'bg-cyan-950 text-white' : 'hover:bg-slate-900 text-slate-300'
                            }`}
                          >
                            <span className={`font-bold ${req.method === 'GET' ? 'text-sky-300' : 'text-emerald-300'}`}>
                              {req.method}
                            </span>
                            <span className="truncate">
                              profile
                              {identifiedLeak && (
                                <span className={`ml-1 ${req.hasVulnerability ? 'text-rose-300' : 'text-emerald-300'}`}>
                                  {req.hasVulnerability ? '· leaks data' : '· clean'}
                                </span>
                              )}
                            </span>
                            <span className="text-emerald-300">{req.status}</span>
                            <span className="text-slate-400">{req.timestamp.slice(0, 8)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Request details */}
                <div className="md:col-span-3 flex flex-col min-h-0">
                  <div
                    role="tablist"
                    aria-label="Request details"
                    onKeyDown={onTabKeyDown}
                    className="flex border-b border-slate-700 bg-slate-900"
                  >
                    {DETAIL_TABS.map(t => (
                      <button
                        key={t.id}
                        id={`dt-tab-${t.id}`}
                        role="tab"
                        aria-selected={detailTab === t.id}
                        aria-controls="dt-panel"
                        onClick={() => {
                          soundFx.playClick();
                          setDetailTab(t.id);
                        }}
                        className={`px-4 py-2 text-xs font-semibold border-b-2 ${focusRing} ${
                          detailTab === t.id
                            ? 'border-cyan-300 text-cyan-200'
                            : 'border-transparent text-slate-300 hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div
                    id="dt-panel"
                    role="tabpanel"
                    aria-labelledby={`dt-tab-${detailTab}`}
                    tabIndex={0}
                    className={`p-3 text-xs font-mono overflow-y-auto flex-1 max-h-72 md:max-h-none ${focusRing}`}
                  >
                    {/* HEADERS */}
                    {detailTab === 'headers' && (
                      <div className="space-y-4">
                        <section aria-labelledby="dt-general">
                          <h3 id="dt-general" className="font-bold text-slate-100 mb-1">General</h3>
                          <dl className="grid grid-cols-[8rem_1fr] gap-y-1 text-slate-300">
                            <dt className="text-slate-400">Request URL</dt>
                            <dd className="break-all">https://{HOST}{selectedItem.url}</dd>
                            <dt className="text-slate-400">Method</dt>
                            <dd>{selectedItem.method}</dd>
                            <dt className="text-slate-400">Status</dt>
                            <dd className="text-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              {selectedItem.status} {selectedItem.statusText}
                            </dd>
                            <dt className="text-slate-400">Time</dt>
                            <dd>{selectedItem.timestamp}</dd>
                          </dl>
                        </section>
                        <section aria-labelledby="dt-resp-h">
                          <h3 id="dt-resp-h" className="font-bold text-slate-100 mb-1">Response headers</h3>
                          <dl className="grid grid-cols-[8rem_1fr] gap-y-1 text-slate-300">
                            {Object.entries(selectedItem.responseHeaders).map(([k, v]) => (
                              <React.Fragment key={k}>
                                <dt className="text-slate-400 break-words">{k}</dt>
                                <dd className="break-all">{String(v)}</dd>
                              </React.Fragment>
                            ))}
                          </dl>
                        </section>
                        <section aria-labelledby="dt-req-h">
                          <h3 id="dt-req-h" className="font-bold text-slate-100 mb-1">Request headers</h3>
                          <dl className="grid grid-cols-[8rem_1fr] gap-y-1 text-slate-300">
                            {Object.entries(selectedItem.requestHeaders).map(([k, v]) => (
                              <React.Fragment key={k}>
                                <dt className="text-slate-400 break-words">{k}</dt>
                                <dd className="break-all">{String(v)}</dd>
                              </React.Fragment>
                            ))}
                          </dl>
                        </section>
                      </div>
                    )}

                    {/* PAYLOAD */}
                    {detailTab === 'payload' && (
                      <div>
                        <div className="font-bold text-cyan-200 mb-2 flex items-center gap-1.5">
                          <Code className="w-3.5 h-3.5" aria-hidden="true" />
                          Request payload: data your browser sent
                        </div>
                        {selectedItem.requestBody ? (
                          <pre className="bg-black p-3 rounded border border-slate-700 text-cyan-200 overflow-x-auto">
                            {JSON.stringify(selectedItem.requestBody, null, 2)}
                          </pre>
                        ) : (
                          <p className="text-slate-300">
                            This request has no payload. GET requests only ask for data. Try a POST by saving the profile.
                          </p>
                        )}
                      </div>
                    )}

                    {/* RESPONSE */}
                    {detailTab === 'response' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                            <Code className="w-3.5 h-3.5" aria-hidden="true" />
                            Response: data the server sent back
                          </div>
                          <span className="text-yellow-200">Select a field to inspect it</span>
                        </div>

                        <div role="group" aria-label="Response JSON fields" className="bg-black p-3 rounded border border-slate-700 space-y-1">
                          <span className="text-slate-400" aria-hidden="true">&#123;</span>
                          {Object.entries(selectedItem.responseBody).map(([k, v]) => {
                            const isCritical = k === 'internalNote' && identifiedLeak;
                            const isInspected = inspected?.key === k;
                            return (
                              <button
                                key={k}
                                type="button"
                                onClick={() => handleSelectField(k)}
                                aria-pressed={isInspected}
                                className={`w-full text-left pl-4 pr-2 py-1 rounded flex flex-wrap items-center gap-2 border ${focusRing} ${
                                  isCritical
                                    ? 'border-rose-400 bg-rose-950/60 text-rose-100'
                                    : isInspected
                                    ? 'border-cyan-400 bg-cyan-950/60 text-white'
                                    : 'border-transparent hover:bg-slate-800 text-slate-200'
                                }`}
                              >
                                <span className="text-cyan-300">"{k}":</span>
                                <span className={typeof v === 'string' ? 'text-amber-200' : 'text-purple-200'}>
                                  {JSON.stringify(v)}
                                </span>
                                {isCritical && (
                                  <span className="ml-auto flex items-center gap-1 text-[11px] font-bold text-rose-200">
                                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                    Sensitive
                                  </span>
                                )}
                              </button>
                            );
                          })}
                          <span className="text-slate-400" aria-hidden="true">&#125;</span>
                        </div>

                        {/* Inspector result */}
                        <div aria-live="polite">
                          {inspected ? (
                            <div className={`rounded border p-3 ${LEVEL_STYLES[inspected.level].box}`}>
                              <div className="font-bold flex items-center gap-1.5 mb-1">
                                {inspected.level === 'safe' ? (
                                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                ) : (
                                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                                )}
                                {LEVEL_STYLES[inspected.level].label}: {inspected.key}
                              </div>
                              <p className="leading-relaxed">{inspected.text}</p>
                            </div>
                          ) : (
                            !selectedItem.hasVulnerability && (
                              <div className="rounded border border-emerald-500/50 bg-emerald-950/40 text-emerald-200 p-3 flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                This response contains only fields the page needs. No internal data leaves the server.
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ============ RIGHT: MISSION CONTROL ============ */}
        <div className="lg:col-span-4 space-y-6">
          {/* Checklist */}
          <section aria-labelledby="m2-steps-title" className="bg-cyber-surface border border-slate-700 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 id="m2-steps-title" className="text-sm font-bold text-white flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-cyber-cyan" aria-hidden="true" />
                Mission steps
              </h2>
              <span className="text-xs font-mono text-slate-300">{doneCount} of {steps.length} done</span>
            </div>

            <div
              role="progressbar"
              aria-label="Mission progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPct}
              className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700 mb-4"
            >
              <div className="h-full bg-cyber-green transition-all duration-500 motion-reduce:transition-none" style={{ width: `${progressPct}%` }} />
            </div>

            <ol className="space-y-3">
              {steps.map((s, i) => {
                const isCurrent = i === currentStepIndex;
                return (
                  <li
                    key={s.id}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={`rounded-lg border p-3 ${
                      s.done
                        ? 'border-emerald-500/50 bg-emerald-950/30'
                        : isCurrent
                        ? 'border-cyan-400 bg-cyan-950/40'
                        : 'border-slate-700 bg-black/20'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${
                          s.done ? 'bg-emerald-400 text-slate-950' : isCurrent ? 'bg-cyan-300 text-slate-950' : 'bg-slate-700 text-slate-200'
                        }`}
                        aria-hidden="true"
                      >
                        {s.done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                      </span>
                      <span className={`text-sm font-semibold ${s.done ? 'text-emerald-200' : 'text-white'}`}>
                        {s.title}
                      </span>
                      <span className="sr-only">{s.done ? '(completed)' : isCurrent ? '(current step)' : '(not started)'}</span>
                    </div>
                    {isCurrent && (
                      <p className="mt-2 text-xs font-mono text-slate-200 leading-relaxed pl-8">{s.instruction}</p>
                    )}
                  </li>
                );
              })}
            </ol>

            <div className="mt-4 pt-4 border-t border-slate-700">
              <button
                onClick={handleFinish}
                disabled={!missionCompleted}
                className={`w-full px-5 py-2.5 rounded-lg bg-gradient-to-r from-cyber-cyan to-cyber-green text-black font-display font-black text-xs tracking-wide hover:shadow-neon-green transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${focusRing}`}
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                {missionCompleted ? 'Complete mission 02' : 'Finish all steps to complete'}
              </button>
            </div>
          </section>

          {/* Diagnosis */}
          <section aria-labelledby="m2-diag-title" className="bg-cyber-surface border border-yellow-500/40 rounded-xl p-5">
            <h2 id="m2-diag-title" className="text-sm font-bold text-white flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-yellow-300" aria-hidden="true" />
              Diagnosis: why is this dangerous?
            </h2>

            {!identifiedLeak ? (
              <p className="text-xs font-mono text-slate-300 flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Locked until you find the leaked field in the Response tab.
              </p>
            ) : (
              <div>
                <p id="m2-diag-q" className="text-xs font-mono text-slate-200 mb-3">
                  Pick the correct reason.
                </p>
                <div role="radiogroup" aria-labelledby="m2-diag-q" className="space-y-2">
                  {DIAGNOSIS_OPTIONS.map(opt => {
                    const chosen = diagnosisChoice === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={chosen}
                        onClick={() => handleDiagnosis(opt.id)}
                        disabled={diagnosed && !opt.correct}
                        className={`w-full p-2.5 rounded-lg text-left text-xs font-mono border transition-all disabled:opacity-50 ${focusRing} ${
                          chosen
                            ? opt.correct
                              ? 'bg-emerald-950/50 border-emerald-400 text-emerald-100'
                              : 'bg-rose-950/50 border-rose-400 text-rose-100'
                            : 'bg-black/40 border-slate-600 text-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <span className="font-bold mr-1">{String.fromCharCode(65 + opt.id)}.</span>
                        {opt.text}
                      </button>
                    );
                  })}
                </div>
                <div aria-live="polite" className="mt-3 text-xs font-mono">
                  {diagnosisChoice !== null && (
                    <p className={DIAGNOSIS_OPTIONS[diagnosisChoice].correct ? 'text-emerald-200' : 'text-rose-200'}>
                      {DIAGNOSIS_OPTIONS[diagnosisChoice].correct ? 'Correct. ' : 'Not quite. '}
                      {DIAGNOSIS_OPTIONS[diagnosisChoice].feedback}
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Server patch */}
          <section aria-labelledby="m2-server-title" className="bg-cyber-surface border border-cyber-green/40 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 id="m2-server-title" className="text-sm font-bold text-white flex items-center gap-2">
                <Server className="w-4 h-4 text-cyber-green" aria-hidden="true" />
                Server controller
              </h2>
              <span
                className={`text-xs font-mono px-2 py-0.5 rounded flex items-center gap-1 ${
                  backendFixApplied ? 'bg-emerald-400/20 text-emerald-200' : 'bg-rose-400/20 text-rose-200'
                }`}
              >
                {backendFixApplied ? (
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                )}
                {backendFixApplied ? 'Sanitized' : 'Leaking'}
              </span>
            </div>

            <pre className="bg-black/70 border border-slate-700 rounded-lg p-3 text-[11px] font-mono text-slate-200 overflow-x-auto mb-3">
{backendFixApplied
  ? `// Only whitelisted fields are sent
return toProfileDto(user);
// { id, username, avatar, bio, role }`
  : `// The whole database row is sent
return user;
// includes internalNote, serverClusterNode`}
            </pre>

            <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-black/40 border border-slate-700">
              <span id="m2-switch-label" className="text-xs font-mono font-bold text-white">
                Response sanitizer
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={backendFixApplied}
                aria-labelledby="m2-switch-label"
                aria-disabled={!diagnosed}
                onClick={handleToggleFix}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition-all ${focusRing} ${
                  !diagnosed
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : backendFixApplied
                    ? 'bg-cyber-green text-black'
                    : 'bg-slate-700 text-slate-100 hover:bg-slate-600'
                }`}
              >
                {backendFixApplied ? 'On' : 'Off'}
              </button>
            </div>
            {!diagnosed && (
              <p className="mt-2 text-xs font-mono text-slate-300 flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Complete the diagnosis to unlock the patch.
              </p>
            )}
          </section>

          <HintDrawer hints={hints} />
          <TerminalLog logs={logs} title="MISSION_02 // PACKET_SNIFFER" maxHeight="max-h-48" />
        </div>
      </div>

      {/* Concept theory modal */}
      <ConceptModal
        isOpen={showConcept}
        onClose={() => setShowConcept(false)}
        title="HTTP PROTOCOL & EXCESSIVE DATA EXPOSURE"
        conceptName="Client-Server Architecture & API Information Disclosure"
        points={[
          {
            title: 'What Happens During an HTTP Request?',
            desc: 'The browser sends a method (GET, POST, PUT, DELETE) and URL. The server processes the request and responds with a status code (e.g., 200 OK, 404 Not Found, 403 Forbidden) and a payload, usually JSON.',
          },
          {
            title: 'JSON Is Open Text to the Client',
            desc: "Any data returned by an API reaches the browser's memory. Just because the page doesn't display an internal note doesn't mean a curious user or attacker can't open DevTools and read it.",
          },
          {
            title: 'Server-Side Sanitization Is Mandatory',
            desc: 'Servers must strictly filter (Data Transfer Object / DTO mapping) what properties are returned to the user based on their authorization level.',
          },
        ]}
        takeaway="Never rely on the frontend UI to hide sensitive fields. If the client shouldn't see it, the server shouldn't send it."
      />
    </div>
  );
};