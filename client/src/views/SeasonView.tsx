import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Check,
  ChevronRight,
  ChevronUp,
  FastForward,
  Flame,
  Globe,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Tv,
  X,
  Zap,
} from 'lucide-react';
import {
  CompetitorTeam,
  GamePhase,
  LeagueStandingRow,
  MatchSeries,
  ROLES,
  RoomState,
  SplitState,
} from '@shared/types';
import { TeamBadge } from '../components/TeamBadge';
import { PlayerCard } from '../components/PlayerCard';
import { RiftMinimap } from '../components/RiftMinimap';
import { PowerRankingsModal } from '../components/PowerRankingsModal';

interface SeasonViewProps {
  room: RoomState;
  playerId: string;
  myTeam: CompetitorTeam | null;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
  onReplayMatch: (matchId: string) => void;
}

const FONT_DISPLAY = "'Barlow Condensed', system-ui, sans-serif";
const FONT_BODY = "'Plus Jakarta Sans', system-ui, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";

const panelStyle: React.CSSProperties = {
  background: '#111824',
  border: '1px solid #1E2A3B',
  borderRadius: 10,
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 8px 24px rgba(0, 0, 0, 0.32)',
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
  LEC: '#22C58B',
  LCK: '#4595FF',
  LPL: '#FF6B70',
  LCS: '#E5B95C',
  PCS: '#C084FC',
  VCS: '#FB923C',
  WILDCARD: '#97A9C2',
};

function getCalendarIndex(phase: GamePhase): number {
  const idx = CALENDAR_STAGES.findIndex((s) => s.phases.includes(phase));
  return idx === -1 ? 0 : idx;
}

function formatStreak(streak: number): { text: string; color: string } {
  if (streak > 0) return { text: `W${streak}`, color: '#22C58B' };
  if (streak < 0) return { text: `L${Math.abs(streak)}`, color: '#E5484D' };
  return { text: '—', color: '#7689A3' };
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

  const activeSplit: SplitState | null =
    room.phase === 'SPRING_REGULAR' || room.phase === 'SPRING_PLAYOFFS'
      ? room.spring
      : room.phase === 'SUMMER_REGULAR' || room.phase === 'SUMMER_PLAYOFFS'
        ? room.summer
        : null;

  // Scroll to top when phase changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [room.phase]);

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
          split && split.schedule.flat().every((m) => m.status === 'COMPLETED')
        );
        const curRound = split ? Math.min(split.currentRound, split.totalRounds) : 1;
        return {
          title: `${league} Spring Split`,
          badge: `Round ${curRound} / ${split?.totalRounds ?? 7}`,
          subtitle: 'Single Round Robin (Bo1) — Top 4 teams qualify for Spring Playoffs',
          canAdvance: allDone,
          advanceLabel: 'Advance to Spring Playoffs',
          simRoundLabel: `Sim Round ${curRound}`,
          simEndLabel: 'Sim to Playoffs',
          isGoldTheme: false,
        };
      }
      case 'SPRING_PLAYOFFS': {
        const finalsDone = room.spring?.playoffs.finals?.status === 'COMPLETED';
        return {
          title: `${league} Spring Playoffs`,
          badge: 'Top 4 Bo5',
          subtitle: 'Top 2 teams qualify for the Mid-Season Invitational (MSI)',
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
            ? 'Grand Finals'
            : room.msi && room.msi.semifinals.some((m) => m.status !== 'COMPLETED')
              ? 'Semifinals'
              : finalsDone
                ? 'Champion Crowned'
                : 'Quarterfinals';
        return {
          title: `Mid-Season Invitational — ${subStage}`,
          badge: `Year ${room.seasonYear}`,
          subtitle: `8-Team International Bo5 Bracket — Top 2 from ${room.settings.homeLeague} vs 6 Global Contenders`,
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
          split && split.schedule.flat().every((m) => m.status === 'COMPLETED')
        );
        const curRound = split ? Math.min(split.currentRound, split.totalRounds) : 1;
        return {
          title: `${league} Summer Split`,
          badge: `Round ${curRound} / ${split?.totalRounds ?? 7}`,
          subtitle: 'Single Round Robin (Bo1) — Top 4 qualify for Summer Playoffs & Worlds',
          canAdvance: allDone,
          advanceLabel: 'Advance to Summer Playoffs',
          simRoundLabel: `Sim Round ${curRound}`,
          simEndLabel: 'Sim to Playoffs',
          isGoldTheme: false,
        };
      }
      case 'SUMMER_PLAYOFFS': {
        const finalsDone = room.summer?.playoffs.finals?.status === 'COMPLETED';
        return {
          title: `${league} Summer Playoffs`,
          badge: 'Top 4 Bo5',
          subtitle: 'Crown the Summer Champion and finalize seeding for the World Championship',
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
          title: 'World Championship Group Stage',
          badge: `Round ${curRound} / 3`,
          subtitle: '16 International Teams across Groups A–D — Top 2 per group advance to Knockouts',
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
        const subStage = finalsDone
          ? 'World Champion Crowned'
          : w?.finals
            ? 'Grand Finals'
            : w && w.semifinals.length > 0 && w.semifinals.some((m) => m.status !== 'COMPLETED')
              ? 'Semifinals'
              : 'Quarterfinals';
        return {
          title: `World Championship — ${subStage}`,
          badge: 'Knockout Bo5',
          subtitle: '8-Team Bo5 Single-Elimination Bracket for the Summoner’s Cup',
          canAdvance: Boolean(finalsDone),
          advanceLabel: 'View Season Recap & Awards',
          simRoundLabel: 'Sim Round',
          simEndLabel: 'Sim to Worlds Finals End',
          isGoldTheme: true,
        };
      }
      default:
        return {
          title: 'Season in Progress',
          badge: `Year ${room.seasonYear}`,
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
        style={{
          ...panelStyle,
          padding: compact ? '10px 12px' : '14px 16px',
          borderColor: isFriendH2H
            ? 'rgba(200, 155, 60, 0.55)'
            : involvesMe
              ? 'rgba(29, 122, 252, 0.55)'
              : '#1E2A3B',
          background: isFriendH2H
            ? 'linear-gradient(135deg, rgba(200, 155, 60, 0.08) 0%, #111824 55%)'
            : '#111824',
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
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ color: '#97A9C2' }}>{match.label}</span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 10,
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: 4,
                background: '#182232',
                color: '#7689A3',
              }}
            >
              Bo{match.bestOf}
            </span>
            {isFriendH2H && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 7px',
                  borderRadius: 5,
                  background: 'rgba(200, 155, 60, 0.14)',
                  border: '1px solid rgba(200, 155, 60, 0.45)',
                  color: '#E5B95C',
                  fontSize: 10.5,
                  fontWeight: 700,
                }}
              >
                <Flame size={11} strokeWidth={1.75} /> Friend H2H
              </span>
            )}
          </div>

          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: isLive ? '#FF6B70' : isCompleted ? '#22C58B' : '#4595FF',
            }}
          >
            {isLive ? 'Live' : isCompleted ? 'Final' : 'Upcoming'}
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
              opacity: isCompleted && match.winnerId !== teamA.id ? 0.55 : 1,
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
                  gap: 5,
                  fontFamily: FONT_DISPLAY,
                  fontWeight: 700,
                  fontSize: compact ? 15 : 17,
                  color: match.winnerId === teamA.id ? '#F1F5FA' : '#F1F5FA',
                  lineHeight: 1.1,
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
                    title={getFormNotes(teamA).join(', ') || 'In Form (+0.6 OVR)'}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '2px 4px',
                      borderRadius: 4,
                      background: 'rgba(200, 155, 60, 0.14)',
                      color: '#E5B95C',
                      flexShrink: 0,
                    }}
                  >
                    <Flame size={11} strokeWidth={1.75} />
                  </span>
                )}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  marginTop: 2,
                  fontSize: 11,
                  color: '#7689A3',
                }}
              >
                <span style={{ fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' }}>
                  {match.teamAOvr} OVR
                </span>
                {teamA.isHuman && (
                  <span style={{ color: '#97A9C2' }}>{teamA.ownerName || 'Human'}</span>
                )}
              </div>
            </div>
          </button>

          {/* Center Score / VS */}
          <div style={{ textAlign: 'center', minWidth: 56 }}>
            {isCompleted ? (
              <div
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: compact ? 18 : 22,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1,
                  color: '#F1F5FA',
                }}
              >
                <span style={{ color: match.winnerId === teamA.id ? '#22C58B' : '#7689A3' }}>
                  {match.scoreA}
                </span>
                <span style={{ color: '#3B5070', margin: '0 4px' }}>-</span>
                <span style={{ color: match.winnerId === teamB.id ? '#22C58B' : '#7689A3' }}>
                  {match.scoreB}
                </span>
              </div>
            ) : (
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: compact ? 16 : 19,
                  fontWeight: 800,
                  color: '#7689A3',
                  letterSpacing: '0.06em',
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
              opacity: isCompleted && match.winnerId !== teamB.id ? 0.55 : 1,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 5,
                  fontFamily: FONT_DISPLAY,
                  fontWeight: 700,
                  fontSize: compact ? 15 : 17,
                  color: '#F1F5FA',
                  lineHeight: 1.1,
                }}
              >
                {getFormBonus(teamB) > 0 && (
                  <span
                    title={getFormNotes(teamB).join(', ') || 'In Form (+0.6 OVR)'}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '2px 4px',
                      borderRadius: 4,
                      background: 'rgba(200, 155, 60, 0.14)',
                      color: '#E5B95C',
                      flexShrink: 0,
                    }}
                  >
                    <Flame size={11} strokeWidth={1.75} />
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
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 6,
                  marginTop: 2,
                  fontSize: 11,
                  color: '#7689A3',
                }}
              >
                {teamB.isHuman && (
                  <span style={{ color: '#97A9C2' }}>{teamB.ownerName || 'Human'}</span>
                )}
                <span style={{ fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' }}>
                  {match.teamBOvr} OVR
                </span>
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

        {/* Win Probability Bar (Blue-Side vs Red-Side) */}
        {!compact && !isCompleted && (
          <div style={{ marginBottom: 10 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontFamily: FONT_MONO,
                fontSize: 10.5,
                fontVariantNumeric: 'tabular-nums',
                color: '#97A9C2',
                marginBottom: 4,
              }}
            >
              <span style={{ color: '#4595FF' }}>{probA}% win odds</span>
              <span style={{ color: '#FF6B70' }}>{probB}% win odds</span>
            </div>
            <div
              style={{
                height: 5,
                borderRadius: 999,
                overflow: 'hidden',
                display: 'flex',
                background: '#182232',
              }}
            >
              <div style={{ width: `${probA}%`, background: '#1D7AFC' }} />
              <div style={{ width: `${probB}%`, background: '#E5484D' }} />
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          {isCompleted && match.mvpPlayer ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 11.5,
                color: '#97A9C2',
                fontWeight: 600,
              }}
            >
              <Award size={13} strokeWidth={1.75} color="#C89B3C" />
              <span>MVP</span>
              <strong style={{ color: '#F1F5FA' }}>{match.mvpPlayer.ign}</strong>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 11,
                  fontVariantNumeric: 'tabular-nums',
                  color: '#E5B95C',
                }}
              >
                ({match.mvpPlayer.rating})
              </span>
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
                    border: '1px solid rgba(29, 122, 252, 0.55)',
                    background: 'rgba(29, 122, 252, 0.14)',
                    color: '#4595FF',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: busy ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Tv size={12} strokeWidth={1.75} />
                  Watch Live
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePlayMatch(match.id, false)}
                  style={{
                    padding: compact ? '5px 8px' : '6px 10px',
                    borderRadius: 6,
                    border: '1px solid #28374E',
                    background: '#182232',
                    color: '#97A9C2',
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: busy ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <FastForward size={11} strokeWidth={1.75} />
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
                  border: '1px solid #28374E',
                  background: '#182232',
                  color: '#F1F5FA',
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <RotateCcw size={11} strokeWidth={1.75} />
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
            borderRadius: 10,
            border: `1px dashed ${goldAccent ? 'rgba(200, 155, 60, 0.35)' : '#28374E'}`,
            background: '#111824',
            color: '#7689A3',
            textAlign: 'center',
            minHeight: 124,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 4,
          }}
        >
          <div
            style={{
              fontFamily: FONT_DISPLAY,
              fontSize: 15,
              fontWeight: 700,
              color: '#97A9C2',
            }}
          >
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
    const isFinals =
      match.label.toLowerCase().includes('final') &&
      !match.label.toLowerCase().includes('semi') &&
      !match.label.toLowerCase().includes('quarter');

    const renderTeamRow = (team: CompetitorTeam, ovr: number, score: number) => {
      const won = isCompleted && match.winnerId === team.id;
      const lost = isCompleted && match.winnerId !== team.id;
      const isMine = myTeam && team.id === myTeam.id;
      const regColor = REGION_BADGE_COLORS[team.region] ?? '#97A9C2';

      return (
        <div
          onClick={() => setInspectTeamId(team.id)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 10px',
            borderRadius: 7,
            cursor: 'pointer',
            background: won
              ? goldAccent
                ? 'rgba(200, 155, 60, 0.14)'
                : 'rgba(34, 197, 139, 0.12)'
              : isMine
                ? 'rgba(29, 122, 252, 0.14)'
                : '#182232',
            border: won
              ? `1px solid ${goldAccent ? 'rgba(200, 155, 60, 0.5)' : 'rgba(34, 197, 139, 0.4)'}`
              : isMine
                ? '1px solid rgba(29, 122, 252, 0.45)'
                : '1px solid transparent',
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontFamily: FONT_DISPLAY,
                    fontWeight: 700,
                    fontSize: 16,
                    color: won && goldAccent ? '#E5B95C' : '#F1F5FA',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    lineHeight: 1.1,
                  }}
                >
                  {team.name}
                </span>
                {getFormBonus(team) > 0 && (
                  <span
                    title={getFormNotes(team).join(', ') || 'In Form (+0.6 OVR)'}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '2px 4px',
                      borderRadius: 4,
                      background: 'rgba(200, 155, 60, 0.14)',
                      color: '#E5B95C',
                      flexShrink: 0,
                    }}
                  >
                    <Flame size={10} strokeWidth={1.75} />
                  </span>
                )}
                {showRegions && (
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 9.5,
                      fontWeight: 700,
                      color: regColor,
                      background: '#111824',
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
                      fontSize: 9.5,
                      fontWeight: 700,
                      color: '#F1F5FA',
                      background: '#1D7AFC',
                      padding: '1px 5px',
                      borderRadius: 4,
                    }}
                  >
                    YOU
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#7689A3', marginTop: 1 }}>
                <span style={{ fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' }}>
                  {ovr} OVR
                </span>
                {team.isHuman && (
                  <span style={{ color: '#97A9C2' }}>{team.ownerName || 'Human'}</span>
                )}
              </div>
            </div>
          </div>

          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 19,
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              lineHeight: 1,
              color: won ? '#22C58B' : isCompleted ? '#7689A3' : '#3B5070',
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
        style={{
          ...panelStyle,
          padding: 14,
          borderColor:
            isFinals || goldAccent
              ? 'rgba(200, 155, 60, 0.45)'
              : isFriendH2H
                ? 'rgba(200, 155, 60, 0.5)'
                : '#1E2A3B',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 8,
            fontSize: 11.5,
            fontWeight: 700,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: isFinals || goldAccent ? '#E5B95C' : '#97A9C2' }}>
              {match.label}
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 10,
                padding: '1px 5px',
                borderRadius: 4,
                background: '#182232',
                color: '#7689A3',
              }}
            >
              Bo{match.bestOf}
            </span>
          </div>
          {isFriendH2H && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '1px 6px',
                borderRadius: 5,
                background: 'rgba(200, 155, 60, 0.14)',
                color: '#E5B95C',
                fontSize: 10.5,
              }}
            >
              <Flame size={10} strokeWidth={1.75} /> Friend H2H
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
          {renderTeamRow(teamA, match.teamAOvr, match.scoreA)}
          {renderTeamRow(teamB, match.teamBOvr, match.scoreB)}
        </div>

        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
          {match.status === 'PENDING' &&
            (() => {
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
                        ? '1px solid #C89B3C'
                        : '1px solid rgba(29, 122, 252, 0.55)',
                      background: isWorldsKnockoutHuman
                        ? 'rgba(200, 155, 60, 0.16)'
                        : 'rgba(29, 122, 252, 0.14)',
                      color: isWorldsKnockoutHuman ? '#E5B95C' : '#4595FF',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: busy ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <Tv size={13} strokeWidth={1.75} />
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
                        border: '1px solid #28374E',
                        background: '#182232',
                        color: '#97A9C2',
                        fontSize: 11.5,
                        fontWeight: 600,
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
                padding: '7px 10px',
                borderRadius: 6,
                border: '1px solid #28374E',
                background: '#182232',
                color: '#F1F5FA',
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <RotateCcw size={11} strokeWidth={1.75} />
              Replay Series{match.mvpPlayer ? ` (MVP: ${match.mvpPlayer.ign})` : ''}
            </button>
          )}
        </div>
      </div>
    );
  };

  // Reusable Broadcast Standings Table
  const renderStandingsTable = (
    rows: LeagueStandingRow[],
    cutoffRank: number,
    cutoffLabel: string,
    showRegion = false
  ) => (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr
            style={{
              background: '#182232',
              borderBottom: '1px solid #1E2A3B',
              color: '#7689A3',
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            <th style={{ padding: '9px 8px', textAlign: 'center', width: 36 }}>#</th>
            <th style={{ padding: '9px 8px', textAlign: 'left' }}>Team</th>
            <th style={{ padding: '9px 8px', textAlign: 'center' }}>W-L</th>
            <th style={{ padding: '9px 8px', textAlign: 'center' }}>OVR</th>
            {!showRegion && <th style={{ padding: '9px 8px', textAlign: 'center' }}>Streak</th>}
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
            const regColor = REGION_BADGE_COLORS[team.region] ?? '#97A9C2';

            return (
              <React.Fragment key={row.teamId}>
                <tr
                  onClick={() => setInspectTeamId(team.id)}
                  title="Click to inspect full 5-player roster & minimap"
                  style={{
                    cursor: 'pointer',
                    background: isMine
                      ? 'rgba(29, 122, 252, 0.14)'
                      : team.isHuman
                        ? 'rgba(24, 34, 50, 0.55)'
                        : 'transparent',
                    borderBottom: '1px solid #1E2A3B',
                  }}
                >
                  <td
                    style={{
                      padding: '10px 8px',
                      textAlign: 'center',
                      fontFamily: FONT_MONO,
                      fontSize: 13,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: qualifies ? '#22C58B' : '#7689A3',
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
                          <span
                            style={{
                              fontFamily: FONT_DISPLAY,
                              fontWeight: 700,
                              fontSize: 16,
                              color: isMine ? '#F1F5FA' : '#F1F5FA',
                              lineHeight: 1.1,
                            }}
                          >
                            {team.name}
                          </span>
                          {getFormBonus(team) > 0 && (
                            <span
                              title={getFormNotes(team).join(', ') || 'In Form (+0.6 OVR)'}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                padding: '2px 4px',
                                borderRadius: 4,
                                background: 'rgba(200, 155, 60, 0.14)',
                                color: '#E5B95C',
                              }}
                            >
                              <Flame size={11} strokeWidth={1.75} />
                            </span>
                          )}
                          {getCohesionBonus(team) > 0 && (
                            <span
                              title={getCohesionNotes(team).join(', ') || 'Roster Cohesion'}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                padding: '2px 4px',
                                borderRadius: 4,
                                background: 'rgba(34, 197, 139, 0.14)',
                                color: '#22C58B',
                              }}
                            >
                              <Shield size={11} strokeWidth={1.75} />
                            </span>
                          )}
                          {showRegion && (
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 9.5,
                                fontWeight: 700,
                                color: regColor,
                                background: '#182232',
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
                                fontSize: 9.5,
                                fontWeight: 700,
                                color: '#F1F5FA',
                                background: '#1D7AFC',
                                padding: '1px 6px',
                                borderRadius: 4,
                              }}
                            >
                              YOU
                            </span>
                          ) : team.isHuman ? (
                            <span
                              style={{
                                fontSize: 9.5,
                                fontWeight: 700,
                                color: '#E5B95C',
                                background: 'rgba(200, 155, 60, 0.14)',
                                border: '1px solid rgba(200, 155, 60, 0.35)',
                                padding: '1px 5px',
                                borderRadius: 4,
                              }}
                            >
                              Human
                            </span>
                          ) : null}
                        </div>
                        {team.isHuman && team.ownerName && (
                          <div style={{ fontSize: 11, color: '#7689A3', marginTop: 1 }}>
                            {team.ownerName}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td
                    style={{
                      padding: '10px 8px',
                      textAlign: 'center',
                      fontFamily: FONT_MONO,
                      fontSize: 13,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: '#F1F5FA',
                    }}
                  >
                    {row.wins}-{row.losses}
                  </td>
                  <td
                    style={{
                      padding: '10px 8px',
                      textAlign: 'center',
                      fontFamily: FONT_MONO,
                      fontSize: 13,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: '#4595FF',
                    }}
                  >
                    {team.rating.totalOvr}
                  </td>
                  {!showRegion && (
                    <td
                      style={{
                        padding: '10px 8px',
                        textAlign: 'center',
                        fontFamily: FONT_MONO,
                        fontWeight: 700,
                        fontSize: 12,
                        fontVariantNumeric: 'tabular-nums',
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
                        padding: '5px 10px',
                        background: 'rgba(34, 197, 139, 0.08)',
                        borderBottom: '1px solid rgba(34, 197, 139, 0.35)',
                        color: '#22C58B',
                        fontSize: 11,
                        fontWeight: 700,
                        textAlign: 'center',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <ChevronUp size={13} strokeWidth={2} />
                        {cutoffLabel}
                      </span>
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
    <div
      style={{
        maxWidth: 1340,
        margin: '0 auto',
        padding: '16px 20px 64px',
        fontFamily: FONT_BODY,
      }}
    >
      {/* Top Season Calendar Progress Bar */}
      <div
        style={{
          ...panelStyle,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          overflowX: 'auto',
          padding: '10px 14px',
          marginBottom: 16,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '5px 10px',
            borderRadius: 6,
            whiteSpace: 'nowrap',
            fontFamily: FONT_MONO,
            fontSize: 12,
            fontWeight: 700,
            fontVariantNumeric: 'tabular-nums',
            background: '#182232',
            border: '1px solid #28374E',
            color: '#F1F5FA',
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
                  gap: 6,
                  padding: '5px 11px',
                  borderRadius: 6,
                  whiteSpace: 'nowrap',
                  fontSize: 12,
                  fontWeight: isCurrent ? 700 : 600,
                  background: isCurrent
                    ? stageMeta.isGoldTheme
                      ? 'rgba(200, 155, 60, 0.16)'
                      : 'rgba(29, 122, 252, 0.16)'
                    : isCompleted
                      ? 'rgba(34, 197, 139, 0.1)'
                      : 'transparent',
                  border: isCurrent
                    ? `1px solid ${stageMeta.isGoldTheme ? '#C89B3C' : '#1D7AFC'}`
                    : isCompleted
                      ? '1px solid rgba(34, 197, 139, 0.3)'
                      : '1px solid transparent',
                  color: isCurrent
                    ? stageMeta.isGoldTheme
                      ? '#E5B95C'
                      : '#4595FF'
                    : isCompleted
                      ? '#22C58B'
                      : '#7689A3',
                }}
              >
                {isCompleted ? (
                  <Check size={12} strokeWidth={2.25} />
                ) : (
                  <span style={{ fontFamily: FONT_MONO, fontSize: 11 }}>{idx + 1}.</span>
                )}
                <span>{stage.label}</span>
              </div>
              {idx < CALENDAR_STAGES.length - 1 && (
                <ChevronRight size={13} color="#3B5070" style={{ flexShrink: 0 }} />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Active Patch Meta Banner */}
      {room.activeMeta && (
        <div
          style={{
            ...panelStyle,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 16px',
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontFamily: FONT_MONO,
                fontSize: 12,
                fontWeight: 700,
                color: '#F1F5FA',
              }}
            >
              <Zap size={14} strokeWidth={1.75} color="#1D7AFC" />
              <span>Patch {room.activeMeta.patch}</span>
            </span>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#F1F5FA' }}>
              {room.activeMeta.name}
            </span>
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                padding: '2px 9px',
                borderRadius: 6,
                background: 'rgba(29, 122, 252, 0.14)',
                border: '1px solid rgba(29, 122, 252, 0.35)',
                color: '#4595FF',
              }}
            >
              Featured: {room.activeMeta.featuredRoles.join(', ')}
            </span>
          </div>
          {room.activeMeta.description && (
            <span style={{ fontSize: 12, color: '#97A9C2' }}>{room.activeMeta.description}</span>
          )}
        </div>
      )}

      {/* Stage Action Toolbar */}
      <div
        style={{
          ...panelStyle,
          padding: '16px 22px',
          marginBottom: 22,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          borderColor: stageMeta.isGoldTheme ? 'rgba(200, 155, 60, 0.45)' : '#1E2A3B',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {stageMeta.isGoldTheme ? (
              <Trophy size={20} strokeWidth={1.75} color="#C89B3C" />
            ) : room.phase === 'MSI' ? (
              <Globe size={20} strokeWidth={1.75} color="#1D7AFC" />
            ) : (
              <Swords size={20} strokeWidth={1.75} color="#1D7AFC" />
            )}
            <h1
              style={{
                margin: 0,
                fontFamily: FONT_DISPLAY,
                fontSize: 'clamp(22px, 2.4vw, 28px)',
                fontWeight: 800,
                letterSpacing: '0.02em',
                color: stageMeta.isGoldTheme ? '#E5B95C' : '#F1F5FA',
                lineHeight: 1.1,
              }}
            >
              {stageMeta.title}
            </h1>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 11.5,
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                padding: '3px 8px',
                borderRadius: 6,
                background: '#182232',
                border: '1px solid #28374E',
                color: '#97A9C2',
              }}
            >
              {stageMeta.badge}
            </span>
          </div>
          <div style={{ fontSize: 12.5, color: '#97A9C2', marginTop: 4 }}>{stageMeta.subtitle}</div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {(room.phase === 'MSI' || room.phase === 'WORLDS_GROUPS') && room.powerRankings && (
            <button
              type="button"
              onClick={() => setRankingsOpen(true)}
              style={{
                padding: '9px 14px',
                borderRadius: 8,
                border: '1px solid #28374E',
                background: '#182232',
                color: '#F1F5FA',
                fontWeight: 600,
                fontSize: 12.5,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <BarChart3 size={14} strokeWidth={1.75} color="#4595FF" />
              <span>Global Power Rankings</span>
              {room.powerRankings.groupOfDeath && (
                <span
                  style={{
                    fontSize: 11,
                    padding: '1px 6px',
                    borderRadius: 4,
                    background: 'rgba(229, 72, 77, 0.14)',
                    color: '#FF6B70',
                    fontWeight: 700,
                  }}
                >
                  Group {room.powerRankings.groupOfDeath} of Death
                </span>
              )}
            </button>
          )}
          {stageMeta.canAdvance ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleAdvance}
              style={{
                padding: '10px 20px',
                borderRadius: 8,
                border: stageMeta.isGoldTheme ? '1px solid #E5B95C' : '1px solid #4595FF',
                background: stageMeta.isGoldTheme ? '#C89B3C' : '#1D7AFC',
                color: stageMeta.isGoldTheme ? '#0B1018' : '#F1F5FA',
                fontWeight: 700,
                fontSize: 13.5,
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Sparkles size={15} strokeWidth={1.75} />
              {stageMeta.advanceLabel}
            </button>
          ) : room.phase === 'WORLDS_KNOCKOUT' ? (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid rgba(200, 155, 60, 0.45)',
                background: 'rgba(200, 155, 60, 0.12)',
                color: '#E5B95C',
                fontWeight: 600,
                fontSize: 12.5,
              }}
            >
              <Trophy size={14} strokeWidth={1.75} color="#C89B3C" />
              <span>Play each Worlds Knockout Bo5 individually</span>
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
                  border: '1px solid #4595FF',
                  background: '#1D7AFC',
                  color: '#F1F5FA',
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <Play size={14} strokeWidth={1.75} />
                {stageMeta.simRoundLabel}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleSimToEnd}
                style={{
                  padding: '10px 15px',
                  borderRadius: 8,
                  border: '1px solid #28374E',
                  background: '#182232',
                  color: '#F1F5FA',
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <FastForward size={14} strokeWidth={1.75} color="#97A9C2" />
                {stageMeta.simEndLabel}
              </button>
            </>
          )}
        </div>
      </div>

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
          <div style={{ ...panelStyle, overflow: 'hidden' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 16px',
                borderBottom: '1px solid #1E2A3B',
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontFamily: FONT_DISPLAY,
                  fontSize: 20,
                  fontWeight: 800,
                  color: '#F1F5FA',
                }}
              >
                {league} Standings
              </h2>
              <span style={{ fontSize: 11.5, color: '#7689A3' }}>Click any team to inspect</span>
            </div>

            {renderStandingsTable(activeSplit.standings, 4, 'Top 4 Qualify for Playoffs', false)}
          </div>

          {/* Right: Round Tabs & 4 Matchups */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {activeSplit.schedule.map((roundMatches, idx) => {
                const isSelected = idx === selectedRoundIdx;
                const roundDone = roundMatches.every((m) => m.status === 'COMPLETED');
                return (
                  <button
                    key={`round-${idx}`}
                    type="button"
                    onClick={() => setSelectedRoundIdx(idx)}
                    style={{
                      padding: '7px 12px',
                      borderRadius: 7,
                      border: isSelected
                        ? '1px solid #1D7AFC'
                        : roundDone
                          ? '1px solid rgba(34, 197, 139, 0.35)'
                          : '1px solid #1E2A3B',
                      background: isSelected ? '#1F2D42' : '#111824',
                      color: isSelected ? '#F1F5FA' : roundDone ? '#22C58B' : '#97A9C2',
                      fontFamily: FONT_MONO,
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <span>R{idx + 1}</span>
                    {roundDone && <Check size={12} strokeWidth={2.25} />}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(activeSplit.schedule[selectedRoundIdx] ?? []).map((match) => renderMatchCard(match))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: DOMESTIC PLAYOFFS (SPRING_PLAYOFFS / SUMMER_PLAYOFFS)     */}
      {/* ================================================================= */}
      {(room.phase === 'SPRING_PLAYOFFS' || room.phase === 'SUMMER_PLAYOFFS') && activeSplit && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {/* Champion & Qualification Banner */}
          {activeSplit.playoffs.championId && room.teams[activeSplit.playoffs.championId] && (
            <div
              style={{
                ...panelStyle,
                padding: '18px 24px',
                borderColor: 'rgba(200, 155, 60, 0.5)',
                background:
                  'linear-gradient(90deg, rgba(200, 155, 60, 0.12) 0%, #111824 55%)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <Trophy size={28} strokeWidth={1.75} color="#C89B3C" />
                <TeamBadge
                  logo={room.teams[activeSplit.playoffs.championId].logo}
                  tag={room.teams[activeSplit.playoffs.championId].tag}
                  teamName={room.teams[activeSplit.playoffs.championId].name}
                  useOfficialLogo={!room.teams[activeSplit.playoffs.championId].isHuman}
                  size={46}
                />
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#E5B95C' }}>
                    {league} {activeSplit.name === 'SPRING' ? 'Spring' : 'Summer'} Champion
                  </div>
                  <div
                    style={{
                      fontFamily: FONT_DISPLAY,
                      fontSize: 26,
                      fontWeight: 800,
                      color: '#F1F5FA',
                      lineHeight: 1.05,
                    }}
                  >
                    {room.teams[activeSplit.playoffs.championId].name}
                  </div>
                </div>
              </div>

              {activeSplit.playoffs.qualifiedIds.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#4595FF' }}>
                    {activeSplit.name === 'SPRING' ? 'MSI Qualified' : 'Worlds Qualified'}
                  </span>
                  {activeSplit.playoffs.qualifiedIds.map((qid) => {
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
                          borderRadius: 6,
                          background: '#182232',
                          border: '1px solid #28374E',
                          color: '#F1F5FA',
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

          {/* 4-Team Bo5 Bracket Grid with Connector */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 28,
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 17,
                  fontWeight: 800,
                  color: '#97A9C2',
                  paddingBottom: 6,
                  borderBottom: '1px solid #1E2A3B',
                }}
              >
                Semifinals (Bo5)
              </div>
              {renderBracketCard(activeSplit.playoffs.semifinal1, 'Semifinal 1 (#1 vs #4)')}
              {renderBracketCard(activeSplit.playoffs.semifinal2, 'Semifinal 2 (#2 vs #3)')}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 17,
                  fontWeight: 800,
                  color: '#E5B95C',
                  paddingBottom: 6,
                  borderBottom: '1px solid rgba(200, 155, 60, 0.35)',
                }}
              >
                Grand Finals (Bo5)
              </div>
              {renderBracketCard(
                activeSplit.playoffs.finals,
                `${league} ${activeSplit.name === 'SPRING' ? 'Spring' : 'Summer'} Grand Finals`,
                true
              )}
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
              style={{
                ...panelStyle,
                padding: '18px 24px',
                borderColor: 'rgba(29, 122, 252, 0.5)',
                background:
                  'linear-gradient(90deg, rgba(29, 122, 252, 0.14) 0%, #111824 60%)',
                display: 'flex',
                alignItems: 'center',
                gap: 16,
              }}
            >
              <Trophy size={28} strokeWidth={1.75} color="#4595FF" />
              <TeamBadge
                logo={room.teams[room.msi.championId].logo}
                tag={room.teams[room.msi.championId].tag}
                teamName={room.teams[room.msi.championId].name}
                useOfficialLogo={!room.teams[room.msi.championId].isHuman}
                size={46}
              />
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#4595FF' }}>
                  Mid-Season Invitational Champion
                </div>
                <div
                  style={{
                    fontFamily: FONT_DISPLAY,
                    fontSize: 26,
                    fontWeight: 800,
                    color: '#F1F5FA',
                    lineHeight: 1.05,
                  }}
                >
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
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 17,
                  fontWeight: 800,
                  color: '#4595FF',
                  paddingBottom: 6,
                  borderBottom: '1px solid #1E2A3B',
                }}
              >
                Quarterfinals (Bo5)
              </div>
              {[0, 1, 2, 3].map((i) => (
                <React.Fragment key={`msi-qf-${i}`}>
                  {renderBracketCard(room.msi!.quarterfinals[i] ?? null, `MSI QF ${i + 1}`, false, true)}
                </React.Fragment>
              ))}
            </div>

            {/* Semifinals */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 17,
                  fontWeight: 800,
                  color: '#97A9C2',
                  paddingBottom: 6,
                  borderBottom: '1px solid #1E2A3B',
                }}
              >
                Semifinals (Bo5)
              </div>
              {[0, 1].map((i) => (
                <React.Fragment key={`msi-sf-${i}`}>
                  {renderBracketCard(
                    room.msi!.semifinals[i] ?? null,
                    `MSI Semifinal ${i + 1}`,
                    false,
                    true
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Finals */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 17,
                  fontWeight: 800,
                  color: '#E5B95C',
                  paddingBottom: 6,
                  borderBottom: '1px solid rgba(200, 155, 60, 0.35)',
                }}
              >
                MSI Grand Finals (Bo5)
              </div>
              {renderBracketCard(room.msi.finals, 'MSI Grand Finals', true, true)}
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
              style={{
                ...panelStyle,
                padding: 18,
                borderColor: 'rgba(200, 155, 60, 0.32)',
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
                    fontFamily: FONT_DISPLAY,
                    fontSize: 22,
                    fontWeight: 800,
                    color: '#E5B95C',
                  }}
                >
                  Group {group.name}
                </h2>
                <span style={{ fontSize: 11.5, color: '#22C58B', fontWeight: 600 }}>
                  Top 2 Advance to Knockouts
                </span>
              </div>

              {renderStandingsTable(group.standings, 2, 'Top 2 Advance to Knockouts', true)}

              <div style={{ marginTop: 14 }}>
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: '#7689A3',
                    marginBottom: 8,
                  }}
                >
                  Group {group.name} Matches (Bo1)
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
      {/* VIEW 5: WORLDS KNOCKOUTS (8-TEAM CHAMPIONSHIP BRACKET)            */}
      {/* ================================================================= */}
      {room.phase === 'WORLDS_KNOCKOUT' && room.worlds && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {room.worlds.championId && room.teams[room.worlds.championId] && (
            <div
              style={{
                ...panelStyle,
                padding: '22px 26px',
                borderColor: '#C89B3C',
                background:
                  'linear-gradient(135deg, rgba(200, 155, 60, 0.16) 0%, #111824 60%)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <Trophy size={36} strokeWidth={1.75} color="#C89B3C" />
                <TeamBadge
                  logo={room.teams[room.worlds.championId].logo}
                  tag={room.teams[room.worlds.championId].tag}
                  teamName={room.teams[room.worlds.championId].name}
                  useOfficialLogo={!room.teams[room.worlds.championId].isHuman}
                  size={54}
                />
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#E5B95C' }}>
                    World Champions
                  </div>
                  <div
                    style={{
                      fontFamily: FONT_DISPLAY,
                      fontSize: 30,
                      fontWeight: 800,
                      color: '#F1F5FA',
                      lineHeight: 1.05,
                    }}
                  >
                    {room.teams[room.worlds.championId].name} ({room.teams[room.worlds.championId].region})
                  </div>
                </div>
              </div>

              {room.worlds.worldsMvp && (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 14px',
                    borderRadius: 8,
                    background: '#182232',
                    border: '1px solid rgba(200, 155, 60, 0.45)',
                    fontSize: 13,
                    color: '#F1F5FA',
                  }}
                >
                  <Award size={16} strokeWidth={1.75} color="#C89B3C" />
                  <span style={{ color: '#E5B95C', fontWeight: 700 }}>Finals MVP</span>
                  <strong>{room.worlds.worldsMvp.player.ign}</strong>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 12,
                      fontVariantNumeric: 'tabular-nums',
                      color: '#97A9C2',
                    }}
                  >
                    {room.worlds.worldsMvp.player.rating} OVR
                  </span>
                  <span style={{ color: '#97A9C2' }}>{room.worlds.worldsMvp.teamName}</span>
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
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 17,
                  fontWeight: 800,
                  color: '#97A9C2',
                  paddingBottom: 6,
                  borderBottom: '1px solid #1E2A3B',
                }}
              >
                Quarterfinals (Bo5)
              </div>
              {[0, 1, 2, 3].map((i) => (
                <React.Fragment key={`w-qf-${i}`}>
                  {renderBracketCard(
                    room.worlds!.quarterfinals[i] ?? null,
                    `Worlds QF ${i + 1}`,
                    true,
                    true
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Semifinals */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 17,
                  fontWeight: 800,
                  color: '#E5B95C',
                  paddingBottom: 6,
                  borderBottom: '1px solid rgba(200, 155, 60, 0.3)',
                }}
              >
                Semifinals (Bo5)
              </div>
              {[0, 1].map((i) => (
                <React.Fragment key={`w-sf-${i}`}>
                  {renderBracketCard(
                    room.worlds!.semifinals[i] ?? null,
                    `Worlds Semifinal ${i + 1}`,
                    true,
                    true
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Worlds Grand Finals */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  fontFamily: FONT_DISPLAY,
                  fontSize: 18,
                  fontWeight: 800,
                  color: '#E5B95C',
                  paddingBottom: 6,
                  borderBottom: '1px solid rgba(200, 155, 60, 0.45)',
                }}
              >
                <Trophy size={15} strokeWidth={1.75} color="#C89B3C" />
                <span>Worlds Grand Finals (Bo5)</span>
              </div>
              {renderBracketCard(room.worlds.finals, 'Worlds Grand Finals', true, true)}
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
            background: 'rgba(5, 9, 16, 0.82)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              ...panelStyle,
              width: '100%',
              maxWidth: 860,
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: 24,
              borderColor: '#28374E',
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
                        fontFamily: FONT_DISPLAY,
                        fontSize: 24,
                        fontWeight: 800,
                        color: '#F1F5FA',
                        lineHeight: 1.1,
                      }}
                    >
                      {inspectTeam.name} [{inspectTeam.tag}]
                    </h2>
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 11,
                        fontWeight: 700,
                        color: REGION_BADGE_COLORS[inspectTeam.region] ?? '#97A9C2',
                        background: '#182232',
                        padding: '2px 8px',
                        borderRadius: 5,
                      }}
                    >
                      {inspectTeam.region}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                    <span style={{ fontSize: 12, color: '#97A9C2' }}>
                      {inspectTeam.isHuman
                        ? `Manager: ${inspectTeam.ownerName || 'Human'}`
                        : 'AI Roster'}
                    </span>
                    {inspectTeam.isHuman && (
                      <>
                        <span
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 11,
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                            padding: '2px 8px',
                            borderRadius: 5,
                            background: 'rgba(34, 197, 139, 0.12)',
                            border: '1px solid rgba(34, 197, 139, 0.35)',
                            color: '#22C58B',
                          }}
                        >
                          Org Budget ${inspectTeam.budget.toFixed(1)}M
                        </span>
                        <span
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 11,
                            fontWeight: 600,
                            fontVariantNumeric: 'tabular-nums',
                            padding: '2px 8px',
                            borderRadius: 5,
                            background: '#182232',
                            border: '1px solid #28374E',
                            color: '#97A9C2',
                          }}
                        >
                          Bench {inspectTeam.bench.length}/2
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
                  background: '#182232',
                  border: '1px solid #28374E',
                  borderRadius: 8,
                  padding: 7,
                  color: '#97A9C2',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={18} strokeWidth={1.75} />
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
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#182232',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 10.5, fontWeight: 600, color: '#7689A3' }}>
                        Head Coach
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#F1F5FA' }}>
                        {inspectTeam.coach.name}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 6,
                        background: 'rgba(29, 122, 252, 0.14)',
                        color: '#4595FF',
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
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#182232',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 10.5, fontWeight: 600, color: '#7689A3' }}>
                        Season Sponsor
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#F1F5FA' }}>
                        {inspectTeam.sponsor.name}
                      </div>
                      <div style={{ fontSize: 11, color: '#97A9C2' }}>
                        {inspectTeam.sponsor.goalLabel} (+${inspectTeam.sponsor.payoutM}M)
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: 6,
                        background:
                          inspectTeam.sponsor.status === 'PAID'
                            ? 'rgba(34, 197, 139, 0.14)'
                            : inspectTeam.sponsor.status === 'FAILED'
                              ? 'rgba(229, 72, 77, 0.14)'
                              : 'rgba(200, 155, 60, 0.14)',
                        color:
                          inspectTeam.sponsor.status === 'PAID'
                            ? '#22C58B'
                            : inspectTeam.sponsor.status === 'FAILED'
                              ? '#FF6B70'
                              : '#E5B95C',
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
                        padding: '9px 10px',
                        borderRadius: 8,
                        background: '#182232',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: 11, fontWeight: 600, color: '#7689A3' }}>Base Avg</div>
                      <div
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 20,
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          color: '#F1F5FA',
                          marginTop: 2,
                        }}
                      >
                        {inspectTeam.rating.baseAvg.toFixed(1)}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '9px 10px',
                        borderRadius: 8,
                        background: '#182232',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: 11, fontWeight: 600, color: '#4595FF' }}>Synergy</div>
                      <div
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 20,
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          color: inspectTeam.rating.synergyBonus > 0 ? '#4595FF' : '#7689A3',
                          marginTop: 2,
                        }}
                      >
                        +{inspectTeam.rating.synergyBonus.toFixed(1)}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '9px 10px',
                        borderRadius: 8,
                        background: '#182232',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 11,
                          fontWeight: 600,
                          color: inspectFormBonus > 0 ? '#E5B95C' : '#7689A3',
                        }}
                      >
                        <Flame size={12} strokeWidth={1.75} /> Form
                      </div>
                      <div
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 20,
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          color: inspectFormBonus > 0 ? '#E5B95C' : '#7689A3',
                          marginTop: 2,
                        }}
                      >
                        +{inspectFormBonus.toFixed(1)}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '9px 10px',
                        borderRadius: 8,
                        background: '#182232',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 11,
                          fontWeight: 600,
                          color: inspectCohesionBonus > 0 ? '#22C58B' : '#7689A3',
                        }}
                      >
                        <Shield size={12} strokeWidth={1.75} /> Cohesion
                      </div>
                      <div
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 20,
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          color: inspectCohesionBonus > 0 ? '#22C58B' : '#7689A3',
                          marginTop: 2,
                        }}
                      >
                        +{inspectCohesionBonus.toFixed(1)}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '9px 10px',
                        borderRadius: 8,
                        background: 'rgba(29, 122, 252, 0.14)',
                        border: '1px solid rgba(29, 122, 252, 0.4)',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#4595FF' }}>
                        Total OVR
                      </div>
                      <div
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 22,
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          color: '#F1F5FA',
                          marginTop: 1,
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
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '4px 9px',
                            borderRadius: 6,
                            background: 'rgba(29, 122, 252, 0.12)',
                            border: '1px solid rgba(29, 122, 252, 0.35)',
                            color: '#4595FF',
                          }}
                        >
                          <Sparkles size={11} strokeWidth={1.75} /> {note}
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
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '4px 9px',
                            borderRadius: 6,
                            background: 'rgba(200, 155, 60, 0.14)',
                            border: '1px solid rgba(200, 155, 60, 0.38)',
                            color: '#E5B95C',
                          }}
                        >
                          <Flame size={11} strokeWidth={1.75} /> {note}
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
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '4px 9px',
                            borderRadius: 6,
                            background: 'rgba(34, 197, 139, 0.12)',
                            border: '1px solid rgba(34, 197, 139, 0.35)',
                            color: '#22C58B',
                          }}
                        >
                          <Shield size={11} strokeWidth={1.75} /> {note}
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
                      borderTop: '1px solid #1E2A3B',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 8,
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: '#97A9C2',
                      }}
                    >
                      <span>Bench ({inspectTeam.bench.length} / 2)</span>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontVariantNumeric: 'tabular-nums',
                          color: '#22C58B',
                        }}
                      >
                        Budget ${inspectTeam.budget.toFixed(1)}M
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
                          background: '#182232',
                          fontSize: 12,
                          color: '#7689A3',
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
    </div>
  );
};
