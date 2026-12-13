import React, { useEffect, useState } from 'react';
import {
  ChevronRight,
  FastForward,
  Flame,
  Globe,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Tv,
  X,
} from 'lucide-react';
import {
  CompetitorTeam,
  GamePhase,
  LeagueStandingRow,
  MatchSeries,
  ROLES,
  RoomState,
  SplitState,
  TeamPlaystyle,
} from '@shared/types';
import { ALL_PLAYSTYLES, TEAM_PLAYSTYLES } from '@shared/realism';
import { TeamBadge } from '../components/TeamBadge';
import { PlayerCard } from '../components/PlayerCard';
import { RiftMinimap } from '../components/RiftMinimap';
import { PowerRankingsModal } from '../components/PowerRankingsModal';
import { MediaBettingModal } from '../components/MediaBettingModal';

interface SeasonViewProps {
  room: RoomState;
  playerId: string;
  myTeam: CompetitorTeam | null;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
  onReplayMatch: (matchId: string) => void;
}

const cardStyle: React.CSSProperties = {
  background: 'linear-gradient(165deg, rgba(16, 27, 46, 0.94) 0%, rgba(8, 15, 28, 0.97) 100%)',
  border: '1px solid rgba(200, 170, 110, 0.34)',
  borderRadius: 12,
  boxShadow: '0 10px 28px rgba(0, 0, 0, 0.45)',
};

const CALENDAR_STAGES: Array<{ id: string; label: string; phases: GamePhase[] }> = [
  { id: 'draft', label: 'Draft', phases: ['DRAFT'] },
  { id: 't1', label: 'Transfer', phases: ['PRE_SPRING_TRANSFER'] },
  { id: 'spring', label: 'Spring', phases: ['SPRING_REGULAR', 'SPRING_PLAYOFFS'] },
  { id: 'msi', label: 'MSI', phases: ['MSI'] },
  { id: 'auction', label: 'Auction', phases: ['PRE_SUMMER_AUCTION'] },
  { id: 't2', label: 'Transfer', phases: ['PRE_SUMMER_TRANSFER'] },
  { id: 'summer', label: 'Summer', phases: ['SUMMER_REGULAR', 'SUMMER_PLAYOFFS'] },
  {
    id: 'worlds',
    label: 'Worlds',
    phases: ['WORLDS_GROUPS', 'WORLDS_KNOCKOUT', 'SEASON_SUMMARY', 'OFFSEASON_AUCTION', 'OFFSEASON'],
  },
];

const REGION_BADGE_COLORS: Record<string, string> = {
  LEC: '#0ac8b9',
  LCK: '#60a5fa',
  LPL: '#f87171',
  LCS: '#facc15',
  PCS: '#c084fc',
  VCS: '#fb923c',
  WILDCARD: '#94a3b8',
};

function getCalendarIndex(phase: GamePhase): number {
  const idx = CALENDAR_STAGES.findIndex((s) => s.phases.includes(phase));
  return idx === -1 ? 0 : idx;
}

function formatStreak(streak: number): { text: string; color: string } {
  if (streak > 0) return { text: `W${streak}`, color: '#4ade80' };
  if (streak < 0) return { text: `L${Math.abs(streak)}`, color: '#f87171' };
  return { text: '—', color: '#64748b' };
}

function getFormBonus(team: CompetitorTeam): number {
  return team.rating.formBonus ?? team.formBonus ?? 0;
}

function getFormNotes(team: CompetitorTeam): string[] {
  return team.rating.formNotes ?? team.formNotes ?? [];
}

function getCohesionBonus(team: CompetitorTeam): number {
  return team.rating.cohesionBonus ?? team.cohesionBonus ?? 0;
}

function getCohesionNotes(team: CompetitorTeam): string[] {
  return team.rating.cohesionNotes ?? team.cohesionNotes ?? [];
}

export const SeasonView: React.FC<SeasonViewProps> = ({
  room,
  playerId,
  myTeam,
  busy,
  onAction,
  onReplayMatch,
}) => {
  const [inspectTeamId, setInspectTeamId] = useState<string | null>(null);
  const [selectedRoundIdx, setSelectedRoundIdx] = useState<number>(0);
  const [rankingsOpen, setRankingsOpen] = useState<boolean>(false);
  const [mediaOpen, setMediaOpen] = useState<boolean>(false);
  const [viewingTier, setViewingTier] = useState<1 | 2 | 3>(() => myTeam?.leagueTier ?? 1);

  useEffect(() => {
    if (myTeam?.leagueTier) {
      setViewingTier(myTeam.leagueTier);
    }
  }, [myTeam?.leagueTier, room.phase]);

  const activeSplit: SplitState | null =
    room.phase === 'SPRING_REGULAR' || room.phase === 'SPRING_PLAYOFFS'
      ? room.spring
      : room.phase === 'SUMMER_REGULAR' || room.phase === 'SUMMER_PLAYOFFS'
        ? room.summer
        : null;

  const hasAcademyLeague = Boolean(activeSplit?.academy);
  const hasAmateurLeague = Boolean(activeSplit?.amateur);
  const effectiveTier: 1 | 2 | 3 =
    viewingTier === 3 && hasAmateurLeague
      ? 3
      : viewingTier === 2 && hasAcademyLeague
        ? 2
        : 1;
  const displayedStandings =
    effectiveTier === 3 && activeSplit?.amateur
      ? activeSplit.amateur.standings
      : effectiveTier === 2 && activeSplit?.academy
        ? activeSplit.academy.standings
        : activeSplit?.standings ?? [];
  const displayedSchedule =
    effectiveTier === 3 && activeSplit?.amateur
      ? activeSplit.amateur.schedule
      : effectiveTier === 2 && activeSplit?.academy
        ? activeSplit.academy.schedule
        : activeSplit?.schedule ?? [];
  const displayedPlayoffs =
    effectiveTier === 3 && activeSplit?.amateur
      ? activeSplit.amateur.playoffs
      : effectiveTier === 2 && activeSplit?.academy
        ? activeSplit.academy.playoffs
        : activeSplit?.playoffs ?? null;
  const displayedLeagueTitle =
    effectiveTier === 3 && activeSplit?.amateur
      ? activeSplit.amateur.leagueName
      : effectiveTier === 2 && activeSplit?.academy
        ? activeSplit.academy.leagueName
        : room.settings.homeLeague;

  // Auto-follow current round when split advances
  useEffect(() => {
    if (activeSplit && (room.phase === 'SPRING_REGULAR' || room.phase === 'SUMMER_REGULAR')) {
      const clamped = Math.max(
        0,
        Math.min(activeSplit.currentRound - 1, Math.max(0, activeSplit.schedule.length - 1))
      );
      setSelectedRoundIdx(clamped);
    }
  }, [activeSplit?.currentRound, room.phase]);

  const inspectTeam = inspectTeamId ? room.teams[inspectTeamId] ?? null : null;
  const league = room.settings.homeLeague;
  const currentCalIdx = getCalendarIndex(room.phase);

  // Determine stage completion & toolbar metadata
  const stageMeta = (() => {
    switch (room.phase) {
      case 'SPRING_REGULAR': {
        const split = room.spring;
        const allDone = Boolean(
          split &&
            split.schedule.flat().every((m) => m.status === 'COMPLETED') &&
            (!split.academy ||
              split.academy.schedule.flat().every((m) => m.status === 'COMPLETED'))
        );
        const curRound = split ? Math.min(split.currentRound, split.totalRounds) : 1;
        return {
          title: `${league} SPRING SPLIT · ROUND ${curRound} / ${split?.totalRounds ?? 7}`,
          subtitle: 'Double Round Robin (18 Rounds) · Top 6 qualify for Spring Playoffs (#1–#2 Bye)',
          canAdvance: allDone,
          advanceLabel: 'Advance to Spring Playoffs',
          simRoundLabel: `Sim Round ${curRound}`,
          simEndLabel: 'Sim to Playoffs',
          isGoldTheme: false,
        };
      }
      case 'SPRING_PLAYOFFS': {
        const finalsDone =
          room.spring?.playoffs.finals?.status === 'COMPLETED' &&
          (!room.spring?.academy ||
            room.spring.academy.playoffs.finals?.status === 'COMPLETED');
        return {
          title: `${league} SPRING PLAYOFFS · TOP 6 DOUBLE-ELIM Bo5`,
          subtitle: 'Top 2 teams qualify for the Mid-Season Invitational (MSI)!',
          canAdvance: Boolean(finalsDone),
          advanceLabel: 'Proceed to MSI',
          simRoundLabel: 'Sim Round',
          simEndLabel: 'Sim to Finals End',
          isGoldTheme: false,
        };
      }
      case 'MSI': {
        const finalsDone = room.msi?.finals?.status === 'COMPLETED';
        const subStage =
          room.msi?.finals && room.msi.finals.status !== 'COMPLETED'
            ? 'GRAND FINALS'
            : room.msi && room.msi.semifinals.some((m) => m.status !== 'COMPLETED')
              ? 'SEMIFINALS'
              : finalsDone
                ? 'CHAMPION CROWNED'
                : 'QUARTERFINALS';
        return {
          title: `MSI · YEAR ${room.seasonYear} · ${subStage}`,
          subtitle: `8-Team International Bo5 Bracket · Top 2 from ${room.settings.homeLeague} vs 6 Global Contenders`,
          canAdvance: Boolean(finalsDone),
          advanceLabel: 'Proceed to Pre-Summer Bidding War',
          simRoundLabel: 'Sim Round',
          simEndLabel: 'Sim Rest of MSI',
          isGoldTheme: false,
        };
      }
      case 'SUMMER_REGULAR': {
        const split = room.summer;
        const allDone = Boolean(
          split &&
            split.schedule.flat().every((m) => m.status === 'COMPLETED') &&
            (!split.academy ||
              split.academy.schedule.flat().every((m) => m.status === 'COMPLETED'))
        );
        const curRound = split ? Math.min(split.currentRound, split.totalRounds) : 1;
        return {
          title: `${league} SUMMER SPLIT · ROUND ${curRound} / ${split?.totalRounds ?? 7}`,
          subtitle: 'Double Round Robin (18 Rounds) · Top 6 qualify for Summer Playoffs (Top 4 → Worlds!)',
          canAdvance: allDone,
          advanceLabel: 'Advance to Summer Playoffs',
          simRoundLabel: `Sim Round ${curRound}`,
          simEndLabel: 'Sim to Playoffs',
          isGoldTheme: false,
        };
      }
      case 'SUMMER_PLAYOFFS': {
        const finalsDone =
          room.summer?.playoffs.finals?.status === 'COMPLETED' &&
          (!room.summer?.academy ||
            room.summer.academy.playoffs.finals?.status === 'COMPLETED');
        return {
          title: `${league} SUMMER PLAYOFFS · TOP 6 DOUBLE-ELIM Bo5`,
          subtitle: 'Crown the Summer Champion & finalize seeding for the World Championship!',
          canAdvance: Boolean(finalsDone),
          advanceLabel: 'Proceed to Worlds Groups',
          simRoundLabel: 'Sim Round',
          simEndLabel: 'Sim to Finals End',
          isGoldTheme: false,
        };
      }
      case 'WORLDS_GROUPS': {
        const w = room.worlds;
        const allDone = Boolean(
          w && w.groups.every((g) => g.matches.every((m) => m.status === 'COMPLETED'))
        );
        const curRound = w ? Math.min(w.currentGroupRound, 3) : 1;
        return {
          title: `WORLD CHAMPIONSHIP · GROUP STAGE (ROUND ${curRound} / 3)`,
          subtitle: '16 International Teams across Groups A–D · Top 2 per group advance to Knockouts',
          canAdvance: allDone,
          advanceLabel: 'Advance to Worlds Knockouts',
          simRoundLabel: `Sim Group Round ${curRound}`,
          simEndLabel: 'Sim to Knockouts',
          isGoldTheme: true,
        };
      }
      case 'WORLDS_KNOCKOUT': {
        const w = room.worlds;
        const finalsDone = w?.finals?.status === 'COMPLETED';
        const gauntletDone =
          (!w?.academyGauntlet || Boolean(w.academyGauntlet.gauntletWinnerId)) &&
          (!w?.amateurGauntlet || Boolean(w.amateurGauntlet.gauntletWinnerId));
        const subStage =
          finalsDone && gauntletDone
            ? 'WORLD CHAMPION CROWNED'
            : w?.finals
              ? 'GRAND FINALS'
              : w && w.semifinals.length > 0 && w.semifinals.some((m) => m.status !== 'COMPLETED')
                ? 'SEMIFINALS'
                : 'QUARTERFINALS';
        return {
          title: `WORLD CHAMPIONSHIP · ${subStage}`,
          subtitle: w?.academyGauntlet
            ? '8-Team Worlds Bo5 Bracket + Academy Promotion Gauntlet (Bo5)'
            : '8-Team Bo5 Single-Elimination Bracket for the Summoner’s Cup',
          canAdvance: Boolean(finalsDone && gauntletDone),
          advanceLabel: 'View Season Recap & Awards',
          simRoundLabel: 'Sim Round',
          simEndLabel: 'Sim to Worlds Finals End',
          isGoldTheme: true,
        };
      }
      default:
        return {
          title: 'SEASON IN PROGRESS',
          subtitle: '',
          canAdvance: false,
          advanceLabel: 'Advance',
          simRoundLabel: 'Sim Round',
          simEndLabel: 'Sim All',
          isGoldTheme: false,
        };
    }
  })();

  const handlePlayMatch = (matchId: string, watchLive: boolean) => {
    void onAction('match:play', { code: room.code, playerId, matchId, watchLive });
  };

  const handleSimRound = () => {
    void onAction('match:simRound', { code: room.code, playerId });
  };

  const handleSimToEnd = () => {
    void onAction('match:simToEnd', { code: room.code, playerId });
  };

  const handleAdvance = () => {
    void onAction('phase:advance', { code: room.code, playerId });
  };

  // Reusable Match Card for Regular Season & Groups
  const renderMatchCard = (match: MatchSeries, compact = false) => {
    const teamA = room.teams[match.teamAId];
    const teamB = room.teams[match.teamBId];
    if (!teamA || !teamB) return null;

    const isFriendH2H = teamA.isHuman && teamB.isHuman;
    const involvesMe = myTeam && (teamA.id === myTeam.id || teamB.id === myTeam.id);
    const isCompleted = match.status === 'COMPLETED';
    const isLive = match.status === 'LIVE';
    const probA = Math.round(match.teamAWinProb * 100);
    const probB = 100 - probA;

    return (
      <div
        key={match.id}
        className="hex-card"
        style={{
          ...cardStyle,
          padding: compact ? '10px 12px' : '14px 16px',
          borderColor: isFriendH2H
            ? 'rgba(250, 204, 21, 0.72)'
            : involvesMe
              ? 'rgba(10, 200, 185, 0.55)'
              : 'rgba(200, 170, 110, 0.25)',
          background: isFriendH2H
            ? 'linear-gradient(145deg, rgba(250, 204, 21, 0.11) 0%, rgba(10, 18, 34, 0.97) 65%)'
            : cardStyle.background,
        }}
      >
        {/* Top Meta Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: compact ? 8 : 10,
            fontSize: 10,
            fontWeight: 800,
            letterSpacing: '0.09em',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: '#94a3b8' }}>
              {match.label} · Bo{match.bestOf}
            </span>
            {isFriendH2H && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: 'rgba(250, 204, 21, 0.2)',
                  border: '1px solid rgba(250, 204, 21, 0.65)',
                  color: '#fde047',
                }}
              >
                <Flame size={10} /> FRIEND H2H
              </span>
            )}
          </div>

          <span
            style={{
              color: isLive ? '#f87171' : isCompleted ? '#4ade80' : '#0ac8b9',
            }}
          >
            {isLive ? '● LIVE' : isCompleted ? 'FINAL' : 'UPCOMING'}
          </span>
        </div>

        {/* Teams & Score Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto 1fr',
            alignItems: 'center',
            gap: 10,
            marginBottom: compact ? 8 : 10,
          }}
        >
          {/* Team A */}
          <button
            type="button"
            onClick={() => setInspectTeamId(teamA.id)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              minWidth: 0,
              textAlign: 'left',
              opacity: isCompleted && match.winnerId !== teamA.id ? 0.58 : 1,
            }}
          >
            <TeamBadge
              logo={teamA.logo}
              tag={teamA.tag}
              teamName={teamA.name}
              useOfficialLogo={!teamA.isHuman}
              size={compact ? 26 : 34}
            />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontWeight: 800,
                  fontSize: compact ? 12 : 14,
                  color: match.winnerId === teamA.id ? '#facc15' : '#f0e6d2',
                }}
              >
                <span
                  style={{
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {compact ? teamA.tag : teamA.name}
                </span>
                {getFormBonus(teamA) > 0 && (
                  <span
                    title={getFormNotes(teamA).join(' · ') || 'In Form (+0.6 OVR)'}
                    style={{
                      fontSize: compact ? 10 : 11,
                      lineHeight: 1,
                      padding: '1px 4px',
                      borderRadius: 999,
                      background: 'rgba(251, 146, 60, 0.18)',
                      border: '1px solid rgba(251, 146, 60, 0.5)',
                      color: '#fdba74',
                      flexShrink: 0,
                    }}
                  >
                    🔥
                  </span>
                )}
              </div>
              <div style={{ fontSize: 10, color: '#94a3b8' }}>
                {match.teamAOvr} OVR{teamA.isHuman ? ` · ${teamA.ownerName || 'Human'}` : ''}
              </div>
            </div>
          </button>

          {/* Center Score / VS */}
          <div style={{ textAlign: 'center', minWidth: 54 }}>
            {isCompleted ? (
              <div
                style={{
                  fontFamily: "'Bebas Neue', sans-serif",
                  fontSize: compact ? 22 : 26,
                  lineHeight: 1,
                  letterSpacing: '0.08em',
                  color: '#f0e6d2',
                }}
              >
                <span style={{ color: match.winnerId === teamA.id ? '#4ade80' : '#94a3b8' }}>
                  {match.scoreA}
                </span>
                <span style={{ color: '#475569', margin: '0 4px' }}>-</span>
                <span style={{ color: match.winnerId === teamB.id ? '#4ade80' : '#94a3b8' }}>
                  {match.scoreB}
                </span>
              </div>
            ) : (
              <div
                style={{
                  fontFamily: "'Bebas Neue', sans-serif",
                  fontSize: compact ? 18 : 20,
                  color: '#c8aa6e',
                  letterSpacing: '0.1em',
                }}
              >
                VS
              </div>
            )}
          </div>

          {/* Team B */}
          <button
            type="button"
            onClick={() => setInspectTeamId(teamB.id)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 8,
              minWidth: 0,
              textAlign: 'right',
              opacity: isCompleted && match.winnerId !== teamB.id ? 0.58 : 1,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 4,
                  fontWeight: 800,
                  fontSize: compact ? 12 : 14,
                  color: match.winnerId === teamB.id ? '#facc15' : '#f0e6d2',
                }}
              >
                {getFormBonus(teamB) > 0 && (
                  <span
                    title={getFormNotes(teamB).join(' · ') || 'In Form (+0.6 OVR)'}
                    style={{
                      fontSize: compact ? 10 : 11,
                      lineHeight: 1,
                      padding: '1px 4px',
                      borderRadius: 999,
                      background: 'rgba(251, 146, 60, 0.18)',
                      border: '1px solid rgba(251, 146, 60, 0.5)',
                      color: '#fdba74',
                      flexShrink: 0,
                    }}
                  >
                    🔥
                  </span>
                )}
                <span
                  style={{
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {compact ? teamB.tag : teamB.name}
                </span>
              </div>
              <div style={{ fontSize: 10, color: '#94a3b8' }}>
                {match.teamBOvr} OVR{teamB.isHuman ? ` · ${teamB.ownerName || 'Human'}` : ''}
              </div>
            </div>
            <TeamBadge
              logo={teamB.logo}
              tag={teamB.tag}
              teamName={teamB.name}
              useOfficialLogo={!teamB.isHuman}
              size={compact ? 26 : 34}
            />
          </button>
        </div>

        {/* Win Probability Bar */}
        {!compact && !isCompleted && (
          <div style={{ marginBottom: 10 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 10,
                color: '#94a3b8',
                marginBottom: 3,
              }}
            >
              <span>{probA}% win odds</span>
              <span>{probB}% win odds</span>
            </div>
            <div
              style={{
                height: 5,
                borderRadius: 999,
                overflow: 'hidden',
                display: 'flex',
                background: 'rgba(148, 163, 184, 0.2)',
              }}
            >
              <div style={{ width: `${probA}%`, background: '#0ac8b9' }} />
              <div style={{ width: `${probB}%`, background: '#c8aa6e' }} />
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          {isCompleted && match.mvpPlayer ? (
            <span style={{ fontSize: 11, color: '#c8aa6e', fontWeight: 600 }}>
              ★ MVP: {match.mvpPlayer.ign} ({match.mvpPlayer.rating})
            </span>
          ) : (
            <span />
          )}

          <div style={{ display: 'flex', gap: 6 }}>
            {match.status === 'PENDING' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePlayMatch(match.id, true)}
                  style={{
                    padding: compact ? '5px 9px' : '6px 12px',
                    borderRadius: 6,
                    border: '1px solid rgba(10, 200, 185, 0.65)',
                    background: 'rgba(10, 200, 185, 0.16)',
                    color: '#5eead4',
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: busy ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Tv size={12} />
                  Watch Live
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePlayMatch(match.id, false)}
                  style={{
                    padding: compact ? '5px 8px' : '6px 10px',
                    borderRadius: 6,
                    border: '1px solid rgba(200, 170, 110, 0.4)',
                    background: 'rgba(200, 170, 110, 0.12)',
                    color: '#e6cb8e',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: busy ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <FastForward size={11} />
                  Quick Sim
                </button>
              </>
            )}

            {isCompleted && (
              <button
                type="button"
                onClick={() => onReplayMatch(match.id)}
                style={{
                  padding: compact ? '5px 9px' : '6px 12px',
                  borderRadius: 6,
                  border: '1px solid rgba(200, 170, 110, 0.45)',
                  background: 'rgba(200, 170, 110, 0.12)',
                  color: '#f5dfa4',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <RotateCcw size={11} />
                Replay
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Reusable Bo5 Bracket Card for Playoffs / MSI / Worlds Knockouts
  const renderBracketCard = (
    match: MatchSeries | null,
    placeholderLabel: string,
    goldAccent = false,
    showRegions = false
  ) => {
    if (!match) {
      return (
        <div
          style={{
            padding: '18px 16px',
            borderRadius: 12,
            border: `1px dashed ${goldAccent ? 'rgba(250, 204, 21, 0.35)' : 'rgba(148, 163, 184, 0.28)'}`,
            background: 'rgba(8, 15, 28, 0.5)',
            color: '#64748b',
            textAlign: 'center',
            minHeight: 124,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 4,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', color: '#94a3b8' }}>
            {placeholderLabel}
          </div>
          <div style={{ fontSize: 12 }}>Awaiting previous round winners...</div>
        </div>
      );
    }

    const teamA = room.teams[match.teamAId];
    const teamB = room.teams[match.teamBId];
    if (!teamA || !teamB) return null;

    const isFriendH2H = teamA.isHuman && teamB.isHuman;
    const isCompleted = match.status === 'COMPLETED';
    const isFinals = match.label.toLowerCase().includes('final') && !match.label.toLowerCase().includes('semi') && !match.label.toLowerCase().includes('quarter');

    const renderTeamRow = (team: CompetitorTeam, ovr: number, score: number) => {
      const won = isCompleted && match.winnerId === team.id;
      const lost = isCompleted && match.winnerId !== team.id;
      const isMine = myTeam && team.id === myTeam.id;
      const regColor = REGION_BADGE_COLORS[team.region] ?? '#94a3b8';

      return (
        <div
          onClick={() => setInspectTeamId(team.id)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 10px',
            borderRadius: 8,
            cursor: 'pointer',
            background: won
              ? goldAccent
                ? 'rgba(250, 204, 21, 0.16)'
                : 'rgba(16, 185, 129, 0.14)'
              : 'rgba(6, 13, 24, 0.8)',
            border: won
              ? `1px solid ${goldAccent ? 'rgba(250, 204, 21, 0.65)' : 'rgba(52, 211, 153, 0.5)'}`
              : isMine
                ? '1px solid rgba(10, 200, 185, 0.5)'
                : '1px solid rgba(148, 163, 184, 0.16)',
            opacity: lost ? 0.55 : 1,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
            <TeamBadge
              logo={team.logo}
              tag={team.tag}
              teamName={team.name}
              useOfficialLogo={!team.isHuman}
              size={28}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span
                  style={{
                    fontWeight: 800,
                    fontSize: 13,
                    color: won ? '#fef08a' : '#f0e6d2',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {team.name}
                </span>
                {getFormBonus(team) > 0 && (
                  <span
                    title={getFormNotes(team).join(' · ') || 'In Form (+0.6 OVR)'}
                    style={{
                      fontSize: 10,
                      lineHeight: 1,
                      padding: '1px 4px',
                      borderRadius: 999,
                      background: 'rgba(251, 146, 60, 0.18)',
                      border: '1px solid rgba(251, 146, 60, 0.5)',
                      color: '#fdba74',
                      flexShrink: 0,
                    }}
                  >
                    🔥
                  </span>
                )}
                {showRegions && (
                  <span
                    style={{
                      fontSize: 9,
                      fontWeight: 800,
                      color: regColor,
                      background: `${regColor}22`,
                      padding: '1px 5px',
                      borderRadius: 4,
                      flexShrink: 0,
                    }}
                  >
                    {team.region}
                  </span>
                )}
                {isMine && (
                  <span
                    style={{
                      fontSize: 9,
                      fontWeight: 800,
                      color: '#04121e',
                      background: '#0ac8b9',
                      padding: '1px 4px',
                      borderRadius: 3,
                    }}
                  >
                    YOU
                  </span>
                )}
              </div>
              <div style={{ fontSize: 10, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                <span>
                  {ovr} OVR{team.isHuman ? ` · ${team.ownerName || 'Human'}` : ''}
                </span>
                {team.playstyle && TEAM_PLAYSTYLES[team.playstyle] && (
                  <span
                    title={`Playstyle: ${TEAM_PLAYSTYLES[team.playstyle].label} — ${TEAM_PLAYSTYLES[team.playstyle].description}`}
                    style={{
                      color: TEAM_PLAYSTYLES[team.playstyle].color,
                      fontWeight: 800,
                      fontSize: 9,
                      padding: '1px 5px',
                      borderRadius: 4,
                      background: `${TEAM_PLAYSTYLES[team.playstyle].color}1c`,
                      border: `1px solid ${TEAM_PLAYSTYLES[team.playstyle].color}44`,
                    }}
                  >
                    {TEAM_PLAYSTYLES[team.playstyle].emoji} {TEAM_PLAYSTYLES[team.playstyle].shortLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          <span
            style={{
              fontFamily: "'Bebas Neue', sans-serif",
              fontSize: 24,
              lineHeight: 1,
              color: won ? '#4ade80' : isCompleted ? '#94a3b8' : '#475569',
              minWidth: 20,
              textAlign: 'right',
            }}
          >
            {isCompleted ? score : '-'}
          </span>
        </div>
      );
    };

    return (
      <div
        className="hex-card"
        style={{
          ...cardStyle,
          padding: 14,
          borderColor:
            isFinals || goldAccent
              ? 'rgba(250, 204, 21, 0.58)'
              : isFriendH2H
                ? 'rgba(250, 204, 21, 0.65)'
                : 'rgba(200, 170, 110, 0.35)',
          boxShadow: isFinals
            ? '0 0 28px rgba(250, 204, 21, 0.2)'
            : cardStyle.boxShadow,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
            fontSize: 10,
            fontWeight: 800,
            letterSpacing: '0.1em',
          }}
        >
          <span style={{ color: isFinals || goldAccent ? '#facc15' : '#c8aa6e' }}>
            {match.label.toUpperCase()} · Bo{match.bestOf}
          </span>
          {isFriendH2H && (
            <span
              style={{
                padding: '1px 6px',
                borderRadius: 999,
                background: 'rgba(250, 204, 21, 0.2)',
                color: '#fde047',
              }}
            >
              FRIEND H2H
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
          {renderTeamRow(teamA, match.teamAOvr, match.scoreA)}
          {renderTeamRow(teamB, match.teamBOvr, match.scoreB)}
        </div>

        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
          {match.status === 'PENDING' && (() => {
            const isWorldsKnockoutHuman =
              (match.stage === 'WORLDS_KNOCKOUT' || room.phase === 'WORLDS_KNOCKOUT') &&
              (teamA.isHuman || teamB.isHuman);
            return (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePlayMatch(match.id, true)}
                  style={{
                    flex: 1,
                    padding: isWorldsKnockoutHuman ? '9px 12px' : '7px 10px',
                    borderRadius: 6,
                    border: isWorldsKnockoutHuman
                      ? '1px solid #facc15'
                      : '1px solid rgba(10, 200, 185, 0.65)',
                    background: isWorldsKnockoutHuman
                      ? 'linear-gradient(135deg, rgba(250, 204, 21, 0.24) 0%, rgba(200, 170, 110, 0.2) 100%)'
                      : 'rgba(10, 200, 185, 0.16)',
                    color: isWorldsKnockoutHuman ? '#fef08a' : '#5eead4',
                    fontSize: isWorldsKnockoutHuman ? 12 : 11,
                    fontWeight: 800,
                    cursor: busy ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    boxShadow: isWorldsKnockoutHuman
                      ? '0 0 16px rgba(250, 204, 21, 0.22)'
                      : undefined,
                  }}
                >
                  <Tv size={isWorldsKnockoutHuman ? 13 : 12} />
                  Watch Live Bo5
                </button>
                {!isWorldsKnockoutHuman && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePlayMatch(match.id, false)}
                    style={{
                      padding: '7px 10px',
                      borderRadius: 6,
                      border: '1px solid rgba(200, 170, 110, 0.45)',
                      background: 'rgba(200, 170, 110, 0.14)',
                      color: '#e6cb8e',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: busy ? 'not-allowed' : 'pointer',
                    }}
                  >
                    Quick Sim
                  </button>
                )}
              </>
            );
          })()}
          {isCompleted && (
            <button
              type="button"
              onClick={() => onReplayMatch(match.id)}
              style={{
                width: '100%',
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid rgba(200, 170, 110, 0.45)',
                background: 'rgba(200, 170, 110, 0.12)',
                color: '#f5dfa4',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <RotateCcw size={11} />
              Replay Series{match.mvpPlayer ? ` (MVP: ${match.mvpPlayer.ign})` : ''}
            </button>
          )}
        </div>
      </div>
    );
  };

  // Reusable Standings Table
  const renderStandingsTable = (
    rows: LeagueStandingRow[],
    cutoffRank: number,
    cutoffLabel: string,
    showRegion = false
  ) => (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ borderBottom: '1px solid rgba(200, 170, 110, 0.25)', color: '#94a3b8', fontSize: 10, letterSpacing: '0.1em' }}>
            <th style={{ padding: '8px 8px', textAlign: 'center', width: 32 }}>#</th>
            <th style={{ padding: '8px 8px', textAlign: 'left' }}>TEAM</th>
            <th style={{ padding: '8px 8px', textAlign: 'center' }}>W-L</th>
            <th style={{ padding: '8px 8px', textAlign: 'center' }}>OVR</th>
            {!showRegion && <th style={{ padding: '8px 8px', textAlign: 'center' }}>STRK</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const rank = idx + 1;
            const team = room.teams[row.teamId];
            if (!team) return null;
            const isMine = myTeam && team.id === myTeam.id;
            const qualifies = rank <= cutoffRank;
            const streak = formatStreak(row.streak);
            const regColor = REGION_BADGE_COLORS[team.region] ?? '#94a3b8';

            return (
              <React.Fragment key={row.teamId}>
                <tr
                  onClick={() => setInspectTeamId(team.id)}
                  title="Click to inspect full 5-player roster & minimap"
                  style={{
                    cursor: 'pointer',
                    background: isMine
                      ? 'rgba(10, 200, 185, 0.14)'
                      : team.isHuman
                        ? 'rgba(200, 170, 110, 0.08)'
                        : idx % 2 === 0
                          ? 'rgba(6, 13, 24, 0.45)'
                          : 'transparent',
                    borderLeft: qualifies
                      ? '3px solid #22c55e'
                      : '3px solid transparent',
                    borderBottom: '1px solid rgba(148, 163, 184, 0.1)',
                  }}
                >
                  <td
                    style={{
                      padding: '10px 8px',
                      textAlign: 'center',
                      fontFamily: "'Bebas Neue', sans-serif",
                      fontSize: 18,
                      color: qualifies ? '#4ade80' : '#64748b',
                    }}
                  >
                    {rank}
                  </td>
                  <td style={{ padding: '10px 8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <TeamBadge
                        logo={team.logo}
                        tag={team.tag}
                        teamName={team.name}
                        useOfficialLogo={!team.isHuman}
                        size={28}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, color: '#f0e6d2' }}>{team.name}</span>
                          {getFormBonus(team) > 0 && (
                            <span
                              title={getFormNotes(team).join(' · ') || 'In Form (+0.6 OVR)'}
                              style={{
                                fontSize: 10,
                                fontWeight: 800,
                                lineHeight: 1,
                                padding: '2px 5px',
                                borderRadius: 999,
                                background: 'rgba(251, 146, 60, 0.18)',
                                border: '1px solid rgba(251, 146, 60, 0.55)',
                                color: '#fdba74',
                              }}
                            >
                              🔥
                            </span>
                          )}
                          {getCohesionBonus(team) > 0 && (
                            <span
                              title={getCohesionNotes(team).join(' · ') || 'Roster Cohesion'}
                              style={{
                                fontSize: 10,
                                fontWeight: 800,
                                lineHeight: 1,
                                padding: '2px 5px',
                                borderRadius: 999,
                                background: 'rgba(56, 189, 248, 0.15)',
                                border: '1px solid rgba(200, 170, 110, 0.48)',
                                color: '#bae6fd',
                              }}
                            >
                              🛡️
                            </span>
                          )}
                          {team.playstyle && TEAM_PLAYSTYLES[team.playstyle] && (
                            <span
                              title={`Playstyle: ${TEAM_PLAYSTYLES[team.playstyle].label} — ${TEAM_PLAYSTYLES[team.playstyle].description}`}
                              style={{
                                fontSize: 9,
                                fontWeight: 800,
                                color: TEAM_PLAYSTYLES[team.playstyle].color,
                                background: `${TEAM_PLAYSTYLES[team.playstyle].color}1c`,
                                border: `1px solid ${TEAM_PLAYSTYLES[team.playstyle].color}44`,
                                padding: '1px 5px',
                                borderRadius: 4,
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {TEAM_PLAYSTYLES[team.playstyle].emoji}{' '}
                              {TEAM_PLAYSTYLES[team.playstyle].shortLabel}
                            </span>
                          )}
                          {showRegion && (
                            <span
                              style={{
                                fontSize: 9,
                                fontWeight: 800,
                                color: regColor,
                                background: `${regColor}22`,
                                padding: '1px 5px',
                                borderRadius: 4,
                              }}
                            >
                              {team.region}
                            </span>
                          )}
                          {isMine ? (
                            <span
                              style={{
                                fontSize: 9,
                                fontWeight: 900,
                                color: '#04121e',
                                background: '#0ac8b9',
                                padding: '1px 5px',
                                borderRadius: 4,
                              }}
                            >
                              YOU
                            </span>
                          ) : team.isHuman ? (
                            <span
                              style={{
                                fontSize: 9,
                                fontWeight: 800,
                                color: '#09111f',
                                background: '#c8aa6e',
                                padding: '1px 5px',
                                borderRadius: 4,
                              }}
                            >
                              HUMAN
                            </span>
                          ) : null}
                        </div>
                        {team.isHuman && team.ownerName && (
                          <div style={{ fontSize: 10, color: '#94a3b8' }}>{team.ownerName}</div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td
                    style={{
                      padding: '10px 8px',
                      textAlign: 'center',
                      fontWeight: 800,
                      color: '#f0e6d2',
                    }}
                  >
                    {row.wins}-{row.losses}
                  </td>
                  <td
                    style={{
                      padding: '10px 8px',
                      textAlign: 'center',
                      fontFamily: "'Bebas Neue', sans-serif",
                      fontSize: 17,
                      color: '#38bdf8',
                    }}
                  >
                    {team.rating.totalOvr}
                  </td>
                  {!showRegion && (
                    <td
                      style={{
                        padding: '10px 8px',
                        textAlign: 'center',
                        fontWeight: 700,
                        fontSize: 12,
                        color: streak.color,
                      }}
                    >
                      {streak.text}
                    </td>
                  )}
                </tr>

                {rank === cutoffRank && idx < rows.length - 1 && (
                  <tr>
                    <td
                      colSpan={showRegion ? 4 : 5}
                      style={{
                        padding: '4px 10px',
                        background: 'rgba(34, 197, 94, 0.1)',
                        borderTop: '1px dashed rgba(34, 197, 94, 0.65)',
                        borderBottom: '1px dashed rgba(34, 197, 94, 0.65)',
                        color: '#4ade80',
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: '0.12em',
                        textAlign: 'center',
                      }}
                    >
                      ▲ {cutoffLabel}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div style={{ maxWidth: 1340, margin: '0 auto', padding: '16px 20px 64px' }}>
      {/* Top Season Calendar Progress Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          overflowX: 'auto',
          padding: '10px 14px',
          marginBottom: 18,
          borderRadius: 10,
          background: 'rgba(8, 15, 28, 0.88)',
          border: '1px solid rgba(200, 170, 110, 0.28)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '5px 11px',
            borderRadius: 999,
            whiteSpace: 'nowrap',
            fontSize: 11,
            fontWeight: 900,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            background: 'rgba(200, 170, 110, 0.18)',
            border: '1px solid rgba(200, 170, 110, 0.55)',
            color: '#f5dfa4',
            flexShrink: 0,
            marginRight: 4,
          }}
        >
          Year {room.seasonYear}
        </div>
        {CALENDAR_STAGES.map((stage, idx) => {
          const isCompleted = idx < currentCalIdx;
          const isCurrent = idx === currentCalIdx;
          return (
            <React.Fragment key={stage.id}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '5px 12px',
                  borderRadius: 999,
                  whiteSpace: 'nowrap',
                  fontSize: 12,
                  fontWeight: isCurrent ? 800 : 600,
                  background: isCurrent
                    ? stageMeta.isGoldTheme
                      ? 'rgba(250, 204, 21, 0.2)'
                      : 'rgba(10, 200, 185, 0.2)'
                    : isCompleted
                      ? 'rgba(34, 197, 94, 0.12)'
                      : 'transparent',
                  border: isCurrent
                    ? `1px solid ${stageMeta.isGoldTheme ? '#facc15' : '#0ac8b9'}`
                    : isCompleted
                      ? '1px solid rgba(34, 197, 94, 0.35)'
                      : '1px solid rgba(148, 163, 184, 0.15)',
                  color: isCurrent
                    ? stageMeta.isGoldTheme
                      ? '#fef08a'
                      : '#5eead4'
                    : isCompleted
                      ? '#86efac'
                      : '#64748b',
                }}
              >
                <span>{isCompleted ? '✓' : `${idx + 1}.`}</span>
                <span>{stage.label}</span>
              </div>
              {idx < CALENDAR_STAGES.length - 1 && (
                <ChevronRight size={14} color="#475569" style={{ flexShrink: 0 }} />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Active Patch Meta Banner */}
      {room.activeMeta && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 16px',
            marginBottom: 16,
            borderRadius: 10,
            background:
              'linear-gradient(90deg, rgba(168, 85, 247, 0.14) 0%, rgba(10, 200, 185, 0.1) 55%, rgba(8, 15, 28, 0.92) 100%)',
            border: '1px solid rgba(168, 85, 247, 0.42)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: 12,
                fontWeight: 800,
                color: '#e9d5ff',
                letterSpacing: '0.04em',
              }}
            >
              ⚡ Patch {room.activeMeta.patch} · {room.activeMeta.name}
            </span>
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                padding: '2px 9px',
                borderRadius: 999,
                background: 'rgba(10, 200, 185, 0.16)',
                border: '1px solid rgba(10, 200, 185, 0.48)',
                color: '#5eead4',
                letterSpacing: '0.05em',
              }}
            >
              Featured: {room.activeMeta.featuredRoles.join(', ')}
            </span>
          </div>
          {room.activeMeta.description && (
            <span style={{ fontSize: 11, color: '#cbd5e1' }}>
              {room.activeMeta.description}
            </span>
          )}
        </div>
      )}

      {/* Stage Action Toolbar */}
      <div
        className="hex-card"
        style={{
          ...cardStyle,
          padding: '16px 22px',
          marginBottom: 22,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          borderColor: stageMeta.isGoldTheme
            ? 'rgba(250, 204, 21, 0.6)'
            : 'rgba(200, 170, 110, 0.45)',
          background: stageMeta.isGoldTheme
            ? 'linear-gradient(90deg, rgba(16, 27, 46, 0.96) 0%, rgba(250, 204, 21, 0.14) 55%, rgba(16, 27, 46, 0.96) 100%)'
            : 'linear-gradient(90deg, rgba(16, 27, 46, 0.96) 0%, rgba(10, 200, 185, 0.12) 55%, rgba(16, 27, 46, 0.96) 100%)',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {stageMeta.isGoldTheme ? (
              <Trophy size={20} color="#facc15" />
            ) : room.phase === 'MSI' ? (
              <Globe size={20} color="#0ac8b9" />
            ) : (
              <Swords size={20} color="#c8aa6e" />
            )}
            <h1
              style={{
                margin: 0,
                fontFamily: "'Cinzel', serif",
                fontSize: 'clamp(17px, 2.2vw, 23px)',
                fontWeight: 800,
                letterSpacing: '0.07em',
                color: stageMeta.isGoldTheme ? '#fef08a' : '#f0e6d2',
              }}
            >
              {stageMeta.title}
            </h1>
          </div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>{stageMeta.subtitle}</div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {(room.phase === 'MSI' || room.phase === 'WORLDS_GROUPS') && room.powerRankings && (
            <button
              type="button"
              onClick={() => setRankingsOpen(true)}
              style={{
                padding: '9px 15px',
                borderRadius: 999,
                border: '1px solid rgba(168, 85, 247, 0.6)',
                background:
                  'linear-gradient(135deg, rgba(168, 85, 247, 0.22) 0%, rgba(250, 204, 21, 0.14) 100%)',
                color: '#f3e8ff',
                fontWeight: 800,
                fontSize: 12,
                letterSpacing: '0.04em',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: '0 0 18px rgba(168, 85, 247, 0.2)',
              }}
            >
              📊 Global Power Rankings
              {room.powerRankings.groupOfDeath
                ? ` · Group ${room.powerRankings.groupOfDeath} of Death`
                : ''}
            </button>
          )}
          {myTeam &&
            (room.phase === 'SPRING_REGULAR' ||
              room.phase === 'SPRING_PLAYOFFS' ||
              room.phase === 'SUMMER_REGULAR' ||
              room.phase === 'SUMMER_PLAYOFFS') && (
              <button
                type="button"
                onClick={() => setMediaOpen(true)}
                style={{
                  padding: '9px 14px',
                  borderRadius: 8,
                  border: '1px solid rgba(250, 204, 21, 0.55)',
                  background:
                    'linear-gradient(135deg, rgba(250, 204, 21, 0.16) 0%, rgba(10, 200, 185, 0.14) 100%)',
                  color: '#fef08a',
                  fontWeight: 800,
                  fontSize: 12,
                  letterSpacing: '0.04em',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                🎙️ Media &amp; Bets
                {(myTeam.activePropBet?.status === 'ACTIVE' ||
                  myTeam.activeBounty?.status === 'ACTIVE' ||
                  !myTeam.pressConference?.usedThisSplit) && (
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: '#34d399',
                      display: 'inline-block',
                    }}
                  />
                )}
              </button>
            )}
          {stageMeta.canAdvance ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleAdvance}
              style={{
                padding: '11px 22px',
                borderRadius: 8,
                border: '1.5px solid #fef08a',
                background: 'linear-gradient(135deg, #facc15 0%, #c8aa6e 60%, #9b7939 100%)',
                color: '#09111f',
                fontWeight: 900,
                fontSize: 13,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 0 26px rgba(250, 204, 21, 0.38)',
              }}
            >
              <Sparkles size={16} />
              {stageMeta.advanceLabel}
            </button>
          ) : room.phase === 'WORLDS_KNOCKOUT' &&
            Boolean(
              room.worlds &&
                room.humanTeamIds.some((hid) => room.worlds!.participantIds.includes(hid))
            ) ? (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '9px 16px',
                borderRadius: 999,
                border: '1px solid rgba(250, 204, 21, 0.58)',
                background: 'rgba(250, 204, 21, 0.14)',
                color: '#fef08a',
                fontWeight: 800,
                fontSize: 12,
                letterSpacing: '0.04em',
              }}
            >
              🏆 Play each Worlds Knockout Bo5 individually
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleSimRound}
                style={{
                  padding: '10px 18px',
                  borderRadius: 8,
                  border: '1px solid #38bdf8',
                  background: 'linear-gradient(135deg, #0ac8b9 0%, #0284c7 100%)',
                  color: '#04121e',
                  fontWeight: 800,
                  fontSize: 13,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  cursor: busy ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <Play size={15} />
                {stageMeta.simRoundLabel}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleSimToEnd}
                style={{
                  padding: '10px 16px',
                  borderRadius: 8,
                  border: '1px solid rgba(200, 170, 110, 0.5)',
                  background: 'rgba(200, 170, 110, 0.14)',
                  color: '#f5dfa4',
                  fontWeight: 700,
                  fontSize: 13,
                  letterSpacing: '0.05em',
                  cursor: busy ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <FastForward size={15} />
                {stageMeta.simEndLabel}
              </button>
            </>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TIER 1 / TIER 2 ACADEMY SWITCHER BAR (Franchise Manager)          */}
      {/* ================================================================= */}
      {(hasAcademyLeague || hasAmateurLeague) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 16,
            padding: '10px 14px',
            borderRadius: 10,
            background: 'rgba(8, 15, 28, 0.88)',
            border: '1px solid rgba(200, 170, 110, 0.28)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {([1, 2, 3] as const)
              .filter((t) => (t === 2 ? hasAcademyLeague : t === 3 ? hasAmateurLeague : true))
              .map((tier) => {
                const active = effectiveTier === tier;
                const isMyTier = (myTeam?.leagueTier ?? 1) === tier;
                const label =
                  tier === 1
                    ? `Tier 1 · ${league}`
                    : tier === 2
                      ? `Tier 2 · ${activeSplit!.academy!.leagueName}`
                      : `Tier 3 · ${activeSplit!.amateur!.leagueName}`;
                const accent = tier === 1 ? '#c8aa6e' : tier === 2 ? '#0ac8b9' : '#a855f7';
                const textCol = tier === 1 ? '#f5dfa4' : tier === 2 ? '#5eead4' : '#d8b4fe';
                return (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setViewingTier(tier)}
                    style={{
                      padding: '7px 14px',
                      borderRadius: 8,
                      border: active
                        ? `1.5px solid ${accent}`
                        : '1px solid rgba(148, 163, 184, 0.22)',
                      background: active ? `${accent}2c` : 'rgba(6, 12, 24, 0.6)',
                      color: active ? textCol : '#94a3b8',
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <span>{label}</span>
                    {isMyTier && (
                      <span
                        style={{
                          fontSize: 9,
                          fontWeight: 900,
                          padding: '1px 5px',
                          borderRadius: 4,
                          background: accent,
                          color: '#04121e',
                        }}
                      >
                        YOUR LEAGUE
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
          <span style={{ fontSize: 11, color: '#94a3b8' }}>
            3-Tier Pyramid: Amateur → Academy → {league} (#1 auto-promotes, #2–#4 fight in Gauntlet)
          </span>
        </div>
      )}

      {/* ================================================================= */}
      {/* TACTICAL GAMEPLAN PREP BAR (Rock-Paper-Scissors Matchup Edge)     */}
      {/* ================================================================= */}
      {myTeam && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 16,
            padding: '10px 14px',
            borderRadius: 10,
            background: 'rgba(8, 15, 28, 0.86)',
            border: '1px solid rgba(10, 200, 185, 0.28)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 900,
                letterSpacing: '0.1em',
                color: '#c8aa6e',
                marginRight: 4,
              }}
            >
              GAMEPLAN:
            </span>
            {ALL_PLAYSTYLES.map((styleId: TeamPlaystyle) => {
              const meta = TEAM_PLAYSTYLES[styleId];
              const isSelected = (myTeam.playstyle ?? 'OBJECTIVE_CONTROL') === styleId;
              return (
                <button
                  key={styleId}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void onAction('team:setPlaystyle', {
                      code: room.code,
                      playerId,
                      playstyle: styleId,
                    })
                  }
                  title={meta.description}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 8,
                    border: isSelected
                      ? `1.5px solid ${meta.color}`
                      : '1px solid rgba(148, 163, 184, 0.22)',
                    background: isSelected ? `${meta.color}24` : 'rgba(6, 12, 24, 0.58)',
                    color: isSelected ? '#f8fafc' : '#94a3b8',
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: busy ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <span>{meta.emoji}</span>
                  <span>{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>
          <span style={{ fontSize: 11, color: '#94a3b8' }}>
            {(() => {
              const cur = TEAM_PLAYSTYLES[myTeam.playstyle ?? 'OBJECTIVE_CONTROL'];
              return `Counters ${TEAM_PLAYSTYLES[cur.beats].shortLabel} (+0.9 OVR) · Weak vs ${TEAM_PLAYSTYLES[cur.losesTo].shortLabel}`;
            })()}
          </span>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 1: REGULAR SEASON (SPRING_REGULAR / SUMMER_REGULAR)          */}
      {/* ================================================================= */}
      {(room.phase === 'SPRING_REGULAR' || room.phase === 'SUMMER_REGULAR') && activeSplit && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(320px, 1.05fr) minmax(0, 1.25fr)',
            gap: 22,
            alignItems: 'start',
          }}
        >
          {/* Left: 8-Team League Standings */}
          <div className="hex-card" style={{ ...cardStyle, padding: 18 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontFamily: "'Cinzel', serif",
                  fontSize: 16,
                  color: '#f0e6d2',
                  letterSpacing: '0.06em',
                }}
              >
                {displayedLeagueTitle} STANDINGS
              </h2>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>Click any team to inspect roster</span>
            </div>

            {renderStandingsTable(
              displayedStandings,
              6,
              effectiveTier === 2
                ? 'TOP 6 QUALIFY FOR PROMOTION PLAYOFFS (TOP 2 → TIER 1)'
                : 'TOP 6 QUALIFY FOR PLAYOFFS (#1–#2 BYE)',
              false
            )}
          </div>

          {/* Right: Round Tabs & Matchups */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {displayedSchedule.map((roundMatches, idx) => {
                const isSelected = idx === selectedRoundIdx;
                const roundDone = roundMatches.every((m) => m.status === 'COMPLETED');
                return (
                  <button
                    key={`round-${idx}`}
                    type="button"
                    onClick={() => setSelectedRoundIdx(idx)}
                    style={{
                      padding: '7px 13px',
                      borderRadius: 8,
                      border: isSelected
                        ? '1px solid #0ac8b9'
                        : roundDone
                          ? '1px solid rgba(34, 197, 94, 0.35)'
                          : '1px solid rgba(200, 170, 110, 0.25)',
                      background: isSelected
                        ? 'rgba(10, 200, 185, 0.2)'
                        : 'rgba(11, 20, 36, 0.85)',
                      color: isSelected ? '#5eead4' : roundDone ? '#86efac' : '#cbd5e1',
                      fontWeight: 800,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    R{idx + 1} {roundDone ? '✓' : ''}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(displayedSchedule[selectedRoundIdx] ?? []).map((match) => renderMatchCard(match))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: DOMESTIC PLAYOFFS (SPRING_PLAYOFFS / SUMMER_PLAYOFFS)     */}
      {/* ================================================================= */}
      {(room.phase === 'SPRING_PLAYOFFS' || room.phase === 'SUMMER_PLAYOFFS') && activeSplit && displayedPlayoffs && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {/* Champion & Qualification Banner */}
          {displayedPlayoffs.championId && room.teams[displayedPlayoffs.championId] && (
            <div
              className="hex-card"
              style={{
                ...cardStyle,
                padding: '18px 24px',
                borderColor: '#facc15',
                background:
                  'linear-gradient(90deg, rgba(250, 204, 21, 0.16) 0%, rgba(16, 27, 46, 0.96) 60%)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <Trophy size={32} color="#facc15" />
                <TeamBadge
                  logo={room.teams[displayedPlayoffs.championId].logo}
                  tag={room.teams[displayedPlayoffs.championId].tag}
                  teamName={room.teams[displayedPlayoffs.championId].name}
                  useOfficialLogo={!room.teams[displayedPlayoffs.championId].isHuman}
                  size={48}
                />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#facc15', letterSpacing: '0.14em' }}>
                    {displayedLeagueTitle} {activeSplit.name} CHAMPION
                  </div>
                  <div style={{ fontFamily: "'Cinzel', serif", fontSize: 22, fontWeight: 800, color: '#f0e6d2' }}>
                    {room.teams[displayedPlayoffs.championId].name}
                  </div>
                </div>
              </div>

              {displayedPlayoffs.qualifiedIds.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#5eead4' }}>
                    {effectiveTier === 2
                      ? activeSplit.name === 'SPRING'
                        ? 'SPRING ACADEMY FINALISTS:'
                        : `AUTO-PROMOTED (#1) & GAUNTLET (#2):`
                      : activeSplit.name === 'SPRING'
                        ? 'MSI QUALIFIED:'
                        : 'WORLDS QUALIFIED:'}
                  </span>
                  {displayedPlayoffs.qualifiedIds.map((qid) => {
                    const qt = room.teams[qid];
                    if (!qt) return null;
                    return (
                      <span
                        key={qid}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 10px',
                          borderRadius: 999,
                          background: 'rgba(10, 200, 185, 0.15)',
                          border: '1px solid rgba(10, 200, 185, 0.45)',
                          color: '#f0e6d2',
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        <TeamBadge
                          logo={qt.logo}
                          tag={qt.tag}
                          teamName={qt.name}
                          useOfficialLogo={!qt.isHuman}
                          size={18}
                        />
                        {qt.tag}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Double-Elimination Winners & Losers Bracket (Bo5) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* UPPER / WINNERS BRACKET */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                  fontFamily: "'Cinzel', serif",
                  fontSize: 13,
                  fontWeight: 800,
                  color: '#5eead4',
                  letterSpacing: '0.12em',
                }}
              >
                <span>WINNERS BRACKET (Bo5)</span>
                <span style={{ fontSize: 11, fontFamily: 'Inter, sans-serif', color: '#94a3b8', fontWeight: 500 }}>
                  #1 & #2 get a Round 1 Bye · Losers drop to the Lower Bracket
                </span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: 18,
                  alignItems: 'center',
                }}
              >
                {(displayedPlayoffs.upperQf1 || displayedPlayoffs.upperQf2) && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#c8aa6e', letterSpacing: '0.08em' }}>
                      UPPER QUARTERFINALS
                    </div>
                    {renderBracketCard(displayedPlayoffs.upperQf1 ?? null, 'UPPER QF 1 (#3 vs #6)')}
                    {renderBracketCard(displayedPlayoffs.upperQf2 ?? null, 'UPPER QF 2 (#4 vs #5)')}
                  </div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#c8aa6e', letterSpacing: '0.08em' }}>
                    UPPER SEMIFINALS
                  </div>
                  {renderBracketCard(displayedPlayoffs.semifinal1, 'UPPER SF 1 (#1 vs QF2 W)')}
                  {renderBracketCard(displayedPlayoffs.semifinal2, 'UPPER SF 2 (#2 vs QF1 W)')}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#5eead4', letterSpacing: '0.08em' }}>
                    UPPER FINALS
                  </div>
                  {renderBracketCard(displayedPlayoffs.upperFinals ?? null, 'UPPER BRACKET FINALS')}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div
                    style={{
                      fontFamily: "'Cinzel', serif",
                      fontSize: 12,
                      fontWeight: 800,
                      color: '#facc15',
                      letterSpacing: '0.1em',
                    }}
                  >
                    GRAND FINALS (Bo5)
                  </div>
                  {renderBracketCard(
                    displayedPlayoffs.finals,
                    `${displayedLeagueTitle} ${activeSplit.name} GRAND FINALS`,
                    true
                  )}
                </div>
              </div>
            </div>

            {/* LOWER / LOSERS BRACKET */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                paddingTop: 16,
                borderTop: '1px solid rgba(200, 170, 110, 0.2)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                  fontFamily: "'Cinzel', serif",
                  fontSize: 13,
                  fontWeight: 800,
                  color: '#f87171',
                  letterSpacing: '0.12em',
                }}
              >
                <span>LOSERS BRACKET — ELIMINATION (Bo5)</span>
                <span style={{ fontSize: 11, fontFamily: 'Inter, sans-serif', color: '#94a3b8', fontWeight: 500 }}>
                  Win or go home · Winner advances to Grand Finals
                </span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: 18,
                  alignItems: 'center',
                }}
              >
                {(displayedPlayoffs.upperQf1 || displayedPlayoffs.lowerRound1A) ? (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      {renderBracketCard(
                        displayedPlayoffs.lowerRound1A ?? null,
                        'LOWER ROUND 1A (ELIMINATION)'
                      )}
                      {renderBracketCard(
                        displayedPlayoffs.lowerRound1B ?? null,
                        'LOWER ROUND 1B (ELIMINATION)'
                      )}
                    </div>
                    {renderBracketCard(
                      displayedPlayoffs.lowerRound2 ?? null,
                      'LOWER ROUND 2 (ELIMINATION)'
                    )}
                    {renderBracketCard(
                      displayedPlayoffs.lowerFinals ?? null,
                      'LOWER BRACKET FINALS (ELIMINATION)'
                    )}
                  </>
                ) : (
                  <>
                    {renderBracketCard(
                      displayedPlayoffs.lowerRound1 ?? null,
                      'LOWER ROUND 1 (ELIMINATION)'
                    )}
                    {renderBracketCard(
                      displayedPlayoffs.lowerFinals ?? null,
                      'LOWER BRACKET FINALS (ELIMINATION)'
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 3: MSI (8-TEAM INTERNATIONAL Bo5 BRACKET)                    */}
      {/* ================================================================= */}
      {room.phase === 'MSI' && room.msi && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {room.msi.championId && room.teams[room.msi.championId] && (
            <div
              className="hex-card"
              style={{
                ...cardStyle,
                padding: '18px 24px',
                borderColor: '#0ac8b9',
                background:
                  'linear-gradient(90deg, rgba(10, 200, 185, 0.18) 0%, rgba(16, 27, 46, 0.96) 65%)',
                display: 'flex',
                alignItems: 'center',
                gap: 16,
              }}
            >
              <Trophy size={32} color="#5eead4" />
              <TeamBadge
                logo={room.teams[room.msi.championId].logo}
                tag={room.teams[room.msi.championId].tag}
                teamName={room.teams[room.msi.championId].name}
                useOfficialLogo={!room.teams[room.msi.championId].isHuman}
                size={48}
              />
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#5eead4', letterSpacing: '0.14em' }}>
                  MID-SEASON INVITATIONAL CHAMPION
                </div>
                <div style={{ fontFamily: "'Cinzel', serif", fontSize: 22, fontWeight: 800, color: '#f0e6d2' }}>
                  {room.teams[room.msi.championId].name} ({room.teams[room.msi.championId].region})
                </div>
              </div>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: 22,
              alignItems: 'center',
            }}
          >
            {/* Quarterfinals */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontFamily: "'Cinzel', serif", fontSize: 13, fontWeight: 700, color: '#0ac8b9', letterSpacing: '0.1em' }}>
                QUARTERFINALS (Bo5)
              </div>
              {[0, 1, 2, 3].map((i) => (
                <React.Fragment key={`msi-qf-${i}`}>
                  {renderBracketCard(room.msi!.quarterfinals[i] ?? null, `MSI QF ${i + 1}`, false, true)}
                </React.Fragment>
              ))}
            </div>

            {/* Semifinals */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div style={{ fontFamily: "'Cinzel', serif", fontSize: 13, fontWeight: 700, color: '#c8aa6e', letterSpacing: '0.1em' }}>
                SEMIFINALS (Bo5)
              </div>
              {[0, 1].map((i) => (
                <React.Fragment key={`msi-sf-${i}`}>
                  {renderBracketCard(room.msi!.semifinals[i] ?? null, `MSI SEMIFINAL ${i + 1}`, false, true)}
                </React.Fragment>
              ))}
            </div>

            {/* Finals */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontFamily: "'Cinzel', serif", fontSize: 13, fontWeight: 700, color: '#facc15', letterSpacing: '0.1em' }}>
                MSI GRAND FINALS (Bo5)
              </div>
              {renderBracketCard(room.msi.finals, 'MSI GRAND FINALS', true, true)}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 4: WORLDS GROUPS (2x2 GRID OF GROUPS A, B, C, D)             */}
      {/* ================================================================= */}
      {room.phase === 'WORLDS_GROUPS' && room.worlds && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
            gap: 20,
          }}
        >
          {room.worlds.groups.map((group) => (
            <div
              key={group.name}
              className="hex-card"
              style={{
                ...cardStyle,
                padding: 18,
                borderColor: 'rgba(250, 204, 21, 0.36)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 12,
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontFamily: "'Cinzel', serif",
                    fontSize: 18,
                    color: '#facc15',
                    letterSpacing: '0.08em',
                  }}
                >
                  GROUP {group.name}
                </h2>
                <span style={{ fontSize: 11, color: '#4ade80', fontWeight: 700 }}>
                  Top 2 Advance to Knockouts
                </span>
              </div>

              {renderStandingsTable(group.standings, 2, 'TOP 2 ADVANCE TO KNOCKOUTS', true)}

              <div style={{ marginTop: 14 }}>
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: '0.12em',
                    color: '#94a3b8',
                    marginBottom: 8,
                  }}
                >
                  GROUP {group.name} MATCHES (Bo1)
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {group.matches.map((m) => renderMatchCard(m, true))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ================================================================= */}
      {/* PROMOTION GAUNTLETS (Tier 3 Amateur -> Tier 2 & Tier 2 -> Tier 1) */}
      {/* ================================================================= */}
      {(room.phase === 'WORLDS_GROUPS' || room.phase === 'WORLDS_KNOCKOUT') &&
        [
          room.worlds?.amateurGauntlet
            ? {
                key: 'amateur',
                g: room.worlds.amateurGauntlet,
                targetLabel: `Tier 2 Academy`,
                accent: '#a855f7',
                textCol: '#d8b4fe',
              }
            : null,
          room.worlds?.academyGauntlet
            ? {
                key: 'academy',
                g: room.worlds.academyGauntlet,
                targetLabel: `Tier 1 ${league}`,
                accent: '#0ac8b9',
                textCol: '#5eead4',
              }
            : null,
        ]
          .filter((item): item is NonNullable<typeof item> => Boolean(item))
          .map(({ key, g, targetLabel, accent, textCol }) => {
            const autoTeam = room.teams[g.autoPromotedTeamId];
            const winnerTeam = g.gauntletWinnerId ? room.teams[g.gauntletWinnerId] : null;
            return (
              <div
                key={key}
                className="hex-card"
                style={{
                  ...cardStyle,
                  padding: '18px 22px',
                  borderColor: `${accent}88`,
                  background: `linear-gradient(135deg, ${accent}1f 0%, rgba(12, 22, 39, 0.96) 60%)`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 900,
                        color: textCol,
                        letterSpacing: '0.14em',
                      }}
                    >
                      {g.leagueName.toUpperCase()} · END-OF-SEASON PROMOTION GAUNTLET (Bo5)
                    </div>
                    <div
                      style={{
                        fontFamily: "'Cinzel', serif",
                        fontSize: 18,
                        fontWeight: 800,
                        color: '#f0e6d2',
                        marginTop: 2,
                      }}
                    >
                      Fight for the Final Promotion Spot to {targetLabel}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    {autoTeam && (
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '6px 12px',
                          borderRadius: 999,
                          background: 'rgba(250, 204, 21, 0.14)',
                          border: '1px solid rgba(250, 204, 21, 0.5)',
                          color: '#fef08a',
                          fontSize: 12,
                          fontWeight: 800,
                        }}
                      >
                        <TeamBadge
                          logo={autoTeam.logo}
                          tag={autoTeam.tag}
                          teamName={autoTeam.name}
                          useOfficialLogo={!autoTeam.isHuman}
                          size={18}
                        />
                        <span>#1 AUTO-PROMOTED: {autoTeam.name}</span>
                      </div>
                    )}
                    {winnerTeam && (
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '6px 12px',
                          borderRadius: 999,
                          background: `${accent}2b`,
                          border: `1px solid ${accent}`,
                          color: textCol,
                          fontSize: 12,
                          fontWeight: 800,
                        }}
                      >
                        <TeamBadge
                          logo={winnerTeam.logo}
                          tag={winnerTeam.tag}
                          teamName={winnerTeam.name}
                          useOfficialLogo={!winnerTeam.isHuman}
                          size={18}
                        />
                        <span>GAUNTLET PROMOTED: {winnerTeam.name}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                    gap: 16,
                    alignItems: 'center',
                  }}
                >
                  {renderBracketCard(g.semifinal, 'GAUNTLET SEMIFINAL (#3 vs #4 · Bo5)')}
                  {renderBracketCard(g.final, 'GAUNTLET FINAL (#2 vs SF WINNER · Bo5)', true)}
                </div>
              </div>
            );
          })}

      {/* ================================================================= */}
      {/* VIEW 5: WORLDS KNOCKOUTS (8-TEAM GOLD HEXTECH BRACKET)            */}
      {/* ================================================================= */}
      {room.phase === 'WORLDS_KNOCKOUT' && room.worlds && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {room.worlds.championId && room.teams[room.worlds.championId] && (
            <div
              className="hex-card"
              style={{
                ...cardStyle,
                padding: '22px 26px',
                border: '2px solid #facc15',
                background:
                  'radial-gradient(ellipse at center, rgba(250, 204, 21, 0.22) 0%, rgba(16, 27, 46, 0.97) 68%)',
                boxShadow: '0 0 36px rgba(250, 204, 21, 0.25)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <Trophy size={40} color="#facc15" />
                <TeamBadge
                  logo={room.teams[room.worlds.championId].logo}
                  tag={room.teams[room.worlds.championId].tag}
                  teamName={room.teams[room.worlds.championId].name}
                  useOfficialLogo={!room.teams[room.worlds.championId].isHuman}
                  size={56}
                />
                <div>
                  <div style={{ fontSize: 12, fontWeight: 900, color: '#facc15', letterSpacing: '0.16em' }}>
                    WORLD CHAMPIONS
                  </div>
                  <div style={{ fontFamily: "'Cinzel', serif", fontSize: 26, fontWeight: 900, color: '#fffbeb' }}>
                    {room.teams[room.worlds.championId].name} ({room.teams[room.worlds.championId].region})
                  </div>
                </div>
              </div>

              {room.worlds.worldsMvp && (
                <div
                  style={{
                    padding: '10px 16px',
                    borderRadius: 10,
                    background: 'rgba(6, 13, 24, 0.8)',
                    border: '1px solid rgba(250, 204, 21, 0.5)',
                    fontSize: 13,
                    color: '#fef08a',
                  }}
                >
                  ★ Finals MVP: <strong>{room.worlds.worldsMvp.player.ign}</strong> (
                  {room.worlds.worldsMvp.player.rating} OVR · {room.worlds.worldsMvp.teamName})
                </div>
              )}
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: 22,
              alignItems: 'center',
            }}
          >
            {/* Quarterfinals */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontFamily: "'Cinzel', serif", fontSize: 13, fontWeight: 800, color: '#c8aa6e', letterSpacing: '0.12em' }}>
                QUARTERFINALS (Bo5)
              </div>
              {[0, 1, 2, 3].map((i) => (
                <React.Fragment key={`w-qf-${i}`}>
                  {renderBracketCard(room.worlds!.quarterfinals[i] ?? null, `WORLDS QF ${i + 1}`, true, true)}
                </React.Fragment>
              ))}
            </div>

            {/* Semifinals */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div style={{ fontFamily: "'Cinzel', serif", fontSize: 13, fontWeight: 800, color: '#f5dfa4', letterSpacing: '0.12em' }}>
                SEMIFINALS (Bo5)
              </div>
              {[0, 1].map((i) => (
                <React.Fragment key={`w-sf-${i}`}>
                  {renderBracketCard(room.worlds!.semifinals[i] ?? null, `WORLDS SEMIFINAL ${i + 1}`, true, true)}
                </React.Fragment>
              ))}
            </div>

            {/* Worlds Grand Finals */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontFamily: "'Cinzel', serif", fontSize: 14, fontWeight: 900, color: '#facc15', letterSpacing: '0.14em' }}>
                ★ WORLDS GRAND FINALS (Bo5)
              </div>
              {renderBracketCard(room.worlds.finals, 'WORLDS GRAND FINALS', true, true)}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ROSTER INSPECTOR MODAL                                            */}
      {/* ================================================================= */}
      {inspectTeam && (
        <div
          onClick={() => setInspectTeamId(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 95,
            background: 'rgba(3, 8, 18, 0.8)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            className="hex-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              ...cardStyle,
              width: '100%',
              maxWidth: 860,
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: 24,
              borderColor: 'rgba(200, 170, 110, 0.6)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 18,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <TeamBadge
                  logo={inspectTeam.logo}
                  tag={inspectTeam.tag}
                  teamName={inspectTeam.name}
                  useOfficialLogo={!inspectTeam.isHuman}
                  size={50}
                />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h2
                      style={{
                        margin: 0,
                        fontFamily: "'Cinzel', serif",
                        fontSize: 20,
                        color: '#f0e6d2',
                      }}
                    >
                      {inspectTeam.name} [{inspectTeam.tag}]
                    </h2>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        color: REGION_BADGE_COLORS[inspectTeam.region] ?? '#cbd5e1',
                        background: 'rgba(148, 163, 184, 0.14)',
                        padding: '2px 8px',
                        borderRadius: 4,
                      }}
                    >
                      {inspectTeam.region}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                    <span style={{ fontSize: 12, color: '#94a3b8' }}>
                      {inspectTeam.isHuman ? `Manager: ${inspectTeam.ownerName || 'Human'}` : 'AI Roster'}
                    </span>
                    {inspectTeam.isHuman && (
                      <>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: 'rgba(16, 185, 129, 0.15)',
                            border: '1px solid rgba(52, 211, 153, 0.45)',
                            color: '#6ee7b7',
                          }}
                        >
                          Org Budget: ${inspectTeam.budget.toFixed(1)}M
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: 'rgba(56, 189, 248, 0.14)',
                            border: '1px solid rgba(56, 189, 248, 0.42)',
                            color: '#bae6fd',
                          }}
                        >
                          Bench: {inspectTeam.bench.length} / 2
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectTeamId(null)}
                style={{
                  background: 'rgba(148, 163, 184, 0.14)',
                  border: '1px solid rgba(148, 163, 184, 0.3)',
                  borderRadius: 8,
                  padding: 7,
                  color: '#cbd5e1',
                  cursor: 'pointer',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Head Coach & Season Sponsor Strip */}
            {(inspectTeam.coach || inspectTeam.sponsor) && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                {inspectTeam.coach && (
                  <div
                    style={{
                      flex: '1 1 240px',
                      padding: '8px 12px',
                      borderRadius: 8,
                      background: 'rgba(10, 200, 185, 0.08)',
                      border: `1px solid ${inspectTeam.coach.accentColor || 'rgba(10, 200, 185, 0.4)'}66`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', letterSpacing: '0.08em' }}>
                        HEAD COACH
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: '#f0e6d2' }}>
                        {inspectTeam.coach.name}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: 999,
                        background: 'rgba(10, 200, 185, 0.14)',
                        border: '1px solid rgba(10, 200, 185, 0.4)',
                        color: '#5eead4',
                      }}
                    >
                      {inspectTeam.coach.perkLabel}
                    </span>
                  </div>
                )}

                {inspectTeam.sponsor && (
                  <div
                    style={{
                      flex: '1 1 240px',
                      padding: '8px 12px',
                      borderRadius: 8,
                      background: 'rgba(200, 170, 110, 0.08)',
                      border: '1px solid rgba(200, 170, 110, 0.35)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', letterSpacing: '0.08em' }}>
                        SEASON SPONSOR
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: '#f5dfa4' }}>
                        {inspectTeam.sponsor.name}
                      </div>
                      <div style={{ fontSize: 10, color: '#94a3b8' }}>
                        {inspectTeam.sponsor.goalLabel} (+${inspectTeam.sponsor.payoutM}M)
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 900,
                        letterSpacing: '0.08em',
                        padding: '3px 8px',
                        borderRadius: 999,
                        background:
                          inspectTeam.sponsor.status === 'PAID'
                            ? 'rgba(16, 185, 129, 0.2)'
                            : inspectTeam.sponsor.status === 'FAILED'
                              ? 'rgba(239, 68, 68, 0.2)'
                              : 'rgba(250, 204, 21, 0.16)',
                        border:
                          inspectTeam.sponsor.status === 'PAID'
                            ? '1px solid rgba(52, 211, 153, 0.55)'
                            : inspectTeam.sponsor.status === 'FAILED'
                              ? '1px solid rgba(248, 113, 113, 0.55)'
                              : '1px solid rgba(250, 204, 21, 0.5)',
                        color:
                          inspectTeam.sponsor.status === 'PAID'
                            ? '#6ee7b7'
                            : inspectTeam.sponsor.status === 'FAILED'
                              ? '#fca5a5'
                              : '#fef08a',
                      }}
                    >
                      {inspectTeam.sponsor.status}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Complete Rating Breakdown Bar */}
            {(() => {
              const inspectFormBonus = getFormBonus(inspectTeam);
              const inspectFormNotes = getFormNotes(inspectTeam);
              const inspectCohesionBonus = getCohesionBonus(inspectTeam);
              const inspectCohesionNotes = getCohesionNotes(inspectTeam);
              const hasAnyPills =
                inspectTeam.rating.synergyNotes.length > 0 ||
                inspectFormBonus > 0 ||
                inspectFormNotes.length > 0 ||
                inspectCohesionBonus > 0 ||
                inspectCohesionNotes.length > 0;

              return (
                <>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                      gap: 10,
                      marginBottom: 14,
                    }}
                  >
                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'rgba(6, 13, 24, 0.78)',
                        border: '1px solid rgba(148, 163, 184, 0.22)',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8' }}>BASE AVG</div>
                      <div
                        style={{
                          fontFamily: "'Bebas Neue', sans-serif",
                          fontSize: 24,
                          lineHeight: 1.1,
                          color: '#f0e6d2',
                        }}
                      >
                        {inspectTeam.rating.baseAvg.toFixed(1)}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'rgba(6, 13, 24, 0.78)',
                        border: '1px solid rgba(10, 200, 185, 0.35)',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: 10, fontWeight: 700, color: '#5eead4' }}>SYNERGY</div>
                      <div
                        style={{
                          fontFamily: "'Bebas Neue', sans-serif",
                          fontSize: 24,
                          lineHeight: 1.1,
                          color: inspectTeam.rating.synergyBonus > 0 ? '#0ac8b9' : '#64748b',
                        }}
                      >
                        +{inspectTeam.rating.synergyBonus.toFixed(1)}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'rgba(6, 13, 24, 0.78)',
                        border:
                          inspectFormBonus > 0
                            ? '1px solid rgba(251, 146, 60, 0.5)'
                            : '1px solid rgba(148, 163, 184, 0.18)',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          color: inspectFormBonus > 0 ? '#fdba74' : '#94a3b8',
                        }}
                      >
                        🔥 FORM
                      </div>
                      <div
                        style={{
                          fontFamily: "'Bebas Neue', sans-serif",
                          fontSize: 24,
                          lineHeight: 1.1,
                          color: inspectFormBonus > 0 ? '#fb923c' : '#64748b',
                        }}
                      >
                        +{inspectFormBonus.toFixed(1)}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'rgba(6, 13, 24, 0.78)',
                        border:
                          inspectCohesionBonus > 0
                            ? '1px solid rgba(56, 189, 248, 0.48)'
                            : '1px solid rgba(148, 163, 184, 0.18)',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          color: inspectCohesionBonus > 0 ? '#bae6fd' : '#94a3b8',
                        }}
                      >
                        🛡️ COHESION
                      </div>
                      <div
                        style={{
                          fontFamily: "'Bebas Neue', sans-serif",
                          fontSize: 24,
                          lineHeight: 1.1,
                          color: inspectCohesionBonus > 0 ? '#38bdf8' : '#64748b',
                        }}
                      >
                        +{inspectCohesionBonus.toFixed(1)}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'rgba(250, 204, 21, 0.1)',
                        border: '1px solid rgba(250, 204, 21, 0.5)',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: 10, fontWeight: 700, color: '#fef08a' }}>TOTAL OVR</div>
                      <div
                        style={{
                          fontFamily: "'Bebas Neue', sans-serif",
                          fontSize: 26,
                          lineHeight: 1.05,
                          color: '#facc15',
                        }}
                      >
                        {inspectTeam.rating.totalOvr}
                      </div>
                    </div>
                  </div>

                  {hasAnyPills && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
                      {inspectTeam.rating.synergyNotes.map((note, idx) => (
                        <span
                          key={`syn-${note}-${idx}`}
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: 999,
                            background: 'rgba(10, 200, 185, 0.14)',
                            border: '1px solid rgba(10, 200, 185, 0.38)',
                            color: '#5eead4',
                          }}
                        >
                          ✦ {note}
                        </span>
                      ))}
                      {(inspectFormNotes.length > 0
                        ? inspectFormNotes
                        : inspectFormBonus > 0
                          ? [`In Form (+${inspectFormBonus.toFixed(1)} OVR)`]
                          : []
                      ).map((note, idx) => (
                        <span
                          key={`form-${note}-${idx}`}
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: 999,
                            background: 'rgba(251, 146, 60, 0.16)',
                            border: '1px solid rgba(251, 146, 60, 0.48)',
                            color: '#fdba74',
                          }}
                        >
                          🔥 {note}
                        </span>
                      ))}
                      {(inspectCohesionNotes.length > 0
                        ? inspectCohesionNotes
                        : inspectCohesionBonus > 0
                          ? [`Roster Cohesion (+${inspectCohesionBonus.toFixed(1)} OVR)`]
                          : []
                      ).map((note, idx) => (
                        <span
                          key={`coh-${note}-${idx}`}
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: 999,
                            background: 'rgba(56, 189, 248, 0.14)',
                            border: '1px solid rgba(200, 170, 110, 0.48)',
                            color: '#bae6fd',
                          }}
                        >
                          🛡️ {note}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
                gap: 18,
                alignItems: 'start',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {ROLES.map((role) => {
                  const p = inspectTeam.roster[role];
                  if (!p) return null;
                  return <PlayerCard key={p.id} player={p} compact />;
                })}

                {inspectTeam.isHuman && (
                  <div
                    style={{
                      marginTop: 8,
                      paddingTop: 10,
                      borderTop: '1px solid rgba(200, 170, 110, 0.22)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 8,
                        fontSize: 11,
                        fontWeight: 800,
                        letterSpacing: '0.1em',
                        color: '#bae6fd',
                      }}
                    >
                      <span>BENCH ({inspectTeam.bench.length} / 2)</span>
                      <span style={{ color: '#6ee7b7' }}>
                        Budget: ${inspectTeam.budget.toFixed(1)}M
                      </span>
                    </div>
                    {inspectTeam.bench.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {inspectTeam.bench.map((bp) => (
                          <PlayerCard key={bp.id} player={bp} compact subtitle="Bench Reserve" />
                        ))}
                      </div>
                    ) : (
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: 8,
                          background: 'rgba(6, 13, 24, 0.65)',
                          border: '1px dashed rgba(148, 163, 184, 0.25)',
                          fontSize: 12,
                          color: '#64748b',
                          textAlign: 'center',
                        }}
                      >
                        No players currently on bench
                      </div>
                    )}
                  </div>
                )}
              </div>

              <RiftMinimap allyTeam={inspectTeam} />
            </div>
          </div>
        </div>
      )}

      {/* GLOBAL POWER RANKINGS MODAL */}
      {rankingsOpen && room.powerRankings && (
        <PowerRankingsModal room={room} onClose={() => setRankingsOpen(false)} />
      )}
      {mediaOpen && myTeam && (
        <MediaBettingModal
          room={room}
          myTeam={myTeam}
          playerId={playerId}
          busy={busy}
          onAction={onAction}
          onClose={() => setMediaOpen(false)}
        />
      )}
    </div>
  );
};
