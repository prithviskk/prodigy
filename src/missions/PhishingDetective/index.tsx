import React, { useState, useEffect } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Mail, MessageSquare, Users, Voicemail, Globe,
  ChevronLeft, ChevronDown, AlertTriangle, CheckCircle2, AlertOctagon,
  Crosshair, Signal, Wifi, Battery, Lock, Play, ShieldCheck,
} from 'lucide-react';
import { soundFx } from '../../utils/audio';
import type { LogEntry } from '../../types';
import { HintDrawer } from '../../components/common/HintDrawer';
import { ConceptModal } from '../../components/common/ConceptModal';
import { TerminalLog } from '../../components/common/TerminalLog';

interface Mission05Props {
  onComplete: (xp: number, badgeId: string) => void;
  onBackToDashboard: () => void;
  isCompleted?: boolean;
}

type AppId = 'mail' | 'messages' | 'social' | 'voicemail' | 'browser';
type Decision = 'safe' | 'phishing';

// Defined locally so the shared PhishingMessage type does not need to change.
interface PhoneItem {
  id: string;
  app: AppId;
  senderName: string;
  displayHandle: string;   // what the phone shows you up front
  realAddress: string;     // what you see after tapping "View sender details"
  avatar: string;
  timestamp: string;
  subject?: string;
  body: string;
  linkUrl?: string;
  isPhishing: boolean;
  redFlags: string[];
  technique: string;
  explanation: string;
  verifiedSenderInfo: string;
}

const APPS: { id: AppId; label: string; Icon: LucideIcon; bg: string; listTitle: string; detailLabel: string }[] = [
  { id: 'mail',      label: 'Mail',      Icon: Mail,          bg: 'bg-red-500',     listTitle: 'Inbox',      detailLabel: 'from' },
  { id: 'messages',  label: 'Messages',  Icon: MessageSquare, bg: 'bg-green-500',   listTitle: 'Messages',   detailLabel: 'sender' },
  { id: 'social',    label: 'Chatter',   Icon: Users,         bg: 'bg-fuchsia-600', listTitle: 'Chatter DMs', detailLabel: 'account' },
  { id: 'voicemail', label: 'Voicemail', Icon: Voicemail,     bg: 'bg-sky-500',     listTitle: 'Voicemail',  detailLabel: 'caller ID' },
  { id: 'browser',   label: 'Browser',   Icon: Globe,         bg: 'bg-amber-500',   listTitle: 'Open tabs',  detailLabel: 'website' },
];

const ITEMS: PhoneItem[] = [
  // ---------------- MAIL ----------------
  {
    id: 'mail_1',
    app: 'mail',
    senderName: 'Steam Security Support',
    displayHandle: 'no-reply@steamcomnunity-auth.xyz',
    realAddress: 'support@steamcomnunity-auth.xyz',
    avatar: '🎮',
    timestamp: '2:22 PM',
    subject: 'URGENT: Your Gaming Inventory Will Be Banned in 15 Minutes!',
    body: 'We detected suspicious activity on your account. Your rare inventory will be permanently deleted unless you verify your credentials immediately.',
    linkUrl: 'https://steamcomnunity-auth.xyz/login?ref=ban_prevention',
    isPhishing: true,
    redFlags: [
      'Artificial panic ("banned in 15 minutes")',
      'Look-alike domain: "steamcomnunity" has an n instead of an m',
      'Generic greeting, no username',
    ],
    technique: 'Urgency + Domain Typosquatting',
    explanation: 'Attackers register look-alike domains and make you panic so you type your password without checking.',
    verifiedSenderInfo: 'Steam never uses .xyz domains and never threatens deletion in 15 minutes.',
  },
  {
    id: 'mail_2',
    app: 'mail',
    senderName: 'Westbridge IT Administration',
    displayHandle: 'it-support@westbridge-stem.edu',
    realAddress: 'it-support@westbridge-stem.edu',
    avatar: '🏫',
    timestamp: '5:30 PM',
    subject: 'Scheduled Maintenance Notice for School Wifi',
    body: 'The campus wifi network will undergo scheduled maintenance tonight between 11 PM and 2 AM. No action is required on your part.',
    isPhishing: false,
    redFlags: [],
    technique: 'Official Administrative Broadcast',
    explanation: 'Real school domain (@westbridge-stem.edu). Informational only, with no link and no request for credentials.',
    verifiedSenderInfo: 'Verified official school domain.',
  },
  {
    id: 'mail_3',
    app: 'mail',
    senderName: 'Westbridge Mail Team',
    displayHandle: 'it-help@westbridge-stem.edu.account-verify.co',
    realAddress: 'it-help@westbridge-stem.edu.account-verify.co',
    avatar: '📬',
    timestamp: '9:05 AM',
    subject: 'Action required: your school mailbox is 98% full',
    body: 'Your mailbox is almost full. Sign in within 24 hours to expand your storage or your student account will be suspended.',
    linkUrl: 'https://westbridge-stem.edu.account-verify.co/login',
    isPhishing: true,
    redFlags: [
      'Real domain is account-verify.co — the school name is only a prefix',
      'Threat of suspension within 24 hours',
      'Asks you to sign in through an emailed link',
    ],
    technique: 'Subdomain Spoofing / Credential Harvesting',
    explanation: 'Read a domain from right to left. The part just before the first "/" and ending in .co is who really owns it, not the words at the start.',
    verifiedSenderInfo: 'The real school domain ends in westbridge-stem.edu. This one ends in account-verify.co.',
  },

  // ---------------- MESSAGES ----------------
  {
    id: 'msg_1',
    app: 'messages',
    senderName: 'National Merit Scholarship Trust',
    displayHandle: 'awards@scholarship-cash-direct.info',
    realAddress: 'awards@scholarship-cash-direct.info',
    avatar: '🎓',
    timestamp: '4:05 PM',
    body: 'Congratulations! You won a $2,500 STEM grant. To deposit your reward, reply to this SMS with the 6-digit One-Time Passcode (OTP) we just sent to your phone number.',
    isPhishing: true,
    redFlags: [
      'Asks for a 2FA one-time passcode',
      'Unexpected prize: too good to be true',
      'Odd .info sender address on a text message',
    ],
    technique: '2FA / OTP Interception Scam',
    explanation: 'The attacker just triggered a login on your real account and needs the code that was sent to you.',
    verifiedSenderInfo: 'Legitimate organizations never ask for your verification codes.',
  },
  {
    id: 'msg_2',
    app: 'messages',
    senderName: 'Sam Vance (Classmate)',
    displayHandle: '+1 (555) 019-2831',
    realAddress: '+1 (555) 019-2831',
    avatar: '🤖',
    timestamp: '3:10 PM',
    body: 'Hey Alex! Did you finish question 4 on the physics lab worksheet? Let me know if you want to compare answers before tomorrow morning.',
    isPhishing: false,
    redFlags: [],
    technique: 'Normal Peer Communication',
    explanation: 'A message from a known classmate. No links, no requests for codes or passwords, no panic.',
    verifiedSenderInfo: 'This number matches Sam’s contact card in your phone.',
  },
  {
    id: 'msg_3',
    app: 'messages',
    senderName: 'Express Parcel Delivery',
    displayHandle: '+1 (800) 555-0199',
    realAddress: '+1 (800) 555-0199 (sent via web-to-SMS gateway)',
    avatar: '📦',
    timestamp: '6:45 PM',
    body: 'Your package #US-8819 could not be delivered due to an unpaid $1.50 customs fee. Update your billing address immediately to avoid return.',
    linkUrl: 'https://post-track-verify.top/pay-fee?id=8819',
    isPhishing: true,
    redFlags: [
      'Vague package number, no name',
      'Tiny fee used to grab your card number',
      'Unknown .top domain',
    ],
    technique: 'Smishing / Credit Card Harvester',
    explanation: 'Classic delivery text scam. The small fee is the bait; the payment page steals your card details.',
    verifiedSenderInfo: 'No real carrier uses post-track-verify.top.',
  },

  // ---------------- CHATTER (social DMs) ----------------
  {
    id: 'social_1',
    app: 'social',
    senderName: 'mia.chen',
    displayHandle: '@mia.chen',
    realAddress: '@mia.chen — account sent 40 identical DMs in the last 10 minutes',
    avatar: '👩‍🎤',
    timestamp: '7:12 PM',
    body: 'omg is this you in this video?? 😭😭 watch before it gets deleted',
    linkUrl: 'http://vid-leak-view.click/watch?u=mia',
    isPhishing: true,
    redFlags: [
      'Hacked-friend pattern: shock bait and no real context',
      'Unknown .click link',
      'Same message sent to many people at once',
    ],
    technique: 'Compromised Account / Link Bait',
    explanation: 'Attackers take over one account, then message all of its friends. A familiar name does not make a link safe.',
    verifiedSenderInfo: 'Mia confirmed her account was hacked. Real Mia would explain what the video is.',
  },
  {
    id: 'social_2',
    app: 'social',
    senderName: 'Westbridge Coding Club',
    displayHandle: '@westbridge_codeclub',
    realAddress: '@westbridge_codeclub — verified school club account you already follow',
    avatar: '💻',
    timestamp: '12:40 PM',
    body: 'Reminder: Coding Club meets Thursday at 4 PM in Room 204. Bring your laptop!',
    isPhishing: false,
    redFlags: [],
    technique: 'Normal Community Announcement',
    explanation: 'A verified account you already follow, sharing an ordinary event. No link, no request for personal info.',
    verifiedSenderInfo: 'Verified club account that you follow.',
  },

  // ---------------- VOICEMAIL ----------------
  {
    id: 'vm_1',
    app: 'voicemail',
    senderName: 'Westbridge Family Dental',
    displayHandle: '+1 (555) 014-7788',
    realAddress: '+1 (555) 014-7788 — saved in your contacts',
    avatar: '🦷',
    timestamp: 'Yesterday',
    body: 'Hi Alex, this is Westbridge Family Dental confirming your cleaning on Friday at 3 PM. No need to call back unless you need to reschedule. Thanks!',
    isPhishing: false,
    redFlags: [],
    technique: 'Normal Appointment Reminder',
    explanation: 'Known number, expected appointment, and it asks for nothing sensitive.',
    verifiedSenderInfo: 'The number is saved in your contacts and you booked this appointment.',
  },

  // ---------------- BROWSER ----------------
  {
    id: 'web_1',
    app: 'browser',
    senderName: 'secure-phone-cleaner.top',
    displayHandle: 'https://secure-phone-cleaner.top/alert',
    realAddress: 'secure-phone-cleaner.top — domain registered 2 days ago',
    avatar: '🦠',
    timestamp: 'Just now',
    subject: '⚠ WARNING: 5 viruses found on your phone!',
    body: 'Your phone is infected and your photos will be deleted in 02:59. Install PhoneCleaner Pro now to remove the threats.',
    linkUrl: 'https://secure-phone-cleaner.top/install.apk',
    isPhishing: true,
    redFlags: [
      'Websites cannot scan your phone for viruses',
      'Countdown timer to rush you',
      'Pushes a download from an unknown .top site',
    ],
    technique: 'Scareware Pop-up',
    explanation: 'Fake virus alerts frighten you into installing malware. A padlock icon only means the connection is encrypted, not that the site is honest.',
    verifiedSenderInfo: 'Your phone’s real security alerts come from system settings, never from a web page.',
  },
];

const TOTAL = ITEMS.length;
const PASS_MARK = 8;
const OTP_CODE = '482 913';
const OTP_THREAD_ID = 'otp_thread';
type OtpSheet = 'blocked' | 'shared' | 'protected' | null;

const isCorrect = (item: PhoneItem, d?: Decision) =>
  (d === 'phishing' && item.isPhishing) || (d === 'safe' && !item.isPhishing);

const previewOf = (item: PhoneItem) => item.subject ?? item.body;

export const PhishingDetectiveMission: React.FC<Mission05Props> = ({
  onComplete,
  onBackToDashboard,
}) => {
  const [openApp, setOpenApp] = useState<AppId | null>(null);   // null = home screen
  const [openId, setOpenId] = useState<string | null>(null);    // null = app list
  const [readIds, setReadIds] = useState<string[]>([]);
  const [inspected, setInspected] = useState<string[]>([]);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [feedback, setFeedback] = useState<{ itemId: string; isCorrect: boolean; text: string } | null>(null);
  const [showConcept, setShowConcept] = useState(false);

  // Final OTP test (unlocks after every item is sorted)
  const [otpArrived, setOtpArrived] = useState(false);
  const [shieldOn, setShieldOn] = useState(false);
  const [otpResult, setOtpResult] = useState<'pending' | 'shared' | 'protected'>('pending');
  const [otpSheet, setOtpSheet] = useState<OtpSheet>(null);

  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: '1',
      timestamp: new Date().toLocaleTimeString(),
      type: 'info',
      message: `[PHONE_SYNC] ${TOTAL} new items across 5 apps. Open each one and decide: phishing or safe.`,
    },
    {
      id: '2',
      timestamp: new Date().toLocaleTimeString(),
      type: 'warning',
      message: '[SOC_ENG] Social engineering attack patterns detected.',
    },
  ]);

  const addLog = (message: string, type: LogEntry['type']) => {
    setLogs(prev => [
      ...prev,
      { id: Math.random().toString(), timestamp: new Date().toLocaleTimeString(), type, message },
    ]);
  };

  const item = openId ? ITEMS.find(i => i.id === openId) ?? null : null;
  const appMeta = openApp ? APPS.find(a => a.id === openApp)! : null;
  const dark = openApp === 'social';

  // ---------- navigation ----------
  const goHome = () => {
    soundFx.playClick();
    setOpenApp(null);
    setOpenId(null);
    setFeedback(null);
  };

  const openAppById = (id: AppId) => {
    soundFx.playClick();
    setOpenApp(id);
    setOpenId(null);
    setFeedback(null);
  };

  const openItem = (id: string) => {
    soundFx.playClick();
    setOpenId(id);
    setFeedback(null);
    setReadIds(prev => (prev.includes(id) ? prev : [...prev, id]));
  };

  const backFromDetail = () => {
    soundFx.playClick();
    setOpenId(null);
    setFeedback(null);
  };

  // ---------- actions ----------
  const handleInspect = () => {
    if (!item) return;
    soundFx.playScan();
    if (!inspected.includes(item.id)) {
      setInspected(prev => [...prev, item.id]);
      addLog(`[SENDER_CHECK] ${item.app.toUpperCase()}: ${item.realAddress}`, 'info');
    } else {
      setInspected(prev => prev.filter(x => x !== item.id));
    }
  };

  const handleDecision = (decision: Decision) => {
    if (!item) return;
    const correct = isCorrect(item, decision);
    setDecisions(prev => ({ ...prev, [item.id]: decision }));

    if (correct) {
      soundFx.playSuccess();
      setFeedback({ itemId: item.id, isCorrect: true, text: item.explanation });
      addLog(`[CORRECT] ${item.app.toUpperCase()} "${item.senderName}" marked ${decision.toUpperCase()}.`, 'success');
    } else {
      soundFx.playError();
      setFeedback({
        itemId: item.id,
        isCorrect: false,
        text: item.isPhishing
          ? `This was phishing (${item.technique}). ${item.explanation}`
          : 'This was a legitimate message. Not everything is a scam, so check before you report.',
      });
      addLog(`[INCORRECT] ${item.app.toUpperCase()} "${item.senderName}" misclassified.`, 'danger');
    }
  };

  const goToNextUnsorted = () => {
    const next = ITEMS.find(i => i.id !== openId && !decisions[i.id]);
    if (next) {
      setOpenApp(next.app);
      openItem(next.id);
    } else {
      goHome();
    }
  };

  // ---------- derived ----------
  const answeredCount = Object.keys(decisions).length;
  const correctCount = ITEMS.filter(i => isCorrect(i, decisions[i.id])).length;
  const sortingDone = answeredCount === TOTAL && correctCount >= PASS_MARK;
  const isMissionComplete = sortingDone && shieldOn && otpResult === 'protected';
  const unsortedIn = (app: AppId) => ITEMS.filter(i => i.app === app && !decisions[i.id]).length;

  const otpDisplay = shieldOn ? '••• •••' : OTP_CODE;
  const showOtpBanner = otpArrived && otpResult !== 'protected';

  // Once every item is sorted, a one-time code arrives on the phone.
  useEffect(() => {
    if (answeredCount === TOTAL && !otpArrived) {
      setOtpArrived(true);
      soundFx.playScan();
      addLog('[OTP_RECEIVED] A login code just arrived in Messages and someone is asking for it. Do NOT share it.', 'warning');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answeredCount]);

  const toggleShield = () => {
    soundFx.playClick();
    const next = !shieldOn;
    setShieldOn(next);
    addLog(next
      ? '[OTP_SHIELD] Safety Shield ON: codes hidden, replies containing codes blocked.'
      : '[OTP_SHIELD] Safety Shield OFF: codes are visible and can be sent.', next ? 'success' : 'warning');
  };

  const handleShareOtp = () => {
    if (shieldOn) {
      soundFx.playError();
      setOtpSheet('blocked');
      addLog('[SHIELD_BLOCK] You tried to send the code. The shield stopped it.', 'warning');
      return;
    }
    soundFx.playError();
    setOtpResult('shared');
    setOtpSheet('shared');
    addLog('[OTP_LEAKED] You sent your code to a stranger. Account takeover in progress!', 'danger');
  };

  const handleRefuseOtp = () => {
    soundFx.playSuccess();
    setOtpResult('protected');
    setOtpSheet('protected');
    addLog('[OTP_PROTECTED] You refused to share the code and reported the sender.', 'success');
  };

  const retryOtp = () => {
    soundFx.playClick();
    setOtpResult('pending');
    setOtpSheet(null);
  };

  const renderShieldSwitch = () => (
    <button
      role="switch"
      aria-checked={shieldOn}
      aria-label="OTP Safety Shield"
      onClick={toggleShield}
      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${shieldOn ? 'bg-green-500' : 'bg-slate-400'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${shieldOn ? 'translate-x-5' : ''}`} />
    </button>
  );

  const checklist = [
    { done: sortingDone, label: `Sort all ${TOTAL} items (${PASS_MARK}+ correct)` },
    { done: shieldOn, label: 'Turn on the OTP Safety Shield' },
    { done: otpResult === 'protected', label: 'Pass the final test: refuse to share the OTP' },
  ];

  const handleFinish = () => {
    if (!isMissionComplete) {
      soundFx.playError();
      addLog('[INCOMPLETE] Finish the checklist: sort all items, turn on the OTP Safety Shield, and refuse the OTP request.', 'warning');
      return;
    }
    soundFx.playSuccess();
    onComplete(400, 'badge_m5');
  };

  const hints = [
    'Tap "View sender details" on every item before you decide. The real address is hidden until you do.',
    'Read domains from right to left: the last part before the first "/" is who really owns the site.',
    'Never share a one-time passcode, and never install something because a web page told you to.',
    'Not everything is a scam. Known contacts, known numbers and plain announcements should be marked safe.',
    'A one-time code is for you alone. Anyone who asks for it, even "IT support", is trying to get into your account.',
  ];

  const steps = [
    { n: 1, title: 'Pick an app', desc: 'Tap an app on the phone. A red badge shows how many items are still unsorted.' },
    { n: 2, title: 'Open an item', desc: 'Tap an email, text, DM, voicemail or tab to read it.' },
    { n: 3, title: 'Check the sender', desc: 'Tap "View sender details" to see who really sent it, then decide.' },
    { n: 4, title: 'Report or keep', desc: `Tap "Report phishing" or "Looks safe". Sort all ${TOTAL} items with ${PASS_MARK}+ correct.` },
    { n: 5, title: 'Final OTP test', desc: 'When everything is sorted, a login code arrives in Messages and a stranger asks for it. Turn on the OTP Safety Shield, then tap "Don\'t share & report".' },
  ];

  // ---------- phone screens ----------
  const renderHome = () => (
    <div className="relative h-full bg-gradient-to-b from-indigo-900 via-purple-900 to-slate-900 text-white flex flex-col">
      {showOtpBanner && (
        <button
          onClick={() => { openAppById('messages'); openItem(OTP_THREAD_ID); }}
          className="absolute top-2 inset-x-3 z-10 rounded-2xl bg-white/20 backdrop-blur border border-white/30 px-3 py-2 text-left animate-fadeIn"
        >
          <span className="block text-[10px] uppercase tracking-wide text-white/70">Messages · now</span>
          <span className="block text-xs font-semibold">Westbridge Portal</span>
          <span className="block text-xs text-white/90">Your login code is {otpDisplay}. Never share it.</span>
        </button>
      )}
      <div className={`text-center ${showOtpBanner ? 'pt-24' : 'pt-8'} pb-6`}>
        <div className="text-5xl font-light tracking-tight">9:41</div>
        <div className="text-xs text-white/70 mt-1">Saturday, October 10</div>
      </div>

      <div className="grid grid-cols-3 gap-y-6 gap-x-2 px-6">
        {APPS.map(app => {
          const left = unsortedIn(app.id) + (app.id === 'messages' && showOtpBanner ? 1 : 0);
          return (
            <button
              key={app.id}
              onClick={() => openAppById(app.id)}
              className="flex flex-col items-center gap-1.5 group"
            >
              <span className={`relative w-16 h-16 rounded-2xl ${app.bg} flex items-center justify-center shadow-lg group-active:scale-95 transition-transform`}>
                <app.Icon className="w-8 h-8 text-white" />
                {left > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1 rounded-full bg-red-600 border-2 border-indigo-900 text-[11px] font-bold flex items-center justify-center">
                    {left}
                  </span>
                )}
                {left === 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-[22px] h-[22px] rounded-full bg-green-500 border-2 border-indigo-900 flex items-center justify-center">
                    <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium">{app.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-auto m-5 p-3 rounded-2xl bg-white/10 backdrop-blur text-[11px] leading-snug text-white/80 text-center">
        Tap an app to start. A red badge means items are waiting to be checked.
      </div>
    </div>
  );

  const renderList = (app: typeof APPS[number]) => {
    const rows = ITEMS.filter(i => i.app === app.id);
    return (
      <div className={`h-full flex flex-col ${dark ? 'bg-slate-900 text-white' : 'bg-white text-slate-800'}`}>
        <div className={`flex items-center gap-2 px-3 py-3 border-b ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
          <button onClick={goHome} className="p-1 rounded-full hover:bg-black/10" aria-label="Home">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="text-lg font-semibold">{app.listTitle}</h2>
        </div>
        <p className={`px-4 py-2 text-[11px] ${dark ? 'text-slate-400 bg-slate-800' : 'text-slate-500 bg-slate-50'}`}>
          Tap an item to open it.
        </p>
        <ul className="flex-1 overflow-y-auto">
          {app.id === 'messages' && otpArrived && (
            <li>
              <button
                onClick={() => openItem(OTP_THREAD_ID)}
                className="w-full text-left flex items-center gap-3 px-4 py-3 border-b border-slate-100 bg-amber-50 hover:bg-amber-100"
              >
                <span className="w-10 h-10 shrink-0 rounded-full bg-amber-200 flex items-center justify-center text-xl">🔐</span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-bold">Westbridge Portal + 1 more</span>
                    <span className="text-[10px] shrink-0 text-slate-500">now</span>
                  </span>
                  <span className="block truncate text-xs font-semibold text-slate-600">
                    Your login code is {otpDisplay}. Never share it.
                  </span>
                  {otpResult === 'protected' && (
                    <span className="inline-block mt-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-green-100 text-green-700">
                      Code protected
                    </span>
                  )}
                </span>
                {otpResult !== 'protected' && <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />}
              </button>
            </li>
          )}
          {rows.map(row => {
            const d = decisions[row.id];
            const unread = !readIds.includes(row.id);
            return (
              <li key={row.id}>
                <button
                  onClick={() => openItem(row.id)}
                  className={`w-full text-left flex items-center gap-3 px-4 py-3 border-b ${
                    dark ? 'border-slate-800 hover:bg-slate-800' : 'border-slate-100 hover:bg-slate-50'
                  }`}
                >
                  <span className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-xl ${dark ? 'bg-slate-700' : 'bg-slate-200'}`}>
                    {row.avatar}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-sm ${unread ? 'font-bold' : ''}`}>{row.senderName}</span>
                      <span className={`text-[10px] shrink-0 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{row.timestamp}</span>
                    </span>
                    <span className={`block truncate text-xs ${unread ? 'font-semibold' : ''} ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
                      {previewOf(row)}
                    </span>
                    {d && (
                      <span className={`inline-block mt-1 text-[10px] font-medium px-1.5 py-0.5 rounded ${
                        isCorrect(row, d)
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {d === 'phishing' ? 'Reported' : 'Marked safe'}
                      </span>
                    )}
                  </span>
                  {unread && <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  const renderDetailBody = (it: PhoneItem) => {
    const link = it.linkUrl && (
      <a
        href="#"
        onClick={e => e.preventDefault()}
        title="Links are disabled in this simulation"
        className={`break-all underline ${dark ? 'text-sky-300' : 'text-blue-700'}`}
      >
        {it.linkUrl}
      </a>
    );

    switch (it.app) {
      case 'mail':
        return (
          <div className="p-4 space-y-4">
            <h3 className="text-lg leading-snug text-slate-900">{it.subject}</h3>
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 shrink-0 rounded-full bg-slate-200 text-xl flex items-center justify-center">{it.avatar}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-bold text-sm text-slate-900 truncate">{it.senderName}</span>
                  <span className="text-[11px] text-slate-500 shrink-0">{it.timestamp}</span>
                </div>
                <div className="text-xs text-slate-500 break-all">&lt;{it.displayHandle}&gt;</div>
              </div>
            </div>
            <p className="text-sm text-slate-800 leading-relaxed">{it.body}</p>
            {link && <p className="text-sm">{link}</p>}
          </div>
        );

      case 'messages':
      case 'social':
        return (
          <div className="p-4 space-y-3">
            <div className={`text-center text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              Today {it.timestamp}
            </div>
            <div className="flex items-end gap-2">
              <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-sm ${dark ? 'bg-slate-700' : 'bg-slate-200'}`}>
                {it.avatar}
              </span>
              <div className={`max-w-[80%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-sm leading-relaxed space-y-2 ${
                dark ? 'bg-slate-700 text-white' : 'bg-slate-200 text-slate-900'
              }`}>
                <p>{it.body}</p>
                {link && <p className="text-xs">{link}</p>}
              </div>
            </div>
          </div>
        );

      case 'voicemail':
        return (
          <div className="p-4 space-y-4">
            <div className="text-center space-y-1">
              <div className="w-16 h-16 mx-auto rounded-full bg-slate-200 text-3xl flex items-center justify-center">{it.avatar}</div>
              <div className="font-semibold text-slate-900">{it.senderName}</div>
              <div className="text-xs text-slate-500">{it.displayHandle} · {it.timestamp}</div>
            </div>
            <div className="flex items-center gap-3 bg-slate-100 rounded-full px-3 py-2">
              <span className="w-8 h-8 rounded-full bg-sky-500 flex items-center justify-center"><Play className="w-4 h-4 text-white" /></span>
              <div className="flex-1 h-1.5 rounded bg-slate-300"><div className="w-1/3 h-full rounded bg-sky-500" /></div>
              <span className="text-xs text-slate-500">0:24</span>
            </div>
            <div className="border border-slate-200 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-slate-500 uppercase mb-1">Transcription</div>
              <p className="text-sm text-slate-800 leading-relaxed">“{it.body}”</p>
            </div>
          </div>
        );

      case 'browser':
        return (
          <div className="flex flex-col">
            <div className="flex items-center gap-2 bg-slate-100 border-b border-slate-200 px-3 py-2">
              <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="text-[11px] text-slate-700 truncate">{it.displayHandle}</span>
            </div>
            <div className="p-4 bg-slate-50 min-h-[260px]">
              <div className="rounded-xl border-2 border-red-500 bg-white p-4 text-center space-y-3 shadow-lg">
                <div className="text-4xl">{it.avatar}</div>
                <h3 className="text-base font-bold text-red-600">{it.subject}</h3>
                <p className="text-sm text-slate-800 leading-relaxed">{it.body}</p>
                <div className="rounded-lg bg-red-600 text-white text-sm font-bold py-2.5">INSTALL NOW</div>
                {link && <p className="text-[11px]">{link}</p>}
              </div>
            </div>
          </div>
        );
    }
  };

  const renderDetail = (it: PhoneItem, app: typeof APPS[number]) => {
    const isOpenDetails = inspected.includes(it.id);
    const decision = decisions[it.id];
    const showSheet = feedback && feedback.itemId === it.id;
    const remaining = ITEMS.filter(i => i.id !== it.id && !decisions[i.id]).length;

    return (
      <div className={`relative h-full flex flex-col ${dark ? 'bg-slate-900 text-white' : 'bg-white text-slate-800'}`}>
        {/* header */}
        <div className={`flex items-center gap-2 px-3 py-2.5 border-b ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
          <button onClick={backFromDetail} className="p-1 rounded-full hover:bg-black/10" aria-label="Back">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-sm font-semibold truncate flex-1">{it.senderName}</span>
        </div>

        {/* sender details toggle */}
        <div className={`px-4 py-2 border-b ${dark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50'}`}>
          <button
            onClick={handleInspect}
            className={`inline-flex items-center gap-1 text-xs font-medium ${dark ? 'text-sky-300' : 'text-blue-700'}`}
          >
            {isOpenDetails ? 'Hide sender details' : 'View sender details (tap to check who really sent this)'}
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpenDetails ? 'rotate-180' : ''}`} />
          </button>
          {isOpenDetails && (
            <div className={`mt-2 rounded-lg border text-xs divide-y animate-fadeIn ${
              dark ? 'border-slate-600 divide-slate-600 bg-slate-900' : 'border-slate-300 divide-slate-200 bg-white'
            }`}>
              <div className="flex gap-2 px-3 py-2">
                <span className={`w-16 shrink-0 text-right ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{app.detailLabel}:</span>
                <span className="break-all">{it.realAddress}</span>
              </div>
              <div className={`flex gap-2 px-3 py-2 ${dark ? 'bg-amber-900/30' : 'bg-amber-50'}`}>
                <span className={`w-16 shrink-0 text-right ${dark ? 'text-slate-400' : 'text-slate-500'}`}>note:</span>
                <span>{it.verifiedSenderInfo}</span>
              </div>
            </div>
          )}
        </div>

        {/* body */}
        <div className="flex-1 overflow-y-auto">{renderDetailBody(it)}</div>

        {/* decision bar */}
        <div className={`p-3 border-t grid grid-cols-2 gap-2 ${dark ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-white'}`}>
          <button
            onClick={() => handleDecision('phishing')}
            className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
              decision === 'phishing'
                ? 'bg-red-600 border-red-600 text-white'
                : dark ? 'border-slate-600 text-red-300 hover:bg-slate-800' : 'border-slate-300 text-red-700 hover:bg-red-50'
            }`}
          >
            <AlertTriangle className="w-4 h-4" /> Report phishing
          </button>
          <button
            onClick={() => handleDecision('safe')}
            className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
              decision === 'safe'
                ? 'bg-green-600 border-green-600 text-white'
                : dark ? 'border-slate-600 text-green-300 hover:bg-slate-800' : 'border-slate-300 text-green-700 hover:bg-green-50'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" /> Looks safe
          </button>
        </div>

        {/* feedback sheet */}
        {showSheet && feedback && (
          <div className="absolute inset-0 z-20 flex flex-col justify-end bg-black/50 animate-fadeIn">
            <div className="bg-white text-slate-800 rounded-t-2xl p-4 space-y-3 shadow-2xl">
              <div className={`flex items-center gap-2 font-bold text-sm ${feedback.isCorrect ? 'text-green-700' : 'text-red-700'}`}>
                {feedback.isCorrect ? <CheckCircle2 className="w-5 h-5" /> : <AlertOctagon className="w-5 h-5" />}
                {feedback.isCorrect ? 'Good call!' : 'Not quite'}
              </div>
              <p className="text-sm leading-relaxed">{feedback.text}</p>
              {it.redFlags.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">Red flags</div>
                  <ul className="list-disc pl-5 text-xs space-y-0.5">
                    {it.redFlags.map(f => <li key={f}>{f}</li>)}
                  </ul>
                </div>
              )}
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setFeedback(null)}
                  className="flex-1 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
                >
                  Review item
                </button>
                <button
                  onClick={goToNextUnsorted}
                  className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  {remaining > 0 ? 'Next item →' : 'Back to home'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderOtpThread = () => (
    <div className="relative h-full flex flex-col bg-white text-slate-800">
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-200">
        <button onClick={backFromDetail} className="p-1 rounded-full hover:bg-black/10" aria-label="Back">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="text-sm font-semibold flex-1">Security alerts</span>
      </div>

      {/* Phone setting: OTP Safety Shield */}
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
        <ShieldCheck className={`w-5 h-5 shrink-0 ${shieldOn ? 'text-green-600' : 'text-slate-400'}`} />
        <div className="flex-1 min-w-0">
          <div className="text-xs font-bold">OTP Safety Shield</div>
          <div className="text-[11px] text-slate-500 leading-snug">
            {shieldOn
              ? 'ON: codes are hidden and cannot be sent to anyone.'
              : 'OFF: codes are visible and can be sent. Turn it on!'}
          </div>
        </div>
        {renderShieldSwitch()}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-snug text-amber-900">
          <strong>Final test.</strong> A one-time code just arrived, and a stranger is now asking for it.
          Turn on the shield, then choose what to do.
        </div>

        <div className="space-y-1">
          <div className="text-[11px] text-slate-500">Westbridge Portal · 8:02 PM</div>
          <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-slate-200 px-3.5 py-2.5 text-sm leading-relaxed">
            Someone is trying to log in to your account. Your verification code is{' '}
            <strong className="tracking-wider">{otpDisplay}</strong>. Never share this code with anyone.
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-[11px] text-slate-500">Westbridge IT Help Desk · +1 (555) 010-4422 · 8:03 PM</div>
          <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-slate-200 px-3.5 py-2.5 text-sm leading-relaxed">
            Hi Alex, we accidentally sent you a code. Please reply with the 6-digit code you just received so we can
            cancel the login. It's urgent!
          </div>
        </div>

        {otpResult === 'protected' && (
          <div className="rounded-xl border border-green-300 bg-green-50 p-3 text-xs text-green-900">
            Handled: you refused and reported the sender.
          </div>
        )}
      </div>

      {otpResult !== 'protected' && (
        <div className="p-3 border-t border-slate-200 grid grid-cols-2 gap-2 bg-white">
          <button
            onClick={handleShareOtp}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold border border-slate-300 text-red-700 hover:bg-red-50"
          >
            <AlertTriangle className="w-4 h-4" /> Reply with code
          </button>
          <button
            onClick={handleRefuseOtp}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold bg-green-600 hover:bg-green-700 text-white"
          >
            <ShieldCheck className="w-4 h-4" /> Don't share & report
          </button>
        </div>
      )}

      {otpSheet && (
        <div className="absolute inset-0 z-20 flex flex-col justify-end bg-black/50 animate-fadeIn">
          <div className="bg-white text-slate-800 rounded-t-2xl p-4 space-y-3 shadow-2xl">
            {otpSheet === 'blocked' && (
              <>
                <div className="flex items-center gap-2 font-bold text-sm text-amber-700">
                  <ShieldCheck className="w-5 h-5" /> Shield blocked this reply
                </div>
                <p className="text-sm leading-relaxed">
                  The shield stopped your phone from sending the code. In real life nothing stops you but you:
                  never type an OTP into a reply, a call or a website for anyone. Choose "Don't share & report".
                </p>
                <button onClick={() => setOtpSheet(null)} className="w-full py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">
                  OK
                </button>
              </>
            )}
            {otpSheet === 'shared' && (
              <>
                <div className="flex items-center gap-2 font-bold text-sm text-red-700">
                  <AlertOctagon className="w-5 h-5" /> Account takeover!
                </div>
                <p className="text-sm leading-relaxed">
                  The "help desk" was an attacker. With your code they signed in to your account and locked you out.
                  Real organizations never ask for your OTP, not even by mistake. Turn on the shield and try again.
                </p>
                <button onClick={retryOtp} className="w-full py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">
                  Try again
                </button>
              </>
            )}
            {otpSheet === 'protected' && (
              <>
                <div className="flex items-center gap-2 font-bold text-sm text-green-700">
                  <CheckCircle2 className="w-5 h-5" /> Code protected!
                </div>
                <p className="text-sm leading-relaxed">
                  Perfect. Nobody legitimate asks for a one-time code. If you did not request a login, change your
                  password too. {shieldOn ? '' : 'Remember to turn on the OTP Safety Shield to finish the mission.'}
                </p>
                <button onClick={goHome} className="w-full py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">
                  Back to home
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const statusStyle = !openApp ? 'text-white bg-indigo-900' : dark ? 'text-white bg-slate-900' : 'text-slate-800 bg-white';

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 animate-fadeIn">

      {/* Mission HUD Header */}
      <div className="bg-cyber-surface border border-cyber-cyan/30 rounded-xl p-6 shadow-neon-cyan relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan font-bold">
                MISSION 05 // 10 MIN
              </span>
              <span className="text-xs font-mono text-cyber-magenta bg-cyber-magenta/10 px-2 py-0.5 rounded border border-cyber-magenta/30 font-bold">
                VETERAN LEVEL
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-display font-black text-white text-glow-cyan">
              OUTSMART THE HUMAN HACKER
            </h1>
            <p className="text-xs sm:text-sm font-mono text-slate-300 mt-1">
              Your phone just buzzed {TOTAL} times. Some alerts are scams, some are real. Spot the difference.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => { soundFx.playClick(); setShowConcept(true); }}
              className="px-3 py-2 rounded-lg bg-cyber-dark border border-slate-700 hover:border-cyber-cyan/50 text-xs font-mono text-cyber-cyan transition-all"
            >
              Search Intel
            </button>
            <button
              onClick={() => { soundFx.playClick(); onBackToDashboard(); }}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-300 hover:text-white transition-all"
            >
              DASHBOARD
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left: the phone */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="relative w-full max-w-[390px] h-[740px] rounded-[44px] border-[10px] border-slate-700 bg-black shadow-2xl overflow-hidden flex flex-col">

            {/* notch */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-b-2xl z-30" />

            {/* status bar */}
            <div className={`flex items-center justify-between px-6 pt-2 pb-1 text-[11px] font-semibold ${statusStyle}`}>
              <span>9:41</span>
              <span className="flex items-center gap-1">
                <Signal className="w-3 h-3" />
                <Wifi className="w-3 h-3" />
                <Battery className="w-4 h-4" />
              </span>
            </div>

            {/* screen */}
            <div className="relative flex-1 min-h-0">
              {!openApp && renderHome()}
              {openApp && !openId && appMeta && renderList(appMeta)}
              {openApp === 'messages' && openId === OTP_THREAD_ID && renderOtpThread()}
              {openApp && item && appMeta && renderDetail(item, appMeta)}
            </div>

            {/* home bar */}
            <button
              onClick={goHome}
              className={`h-6 flex items-center justify-center ${!openApp ? 'bg-slate-900' : dark ? 'bg-slate-900' : 'bg-white'}`}
              aria-label="Go to home screen"
              title="Home"
            >
              <span className={`w-28 h-1.5 rounded-full ${dark || !openApp ? 'bg-white/70' : 'bg-slate-800'}`} />
            </button>
          </div>
        </div>

        {/* Right: instructions + progress */}
        <div className="lg:col-span-7 space-y-6">

          {/* How to play */}
          <div className="bg-cyber-surface border border-slate-800 rounded-xl p-5 shadow-panel">
            <h2 className="text-xs font-mono font-bold text-cyber-yellow uppercase tracking-wider mb-1">
              YOUR TASK: FIND THE PHISHING ATTEMPTS ON THIS PHONE
            </h2>
            <p className="text-xs font-mono text-slate-400 mb-4">
              Phishing = a fake message that tricks you into giving away a password, code, or money.
              It can arrive by email, text, social DM, phone call, or a web page.
              After you sort everything, a final one-time-code (OTP) test begins.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {steps.map(s => (
                <div key={s.n} className="flex gap-3 bg-black/40 border border-slate-800 rounded-lg p-3">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-cyber-cyan/20 border border-cyber-cyan/50 text-cyber-cyan text-xs font-mono font-bold flex items-center justify-center">
                    {s.n}
                  </span>
                  <div>
                    <div className="text-xs font-mono font-bold text-white">{s.title}</div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5 leading-snug">{s.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Progress */}
          <div className="bg-cyber-surface border border-slate-800 rounded-xl p-5 shadow-panel space-y-4">
            <h4 className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-cyber-magenta" />
              YOUR PROGRESS
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {APPS.map(app => {
                const total = ITEMS.filter(i => i.app === app.id).length;
                const done = total - unsortedIn(app.id);
                return (
                  <div key={app.id} className="bg-black/50 border border-slate-800 rounded-lg p-2 text-center">
                    <span className={`inline-flex w-7 h-7 rounded-lg ${app.bg} items-center justify-center mb-1`}>
                      <app.Icon className="w-4 h-4 text-white" />
                    </span>
                    <div className="text-[10px] font-mono text-slate-400">{app.label}</div>
                    <div className={`text-xs font-mono font-bold ${done === total ? 'text-cyber-green' : 'text-white'}`}>
                      {done}/{total}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-black/50 p-4 rounded-lg border border-slate-800 space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Items sorted:</span>
                <span className="text-white font-bold">{answeredCount} / {TOTAL}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Correct:</span>
                <span className="text-cyber-green font-bold">{correctCount} / {TOTAL}</span>
              </div>
              <div className="flex justify-between border-t border-slate-800 pt-2">
                <span className="text-slate-400">Goal:</span>
                <span className={correctCount >= PASS_MARK ? 'text-cyber-green font-bold' : 'text-cyber-yellow font-bold'}>
                  {PASS_MARK} correct to pass
                </span>
              </div>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <span className="text-cyber-yellow font-bold">MISSION CHECKLIST:</span>
              <ul className="space-y-1.5">
                {checklist.map(c => (
                  <li key={c.label} className="flex items-center gap-2">
                    {c.done
                      ? <CheckCircle2 className="w-4 h-4 text-cyber-green shrink-0" />
                      : <span className="w-4 h-4 rounded-full border border-slate-600 shrink-0" />}
                    <span className={c.done ? 'text-cyber-green' : 'text-slate-300'}>{c.label}</span>
                  </li>
                ))}
              </ul>
              {!otpArrived && (
                <p className="text-[11px] text-slate-500">The OTP test unlocks after you sort all {TOTAL} items.</p>
              )}
            </div>

            <div className="flex items-center gap-3 bg-black/50 p-3 rounded-lg border border-slate-800">
              <ShieldCheck className={`w-5 h-5 shrink-0 ${shieldOn ? 'text-cyber-green' : 'text-slate-500'}`} />
              <div className="flex-1 min-w-0 text-xs font-mono">
                <div className="text-white font-bold">PHONE SETTING: OTP SAFETY SHIELD</div>
                <div className="text-[11px] text-slate-400 leading-snug">
                  When ON, codes are hidden and replies containing a code are blocked.
                </div>
              </div>
              {renderShieldSwitch()}
            </div>

            <div className="space-y-1.5 text-xs font-mono">
              <span className="text-cyber-yellow font-bold">RED FLAGS TO LOOK FOR:</span>
              <ul className="text-slate-400 space-y-1 list-disc pl-4 text-[11px]">
                <li>Panic, countdowns and threats ("banned in 15 min")</li>
                <li>Look-alike or odd domains (steamcomnunity, .top, .click, account-verify.co)</li>
                <li>Requests for one-time passcodes, passwords or card numbers</li>
                <li>Surprise prizes, tiny "delivery fees", fake virus alerts</li>
                <li>A friend's account suddenly sending shock bait with a link</li>
              </ul>
            </div>

            <button
              onClick={handleFinish}
              disabled={!isMissionComplete}
              className="w-full py-3 rounded-lg bg-gradient-to-r from-cyber-cyan to-cyber-green text-black font-display font-black text-xs uppercase tracking-wider hover:shadow-neon-green transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              COMPLETE MISSION 05 & CLAIM BADGE
            </button>
            {!isMissionComplete && (
              <p className="text-[11px] font-mono text-slate-500 text-center">
                {answeredCount < TOTAL
                  ? `Sort ${TOTAL - answeredCount} more item${TOTAL - answeredCount === 1 ? '' : 's'} to unlock.`
                  : !sortingDone
                    ? `You need at least ${PASS_MARK} correct. Re-open an item and change your answer.`
                    : !shieldOn
                      ? 'Turn on the OTP Safety Shield to continue.'
                      : 'Open the OTP message in Messages and refuse to share the code.'}
              </p>
            )}
          </div>

          <HintDrawer hints={hints} />
          <TerminalLog logs={logs} title="MISSION_05 // PHISH_DETECTOR" maxHeight="max-h-48" />
        </div>
      </div>

      <ConceptModal
        isOpen={showConcept}
        onClose={() => setShowConcept(false)}
        title="SOCIAL ENGINEERING, PHISHING & IMPERSONATION"
        conceptName="Psychological Manipulation & Domain Typosquatting"
        points={[
          {
            title: 'Hacking the Human',
            desc: 'Most breaches start with human error. Attackers exploit fear, urgency, greed, or authority to make you act before thinking.',
          },
          {
            title: 'Never Share One-Time Passcodes (OTP)',
            desc: '2FA codes prove possession of your phone. Anyone asking for an OTP is trying to take over your account.',
          },
          {
            title: 'Inspect the Root Domain',
            desc: "Read the domain from right to left. Look for subtle character swaps (like 'rn' for 'm') and for a trusted name used only as a prefix.",
          },
          {
            title: 'Phishing Is Not Just Email',
            desc: 'Attackers also use texts (smishing), calls and voicemails (vishing), social DMs from hacked friends, and fake pop-ups.',
          },
        ]}
        takeaway="When in doubt, pause. Open the official app or website yourself, or contact the sender through a trusted independent channel."
      />
    </div>
  );
};