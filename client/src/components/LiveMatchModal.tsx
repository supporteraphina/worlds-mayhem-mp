import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Clock,
  FastForward,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import {
  ROLES,
  type CompetitorTeam,
  type MatchSeries,
  type ProPlayer,
  type Role,
  type SimulatedGame,
} from '@shared/types';
import { getPlayerPhotoUrl } from '@shared/mediaMap';
import { RoleIcon, TeamBadge } from './TeamBadge';
import { RiftMinimap } from './RiftMinimap';
import { getTierInfo } from './PlayerCard';

export interface LiveMatchModalProps {
  match: MatchSeries;
  teamA: CompetitorTeam;
  teamB: CompetitorTeam;
  viewerTeamId?: string | null;
  roomCode?: string;
  playerId?: string;
  onAction?: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
  onClose: () => void;
}

function formatStageLabel(stage: MatchSeries['stage']): string {
  return stage.replace(/_/g, ' ');
}

function findRoleForIgn(
  ign: string | undefined,
  teamA: CompetitorTeam,
  teamB: CompetitorTeam
): Role | null {
  if (!ign) return null;
  const target = ign.toLowerCase();
  for (const role of ROLES) {
    const pA = teamA.roster[role];
    if (pA && pA.ign.toLowerCase() === target) return role;
    const pB = teamB.roster[role];
    if (pB && pB.ign.toLowerCase() === target) return role;
  }
  return null;
}

function shortLaneInitials(ign: string): string {
  const clean = ign.replace(/[^A-Za-z0-9]/g, '');
  if (!clean) return 'P';
  const caps = clean.match(/[A-Z]/g);
  if (caps && caps.length >= 2) {
    return (caps[0] + caps[1]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

const LanePlayerAvatar: React.FC<{
  player: ProPlayer;
  borderColor: string;
}> = ({ player, borderColor }) => {
  const photoUrl = getPlayerPhotoUrl(player.id, player.ign);
  const [err, setErr] = useState(false);

  useEffect(() => {
    setErr(false);
  }, [player.id, photoUrl]);

  return (
    <span
      style={{
        width: 24,
        height: 24,
        borderRadius: '50%',
        border: `1.5px solid ${borderColor}`,
        background: `radial-gradient(circle at 30% 25%, ${player.primaryColor}, #071020 85%)`,
        overflow: 'hidden',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        boxSizing: 'border-box',
      }}
      title={`${player.ign} (${player.year} ${player.teamShort})`}
    >
      {photoUrl && !err ? (
        <img
          src={photoUrl}
          alt={player.ign}
          referrerPolicy="no-referrer"
          onError={() => setErr(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'top center',
            display: 'block',
          }}
        />
      ) : (
        <span
          style={{
            fontSize: 9,
            fontWeight: 700,
            color: '#f8fafc',
            lineHeight: 1,
            letterSpacing: '0.03em',
          }}
        >
          {shortLaneInitials(player.ign)}
        </span>
      )}
    </span>
  );
};

export const LiveMatchModal: React.FC<LiveMatchModalProps> = ({
  match,
  teamA,
  teamB,
  viewerTeamId = null,
  roomCode,
  playerId,
  onAction,
  onClose,
}) => {
  const games = match.games ?? [];
  const totalGames = games.length;
  const smiteDuel = match.smiteDuel ?? null;
  const isSmiteReadyCheck =
    match.status !== 'COMPLETED' && smiteDuel?.status === 'READY_CHECK';
  const isSmiteWaiting =
    match.status !== 'COMPLETED' && smiteDuel?.status === 'WAITING';
  const isSmiteActive = isSmiteReadyCheck || isSmiteWaiting;

  // Baron / Elder 50-50 Smite Fight — zero-re-render DOM-driven 60fps loop (no slow-mo lag!)
  const localStartAtRef = useRef<number>(0);
  const hpFillRef = useRef<HTMLDivElement | null>(null);
  const hpTextRef = useRef<HTMLSpanElement | null>(null);
  const hpWrapRef = useRef<HTMLDivElement | null>(null);
  const [smiteCountdownSec, setSmiteCountdownSec] = useState(0);
  const [smiteInZone, setSmiteInZone] = useState(false);
  const [localSmiteClick, setLocalSmiteClick] = useState<{
    hp: number;
    early: boolean;
    missed: boolean;
  } | null>(null);

  useEffect(() => {
    setLocalSmiteClick(null);
    setSmiteInZone(false);
    if (smiteDuel && smiteDuel.status === 'WAITING') {
      const remainingDelay = smiteDuel.serverNow
        ? smiteDuel.startedAt - smiteDuel.serverNow
        : smiteDuel.startedAt - Date.now();
      localStartAtRef.current = Date.now() + Math.max(0, remainingDelay);
      setSmiteCountdownSec(remainingDelay > 0 ? Math.ceil(remainingDelay / 1000) : 0);
    } else {
      localStartAtRef.current = Date.now() + 2600;
      setSmiteCountdownSec(0);
    }
  }, [match.id, smiteDuel?.startedAt, smiteDuel?.status]);

  const mySmiteSide: 'A' | 'B' | null =
    viewerTeamId === teamA.id ? 'A' : viewerTeamId === teamB.id ? 'B' : null;
  const alreadySmited =
    Boolean(localSmiteClick) ||
    Boolean(mySmiteSide && smiteDuel?.smiteAttempts?.[mySmiteSide]);
  const mySideReady = Boolean(mySmiteSide && smiteDuel?.readySides?.[mySmiteSide]);

  const evalSmiteHp = (ms: number): number => {
    if (!smiteDuel) return 0;
    if (ms <= 0) return smiteDuel.startHp;
    const kf = smiteDuel.keyframes;
    for (let i = 1; i < kf.length; i++) {
      const prev = kf[i - 1];
      const curr = kf[i];
      if (ms <= curr.ms) {
        const frac = (ms - prev.ms) / Math.max(1, curr.ms - prev.ms);
        return Math.round(prev.hp - (prev.hp - curr.hp) * frac);
      }
    }
    return 0;
  };

  const handleSmiteReady = () => {
    if (!isSmiteReadyCheck || !mySmiteSide || mySideReady || !onAction || !roomCode || !playerId) {
      return;
    }
    void onAction('match:smite', {
      code: roomCode,
      playerId,
      matchId: match.id,
      ready: true,
    });
  };

  const handleSmitePress = () => {
    if (!isSmiteWaiting || !smiteDuel || !mySmiteSide || alreadySmited) return;
    const elapsed = Date.now() - localStartAtRef.current;
    if (elapsed < 0) return; // Still in 3-2-1 countdown
    const hp = evalSmiteHp(elapsed);
    const early = hp > smiteDuel.smiteThreshold;
    const missed = hp <= 0;
    setLocalSmiteClick({ hp, early, missed });
    if (onAction && roomCode && playerId) {
      void onAction('match:smite', {
        code: roomCode,
        playerId,
        matchId: match.id,
        hpAtClick: hp,
        ms: Math.round(elapsed),
      });
    }
  };

  const handleSmiteSkip = () => {
    if (!isSmiteActive || !onAction || !roomCode || !playerId) return;
    void onAction('match:smite', {
      code: roomCode,
      playerId,
      matchId: match.id,
      skip: true,
    });
  };

  // Zero-re-render 60fps DOM loop during active Smite Duel (silky smooth, zero slow-mo!)
  useEffect(() => {
    if (!isSmiteWaiting || !smiteDuel) return;
    let rafId = 0;
    let lastCd = -1;
    let lastInZone = false;
    let missSent = false;

    const tick = () => {
      const elapsed = Date.now() - localStartAtRef.current;
      const cd = elapsed < 0 ? Math.ceil(-elapsed / 1000) : 0;
      if (cd !== lastCd) {
        lastCd = cd;
        setSmiteCountdownSec(cd);
      }

      const hp = evalSmiteHp(elapsed);
      const inZone = elapsed >= 0 && hp > 0 && hp <= smiteDuel.smiteThreshold;
      if (inZone !== lastInZone) {
        lastInZone = inZone;
        setSmiteInZone(inZone);
      }

      if (hpFillRef.current) {
        const pct = Math.max(0, Math.min(100, (hp / smiteDuel.startHp) * 100));
        hpFillRef.current.style.width = `${pct}%`;
      }
      if (hpTextRef.current) {
        hpTextRef.current.textContent = `${hp.toLocaleString()} / ${smiteDuel.startHp.toLocaleString()}`;
      }

      if (elapsed >= 0 && hp <= 0) {
        if (!missSent && mySmiteSide && !alreadySmited && onAction && roomCode && playerId) {
          missSent = true;
          setLocalSmiteClick({ hp: 0, early: false, missed: true });
          void onAction('match:smite', {
            code: roomCode,
            playerId,
            matchId: match.id,
            hpAtClick: 0,
            ms: Math.round(elapsed),
          });
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isSmiteWaiting, smiteDuel?.startedAt, smiteDuel?.status, mySmiteSide, alreadySmited, match.id, roomCode, playerId]);

  // Keyboard hotkey (D / F / Space) for instant LoL Smite reflex!
  useEffect(() => {
    if (!isSmiteWaiting || !mySmiteSide || alreadySmited) return;
    const onSmiteKey = (e: KeyboardEvent) => {
      if (e.key === 'd' || e.key === 'D' || e.key === 'f' || e.key === 'F' || e.code === 'Space') {
        e.preventDefault();
        handleSmitePress();
      }
    };
    window.addEventListener('keydown', onSmiteKey);
    return () => window.removeEventListener('keydown', onSmiteKey);
  }, [isSmiteWaiting, mySmiteSide, alreadySmited, smiteDuel?.startedAt]);

  // Playback cursors:
  // activeGameIdx: which game is currently animating (0 .. totalGames - 1)
  // eventRevealCount: how many events of activeGame are visible (0 .. events.length)
  // gameWinnerShown: whether the GAME X WINNER banner of activeGame is visible
  const [activeGameIdx, setActiveGameIdx] = useState(0);
  const [eventRevealCount, setEventRevealCount] = useState(0);
  const [gameWinnerShown, setGameWinnerShown] = useState(false);
  const [isFinished, setIsFinished] = useState(totalGames === 0);
  const [viewingGameIdx, setViewingGameIdx] = useState(0);
  const [fastMode, setFastMode] = useState(false);

  // Reset if a different match is opened
  useEffect(() => {
    setActiveGameIdx(0);
    setEventRevealCount(0);
    setGameWinnerShown(false);
    setIsFinished(games.length === 0);
    setViewingGameIdx(0);
  }, [match.id, games.length]);

  // Escape key closes modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Step-by-step playback engine
  useEffect(() => {
    if (isFinished || totalGames === 0) return;
    const currentGame = games[activeGameIdx];
    if (!currentGame) {
      setIsFinished(true);
      return;
    }

    const totalEvents = currentGame.events.length;
    const speedFactor = fastMode ? 0.45 : 1;

    // 1. Reveal next narrative event
    if (eventRevealCount < totalEvents) {
      const delay = (eventRevealCount === 0 ? 450 : 850) * speedFactor;
      const timer = window.setTimeout(() => {
        setEventRevealCount((c) => c + 1);
      }, delay);
      return () => window.clearTimeout(timer);
    }

    // 2. Reveal Game X Winner banner
    if (!gameWinnerShown) {
      const timer = window.setTimeout(() => {
        setGameWinnerShown(true);
      }, 750 * speedFactor);
      return () => window.clearTimeout(timer);
    }

    // 3. Advance to next game or complete series
    const timer = window.setTimeout(() => {
      if (activeGameIdx + 1 < totalGames) {
        const nextIdx = activeGameIdx + 1;
        setActiveGameIdx(nextIdx);
        setViewingGameIdx(nextIdx);
        setEventRevealCount(0);
        setGameWinnerShown(false);
      } else {
        setIsFinished(true);
      }
    }, 1150 * speedFactor);

    return () => window.clearTimeout(timer);
  }, [
    isFinished,
    totalGames,
    games,
    activeGameIdx,
    eventRevealCount,
    gameWinnerShown,
    fastMode,
  ]);

  const handleSkipToFinal = () => {
    if (totalGames > 0) {
      const lastIdx = totalGames - 1;
      setActiveGameIdx(lastIdx);
      setViewingGameIdx(lastIdx);
      setEventRevealCount(games[lastIdx].events.length);
      setGameWinnerShown(true);
    }
    setIsFinished(true);
  };

  // How many games have had their winner revealed so far
  const completedCount = useMemo(() => {
    if (isFinished) return totalGames;
    return activeGameIdx + (gameWinnerShown ? 1 : 0);
  }, [isFinished, totalGames, activeGameIdx, gameWinnerShown]);

  // Animated live score based on revealed games
  const { liveScoreA, liveScoreB } = useMemo(() => {
    if (isFinished) {
      return { liveScoreA: match.scoreA, liveScoreB: match.scoreB };
    }
    let a = 0;
    let b = 0;
    for (let i = 0; i < completedCount; i++) {
      const g = games[i];
      if (!g) continue;
      if (g.winnerId === teamA.id) a += 1;
      else if (g.winnerId === teamB.id) b += 1;
    }
    return { liveScoreA: a, liveScoreB: b };
  }, [isFinished, match.scoreA, match.scoreB, completedCount, games, teamA.id, teamB.id]);

  // Currently displayed game in the right-hand feed
  const displayedGameIdx = isFinished ? viewingGameIdx : activeGameIdx;
  const displayedGame: SimulatedGame | undefined = games[displayedGameIdx];
  const visibleEvents = useMemo(() => {
    if (!displayedGame) return [];
    if (isFinished || displayedGameIdx < activeGameIdx) {
      return displayedGame.events;
    }
    return displayedGame.events.slice(0, eventRevealCount);
  }, [displayedGame, isFinished, displayedGameIdx, activeGameIdx, eventRevealCount]);

  const showDisplayedGameWinner =
    Boolean(displayedGame) &&
    (isFinished || displayedGameIdx < activeGameIdx || gameWinnerShown);

  // Highlight active player's role on the minimap during live narration
  const latestEvent = visibleEvents[visibleEvents.length - 1];
  const activeHighlightRole = useMemo(
    () => findRoleForIgn(latestEvent?.highlightPlayer, teamA, teamB),
    [latestEvent?.highlightPlayer, teamA, teamB]
  );

  // Win probability percentages
  const probA = Math.round(Math.max(0, Math.min(1, match.teamAWinProb)) * 100);
  const probB = 100 - probA;

  const seriesWinner =
    match.winnerId === teamA.id
      ? teamA
      : match.winnerId === teamB.id
        ? teamB
        : null;

  const viewerIsA = Boolean(viewerTeamId && viewerTeamId === teamA.id);
  const viewerIsB = Boolean(viewerTeamId && viewerTeamId === teamB.id);
  const viewerWon = Boolean(
    viewerTeamId && match.winnerId && viewerTeamId === match.winnerId
  );

  const mvpTeam =
    match.mvpPlayer?.teamId === teamA.id
      ? teamA
      : match.mvpPlayer?.teamId === teamB.id
        ? teamB
        : null;

  return (
    <div
      className="modal-backdrop wm-match-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${teamA.name} vs ${teamB.name} live match`}
    >
      <div className="modal-panel wm-match-modal corner-brackets">
        {/* Close button */}
        <button
          type="button"
          className="wm-match-modal__close"
          onClick={onClose}
          aria-label="Close match view"
        >
          <X size={18} />
        </button>

        {/* Top Match Banner */}
        <div className="wm-match-banner">
          <div className="wm-match-banner__eyebrow">
            <Swords size={13} />
            <span>
              {formatStageLabel(match.stage)} · {match.label}
            </span>
            <span className="wm-match-banner__bo-chip">
              Best of {match.bestOf}
            </span>
          </div>

          <div className="wm-match-banner__teams">
            {/* Team A */}
            <div
              className={`wm-match-team wm-match-team--a ${
                isFinished && match.winnerId === teamA.id ? 'wm-match-team--winner' : ''
              }`}
            >
              <TeamBadge
                logo={teamA.logo}
                tag={teamA.tag}
                teamName={teamA.name}
                useOfficialLogo={!teamA.isHuman}
                size={54}
              />
              <div className="wm-match-team__meta">
                <div className="wm-match-team__name-row">
                  <span className="wm-match-team__name">{teamA.name}</span>
                  {viewerIsA && <span className="wm-you-chip">YOU</span>}
                </div>
                <div className="wm-match-team__sub">
                  <span className="wm-match-team__tag">{teamA.tag}</span>
                  <span className="wm-match-team__ovr wm-match-team__ovr--a">
                    OVR {match.teamAOvr}
                  </span>
                </div>
              </div>
            </div>

            {/* Center VS + Animated Score */}
            <div className="wm-match-center">
              <div className="wm-match-score">
                <span
                  key={`a-${liveScoreA}`}
                  className="wm-match-score__num wm-match-score__num--a wm-score-pop"
                >
                  {liveScoreA}
                </span>
                <span className="wm-match-score__vs">VS</span>
                <span
                  key={`b-${liveScoreB}`}
                  className="wm-match-score__num wm-match-score__num--b wm-score-pop"
                >
                  {liveScoreB}
                </span>
              </div>
              <span className="wm-match-status-label">
                {isFinished
                  ? 'FINAL SERIES RESULT'
                  : `GAME ${activeGameIdx + 1} IN PROGRESS`}
              </span>
            </div>

            {/* Team B */}
            <div
              className={`wm-match-team wm-match-team--b ${
                isFinished && match.winnerId === teamB.id ? 'wm-match-team--winner' : ''
              }`}
            >
              <div className="wm-match-team__meta wm-match-team__meta--right">
                <div className="wm-match-team__name-row wm-match-team__name-row--right">
                  {viewerIsB && <span className="wm-you-chip">YOU</span>}
                  <span className="wm-match-team__name">{teamB.name}</span>
                </div>
                <div className="wm-match-team__sub wm-match-team__sub--right">
                  <span className="wm-match-team__ovr wm-match-team__ovr--b">
                    OVR {match.teamBOvr}
                  </span>
                  <span className="wm-match-team__tag">{teamB.tag}</span>
                </div>
              </div>
              <TeamBadge
                logo={teamB.logo}
                tag={teamB.tag}
                teamName={teamB.name}
                useOfficialLogo={!teamB.isHuman}
                size={54}
              />
            </div>
          </div>

          {/* Power Win Probability Bar */}
          <div className="wm-prob-wrap">
            <div className="wm-prob-labels">
              <span className="wm-prob-label wm-prob-label--a">
                {teamA.tag} Win Odds · <strong>{probA}%</strong>
              </span>
              <span className="wm-prob-label wm-prob-label--mid">
                POWER ODDS (OVR {match.teamAOvr} vs {match.teamBOvr})
              </span>
              <span className="wm-prob-label wm-prob-label--b">
                <strong>{probB}%</strong> · {teamB.tag} Win Odds
              </span>
            </div>
            <div className="wm-prob-bar">
              <div
                className="wm-prob-bar__fill wm-prob-bar__fill--a"
                style={{ width: `${Math.max(4, Math.min(96, probA))}%` }}
              />
              <div
                className="wm-prob-bar__fill wm-prob-bar__fill--b"
                style={{ width: `${Math.max(4, Math.min(96, probB))}%` }}
              />
            </div>
            {match.smiteDuel?.status === 'RESOLVED' && match.smiteDuel.summaryText && (
              <div
                style={{
                  marginTop: 8,
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: 'rgba(250, 204, 21, 0.14)',
                  border: '1px solid rgba(250, 204, 21, 0.5)',
                  color: '#fef08a',
                  fontSize: 11,
                  fontWeight: 800,
                  textAlign: 'center',
                }}
              >
                {match.smiteDuel.summaryText}
              </div>
            )}
            {match.tacticalNote && (
              <div
                style={{
                  marginTop: 8,
                  padding: '5px 12px',
                  borderRadius: 999,
                  background: 'rgba(10, 200, 185, 0.12)',
                  border: '1px solid rgba(10, 200, 185, 0.35)',
                  color: '#5eead4',
                  fontSize: 11,
                  fontWeight: 700,
                  textAlign: 'center',
                }}
              >
                Tactical Matchup: {match.tacticalNote}
              </div>
            )}
          </div>
        </div>

        {/* BARON / ELDER 50-50 SMITE FIGHT OVERLAY (Active before close/PvP Bo5s) */}
        {isSmiteActive && smiteDuel ? (
          <div
            style={{
              padding: '32px 26px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 20,
              background:
                'radial-gradient(ellipse at top, rgba(168, 85, 247, 0.2) 0%, rgba(7, 13, 25, 0.98) 70%)',
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 900,
                  letterSpacing: '0.18em',
                  color: smiteDuel.objective === 'ELDER' ? '#38bdf8' : '#c084fc',
                  marginBottom: 6,
                }}
              >
                ⚡ CLOSE Bo5 CLUTCH DECIDER · 50-50 SMITE FIGHT
              </div>
              <h3
                style={{
                  margin: 0,
                  fontFamily: "'Cinzel', serif",
                  fontSize: 26,
                  fontWeight: 900,
                  color: '#f8fafc',
                }}
              >
                {smiteDuel.objective === 'ELDER' ? 'ELDER DRAGON' : 'BARON NASHOR'} SMITE DUEL
              </h3>
              <p style={{ margin: '8px 0 0', fontSize: 13, color: '#cbd5e1', maxWidth: 520 }}>
                Hit <strong style={{ color: '#facc15' }}>SMITE</strong> (or press{' '}
                <strong style={{ color: '#5eead4' }}>D / F / Space</strong>) at or below{' '}
                <strong style={{ color: '#facc15' }}>{smiteDuel.smiteThreshold.toLocaleString()} HP</strong>{' '}
                to secure <strong style={{ color: '#5eead4' }}>+3.0 OVR Clutch Edge</strong> for this Bo5!
                Smiting too early (&gt;{smiteDuel.smiteThreshold.toLocaleString()} HP) hands the steal to your opponent.
              </p>
            </div>

            {/* Live Objective HP Bar */}
            <div style={{ width: '100%', maxWidth: 560 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  marginBottom: 8,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 800, color: '#94a3b8' }}>
                  {smiteDuel.objective === 'ELDER' ? '🐉 ELDER DRAGON HP' : '👾 BARON NASHOR HP'}
                </span>
                <span
                  ref={hpTextRef}
                  style={{
                    fontFamily: 'monospace',
                    fontVariantNumeric: 'tabular-nums',
                    fontSize: 28,
                    fontWeight: 900,
                    color: smiteInZone ? '#facc15' : '#f8fafc',
                    textShadow: smiteInZone ? '0 0 18px rgba(250, 204, 21, 0.7)' : 'none',
                  }}
                >
                  {smiteDuel.startHp.toLocaleString()} / {smiteDuel.startHp.toLocaleString()}
                </span>
              </div>

              <div
                ref={hpWrapRef}
                className={smiteInZone ? 'wm-smite-zone-active' : undefined}
                style={{
                  position: 'relative',
                  height: 36,
                  borderRadius: 10,
                  background: 'rgba(15, 23, 42, 0.95)',
                  border: smiteInZone
                    ? '2px solid #facc15'
                    : '1.5px solid rgba(148, 163, 184, 0.35)',
                  overflow: 'hidden',
                }}
              >
                {/* HP Fill */}
                <div
                  ref={hpFillRef}
                  style={{
                    height: '100%',
                    width: '100%',
                    background: smiteInZone
                      ? 'linear-gradient(90deg, #eab308 0%, #facc15 100%)'
                      : smiteDuel.objective === 'ELDER'
                        ? 'linear-gradient(90deg, #0284c7 0%, #38bdf8 100%)'
                        : 'linear-gradient(90deg, #7e22ce 0%, #c084fc 100%)',
                    willChange: 'width',
                  }}
                />
                {/* 1200 HP Smite Threshold Marker */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${(smiteDuel.smiteThreshold / smiteDuel.startHp) * 100}%`,
                    width: 3,
                    background: '#facc15',
                    boxShadow: '0 0 10px #facc15',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: 2,
                    left: `calc(${(smiteDuel.smiteThreshold / smiteDuel.startHp) * 100}% + 6px)`,
                    fontSize: 10,
                    fontWeight: 900,
                    color: '#fef08a',
                    textShadow: '0 1px 4px #000',
                  }}
                >
                  SMITE ≤ {smiteDuel.smiteThreshold}
                </div>
              </div>
            </div>

            {/* Action Area */}
            {isSmiteReadyCheck ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <div
                    style={{
                      padding: '8px 16px',
                      borderRadius: 999,
                      border: smiteDuel.readySides?.A
                        ? '1px solid #34d399'
                        : '1px solid rgba(148, 163, 184, 0.35)',
                      background: smiteDuel.readySides?.A
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(15, 23, 42, 0.7)',
                      color: smiteDuel.readySides?.A ? '#6ee7b7' : '#94a3b8',
                      fontSize: 12,
                      fontWeight: 800,
                    }}
                  >
                    {teamA.name}: {smiteDuel.readySides?.A ? '✅ READY' : '⏳ Waiting...'}
                  </div>
                  <div
                    style={{
                      padding: '8px 16px',
                      borderRadius: 999,
                      border: smiteDuel.readySides?.B
                        ? '1px solid #34d399'
                        : '1px solid rgba(148, 163, 184, 0.35)',
                      background: smiteDuel.readySides?.B
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(15, 23, 42, 0.7)',
                      color: smiteDuel.readySides?.B ? '#6ee7b7' : '#94a3b8',
                      fontSize: 12,
                      fontWeight: 800,
                    }}
                  >
                    {teamB.name}: {smiteDuel.readySides?.B ? '✅ READY' : '⏳ Waiting...'}
                  </div>
                </div>
                {mySmiteSide ? (
                  mySideReady ? (
                    <div style={{ fontSize: 14, fontWeight: 800, color: '#5eead4' }}>
                      ✅ Locked in! Waiting for your opponent to click Ready...
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSmiteReady}
                      style={{
                        padding: '15px 42px',
                        borderRadius: 12,
                        border: '2px solid #fef08a',
                        background: 'linear-gradient(135deg, #facc15 0%, #c8aa6e 100%)',
                        color: '#09111f',
                        fontFamily: "'Cinzel', serif",
                        fontSize: 18,
                        fontWeight: 900,
                        letterSpacing: '0.1em',
                        cursor: 'pointer',
                        boxShadow: '0 0 28px rgba(250, 204, 21, 0.45)',
                      }}
                    >
                      ⚡ I&apos;M READY TO SMITE!
                    </button>
                  )
                ) : (
                  <div style={{ fontSize: 13, color: '#94a3b8' }}>
                    Waiting for {teamA.name} and {teamB.name} to ready up...
                  </div>
                )}
              </div>
            ) : smiteCountdownSec > 0 ? (
              <div
                key={`cd-${smiteCountdownSec}`}
                className="wm-countdown-pop"
                style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: 46,
                  fontWeight: 900,
                  color: '#facc15',
                  textShadow: '0 0 28px rgba(250, 204, 21, 0.6)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                GET READY... {smiteCountdownSec}
              </div>
            ) : mySmiteSide ? (
              alreadySmited ? (
                <div
                  style={{
                    padding: '12px 22px',
                    borderRadius: 10,
                    background: localSmiteClick?.early
                      ? 'rgba(239, 68, 68, 0.18)'
                      : localSmiteClick?.missed
                        ? 'rgba(148, 163, 184, 0.16)'
                        : 'rgba(16, 185, 129, 0.18)',
                    border: localSmiteClick?.early
                      ? '1px solid rgba(248, 113, 113, 0.6)'
                      : '1px solid rgba(52, 211, 153, 0.55)',
                    color: '#f8fafc',
                    fontSize: 14,
                    fontWeight: 800,
                  }}
                >
                  {localSmiteClick?.early
                    ? `⚠️ EARLY SMITE at ${localSmiteClick.hp.toLocaleString()} HP! Resolving...`
                    : localSmiteClick?.missed
                      ? '⏱️ Too late — Baron fell! Resolving...'
                      : `⚡ SMITED AT ${(localSmiteClick?.hp ?? 0).toLocaleString()} HP! Waiting for opponent...`}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSmitePress}
                  className={smiteInZone ? 'wm-smite-zone-active' : undefined}
                  style={{
                    padding: '18px 54px',
                    borderRadius: 14,
                    border: smiteInZone ? '2px solid #fef08a' : '2px solid #c8aa6e',
                    background: smiteInZone
                      ? 'linear-gradient(135deg, #facc15 0%, #eab308 100%)'
                      : 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
                    color: smiteInZone ? '#09111f' : '#facc15',
                    fontFamily: "'Cinzel', serif",
                    fontSize: 24,
                    fontWeight: 900,
                    letterSpacing: '0.12em',
                    cursor: 'pointer',
                    boxShadow: smiteInZone
                      ? '0 0 36px rgba(250, 204, 21, 0.65)'
                      : '0 6px 20px rgba(0, 0, 0, 0.45)',
                    transform: smiteInZone ? 'scale(1.05)' : 'scale(1)',
                  }}
                >
                  ⚡ SMITE! (D / F / SPACE)
                </button>
              )
            ) : (
              <div style={{ fontSize: 13, color: '#94a3b8', fontWeight: 700 }}>
                Spectating live 50-50 Smite Fight between {teamA.name} and {teamB.name}...
              </div>
            )}

            <button
              type="button"
              onClick={handleSmiteSkip}
              style={{
                padding: '6px 14px',
                borderRadius: 8,
                border: '1px solid rgba(148, 163, 184, 0.28)',
                background: 'transparent',
                color: '#94a3b8',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Skip Smite Duel (Sim Bo5 Normally)
            </button>
          </div>
        ) : (
        /* Two-column Match Body */
        <div className="wm-match-body">
          {/* Left Column: 10-player Minimap + Lane-by-Lane OVR Comparison */}
          <div className="wm-match-left">
            <div className="wm-match-map-wrap">
              <RiftMinimap
                allyTeam={teamA}
                opponentTeam={teamB}
                highlightRole={!isFinished ? activeHighlightRole : null}
              />
            </div>

            <div className="wm-lane-compare">
              <div className="wm-lane-compare__header">
                <span>{teamA.tag}</span>
                <span>LANE MATCHUPS</span>
                <span>{teamB.tag}</span>
              </div>

              {ROLES.map((role) => {
                const pA = teamA.roster[role];
                const pB = teamB.roster[role];
                const rA = pA?.rating ?? 0;
                const rB = pB?.rating ?? 0;
                const diff = rA - rB;
                const tierA = getTierInfo(rA);
                const tierB = getTierInfo(rB);

                return (
                  <div
                    key={role}
                    className={`wm-lane-row ${
                      !isFinished && activeHighlightRole === role
                        ? 'wm-lane-row--active'
                        : ''
                    }`}
                  >
                    <div
                      className={`wm-lane-side wm-lane-side--a ${
                        diff > 0 ? 'wm-lane-side--edge' : ''
                      }`}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          minWidth: 0,
                        }}
                      >
                        {pA && (
                          <LanePlayerAvatar player={pA} borderColor={tierA.border} />
                        )}
                        <span className="wm-lane-ign">{pA?.ign ?? '—'}</span>
                      </div>
                      <span
                        className="wm-lane-ovr"
                        style={{ color: tierA.color, borderColor: tierA.border }}
                      >
                        {rA || '—'}
                      </span>
                    </div>

                    <div className="wm-lane-mid">
                      <RoleIcon role={role} size={13} />
                      <span className="wm-lane-role">{role}</span>
                    </div>

                    <div
                      className={`wm-lane-side wm-lane-side--b ${
                        diff < 0 ? 'wm-lane-side--edge' : ''
                      }`}
                    >
                      <span
                        className="wm-lane-ovr"
                        style={{ color: tierB.color, borderColor: tierB.border }}
                      >
                        {rB || '—'}
                      </span>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: 6,
                          minWidth: 0,
                        }}
                      >
                        <span className="wm-lane-ign">{pB?.ign ?? '—'}</span>
                        {pB && (
                          <LanePlayerAvatar player={pB} borderColor={tierB.border} />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Game Tracker + Animated Play-by-Play + Series MVP */}
          <div className="wm-match-right">
            {/* Series Game Boxes (M1 .. M{bestOf}) */}
            <div className="wm-series-tracker">
              <div className="wm-series-tracker__head">
                <span className="wm-series-tracker__title">
                  {match.bestOf === 1
                    ? 'Single Game (Bo1)'
                    : `Best of ${match.bestOf} Series`}
                </span>
                {isFinished && totalGames > 1 && (
                  <span className="wm-series-tracker__hint">
                    Click a game to inspect play-by-play
                  </span>
                )}
              </div>

              <div className="wm-game-boxes">
                {Array.from({ length: match.bestOf }, (_, idx) => {
                  const g = games[idx];
                  const isRevealed = idx < completedCount;
                  const isActive = !isFinished && idx === activeGameIdx && !gameWinnerShown;
                  const isSelected = idx === displayedGameIdx;
                  const canClick = Boolean(g) && (isFinished || idx < completedCount);

                  let boxStateClass = 'wm-game-box--unplayed';
                  let marker: React.ReactNode = '—';

                  if (g && isRevealed) {
                    const aWon = g.winnerId === teamA.id;
                    boxStateClass = aWon
                      ? 'wm-game-box--win-a'
                      : 'wm-game-box--win-b';
                    marker = aWon ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />;
                  } else if (isActive) {
                    boxStateClass = 'wm-game-box--live';
                    marker = <span className="wm-game-box__dots">...</span>;
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!canClick}
                      onClick={() => canClick && setViewingGameIdx(idx)}
                      className={[
                        'wm-game-box',
                        boxStateClass,
                        isSelected && (isRevealed || isActive)
                          ? 'wm-game-box--selected'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      title={
                        g && isRevealed
                          ? `Game ${idx + 1}: ${
                              g.winnerId === teamA.id ? teamA.tag : teamB.tag
                            } won (${g.killsA}-${g.killsB}, ${g.durationMins}m)`
                          : `Game ${idx + 1}`
                      }
                    >
                      <span className="wm-game-box__label">M{idx + 1}</span>
                      <span className="wm-game-box__icon">{marker}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Play-by-Play Feed */}
            <div className="wm-pbp-feed">
              {displayedGame ? (
                <>
                  <div className="wm-pbp-feed__game-head">
                    <span className="wm-pbp-feed__game-title">
                      GAME {displayedGame.gameNumber} PLAY-BY-PLAY
                    </span>
                    {showDisplayedGameWinner ? (
                      <span className="wm-pbp-feed__game-clock">
                        <Clock size={12} />
                        {displayedGame.durationMins}m · {displayedGame.killsA} -{' '}
                        {displayedGame.killsB} Kills
                      </span>
                    ) : (
                      <span className="wm-pbp-feed__live-pill">LIVE</span>
                    )}
                  </div>

                  <div className="wm-pbp-events">
                    {visibleEvents.length === 0 && !isFinished && (
                      <div className="wm-pbp-waiting">
                        Teams loading onto Summoner&apos;s Rift...
                      </div>
                    )}

                    {visibleEvents.map((ev, idx) => {
                      const isA = ev.favoredSide === 'A';
                      return (
                        <div
                          key={`${displayedGame.gameNumber}-${idx}`}
                          className={`wm-pbp-event wm-event-row ${
                            isA ? 'wm-pbp-event--a' : 'wm-pbp-event--b'
                          }`}
                        >
                          <div className="wm-pbp-event__meta">
                            <span className="wm-pbp-event__min">
                              {String(ev.minute).padStart(2, '0')}&apos;
                            </span>
                            <span className="wm-pbp-event__phase">{ev.phase}</span>
                            <span
                              className={`wm-pbp-event__side ${
                                isA
                                  ? 'wm-pbp-event__side--a'
                                  : 'wm-pbp-event__side--b'
                              }`}
                            >
                              {isA ? teamA.tag : teamB.tag}
                            </span>
                            {ev.highlightPlayer && (
                              <span className="wm-pbp-event__player">
                                <Sparkles size={10} />
                                {ev.highlightPlayer}
                              </span>
                            )}
                          </div>
                          <p className="wm-pbp-event__text">{ev.text}</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Game X Winner Banner */}
                  {showDisplayedGameWinner && (
                    <div
                      className={`wm-game-winner-banner ${
                        displayedGame.winnerId === teamA.id
                          ? 'wm-game-winner-banner--a'
                          : 'wm-game-winner-banner--b'
                      }`}
                    >
                      <div className="wm-game-winner-banner__left">
                        <span className="wm-game-winner-banner__eyebrow">
                          GAME {displayedGame.gameNumber} WINNER
                        </span>
                        <strong className="wm-game-winner-banner__team">
                          {displayedGame.winnerId === teamA.id
                            ? teamA.name
                            : teamB.name}
                        </strong>
                      </div>

                      <div className="wm-game-winner-banner__stats">
                        <span>
                          Kills{' '}
                          <strong>
                            {displayedGame.killsA} - {displayedGame.killsB}
                          </strong>
                        </span>
                        <span>
                          Time <strong>{displayedGame.durationMins}m</strong>
                        </span>
                        <span className="wm-game-winner-banner__mvp">
                          <Award size={13} />
                          MVP: <strong>{displayedGame.mvpIgn}</strong>
                        </span>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="wm-pbp-waiting">
                  Match simulation completed ({match.scoreA} - {match.scoreB}).
                </div>
              )}

              {/* Final Series Winner & MVP Spotlight */}
              {isFinished && seriesWinner && (
                <div className="wm-series-mvp-card">
                  <div className="wm-series-mvp-card__top">
                    <div className="wm-series-mvp-card__winner">
                      <Trophy size={20} className="wm-gold-icon" />
                      <div>
                        <span className="wm-series-mvp-card__eyebrow">
                          SERIES VICTORY ({match.scoreA} – {match.scoreB})
                        </span>
                        <h4 className="wm-series-mvp-card__title">
                          {seriesWinner.name} Wins!
                        </h4>
                      </div>
                    </div>

                    {(viewerIsA || viewerIsB) && (
                      <span
                        className={`wm-result-pill ${
                          viewerWon
                            ? 'wm-result-pill--victory'
                            : 'wm-result-pill--defeat'
                        }`}
                      >
                        {viewerWon ? 'VICTORY' : 'DEFEAT'}
                      </span>
                    )}
                  </div>

                  {match.mvpPlayer && (
                    <div className="wm-series-mvp-card__player">
                      <span className="wm-series-mvp-card__mvp-badge">
                        <Award size={14} />
                        SERIES MVP
                      </span>
                      <span className="wm-series-mvp-card__mvp-name">
                        {match.mvpPlayer.ign}
                      </span>
                      <span className="wm-series-mvp-card__mvp-meta">
                        &apos;{String(match.mvpPlayer.year).slice(-2)} ·{' '}
                        {mvpTeam?.tag ?? ''} · {match.mvpPlayer.rating} OVR
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer Controls */}
            <div className="wm-match-footer">
              {!isFinished ? (
                <>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setFastMode((f) => !f)}
                  >
                    Speed: {fastMode ? '2x' : '1x'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-gold"
                    onClick={handleSkipToFinal}
                  >
                    <FastForward size={15} />
                    Skip to Final Result
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-cyan"
                  onClick={onClose}
                >
                  Continue
                </button>
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
