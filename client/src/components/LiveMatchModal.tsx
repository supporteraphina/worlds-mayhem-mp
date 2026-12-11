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
  onClose,
}) => {
  const games = match.games ?? [];
  const totalGames = games.length;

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
              <div className="wm-match-score" key={`${liveScoreA}-${liveScoreB}`}>
                <span className="wm-match-score__num wm-match-score__num--a">
                  {liveScoreA}
                </span>
                <span className="wm-match-score__vs">VS</span>
                <span className="wm-match-score__num wm-match-score__num--b">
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

        {/* Two-column Match Body */}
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
                          className={`wm-pbp-event ${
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
      </div>
    </div>
  );
};
