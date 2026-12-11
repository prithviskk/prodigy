import React, { useState } from 'react';
import {
  ShieldAlert, Lock, AlertOctagon, CheckCircle2, AlertTriangle,
  Server, Shield, BookOpen, User, ArrowRight, Check, X, ListChecks,
} from 'lucide-react';
import { soundFx } from '../../utils/audio';
import type { LogEntry } from '../../types';
import { HintDrawer } from '../../components/common/HintDrawer';
import { ConceptModal } from '../../components/common/ConceptModal';
import { TerminalLog } from '../../components/common/TerminalLog';

interface Mission03Props {
  onComplete: (xp: number, badgeId: string) => void;
  onBackToDashboard: () => void;
  isCompleted?: boolean;
}

/* ------------------------------------------------------------------ */
/*  DATA & TYPES                                                       */
/* ------------------------------------------------------------------ */

type UserId = 'usr_1042' | 'usr_2099';

interface StudentRecord {
  id: string;
  name: string;
  gradeAverage: string;
  disciplinaryRemarks: string;
  medicalNote: string;
  lockerCombo: string;
}

interface ServerResponse {
  status: 200 | 403 | 404;
  record?: StudentRecord;
  /** true when the session user is asking for someone else's record */
  crossAccount: boolean;
  message: string;
}

interface BrowserState {
  idInput: string;   // what is typed in the address bar
  loadedId: string;  // what the page last requested
  response: ServerResponse;
}

interface RequestEntry {
  id: string;
  time: string;
  user: UserId;
  requestedId: string;
  status: 200 | 403 | 404;
  cross: boolean;
  authz: boolean; // was the ownership check switched on for this request?
}

const HOST = 'school-portal.internal.net';

const USER_IDS: UserId[] = ['usr_1042', 'usr_2099'];

const USERS: Record<UserId, { name: string; first: string; dot: string }> = {
  usr_1042: { name: 'Alex Rivera', first: 'Alex', dot: 'bg-cyan-300' },
  usr_2099: { name: 'Sam Vance', first: 'Sam', dot: 'bg-fuchsia-300' },
};

const RECORDS: Record<string, StudentRecord> = {
  usr_1042: {
    id: 'usr_1042',
    name: 'Alex Rivera',
    gradeAverage: '94% (Grade A)',
    disciplinaryRemarks: 'Clean record. Excellent robotics team leader.',
    medicalNote: 'Mild peanut allergy. EpiPen in the nurse office.',
    lockerCombo: '24-11-09',
  },
  usr_2099: {
    id: 'usr_2099',
    name: 'Sam Vance',
    gradeAverage: '88% (Grade B+)',
    disciplinaryRemarks: 'Late slip on Oct 4. Makeup quiz completed.',
    medicalNote: 'Asthma inhaler kept in backpack.',
    lockerCombo: '17-43-02',
  },
};

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900';

/** The simulated server. `authz` switches the ownership check on or off. */
const serve = (sessionUser: UserId, requestedId: string, authz: boolean): ServerResponse => {
  const record = RECORDS[requestedId];
  if (!record) {
    return {
      status: 404,
      crossAccount: false,
      message: `No student record exists with the ID "${requestedId}".`,
    };
  }
  const cross = sessionUser !== requestedId;
  if (authz && cross) {
    return {
      status: 403,
      crossAccount: true,
      message: `You are signed in as ${sessionUser}, but this record belongs to ${requestedId}. You do not have permission to view it.`,
    };
  }
  return { status: 200, record, crossAccount: cross, message: 'OK' };
};

const nowTime = () => new Date().toLocaleTimeString();

const makeEntry = (user: UserId, requestedId: string, res: ServerResponse, authz: boolean): RequestEntry => ({
  id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  time: nowTime(),
  user,
  requestedId,
  status: res.status,
  cross: res.crossAccount,
  authz,
});

/* ------------------------------------------------------------------ */
/*  BROWSER WINDOW (used twice: Alex and Sam)                          */
/* ------------------------------------------------------------------ */

interface BrowserWindowProps {
  user: UserId;
  state: BrowserState;
  onIdChange: (value: string) => void;
  onGo: () => void;
  /** set when another signed-in user has just read THIS user's record */
  exposedBy: UserId | null;
  /** draw attention to the Go button */
  guideGo: boolean;
}

const BrowserWindow: React.FC<BrowserWindowProps> = ({ user, state, onIdChange, onGo, exposedBy, guideGo }) => {
  const me = USERS[user];
  const res = state.response;
  const record = res.record;
  const isOthersRecord = res.status === 200 && res.crossAccount;
  const inputId = `m3-url-${user}`;

  return (
    <section
      aria-labelledby={`m3-browser-title-${user}`}
      className="rounded-xl overflow-hidden border border-slate-600 shadow-panel bg-slate-900 flex flex-col"
    >
      {/* Caption */}
      <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-700 flex items-center justify-between gap-2">
        <h2 id={`m3-browser-title-${user}`} className="text-sm font-bold text-white flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${me.dot}`} aria-hidden="true" />
          {me.first}'s browser
        </h2>
        <span className="text-xs font-mono text-slate-300 flex items-center gap-1.5">
          <User className="w-3.5 h-3.5" aria-hidden="true" />
          Signed in as {me.first} ({user})
        </span>
      </div>

      {/* Tab strip */}
      <div className="bg-slate-950 px-3 pt-2 flex items-end gap-3">
        <div className="flex gap-1.5 pb-2.5" aria-hidden="true">
          <span className="w-3 h-3 rounded-full bg-rose-500" />
          <span className="w-3 h-3 rounded-full bg-amber-400" />
          <span className="w-3 h-3 rounded-full bg-emerald-500" />
        </div>
        <div className="flex items-center gap-2 bg-slate-800 border border-slate-600 border-b-0 rounded-t-lg px-3 py-1.5 text-xs text-slate-100 max-w-[14rem]">
          <span className={`w-2 h-2 rounded-full shrink-0 ${me.dot}`} aria-hidden="true" />
          <span className="truncate">Student record</span>
        </div>
      </div>

      {/* Address bar */}
      <form
        onSubmit={e => {
          e.preventDefault();
          onGo();
        }}
        className="bg-slate-800 px-3 py-2 flex items-center gap-2 border-b border-slate-700"
      >
        <div className="flex-1 min-w-0 flex items-center gap-1 bg-slate-950 border border-slate-600 rounded-full px-3 py-1.5 text-xs font-mono">
          <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="text-slate-400 truncate hidden sm:inline">{HOST}/api/students/</span>
          <label htmlFor={inputId} className="sr-only">
            Student ID in the address bar of {me.first}'s browser
          </label>
          <input
            id={inputId}
            value={state.idInput}
            onChange={e => onIdChange(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            className="w-[5.5rem] bg-slate-800 text-cyan-200 border-b border-dashed border-cyan-400 px-1 focus:outline-none focus-visible:bg-slate-700"
          />
          <span className="text-slate-400">/record</span>
        </div>
        <button
          type="submit"
          className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1 bg-cyan-300 text-slate-950 hover:bg-cyan-200 ${focusRing} ${
            guideGo ? 'animate-pulse motion-reduce:animate-none' : ''
          }`}
        >
          Go
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </form>

      {/* Page viewport (light, like a real website) */}
      <div
        className="bg-slate-50 text-slate-900 flex-1 min-h-[19rem]"
        tabIndex={0}
        aria-label={`Web page shown in ${me.first}'s browser`}
      >
        <div className="bg-indigo-700 text-white px-4 py-2.5 flex items-center justify-between text-sm">
          <span className="font-bold">Westbridge Student Portal</span>
          <span className="text-indigo-100">Signed in: {me.name}</span>
        </div>

        <div className="p-4 space-y-3">
          {/* Banner on the OWNER's browser when someone else read their data */}
          {exposedBy && (
            <div role="status" className="rounded-md border border-rose-600 bg-rose-50 text-rose-900 p-3 text-sm">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                Simulation note
              </p>
              <p className="mt-1">
                {USERS[exposedBy].name} ({exposedBy}) just read your private record. You did nothing and would see no
                warning on a real site. The server simply handed it over.
              </p>
            </div>
          )}

          {/* 200 OK */}
          {res.status === 200 && record && (
            <>
              {isOthersRecord && (
                <div role="status" className="rounded-md border border-rose-600 bg-rose-50 text-rose-900 p-3 text-sm">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                    This is {record.name}'s private record, not yours
                  </p>
                  <p className="mt-1">
                    You are signed in as {me.first}. The server only checked that you were logged in, then returned
                    whatever ID the URL asked for.
                  </p>
                </div>
              )}
              <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
                <h3 className="font-bold text-slate-900">Student dossier: {record.name}</h3>
                <dl className="mt-2 grid grid-cols-[8.5rem_1fr] gap-y-1.5 text-sm">
                  <dt className="text-slate-600">Student ID</dt>
                  <dd className="font-mono">{record.id}</dd>
                  <dt className="text-slate-600">Grade average</dt>
                  <dd>{record.gradeAverage}</dd>
                  <dt className="text-slate-600">Locker combination</dt>
                  <dd className="font-mono">{record.lockerCombo}</dd>
                  <dt className="text-slate-600">Medical note</dt>
                  <dd>{record.medicalNote}</dd>
                  <dt className="text-slate-600">Disciplinary</dt>
                  <dd>{record.disciplinaryRemarks}</dd>
                </dl>
              </div>
            </>
          )}

          {/* 403 Forbidden */}
          {res.status === 403 && (
            <div role="status" className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
              <h3 className="font-bold text-rose-800 flex items-center gap-1.5">
                <AlertOctagon className="w-5 h-5" aria-hidden="true" />
                403 Forbidden
              </h3>
              <p className="mt-2 text-sm text-slate-800">{res.message}</p>
              <p className="mt-2 text-xs text-emerald-800 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                The server compared your session to the record owner and said no.
              </p>
            </div>
          )}

          {/* 404 Not found */}
          {res.status === 404 && (
            <div role="status" className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
              <h3 className="font-bold text-slate-900">404 Not found</h3>
              <p className="mt-2 text-sm text-slate-800">{res.message}</p>
              <p className="mt-1 text-xs text-slate-600">Try an ID that exists, such as usr_1042 or usr_2099.</p>
            </div>
          )}
        </div>
      </div>

      {/* Request summary */}
      <div className="bg-slate-950 border-t border-slate-700 px-4 py-3 text-xs font-mono">
        <p className="text-slate-400 mb-1">Last request sent by this browser</p>
        <dl className="grid grid-cols-[4.5rem_1fr] gap-y-0.5 text-slate-200">
          <dt className="text-slate-400">Request</dt>
          <dd className="break-all">GET /api/students/{state.loadedId}/record</dd>
          <dt className="text-slate-400">Identity</dt>
          <dd>Cookie: session={user}</dd>
          <dt className="text-slate-400">Result</dt>
          <dd>
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold ${
                res.status === 200
                  ? isOthersRecord
                    ? 'bg-rose-400/20 text-rose-200'
                    : 'bg-emerald-400/20 text-emerald-200'
                  : res.status === 403
                  ? 'bg-emerald-400/20 text-emerald-200'
                  : 'bg-slate-700 text-slate-200'
              }`}
            >
              {res.status === 200 ? <Check className="w-3 h-3" aria-hidden="true" /> : <X className="w-3 h-3" aria-hidden="true" />}
              {res.status} {res.status === 200 ? 'OK' : res.status === 403 ? 'Forbidden' : 'Not found'}
            </span>
            {isOthersRecord && <span className="ml-2 text-rose-200">another user's data</span>}
          </dd>
        </dl>
      </div>
    </section>
  );
};

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */

export const BreakItFixItMission: React.FC<Mission03Props> = ({
  onComplete,
  onBackToDashboard,
}) => {
  const [authzOn, setAuthzOn] = useState(false);
  const [showConcept, setShowConcept] = useState(false);

  // Both browsers start on their own record
  const [browsers, setBrowsers] = useState<Record<UserId, BrowserState>>(() => ({
    usr_1042: { idInput: 'usr_1042', loadedId: 'usr_1042', response: serve('usr_1042', 'usr_1042', false) },
    usr_2099: { idInput: 'usr_2099', loadedId: 'usr_2099', response: serve('usr_2099', 'usr_2099', false) },
  }));

  const [requestLog, setRequestLog] = useState<RequestEntry[]>(() =>
    USER_IDS.map(u => makeEntry(u, u, serve(u, u, false), false)).reverse()
  );

  // Who has just read whose data (shown in the owner's browser)
  const [exposure, setExposure] = useState<{ viewer: UserId; owner: UserId } | null>(null);

  // Mission progress
  const [exploited, setExploited] = useState(false);
  const [authzEverOn, setAuthzEverOn] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [ownWorks, setOwnWorks] = useState(false);

  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: '1',
      timestamp: nowTime(),
      type: 'info',
      message: '[PORTAL] Alex and Sam are both signed in and viewing their own records.',
    },
    {
      id: '2',
      timestamp: nowTime(),
      type: 'warning',
      message: '[SERVER] The record endpoint checks that you are logged in, but not whose record you asked for.',
    },
  ]);

  const addLog = (message: string, type: LogEntry['type']) => {
    setLogs(prev => [
      ...prev,
      { id: Math.random().toString(), timestamp: nowTime(), type, message },
    ]);
  };

  /* ---------------- handlers ---------------- */

  const handleIdChange = (user: UserId, value: string) => {
    setBrowsers(prev => ({ ...prev, [user]: { ...prev[user], idInput: value } }));
  };

  const handleGo = (user: UserId) => {
    const id = browsers[user].idInput.trim();
    const res = serve(user, id, authzOn);

    setBrowsers(prev => ({ ...prev, [user]: { ...prev[user], loadedId: id, response: res } }));
    setRequestLog(prev => [makeEntry(user, id, res, authzOn), ...prev].slice(0, 8));

    const who = USERS[user].first;

    if (res.status === 404) {
      soundFx.playError();
      addLog(`[404] ${who} asked for "${id}", which does not exist.`, 'warning');
      return;
    }

    if (res.status === 403) {
      soundFx.playSuccess();
      setBlocked(true);
      setExposure(null);
      addLog(`[BLOCKED] ${user} requested ${id}. The ownership check failed, so the server returned 403 Forbidden.`, 'success');
      return;
    }

    // status 200
    if (res.crossAccount) {
      soundFx.playError();
      setExploited(true);
      setExposure({ viewer: user, owner: id as UserId });
      addLog(`[IDOR] ${who} is signed in as ${user} but read ${id}'s private record. Only the URL changed.`, 'danger');
    } else {
      soundFx.playScan();
      if (authzOn) setOwnWorks(true);
      addLog(`[OK] ${who} read their own record (${id}).`, 'info');
    }
  };

  const handleToggleFix = () => {
    if (!exploited) return;
    soundFx.playClick();
    const next = !authzOn;
    setAuthzOn(next);
    if (next) setAuthzEverOn(true);
    addLog(`[SERVER CONFIG] Ownership check ${next ? 'ENABLED' : 'DISABLED'}.`, 'info');
  };

  const steps = [
    {
      id: 'exploit',
      title: 'Break it',
      instruction:
        "In Alex's browser, change usr_1042 in the address bar to usr_2099 and press Go. You stay signed in as Alex. Only the URL changes.",
      done: exploited,
    },
    {
      id: 'patch',
      title: 'Fix the server',
      instruction: 'In the Server panel, turn on the ownership check.',
      done: authzEverOn,
    },
    {
      id: 'verify',
      title: 'Replay the attack',
      instruction: "Press Go again in Alex's browser with usr_2099 in the address bar. The server should now answer 403 Forbidden.",
      done: blocked,
    },
    {
      id: 'normal',
      title: 'Check normal use',
      instruction: "Change the ID back to usr_1042 and press Go. Alex must still be able to read his own record.",
      done: ownWorks,
    },
  ];
  const doneCount = steps.filter(s => s.done).length;
  const currentStepIndex = steps.findIndex(s => !s.done);
  const currentStep = currentStepIndex === -1 ? null : steps[currentStepIndex];
  const isMissionComplete = doneCount === steps.length;

  const handleFinish = () => {
    if (!isMissionComplete) {
      soundFx.playError();
      addLog('[INCOMPLETE] Finish all four steps first.', 'warning');
      return;
    }
    soundFx.playSuccess();
    onComplete(400, 'badge_m3');
  };

  const hints = [
    "Look at Alex's address bar. The ID segment (usr_1042) is editable. Alex is logged in as himself, so only that part of the URL needs to change.",
    "Change it to usr_2099 and press Go. If Sam's locker combination and medical note appear, you have found an IDOR.",
    'Check the Server panel: the vulnerable code checks that you are logged in (AuthN) but never checks who owns the record (AuthZ).',
    'The patch unlocks once you have broken it. Turn it on, then repeat the exact same request.',
    "Finally, request usr_1042 in Alex's browser. A good fix blocks other people's data without breaking normal use.",
  ];

  const latest = requestLog[0];
  const lastLog = logs[logs.length - 1]?.message ?? '';
  const guideAlexGo = currentStep?.id === 'exploit' || currentStep?.id === 'verify' || currentStep?.id === 'normal';

  const codeLines = authzOn
    ? [
        { text: 'GET /api/students/:id/record', tag: '', cls: 'text-slate-400' },
        { text: 'if (!session.loggedIn) return 401;', tag: 'AuthN: who are you?', cls: 'text-slate-100' },
        { text: 'if (session.userId !== params.id) return 403;', tag: 'AuthZ: allowed? (new)', cls: 'text-emerald-300 font-bold' },
        { text: 'return db.students.get(params.id);', tag: '', cls: 'text-slate-100' },
      ]
    : [
        { text: 'GET /api/students/:id/record', tag: '', cls: 'text-slate-400' },
        { text: 'if (!session.loggedIn) return 401;', tag: 'AuthN: who are you?', cls: 'text-slate-100' },
        { text: '// no ownership check here', tag: 'AuthZ: missing', cls: 'text-rose-300 font-bold' },
        { text: 'return db.students.get(params.id);', tag: '', cls: 'text-slate-100' },
      ];

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 animate-fadeIn">
      <div className="sr-only" role="status" aria-live="polite">{lastLog}</div>

      {/* Mission header */}
      <header className="bg-cyber-surface border border-cyber-cyan/30 rounded-xl p-6 shadow-neon-cyan">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan font-bold">
                Mission 03 · 15 min
              </span>
              <span className="text-xs font-mono text-cyber-cyan bg-cyber-cyan/10 px-2 py-0.5 rounded border border-cyber-cyan/30">
                Operative level
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-display font-black text-white text-glow-cyan">
              Break it. Fix it.
            </h1>
            <p className="text-sm font-mono text-slate-300 mt-1 max-w-2xl">
              Two students, two browsers, one server. Being logged in proves who you are. It does not give you the right to read everyone else's data.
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

      {/* Mission steps */}
      <section aria-labelledby="m3-steps-title" className="bg-cyber-surface border border-slate-700 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 id="m3-steps-title" className="text-sm font-bold text-white flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-cyber-cyan" aria-hidden="true" />
            Mission steps
            <span className="text-xs font-mono font-normal text-slate-300">({doneCount} of {steps.length} done)</span>
          </h2>
          <button
            onClick={handleFinish}
            disabled={!isMissionComplete}
            className={`px-5 py-2 rounded-lg bg-gradient-to-r from-cyber-cyan to-cyber-green text-black font-display font-black text-xs tracking-wide hover:shadow-neon-green transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 ${focusRing}`}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            {isMissionComplete ? 'Complete mission 03' : 'Finish all steps to complete'}
          </button>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {steps.map((s, i) => {
            const isCurrent = i === currentStepIndex;
            return (
              <li
                key={s.id}
                aria-current={isCurrent ? 'step' : undefined}
                className={`rounded-lg border p-3 flex items-center gap-2 ${
                  s.done
                    ? 'border-emerald-500/50 bg-emerald-950/30'
                    : isCurrent
                    ? 'border-cyan-400 bg-cyan-950/40'
                    : 'border-slate-700 bg-black/20'
                }`}
              >
                <span
                  className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${
                    s.done ? 'bg-emerald-400 text-slate-950' : isCurrent ? 'bg-cyan-300 text-slate-950' : 'bg-slate-700 text-slate-200'
                  }`}
                  aria-hidden="true"
                >
                  {s.done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                </span>
                <span className={`text-sm font-semibold ${s.done ? 'text-emerald-200' : 'text-white'}`}>{s.title}</span>
                <span className="sr-only">{s.done ? '(completed)' : isCurrent ? '(current step)' : '(not started)'}</span>
              </li>
            );
          })}
        </ol>

        <div aria-live="polite" className="mt-4 rounded-lg border border-slate-600 bg-black/30 p-3 text-xs font-mono text-slate-100 leading-relaxed">
          {currentStep ? (
            <>
              <span className="font-bold text-cyan-200">Next: </span>
              {currentStep.instruction}
            </>
          ) : (
            <span className="text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              All steps done. The server now checks who owns each record, and normal use still works.
            </span>
          )}
        </div>
      </section>

      {/* Two browsers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BrowserWindow
          user="usr_1042"
          state={browsers.usr_1042}
          onIdChange={v => handleIdChange('usr_1042', v)}
          onGo={() => handleGo('usr_1042')}
          exposedBy={exposure?.owner === 'usr_1042' ? exposure.viewer : null}
          guideGo={guideAlexGo}
        />
        <BrowserWindow
          user="usr_2099"
          state={browsers.usr_2099}
          onIdChange={v => handleIdChange('usr_2099', v)}
          onGo={() => handleGo('usr_2099')}
          exposedBy={exposure?.owner === 'usr_2099' ? exposure.viewer : null}
          guideGo={false}
        />
      </div>

      {/* Shared server */}
      <section
        aria-labelledby="m3-server-title"
        className={`rounded-xl border p-5 ${
          authzOn ? 'bg-cyber-surface border-emerald-500/50' : 'bg-cyber-surface border-rose-500/50'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 id="m3-server-title" className="text-sm font-bold text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-cyber-cyan" aria-hidden="true" />
            The school server (both browsers talk to this)
          </h2>
          <span
            className={`text-xs font-mono px-2 py-0.5 rounded flex items-center gap-1 ${
              authzOn ? 'bg-emerald-400/20 text-emerald-200' : 'bg-rose-400/20 text-rose-200'
            }`}
          >
            {authzOn ? <Shield className="w-3 h-3" aria-hidden="true" /> : <ShieldAlert className="w-3 h-3" aria-hidden="true" />}
            {authzOn ? 'Ownership check on' : 'Ownership check missing'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: code + switch */}
          <div className="space-y-3">
            <div className="bg-black/70 border border-slate-700 rounded-lg p-3 text-[11px] font-mono space-y-1" role="group" aria-label="Server code for the record endpoint">
              {codeLines.map((l, i) => (
                <div key={i} className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <code className={l.cls}>{l.text}</code>
                  {l.tag && <span className="text-[10px] text-slate-300">{l.tag}</span>}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-black/40 border border-slate-700">
              <span id="m3-switch-label" className="text-xs font-mono font-bold text-white">
                Check that the user owns the record
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={authzOn}
                aria-labelledby="m3-switch-label"
                aria-disabled={!exploited}
                onClick={handleToggleFix}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition-all ${focusRing} ${
                  !exploited
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : authzOn
                    ? 'bg-cyber-green text-black'
                    : 'bg-slate-700 text-slate-100 hover:bg-slate-600'
                }`}
              >
                {authzOn ? 'On' : 'Off'}
              </button>
            </div>
            {!exploited && (
              <p className="text-xs font-mono text-slate-300 flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Locked until you have broken it in Alex's browser.
              </p>
            )}
          </div>

          {/* Right: latest decision + request log */}
          <div className="space-y-3">
            <div aria-live="polite" className="rounded-lg border border-slate-600 bg-black/30 p-3 text-xs font-mono">
              <p className="font-bold text-white mb-2">
                Latest request: {USERS[latest.user].first} ({latest.user}) asked for {latest.requestedId}
              </p>
              <ul className="space-y-1.5 text-slate-200">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                  <span>
                    <strong>AuthN, who are you?</strong> Signed in as {latest.user}. Passed.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  {latest.status === 404 ? (
                    <>
                      <X className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
                      <span><strong>AuthZ, are you allowed?</strong> Skipped. The record does not exist.</span>
                    </>
                  ) : !latest.authz ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" aria-hidden="true" />
                      <span><strong>AuthZ, are you allowed?</strong> Never checked, so the server answered anyway.</span>
                    </>
                  ) : latest.cross ? (
                    <>
                      <X className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                      <span><strong>AuthZ, are you allowed?</strong> Denied. {latest.user} does not own {latest.requestedId}.</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                      <span><strong>AuthZ, are you allowed?</strong> Yes. You own this record.</span>
                    </>
                  )}
                </li>
              </ul>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono text-left">
                <caption className="sr-only">Recent requests received by the server, newest first</caption>
                <thead>
                  <tr className="text-slate-400 border-b border-slate-700">
                    <th scope="col" className="py-1 pr-2 font-normal">Time</th>
                    <th scope="col" className="py-1 pr-2 font-normal">Signed in as</th>
                    <th scope="col" className="py-1 pr-2 font-normal">Asked for</th>
                    <th scope="col" className="py-1 font-normal">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {requestLog.map(r => (
                    <tr key={r.id} className="border-b border-slate-800 text-slate-200">
                      <td className="py-1 pr-2 text-slate-400">{r.time}</td>
                      <td className="py-1 pr-2">{r.user}</td>
                      <td className="py-1 pr-2">{r.requestedId}</td>
                      <td className="py-1">
                        <span
                          className={
                            r.status === 200 && r.cross
                              ? 'text-rose-300 font-bold'
                              : r.status === 403
                              ? 'text-emerald-300 font-bold'
                              : 'text-slate-200'
                          }
                        >
                          {r.status === 200 ? '200 OK' : r.status === 403 ? '403 Forbidden' : '404 Not found'}
                          {r.status === 200 && r.cross ? ' · other user\'s data' : ''}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Hints + terminal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <HintDrawer hints={hints} />
        <TerminalLog logs={logs} title="MISSION_03 // ACCESS_GATEWAY" maxHeight="max-h-48" />
      </div>

      {/* Theory concept modal */}
      <ConceptModal
        isOpen={showConcept}
        onClose={() => setShowConcept(false)}
        title="AUTHENTICATION VS AUTHORIZATION & BROKEN ACCESS CONTROL"
        conceptName="Insecure Direct Object Reference (IDOR) & Principle of Least Privilege"
        points={[
          {
            title: 'Authentication (AuthN) = Identity',
            desc: "Authentication answers 'Who are you?'. Logging in with a password or token proves your identity. Think of a hotel keycard that proves you are a guest. (Failure = 401 Unauthorized).",
          },
          {
            title: 'Authorization (AuthZ) = Permission',
            desc: "Authorization answers 'What are you allowed to do?'. The same keycard should open only your room, not every room. Even when you are logged in, you must not be able to view or edit other users' private records. (Failure = 403 Forbidden).",
          },
          {
            title: 'The Danger of IDOR / BOLA',
            desc: 'Broken Access Control is #1 on the OWASP Top 10. It happens whenever a server trusts an ID supplied by the user (in the URL, a form, or an API call) without checking that this specific user owns that resource.',
          },
        ]}
        takeaway="Check authorization on every request. A valid login session never means a user may open any database ID they like."
      />
    </div>
  );
};