import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Dices,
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

const cardStyle: React.CSSProperties = {
  background: 'linear-gradient(165deg, rgba(16, 27, 46, 0.94) 0%, rgba(8, 15, 28, 0.97) 100%)',
  border: '1px solid rgba(200, 170, 110, 0.34)',
  borderRadius: 12,
  boxShadow: '0 10px 28px rgba(0, 0, 0, 0.45)',
};

const MiniPlayerAvatar: React.FC<{
  playerId: string;
  ign: string;
  borderColor: string;
  textColor?: string;
  size?: number;
}> = ({ playerId, ign, borderColor, textColor = '#f0e6d2', size = 24 }) => {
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
          background: '#07101f',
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
        background: 'rgba(12, 22, 40, 0.95)',
        color: textColor,
        fontSize: Math.max(8, Math.round(size * 0.36)),
        fontWeight: 800,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        letterSpacing: '0.02em',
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

  if (!myTeam) {
    return (
      <div style={{ maxWidth: 900, margin: '40px auto', padding: 24, textAlign: 'center', color: '#cbd5e1' }}>
        Spectating transfer window...
      </div>
    );
  }

  const isTeamDone = (team: CompetitorTeam) =>
    isPreSpring
      ? team.preSpringTransfer.status === 'DONE'
      : team.preSummerTransfer.status === 'DONE';

  const pendingFriends = humanTeams.filter((t) => !isTeamDone(t) && t.id !== myTeam.id);

  const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
  const takenByOtherManagers = new Set<string>();
  if (isFranchise) {
    for (const hid of room.humanTeamIds) {
      if (hid === myTeam.id) continue;
      const other = room.teams[hid];
      if (!other) continue;
      for (const r of ROLES) {
        const p = other.roster[r];
        if (p) takenByOtherManagers.add(p.ign.toLowerCase());
      }
      for (const b of other.bench ?? []) {
        takenByOtherManagers.add(b.ign.toLowerCase());
      }
    }
  }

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
        text: '🛡️ Keeping your draft roster awards +0.3 Cohesion OVR (and scales up if you make Playoffs!)',
        accent: '#6ee7b7',
        bg: 'rgba(16, 185, 129, 0.1)',
        border: 'rgba(52, 211, 153, 0.38)',
      }
    : myTeam.wonMsi || myTeam.wonSpringSplit || myTeam.wonSpringRegular
      ? {
          text: '🛡️ Championship Core! Keeping your 5-man roster grants +0.8 Cohesion OVR (swapping halves continuity bonus)',
          accent: '#fef08a',
          bg: 'rgba(250, 204, 21, 0.12)',
          border: 'rgba(250, 204, 21, 0.45)',
        }
      : myTeam.madeSpringPlayoffs || myTeam.msiDeepRun
        ? {
            text: '🛡️ Playoff Core! Keeping your roster grants +0.8 Cohesion OVR',
            accent: '#7dd3fc',
            bg: 'rgba(56, 189, 248, 0.12)',
            border: 'rgba(56, 189, 248, 0.4)',
          }
        : {
            text: '🛡️ Roster Continuity! Keeping your 5-man roster grants +0.3 Cohesion OVR',
            accent: '#6ee7b7',
            bg: 'rgba(16, 185, 129, 0.1)',
            border: 'rgba(52, 211, 153, 0.38)',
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
      className="hex-card"
      style={{
        ...cardStyle,
        padding: 24,
        borderColor: 'rgba(52, 211, 153, 0.5)',
        background:
          'radial-gradient(circle at top, rgba(16, 185, 129, 0.14) 0%, rgba(11, 20, 36, 0.97) 65%)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <CheckCircle2 size={28} color="#34d399" />
        <div>
          <h2 style={{ margin: 0, fontFamily: "'Cinzel', serif", fontSize: 21, color: '#f0e6d2' }}>
            {swappedIn && swappedOut ? 'Transfer Completed!' : 'Roster Kept Intact'}
          </h2>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>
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
            <div style={{ fontSize: 11, fontWeight: 700, color: '#34d399', marginBottom: 6 }}>
              SIGNED IN (+)
            </div>
            <PlayerCard
              player={swappedIn}
              selected
              delta={swappedIn.rating - swappedOut.rating}
              subtitle="New Starter"
            />
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#f87171', marginBottom: 6 }}>
              TRADED OUT (−)
            </div>
            <PlayerCard player={swappedOut} disabled subtitle="Previous Starter" />
          </div>
        </div>
      )}

      {pendingFriends.length > 0 ? (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            background: 'rgba(10, 200, 185, 0.1)',
            border: '1px solid rgba(10, 200, 185, 0.35)',
            color: '#99f6e4',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          Waiting for friends still scouting: {pendingFriends.map((f) => f.name).join(', ')}...
        </div>
      ) : (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            background: 'rgba(200, 170, 110, 0.14)',
            border: '1px solid rgba(200, 170, 110, 0.4)',
            color: '#f5dfa4',
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          All managers ready! Launching {isPreSpring ? 'Spring Split' : 'Summer Split'}...
        </div>
      )}
    </div>
  );

  const renderChooseRoleCards = (onSelectRole: (role: Role) => void, onSkip: () => void) => (
    <div className="hex-card" style={{ ...cardStyle, padding: 20 }}>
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
          <h3 style={{ margin: 0, fontFamily: "'Cinzel', serif", fontSize: 17, color: '#f0e6d2' }}>
            SELECT 1 STARTER TO UPGRADE
          </h3>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>
            Click any starter below to scout 5 replacement candidates from other {room.settings.homeLeague} teams
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={onSkip}
          style={{
            padding: '9px 14px',
            borderRadius: 8,
            border: `1px solid ${continuityHint.border}`,
            background: continuityHint.bg,
            color: continuityHint.accent,
            fontWeight: 700,
            fontSize: 12,
            cursor: busy ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <SkipForward size={14} />
          Keep Current Roster (Skip)
        </button>
      </div>

      <div
        style={{
          marginBottom: 14,
          padding: '9px 12px',
          borderRadius: 8,
          background: continuityHint.bg,
          border: `1px solid ${continuityHint.border}`,
          color: continuityHint.accent,
          fontSize: 12,
          fontWeight: 600,
          lineHeight: 1.45,
        }}
      >
        {continuityHint.text}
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
      <div className="hex-card" style={{ ...cardStyle, padding: 20 }}>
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
            <h3 style={{ margin: 0, fontFamily: "'Cinzel', serif", fontSize: 17, color: '#f0e6d2' }}>
              5 SCOUTED {targetRole ? ROLE_LABELS[targetRole].toUpperCase() : ''} OPTIONS
            </h3>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Click any candidate to execute an immediate 1-for-1 swap, or keep your current starter
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onConfirm(null)}
            style={{
              padding: '9px 14px',
              borderRadius: 8,
              border: '1px solid rgba(148, 163, 184, 0.4)',
              background: 'rgba(15, 23, 42, 0.8)',
              color: '#e2e8f0',
              fontWeight: 700,
              fontSize: 12,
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
              borderRadius: 10,
              background: 'rgba(200, 170, 110, 0.08)',
              border: '1px solid rgba(200, 170, 110, 0.32)',
              marginBottom: 16,
            }}
          >
            <div
              style={{
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: '#c8aa6e',
                marginBottom: 6,
              }}
            >
              YOUR CURRENT {ROLE_LABELS[currentStarter.role].toUpperCase()} STARTER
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
            <div style={{ fontSize: 13, color: '#94a3b8', padding: 14, textAlign: 'center' }}>
              No replacement candidates found for this role. Click &ldquo;Keep Current Starter&rdquo; to continue.
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div style={{ maxWidth: 1320, margin: '0 auto', padding: '16px 20px 60px' }}>
      {/* Top Multiplayer Transfer Progress Pills */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 18,
          padding: '10px 14px',
          borderRadius: 10,
          background: 'rgba(8, 15, 28, 0.85)',
          border: '1px solid rgba(200, 170, 110, 0.25)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#94a3b8',
            marginRight: 4,
          }}
        >
          <Users size={14} color="#c8aa6e" />
          Transfer Status:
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
                padding: '6px 12px',
                borderRadius: 999,
                border: isMe
                  ? '1px solid rgba(10, 200, 185, 0.7)'
                  : done
                    ? '1px solid rgba(52, 211, 153, 0.5)'
                    : '1px solid rgba(200, 170, 110, 0.28)',
                background: isMe ? 'rgba(10, 200, 185, 0.14)' : 'rgba(15, 27, 48, 0.85)',
                color: '#f0e6d2',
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
              <span style={{ fontWeight: 700 }}>{team.name}</span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: done ? 'rgba(16, 185, 129, 0.2)' : 'rgba(250, 204, 21, 0.15)',
                  color: done ? '#6ee7b7' : '#fde047',
                }}
              >
                {done ? 'Ready ✓' : 'Scouting...'}
              </span>
              <span
                style={{
                  fontFamily: "'Bebas Neue', sans-serif",
                  fontSize: 15,
                  color: '#38bdf8',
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
        className="hex-card"
        style={{
          ...cardStyle,
          padding: '18px 24px',
          marginBottom: 22,
          borderColor: isPreSpring ? 'rgba(10, 200, 185, 0.5)' : 'rgba(200, 170, 110, 0.55)',
          background: isPreSpring
            ? 'linear-gradient(90deg, rgba(16, 27, 46, 0.96) 0%, rgba(10, 200, 185, 0.14) 55%, rgba(16, 27, 46, 0.96) 100%)'
            : 'linear-gradient(90deg, rgba(16, 27, 46, 0.96) 0%, rgba(200, 170, 110, 0.16) 55%, rgba(16, 27, 46, 0.96) 100%)',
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ArrowRightLeft size={22} color={isPreSpring ? '#0ac8b9' : '#facc15'} />
            <h1
              style={{
                margin: 0,
                fontFamily: "'Cinzel', serif",
                fontSize: 'clamp(18px, 2.4vw, 24px)',
                fontWeight: 800,
                letterSpacing: '0.07em',
                color: '#f0e6d2',
              }}
            >
              {isPreSpring
                ? 'PRE-SPRING TRANSFER MARKET · 5 PLAYER OPTIONS'
                : 'POST-MSI / PRE-SUMMER TRANSFER WINDOW · 5 OPTIONS'}
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: 12,
                fontWeight: 800,
                padding: '4px 11px',
                borderRadius: 999,
                background: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid rgba(52, 211, 153, 0.45)',
                color: '#6ee7b7',
              }}
            >
              Budget: ${myTeam.budget.toFixed(1)}M
            </span>
            <span
              style={{
                fontSize: 12,
                fontWeight: 800,
                padding: '4px 11px',
                borderRadius: 999,
                background: 'rgba(56, 189, 248, 0.14)',
                border: '1px solid rgba(56, 189, 248, 0.45)',
                color: '#bae6fd',
              }}
            >
              Bench: {myTeam.bench.length}/2
            </span>
          </div>
        </div>
        <div style={{ fontSize: 13, color: '#cbd5e1' }}>
          {isPreSpring
            ? "Pick 1 starter to upgrade from the league's other RNG-drafted teams (5 options) — or keep your roster."
            : 'Upgrade 1 slot before Summer Split! Spin 5 Worlds Teams (Worlds Mayhem style) or poach from 5 League Players.'}
        </div>
        <div style={{ fontSize: 12, color: '#93c5fd', marginTop: 6 }}>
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
          {isPreSpring && preSpring.status === 'CHOOSE_ROLE' &&
            renderChooseRoleCards(handlePreSpringSelectRole, () => handlePreSpringConfirm(null))}

          {isPreSpring && preSpring.status === 'CHOOSE_PLAYER' &&
            renderLeaguePlayerOptions(
              preSpring.targetRole,
              preSpring.options,
              handlePreSpringConfirm
            )}

          {isPreSpring && preSpring.status === 'DONE' &&
            renderDoneSummary(preSpring.swappedIn, preSpring.swappedOut)}

          {/* PRE-SUMMER FLOW */}
          {!isPreSpring && preSummer.status === 'CHOOSE_MODE' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Primary Featured Card: WORLDS MAYHEM SPIN (5 TEAMS) */}
              <div
                className="hex-card"
                onClick={() => {
                  if (!busy) handlePreSummerMode('WORLDS_SPIN');
                }}
                style={{
                  ...cardStyle,
                  padding: 24,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  borderColor: 'rgba(200, 170, 110, 0.65)',
                  background:
                    'radial-gradient(ellipse at top right, rgba(200, 170, 110, 0.2) 0%, rgba(16, 27, 46, 0.96) 55%, rgba(8, 15, 28, 0.98) 100%)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 10,
                        background: 'rgba(200, 170, 110, 0.2)',
                        border: '1px solid #c8aa6e',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#f5dfa4',
                      }}
                    >
                      <Dices size={24} />
                    </div>
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.14em', color: '#facc15' }}>
                        {room.settings.gameMode === 'FRANCHISE_MANAGER'
                          ? myTeam.leagueTier === 3
                            ? `FEATURED · ${room.settings.homeLeague} AMATEUR SCOUTING`
                            : myTeam.leagueTier === 2
                              ? `FEATURED · ${room.settings.homeLeague} ACADEMY SCOUTING`
                              : `FEATURED · ${room.settings.homeLeague} PEER SCOUTING`
                          : 'FEATURED · WORLDS MAYHEM STYLE'}
                      </div>
                      <h2 style={{ margin: 0, fontFamily: "'Cinzel', serif", fontSize: 20, color: '#f0e6d2' }}>
                        {room.settings.gameMode === 'FRANCHISE_MANAGER'
                          ? myTeam.leagueTier === 3
                            ? 'AMATEUR ROSTER SPIN (5 TEAMS)'
                            : myTeam.leagueTier === 2
                              ? 'ACADEMY ROSTER SPIN (5 TEAMS)'
                              : 'LEAGUE ROSTER SPIN (5 TEAMS)'
                          : 'WORLDS MAYHEM SPIN (5 TEAMS)'}
                      </h2>
                    </div>
                  </div>
                  <span
                    style={{
                      padding: '8px 16px',
                      borderRadius: 8,
                      background: 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)',
                      color: '#09111f',
                      fontWeight: 900,
                      fontSize: 12,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Spin 5 Teams →
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: '#cbd5e1', lineHeight: 1.55 }}>
                  {room.settings.gameMode === 'FRANCHISE_MANAGER' ? (
                    <>
                      Spin <strong>5 {myTeam.leagueTier === 2 ? `${room.settings.homeLeague} Academy` : `${room.settings.homeLeague} League`} teams</strong> matched to your tier (capped within +6 OVR of your roster) and swap 1 player onto your squad!
                    </>
                  ) : (
                    <>
                      Just like the draft, but spin <strong>5 historical Worlds teams</strong> instead of
                      3 and swap 1 player onto your roster! Compare exact OVR deltas before locking in.
                    </>
                  )}
                </p>
              </div>

              {/* Secondary Card: LEAGUE TRANSFER (5 PLAYERS) */}
              <div
                className="hex-card"
                onClick={() => {
                  if (!busy) handlePreSummerMode('LEAGUE_POACH');
                }}
                style={{
                  ...cardStyle,
                  padding: 22,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  borderColor: 'rgba(10, 200, 185, 0.45)',
                  background:
                    'linear-gradient(145deg, rgba(10, 200, 185, 0.1) 0%, rgba(10, 18, 34, 0.96) 65%)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 10,
                        background: 'rgba(10, 200, 185, 0.16)',
                        border: '1px solid rgba(10, 200, 185, 0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#5eead4',
                      }}
                    >
                      <ArrowRightLeft size={20} />
                    </div>
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.14em', color: '#0ac8b9' }}>
                        TARGETED ROLE UPGRADE
                      </div>
                      <h3 style={{ margin: 0, fontFamily: "'Cinzel', serif", fontSize: 18, color: '#f0e6d2' }}>
                        LEAGUE TRANSFER (5 PLAYERS)
                      </h3>
                    </div>
                  </div>
                  <span
                    style={{
                      padding: '7px 14px',
                      borderRadius: 8,
                      border: '1px solid rgba(10, 200, 185, 0.55)',
                      background: 'rgba(10, 200, 185, 0.14)',
                      color: '#5eead4',
                      fontWeight: 800,
                      fontSize: 12,
                      letterSpacing: '0.07em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Scout Role →
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: '#94a3b8', lineHeight: 1.55 }}>
                  Pick a role and scout 5 players currently on other teams in your home league ({room.settings.homeLeague}).
                </p>
              </div>

              {/* Keep Current Roster / Continuity Card */}
              <div
                className="hex-card"
                onClick={() => {
                  if (!busy) handlePreSummerMode('SKIP');
                }}
                style={{
                  ...cardStyle,
                  padding: '16px 20px',
                  cursor: busy ? 'not-allowed' : 'pointer',
                  borderColor: continuityHint.border,
                  background: `linear-gradient(145deg, ${continuityHint.bg} 0%, rgba(10, 18, 34, 0.96) 72%)`,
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
                    <SkipForward size={18} color={continuityHint.accent} />
                    <span
                      style={{
                        fontFamily: "'Cinzel', serif",
                        fontWeight: 800,
                        fontSize: 15,
                        color: '#f0e6d2',
                        letterSpacing: '0.05em',
                      }}
                    >
                      KEEP CURRENT ROSTER (SKIP)
                    </span>
                  </div>
                  <span
                    style={{
                      padding: '6px 12px',
                      borderRadius: 8,
                      border: `1px solid ${continuityHint.border}`,
                      background: continuityHint.bg,
                      color: continuityHint.accent,
                      fontWeight: 800,
                      fontSize: 11,
                      letterSpacing: '0.07em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Keep 5-Man Core →
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: continuityHint.accent,
                    lineHeight: 1.5,
                  }}
                >
                  {continuityHint.text}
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#f5dfa4', fontWeight: 700, fontSize: 14 }}>
                  <Sparkles size={16} />
                  SELECT 1 OF 5 HISTORICAL WORLDS TEAMS
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePreSummerMode('SKIP')}
                  style={{
                    padding: '7px 13px',
                    borderRadius: 7,
                    border: '1px solid rgba(148, 163, 184, 0.35)',
                    background: 'rgba(15, 23, 42, 0.7)',
                    color: '#cbd5e1',
                    fontSize: 12,
                    fontWeight: 700,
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
                    className="hex-card"
                    onClick={() => {
                      if (!busy) handlePreSummerSelectTeam(hTeam.id);
                    }}
                    style={{
                      ...cardStyle,
                      padding: 15,
                      cursor: busy ? 'not-allowed' : 'pointer',
                      borderColor: 'rgba(200, 170, 110, 0.45)',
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
                              fontFamily: "'Cinzel', serif",
                              fontWeight: 800,
                              fontSize: 15,
                              color: '#f0e6d2',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {hTeam.teamName}
                          </div>
                          <div style={{ fontSize: 11, color: '#c8aa6e' }}>
                            {hTeam.year} · {hTeam.region} · {hTeam.worldsResult}
                          </div>
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          color: '#0ac8b9',
                          background: 'rgba(10, 200, 185, 0.14)',
                          border: '1px solid rgba(10, 200, 185, 0.35)',
                          padding: '4px 8px',
                          borderRadius: 6,
                          flexShrink: 0,
                        }}
                      >
                        SELECT →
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
                              padding: '5px 8px',
                              borderRadius: 7,
                              background: 'rgba(6, 13, 24, 0.82)',
                              border: `1px solid ${dup ? 'rgba(148,163,184,0.15)' : tier.border}`,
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
                                  fontSize: 12,
                                  fontWeight: 700,
                                  color: '#f0e6d2',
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
                                fontFamily: "'Bebas Neue', sans-serif",
                                fontSize: 13,
                                letterSpacing: '0.06em',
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
            <div className="hex-card" style={{ ...cardStyle, padding: 20 }}>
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
                    border: '1px solid rgba(200, 170, 110, 0.4)',
                    background: 'rgba(6, 13, 24, 0.78)',
                    color: '#e6cb8e',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <ArrowLeft size={14} />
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
                    <div style={{ fontFamily: "'Cinzel', serif", fontWeight: 800, fontSize: 16, color: '#f0e6d2' }}>
                      {selectedPreSummerTeam.teamName} ({selectedPreSummerTeam.year})
                    </div>
                    <div style={{ fontSize: 11, color: '#c8aa6e' }}>
                      {selectedPreSummerTeam.region} · {selectedPreSummerTeam.worldsResult}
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
                    border: '1px solid rgba(148, 163, 184, 0.35)',
                    background: 'rgba(15, 23, 42, 0.75)',
                    color: '#cbd5e1',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: busy ? 'not-allowed' : 'pointer',
                  }}
                >
                  Keep Roster
                </button>
              </div>

              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 12 }}>
                Click any player below to swap them into that role on your roster immediately:
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {ROLES.map((role) => {
                  const p = selectedPreSummerTeam.players[role];
                  const current = myTeam.roster[role];
                  const dup = isDuplicateInOtherRole(p.ign, role);
                  const takenByOther = takenByOtherManagers.has(p.ign.toLowerCase());
                  const blocked = dup || takenByOther;
                  return (
                    <PlayerCard
                      key={role}
                      player={p}
                      hideRating
                      disabled={busy || blocked}
                      subtitle={
                        takenByOther
                          ? 'Already signed by another manager'
                          : dup
                            ? 'Already on your roster in another role'
                            : current
                              ? `Replaces ${current.ign} ('${String(current.year).slice(-2)}, ${current.rating} OVR)`
                              : `Sign as ${ROLE_LABELS[role]}`
                      }
                      onClick={busy || blocked ? undefined : () => handlePreSummerPickTeamPlayer(role)}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* PRE-SUMMER: LEAGUE POACH ROLE PICK */}
          {!isPreSpring && preSummer.status === 'CHOOSE_ROLE_FOR_LEAGUE' &&
            renderChooseRoleCards(handlePreSummerSelectLeagueRole, () =>
              handlePreSummerConfirmLeague(null)
            )}

          {/* PRE-SUMMER: LEAGUE POACH 5 PLAYERS */}
          {!isPreSpring && preSummer.status === 'CHOOSE_PLAYER' &&
            renderLeaguePlayerOptions(
              preSummer.targetRole,
              preSummer.playerOptions,
              handlePreSummerConfirmLeague
            )}

          {/* PRE-SUMMER: DONE */}
          {!isPreSpring && preSummer.status === 'DONE' &&
            renderDoneSummary(preSummer.swappedIn, preSummer.swappedOut)}
        </div>

        {/* RIGHT COLUMN: LIVE ROSTER MINIMAP & POWER RATING */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 76 }}>
          <div className="hex-card" style={{ ...cardStyle, padding: 16 }}>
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
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#f0e6d2' }}>
                    {myTeam.name}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>Current Starting 5</div>
                </div>
              </div>
              <span
                style={{
                  fontFamily: "'Bebas Neue', sans-serif",
                  fontSize: 24,
                  color: '#facc15',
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
                borderTop: '1px solid rgba(200, 170, 110, 0.18)',
                fontSize: 12,
                color: '#cbd5e1',
              }}
            >
              <span>Base Avg: <strong>{myTeam.rating.baseAvg.toFixed(1)}</strong></span>
              <span style={{ color: '#0ac8b9' }}>
                Synergy: <strong>+{myTeam.rating.synergyBonus.toFixed(1)}</strong>
              </span>
              {myFormBonus > 0 && (
                <span style={{ color: '#fb923c' }}>
                  🔥 In Form: <strong>+{myFormBonus.toFixed(1)}</strong>
                </span>
              )}
              {myCohesionBonus > 0 && (
                <span style={{ color: '#7dd3fc' }}>
                  🛡️ Cohesion: <strong>+{myCohesionBonus.toFixed(1)}</strong>
                </span>
              )}
            </div>

            {(myTeam.rating.synergyNotes.length > 0 || myFormBonus > 0 || myCohesionBonus > 0) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {myTeam.rating.synergyNotes.map((note, idx) => (
                  <span
                    key={`syn-${note}-${idx}`}
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: 999,
                      background: 'rgba(10, 200, 185, 0.14)',
                      border: '1px solid rgba(10, 200, 185, 0.35)',
                      color: '#5eead4',
                    }}
                  >
                    ✦ {note}
                  </span>
                ))}
                {myFormBonus > 0 &&
                  (myFormNotes.length > 0 ? myFormNotes : [`In Form (+${myFormBonus.toFixed(1)} OVR)`]).map(
                    (note, idx) => (
                      <span
                        key={`form-${note}-${idx}`}
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: 999,
                          background: 'rgba(251, 146, 60, 0.16)',
                          border: '1px solid rgba(251, 146, 60, 0.45)',
                          color: '#fdba74',
                        }}
                      >
                        🔥 {note}
                      </span>
                    )
                  )}
                {myCohesionBonus > 0 &&
                  (myCohesionNotes.length > 0
                    ? myCohesionNotes
                    : [`Roster Cohesion (+${myCohesionBonus.toFixed(1)} OVR)`]
                  ).map((note, idx) => (
                    <span
                      key={`coh-${note}-${idx}`}
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: 999,
                        background: 'rgba(56, 189, 248, 0.14)',
                        border: '1px solid rgba(200, 170, 110, 0.45)',
                        color: '#bae6fd',
                      }}
                    >
                      🛡️ {note}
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
