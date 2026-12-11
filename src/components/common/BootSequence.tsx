import React, { useState, useEffect } from 'react';
import {
  Terminal, Shield, ChevronRight, ChevronLeft, Play,
  Lock, FileCheck, Server, KeyRound, Crosshair, FileText,
} from 'lucide-react';
import { soundFx } from '../../utils/audio';

interface BootSequenceProps {
  onComplete: () => void;
}

const BOOT_LOGS = [
  '[SYS] INITIALIZING CYBERQUEST SIMULATION KERNEL v2.40...',
  '[SYS] LOADING SECURE VIRTUALIZED SANDBOX ENVIRONMENT...',
  '[NET] ESTABLISHING ENCRYPTED HUD CHANNELS: 127.0.0.1:8080',
  '[SEC] 5 CLASSIFIED THREAT VECTORS LOADED INTO MEMORY.',
  '[AUTH] BIOMETRIC RECRUIT AUTHENTICATED: LEVEL 1 OPERATIVE.',
  '[SYS] READY FOR DEPLOYMENT. WELCOME, CYBER OPERATIVE.',
];

/* ------------------------------------------------------------------ */
/*  Briefing content (3 pages)                                         */
/* ------------------------------------------------------------------ */

interface BriefingCard {
  badge: React.ReactNode;
  heading: string;
  text: string;
  border: string; // full Tailwind class strings so the classes are not purged
}

interface BriefingPage {
  title: string;
  intro: string;
  cards: BriefingCard[];
  footer?: string;
}

const hatBadge = (bg: string, letter: string) => (
  <span className={`w-5 h-5 rounded-full ${bg} text-[10px] font-black text-black flex items-center justify-center`}>
    {letter}
  </span>
);

const BRIEFING_PAGES: BriefingPage[] = [
  {
    title: 'CYBERSECURITY & THE CIA TRIAD',
    intro:
      'Cybersecurity is the practice of protecting systems, networks and data from unauthorized access, damage or disruption. Almost every security decision balances three goals, known as the CIA triad.',
    cards: [
      {
        badge: <Lock className="w-5 h-5 text-cyber-cyan" />,
        heading: 'Confidentiality',
        text: 'Only the right people can see the data. Example: passwords, encryption, private accounts.',
        border: 'border-cyber-cyan/40',
      },
      {
        badge: <FileCheck className="w-5 h-5 text-cyber-green" />,
        heading: 'Integrity',
        text: 'Data stays accurate and unaltered. Example: a grade or bank balance cannot be quietly changed.',
        border: 'border-cyber-green/40',
      },
      {
        badge: <Server className="w-5 h-5 text-cyber-yellow" />,
        heading: 'Availability',
        text: 'Systems and data are there when needed. Example: a school portal that survives an attack.',
        border: 'border-cyber-yellow/40',
      },
    ],
    footer: 'Every attack you will meet breaks at least one of these three.',
  },
  {
    title: 'ETHICAL HACKING',
    intro:
      'Ethical hacking means testing a system for weaknesses with the owner’s permission, so they can be fixed before real attackers find them. The skills match a criminal’s. The rules do not.',
    cards: [
      {
        badge: <KeyRound className="w-5 h-5 text-cyber-cyan" />,
        heading: 'Get permission first',
        text: 'Written authorization from the owner is what separates testing from a crime.',
        border: 'border-cyber-cyan/40',
      },
      {
        badge: <Crosshair className="w-5 h-5 text-cyber-magenta" />,
        heading: 'Stay in scope',
        text: 'Test only the systems you were cleared to test. Do not touch anything else.',
        border: 'border-cyber-magenta/40',
      },
      {
        badge: <FileText className="w-5 h-5 text-cyber-green" />,
        heading: 'Report responsibly',
        text: 'Tell the owner what you found and how to fix it. Never share or sell the weakness.',
        border: 'border-cyber-green/40',
      },
    ],
    footer: 'In CyberQuest, every mission is a safe, authorized simulation.',
  },
  {
    title: 'TYPES OF HACKERS',
    intro: 'Hackers are often described by hat colour. What sets them apart is permission and intent.',
    cards: [
      {
        badge: hatBadge('bg-white', 'W'),
        heading: 'White hat',
        text: 'Authorized security professionals who find and report flaws to protect others.',
        border: 'border-slate-300/50',
      },
      {
        badge: hatBadge('bg-slate-500', 'G'),
        heading: 'Grey hat',
        text: 'Probe systems without permission but without harmful intent. Still illegal, even if well meant.',
        border: 'border-slate-500/60',
      },
      {
        badge: hatBadge('bg-cyber-magenta', 'B'),
        heading: 'Black hat',
        text: 'Break in for profit, theft or damage. Their work is what defenders are up against.',
        border: 'border-cyber-magenta/50',
      },
    ],
    footer: 'Also worth knowing: script kiddies run tools they do not understand, and hacktivists attack to make a political point.',
  },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export const BootSequence: React.FC<BootSequenceProps> = ({ onComplete }) => {
  const [displayedLogs, setDisplayedLogs] = useState<string[]>([]);
  const [currentLineIdx, setCurrentLineIdx] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [phase, setPhase] = useState<'boot' | 'briefing'>('boot');
  const [pageIdx, setPageIdx] = useState(0);

  const page = BRIEFING_PAGES[pageIdx];
  const isLastPage = pageIdx === BRIEFING_PAGES.length - 1;

  useEffect(() => {
    if (phase !== 'boot') return;
    if (currentLineIdx < BOOT_LOGS.length) {
      const timer = setTimeout(() => {
        soundFx.playKeyBlip();
        setDisplayedLogs(prev => [...prev, BOOT_LOGS[currentLineIdx]]);
        setCurrentLineIdx(prev => prev + 1);
      }, 350);
      return () => clearTimeout(timer);
    } else {
      const readyTimer = setTimeout(() => {
        soundFx.playSuccess();
        setIsReady(true);
      }, 400);
      return () => clearTimeout(readyTimer);
    }
  }, [currentLineIdx, phase]);

  const startBriefing = () => {
    setPageIdx(0);
    setPhase('briefing');
  };

  // Skip: during boot it jumps to the briefing, during the briefing it jumps into the app.
  const handleSkip = () => {
    soundFx.playClick();
    if (phase === 'boot') startBriefing();
    else onComplete();
  };

  // ESC does the same as the skip button (the button label advertises it)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      soundFx.playClick();
      if (phase === 'boot') {
        setPageIdx(0);
        setPhase('briefing');
      } else {
        onComplete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onComplete]);

  const goNext = () => {
    if (isLastPage) {
      soundFx.playSuccess();
      onComplete();
    } else {
      soundFx.playClick();
      setPageIdx(i => i + 1);
    }
  };

  const goBack = () => {
    soundFx.playClick();
    setPageIdx(i => Math.max(0, i - 1));
  };

  return (
    <div className="fixed inset-0 z-50 bg-cyber-bg flex flex-col items-center justify-center p-4 overflow-y-auto">
      {/* Background glow & Grid */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,240,255,0.12)_0,transparent_70%)] pointer-events-none" />

      <div className="w-full max-w-2xl bg-cyber-surface/90 border border-cyber-cyan/40 rounded-xl p-6 shadow-neon-cyan relative overflow-hidden backdrop-blur-xl">

        {/* Top Terminal Bar */}
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-cyber-border">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-cyber-magenta/80" />
            <div className="w-3 h-3 rounded-full bg-cyber-yellow/80" />
            <div className="w-3 h-3 rounded-full bg-cyber-green/80" />
            <span className="text-xs font-mono text-cyber-muted ml-2 flex items-center gap-1">
              <Terminal className="w-3.5 h-3.5 text-cyber-cyan" />
              {phase === 'boot' ? 'CYBERQUEST_INIT.EXE' : 'CYBERQUEST_BRIEFING.EXE'}
            </span>
          </div>

          <button
            onClick={handleSkip}
            className="text-xs font-mono text-cyber-cyan hover:text-white px-3 py-1 rounded bg-cyber-cyan/10 border border-cyber-cyan/30 hover:border-cyber-cyan hover:bg-cyber-cyan/20 transition-all flex items-center gap-1"
          >
            {phase === 'boot' ? 'SKIP_INIT [ESC]' : 'SKIP_BRIEFING [ESC]'}
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>

        {phase === 'boot' ? (
          <>
            {/* Central Graphic */}
            <div className="flex items-center justify-center my-6">
              <div className="relative">
                <div className="w-20 h-20 rounded-full border-2 border-cyber-cyan/30 border-t-cyber-cyan animate-spin flex items-center justify-center" />
                <Shield className="w-10 h-10 text-cyber-cyan absolute inset-0 m-auto animate-pulse" />
              </div>
            </div>

            {/* Terminal Text Logs */}
            <div className="bg-black/60 rounded-lg p-4 font-mono text-xs sm:text-sm text-cyber-cyan space-y-2 min-h-[160px] border border-cyber-border">
              {displayedLogs.map((log, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span className="text-cyber-green select-none">&gt;</span>
                  <span className={idx === displayedLogs.length - 1 ? 'text-white font-semibold' : 'text-cyber-cyan/90'}>
                    {log}
                  </span>
                </div>
              ))}
              {!isReady && (
                <div className="text-cyber-cyan terminal-cursor">_</div>
              )}
            </div>

            {/* Enter Mission Button */}
            <div className="mt-6 flex justify-end">
              {isReady ? (
                <button
                  onClick={() => {
                    soundFx.playSuccess();
                    startBriefing();
                  }}
                  className="w-full sm:w-auto px-6 py-3 rounded-lg bg-gradient-to-r from-cyber-cyan to-cyber-green text-black font-display font-black text-sm tracking-wider uppercase hover:shadow-neon-cyan transition-all flex items-center justify-center gap-2 animate-bounce"
                >
                  <Play className="w-4 h-4 fill-current" />
                  ENTER OPERATIONS CENTER
                </button>
              ) : (
                <div className="text-xs font-mono text-cyber-muted animate-pulse">
                  [ESTABLISHING NEURAL LINK...]
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Briefing page (re-keyed so each page fades in) */}
            <div key={pageIdx} className="animate-fadeIn space-y-4 min-h-[380px]">
              <div className="text-[11px] font-mono text-cyber-muted">
                Briefing {pageIdx + 1} of {BRIEFING_PAGES.length}
              </div>
              <h2 className="text-xl sm:text-2xl font-display font-black text-white">{page.title}</h2>
              <p className="text-xs sm:text-sm font-mono text-slate-300 leading-relaxed">{page.intro}</p>

              <div className="space-y-2.5">
                {page.cards.map((card) => (
                  <div
                    key={card.heading}
                    className={`flex items-start gap-3 p-3 rounded-lg bg-black/50 border ${card.border}`}
                  >
                    <div className="mt-0.5 shrink-0">{card.badge}</div>
                    <div>
                      <div className="text-sm font-display font-bold text-white">{card.heading}</div>
                      <p className="text-xs font-mono text-slate-400 leading-relaxed">{card.text}</p>
                    </div>
                  </div>
                ))}
              </div>

              {page.footer && (
                <p className="text-xs font-mono text-cyber-cyan leading-relaxed">{page.footer}</p>
              )}
            </div>

            {/* Pagination controls */}
            <div className="mt-6 flex items-center justify-between gap-3">
              <button
                onClick={goBack}
                disabled={pageIdx === 0}
                className="px-4 py-2.5 rounded-lg border border-slate-700 text-xs font-mono text-slate-300 hover:text-white hover:border-slate-500 transition-all flex items-center gap-1 disabled:opacity-30 disabled:pointer-events-none"
              >
                <ChevronLeft className="w-4 h-4" />
                BACK
              </button>

              <div className="flex items-center gap-2" role="tablist" aria-label="Briefing pages">
                {BRIEFING_PAGES.map((p, i) => (
                  <button
                    key={p.title}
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
                onClick={goNext}
                className={`px-5 py-2.5 rounded-lg font-display font-black text-xs tracking-wider uppercase flex items-center gap-2 transition-all ${
                  isLastPage
                    ? 'bg-gradient-to-r from-cyber-cyan to-cyber-green text-black hover:shadow-neon-cyan'
                    : 'bg-cyber-cyan/10 border border-cyber-cyan/40 text-cyber-cyan hover:bg-cyber-cyan/20'
                }`}
              >
                {isLastPage ? (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    BEGIN MISSIONS
                  </>
                ) : (
                  <>
                    NEXT
                    <ChevronRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </>
        )}

      </div>
    </div>
  );
};