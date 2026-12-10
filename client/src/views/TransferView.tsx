import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Dices,
  Flame,
  Shield,
  SkipForward,
  Sparkles,
  Users,
} from 'lucide-react';
import { CompetitorTeam, ROLE_LABELS, ROLES, Role, RoomState } from '@shared/types';
import { getPlayerPhotoUrl } from '@shared/mediaMap';
import { HistoricalTeamCrest, RoleIcon, TeamBadge } from '../components/TeamBadge';
import { PlayerCard, getTierInfo } from '../components/PlayerCard';
import { RiftMinimap } from '../components/RiftMinimap';

interface TransferViewProps {
  room: RoomState;
  playerId: string;
  myTeam: CompetitorTeam | null;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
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

const MiniPlayerAvatar: React.FC<{
  playerId: string;
  ign: string;
  borderColor: string;
  textColor?: string;
  size?: number;
}> = ({ playerId, ign, borderColor, textColor = '#F1F5FA', size = 24 }) => {
  const src = getPlayerPhotoUrl(playerId, ign);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImg = Boolean(src) && failedSrc !== src;
  const initials = ign.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || '?';

  if (showImg && src) {
    return (
      <img
        src={src}
        alt={ign}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          objectFit: 'cover',
          objectPosition: 'top center',
          border: `1.5px solid ${borderColor}`,
          background: '#0B1018',
          flexShrink: 0,
          display: 'block',
        }}
      />
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        border: `1.5px solid ${borderColor}`,
        background: '#182232',
        color: textColor,
        fontSize: Math.max(8, Math.round(size * 0.36)),
        fontWeight: 700,
        fontFamily: FONT_MONO,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      {initials}
    </div>
  );
};

export const TransferView: React.FC<TransferViewProps> = ({
  room,
  playerId,
  myTeam,
  busy,
  onAction,
}) => {
  const [browseBackTo5, setBrowseBackTo5] = useState<boolean>(false);

  const isPreSpring = room.phase === 'PRE_SPRING_TRANSFER';
  const humanTeams = useMemo(
    () => room.humanTeamIds.map((id) => room.teams[id]).filter(Boolean),
    [room.humanTeamIds, room.teams]
  );

  const preSpringStatus = myTeam?.preSpringTransfer.status;
  const preSummerStatus = myTeam?.preSummerTransfer.status;
  const preSummerSelectedTeamId = myTeam?.preSummerTransfer.selectedTeamId;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [room.phase, preSpringStatus, preSummerStatus, preSummerSelectedTeamId, browseBackTo5]);

  if (!myTeam) {
    return (
      <div
        style={{
          maxWidth: 900,
          margin: '40px auto',
          padding: 24,
          textAlign: 'center',
          color: '#97A9C2',
          fontFamily: FONT_BODY,
          ...panelStyle,
        }}
      >
        Spectating transfer window...
      </div>
    );
  }

  const isTeamDone = (team: CompetitorTeam) =>
    isPreSpring
      ? team.preSpringTransfer.status === 'DONE'
      : team.preSummerTransfer.status === 'DONE';

  const pendingFriends = humanTeams.filter((t) => !isTeamDone(t) && t.id !== myTeam.id);

  // Check if a candidate IGN already exists on my roster in a DIFFERENT role
  const isDuplicateInOtherRole = (ign: string, targetRole: Role): boolean => {
    const lower = ign.toLowerCase();
    return ROLES.some((r) => r !== targetRole && myTeam.roster[r]?.ign.toLowerCase() === lower);
  };

  // Pre-Spring handlers
  const handlePreSpringSelectRole = (role: Role) =>
    void onAction('transfer:preSpringSelectRole', { code: room.code, playerId, role });

  const handlePreSpringConfirm = (chosenPlayerId: string | null) =>
    void onAction('transfer:preSpringConfirm', { code: room.code, playerId, chosenPlayerId });

  // Pre-Summer handlers
  const handlePreSummerMode = (mode: 'WORLDS_SPIN' | 'LEAGUE_POACH' | 'SKIP') => {
    setBrowseBackTo5(false);
    void onAction('transfer:preSummerMode', { code: room.code, playerId, mode });
  };

  const handlePreSummerSelectTeam = (historicalTeamId: string) => {
    setBrowseBackTo5(false);
    void onAction('transfer:preSummerSelectTeam', {
      code: room.code,
      playerId,
      historicalTeamId,
    });
  };

  const handlePreSummerPickTeamPlayer = (role: Role) => {
    setBrowseBackTo5(false);
    void onAction('transfer:preSummerPickTeamPlayer', { code: room.code, playerId, role });
  };

  const handlePreSummerSelectLeagueRole = (role: Role) =>
    void onAction('transfer:preSummerSelectLeagueRole', { code: room.code, playerId, role });

  const handlePreSummerConfirmLeague = (chosenPlayerId: string | null) =>
    void onAction('transfer:preSummerConfirmLeague', {
      code: room.code,
      playerId,
      chosenPlayerId,
    });

  const preSpring = myTeam.preSpringTransfer;
  const preSummer = myTeam.preSummerTransfer;
  const activeHighlightRole: Role | undefined = isPreSpring
    ? preSpring.targetRole ?? undefined
    : preSummer.targetRole ?? undefined;

  const myFormBonus = myTeam.rating.formBonus ?? myTeam.formBonus ?? 0;
  const myFormNotes = myTeam.rating.formNotes ?? myTeam.formNotes ?? [];
  const myCohesionBonus = myTeam.rating.cohesionBonus ?? myTeam.cohesionBonus ?? 0;
  const myCohesionNotes = myTeam.rating.cohesionNotes ?? myTeam.cohesionNotes ?? [];

  const continuityHint = isPreSpring
    ? {
        text: 'Keeping your draft roster awards +0.3 Cohesion OVR (and scales up if you make Playoffs).',
        accent: '#22C58B',
        bg: 'rgba(34, 197, 139, 0.1)',
        border: 'rgba(34, 197, 139, 0.35)',
      }
    : myTeam.wonMsi || myTeam.wonSpringSplit || myTeam.wonSpringRegular
      ? {
          text: 'Championship Core: keeping your 5-man roster grants +0.8 Cohesion OVR (swapping halves continuity bonus).',
          accent: '#E5B95C',
          bg: 'rgba(200, 155, 60, 0.12)',
          border: 'rgba(200, 155, 60, 0.4)',
        }
      : myTeam.madeSpringPlayoffs || myTeam.msiDeepRun
        ? {
            text: 'Playoff Core: keeping your roster grants +0.8 Cohesion OVR.',
            accent: '#4595FF',
            bg: 'rgba(29, 122, 252, 0.12)',
            border: 'rgba(29, 122, 252, 0.38)',
          }
        : {
            text: 'Roster Continuity: keeping your 5-man roster grants +0.3 Cohesion OVR.',
            accent: '#22C58B',
            bg: 'rgba(34, 197, 139, 0.1)',
            border: 'rgba(34, 197, 139, 0.35)',
          };

  const selectedPreSummerTeam =
    !isPreSpring && !browseBackTo5 && preSummer.selectedTeamId
      ? preSummer.teamOptions.find((t) => t.id === preSummer.selectedTeamId) ?? null
      : null;

  const renderDoneSummary = (
    swappedIn: CompetitorTeam['preSpringTransfer']['swappedIn'],
    swappedOut: CompetitorTeam['preSpringTransfer']['swappedOut']
  ) => (
    <div
      style={{
        ...panelStyle,
        padding: 24,
        borderColor: 'rgba(34, 197, 139, 0.45)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <CheckCircle2 size={26} strokeWidth={1.75} color="#22C58B" />
        <div>
          <h2
            style={{
              margin: 0,
              fontFamily: FONT_DISPLAY,
              fontSize: 24,
              fontWeight: 800,
              color: '#F1F5FA',
            }}
          >
            {swappedIn && swappedOut ? 'Transfer Completed' : 'Roster Kept Intact'}
          </h2>
          <div style={{ fontSize: 13, color: '#97A9C2', marginTop: 2 }}>
            {swappedIn && swappedOut
              ? `Swapped in ${swappedIn.ign} ('${String(swappedIn.year).slice(-2)}, ${swappedIn.rating} OVR) for ${swappedOut.ign} ('${String(swappedOut.year).slice(-2)}, ${swappedOut.rating} OVR)`
              : 'You chose to keep all 5 current starters heading into the split.'}
          </div>
        </div>
      </div>

      {swappedIn && swappedOut && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#22C58B', marginBottom: 6 }}>
              Signed In (+)
            </div>
            <PlayerCard
              player={swappedIn}
              selected
              delta={swappedIn.rating - swappedOut.rating}
              subtitle="New Starter"
            />
          </div>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#E5484D', marginBottom: 6 }}>
              Traded Out (−)
            </div>
            <PlayerCard player={swappedOut} disabled subtitle="Previous Starter" />
          </div>
        </div>
      )}

      {pendingFriends.length > 0 ? (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 8,
            background: 'rgba(29, 122, 252, 0.12)',
            border: '1px solid rgba(29, 122, 252, 0.35)',
            color: '#F1F5FA',
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          Waiting for friends still scouting: {pendingFriends.map((f) => f.name).join(', ')}...
        </div>
      ) : (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 8,
            background: 'rgba(34, 197, 139, 0.12)',
            border: '1px solid rgba(34, 197, 139, 0.35)',
            color: '#22C58B',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          All managers ready. Launching {isPreSpring ? 'Spring Split' : 'Summer Split'}...
        </div>
      )}
    </div>
  );

  const renderChooseRoleCards = (onSelectRole: (role: Role) => void, onSkip: () => void) => (
    <div style={{ ...panelStyle, padding: 20 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 14,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h3
            style={{
              margin: 0,
              fontFamily: FONT_DISPLAY,
              fontSize: 22,
              fontWeight: 800,
              color: '#F1F5FA',
            }}
          >
            Select 1 Starter to Upgrade
          </h3>
          <div style={{ fontSize: 12.5, color: '#97A9C2', marginTop: 2 }}>
            Click any starter below to scout 5 replacement candidates from other{' '}
            {room.settings.homeLeague} teams
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={onSkip}
          style={{
            padding: '8px 14px',
            borderRadius: 8,
            border: '1px solid #28374E',
            background: '#182232',
            color: '#F1F5FA',
            fontWeight: 600,
            fontSize: 12.5,
            cursor: busy ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <SkipForward size={14} strokeWidth={1.75} color={continuityHint.accent} />
          Keep Current Roster
        </button>
      </div>

      <div
        style={{
          marginBottom: 14,
          padding: '10px 12px',
          borderRadius: 8,
          background: continuityHint.bg,
          border: `1px solid ${continuityHint.border}`,
          color: continuityHint.accent,
          fontSize: 12.5,
          fontWeight: 600,
          lineHeight: 1.45,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <Shield size={15} strokeWidth={1.75} style={{ flexShrink: 0 }} />
        <span>{continuityHint.text}</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {ROLES.map((role) => {
          const starter = myTeam.roster[role];
          if (!starter) return null;
          return (
            <PlayerCard
              key={starter.id}
              player={starter}
              disabled={busy}
              subtitle="Click to scout 5 replacements"
              onClick={busy ? undefined : () => onSelectRole(role)}
            />
          );
        })}
      </div>
    </div>
  );

  const renderLeaguePlayerOptions = (
    targetRole: Role | null,
    options: Array<{
      player: NonNullable<CompetitorTeam['roster'][Role]>;
      sourceTeamId: string | null;
      sourceTeamName: string;
    }>,
    onConfirm: (chosenPlayerId: string | null) => void
  ) => {
    const currentStarter = targetRole ? myTeam.roster[targetRole] ?? null : null;
    return (
      <div style={{ ...panelStyle, padding: 20 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 14,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h3
              style={{
                margin: 0,
                fontFamily: FONT_DISPLAY,
                fontSize: 22,
                fontWeight: 800,
                color: '#F1F5FA',
              }}
            >
              5 Scouted {targetRole ? ROLE_LABELS[targetRole] : ''} Options
            </h3>
            <div style={{ fontSize: 12.5, color: '#97A9C2', marginTop: 2 }}>
              Click any candidate to execute an immediate 1-for-1 swap, or keep your current starter
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onConfirm(null)}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: '1px solid #28374E',
              background: '#182232',
              color: '#F1F5FA',
              fontWeight: 600,
              fontSize: 12.5,
              cursor: busy ? 'not-allowed' : 'pointer',
            }}
          >
            Keep Current Starter
          </button>
        </div>

        {/* Current Starter Reference */}
        {currentStarter && (
          <div
            style={{
              padding: 12,
              borderRadius: 8,
              background: '#182232',
              marginBottom: 16,
            }}
          >
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                color: '#97A9C2',
                marginBottom: 8,
              }}
            >
              Your Current {ROLE_LABELS[currentStarter.role]} Starter
            </div>
            <PlayerCard player={currentStarter} compact />
          </div>
        )}

        {/* 5 Replacement Candidates */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {options.map((opt) => {
            const dup = targetRole ? isDuplicateInOtherRole(opt.player.ign, targetRole) : false;
            return (
              <PlayerCard
                key={opt.player.id}
                player={opt.player}
                hideRating
                disabled={busy || dup}
                subtitle={dup ? 'Already on your roster in another role' : opt.sourceTeamName}
                onClick={busy || dup ? undefined : () => onConfirm(opt.player.id)}
              />
            );
          })}
          {options.length === 0 && (
            <div style={{ fontSize: 13, color: '#97A9C2', padding: 14, textAlign: 'center' }}>
              No replacement candidates found for this role. Click &ldquo;Keep Current Starter&rdquo; to continue.
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        maxWidth: 1320,
        margin: '0 auto',
        padding: '16px 20px 60px',
        fontFamily: FONT_BODY,
      }}
    >
      {/* Top Multiplayer Transfer Progress Bar */}
      <div
        style={{
          ...panelStyle,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 16,
          padding: '10px 14px',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            fontWeight: 600,
            color: '#97A9C2',
            marginRight: 4,
          }}
        >
          <Users size={14} strokeWidth={1.75} color="#1D7AFC" />
          <span>Transfer Status</span>
        </div>

        {humanTeams.map((team) => {
          const done = isTeamDone(team);
          const isMe = team.id === myTeam.id;
          return (
            <div
              key={team.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 10px',
                borderRadius: 8,
                border: isMe
                  ? '1px solid rgba(29, 122, 252, 0.55)'
                  : done
                    ? '1px solid rgba(34, 197, 139, 0.35)'
                    : '1px solid #1E2A3B',
                background: isMe ? '#1F2D42' : '#182232',
                color: '#F1F5FA',
                fontSize: 12,
              }}
            >
              <TeamBadge
                logo={team.logo}
                tag={team.tag}
                teamName={team.name}
                useOfficialLogo={!team.isHuman}
                size={22}
              />
              <span
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontWeight: 700,
                  fontSize: 15,
                  letterSpacing: '0.02em',
                }}
              >
                {team.name}
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '2px 7px',
                  borderRadius: 6,
                  background: done
                    ? 'rgba(34, 197, 139, 0.14)'
                    : 'rgba(29, 122, 252, 0.14)',
                  color: done ? '#22C58B' : '#4595FF',
                }}
              >
                {done && <Check size={11} strokeWidth={2} />}
                {done ? 'Ready' : 'Scouting'}
              </span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  color: '#97A9C2',
                }}
              >
                {team.rating.totalOvr} OVR
              </span>
            </div>
          );
        })}
      </div>

      {/* Transfer Window Header Banner */}
      <div
        style={{
          ...panelStyle,
          padding: '18px 24px',
          marginBottom: 22,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 6,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 9,
                background: 'rgba(29, 122, 252, 0.14)',
                border: '1px solid rgba(29, 122, 252, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#4595FF',
                flexShrink: 0,
              }}
            >
              <ArrowRightLeft size={19} strokeWidth={1.75} />
            </div>
            <h1
              style={{
                margin: 0,
                fontFamily: FONT_DISPLAY,
                fontSize: 'clamp(22px, 2.5vw, 28px)',
                fontWeight: 800,
                letterSpacing: '0.02em',
                color: '#F1F5FA',
                lineHeight: 1.1,
              }}
            >
              {isPreSpring ? 'Pre-Spring Transfer Market' : 'Post-MSI Transfer Window'}
            </h1>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 11.5,
                fontWeight: 600,
                padding: '3px 8px',
                borderRadius: 6,
                background: '#182232',
                border: '1px solid #28374E',
                color: '#97A9C2',
              }}
            >
              {isPreSpring ? '5 Player Options' : '5 Options'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 12,
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                padding: '5px 11px',
                borderRadius: 7,
                background: 'rgba(34, 197, 139, 0.12)',
                border: '1px solid rgba(34, 197, 139, 0.35)',
                color: '#22C58B',
              }}
            >
              Budget ${myTeam.budget.toFixed(1)}M
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 12,
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                padding: '5px 11px',
                borderRadius: 7,
                background: '#182232',
                border: '1px solid #28374E',
                color: '#97A9C2',
              }}
            >
              Bench {myTeam.bench.length}/2
            </span>
          </div>
        </div>
        <div style={{ fontSize: 13, color: '#97A9C2' }}>
          {isPreSpring
            ? "Pick 1 starter to upgrade from the league's other RNG-drafted teams (5 options), or keep your roster."
            : 'Upgrade 1 slot before Summer Split. Spin 5 Worlds Teams or poach from 5 League Players.'}
        </div>
        <div style={{ fontSize: 12, color: '#7689A3', marginTop: 4 }}>
          {myTeam.bench.length < 2
            ? `Open bench space (${2 - myTeam.bench.length} slot${2 - myTeam.bench.length === 1 ? '' : 's'} free): replaced starters during Worlds Spin swaps will automatically move to your bench.`
            : 'Your bench is currently full (2/2) — replaced starters during Worlds Spin swaps will be released unless you free a bench slot first.'}
        </div>
      </div>

      {/* Main Split Layout: Left Transfer Action | Right Your Live Minimap */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.42fr) minmax(300px, 0.95fr)',
          gap: 24,
          alignItems: 'start',
        }}
      >
        {/* LEFT COLUMN */}
        <div>
          {/* PRE-SPRING FLOW */}
          {isPreSpring &&
            preSpring.status === 'CHOOSE_ROLE' &&
            renderChooseRoleCards(handlePreSpringSelectRole, () => handlePreSpringConfirm(null))}

          {isPreSpring &&
            preSpring.status === 'CHOOSE_PLAYER' &&
            renderLeaguePlayerOptions(
              preSpring.targetRole,
              preSpring.options,
              handlePreSpringConfirm
            )}

          {isPreSpring &&
            preSpring.status === 'DONE' &&
            renderDoneSummary(preSpring.swappedIn, preSpring.swappedOut)}

          {/* PRE-SUMMER FLOW */}
          {!isPreSpring && preSummer.status === 'CHOOSE_MODE' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Primary Featured Card: WORLDS MAYHEM SPIN (5 TEAMS) */}
              <div
                onClick={() => {
                  if (!busy) handlePreSummerMode('WORLDS_SPIN');
                }}
                style={{
                  ...panelStyle,
                  padding: 22,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  borderColor: 'rgba(29, 122, 252, 0.45)',
                  background: '#111824',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 10,
                        background: 'rgba(29, 122, 252, 0.14)',
                        border: '1px solid rgba(29, 122, 252, 0.4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#4595FF',
                        flexShrink: 0,
                      }}
                    >
                      <Dices size={22} strokeWidth={1.75} />
                    </div>
                    <div>
                      <h2
                        style={{
                          margin: 0,
                          fontFamily: FONT_DISPLAY,
                          fontSize: 23,
                          fontWeight: 800,
                          color: '#F1F5FA',
                        }}
                      >
                        Worlds Mayhem Spin (5 Teams)
                      </h2>
                      <div style={{ fontSize: 12, color: '#4595FF', fontWeight: 600 }}>
                        Featured Transfer Mode
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      padding: '9px 18px',
                      borderRadius: 8,
                      background: '#1D7AFC',
                      border: '1px solid #4595FF',
                      color: '#F1F5FA',
                      fontWeight: 700,
                      fontSize: 13,
                    }}
                  >
                    Spin 5 Teams
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: '#97A9C2', lineHeight: 1.55 }}>
                  Just like the draft, but spin <strong style={{ color: '#F1F5FA' }}>5 historical Worlds teams</strong> instead of
                  3 and swap 1 player onto your roster. Compare exact OVR deltas before locking in.
                </p>
              </div>

              {/* Secondary Card: LEAGUE TRANSFER (5 PLAYERS) */}
              <div
                onClick={() => {
                  if (!busy) handlePreSummerMode('LEAGUE_POACH');
                }}
                style={{
                  ...panelStyle,
                  padding: 20,
                  cursor: busy ? 'not-allowed' : 'pointer',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 10,
                        background: '#182232',
                        border: '1px solid #28374E',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#97A9C2',
                        flexShrink: 0,
                      }}
                    >
                      <ArrowRightLeft size={19} strokeWidth={1.75} />
                    </div>
                    <div>
                      <h3
                        style={{
                          margin: 0,
                          fontFamily: FONT_DISPLAY,
                          fontSize: 21,
                          fontWeight: 800,
                          color: '#F1F5FA',
                        }}
                      >
                        League Transfer (5 Players)
                      </h3>
                      <div style={{ fontSize: 12, color: '#7689A3', fontWeight: 600 }}>
                        Targeted Role Upgrade
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      padding: '8px 14px',
                      borderRadius: 8,
                      border: '1px solid #28374E',
                      background: '#182232',
                      color: '#F1F5FA',
                      fontWeight: 600,
                      fontSize: 12.5,
                    }}
                  >
                    Scout Role
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: '#97A9C2', lineHeight: 1.55 }}>
                  Pick a role and scout 5 players currently on other teams in your home league (
                  {room.settings.homeLeague}).
                </p>
              </div>

              {/* Keep Current Roster / Continuity Card */}
              <div
                onClick={() => {
                  if (!busy) handlePreSummerMode('SKIP');
                }}
                style={{
                  ...panelStyle,
                  padding: '18px 20px',
                  cursor: busy ? 'not-allowed' : 'pointer',
                  borderColor: continuityHint.border,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                    marginBottom: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <SkipForward size={18} strokeWidth={1.75} color={continuityHint.accent} />
                    <span
                      style={{
                        fontFamily: FONT_DISPLAY,
                        fontWeight: 800,
                        fontSize: 19,
                        color: '#F1F5FA',
                      }}
                    >
                      Keep Current Roster (Skip)
                    </span>
                  </div>
                  <span
                    style={{
                      padding: '7px 13px',
                      borderRadius: 8,
                      border: `1px solid ${continuityHint.border}`,
                      background: continuityHint.bg,
                      color: continuityHint.accent,
                      fontWeight: 600,
                      fontSize: 12,
                    }}
                  >
                    Keep 5-Man Core
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 500,
                    color: continuityHint.accent,
                    lineHeight: 1.5,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7,
                  }}
                >
                  <Shield size={14} strokeWidth={1.75} style={{ flexShrink: 0 }} />
                  <span>{continuityHint.text}</span>
                </div>
              </div>
            </div>
          )}

          {/* PRE-SUMMER: SPIN_TEAMS (5 TEAMS GRID OR SELECTED TEAM PLAYERS) */}
          {!isPreSpring && preSummer.status === 'SPIN_TEAMS' && !selectedPreSummerTeam && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    color: '#F1F5FA',
                    fontFamily: FONT_DISPLAY,
                    fontWeight: 800,
                    fontSize: 20,
                  }}
                >
                  <Sparkles size={17} strokeWidth={1.75} color="#4595FF" />
                  <span>Select 1 of 5 Historical Worlds Teams</span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePreSummerMode('SKIP')}
                  style={{
                    padding: '7px 13px',
                    borderRadius: 7,
                    border: '1px solid #28374E',
                    background: '#182232',
                    color: '#97A9C2',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: busy ? 'not-allowed' : 'pointer',
                  }}
                >
                  Keep Roster (Skip)
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                  gap: 14,
                }}
              >
                {preSummer.teamOptions.map((hTeam) => (
                  <div
                    key={hTeam.id}
                    onClick={() => {
                      if (!busy) handlePreSummerSelectTeam(hTeam.id);
                    }}
                    style={{
                      ...panelStyle,
                      padding: 15,
                      cursor: busy ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        marginBottom: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <HistoricalTeamCrest
                          teamName={hTeam.teamName}
                          shortName={hTeam.shortName}
                          primaryColor={hTeam.primaryColor}
                          accentColor={hTeam.accentColor}
                          size={38}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontFamily: FONT_DISPLAY,
                              fontWeight: 800,
                              fontSize: 18,
                              color: '#F1F5FA',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              lineHeight: 1.15,
                            }}
                          >
                            {hTeam.teamName}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              marginTop: 3,
                              flexWrap: 'wrap',
                            }}
                          >
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 11,
                                fontWeight: 600,
                                fontVariantNumeric: 'tabular-nums',
                                color: '#97A9C2',
                              }}
                            >
                              {hTeam.year}
                            </span>
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 10,
                                fontWeight: 600,
                                padding: '1px 5px',
                                borderRadius: 4,
                                background: '#182232',
                                color: '#97A9C2',
                              }}
                            >
                              {hTeam.region}
                            </span>
                            <span style={{ fontSize: 11, color: '#7689A3' }}>
                              {hTeam.worldsResult}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: '#F1F5FA',
                          background: '#1D7AFC',
                          border: '1px solid #4595FF',
                          padding: '5px 10px',
                          borderRadius: 6,
                          flexShrink: 0,
                        }}
                      >
                        Select
                      </span>
                    </div>

                    {/* All 5 Players with Tier Colors (numbers hidden until picked) */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {ROLES.map((role) => {
                        const p = hTeam.players[role];
                        const tier = getTierInfo(p.rating);
                        const dup = isDuplicateInOtherRole(p.ign, role);
                        return (
                          <div
                            key={role}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              padding: '6px 9px',
                              borderRadius: 7,
                              background: '#182232',
                              opacity: dup ? 0.45 : 1,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                              <MiniPlayerAvatar
                                playerId={p.id}
                                ign={p.ign}
                                borderColor={tier.border}
                                textColor={tier.color}
                                size={24}
                              />
                              <RoleIcon role={role} size={14} />
                              <span
                                style={{
                                  fontFamily: FONT_DISPLAY,
                                  fontSize: 15,
                                  fontWeight: 700,
                                  color: '#F1F5FA',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {p.ign}
                              </span>
                            </div>
                            <span
                              title={`${tier.label} Tier`}
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 11,
                                fontWeight: 700,
                                lineHeight: 1,
                                padding: '3px 7px',
                                borderRadius: 4,
                                color: tier.color,
                                background: tier.bg,
                                border: `1px solid ${tier.border}`,
                                flexShrink: 0,
                              }}
                            >
                              {tier.shortLabel}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PRE-SUMMER: PICK 1 PLAYER FROM SELECTED HISTORICAL TEAM */}
          {!isPreSpring && preSummer.status === 'SPIN_TEAMS' && selectedPreSummerTeam && (
            <div style={{ ...panelStyle, padding: 20 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginBottom: 16,
                  flexWrap: 'wrap',
                }}
              >
                <button
                  type="button"
                  onClick={() => setBrowseBackTo5(true)}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 7,
                    border: '1px solid #28374E',
                    background: '#182232',
                    color: '#F1F5FA',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <ArrowLeft size={14} strokeWidth={1.75} />
                  Back to 5 Teams
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <HistoricalTeamCrest
                    teamName={selectedPreSummerTeam.teamName}
                    shortName={selectedPreSummerTeam.shortName}
                    primaryColor={selectedPreSummerTeam.primaryColor}
                    accentColor={selectedPreSummerTeam.accentColor}
                    size={38}
                  />
                  <div>
                    <div
                      style={{
                        fontFamily: FONT_DISPLAY,
                        fontWeight: 800,
                        fontSize: 19,
                        color: '#F1F5FA',
                      }}
                    >
                      {selectedPreSummerTeam.teamName} ({selectedPreSummerTeam.year})
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 10.5,
                          fontWeight: 600,
                          padding: '1px 5px',
                          borderRadius: 4,
                          background: '#182232',
                          color: '#97A9C2',
                        }}
                      >
                        {selectedPreSummerTeam.region}
                      </span>
                      <span style={{ fontSize: 11.5, color: '#7689A3' }}>
                        {selectedPreSummerTeam.worldsResult}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePreSummerMode('SKIP')}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 7,
                    border: '1px solid #28374E',
                    background: '#182232',
                    color: '#97A9C2',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: busy ? 'not-allowed' : 'pointer',
                  }}
                >
                  Keep Roster
                </button>
              </div>

              <div style={{ fontSize: 12.5, color: '#97A9C2', marginBottom: 12 }}>
                Click any player below to swap them into that role on your roster immediately:
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {ROLES.map((role) => {
                  const p = selectedPreSummerTeam.players[role];
                  const current = myTeam.roster[role];
                  const dup = isDuplicateInOtherRole(p.ign, role);
                  return (
                    <PlayerCard
                      key={role}
                      player={p}
                      hideRating
                      disabled={busy || dup}
                      subtitle={
                        dup
                          ? 'Already on your roster in another role'
                          : current
                            ? `Replaces ${current.ign} ('${String(current.year).slice(-2)}, ${current.rating} OVR)`
                            : `Sign as ${ROLE_LABELS[role]}`
                      }
                      onClick={busy || dup ? undefined : () => handlePreSummerPickTeamPlayer(role)}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* PRE-SUMMER: LEAGUE POACH ROLE PICK */}
          {!isPreSpring &&
            preSummer.status === 'CHOOSE_ROLE_FOR_LEAGUE' &&
            renderChooseRoleCards(handlePreSummerSelectLeagueRole, () =>
              handlePreSummerConfirmLeague(null)
            )}

          {/* PRE-SUMMER: LEAGUE POACH 5 PLAYERS */}
          {!isPreSpring &&
            preSummer.status === 'CHOOSE_PLAYER' &&
            renderLeaguePlayerOptions(
              preSummer.targetRole,
              preSummer.playerOptions,
              handlePreSummerConfirmLeague
            )}

          {/* PRE-SUMMER: DONE */}
          {!isPreSpring &&
            preSummer.status === 'DONE' &&
            renderDoneSummary(preSummer.swappedIn, preSummer.swappedOut)}
        </div>

        {/* RIGHT COLUMN: LIVE ROSTER MINIMAP & POWER RATING */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 76 }}>
          <div style={{ ...panelStyle, padding: 16 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <TeamBadge
                  logo={myTeam.logo}
                  tag={myTeam.tag}
                  teamName={myTeam.name}
                  useOfficialLogo={!myTeam.isHuman}
                  size={34}
                />
                <div>
                  <div
                    style={{
                      fontFamily: FONT_DISPLAY,
                      fontWeight: 800,
                      fontSize: 18,
                      color: '#F1F5FA',
                      lineHeight: 1.1,
                    }}
                  >
                    {myTeam.name}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#7689A3' }}>Current Starting 5</div>
                </div>
              </div>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 20,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  color: '#4595FF',
                }}
              >
                {myTeam.rating.totalOvr} OVR
              </span>
            </div>

            <RiftMinimap allyTeam={myTeam} highlightRole={activeHighlightRole} />

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: 8,
                marginTop: 12,
                paddingTop: 10,
                borderTop: '1px solid #1E2A3B',
                fontSize: 12,
                color: '#97A9C2',
              }}
            >
              <span>
                Base Avg{' '}
                <strong
                  style={{
                    fontFamily: FONT_MONO,
                    fontVariantNumeric: 'tabular-nums',
                    color: '#F1F5FA',
                  }}
                >
                  {myTeam.rating.baseAvg.toFixed(1)}
                </strong>
              </span>
              <span style={{ color: '#4595FF' }}>
                Synergy{' '}
                <strong style={{ fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' }}>
                  +{myTeam.rating.synergyBonus.toFixed(1)}
                </strong>
              </span>
              {myFormBonus > 0 && (
                <span
                  style={{
                    color: '#E5B95C',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Flame size={12} strokeWidth={1.75} />
                  In Form{' '}
                  <strong style={{ fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' }}>
                    +{myFormBonus.toFixed(1)}
                  </strong>
                </span>
              )}
              {myCohesionBonus > 0 && (
                <span
                  style={{
                    color: '#22C58B',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Shield size={12} strokeWidth={1.75} />
                  Cohesion{' '}
                  <strong style={{ fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' }}>
                    +{myCohesionBonus.toFixed(1)}
                  </strong>
                </span>
              )}
            </div>

            {(myTeam.rating.synergyNotes.length > 0 || myFormBonus > 0 || myCohesionBonus > 0) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {myTeam.rating.synergyNotes.map((note, idx) => (
                  <span
                    key={`syn-${note}-${idx}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '3px 8px',
                      borderRadius: 6,
                      background: 'rgba(29, 122, 252, 0.12)',
                      border: '1px solid rgba(29, 122, 252, 0.35)',
                      color: '#4595FF',
                    }}
                  >
                    <Sparkles size={11} strokeWidth={1.75} />
                    {note}
                  </span>
                ))}
                {myFormBonus > 0 &&
                  (myFormNotes.length > 0
                    ? myFormNotes
                    : [`In Form (+${myFormBonus.toFixed(1)} OVR)`]
                  ).map((note, idx) => (
                    <span
                      key={`form-${note}-${idx}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 6,
                        background: 'rgba(200, 155, 60, 0.14)',
                        border: '1px solid rgba(200, 155, 60, 0.38)',
                        color: '#E5B95C',
                      }}
                    >
                      <Flame size={11} strokeWidth={1.75} />
                      {note}
                    </span>
                  ))}
                {myCohesionBonus > 0 &&
                  (myCohesionNotes.length > 0
                    ? myCohesionNotes
                    : [`Roster Cohesion (+${myCohesionBonus.toFixed(1)} OVR)`]
                  ).map((note, idx) => (
                    <span
                      key={`coh-${note}-${idx}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 6,
                        background: 'rgba(34, 197, 139, 0.12)',
                        border: '1px solid rgba(34, 197, 139, 0.35)',
                        color: '#22C58B',
                      }}
                    >
                      <Shield size={11} strokeWidth={1.75} />
                      {note}
                    </span>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
