import React, { useEffect, useState } from 'react';
import {
  Shield, AlertTriangle, CheckCircle2, Eye, MapPin,
  Clock, Image as ImageIcon, BookOpen,
  Layers, Sliders, ChevronRight, Lock, Timer,
  Heart, MessageCircle, Send, Bookmark, MoreHorizontal,
  Home, Search, PlusSquare, Film, ScanLine, Check, Bell,
} from 'lucide-react';
import { soundFx } from '../../utils/audio';
import type { LogEntry, SocialClue } from '../../types';
import { HintDrawer } from '../../components/common/HintDrawer';
import { ConceptModal } from '../../components/common/ConceptModal';
import { TerminalLog } from '../../components/common/TerminalLog';

interface Mission01Props {
  onComplete: (xp: number, badgeId: string) => void;
  onBackToDashboard: () => void;
  isCompleted?: boolean;
}

/* ------------------------------------------------------------------ */
/*  CONFIG                                                             */
/* ------------------------------------------------------------------ */

/** Seconds the player must observe the profile before scanning unlocks. */
const SCAN_DELAY_SECONDS = 60;

/** Where the randomly assigned profile id is remembered (per browser).
 *  Remove the localStorage lines in pickProfile() if you want a NEW random
 *  profile on every page load instead. */
const PROFILE_STORAGE_KEY = 'm1_profile_id';

/** Fallback image used if a profile's own image file is missing
 *  (file lives in /public/mini_banner1.jpeg). */

const DEFAULT_POST_IMAGE = '/mini_banner1.jpeg';

/* ------------------------------------------------------------------ */
/*  PROFILE DATA (5 fictional examples)                                */
/*                                                                     */
/*  IMAGE LOCATIONS (what to modify):                                  */
/*   1. photoPost.imageUrl inside each profile = that profile's post  */
/*      image, e.g. '/mission1/alex_hoodie.jpg'                       */
/*   2. DEFAULT_POST_IMAGE (top of file) = fallback if file missing.  */
/*   3. avatarUrl inside each profile = profile picture.              */
/*  Image files go in the /public folder (public/mission1/...).       */
/* ------------------------------------------------------------------ */

interface MissionProfile {
  id: string;
  name: string;
  handle: string;
  bio: string;
  bannerClass: string;
  avatarUrl: string;
  locationPost: { text: string; time: string; badge: string };
  photoPost: { text: string; imageUrl: string; placeholder: string };
  routinePost: { text: string; badge: string };
  comment: { user: string; text: string };
  clues: SocialClue[];
  inference: string;
}

const PROFILES: MissionProfile[] = [
  {
    id: 'alex',
    name: 'Alex Rivera',
    handle: '@alex_matrix24',
    bio: '🤖 High school robotics builder | Coffee addict ☕ | Catch me at CyberBytes Cafe every Friday!',
    bannerClass: 'from-blue-900 via-indigo-950 to-purple-950',
    avatarUrl: '',
    locationPost: {
      text: 'Friday study grind with the iced mocha! 💻✨ Best place to work before the weekend.',
      time: 'Friday 4:32 PM',
      badge: 'CyberBytes Cafe (Oak St)',
    },
    photoPost: {
      text: 'So proud of our team! We took 1st place in the regionals! 🏆',
      imageUrl: '\hoodie.jpg', // image file: public/mission1/alex_hoodie.jpg
      placeholder: '[PHOTO PREVIEW: Alex wearing "Westbridge STEM Academy" hoodie]',
    },
    routinePost: {
      text: 'Route 42 bus is delayed again today 🚌 Miss the stop every single Tuesday and Thursday!',
      badge: 'Daily 3:45 PM',
    },
    comment: {
      user: '@sam_codez',
      text: 'See you at the Hackathon this Saturday 10 AM at the Downtown Convention Center! Don’t be late!',
    },
    clues: [
      {
        id: 'clue_location',
        targetType: 'location',
        title: 'Geo-Tag: "CyberBytes Cafe (Oak St)"',
        detail: 'Explicit GPS check-in reveals Alex is at this specific coffee shop every Friday at 4:30 PM.',
        riskCategory: 'Location',
        found: false,
      },
      {
        id: 'clue_photo',
        targetType: 'photo',
        title: 'Photo: Robotics Team Hoodie with School Badge',
        detail: 'Hoodie embroidery clearly shows "Westbridge STEM Academy - Class of 2027".',
        riskCategory: 'Identity',
        found: false,
      },
      {
        id: 'clue_time',
        targetType: 'timestamp',
        title: 'Timestamp Aggregation: Daily 3:45 PM Bus Route',
        detail: 'Recurring posts from the same bus stop at 3:45 PM reveal exact transit route and timing.',
        riskCategory: 'Schedule',
        found: false,
      },
      {
        id: 'clue_comment',
        targetType: 'comment',
        title: 'Friend Comment: "See you at the Hackathon this Saturday 10 AM!"',
        detail: 'Reveals Alex will be away from home at a public expo venue this weekend.',
        riskCategory: 'Event',
        found: false,
      },
    ],
    inference:
      'Target Alex attends Westbridge STEM Academy, leaves daily via Route 42 Bus at 3:45 PM, sits predictably at CyberBytes Cafe every Friday at 4:30 PM, and will be away at the Downtown Convention Center this Saturday.',
  },
  {
    id: 'maya',
    name: 'Maya Chen',
    handle: '@maya_splash07',
    bio: '🏊 Swim team captain | Dog mom 🐶 | Sunrise laps are my therapy',
    bannerClass: 'from-cyan-900 via-sky-950 to-blue-950',
    avatarUrl: '',
    locationPost: {
      text: 'Another 6 AM practice done. Water was freezing but worth it! 💦',
      time: 'Monday 6:48 AM',
      badge: 'Lakeview Community Pool',
    },
    photoPost: {
      text: 'Varsity jackets finally arrived! Season 2026 here we come 💙',
      imageUrl: '\jacket.jpg', // image file: public/mission1/maya_jacket.jpg
      placeholder: '[PHOTO PREVIEW: Maya in "Riverside High Swim & Dive - Varsity" jacket]',
    },
    routinePost: {
      text: 'Walking Biscuit again through the park loop. Same loop, same time, every single day 🐕',
      badge: 'Daily 7:15 PM',
    },
    comment: {
      user: '@lena_lanes',
      text: 'Have an amazing trip next week!! Your house will be empty for 10 days, so jealous 😍✈️',
    },
    clues: [
      {
        id: 'clue_location',
        targetType: 'location',
        title: 'Geo-Tag: "Lakeview Community Pool"',
        detail: 'Public check-ins show Maya at this pool at 6 AM every Monday and Wednesday.',
        riskCategory: 'Location',
        found: false,
      },
      {
        id: 'clue_photo',
        targetType: 'photo',
        title: 'Photo: Varsity Jacket with School Name',
        detail: 'Jacket text reveals "Riverside High Swim & Dive" and her team role.',
        riskCategory: 'Identity',
        found: false,
      },
      {
        id: 'clue_time',
        targetType: 'timestamp',
        title: 'Timestamp Aggregation: Daily 7:15 PM Dog Walk',
        detail: 'Repeated posts reveal a fixed evening walking loop through Maple Park.',
        riskCategory: 'Schedule',
        found: false,
      },
      {
        id: 'clue_comment',
        targetType: 'comment',
        title: 'Friend Comment: "Your house will be empty for 10 days"',
        detail: 'Publicly announces that the home will be unoccupied next week.',
        riskCategory: 'Event',
        found: false,
      },
    ],
    inference:
      'Target Maya swims for Riverside High, is at Lakeview Pool at 6 AM on Mondays and Wednesdays, walks her dog alone through Maple Park every evening at 7:15 PM, and her home will be empty for 10 days next week.',
  },
  {
    id: 'jordan',
    name: 'Jordan Patel',
    handle: '@jordan_pixel99',
    bio: '🎮 Streamer in training | Tournament grinder | Pizza > everything 🍕',
    bannerClass: 'from-fuchsia-900 via-purple-950 to-slate-950',
    avatarUrl: '',
    locationPost: {
      text: 'Won the Saturday mini-tourney again 😎 Pixel Arcade is basically my second home.',
      time: 'Saturday 2:10 PM',
      badge: 'Pixel Arcade (Mall Rd)',
    },
    photoPost: {
      text: 'New stream setup is DONE. Look at that view! 🔥',
      imageUrl: '\stream-setup.webp', // image file: public/mission1/jordan_setup.jpg
      placeholder: '[PHOTO PREVIEW: Gaming desk with window showing street sign "Elm Court" + package label]',
    },
    routinePost: {
      text: 'Walking home from tuition via Canal Road. Streaming starts right after, 8 PM sharp every weeknight!',
      badge: 'Weeknights 7:30 PM',
    },
    comment: {
      user: '@gg_kiran',
      text: 'Sleepover at your place Friday? Your parents are out of town all weekend, right? 😏',
    },
    clues: [
      {
        id: 'clue_location',
        targetType: 'location',
        title: 'Geo-Tag: "Pixel Arcade (Mall Rd)"',
        detail: 'Tournament check-ins show Jordan is at this arcade every Saturday around 2 PM.',
        riskCategory: 'Location',
        found: false,
      },
      {
        id: 'clue_photo',
        targetType: 'photo',
        title: 'Photo: Window View + Package Label',
        detail: 'Street sign "Elm Court" visible through the window and a partial delivery label narrow down the home address.',
        riskCategory: 'Identity',
        found: false,
      },
      {
        id: 'clue_time',
        targetType: 'timestamp',
        title: 'Timestamp Aggregation: 7:30 PM Walk Home via Canal Road',
        detail: 'Regular posts reveal the route and time Jordan walks home after tuition.',
        riskCategory: 'Schedule',
        found: false,
      },
      {
        id: 'clue_comment',
        targetType: 'comment',
        title: 'Friend Comment: "Your parents are out of town all weekend"',
        detail: 'Reveals Jordan will be home without adult supervision this weekend.',
        riskCategory: 'Event',
        found: false,
      },
    ],
    inference:
      'Target Jordan lives on or near Elm Court, walks home alone via Canal Road around 7:30 PM, streams from a known room at 8 PM, and will be home without parents this weekend.',
  },
  {
    id: 'priya',
    name: 'Priya Nair',
    handle: '@priya_dances_',
    bio: '💃 Classical + hip-hop | Rhythm Studio family | Annual recital loading...',
    bannerClass: 'from-rose-900 via-pink-950 to-purple-950',
    avatarUrl: '',
    locationPost: {
      text: 'Tuesday rehearsal sweat session 😅 Two more weeks until the recital!',
      time: 'Tuesday 5:05 PM',
      badge: 'Rhythm Studio (2nd Ave)',
    },
    photoPost: {
      text: 'Picture day at school! Can we talk about this lanyard though 😂',
      imageUrl: 'd.png', // image file: public/mission1/priya_lanyard.jpg
      placeholder: '[PHOTO PREVIEW: Priya wearing a "St. Mary\'s Higher Secondary" ID lanyard with student number]',
    },
    routinePost: {
      text: 'Auto picks me up at the apartment gate at 8:10 AM sharp every morning. Never late!',
      badge: 'Daily 8:10 AM',
    },
    comment: {
      user: '@tara_tapdance',
      text: 'Recital this Sunday 6 PM at City Hall! Your whole family is coming too, right?',
    },
    clues: [
      {
        id: 'clue_location',
        targetType: 'location',
        title: 'Geo-Tag: "Rhythm Studio (2nd Ave)"',
        detail: 'Check-ins show Priya at this studio every Tuesday and Thursday at 5 PM.',
        riskCategory: 'Location',
        found: false,
      },
      {
        id: 'clue_photo',
        targetType: 'photo',
        title: 'Photo: School ID Lanyard',
        detail: 'Lanyard reveals "St. Mary\'s Higher Secondary" and a partially visible student ID number.',
        riskCategory: 'Identity',
        found: false,
      },
      {
        id: 'clue_time',
        targetType: 'timestamp',
        title: 'Timestamp Aggregation: Daily 8:10 AM Pickup',
        detail: 'Repeated posts reveal the exact pickup point and time at the apartment gate.',
        riskCategory: 'Schedule',
        found: false,
      },
      {
        id: 'clue_comment',
        targetType: 'comment',
        title: 'Friend Comment: "Recital Sunday 6 PM at City Hall"',
        detail: 'Reveals a public event where Priya and her whole family will be away from home.',
        riskCategory: 'Event',
        found: false,
      },
    ],
    inference:
      'Target Priya attends St. Mary\'s Higher Secondary, is picked up at her apartment gate at 8:10 AM daily, rehearses at Rhythm Studio on Tuesday and Thursday evenings, and her family will be at City Hall on Sunday at 6 PM.',
  },
  {
    id: 'sam',
    name: 'Sam Okafor',
    handle: '@sam_wheels_x',
    bio: '🚴 Cyclist | Weekend trail chaser | New bike, who dis?',
    bannerClass: 'from-emerald-900 via-teal-950 to-slate-950',
    avatarUrl: '',
    locationPost: {
      text: 'Sunday sunrise ride loading... Same starting point as always 🌅',
      time: 'Sunday 5:58 AM',
      badge: 'Harbor Trail Start Point',
    },
    photoPost: {
      text: 'IT ARRIVED!! Unboxing my new carbon bike 🚲🔥',
      imageUrl: '/unboxing.jpg',
      placeholder: '[PHOTO PREVIEW: Bike box with a shipping label showing full home address]',
    },
    routinePost: {
      text: 'Riding to Eastside College again. Leaving at 7:50 AM, locking the bike at the same rack every day.',
      badge: 'Daily 7:50 AM',
    },
    comment: {
      user: '@dani_drift',
      text: 'Nice bike! Don\'t leave it in the garage with the door open like last time lol. Back Monday from camp?',
    },
    clues: [
      {
        id: 'clue_location',
        targetType: 'location',
        title: 'Geo-Tag: "Harbor Trail Start Point"',
        detail: 'Ride logs show Sam starts here at 6 AM every Sunday.',
        riskCategory: 'Location',
        found: false,
      },
      {
        id: 'clue_photo',
        targetType: 'photo',
        title: 'Photo: Shipping Label on Bike Box',
        detail: 'The unboxing photo shows a readable label with full name and home address.',
        riskCategory: 'Identity',
        found: false,
      },
      {
        id: 'clue_time',
        targetType: 'timestamp',
        title: 'Timestamp Aggregation: Daily 7:50 AM Commute',
        detail: 'Posts reveal the departure time and the bike rack Sam uses at Eastside College.',
        riskCategory: 'Schedule',
        found: false,
      },
      {
        id: 'clue_comment',
        targetType: 'comment',
        title: 'Friend Comment: "Back Monday from camp?"',
        detail: 'Reveals Sam is away at a camp and the home or garage may be unattended until Monday.',
        riskCategory: 'Event',
        found: false,
      },
    ],
    inference:
      'Target Sam lives at the address on the shipping label, owns an expensive new bike, rides alone from Harbor Trail at 6 AM on Sundays, commutes to Eastside College at 7:50 AM, and is away until Monday.',
  },
];

/** Picks a random profile once per browser, then remembers it. */
const pickProfile = (): MissionProfile => {
  try {
    const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
    const match = PROFILES.find(p => p.id === saved);
    if (match) return match;
  } catch {
    /* storage unavailable, fall through to random */
  }
  const random = PROFILES[Math.floor(Math.random() * PROFILES.length)];
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, random.id);
  } catch {
    /* ignore */
  }
  return random;
};

const formatTime = (totalSeconds: number) => {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900';

/** Story-style avatar: gradient ring + initial (or image if avatarUrl is set). */
const Avatar: React.FC<{ name: string; src?: string; size: string; ring?: boolean }> = ({
  name,
  src,
  size,
  ring = true,
}) => (
  <div
    className={`${size} rounded-full p-[2px] shrink-0 ${
      ring ? 'bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600' : 'bg-slate-300'
    }`}
    aria-hidden="true"
  >
    <div className="w-full h-full rounded-full bg-white p-[2px]">
      {src ? (
        <img src={src} alt="" className="w-full h-full rounded-full object-cover" />
      ) : (
        <div className="w-full h-full rounded-full bg-slate-200 flex items-center justify-center text-sm font-bold text-slate-800">
          {name.charAt(0).toUpperCase()}
        </div>
      )}
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/*  COMPONENT                                                          */
/* ------------------------------------------------------------------ */

export const InvisibleInternetMission: React.FC<Mission01Props> = ({
  onComplete,
  onBackToDashboard,
}) => {
  // Random profile, fixed for this user
  const [profile] = useState<MissionProfile>(pickProfile);

  const [activeTab, setActiveTab] = useState<'investigate' | 'defender'>('investigate');
  const [clues, setClues] = useState<SocialClue[]>(() =>
    profile.clues.map(c => ({ ...c, found: false }))
  );
  const [selectedClueIds, setSelectedClueIds] = useState<string[]>([]);
  const [inferenceRevealed, setInferenceRevealed] = useState(false);
  const [showConcept, setShowConcept] = useState(false);

  // Scan lock timer
  const [secondsLeft, setSecondsLeft] = useState(SCAN_DELAY_SECONDS);
  const scanUnlocked = secondsLeft <= 0;

  // Scan mode + "timer finished" indications
  const [scanMode, setScanMode] = useState(false);
  const [showUnlockToast, setShowUnlockToast] = useState(false);
  /** 0 = hidden, 1 = line at top, 2 = line sweeps to bottom */
  const [sweep, setSweep] = useState<0 | 1 | 2>(0);

  // Feed interactions (decorative likes)
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const toggleLike = (id: string) => setLiked(prev => ({ ...prev, [id]: !prev[id] }));

  // Post image: 0 = profile image, 1 = fallback banner, 2 = text placeholder
  const [postImageStage, setPostImageStage] = useState<0 | 1 | 2>(0);
  const photoSrc =
    postImageStage === 0
      ? profile.photoPost.imageUrl
      : postImageStage === 1
      ? DEFAULT_POST_IMAGE
      : '';

  // Defender Mode Toggles
  const [privacySettings, setPrivacySettings] = useState({
    stripGeoTags: false,
    privateAudience: false,
    blurIdentityMarkers: false,
    sanitizeComments: false,
  });

  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: '1',
      timestamp: new Date().toLocaleTimeString(),
      type: 'info',
      message: `[M1_INIT] Profile telemetry loaded for target ${profile.handle}.`,
    },
    {
      id: '2',
      timestamp: new Date().toLocaleTimeString(),
      type: 'warning',
      message: '[ANALYSIS] High volume of unredacted metadata detected on public social feed.',
    },
    {
      id: '3',
      timestamp: new Date().toLocaleTimeString(),
      type: 'info',
      message: `[SCANNER] Metadata scanner calibrating... online in ${formatTime(SCAN_DELAY_SECONDS)}. Scroll the feed and observe carefully.`,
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

  // Countdown
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  // Timer finished: announce it (sound, toast, log, vibration)
  useEffect(() => {
    if (scanUnlocked) {
      soundFx.playSuccess();
      addLog('[SCANNER ONLINE] Timer finished. Press SCAN on the phone, then tap the highlighted items to extract clues.', 'success');
      setShowUnlockToast(true);
      try {
        navigator.vibrate?.(200);
      } catch {
        /* vibration not supported */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanUnlocked]);

  // Auto-hide the toast
  useEffect(() => {
    if (!showUnlockToast) return;
    const t = setTimeout(() => setShowUnlockToast(false), 7000);
    return () => clearTimeout(t);
  }, [showUnlockToast]);

  // Scan sweep animation (a cyan line moving down the phone screen)
  useEffect(() => {
    if (sweep === 1) {
      const t = setTimeout(() => setSweep(2), 50);
      return () => clearTimeout(t);
    }
    if (sweep === 2) {
      const t = setTimeout(() => setSweep(0), 1700);
      return () => clearTimeout(t);
    }
  }, [sweep]);

  const handleScanToggle = () => {
    if (!scanUnlocked) {
      soundFx.playError();
      addLog(`[LOCKED] Scanner offline. Available in ${formatTime(secondsLeft)}.`, 'warning');
      return;
    }
    if (scanMode) {
      soundFx.playClick();
      setScanMode(false);
      addLog('[SCAN] Scan mode stopped.', 'info');
      return;
    }
    soundFx.playScan();
    setScanMode(true);
    setShowUnlockToast(false);
    setSweep(1);
    addLog('[SCAN] Scanning feed... tap the highlighted items to extract clues.', 'info');
  };

  const handleClueClick = (clueId: string) => {
    if (!scanUnlocked) {
      soundFx.playError();
      addLog(`[LOCKED] Scanner offline. Available in ${formatTime(secondsLeft)}.`, 'warning');
      return;
    }
    const target = clues.find(c => c.id === clueId);
    if (!target || target.found) return;

    soundFx.playScan();
    addLog(`[CLUE DISCOVERED] Metadata extracted: ${target.title}`, 'info');
    setClues(prev => prev.map(c => (c.id === clueId ? { ...c, found: true } : c)));
  };

  const togglePinboardSelection = (clueId: string) => {
    soundFx.playClick();
    setSelectedClueIds(prev =>
      prev.includes(clueId) ? prev.filter(id => id !== clueId) : [...prev, clueId]
    );
  };

  const foundCount = clues.filter(c => c.found).length;
  const isFound = (id: string) => clues.find(c => c.id === id)?.found ?? false;

  const handleSynthesizeInference = () => {
    if (foundCount < 3) {
      soundFx.playError();
      addLog('[ERROR] Insufficient clues discovered. Uncover at least 3 metadata clues first.', 'danger');
      return;
    }
    soundFx.playSuccess();
    setInferenceRevealed(true);
    addLog(`[SUCCESS] INFERENCE REVEALED: ${profile.name.split(' ')[0]}'s routine & identity synthesized!`, 'success');
  };

  // Calculate Exposure Score
  const calculateExposure = () => {
    let score = 90;
    if (privacySettings.stripGeoTags) score -= 25;
    if (privacySettings.privateAudience) score -= 30;
    if (privacySettings.blurIdentityMarkers) score -= 20;
    if (privacySettings.sanitizeComments) score -= 15;
    return score;
  };

  const exposureScore = calculateExposure();
  const defenderComplete = exposureScore <= 15;

  const handleFinishMission = () => {
    if (!defenderComplete) {
      soundFx.playError();
      addLog('[DEFENSE INCOMPLETE] Harden all privacy toggles to reduce exposure below 20%!', 'warning');
      return;
    }
    soundFx.playSuccess();
    onComplete(300, 'badge_m1');
  };

  const hints = [
    `The scanner unlocks after ${formatTime(SCAN_DELAY_SECONDS)}. Use the wait to scroll the feed and read every post, comment, and timestamp closely.`,
    'When the timer ends you will get a green "Scanner online" alert. Press SCAN on the phone, then tap the pulsing items: the location tag, the photo, the routine badge and the comment.',
    'Open the Investigation Pinboard to connect clues into a synthesized pattern.',
    'Switch to DEFENDER MODE and toggle on all privacy hardening measures to reduce the digital footprint.',
  ];

  /**
   * Wraps a piece of the feed so it can be scanned.
   *  - before scan mode: plain content
   *  - scan mode on, not yet found: pulsing cyan outline + "TAP TO SCAN"
   *  - found: green outline + category chip
   */
  const hotspot = (clueId: string, label: string, children: React.ReactNode, className = '') => {
    const clue = clues.find(c => c.id === clueId);
    if (clue?.found) {
      return (
        <span className={`relative rounded ring-2 ring-emerald-500 ring-offset-1 ${className}`}>
          {children}
          <span className="absolute -top-2.5 right-1 z-10 flex items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-mono font-bold text-white">
            <Check className="w-2.5 h-2.5" aria-hidden="true" />
            {clue.riskCategory.toUpperCase()}
          </span>
        </span>
      );
    }
    if (scanUnlocked && scanMode) {
      return (
        <button
          type="button"
          onClick={() => handleClueClick(clueId)}
          aria-label={`Scan ${label}`}
          className={`relative rounded text-left cursor-crosshair ring-2 ring-cyan-500 ring-offset-1 animate-pulse motion-reduce:animate-none focus-visible:outline-none focus-visible:ring-4 ${className}`}
        >
          {children}
          <span className="absolute -top-2.5 left-1 z-10 rounded bg-cyan-500 px-1.5 py-0.5 text-[9px] font-mono font-bold text-slate-950">
            TAP TO SCAN
          </span>
        </button>
      );
    }
    return <span className={className}>{children}</span>;
  };

  const firstName = profile.name.split(' ')[0];
  const postActions = (id: string, likes: number) => (
    <>
      <div className="px-3 pt-2 flex items-center gap-3 text-slate-900">
        <button
          type="button"
          onClick={() => toggleLike(id)}
          aria-pressed={!!liked[id]}
          aria-label={liked[id] ? 'Unlike post' : 'Like post'}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded"
        >
          <Heart className={`w-5 h-5 ${liked[id] ? 'fill-rose-500 text-rose-500' : ''}`} />
        </button>
        <MessageCircle className="w-5 h-5" aria-hidden="true" />
        <Send className="w-5 h-5" aria-hidden="true" />
        <Bookmark className="w-5 h-5 ml-auto" aria-hidden="true" />
      </div>
      <p className="px-3 pt-1 text-xs font-bold text-slate-900">{likes + (liked[id] ? 1 : 0)} likes</p>
    </>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 animate-fadeIn">

      {/* Toast: shown when the timer runs out */}
      {showUnlockToast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 rounded-xl border-2 border-cyber-green bg-slate-950 p-4 shadow-neon-green animate-fadeIn"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyber-green text-black">
              <ScanLine className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex-1 text-xs font-mono">
              <p className="font-bold text-cyber-green">TIME'S UP · SCANNER ONLINE</p>
              <p className="mt-1 text-slate-200 leading-relaxed">
                Observation finished. Press <strong>SCAN</strong> on the phone to highlight what the feed is leaking.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowUnlockToast(false)}
              className={`text-slate-300 hover:text-white text-xs font-mono px-1 rounded ${focusRing}`}
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Mission HUD Header */}
      <div className="bg-cyber-surface border border-cyber-cyan/30 rounded-xl p-6 shadow-neon-cyan relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan font-bold">
                MISSION 01 // 10 MIN
              </span>
              <span className="text-xs font-mono text-cyber-green bg-cyber-green/10 px-2 py-0.5 rounded border border-cyber-green/30">
                RECRUIT LEVEL
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-display font-black text-white text-glow-cyan">
              THE INVISIBLE INTERNET
            </h1>
            <p className="text-xs sm:text-sm font-mono text-slate-300 mt-1">
              Investigate the public profile of {profile.handle}, piece together leaked metadata, and scrub the digital footprint.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                soundFx.playClick();
                setShowConcept(true);
              }}
              className="px-3 py-2 rounded-lg bg-cyber-dark border border-slate-700 hover:border-cyber-cyan/50 text-xs font-mono text-cyber-cyan flex items-center gap-1.5 transition-all"
            >
              <BookOpen className="w-4 h-4" />
              THEORY BRIEFING
            </button>
            <button
              onClick={() => {
                soundFx.playClick();
                onBackToDashboard();
              }}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-300 hover:text-white transition-all"
            >
              DASHBOARD
            </button>
          </div>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="flex border-b border-cyber-border mt-6 pt-2 gap-4">
          <button
            onClick={() => {
              soundFx.playClick();
              setActiveTab('investigate');
            }}
            className={`pb-3 px-2 font-display text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all border-b-2 ${
              activeTab === 'investigate'
                ? 'border-cyber-cyan text-cyber-cyan text-glow-cyan'
                : 'border-transparent text-cyber-muted hover:text-slate-300'
            }`}
          >
            <Eye className="w-4 h-4" />
            PHASE 1: INVESTIGATION & CLUES ({foundCount}/4)
          </button>

          <button
            onClick={() => {
              soundFx.playClick();
              setActiveTab('defender');
            }}
            className={`pb-3 px-2 font-display text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all border-b-2 ${
              activeTab === 'defender'
                ? 'border-cyber-green text-cyber-green text-glow-green'
                : 'border-transparent text-cyber-muted hover:text-slate-300'
            }`}
          >
            <Shield className="w-4 h-4" />
            PHASE 2: PRIVACY DEFENDER MODE ({100 - exposureScore}% SECURED)
          </button>
        </div>
      </div>

      {/* Main Mission Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left Column: Interactive Simulation Interface */}
        <div className="lg:col-span-8 space-y-6">

          {activeTab === 'investigate' ? (
            /* PHASE 1: SOCIAL PROFILE INVESTIGATION */
            <div className="space-y-6">

              {/* Scanner status banner */}
              <div
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  scanUnlocked
                    ? 'bg-cyber-green/10 border-cyber-green/40'
                    : 'bg-cyber-yellow/10 border-cyber-yellow/40'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-mono font-bold">
                  {scanUnlocked ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-cyber-green" />
                      <span className="text-cyber-green">
                        TIME'S UP. SCANNER ONLINE: press SCAN on the phone, then tap the highlighted items.
                      </span>
                    </>
                  ) : (
                    <>
                      <Timer className="w-4 h-4 text-cyber-yellow" />
                      <span className="text-cyber-yellow">
                        OBSERVATION PHASE: scroll the feed and read carefully. Scanner unlocks in {formatTime(secondsLeft)}.
                      </span>
                    </>
                  )}
                </div>
                {!scanUnlocked && (
                  <div className="w-full sm:w-48 h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className="h-full bg-cyber-yellow transition-all duration-1000 ease-linear"
                      style={{ width: `${((SCAN_DELAY_SECONDS - secondsLeft) / SCAN_DELAY_SECONDS) * 100}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Phone: social feed */}
              <section
                aria-label={`${profile.handle}'s public feed (simulation)`}
                className="w-full max-w-md mx-auto rounded-[2rem] border-[6px] border-slate-950 bg-white shadow-xl overflow-hidden flex flex-col"
              >
                {/* App bar */}
                <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 bg-white">
                  <span className="text-xl font-bold italic tracking-tight bg-gradient-to-r from-fuchsia-700 to-orange-600 bg-clip-text text-transparent">
                    Gramly
                  </span>
                  <div className="flex items-center gap-3 text-slate-900" aria-hidden="true">
                    <Bell className="w-5 h-5" />
                    <Send className="w-5 h-5" />
                  </div>
                </div>

                {/* Scanner bar */}
                <div
                  className={`px-3 py-2 border-b text-[11px] font-mono flex items-center justify-between gap-2 ${
                    !scanUnlocked
                      ? 'bg-slate-100 border-slate-300 text-slate-800'
                      : scanMode
                      ? 'bg-cyan-50 border-cyan-400 text-cyan-950'
                      : 'bg-emerald-50 border-emerald-500 text-emerald-950'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {!scanUnlocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">Scanner locked · {formatTime(secondsLeft)}</span>
                      </>
                    ) : scanMode ? (
                      <>
                        <ScanLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate font-bold">Scanning · {foundCount}/4 found</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate font-bold">Time's up · scanner online</span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleScanToggle}
                    aria-disabled={!scanUnlocked}
                    className={`px-3 py-1 rounded-full font-bold flex items-center gap-1 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-1 ${
                      !scanUnlocked
                        ? 'bg-slate-300 text-slate-600 cursor-not-allowed'
                        : scanMode
                        ? 'bg-slate-900 text-white hover:bg-slate-700'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700 animate-pulse motion-reduce:animate-none'
                    }`}
                  >
                    <ScanLine className="w-3.5 h-3.5" aria-hidden="true" />
                    {scanMode ? 'Stop' : 'Scan'}
                  </button>
                </div>
                {!scanUnlocked && (
                  <div className="h-1 bg-slate-200" aria-hidden="true">
                    <div
                      className="h-full bg-amber-500 transition-all duration-1000 ease-linear"
                      style={{ width: `${((SCAN_DELAY_SECONDS - secondsLeft) / SCAN_DELAY_SECONDS) * 100}%` }}
                    />
                  </div>
                )}

                {/* Scrollable feed */}
                <div className="relative">
                  <div
                    className="bg-white text-slate-900 max-h-[34rem] min-h-[28rem] overflow-y-auto"
                    tabIndex={0}
                    aria-label={`${firstName}'s feed. Scroll to read the posts.`}
                  >
                    {/* Profile header */}
                    <div className="px-4 pt-4 pb-3 border-b border-slate-200">
                      <div className="flex items-center gap-4">
                        <Avatar name={profile.name} src={profile.avatarUrl} size="w-20 h-20" />
                        <dl className="flex-1 grid grid-cols-3 text-center">
                          <div>
                            <dd className="text-sm font-bold">3</dd>
                            <dt className="text-[11px] text-slate-700">posts</dt>
                          </div>
                          <div>
                            <dd className="text-sm font-bold">1,284</dd>
                            <dt className="text-[11px] text-slate-700">followers</dt>
                          </div>
                          <div>
                            <dd className="text-sm font-bold">312</dd>
                            <dt className="text-[11px] text-slate-700">following</dt>
                          </div>
                        </dl>
                      </div>
                      <p className="mt-3 text-sm font-bold">{profile.name}</p>
                      <p className="text-xs text-slate-700">{profile.handle}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-900">{profile.bio}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <span className="flex-1 rounded-lg bg-slate-900 py-1.5 text-center text-xs font-bold text-white">Follow</span>
                        <span className="flex-1 rounded-lg bg-slate-200 py-1.5 text-center text-xs font-bold text-slate-900">Message</span>
                      </div>
                      <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-900">
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        PUBLIC ACCOUNT · EXPOSURE RISK: CRITICAL
                      </p>
                    </div>

                    {/* Post 1: location check-in */}
                    <article className="border-b border-slate-200 pb-3">
                      <header className="flex items-center gap-2 px-3 py-2">
                        <Avatar name={profile.name} src={profile.avatarUrl} size="w-8 h-8" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">{profile.handle.slice(1)}</p>
                          <p className="text-[11px] text-slate-800 flex items-center gap-1">
                            {hotspot(
                              'clue_location',
                              'location tag',
                              <span className="flex items-center gap-1 px-1">
                                <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                                {profile.locationPost.badge}
                              </span>
                            )}
                          </p>
                        </div>
                        <MoreHorizontal className="w-4 h-4 text-slate-700" aria-hidden="true" />
                      </header>
                      <div
                        role="img"
                        aria-label={`Check-in photo at ${profile.locationPost.badge}`}
                        className={`aspect-square w-full bg-gradient-to-br ${profile.bannerClass} flex flex-col items-center justify-center gap-2 text-white`}
                      >
                        <MapPin className="w-14 h-14" aria-hidden="true" />
                        <span className="text-xs font-mono bg-black/40 px-2 py-0.5 rounded">Checked in</span>
                      </div>
                      {postActions('p1', 24)}
                      <p className="px-3 text-xs leading-relaxed">
                        <span className="font-bold">{profile.handle.slice(1)}</span> {profile.locationPost.text}
                      </p>
                      <p className="px-3 pt-0.5 text-[11px] text-slate-700 flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {profile.locationPost.time}
                      </p>
                    </article>

                    {/* Post 2: photo post */}
                    <article className="border-b border-slate-200 pb-3">
                      <header className="flex items-center gap-2 px-3 py-2">
                        <Avatar name={profile.name} src={profile.avatarUrl} size="w-8 h-8" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">{profile.handle.slice(1)}</p>
                          <p className="text-[11px] text-slate-700">2 days ago</p>
                        </div>
                        <MoreHorizontal className="w-4 h-4 text-slate-700" aria-hidden="true" />
                      </header>

                      {hotspot(
                        'clue_photo',
                        'photo details',
                        photoSrc ? (
                          <img
                            src={photoSrc}
                            alt={profile.photoPost.placeholder}
                            onError={() => setPostImageStage(st => (st === 0 ? 1 : 2))}
                            className="w-full max-h-80 object-contain bg-slate-100"
                          />
                        ) : (
                          <div className="aspect-square w-full flex flex-col items-center justify-center gap-2 bg-slate-100 p-6 text-slate-800">
                            <ImageIcon className="w-10 h-10" aria-hidden="true" />
                            <p className="text-xs font-mono font-bold text-center">{profile.photoPost.placeholder}</p>
                          </div>
                        ),
                        'block w-full'
                      )}

                      {postActions('p2', 87)}
                      <p className="px-3 text-xs leading-relaxed">
                        <span className="font-bold">{profile.handle.slice(1)}</span> {profile.photoPost.text}
                      </p>
                    </article>

                    {/* Post 3: routine post + comment */}
                    <article className="pb-4">
                      <header className="flex items-center gap-2 px-3 py-2">
                        <Avatar name={profile.name} src={profile.avatarUrl} size="w-8 h-8" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">{profile.handle.slice(1)}</p>
                          <p className="text-[11px] text-slate-700">Posted again today</p>
                        </div>
                        <MoreHorizontal className="w-4 h-4 text-slate-700" aria-hidden="true" />
                      </header>
                      <div
                        className={`aspect-[4/3] w-full bg-gradient-to-tr ${profile.bannerClass} flex flex-col items-center justify-center gap-3 text-white`}
                      >
                        <Clock className="w-12 h-12" aria-hidden="true" />
                        {hotspot(
                          'clue_time',
                          'recurring timestamp',
                          <span className="block bg-black/50 px-3 py-1 text-sm font-mono font-bold">
                            {profile.routinePost.badge}
                          </span>
                        )}
                      </div>
                      {postActions('p3', 41)}
                      <p className="px-3 text-xs leading-relaxed">
                        <span className="font-bold">{profile.handle.slice(1)}</span> {profile.routinePost.text}
                      </p>

                      <div className="px-3 pt-3">
                        <p className="text-[11px] text-slate-700 mb-1">Comments</p>
                        {hotspot(
                          'clue_comment',
                          'friend comment',
                          <span className="block px-2 py-1.5 text-xs leading-relaxed text-slate-900">
                            <span className="font-bold">{profile.comment.user.slice(1)}</span> {profile.comment.text}
                          </span>,
                          'block w-full'
                        )}
                      </div>
                    </article>
                  </div>

                  {/* Scan sweep line (plays when SCAN is pressed) */}
                  {sweep > 0 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 z-20"
                      style={{
                        top: sweep === 1 ? '0%' : '100%',
                        transition: sweep === 2 ? 'top 1.6s linear' : 'none',
                      }}
                    >
                      <div className="h-12 -translate-y-full bg-gradient-to-t from-cyan-400/40 to-transparent" />
                      <div className="h-0.5 bg-cyan-400 shadow-[0_0_14px_3px_rgba(34,211,238,0.9)]" />
                    </div>
                  )}
                </div>

                {/* Tab bar (decorative) */}
                <nav
                  aria-hidden="true"
                  className="flex items-center justify-around py-2.5 border-t border-slate-200 bg-white text-slate-900"
                >
                  <Home className="w-5 h-5" />
                  <Search className="w-5 h-5" />
                  <PlusSquare className="w-5 h-5" />
                  <Film className="w-5 h-5" />
                  <div className="w-6 h-6 rounded-full border-2 border-slate-900 bg-slate-300" />
                </nav>
              </section>

              {/* Clue Synthesizer / Pinboard */}
              <div className="bg-cyber-surface border border-cyber-cyan/30 rounded-xl p-6 shadow-panel">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Layers className="w-5 h-5 text-cyber-cyan" />
                    <h3 className="font-display font-bold text-white text-sm">
                      INVESTIGATION PINBOARD: CORRELATE FOOTPRINT CLUES
                    </h3>
                  </div>
                  <span className="text-xs font-mono text-cyber-cyan">
                    {foundCount} / 4 Discovered
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                  {clues.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => c.found && togglePinboardSelection(c.id)}
                      className={`p-3 rounded-lg border text-xs font-mono transition-all cursor-pointer ${
                        !c.found
                          ? 'border-slate-800 bg-black/30 text-slate-600 cursor-not-allowed'
                          : selectedClueIds.includes(c.id)
                          ? 'border-cyber-cyan bg-cyber-cyan/15 text-white shadow-neon-cyan'
                          : 'border-slate-700 bg-cyber-dark text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold">{c.found ? c.title : '[UNKNOWN METADATA ITEM]'}</span>
                        {c.found && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-cyber-cyan/20 text-cyber-cyan">
                            {c.riskCategory}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {c.found
                          ? c.detail
                          : scanUnlocked
                          ? 'Press SCAN on the phone, then tap the highlighted items to unlock.'
                          : 'Scanner offline. Observe the profile until the timer ends.'}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Synthesis Action */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800">
                  <div className="text-xs font-mono text-slate-400">
                    Discover 3+ clues to synthesize the adversary inference.
                  </div>
                  <button
                    onClick={handleSynthesizeInference}
                    disabled={foundCount < 3}
                    className="w-full sm:w-auto px-4 py-2 rounded-lg bg-cyber-cyan hover:bg-cyan-400 text-black font-display font-bold text-xs uppercase tracking-wider transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-neon-cyan"
                  >
                    SYNTHESIZE INFERENCE
                  </button>
                </div>

                {/* Inferred Result */}
                {inferenceRevealed && (
                  <div className="mt-4 p-4 rounded-lg bg-cyber-magenta/15 border border-cyber-magenta text-xs font-mono space-y-2 animate-fadeIn">
                    <div className="font-bold text-cyber-magenta flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      CRITICAL ADVERSARY INFERENCE REVEALED:
                    </div>
                    <p className="text-slate-200 leading-relaxed">"{profile.inference}"</p>
                    <div className="pt-2 flex justify-end">
                      <button
                        onClick={() => {
                          soundFx.playClick();
                          setActiveTab('defender');
                        }}
                        className="px-3 py-1.5 rounded bg-cyber-green text-black font-display text-xs font-bold uppercase flex items-center gap-1 shadow-neon-green"
                      >
                        SWITCH TO PRIVACY DEFENDER MODE
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

              </div>

            </div>
          ) : (
            /* PHASE 2: PRIVACY DEFENDER MODE */
            <div className="space-y-6">
              <div className="bg-cyber-surface border border-cyber-green/40 rounded-xl p-6 shadow-neon-green">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Shield className="w-5 h-5 text-cyber-green" />
                    <h3 className="font-display font-bold text-white text-base">
                      DEFENDER CONSOLE: SCRUB {firstName.toUpperCase()}'S DIGITAL FOOTPRINT
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-400">EXPOSURE LEVEL:</span>
                    <span className={`text-sm font-mono font-bold ${exposureScore > 30 ? 'text-cyber-magenta' : 'text-cyber-green'}`}>
                      {exposureScore}%
                    </span>
                  </div>
                </div>

                {/* Exposure Progress Bar */}
                <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden mb-6 border border-slate-800">
                  <div
                    className={`h-full transition-all duration-500 ${
                      exposureScore > 50
                        ? 'bg-cyber-magenta'
                        : exposureScore > 20
                        ? 'bg-cyber-yellow'
                        : 'bg-cyber-green'
                    }`}
                    style={{ width: `${exposureScore}%` }}
                  />
                </div>

                {/* Interactive Privacy Controls */}
                <div className="space-y-4">

                  {/* Control 1 */}
                  <div className="flex items-center justify-between p-3.5 bg-black/40 rounded-lg border border-slate-800">
                    <div className="space-y-0.5">
                      <div className="text-xs font-mono font-bold text-white flex items-center gap-2">
                        <span>1. STRIP GPS METADATA & GEO-TAGS</span>
                        {privacySettings.stripGeoTags && (
                          <span className="text-[10px] text-cyber-green bg-cyber-green/10 px-1.5 py-0.2 rounded">
                            -25% EXPOSURE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-slate-400">
                        Removes exact coordinates from location posts and prevents automated location logging.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        soundFx.playClick();
                        setPrivacySettings(s => ({ ...s, stripGeoTags: !s.stripGeoTags }));
                        addLog(`[PRIVACY] Geo-tagging ${!privacySettings.stripGeoTags ? 'DISABLED' : 'ENABLED'}`, 'info');
                      }}
                      className={`px-4 py-2 rounded-lg font-mono text-xs font-bold uppercase transition-all ${
                        privacySettings.stripGeoTags
                          ? 'bg-cyber-green text-black shadow-neon-green'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {privacySettings.stripGeoTags ? 'PROTECTED' : 'DISABLE GPS'}
                    </button>
                  </div>

                  {/* Control 2 */}
                  <div className="flex items-center justify-between p-3.5 bg-black/40 rounded-lg border border-slate-800">
                    <div className="space-y-0.5">
                      <div className="text-xs font-mono font-bold text-white flex items-center gap-2">
                        <span>2. RESTRICT AUDIENCE TO VERIFIED CIRCLES</span>
                        {privacySettings.privateAudience && (
                          <span className="text-[10px] text-cyber-green bg-cyber-green/10 px-1.5 py-0.2 rounded">
                            -30% EXPOSURE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-slate-400">
                        Switches profile from public broadcast to approved contacts only.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        soundFx.playClick();
                        setPrivacySettings(s => ({ ...s, privateAudience: !s.privateAudience }));
                        addLog(`[PRIVACY] Audience restricted to ${!privacySettings.privateAudience ? 'FRIENDS ONLY' : 'PUBLIC'}`, 'info');
                      }}
                      className={`px-4 py-2 rounded-lg font-mono text-xs font-bold uppercase transition-all ${
                        privacySettings.privateAudience
                          ? 'bg-cyber-green text-black shadow-neon-green'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {privacySettings.privateAudience ? 'PRIVATE' : 'MAKE PRIVATE'}
                    </button>
                  </div>

                  {/* Control 3 */}
                  <div className="flex items-center justify-between p-3.5 bg-black/40 rounded-lg border border-slate-800">
                    <div className="space-y-0.5">
                      <div className="text-xs font-mono font-bold text-white flex items-center gap-2">
                        <span>3. OBFUSCATE ROUTINES & IDENTITY MARKERS</span>
                        {privacySettings.blurIdentityMarkers && (
                          <span className="text-[10px] text-cyber-green bg-cyber-green/10 px-1.5 py-0.2 rounded">
                            -20% EXPOSURE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-slate-400">
                        Blur school logos, ID cards, labels and street signs in photos, and stop posting recurring routine timestamps.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        soundFx.playClick();
                        setPrivacySettings(s => ({ ...s, blurIdentityMarkers: !s.blurIdentityMarkers }));
                        addLog(`[PRIVACY] Identity markers ${!privacySettings.blurIdentityMarkers ? 'BLURRED' : 'UNBLURRED'}`, 'info');
                      }}
                      className={`px-4 py-2 rounded-lg font-mono text-xs font-bold uppercase transition-all ${
                        privacySettings.blurIdentityMarkers
                          ? 'bg-cyber-green text-black shadow-neon-green'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {privacySettings.blurIdentityMarkers ? 'OBFUSCATED' : 'SANITIZE BIO'}
                    </button>
                  </div>

                  {/* Control 4 */}
                  <div className="flex items-center justify-between p-3.5 bg-black/40 rounded-lg border border-slate-800">
                    <div className="space-y-0.5">
                      <div className="text-xs font-mono font-bold text-white flex items-center gap-2">
                        <span>4. MODERATE PUBLIC COMMENTS & UPCOMING EVENTS</span>
                        {privacySettings.sanitizeComments && (
                          <span className="text-[10px] text-cyber-green bg-cyber-green/10 px-1.5 py-0.2 rounded">
                            -15% EXPOSURE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-slate-400">
                        Filter out friend comments exposing travel, itineraries and sensitive plans.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        soundFx.playClick();
                        setPrivacySettings(s => ({ ...s, sanitizeComments: !s.sanitizeComments }));
                        addLog(`[PRIVACY] Comment filter ${!privacySettings.sanitizeComments ? 'ACTIVATED' : 'DEACTIVATED'}`, 'info');
                      }}
                      className={`px-4 py-2 rounded-lg font-mono text-xs font-bold uppercase transition-all ${
                        privacySettings.sanitizeComments
                          ? 'bg-cyber-green text-black shadow-neon-green'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {privacySettings.sanitizeComments ? 'FILTERED' : 'FILTER COMMENTS'}
                    </button>
                  </div>

                </div>

                {/* Finish Mission Action */}
                <div className="mt-8 pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div>
                    {defenderComplete ? (
                      <div className="flex items-center gap-2 text-cyber-green font-mono text-xs font-bold">
                        <CheckCircle2 className="w-4 h-4" />
                        PROFILE HARDENED. EXPOSURE REDUCED TO {exposureScore}%.
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-cyber-yellow font-mono text-xs">
                        <AlertTriangle className="w-4 h-4" />
                        Activate all 4 privacy controls to unlock mission completion.
                      </div>
                    )}
                  </div>

                  <button
                    onClick={handleFinishMission}
                    disabled={!defenderComplete}
                    className="w-full sm:w-auto px-6 py-3 rounded-lg bg-gradient-to-r from-cyber-cyan to-cyber-green text-black font-display font-black text-xs uppercase tracking-wider hover:shadow-neon-green transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    COMPLETE MISSION & CLAIM BADGE
                  </button>
                </div>

              </div>
            </div>
          )}

        </div>

        {/* Right Column: Mission Telemetry, Hints, Terminal */}
        <div className="lg:col-span-4 space-y-6">

          {/* Mission Objectives Card */}
          <div className="bg-cyber-surface border border-slate-800 rounded-xl p-4">
            <h4 className="text-xs font-mono font-bold text-white uppercase tracking-wider mb-3 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyber-cyan" />
              OPERATIVE OBJECTIVES
            </h4>
            <div className="space-y-2 text-xs font-mono text-slate-300">
              <div className="flex items-center gap-2">
                <span className={scanUnlocked ? 'text-cyber-green' : 'text-cyber-muted'}>
                  {scanUnlocked ? '✓' : '○'}
                </span>
                <span>
                  {scanUnlocked
                    ? 'Observation complete, scanner online'
                    : `Observe the feed (${formatTime(secondsLeft)} left)`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className={foundCount === 4 ? 'text-cyber-green' : 'text-cyber-muted'}>
                  {foundCount === 4 ? '✓' : '○'}
                </span>
                <span>Scan and uncover 4 metadata clues ({foundCount}/4)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={inferenceRevealed ? 'text-cyber-green' : 'text-cyber-muted'}>
                  {inferenceRevealed ? '✓' : '○'}
                </span>
                <span>Synthesize adversary timeline inference</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={defenderComplete ? 'text-cyber-green' : 'text-cyber-muted'}>
                  {defenderComplete ? '✓' : '○'}
                </span>
                <span>Harden privacy toggles (Exposure &le; 15%)</span>
              </div>
            </div>
          </div>

          {/* Tactical Hints */}
          <HintDrawer hints={hints} />

          {/* Live Reactive Terminal */}
          <TerminalLog logs={logs} title="MISSION_01 // SEC_LOG" maxHeight="max-h-60" />

        </div>

      </div>

      {/* Educational Concept Modal */}
      <ConceptModal
        isOpen={showConcept}
        onClose={() => setShowConcept(false)}
        title="DIGITAL FOOTPRINTS & METADATA AGGREGATION"
        conceptName="Information Aggregation / The Mosaic Effect"
        points={[
          {
            title: "Metadata Is Data About Data",
            desc: "A photo isn't just an image; it often contains GPS coordinates, device identifiers, and timestamps. Even if you don't say where you are, your file metadata might.",
          },
          {
            title: "The Mosaic Theory",
            desc: "Individual pieces of public data (a check-in, a school hoodie, a bus delay comment) seem innocent. But when an attacker pieces them together like mosaic tiles, a complete picture of your life emerges.",
          },
          {
            title: "Defense in Depth for Privacy",
            desc: "Privacy settings help minimize exposure, but true safety comes from being mindful of what you upload in the first place. You cannot un-share what was once public.",
          }
        ]}
        takeaway="Assume that anything posted online can be correlated by adversaries. Minimize specific routines, remove location tags, and keep personal details in private channels."
      />

    </div>
  );
};