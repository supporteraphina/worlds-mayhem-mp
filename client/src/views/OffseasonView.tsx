import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Dices,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { CompetitorTeam, ProPlayer, ROLE_LABELS, ROLES, RoomState } from '@shared/types';
import { getContractCost, getPlayerAnnualSalary } from '@shared/rating';
import { getPlayerPhotoUrl } from '@shared/mediaMap';
import { HistoricalTeamCrest, RoleIcon, TeamBadge } from '../components/TeamBadge';
import { PlayerCard, getTierInfo } from '../components/PlayerCard';
import { RiftMinimap } from '../components/RiftMinimap';

export interface OffseasonViewProps {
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
}> = ({ playerId, ign, borderColor, textColor = '#f0e6d2', size = 28 }) => {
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
        fontSize: Math.max(9, Math.round(size * 0.36)),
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

export const OffseasonView: React.FC<OffseasonViewProps> = ({
  room,
  playerId,
  myTeam,
  busy,
  onAction,
}) => {
  const [keptIds, setKeptIds] = useState<string[]>([]);
  const [browseAllTeams, setBrowseAllTeams] = useState<boolean>(false);

  const humanTeams = useMemo(
    () => room.humanTeamIds.map((id) => room.teams[id]).filter(Boolean),
    [room.humanTeamIds, room.teams]
  );

  const offseason = myTeam?.offseason ?? null;

  // All eligible players for keeper selection (starters + bench)
  const rosterPlayers = useMemo(() => {
    if (!myTeam) return [] as Array<{ player: ProPlayer; slot: 'STARTER' | 'BENCH' }>;
    const list: Array<{ player: ProPlayer; slot: 'STARTER' | 'BENCH' }> = [];
    for (const role of ROLES) {
      const p = myTeam.roster[role];
      if (p) list.push({ player: p, slot: 'STARTER' });
    }
    for (const bp of myTeam.bench ?? []) {
      list.push({ player: bp, slot: 'BENCH' });
    }
    return list;
  }, [myTeam]);

  useEffect(() => {
    if (!offseason) return;
    if (offseason.keptPlayerIds.length > 0) {
      setKeptIds(offseason.keptPlayerIds);
    } else if (offseason.status === 'KEEPERS') {
      // Pre-filter any stale IDs if roster changed
      const validIds = new Set(rosterPlayers.map((r) => r.player.id));
      setKeptIds((prev) => prev.filter((id) => validIds.has(id)));
    }
  }, [offseason?.status, room.seasonYear]);

  if (!myTeam || !offseason) {
    return (
      <div
        style={{
          maxWidth: 900,
          margin: '48px auto',
          padding: 28,
          textAlign: 'center',
          color: '#94a3b8',
          ...cardStyle,
        }}
      >
        Spectating Year {room.seasonYear} Offseason...
      </div>
    );
  }

  const toggleKeeper = (id: string) => {
    if (busy || offseason.status !== 'KEEPERS') return;
    setKeptIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= offseason.maxKeepers) {
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleConfirmKeepers = async () => {
    if (busy) return;
    await onAction('offseason:confirmKeepers', {
      code: room.code,
      playerId,
      keptPlayerIds: keptIds,
    });
  };

  const handleSpin = async () => {
    setBrowseAllTeams(false);
    await onAction('offseason:spin', { code: room.code, playerId });
  };

  const handleReroll = async () => {
    setBrowseAllTeams(false);
    await onAction('offseason:reroll', { code: room.code, playerId });
  };

  const handleSelectTeam = async (historicalTeamId: string) => {
    setBrowseAllTeams(false);
    await onAction('offseason:selectTeam', {
      code: room.code,
      playerId,
      historicalTeamId,
    });
  };

  const handlePickPlayer = async (
    role: (typeof ROLES)[number],
    contractYears: 1 | 2 | 3
  ) => {
    setBrowseAllTeams(false);
    await onAction('offseason:pickPlayer', {
      code: room.code,
      playerId,
      role,
      contractYears,
    });
  };

  const offer = offseason.currentOffer;
  const effectiveSelectedTeamId = browseAllTeams ? null : offer?.selectedTeamId ?? null;
  const selectedHistoricalTeam =
    offer && effectiveSelectedTeamId
      ? offer.teams.find((t) => t.id === effectiveSelectedTeamId) ?? null
      : null;

  const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
  const filledRoles = new Set(ROLES.filter((r) => Boolean(myTeam.roster[r])));
  const openRoles = ROLES.filter((r) => !filledRoles.has(r));
  const draftedIgns = new Set([
    ...ROLES.map((r) => myTeam.roster[r]?.ign.toLowerCase()).filter(Boolean),
    ...(myTeam.bench ?? []).map((b) => b.ign.toLowerCase()),
  ] as string[]);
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

  const scoutReportsLeft = offseason.scoutReportsLeft ?? 0;

  const handleScoutTeam = async (historicalTeamId: string) => {
    await onAction('offseason:scoutTeam', {
      code: room.code,
      playerId,
      historicalTeamId,
    });
  };

  const pendingFriends = humanTeams.filter(
    (t) => t.id !== myTeam.id && t.offseason?.status !== 'DONE'
  );

  const hasProgressionBanner =
    offseason.retiredPlayers.length > 0 || offseason.progressionNotes.length > 0;

  return (
    <div style={{ maxWidth: 1320, margin: '0 auto', padding: '16px 20px 64px' }}>
      {/* Top Multiplayer Progress Pills */}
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
          Offseason Progress:
        </div>

        {humanTeams.map((team) => {
          const st = team.offseason?.status ?? 'KEEPERS';
          const isMe = team.id === myTeam.id;
          const label =
            st === 'DONE'
              ? 'Ready ✓'
              : st === 'REDRAFT'
                ? 'Redrafting'
                : 'Picking Keepers';
          return (
            <div
              key={team.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 9,
                padding: '6px 12px',
                borderRadius: 999,
                border: isMe
                  ? '1px solid rgba(10, 200, 185, 0.7)'
                  : st === 'DONE'
                    ? '1px solid rgba(52, 211, 153, 0.5)'
                    : '1px solid rgba(200, 170, 110, 0.3)',
                background: isMe
                  ? 'rgba(10, 200, 185, 0.14)'
                  : 'rgba(15, 27, 48, 0.85)',
                color: '#f0e6d2',
                fontSize: 12,
              }}
            >
              <TeamBadge
                logo={team.logo}
                tag={team.tag}
                teamName={team.name}
                useOfficialLogo={!team.isHuman}
                size={24}
              />
              <span style={{ fontWeight: 700 }}>{team.name}</span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background:
                    st === 'DONE'
                      ? 'rgba(16, 185, 129, 0.2)'
                      : st === 'REDRAFT'
                        ? 'rgba(10, 200, 185, 0.18)'
                        : 'rgba(200, 170, 110, 0.16)',
                  color:
                    st === 'DONE'
                      ? '#6ee7b7'
                      : st === 'REDRAFT'
                        ? '#5eead4'
                        : '#e6cb8e',
                }}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Hextech Header Band */}
      <div
        className="hex-card"
        style={{
          ...cardStyle,
          padding: '16px 24px',
          marginBottom: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          background:
            'linear-gradient(90deg, rgba(16, 27, 46, 0.96) 0%, rgba(200, 170, 110, 0.14) 50%, rgba(16, 27, 46, 0.96) 100%)',
          borderColor: 'rgba(200, 170, 110, 0.5)',
        }}
      >
        <div>
          <div
            style={{
              fontFamily: "'Cinzel', serif",
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: '0.07em',
              color: '#f0e6d2',
            }}
          >
            YEAR {room.seasonYear} OFFSEASON · KEEPERS &amp; REDRAFT
          </div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
            {offseason.status === 'KEEPERS'
              ? `Protect up to ${offseason.maxKeepers} core franchise players before entering the Offseason Redraft.`
              : offseason.status === 'REDRAFT'
                ? `Fill your ${openRoles.length} remaining starting role${openRoles.length === 1 ? '' : 's'} from historical Worlds squads.`
                : `Your Year ${room.seasonYear} championship roster is locked and ready!`}
          </div>
          {offseason.status === 'REDRAFT' && (
            <div style={{ fontSize: 11, color: '#c8aa6e', marginTop: 3, fontWeight: 600 }}>
              1Y = 1x (expires after Year 1) · 2Y = 1.5x · 3Y = 2x (locked 3 yrs)
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '7px 13px',
              borderRadius: 8,
              background: 'rgba(6, 13, 24, 0.85)',
              border: '1px solid rgba(52, 211, 153, 0.45)',
              fontSize: 12,
              color: '#cbd5e1',
            }}
          >
            <Coins size={14} color="#facc15" />
            Budget:{' '}
            <strong
              style={{
                color: '#6ee7b7',
                fontFamily: "'Bebas Neue', sans-serif",
                fontSize: 17,
                letterSpacing: '0.05em',
                lineHeight: 1,
              }}
            >
              ${myTeam.budget.toFixed(1)}M
            </strong>
          </div>

          {offseason.status === 'REDRAFT' && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 13px',
                borderRadius: 8,
                background: 'rgba(6, 13, 24, 0.78)',
                border: '1px solid rgba(10, 200, 185, 0.35)',
                fontSize: 12,
                color: '#cbd5e1',
              }}
            >
              <RefreshCw size={14} color="#0ac8b9" />
              Rerolls Left: <strong style={{ color: '#5eead4' }}>{offseason.rerollsLeft}</strong>
            </div>
          )}
          <div
            style={{
              padding: '7px 14px',
              borderRadius: 8,
              background:
                offseason.status === 'DONE'
                  ? 'rgba(16, 185, 129, 0.2)'
                  : 'rgba(200, 170, 110, 0.18)',
              border:
                offseason.status === 'DONE'
                  ? '1px solid #34d399'
                  : '1px solid rgba(200, 170, 110, 0.5)',
              fontFamily: "'Bebas Neue', sans-serif",
              fontSize: 18,
              letterSpacing: '0.09em',
              color: offseason.status === 'DONE' ? '#6ee7b7' : '#f5dfa4',
            }}
          >
            {offseason.status === 'KEEPERS'
              ? 'STEP 1 · KEEPERS'
              : offseason.status === 'REDRAFT'
                ? 'STEP 2 · REDRAFT'
                : 'STEP 3 · READY'}
          </div>
        </div>
      </div>

      {/* Progression & Retirements Banner */}
      {hasProgressionBanner && (
        <div
          className="hex-card"
          style={{
            ...cardStyle,
            padding: '16px 20px',
            marginBottom: 22,
            borderColor: 'rgba(200, 170, 110, 0.48)',
            background:
              'linear-gradient(135deg, rgba(200, 170, 110, 0.1) 0%, rgba(10, 19, 34, 0.96) 55%, rgba(10, 200, 185, 0.08) 100%)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          {offseason.retiredPlayers.length > 0 && (
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#f5dfa4',
                  marginBottom: 8,
                }}
              >
                <Crown size={14} color="#f5dfa4" />
                Retired Legends Enshrined in the Hall of Fame
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {offseason.retiredPlayers.map((leg) => (
                  <div
                    key={leg.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 12px',
                      borderRadius: 9,
                      background: 'rgba(5, 11, 20, 0.84)',
                      border: '1px solid rgba(200, 170, 110, 0.45)',
                    }}
                  >
                    <MiniPlayerAvatar
                      playerId={leg.playerId}
                      ign={leg.ign}
                      borderColor="#f5dfa4"
                      textColor="#f5dfa4"
                      size={32}
                    />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: '#f0e6d2' }}>
                        🏆 Retired Legend · {leg.ign}{' '}
                        <span style={{ color: '#c8aa6e', fontWeight: 700 }}>
                          ({leg.role} · {leg.peakOvr} Peak OVR)
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>
                        {leg.seasonsPlayed} Season{leg.seasonsPlayed === 1 ? '' : 's'} ·{' '}
                        {leg.titles} Title{leg.titles === 1 ? '' : 's'} · {leg.mvps} MVP
                        {leg.mvps === 1 ? '' : 's'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {offseason.progressionNotes.length > 0 && (
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#5eead4',
                  marginBottom: 8,
                }}
              >
                <TrendingUp size={14} color="#0ac8b9" />
                Offseason Aging &amp; Breakout Report
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {offseason.progressionNotes.map((note, idx) => {
                  const isNeg = note.includes('-');
                  return (
                    <span
                      key={`${note}-${idx}`}
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '4px 10px',
                        borderRadius: 999,
                        background: isNeg
                          ? 'rgba(239, 68, 68, 0.14)'
                          : 'rgba(10, 200, 185, 0.14)',
                        border: isNeg
                          ? '1px solid rgba(248, 113, 113, 0.42)'
                          : '1px solid rgba(10, 200, 185, 0.4)',
                        color: isNeg ? '#fca5a5' : '#5eead4',
                      }}
                    >
                      {note}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 1: KEEPERS SELECTION */}
      {offseason.status === 'KEEPERS' && (
        <div className="hex-card" style={{ ...cardStyle, padding: 22 }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 18,
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: "'Cinzel', serif",
                  fontSize: 18,
                  color: '#f0e6d2',
                  letterSpacing: '0.06em',
                }}
              >
                SELECT YOUR CORE KEEPERS
              </h2>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                Unselected players enter free agency. Players who want a trade may carry tension if
                retained.
              </div>
            </div>

            <div
              style={{
                padding: '7px 14px',
                borderRadius: 999,
                background: 'rgba(10, 200, 185, 0.14)',
                border: '1px solid rgba(10, 200, 185, 0.45)',
                color: '#5eead4',
                fontSize: 13,
                fontWeight: 800,
              }}
            >
              Selected {keptIds.length} / {offseason.maxKeepers} Core Keepers
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: 12,
              marginBottom: 22,
            }}
          >
            {rosterPlayers.map(({ player, slot }) => {
              const isKept = keptIds.includes(player.id);
              const atLimit = !isKept && keptIds.length >= offseason.maxKeepers;

              return (
                <div
                  key={player.id}
                  onClick={() => {
                    if (!atLimit && !busy) toggleKeeper(player.id);
                  }}
                  style={{
                    position: 'relative',
                    padding: 10,
                    borderRadius: 11,
                    background: isKept
                      ? 'rgba(10, 200, 185, 0.12)'
                      : 'rgba(6, 13, 24, 0.7)',
                    border: isKept
                      ? '1.5px solid rgba(10, 200, 185, 0.7)'
                      : '1px solid rgba(148, 163, 184, 0.2)',
                    cursor: atLimit || busy ? 'not-allowed' : 'pointer',
                    opacity: atLimit ? 0.55 : 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 5,
                          border: isKept
                            ? '1.5px solid #0ac8b9'
                            : '1.5px solid rgba(148, 163, 184, 0.45)',
                          background: isKept ? '#0ac8b9' : 'rgba(5, 11, 20, 0.8)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#050b14',
                          flexShrink: 0,
                        }}
                      >
                        {isKept && <Check size={14} strokeWidth={3} />}
                      </div>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          color: slot === 'STARTER' ? '#c8aa6e' : '#38bdf8',
                        }}
                      >
                        {slot === 'STARTER' ? `Starter · ${player.role}` : `Bench · ${player.role}`}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {player.isProspect && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: 'rgba(16, 185, 129, 0.18)',
                            border: '1px solid rgba(52, 211, 153, 0.45)',
                            color: '#6ee7b7',
                          }}
                        >
                          🌟 Prospect
                        </span>
                      )}
                      {player.wantsTrade && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: 'rgba(239, 68, 68, 0.18)',
                            border: '1px solid rgba(248, 113, 113, 0.55)',
                            color: '#fca5a5',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <AlertTriangle size={11} />
                          Wants Trade
                        </span>
                      )}
                    </div>
                  </div>

                  <PlayerCard
                    player={player}
                    selected={isKept}
                    delta={player.dynamicDelta}
                  />
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmKeepers}
              style={{
                padding: '14px 32px',
                borderRadius: 10,
                border: '1.5px solid #f5dfa4',
                background: 'linear-gradient(135deg, #c8aa6e 0%, #9b7a3c 100%)',
                color: '#06111e',
                fontFamily: "'Cinzel', serif",
                fontWeight: 900,
                fontSize: 15,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                cursor: busy ? 'not-allowed' : 'pointer',
                boxShadow: '0 0 26px rgba(200, 170, 110, 0.35)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 9,
              }}
            >
              <ShieldCheck size={18} />
              {busy ? 'Locking Keepers...' : 'Lock Keepers & Enter Offseason Redraft'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: REDRAFT (Split Layout matching DraftView) */}
      {offseason.status === 'REDRAFT' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.38fr) minmax(320px, 1fr)',
            gap: 24,
            alignItems: 'start',
          }}
        >
          {/* LEFT STAGE */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* NEED TO SPIN */}
            {!offer && (
              <div
                className="hex-card"
                style={{
                  ...cardStyle,
                  padding: '50px 28px',
                  textAlign: 'center',
                  background:
                    'radial-gradient(ellipse at center, rgba(10, 200, 185, 0.14) 0%, rgba(11, 20, 36, 0.96) 65%)',
                  borderColor: 'rgba(200, 170, 110, 0.5)',
                }}
              >
                <div
                  style={{
                    width: 68,
                    height: 68,
                    margin: '0 auto 16px',
                    borderRadius: '50%',
                    background:
                      'linear-gradient(135deg, rgba(200, 170, 110, 0.2), rgba(10, 200, 185, 0.2))',
                    border: '2px solid rgba(200, 170, 110, 0.6)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#f5dfa4',
                  }}
                >
                  <Dices size={32} />
                </div>

                <h2
                  style={{
                    margin: '0 0 8px',
                    fontFamily: "'Cinzel', serif",
                    fontSize: 23,
                    color: '#f0e6d2',
                    letterSpacing: '0.07em',
                  }}
                >
                  YEAR {room.seasonYear} OFFSEASON REDRAFT SPIN
                </h2>
                <p
                  style={{
                    margin: '0 auto 24px',
                    maxWidth: 440,
                    fontSize: 13,
                    color: '#94a3b8',
                    lineHeight: 1.6,
                  }}
                >
                  Spin to reveal 3 historical Worlds teams. Select 1 squad and draft a starter into
                  one of your {openRoles.length} open role{openRoles.length === 1 ? '' : 's'}.
                </p>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSpin}
                  style={{
                    padding: '15px 44px',
                    borderRadius: 10,
                    border: '1.5px solid #f5dfa4',
                    background: 'linear-gradient(135deg, #c8aa6e 0%, #0ac8b9 100%)',
                    color: '#06111e',
                    fontFamily: "'Cinzel', serif",
                    fontWeight: 900,
                    fontSize: 17,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    cursor: busy ? 'not-allowed' : 'pointer',
                    boxShadow:
                      '0 0 30px rgba(10, 200, 185, 0.35), 0 0 18px rgba(200, 170, 110, 0.3)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <Sparkles size={19} />
                  {busy ? 'Spinning...' : 'SPIN'}
                </button>
              </div>
            )}

            {/* CHOOSE 1 OF 3 HISTORICAL TEAMS */}
            {offer && !selectedHistoricalTeam && (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {offer.teams.map((hTeam) => {
                    const availableCount = ROLES.filter((role) => {
                      const ign = hTeam.players[role].ign.toLowerCase();
                      return (
                        !filledRoles.has(role) &&
                        !draftedIgns.has(ign) &&
                        !takenByOtherManagers.has(ign)
                      );
                    }).length;

                    return (
                      <div
                        key={hTeam.id}
                        className="hex-card"
                        onClick={() => {
                          if (!busy && availableCount > 0) void handleSelectTeam(hTeam.id);
                        }}
                        style={{
                          ...cardStyle,
                          position: 'relative',
                          padding: 18,
                          cursor: busy || availableCount === 0 ? 'not-allowed' : 'pointer',
                          borderColor: 'rgba(200, 170, 110, 0.45)',
                          opacity: availableCount === 0 ? 0.55 : 1,
                        }}
                      >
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
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <HistoricalTeamCrest
                              teamName={hTeam.teamName}
                              shortName={hTeam.shortName}
                              primaryColor={hTeam.primaryColor}
                              accentColor={hTeam.accentColor}
                              size={44}
                            />
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span
                                  style={{
                                    fontFamily: "'Cinzel', serif",
                                    fontWeight: 800,
                                    fontSize: 16,
                                    color: '#f0e6d2',
                                  }}
                                >
                                  {hTeam.teamName}
                                </span>
                                <span
                                  style={{
                                    fontFamily: "'Bebas Neue', sans-serif",
                                    fontSize: 15,
                                    letterSpacing: '0.08em',
                                    color:
                                      isFranchise && hTeam.id.startsWith('regen-team-')
                                        ? '#f5dfa4'
                                        : '#0ac8b9',
                                    background:
                                      isFranchise && hTeam.id.startsWith('regen-team-')
                                        ? 'rgba(200, 170, 110, 0.18)'
                                        : 'rgba(10, 200, 185, 0.14)',
                                    padding: '1px 8px',
                                    borderRadius: 4,
                                  }}
                                >
                                  {isFranchise
                                    ? hTeam.id.startsWith('regen-team-')
                                      ? 'PROSPECTS'
                                      : 'CURRENT'
                                    : hTeam.year}
                                </span>
                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 800,
                                    color: '#cbd5e1',
                                    background: 'rgba(148, 163, 184, 0.16)',
                                    padding: '2px 7px',
                                    borderRadius: 4,
                                  }}
                                >
                                  {hTeam.region}
                                </span>
                              </div>
                              <div style={{ fontSize: 12, color: '#c8aa6e', marginTop: 2, fontWeight: 600 }}>
                                {hTeam.worldsResult}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            {isFranchise && (() => {
                              const isTeamScouted = ROLES.every((r) => Boolean(hTeam.players[r].scouted));
                              return (
                                <button
                                  type="button"
                                  disabled={busy || isTeamScouted || scoutReportsLeft <= 0}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleScoutTeam(hTeam.id);
                                  }}
                                  style={{
                                    padding: '6px 11px',
                                    borderRadius: 6,
                                    background: isTeamScouted
                                      ? 'rgba(52, 211, 153, 0.14)'
                                      : scoutReportsLeft > 0
                                        ? 'rgba(10, 200, 185, 0.16)'
                                        : 'rgba(15, 23, 42, 0.5)',
                                    border: isTeamScouted
                                      ? '1px solid rgba(52, 211, 153, 0.45)'
                                      : scoutReportsLeft > 0
                                        ? '1px solid rgba(10, 200, 185, 0.55)'
                                        : '1px solid rgba(148, 163, 184, 0.2)',
                                    color: isTeamScouted
                                      ? '#6ee7b7'
                                      : scoutReportsLeft > 0
                                        ? '#5eead4'
                                        : '#64748b',
                                    fontSize: 11,
                                    fontWeight: 800,
                                    letterSpacing: '0.06em',
                                    textTransform: 'uppercase',
                                    cursor:
                                      busy || isTeamScouted || scoutReportsLeft <= 0
                                        ? 'not-allowed'
                                        : 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5,
                                  }}
                                >
                                  <Search size={12} />
                                  {isTeamScouted ? 'Scouted ✓' : `Scout Upside (${scoutReportsLeft})`}
                                </button>
                              );
                            })()}

                            <span
                              style={{
                                padding: '6px 12px',
                                borderRadius: 6,
                                background: 'rgba(200, 170, 110, 0.18)',
                                border: '1px solid rgba(200, 170, 110, 0.5)',
                                color: '#f5dfa4',
                                fontSize: 11,
                                fontWeight: 800,
                                letterSpacing: '0.07em',
                                textTransform: 'uppercase',
                              }}
                            >
                              Select Team →
                            </span>
                          </div>
                        </div>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                            gap: 8,
                          }}
                        >
                          {ROLES.map((role) => {
                            const p = hTeam.players[role];
                            const isFilled = filledRoles.has(role);
                            const isDupIgn = draftedIgns.has(p.ign.toLowerCase());
                            const isTakenByOther = takenByOtherManagers.has(p.ign.toLowerCase());
                            const dimmed = isFilled || isDupIgn || isTakenByOther;
                            const tier = getTierInfo(p.rating);

                            return (
                              <div
                                key={role}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 6,
                                  padding: '7px 9px',
                                  borderRadius: 8,
                                  background: dimmed
                                    ? 'rgba(6, 12, 24, 0.4)'
                                    : 'rgba(6, 13, 24, 0.85)',
                                  border: dimmed
                                    ? '1px solid rgba(148, 163, 184, 0.14)'
                                    : `1px solid ${tier.border}`,
                                  opacity: dimmed ? 0.42 : 1,
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                                  <MiniPlayerAvatar
                                    playerId={p.id}
                                    ign={p.ign}
                                    borderColor={tier.border}
                                    textColor={tier.color}
                                    size={26}
                                  />
                                  <RoleIcon role={role} size={13} />
                                  <div style={{ minWidth: 0 }}>
                                    <div
                                      style={{
                                        fontSize: 12,
                                        fontWeight: 700,
                                        color: '#f0e6d2',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        textDecoration:
                                          isFilled || isTakenByOther ? 'line-through' : 'none',
                                      }}
                                    >
                                      {p.ign}
                                    </div>
                                    <div
                                      style={{
                                        fontSize: 9,
                                        color: isTakenByOther ? '#f87171' : '#94a3b8',
                                        fontWeight: isTakenByOther ? 800 : 400,
                                      }}
                                    >
                                      {isFilled
                                        ? 'FILLED'
                                        : isTakenByOther
                                          ? 'TAKEN'
                                          : isDupIgn
                                            ? 'DUPLICATE'
                                            : isFranchise && p.age
                                              ? `${ROLE_LABELS[role]} · ${p.age}y`
                                              : ROLE_LABELS[role]}
                                    </div>
                                    {isFranchise && !isFilled && !isTakenByOther && !isDupIgn && (
                                      <div
                                        style={{
                                          fontSize: 9,
                                          marginTop: 1,
                                          fontWeight: 800,
                                          color: p.scouted
                                            ? (p.potential ?? 0) >= 94
                                              ? '#facc15'
                                              : (p.potential ?? 0) >= 91
                                                ? '#5eead4'
                                                : (p.potential ?? 0) >= 88
                                                  ? '#6ee7b7'
                                                  : '#cbd5e1'
                                            : '#64748b',
                                        }}
                                      >
                                        {p.scouted && p.potential
                                          ? `${p.scoutGrade ?? 'A'} · ${p.potential} POT`
                                          : 'Upside: ???'}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                                  <span
                                    style={{
                                      fontSize: 10,
                                      fontWeight: 700,
                                      color: '#94a3b8',
                                      whiteSpace: 'nowrap',
                                    }}
                                    title="Base 1-Year Annual Salary"
                                  >
                                    ${getPlayerAnnualSalary(p.rating).toFixed(1)}M
                                  </span>
                                  <span
                                    title={`${tier.label} Tier`}
                                    style={{
                                      fontFamily: "'Bebas Neue', sans-serif",
                                      fontSize: 13,
                                      letterSpacing: '0.06em',
                                      lineHeight: 1,
                                      padding: '4px 7px',
                                      borderRadius: 5,
                                      color: tier.color,
                                      background: tier.bg,
                                      border: `1px solid ${tier.border}`,
                                      flexShrink: 0,
                                    }}
                                  >
                                    {tier.shortLabel}
                                  </span>
                                </div>
                              </div>
                            );
                          })}

                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'center',
                              alignItems: 'center',
                              padding: '7px 9px',
                              borderRadius: 8,
                              background: 'rgba(10, 200, 185, 0.08)',
                              border: '1px dashed rgba(10, 200, 185, 0.3)',
                              fontSize: 11,
                              color: '#5eead4',
                              fontWeight: 700,
                              textAlign: 'center',
                            }}
                          >
                            <span>
                              {availableCount} Open Slot{availableCount === 1 ? '' : 's'}
                            </span>
                            <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 500 }}>
                              Click card to pick
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Reroll Button */}
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}>
                  <button
                    type="button"
                    disabled={busy || offseason.rerollsLeft <= 0}
                    onClick={handleReroll}
                    style={{
                      padding: '12px 28px',
                      borderRadius: 8,
                      border:
                        offseason.rerollsLeft > 0
                          ? '1px solid rgba(10, 200, 185, 0.65)'
                          : '1px solid rgba(148, 163, 184, 0.25)',
                      background:
                        offseason.rerollsLeft > 0
                          ? 'rgba(10, 200, 185, 0.14)'
                          : 'rgba(15, 23, 42, 0.6)',
                      color: offseason.rerollsLeft > 0 ? '#5eead4' : '#64748b',
                      fontWeight: 800,
                      fontSize: 13,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      cursor: busy || offseason.rerollsLeft <= 0 ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <RefreshCw size={15} />
                    REROLL ({offseason.rerollsLeft} left)
                  </button>
                </div>
              </>
            )}

            {/* PICK 1 OPEN STARTER ROLE FROM SELECTED TEAM */}
            {offer && selectedHistoricalTeam && (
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
                    onClick={() => setBrowseAllTeams(true)}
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
                    Back to 3 Teams
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <HistoricalTeamCrest
                      teamName={selectedHistoricalTeam.teamName}
                      shortName={selectedHistoricalTeam.shortName}
                      primaryColor={selectedHistoricalTeam.primaryColor}
                      accentColor={selectedHistoricalTeam.accentColor}
                      size={38}
                    />
                    <div>
                      <div
                        style={{
                          fontFamily: "'Cinzel', serif",
                          fontWeight: 800,
                          fontSize: 16,
                          color: '#f0e6d2',
                        }}
                      >
                        {selectedHistoricalTeam.teamName} ({selectedHistoricalTeam.year})
                      </div>
                      <div style={{ fontSize: 11, color: '#c8aa6e' }}>
                        {selectedHistoricalTeam.region} · {selectedHistoricalTeam.worldsResult}
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 12 }}>
                  Choose a contract length to draft into your Year {room.seasonYear} lineup (Budget:{' '}
                  <strong style={{ color: '#6ee7b7' }}>${myTeam.budget.toFixed(1)}M</strong>):
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {(() => {
                    const remainingOpenAfter = openRoles.length - 1;
                    const minReserve = remainingOpenAfter * 0.8;
                    const contractOptions: Array<1 | 2 | 3> = [1, 2, 3];

                    return openRoles.map((role) => {
                      const player = selectedHistoricalTeam.players[role];
                      const isDuplicate = draftedIgns.has(player.ign.toLowerCase());
                      const isTakenByOther = takenByOtherManagers.has(player.ign.toLowerCase());
                      const isBlocked = isDuplicate || isTakenByOther;
                      return (
                        <div
                          key={role}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                            padding: 10,
                            borderRadius: 10,
                            background: 'rgba(6, 13, 24, 0.65)',
                            border: '1px solid rgba(200, 170, 110, 0.22)',
                          }}
                        >
                          <PlayerCard
                            player={player}
                            hideRating
                            disabled={busy || isBlocked}
                            subtitle={
                              isTakenByOther
                                ? 'Already signed by another manager — unavailable'
                                : isDuplicate
                                  ? 'Already on your roster — duplicate disabled'
                                  : isFranchise
                                    ? `${selectedHistoricalTeam.teamName} · ${ROLE_LABELS[role]}${player.age ? ` · Age ${player.age}` : ''}${
                                        player.scouted && player.potential
                                          ? ` · ${player.scoutGrade ?? 'A'} Upside (${player.potential} POT)`
                                          : ' · Unscouted Upside'
                                      }`
                                    : `${selectedHistoricalTeam.teamName} '${String(selectedHistoricalTeam.year).slice(-2)} · ${ROLE_LABELS[role]}`
                            }
                          />

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                              gap: 8,
                            }}
                          >
                            {contractOptions.map((years) => {
                              const cost = getContractCost(player.rating, years);
                              const isEmergencyFallback = years === 1 && player.rating < 80;
                              const unaffordable =
                                !isEmergencyFallback && cost > myTeam.budget - minReserve + 0.001;
                              const btnDisabled = busy || isBlocked || unaffordable;
                              const isLongest = years === 3;
                              const isMid = years === 2;

                              return (
                                <button
                                  key={years}
                                  type="button"
                                  disabled={btnDisabled}
                                  onClick={() => void handlePickPlayer(role, years)}
                                  title={
                                    isTakenByOther
                                      ? `${player.ign} is already signed by another manager`
                                      : isDuplicate
                                        ? `${player.ign} is already on your roster`
                                      : unaffordable
                                        ? `Costs $${cost.toFixed(1)}M (must keep $${minReserve.toFixed(1)}M reserve for remaining ${remainingOpenAfter} slot${remainingOpenAfter === 1 ? '' : 's'})`
                                        : years === 1
                                          ? `Sign for 1 year ($${cost.toFixed(1)}M) — expires after Year 1`
                                          : years === 2
                                            ? `Sign for 2 years ($${cost.toFixed(1)}M) — locked for 2 seasons`
                                            : `Sign for 3 years ($${cost.toFixed(1)}M) — locked for 3 seasons`
                                  }
                                  style={{
                                    padding: '8px 10px',
                                    borderRadius: 7,
                                    border: btnDisabled
                                      ? '1px solid rgba(148, 163, 184, 0.2)'
                                      : isLongest
                                        ? '1px solid rgba(10, 200, 185, 0.65)'
                                        : isMid
                                          ? '1px solid rgba(200, 170, 110, 0.6)'
                                          : '1px solid rgba(148, 163, 184, 0.45)',
                                    background: btnDisabled
                                      ? 'rgba(15, 23, 42, 0.5)'
                                      : isLongest
                                        ? 'rgba(10, 200, 185, 0.16)'
                                        : isMid
                                          ? 'rgba(200, 170, 110, 0.16)'
                                          : 'rgba(30, 41, 59, 0.72)',
                                    color: btnDisabled
                                      ? '#64748b'
                                      : isLongest
                                        ? '#5eead4'
                                        : isMid
                                          ? '#f5dfa4'
                                          : '#e2e8f0',
                                    fontWeight: 800,
                                    fontSize: 12,
                                    letterSpacing: '0.03em',
                                    cursor: btnDisabled ? 'not-allowed' : 'pointer',
                                    opacity: btnDisabled ? 0.55 : 1,
                                    textAlign: 'center',
                                  }}
                                >
                                  {years} Yr · ${cost.toFixed(1)}M
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT PANEL: LIVE MINIMAP & OPEN ROLES CHECKLIST */}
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
                    <div style={{ fontSize: 11, color: '#94a3b8' }}>
                      {filledRoles.size} / 5 Starters Filled
                    </div>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    color: '#5eead4',
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: 'rgba(10, 200, 185, 0.14)',
                    border: '1px solid rgba(10, 200, 185, 0.35)',
                  }}
                >
                  Redrafting
                </span>
              </div>

              <RiftMinimap allyTeam={myTeam} hideRatings />
            </div>

            {/* Open Roles Checklist */}
            <div className="hex-card" style={{ ...cardStyle, padding: 16 }}>
              <div
                style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  color: '#c8aa6e',
                  marginBottom: 10,
                }}
              >
                ROSTER CHECKLIST
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {ROLES.map((role) => {
                  const p = myTeam.roster[role];
                  return (
                    <div
                      key={role}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '7px 10px',
                        borderRadius: 8,
                        background: p
                          ? 'rgba(16, 185, 129, 0.1)'
                          : 'rgba(6, 13, 24, 0.72)',
                        border: p
                          ? '1px solid rgba(52, 211, 153, 0.35)'
                          : '1px dashed rgba(200, 170, 110, 0.35)',
                        fontSize: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <RoleIcon role={role} size={14} />
                        <span style={{ fontWeight: 700, color: '#cbd5e1' }}>
                          {ROLE_LABELS[role]}
                        </span>
                      </div>
                      {p ? (
                        <span style={{ color: '#6ee7b7', fontWeight: 700 }}>
                          ✓ {p.ign}
                        </span>
                      ) : (
                        <span style={{ color: '#f5dfa4', fontSize: 11, fontWeight: 700 }}>
                          OPEN SLOT
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: DONE */}
      {offseason.status === 'DONE' && (
        <div
          className="hex-card"
          style={{
            ...cardStyle,
            maxWidth: 840,
            margin: '0 auto',
            padding: 26,
            borderColor: 'rgba(52, 211, 153, 0.55)',
            background:
              'radial-gradient(circle at top, rgba(16, 185, 129, 0.14) 0%, rgba(10, 19, 34, 0.97) 65%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
            <CheckCircle2 size={32} color="#34d399" />
            <div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: "'Cinzel', serif",
                  fontSize: 22,
                  color: '#f0e6d2',
                }}
              >
                Year {room.seasonYear} Roster Ready!
              </h2>
              <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 2 }}>
                {myTeam.name} enters Year {room.seasonYear} at{' '}
                <strong style={{ color: '#f5dfa4' }}>{myTeam.rating.totalOvr} Total OVR</strong>{' '}
                (Base {myTeam.rating.baseAvg.toFixed(1)} + Synergy +
                {myTeam.rating.synergyBonus.toFixed(1)})
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
            {ROLES.map((role) => {
              const p = myTeam.roster[role];
              if (!p) return null;
              return <PlayerCard key={p.id} player={p} compact delta={p.dynamicDelta} />;
            })}
          </div>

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
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <Sparkles size={16} />
              Waiting for {pendingFriends.map((f) => f.name).join(', ')} to finish their Year{' '}
              {room.seasonYear} offseason...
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
              All managers ready! Launching Year {room.seasonYear}...
            </div>
          )}
        </div>
      )}
    </div>
  );
};
