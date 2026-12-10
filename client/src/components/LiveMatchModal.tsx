import React, { useEffect, useMemo, useState } from 'react';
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
  onClose: () => void;
}

const FONT_DISPLAY = "'Barlow Condensed', system-ui, sans-serif";
const FONT_BODY = "'Plus Jakarta Sans', system-ui, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";

function formatStageLabel(stage: MatchSeries['stage']): string {
  return stage
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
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
        background: '#182232',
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
            fontFamily: FONT_MONO,
            fontSize: 9,
            fontWeight: 700,
            color: '#F1F5FA',
            lineHeight: 1,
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
  onClose,
}) => {
  const games = match.games ?? [];
  const totalGames = games.length;

  const [activeGameIdx, setActiveGameIdx] = useState(0);
  const [eventRevealCount, setEventRevealCount] = useState(0);
  const [gameWinnerShown, setGameWinnerShown] = useState(false);
  const [isFinished, setIsFinished] = useState(totalGames === 0);
  const [viewingGameIdx, setViewingGameIdx] = useState(0);
  const [fastMode, setFastMode] = useState(false);

  useEffect(() => {
    setActiveGameIdx(0);
    setEventRevealCount(0);
    setGameWinnerShown(false);
    setIsFinished(games.length === 0);
    setViewingGameIdx(0);
  }, [match.id, games.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (isFinished || totalGames === 0) return;
    const currentGame = games[activeGameIdx];
    if (!currentGame) {
      setIsFinished(true);
      return;
    }

    const totalEvents = currentGame.events.length;
    const speedFactor = fastMode ? 0.45 : 1;

    if (eventRevealCount < totalEvents) {
      const delay = (eventRevealCount === 0 ? 450 : 850) * speedFactor;
      const timer = window.setTimeout(() => {
        setEventRevealCount((c) => c + 1);
      }, delay);
      return () => window.clearTimeout(timer);
    }

    if (!gameWinnerShown) {
      const timer = window.setTimeout(() => {
        setGameWinnerShown(true);
      }, 750 * speedFactor);
      return () => window.clearTimeout(timer);
    }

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

  const completedCount = useMemo(() => {
    if (isFinished) return totalGames;
    return activeGameIdx + (gameWinnerShown ? 1 : 0);
  }, [isFinished, totalGames, activeGameIdx, gameWinnerShown]);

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

  const latestEvent = visibleEvents[visibleEvents.length - 1];
  const activeHighlightRole = useMemo(
    () => findRoleForIgn(latestEvent?.highlightPlayer, teamA, teamB),
    [latestEvent?.highlightPlayer, teamA, teamB]
  );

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
      role="dialog"
      aria-modal="true"
      aria-label={`${teamA.name} vs ${teamB.name} live match`}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 110,
        background: 'rgba(5, 9, 16, 0.84)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        fontFamily: FONT_BODY,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 1140,
          maxHeight: '92vh',
          overflowY: 'auto',
          background: '#0B1018',
          border: '1px solid #28374E',
          borderRadius: 12,
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 24px 64px rgba(0, 0, 0, 0.72)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Top Broadcast Scoreboard */}
        <div
          style={{
            background: '#111824',
            borderBottom: '1px solid #1E2A3B',
            padding: '16px 22px 18px',
          }}
        >
          {/* Top Match Meta Row + Close */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Swords size={15} strokeWidth={1.75} color="#4595FF" />
              <span style={{ fontSize: 13, fontWeight: 700, color: '#F1F5FA' }}>
                {formatStageLabel(match.stage)}
              </span>
              <span
                style={{
                  fontSize: 12,
                  color: '#97A9C2',
                  padding: '2px 8px',
                  borderRadius: 5,
                  background: '#182232',
                }}
              >
                {match.label}
              </span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 5,
                  background: '#182232',
                  border: '1px solid #28374E',
                  color: '#97A9C2',
                }}
              >
                Bo{match.bestOf}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close match view"
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                border: '1px solid #28374E',
                background: '#182232',
                color: '#97A9C2',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>

          {/* Blue-Side vs Score vs Red-Side */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              alignItems: 'center',
              gap: 16,
              marginBottom: 16,
            }}
          >
            {/* Team A — Blue Side */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                minWidth: 0,
                padding: '10px 14px',
                borderRadius: 9,
                background:
                  isFinished && match.winnerId === teamA.id
                    ? 'rgba(29, 122, 252, 0.14)'
                    : '#182232',
                border:
                  isFinished && match.winnerId === teamA.id
                    ? '1px solid #1D7AFC'
                    : '1px solid #1E2A3B',
                opacity: isFinished && match.winnerId !== teamA.id ? 0.65 : 1,
              }}
            >
              <TeamBadge
                logo={teamA.logo}
                tag={teamA.tag}
                teamName={teamA.name}
                useOfficialLogo={!teamA.isHuman}
                size={48}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontFamily: FONT_DISPLAY,
                      fontSize: 'clamp(19px, 2.2vw, 24px)',
                      fontWeight: 800,
                      color: '#F1F5FA',
                      lineHeight: 1.05,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {teamA.name}
                  </span>
                  {viewerIsA && (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: 4,
                        background: '#1D7AFC',
                        color: '#F1F5FA',
                      }}
                    >
                      YOU
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#4595FF',
                    }}
                  >
                    Blue Side
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 12,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: '#97A9C2',
                    }}
                  >
                    {match.teamAOvr} OVR
                  </span>
                </div>
              </div>
            </div>

            {/* Center Score Display */}
            <div style={{ textAlign: 'center', minWidth: 110 }}>
              <div
                key={`${liveScoreA}-${liveScoreB}`}
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 'clamp(30px, 3.6vw, 40px)',
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                }}
              >
                <span style={{ color: '#4595FF' }}>{liveScoreA}</span>
                <span style={{ color: '#7689A3', fontSize: 22 }}>-</span>
                <span style={{ color: '#FF6B70' }}>{liveScoreB}</span>
              </div>
              <div
                style={{
                  marginTop: 6,
                  display: 'inline-block',
                  padding: '2px 9px',
                  borderRadius: 5,
                  background: isFinished ? 'rgba(34, 197, 139, 0.14)' : 'rgba(229, 72, 77, 0.16)',
                  color: isFinished ? '#22C58B' : '#FF6B70',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {isFinished ? 'Final' : `Live — Game ${activeGameIdx + 1}`}
              </div>
            </div>

            {/* Team B — Red Side */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 12,
                minWidth: 0,
                padding: '10px 14px',
                borderRadius: 9,
                background:
                  isFinished && match.winnerId === teamB.id
                    ? 'rgba(229, 72, 77, 0.14)'
                    : '#182232',
                border:
                  isFinished && match.winnerId === teamB.id
                    ? '1px solid #E5484D'
                    : '1px solid #1E2A3B',
                opacity: isFinished && match.winnerId !== teamB.id ? 0.65 : 1,
                textAlign: 'right',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: 6,
                    flexWrap: 'wrap',
                  }}
                >
                  {viewerIsB && (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: 4,
                        background: '#1D7AFC',
                        color: '#F1F5FA',
                      }}
                    >
                      YOU
                    </span>
                  )}
                  <span
                    style={{
                      fontFamily: FONT_DISPLAY,
                      fontSize: 'clamp(19px, 2.2vw, 24px)',
                      fontWeight: 800,
                      color: '#F1F5FA',
                      lineHeight: 1.05,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {teamB.name}
                  </span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: 8,
                    marginTop: 4,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 12,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: '#97A9C2',
                    }}
                  >
                    {match.teamBOvr} OVR
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#FF6B70',
                    }}
                  >
                    Red Side
                  </span>
                </div>
              </div>
              <TeamBadge
                logo={teamB.logo}
                tag={teamB.tag}
                teamName={teamB.name}
                useOfficialLogo={!teamB.isHuman}
                size={48}
              />
            </div>
          </div>

          {/* 6px Power Odds Bar */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                marginBottom: 6,
                fontSize: 11.5,
              }}
            >
              <span style={{ color: '#4595FF', fontWeight: 600 }}>
                {teamA.tag}{' '}
                <strong style={{ fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' }}>
                  {probA}%
                </strong>
              </span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 11,
                  fontVariantNumeric: 'tabular-nums',
                  color: '#7689A3',
                }}
              >
                Power Odds ({match.teamAOvr} vs {match.teamBOvr})
              </span>
              <span style={{ color: '#FF6B70', fontWeight: 600 }}>
                <strong style={{ fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' }}>
                  {probB}%
                </strong>{' '}
                {teamB.tag}
              </span>
            </div>
            <div
              style={{
                height: 6,
                borderRadius: 999,
                overflow: 'hidden',
                display: 'flex',
                background: '#182232',
              }}
            >
              <div
                style={{
                  width: `${Math.max(4, Math.min(96, probA))}%`,
                  background: '#1D7AFC',
                  transition: 'width 240ms ease',
                }}
              />
              <div
                style={{
                  width: `${Math.max(4, Math.min(96, probB))}%`,
                  background: '#E5484D',
                  transition: 'width 240ms ease',
                }}
              />
            </div>
          </div>
        </div>

        {/* Two-column Match Body */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: 18,
            padding: 20,
          }}
        >
          {/* Left Column: 10-player Minimap + Lane Matchups */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                background: '#111824',
                border: '1px solid #1E2A3B',
                borderRadius: 10,
                padding: 12,
              }}
            >
              <RiftMinimap
                allyTeam={teamA}
                opponentTeam={teamB}
                highlightRole={!isFinished ? activeHighlightRole : null}
              />
            </div>

            <div
              style={{
                background: '#111824',
                border: '1px solid #1E2A3B',
                borderRadius: 10,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr auto 1fr',
                  alignItems: 'center',
                  padding: '9px 14px',
                  background: '#182232',
                  borderBottom: '1px solid #1E2A3B',
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              >
                <span style={{ color: '#4595FF' }}>{teamA.tag}</span>
                <span style={{ color: '#97A9C2' }}>Lane Matchups</span>
                <span style={{ color: '#FF6B70', textAlign: 'right' }}>{teamB.tag}</span>
              </div>

              {ROLES.map((role, idx) => {
                const pA = teamA.roster[role];
                const pB = teamB.roster[role];
                const rA = pA?.rating ?? 0;
                const rB = pB?.rating ?? 0;
                const diff = rA - rB;
                const tierA = getTierInfo(rA);
                const tierB = getTierInfo(rB);
                const isActiveLane = !isFinished && activeHighlightRole === role;

                return (
                  <div
                    key={role}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 68px 1fr',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 12px',
                      background: isActiveLane ? '#1F2D42' : 'transparent',
                      borderBottom: idx < ROLES.length - 1 ? '1px solid #1E2A3B' : 'none',
                    }}
                  >
                    {/* Team A Lane Player */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                        minWidth: 0,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        {pA && <LanePlayerAvatar player={pA} borderColor={tierA.border} />}
                        <span
                          style={{
                            fontFamily: FONT_DISPLAY,
                            fontSize: 15,
                            fontWeight: 700,
                            color: diff > 0 ? '#F1F5FA' : '#97A9C2',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {pA?.ign ?? '—'}
                        </span>
                      </div>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 12,
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          padding: '2px 6px',
                          borderRadius: 5,
                          background: diff > 0 ? 'rgba(29, 122, 252, 0.16)' : '#182232',
                          color: diff > 0 ? '#4595FF' : '#97A9C2',
                          flexShrink: 0,
                        }}
                      >
                        {rA || '—'}
                      </span>
                    </div>

                    {/* Center Role */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        color: '#7689A3',
                      }}
                    >
                      <RoleIcon role={role} size={13} />
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 10.5,
                          fontWeight: 700,
                        }}
                      >
                        {role}
                      </span>
                    </div>

                    {/* Team B Lane Player */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                        minWidth: 0,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 12,
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          padding: '2px 6px',
                          borderRadius: 5,
                          background: diff < 0 ? 'rgba(229, 72, 77, 0.16)' : '#182232',
                          color: diff < 0 ? '#FF6B70' : '#97A9C2',
                          flexShrink: 0,
                        }}
                      >
                        {rB || '—'}
                      </span>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: 7,
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            fontFamily: FONT_DISPLAY,
                            fontSize: 15,
                            fontWeight: 700,
                            color: diff < 0 ? '#F1F5FA' : '#97A9C2',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {pB?.ign ?? '—'}
                        </span>
                        {pB && <LanePlayerAvatar player={pB} borderColor={tierB.border} />}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Game Tracker + Play-by-Play + Series Result */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Series Game Boxes */}
            <div
              style={{
                background: '#111824',
                border: '1px solid #1E2A3B',
                borderRadius: 10,
                padding: '12px 14px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 700, color: '#F1F5FA' }}>
                  {match.bestOf === 1 ? 'Single Game (Bo1)' : `Best of ${match.bestOf} Series`}
                </span>
                {isFinished && totalGames > 1 && (
                  <span style={{ fontSize: 11.5, color: '#7689A3' }}>
                    Click a game to inspect play-by-play
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {Array.from({ length: match.bestOf }, (_, idx) => {
                  const g = games[idx];
                  const isRevealed = idx < completedCount;
                  const isActive = !isFinished && idx === activeGameIdx && !gameWinnerShown;
                  const isSelected = idx === displayedGameIdx;
                  const canClick = Boolean(g) && (isFinished || idx < completedCount);

                  let bg = '#182232';
                  let border = '#1E2A3B';
                  let color = '#7689A3';
                  let marker: React.ReactNode = '—';

                  if (g && isRevealed) {
                    const aWon = g.winnerId === teamA.id;
                    bg = aWon ? 'rgba(29, 122, 252, 0.16)' : 'rgba(229, 72, 77, 0.16)';
                    border = aWon ? '#1D7AFC' : '#E5484D';
                    color = aWon ? '#4595FF' : '#FF6B70';
                    marker = aWon ? (
                      <Check size={14} strokeWidth={2.5} />
                    ) : (
                      <X size={14} strokeWidth={2.5} />
                    );
                  } else if (isActive) {
                    bg = '#1F2D42';
                    border = '#4595FF';
                    color = '#F1F5FA';
                    marker = '...';
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!canClick}
                      onClick={() => canClick && setViewingGameIdx(idx)}
                      style={{
                        flex: '1 1 58px',
                        minWidth: 56,
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: bg,
                        border: isSelected && (isRevealed || isActive)
                          ? `1.5px solid ${border}`
                          : `1px solid ${border}`,
                        color,
                        cursor: canClick ? 'pointer' : 'default',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4,
                        boxShadow:
                          isSelected && (isRevealed || isActive)
                            ? 'inset 0 1px 0 rgba(255,255,255,0.12)'
                            : 'none',
                      }}
                      title={
                        g && isRevealed
                          ? `Game ${idx + 1}: ${
                              g.winnerId === teamA.id ? teamA.tag : teamB.tag
                            } won (${g.killsA}-${g.killsB}, ${g.durationMins}m)`
                          : `Game ${idx + 1}`
                      }
                    >
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 10.5,
                          fontWeight: 700,
                        }}
                      >
                        M{idx + 1}
                      </span>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          height: 16,
                          fontFamily: FONT_MONO,
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {marker}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Play-by-Play Timeline */}
            <div
              style={{
                background: '#111824',
                border: '1px solid #1E2A3B',
                borderRadius: 10,
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                flex: 1,
              }}
            >
              {displayedGame ? (
                <>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      paddingBottom: 10,
                      borderBottom: '1px solid #1E2A3B',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: FONT_DISPLAY,
                        fontSize: 18,
                        fontWeight: 800,
                        color: '#F1F5FA',
                      }}
                    >
                      Game {displayedGame.gameNumber} Play-by-Play
                    </span>
                    {showDisplayedGameWinner ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          fontFamily: FONT_MONO,
                          fontSize: 12,
                          fontVariantNumeric: 'tabular-nums',
                          color: '#97A9C2',
                        }}
                      >
                        <Clock size={12} strokeWidth={1.75} />
                        <span>{displayedGame.durationMins}m</span>
                        <span>
                          {displayedGame.killsA} - {displayedGame.killsB} Kills
                        </span>
                      </span>
                    ) : (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 5,
                          background: 'rgba(229, 72, 77, 0.16)',
                          color: '#FF6B70',
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      >
                        Live
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {visibleEvents.length === 0 && !isFinished && (
                      <div
                        style={{
                          padding: '20px 12px',
                          textAlign: 'center',
                          color: '#7689A3',
                          fontSize: 13,
                        }}
                      >
                        Teams loading onto Summoner&apos;s Rift...
                      </div>
                    )}

                    {visibleEvents.map((ev, idx) => {
                      const isA = ev.favoredSide === 'A';
                      return (
                        <div
                          key={`${displayedGame.gameNumber}-${idx}`}
                          style={{
                            padding: '10px 12px',
                            borderRadius: 8,
                            background: '#182232',
                            border: '1px solid #1E2A3B',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              flexWrap: 'wrap',
                              marginBottom: 5,
                            }}
                          >
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 11.5,
                                fontWeight: 700,
                                fontVariantNumeric: 'tabular-nums',
                                color: '#97A9C2',
                              }}
                            >
                              {String(ev.minute).padStart(2, '0')}&apos;
                            </span>
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                color: '#7689A3',
                              }}
                            >
                              {ev.phase}
                            </span>
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 10.5,
                                fontWeight: 700,
                                padding: '1px 6px',
                                borderRadius: 4,
                                background: isA
                                  ? 'rgba(29, 122, 252, 0.16)'
                                  : 'rgba(229, 72, 77, 0.16)',
                                color: isA ? '#4595FF' : '#FF6B70',
                              }}
                            >
                              {isA ? teamA.tag : teamB.tag}
                            </span>
                            {ev.highlightPlayer && (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  color: '#E5B95C',
                                }}
                              >
                                <Sparkles size={11} strokeWidth={1.75} />
                                {ev.highlightPlayer}
                              </span>
                            )}
                          </div>
                          <p
                            style={{
                              margin: 0,
                              fontSize: 12.5,
                              color: '#F1F5FA',
                              lineHeight: 1.5,
                            }}
                          >
                            {ev.text}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Game X Winner Banner */}
                  {showDisplayedGameWinner && (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 8,
                        background:
                          displayedGame.winnerId === teamA.id
                            ? 'rgba(29, 122, 252, 0.12)'
                            : 'rgba(229, 72, 77, 0.12)',
                        border:
                          displayedGame.winnerId === teamA.id
                            ? '1px solid rgba(29, 122, 252, 0.45)'
                            : '1px solid rgba(229, 72, 77, 0.45)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color:
                              displayedGame.winnerId === teamA.id ? '#4595FF' : '#FF6B70',
                          }}
                        >
                          Game {displayedGame.gameNumber} Winner
                        </div>
                        <div
                          style={{
                            fontFamily: FONT_DISPLAY,
                            fontSize: 20,
                            fontWeight: 800,
                            color: '#F1F5FA',
                            lineHeight: 1.1,
                          }}
                        >
                          {displayedGame.winnerId === teamA.id ? teamA.name : teamB.name}
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          flexWrap: 'wrap',
                          fontSize: 12,
                          color: '#97A9C2',
                        }}
                      >
                        <span>
                          Kills{' '}
                          <strong
                            style={{
                              fontFamily: FONT_MONO,
                              fontVariantNumeric: 'tabular-nums',
                              color: '#F1F5FA',
                            }}
                          >
                            {displayedGame.killsA} - {displayedGame.killsB}
                          </strong>
                        </span>
                        <span>
                          Time{' '}
                          <strong
                            style={{
                              fontFamily: FONT_MONO,
                              fontVariantNumeric: 'tabular-nums',
                              color: '#F1F5FA',
                            }}
                          >
                            {displayedGame.durationMins}m
                          </strong>
                        </span>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            color: '#E5B95C',
                          }}
                        >
                          <Award size={13} strokeWidth={1.75} />
                          MVP <strong style={{ color: '#F1F5FA' }}>{displayedGame.mvpIgn}</strong>
                        </span>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div
                  style={{
                    padding: '20px 12px',
                    textAlign: 'center',
                    color: '#97A9C2',
                    fontSize: 13,
                  }}
                >
                  Match simulation completed ({match.scoreA} - {match.scoreB}).
                </div>
              )}

              {/* Final Series Winner & MVP Spotlight */}
              {isFinished && seriesWinner && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 9,
                    background: '#182232',
                    border: '1px solid rgba(200, 155, 60, 0.45)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Trophy size={20} strokeWidth={1.75} color="#C89B3C" />
                      <div>
                        <div
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 11,
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                            color: '#E5B95C',
                          }}
                        >
                          Series Result ({match.scoreA} – {match.scoreB})
                        </div>
                        <h4
                          style={{
                            margin: 0,
                            fontFamily: FONT_DISPLAY,
                            fontSize: 22,
                            fontWeight: 800,
                            color: '#F1F5FA',
                            lineHeight: 1.1,
                          }}
                        >
                          {seriesWinner.name} Wins
                        </h4>
                      </div>
                    </div>

                    {(viewerIsA || viewerIsB) && (
                      <span
                        style={{
                          padding: '4px 10px',
                          borderRadius: 6,
                          fontSize: 11.5,
                          fontWeight: 700,
                          background: viewerWon
                            ? 'rgba(34, 197, 139, 0.16)'
                            : 'rgba(229, 72, 77, 0.16)',
                          border: viewerWon
                            ? '1px solid rgba(34, 197, 139, 0.45)'
                            : '1px solid rgba(229, 72, 77, 0.45)',
                          color: viewerWon ? '#22C58B' : '#FF6B70',
                        }}
                      >
                        {viewerWon ? 'Victory' : 'Defeat'}
                      </span>
                    )}
                  </div>

                  {match.mvpPlayer && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                        paddingTop: 10,
                        borderTop: '1px solid #1E2A3B',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 5,
                            background: 'rgba(200, 155, 60, 0.14)',
                            color: '#E5B95C',
                          }}
                        >
                          <Award size={12} strokeWidth={1.75} />
                          Series MVP
                        </span>
                        <span
                          style={{
                            fontFamily: FONT_DISPLAY,
                            fontSize: 18,
                            fontWeight: 800,
                            color: '#F1F5FA',
                          }}
                        >
                          {match.mvpPlayer.ign}
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontFamily: FONT_MONO,
                          fontSize: 12,
                          fontVariantNumeric: 'tabular-nums',
                          color: '#97A9C2',
                        }}
                      >
                        <span>&apos;{String(match.mvpPlayer.year).slice(-2)}</span>
                        {mvpTeam?.tag && <span>{mvpTeam.tag}</span>}
                        <span style={{ color: '#E5B95C', fontWeight: 700 }}>
                          {match.mvpPlayer.rating} OVR
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer Controls */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 10,
              }}
            >
              {!isFinished ? (
                <>
                  <button
                    type="button"
                    onClick={() => setFastMode((f) => !f)}
                    style={{
                      padding: '9px 14px',
                      borderRadius: 8,
                      border: '1px solid #28374E',
                      background: fastMode ? '#1F2D42' : '#182232',
                      color: '#F1F5FA',
                      fontFamily: FONT_MONO,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Speed {fastMode ? '2x' : '1x'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSkipToFinal}
                    style={{
                      padding: '9px 18px',
                      borderRadius: 8,
                      border: '1px solid #4595FF',
                      background: '#1D7AFC',
                      color: '#F1F5FA',
                      fontFamily: FONT_BODY,
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                    }}
                  >
                    <FastForward size={14} strokeWidth={1.75} />
                    Skip to Final Result
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    padding: '10px 24px',
                    borderRadius: 8,
                    border: '1px solid #4595FF',
                    background: '#1D7AFC',
                    color: '#F1F5FA',
                    fontFamily: FONT_BODY,
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Continue
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
