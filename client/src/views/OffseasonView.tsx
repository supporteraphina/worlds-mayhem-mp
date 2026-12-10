import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Dices,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import { CompetitorTeam, ProPlayer, ROLE_LABELS, ROLES, Role, RoomState } from '@shared/types';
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

const FONT_DISPLAY = "'Barlow Condensed', system-ui, sans-serif";
const FONT_BODY = "'Plus Jakarta Sans', system-ui, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";

const SURFACE_1: React.CSSProperties = {
  background: '#111824',
  border: '1px solid #1E2A3B',
  borderRadius: 10,
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
};

const MiniPlayerAvatar: React.FC<{
  playerId: string;
  ign: string;
  borderColor: string;
  bgTint?: string;
  textColor?: string;
  size?: number;
}> = ({ playerId, ign, borderColor, bgTint = '#182232', textColor = '#F1F5FA', size = 28 }) => {
  const src = getPlayerPhotoUrl(playerId, ign);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const showImg = Boolean(src) && failedSrc !== src;
  const isLoaded = Boolean(src) && loadedSrc === src;
  const initials = ign.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || '?';

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: '50%',
        border: `1.5px solid ${borderColor}`,
        background: `radial-gradient(circle at 30% 25%, ${bgTint}, #0B1018 85%)`,
        color: textColor,
        fontFamily: FONT_DISPLAY,
        fontSize: Math.max(10, Math.round(size * 0.4)),
        fontWeight: 700,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      <span aria-hidden={isLoaded} style={{ lineHeight: 1 }}>
        {initials}
      </span>
      {showImg && src && (
        <img
          src={src}
          alt={ign}
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedSrc(src)}
          onError={() => setFailedSrc(src)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'top center',
            display: 'block',
            opacity: isLoaded ? 1 : 0,
            transition: 'opacity 0.16s ease',
          }}
        />
      )}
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
  const [expandedPick, setExpandedPick] = useState<{ teamId: string; role: Role } | null>(null);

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
      const validIds = new Set(rosterPlayers.map((r) => r.player.id));
      setKeptIds((prev) => prev.filter((id) => validIds.has(id)));
    }
  }, [offseason?.status, room.seasonYear]);

  // Auto-scroll to top on offseason.status changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setExpandedPick(null);
  }, [offseason?.status]);

  // Reset inline expanded pick when redraft offer changes
  const offerKey = offseason?.currentOffer?.teams.map((t) => t.id).join(',') ?? '';
  useEffect(() => {
    setExpandedPick(null);
  }, [offerKey]);

  if (!myTeam || !offseason) {
    return (
      <div
        style={{
          ...SURFACE_1,
          maxWidth: 720,
          margin: '36px auto',
          padding: 24,
          textAlign: 'center',
          color: '#97A9C2',
          fontFamily: FONT_BODY,
          fontSize: 14,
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
    setExpandedPick(null);
    await onAction('offseason:spin', { code: room.code, playerId });
  };

  const handleReroll = async () => {
    setExpandedPick(null);
    await onAction('offseason:reroll', { code: room.code, playerId });
  };

  const offer = offseason.currentOffer;

  const handleInlinePick = async (
    historicalTeamId: string,
    role: Role,
    contractYears: 1 | 2 | 3
  ) => {
    if (busy) return;
    if (offer?.selectedTeamId !== historicalTeamId) {
      const selected = await onAction('offseason:selectTeam', {
        code: room.code,
        playerId,
        historicalTeamId,
      });
      if (!selected) return;
    }
    const picked = await onAction('offseason:pickPlayer', {
      code: room.code,
      playerId,
      role,
      contractYears,
    });
    if (picked) {
      setExpandedPick(null);
    }
  };

  const filledRoles = new Set(ROLES.filter((r) => Boolean(myTeam.roster[r])));
  const openRoles = ROLES.filter((r) => !filledRoles.has(r));
  const remainingOpenAfter = Math.max(0, openRoles.length - 1);
  const minReserve = remainingOpenAfter * 0.8;
  const draftedIgns = new Set([
    ...ROLES.map((r) => myTeam.roster[r]?.ign.toLowerCase()).filter(Boolean),
    ...(myTeam.bench ?? []).map((b) => b.ign.toLowerCase()),
  ] as string[]);

  const pendingFriends = humanTeams.filter(
    (t) => t.id !== myTeam.id && t.offseason?.status !== 'DONE'
  );

  const hasProgressionBanner =
    offseason.retiredPlayers.length > 0 || offseason.progressionNotes.length > 0;

  const stepLabel =
    offseason.status === 'KEEPERS'
      ? 'Keepers'
      : offseason.status === 'REDRAFT'
        ? 'Redraft'
        : 'Ready';

  const contractOptions: Array<1 | 2 | 3> = [1, 2, 3];

  return (
    <div style={{ maxWidth: 1380, margin: '0 auto', padding: '12px 18px 48px', fontFamily: FONT_BODY }}>
      {/* Single Compact Broadcast Header Bar */}
      <div
        style={{
          ...SURFACE_1,
          padding: '10px 16px',
          marginBottom: 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        {/* Left: Year & Step */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: offseason.status === 'DONE' ? '#22C58B' : '#1D7AFC',
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontFamily: FONT_DISPLAY,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.02em',
              color: '#F1F5FA',
              lineHeight: 1,
            }}
          >
            Year {room.seasonYear} Offseason
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 11,
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: 5,
              background: offseason.status === 'DONE' ? 'rgba(34, 197, 139, 0.14)' : 'rgba(29, 122, 252, 0.14)',
              border: offseason.status === 'DONE' ? '1px solid rgba(34, 197, 139, 0.35)' : '1px solid rgba(29, 122, 252, 0.35)',
              color: offseason.status === 'DONE' ? '#22C58B' : '#4595FF',
            }}
          >
            {stepLabel}
          </span>
        </div>

        {/* Center: Managers Progress Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexWrap: 'wrap',
            flex: '1 1 auto',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12,
              fontWeight: 600,
              color: '#7689A3',
              marginRight: 2,
            }}
          >
            <Users size={13} strokeWidth={1.75} />
            Managers
          </span>

          {humanTeams.map((team) => {
            const st = team.offseason?.status ?? 'KEEPERS';
            const isMe = team.id === myTeam.id;
            const statusText =
              st === 'DONE' ? 'Ready' : st === 'REDRAFT' ? 'Redraft' : 'Keepers';
            return (
              <div
                key={team.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 9px',
                  borderRadius: 7,
                  border: isMe ? '1px solid #3B5070' : '1px solid #1E2A3B',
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
                  size={18}
                />
                <span style={{ fontWeight: 600 }}>{team.name}</span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    fontFamily: FONT_MONO,
                    fontSize: 10.5,
                    fontWeight: 600,
                    color:
                      st === 'DONE'
                        ? '#22C58B'
                        : st === 'REDRAFT'
                          ? '#4595FF'
                          : '#97A9C2',
                  }}
                >
                  {st === 'DONE' && <Check size={11} strokeWidth={2} />}
                  {statusText}
                </span>
              </div>
            );
          })}
        </div>

        {/* Right: Rerolls & Budget */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {offseason.status === 'REDRAFT' && (
            <>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#97A9C2' }}>
                <RefreshCw size={13} strokeWidth={1.75} color="#97A9C2" />
                <span>Rerolls</span>
                <strong
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 13,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: '#F1F5FA',
                  }}
                >
                  {offseason.rerollsLeft}
                </strong>
              </div>
              <span style={{ width: 1, height: 16, background: '#1E2A3B' }} />
            </>
          )}

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#97A9C2' }}>
            <Coins size={13} strokeWidth={1.75} color="#22C58B" />
            <span>Budget</span>
            <strong
              style={{
                fontFamily: FONT_MONO,
                fontSize: 13.5,
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                color: '#22C58B',
              }}
            >
              ${myTeam.budget.toFixed(1)}M
            </strong>
          </div>
        </div>
      </div>

      {/* Progression & Hall of Fame Retirements Banner */}
      {hasProgressionBanner && (
        <div
          style={{
            ...SURFACE_1,
            padding: '14px 18px',
            marginBottom: 16,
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
                  fontFamily: FONT_DISPLAY,
                  fontSize: 15,
                  fontWeight: 700,
                  color: '#C89B3C',
                  marginBottom: 8,
                }}
              >
                <Crown size={15} strokeWidth={1.75} color="#C89B3C" />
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
                      borderRadius: 8,
                      background: '#182232',
                      border: '1px solid rgba(200, 155, 60, 0.38)',
                    }}
                  >
                    <MiniPlayerAvatar
                      playerId={leg.playerId}
                      ign={leg.ign}
                      borderColor="#C89B3C"
                      bgTint="#2B2313"
                      textColor="#E5B95C"
                      size={32}
                    />
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 13.5,
                          fontWeight: 700,
                          color: '#F1F5FA',
                        }}
                      >
                        <Trophy size={13} strokeWidth={1.75} color="#C89B3C" />
                        <span style={{ fontFamily: FONT_DISPLAY, fontSize: 16 }}>{leg.ign}</span>
                        <span
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 11,
                            color: '#C89B3C',
                            fontWeight: 600,
                          }}
                        >
                          {leg.role} {leg.peakOvr} Peak
                        </span>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          fontFamily: FONT_MONO,
                          fontSize: 11,
                          color: '#97A9C2',
                          marginTop: 2,
                        }}
                      >
                        <span>
                          {leg.seasonsPlayed} Season{leg.seasonsPlayed === 1 ? '' : 's'}
                        </span>
                        <span>
                          {leg.titles} Title{leg.titles === 1 ? '' : 's'}
                        </span>
                        <span>
                          {leg.mvps} MVP{leg.mvps === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {offseason.progressionNotes.length > 0 && (
            <div
              style={{
                paddingTop: offseason.retiredPlayers.length > 0 ? 10 : 0,
                borderTop: offseason.retiredPlayers.length > 0 ? '1px solid #1E2A3B' : 'none',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: '#97A9C2',
                  marginBottom: 8,
                }}
              >
                <TrendingUp size={14} strokeWidth={1.75} color="#4595FF" />
                Offseason Aging &amp; Breakout Report
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {offseason.progressionNotes.map((note, idx) => {
                  const isNeg = note.includes('-');
                  return (
                    <span
                      key={`${note}-${idx}`}
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '3px 9px',
                        borderRadius: 5,
                        background: isNeg
                          ? 'rgba(229, 72, 77, 0.14)'
                          : 'rgba(34, 197, 139, 0.14)',
                        border: isNeg
                          ? '1px solid rgba(229, 72, 77, 0.35)'
                          : '1px solid rgba(34, 197, 139, 0.35)',
                        color: isNeg ? '#FF6B70' : '#22C58B',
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
        <div style={{ ...SURFACE_1, padding: 20 }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              paddingBottom: 14,
              marginBottom: 16,
              borderBottom: '1px solid #1E2A3B',
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: FONT_DISPLAY,
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#F1F5FA',
                }}
              >
                Select Core Keepers
              </h2>
              <div style={{ fontSize: 12.5, color: '#97A9C2', marginTop: 2 }}>
                Protect up to {offseason.maxKeepers} franchise players before the redraft.
                Unselected players enter free agency.
              </div>
            </div>

            <div
              style={{
                padding: '6px 12px',
                borderRadius: 7,
                background: 'rgba(29, 122, 252, 0.14)',
                border: '1px solid rgba(29, 122, 252, 0.4)',
                color: '#4595FF',
                fontFamily: FONT_MONO,
                fontSize: 12.5,
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {keptIds.length} / {offseason.maxKeepers} Selected
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: 12,
              marginBottom: 20,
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
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    cursor: atLimit || busy ? 'not-allowed' : 'pointer',
                    opacity: atLimit ? 0.5 : 1,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '0 2px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <div
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 4,
                          border: isKept
                            ? '1.5px solid #1D7AFC'
                            : '1.5px solid #3B5070',
                          background: isKept ? '#1D7AFC' : '#182232',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#F1F5FA',
                          flexShrink: 0,
                        }}
                      >
                        {isKept && <Check size={12} strokeWidth={2.5} />}
                      </div>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 11,
                          fontWeight: 600,
                          color: slot === 'STARTER' ? '#F1F5FA' : '#97A9C2',
                        }}
                      >
                        {slot === 'STARTER' ? `Starter ${player.role}` : `Bench ${player.role}`}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {player.isProspect && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontFamily: FONT_MONO,
                            fontSize: 10,
                            fontWeight: 600,
                            padding: '2px 7px',
                            borderRadius: 4,
                            background: 'rgba(34, 197, 139, 0.14)',
                            border: '1px solid rgba(34, 197, 139, 0.35)',
                            color: '#22C58B',
                          }}
                        >
                          <Sparkles size={10} strokeWidth={1.75} />
                          Prospect
                        </span>
                      )}
                      {player.wantsTrade && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontFamily: FONT_MONO,
                            fontSize: 10,
                            fontWeight: 600,
                            padding: '2px 7px',
                            borderRadius: 4,
                            background: 'rgba(229, 72, 77, 0.14)',
                            border: '1px solid rgba(229, 72, 77, 0.4)',
                            color: '#FF6B70',
                          }}
                        >
                          <AlertTriangle size={10} strokeWidth={1.75} />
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
                padding: '12px 26px',
                borderRadius: 8,
                border: '1px solid #4595FF',
                background: '#1D7AFC',
                color: '#F1F5FA',
                fontFamily: FONT_BODY,
                fontWeight: 700,
                fontSize: 14,
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.65 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.2)',
              }}
            >
              <ShieldCheck size={17} strokeWidth={1.75} />
              {busy ? 'Locking Keepers...' : 'Lock Keepers & Enter Redraft'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: REDRAFT (3-Column Side-by-Side Broadcast Grid) */}
      {offseason.status === 'REDRAFT' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.85fr) minmax(300px, 0.92fr)',
            gap: 16,
            alignItems: 'start',
          }}
        >
          {/* LEFT STAGE */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            {/* NEED TO SPIN */}
            {!offer && (
              <div
                style={{
                  ...SURFACE_1,
                  padding: '38px 28px',
                  textAlign: 'center',
                  background:
                    'radial-gradient(ellipse at top, rgba(29, 122, 252, 0.12) 0%, #111824 68%)',
                }}
              >
                <div
                  style={{
                    width: 52,
                    height: 52,
                    margin: '0 auto 14px',
                    borderRadius: 12,
                    background: '#182232',
                    border: '1px solid #28374E',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#4595FF',
                  }}
                >
                  <Dices size={24} strokeWidth={1.75} />
                </div>

                <h2
                  style={{
                    margin: '0 0 8px',
                    fontFamily: FONT_DISPLAY,
                    fontSize: 26,
                    fontWeight: 700,
                    color: '#F1F5FA',
                  }}
                >
                  Year {room.seasonYear} Offseason Redraft
                </h2>
                <p
                  style={{
                    margin: '0 auto 22px',
                    maxWidth: 460,
                    fontSize: 13.5,
                    color: '#97A9C2',
                    lineHeight: 1.55,
                  }}
                >
                  Spin 3 historical Worlds teams side by side and sign a starter for one of your{' '}
                  {openRoles.length} open role{openRoles.length === 1 ? '' : 's'}.
                </p>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSpin}
                  style={{
                    padding: '12px 28px',
                    borderRadius: 8,
                    border: '1px solid #4595FF',
                    background: '#1D7AFC',
                    color: '#F1F5FA',
                    fontFamily: FONT_BODY,
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: busy ? 'not-allowed' : 'pointer',
                    opacity: busy ? 0.65 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.2)',
                  }}
                >
                  <Dices size={17} strokeWidth={1.75} />
                  {busy ? 'Spinning...' : 'Spin 3 Teams'}
                </button>
              </div>
            )}

            {/* 3-COLUMN SIDE-BY-SIDE REDRAFT GRID WITH INLINE CONTRACT LOCK-IN */}
            {offer && (
              <>
                <div
                  className="wm-broadcast-grid-3"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: 12,
                    alignItems: 'start',
                  }}
                >
                  {offer.teams.map((hTeam) => {
                    const hasExpandedInTeam = expandedPick?.teamId === hTeam.id;
                    const isChampion = /champion|winner|1st/i.test(hTeam.worldsResult);

                    return (
                      <div
                        key={hTeam.id}
                        style={{
                          ...SURFACE_1,
                          borderColor: hasExpandedInTeam ? '#1D7AFC' : '#1E2A3B',
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                          transition: 'border-color 0.14s ease',
                        }}
                      >
                        {/* Compact Broadcast Header */}
                        <div
                          style={{
                            padding: '11px 12px',
                            background: '#182232',
                            borderBottom: '1px solid #1E2A3B',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            minWidth: 0,
                          }}
                        >
                          <HistoricalTeamCrest
                            teamName={hTeam.teamName}
                            shortName={hTeam.shortName}
                            primaryColor={hTeam.primaryColor}
                            accentColor={hTeam.accentColor}
                            size={36}
                          />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div
                              style={{
                                fontFamily: FONT_DISPLAY,
                                fontWeight: 700,
                                fontSize: 17,
                                lineHeight: 1.15,
                                color: '#F1F5FA',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                              title={hTeam.teamName}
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
                                  fontWeight: 700,
                                  fontVariantNumeric: 'tabular-nums',
                                  color: '#F1F5FA',
                                }}
                              >
                                {hTeam.year}
                              </span>
                              <span
                                style={{
                                  fontFamily: FONT_MONO,
                                  fontSize: 10.5,
                                  fontWeight: 600,
                                  color: '#97A9C2',
                                  padding: '1px 5px',
                                  borderRadius: 4,
                                  background: '#111824',
                                  border: '1px solid #1E2A3B',
                                }}
                              >
                                {hTeam.region}
                              </span>
                              <span
                                style={{
                                  fontSize: 11,
                                  fontWeight: 600,
                                  color: isChampion ? '#C89B3C' : '#7689A3',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                                title={hTeam.worldsResult}
                              >
                                {hTeam.worldsResult}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 5 Clean Vertical Role Rows (TOP -> SUP) */}
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          {ROLES.map((role, idx) => {
                            const p = hTeam.players[role];
                            const isFilled = filledRoles.has(role);
                            const isDupIgn = draftedIgns.has(p.ign.toLowerCase());
                            const dimmed = isFilled || isDupIgn;
                            const tier = getTierInfo(p.rating);
                            const isExpanded =
                              !dimmed &&
                              expandedPick?.teamId === hTeam.id &&
                              expandedPick?.role === role;
                            const annualSalary = getPlayerAnnualSalary(p.rating);

                            return (
                              <div
                                key={role}
                                style={{
                                  borderTop: idx > 0 ? '1px solid #1E2A3B' : 'none',
                                  background: isExpanded ? '#1F2D42' : 'transparent',
                                  transition: 'background 0.12s ease',
                                }}
                              >
                                <button
                                  type="button"
                                  disabled={busy || dimmed}
                                  onClick={() => {
                                    if (busy || dimmed) return;
                                    setExpandedPick((prev) =>
                                      prev && prev.teamId === hTeam.id && prev.role === role
                                        ? null
                                        : { teamId: hTeam.id, role }
                                    );
                                  }}
                                  style={{
                                    width: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                    padding: '8px 11px',
                                    background: 'transparent',
                                    border: 'none',
                                    textAlign: 'left',
                                    cursor: busy || dimmed ? 'not-allowed' : 'pointer',
                                    opacity: dimmed ? 0.36 : 1,
                                    fontFamily: FONT_BODY,
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                                    <MiniPlayerAvatar
                                      playerId={p.id}
                                      ign={p.ign}
                                      borderColor={tier.border}
                                      bgTint={hTeam.primaryColor}
                                      textColor={tier.color}
                                      size={28}
                                    />
                                    <RoleIcon role={role} size={13} />
                                    <div style={{ minWidth: 0 }}>
                                      <div
                                        style={{
                                          fontFamily: FONT_DISPLAY,
                                          fontSize: 15.5,
                                          fontWeight: 700,
                                          lineHeight: 1.15,
                                          color: '#F1F5FA',
                                          whiteSpace: 'nowrap',
                                          overflow: 'hidden',
                                          textOverflow: 'ellipsis',
                                          textDecoration: isFilled ? 'line-through' : 'none',
                                        }}
                                      >
                                        {p.ign}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: 10.5,
                                          fontWeight: 500,
                                          color: '#7689A3',
                                          lineHeight: 1.2,
                                        }}
                                      >
                                        {isFilled
                                          ? 'Filled'
                                          : isDupIgn
                                            ? 'On roster'
                                            : ROLE_LABELS[role]}
                                      </div>
                                    </div>
                                  </div>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                                    <span
                                      style={{
                                        fontFamily: FONT_MONO,
                                        fontSize: 11,
                                        fontWeight: 600,
                                        fontVariantNumeric: 'tabular-nums',
                                        color: '#97A9C2',
                                      }}
                                      title="1-Year base salary"
                                    >
                                      ${annualSalary.toFixed(1)}M
                                    </span>
                                    <span
                                      title={`${tier.label} Tier`}
                                      style={{
                                        fontFamily: FONT_MONO,
                                        fontSize: 10,
                                        fontWeight: 700,
                                        lineHeight: 1,
                                        minWidth: 24,
                                        textAlign: 'center',
                                        padding: '4px 5px',
                                        borderRadius: 4,
                                        color: tier.color,
                                        background: tier.bg,
                                        border: `1px solid ${tier.border}`,
                                      }}
                                    >
                                      {tier.shortLabel}
                                    </span>
                                  </div>
                                </button>

                                {/* Inline 3-Button Contract Bar */}
                                {isExpanded && (
                                  <div
                                    style={{
                                      padding: '7px 10px 9px',
                                      background: '#182232',
                                      borderTop: '1px solid #1E2A3B',
                                      display: 'grid',
                                      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                                      gap: 6,
                                    }}
                                  >
                                    {contractOptions.map((years) => {
                                      const cost = getContractCost(p.rating, years);
                                      const isEmergencyFallback = years === 1 && p.rating < 80;
                                      const unaffordable =
                                        !isEmergencyFallback &&
                                        cost > myTeam.budget - minReserve + 0.001;
                                      const btnDisabled = busy || unaffordable;

                                      return (
                                        <button
                                          key={years}
                                          type="button"
                                          disabled={btnDisabled}
                                          onClick={() => void handleInlinePick(hTeam.id, role, years)}
                                          title={
                                            unaffordable
                                              ? `Costs $${cost.toFixed(1)}M (keep $${minReserve.toFixed(1)}M reserve for remaining ${remainingOpenAfter} slot${remainingOpenAfter === 1 ? '' : 's'})`
                                              : `Sign ${p.ign} for ${years} year${years > 1 ? 's' : ''} ($${cost.toFixed(1)}M)`
                                          }
                                          style={{
                                            padding: '6px 4px',
                                            borderRadius: 6,
                                            border: btnDisabled
                                              ? '1px solid #1E2A3B'
                                              : '1px solid rgba(29, 122, 252, 0.55)',
                                            background: btnDisabled
                                              ? '#111824'
                                              : 'rgba(29, 122, 252, 0.16)',
                                            color: btnDisabled ? '#7689A3' : '#F1F5FA',
                                            fontFamily: FONT_MONO,
                                            fontSize: 11,
                                            fontWeight: 700,
                                            fontVariantNumeric: 'tabular-nums',
                                            cursor: btnDisabled ? 'not-allowed' : 'pointer',
                                            opacity: btnDisabled ? 0.5 : 1,
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: 1,
                                            lineHeight: 1.2,
                                          }}
                                        >
                                          <span>{years}Y</span>
                                          <span
                                            style={{
                                              fontSize: 10,
                                              fontWeight: 600,
                                              color: btnDisabled ? '#7689A3' : '#4595FF',
                                            }}
                                          >
                                            ${cost.toFixed(1)}M
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Compact Bottom Utility Bar */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                    padding: '4px 2px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      fontSize: 11.5,
                      color: '#7689A3',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span>Click any open player to lock in contract length</span>
                    <span style={{ fontFamily: FONT_MONO, color: '#97A9C2' }}>1Y 1x</span>
                    <span style={{ fontFamily: FONT_MONO, color: '#97A9C2' }}>2Y 1.5x</span>
                    <span style={{ fontFamily: FONT_MONO, color: '#97A9C2' }}>3Y 2x</span>
                  </div>

                  <button
                    type="button"
                    disabled={busy || offseason.rerollsLeft <= 0}
                    onClick={handleReroll}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 7,
                      border:
                        offseason.rerollsLeft > 0 ? '1px solid #28374E' : '1px solid #1E2A3B',
                      background: offseason.rerollsLeft > 0 ? '#182232' : '#111824',
                      color: offseason.rerollsLeft > 0 ? '#F1F5FA' : '#7689A3',
                      fontFamily: FONT_BODY,
                      fontWeight: 600,
                      fontSize: 12.5,
                      cursor: busy || offseason.rerollsLeft <= 0 ? 'not-allowed' : 'pointer',
                      opacity: offseason.rerollsLeft > 0 ? 1 : 0.55,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                    }}
                  >
                    <RefreshCw size={13} strokeWidth={1.75} />
                    <span>Reroll 3 Teams</span>
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 11.5,
                        color: '#97A9C2',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      ({offseason.rerollsLeft})
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* RIGHT RAIL: MINIMAP HERO + HAIRLINE ROLE CHECKLIST */}
          <div style={{ position: 'sticky', top: 68 }}>
            <div style={{ ...SURFACE_1, padding: 16 }}>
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
                  <TeamBadge
                    logo={myTeam.logo}
                    tag={myTeam.tag}
                    teamName={myTeam.name}
                    useOfficialLogo={!myTeam.isHuman}
                    size={32}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontFamily: FONT_DISPLAY,
                        fontWeight: 700,
                        fontSize: 17,
                        lineHeight: 1.1,
                        color: '#F1F5FA',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {myTeam.name}
                    </div>
                    <div
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 11,
                        fontVariantNumeric: 'tabular-nums',
                        color: '#7689A3',
                        marginTop: 2,
                      }}
                    >
                      {filledRoles.size}/5 Starters Filled
                    </div>
                  </div>
                </div>
              </div>

              <RiftMinimap allyTeam={myTeam} hideRatings />

              {/* Open Roles Checklist separated by hairline (zero nested bordered boxes) */}
              <div
                style={{
                  marginTop: 14,
                  paddingTop: 12,
                  borderTop: '1px solid #1E2A3B',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                  }}
                >
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: '#97A9C2' }}>
                    Lineup Slots
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 11.5,
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums',
                      color: '#4595FF',
                    }}
                  >
                    {openRoles.length} open
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {ROLES.map((role, idx) => {
                    const p = myTeam.roster[role];
                    return (
                      <div
                        key={role}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '6px 2px',
                          borderTop: idx > 0 ? '1px solid #1E2A3B' : 'none',
                          fontSize: 12.5,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <RoleIcon role={role} size={13} />
                          <span style={{ fontWeight: 600, color: '#97A9C2' }}>
                            {ROLE_LABELS[role]}
                          </span>
                        </div>
                        {p ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontFamily: FONT_DISPLAY,
                              fontSize: 14.5,
                              fontWeight: 700,
                              color: '#22C58B',
                            }}
                          >
                            <Check size={12} strokeWidth={2.2} />
                            {p.ign}
                          </span>
                        ) : (
                          <span
                            style={{
                              fontFamily: FONT_MONO,
                              fontSize: 10.5,
                              fontWeight: 600,
                              color: '#7689A3',
                            }}
                          >
                            Open
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: DONE */}
      {offseason.status === 'DONE' && (
        <div
          style={{
            ...SURFACE_1,
            maxWidth: 820,
            margin: '0 auto',
            padding: 22,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              paddingBottom: 14,
              marginBottom: 14,
              borderBottom: '1px solid #1E2A3B',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle2 size={24} strokeWidth={1.75} color="#22C58B" />
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: FONT_DISPLAY,
                    fontSize: 23,
                    fontWeight: 700,
                    color: '#F1F5FA',
                    lineHeight: 1.1,
                  }}
                >
                  Year {room.seasonYear} Roster Ready
                </h2>
                <div style={{ fontSize: 12.5, color: '#97A9C2', marginTop: 2 }}>
                  {myTeam.name} is locked in for the upcoming season.
                </div>
              </div>
            </div>

            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 13,
                fontVariantNumeric: 'tabular-nums',
                color: '#97A9C2',
              }}
            >
              Base {myTeam.rating.baseAvg.toFixed(1)} + Synergy +{myTeam.rating.synergyBonus.toFixed(1)} ={' '}
              <strong style={{ color: '#F1F5FA', fontSize: 15 }}>{myTeam.rating.totalOvr} OVR</strong>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
            {ROLES.map((role) => {
              const p = myTeam.roster[role];
              if (!p) return null;
              return <PlayerCard key={p.id} player={p} compact delta={p.dynamicDelta} />;
            })}
          </div>

          <div
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              background: pendingFriends.length > 0 ? '#182232' : 'rgba(34, 197, 139, 0.12)',
              border: pendingFriends.length > 0 ? '1px solid #1E2A3B' : '1px solid rgba(34, 197, 139, 0.35)',
              color: pendingFriends.length > 0 ? '#97A9C2' : '#22C58B',
              fontSize: 13,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {pendingFriends.length > 0 ? (
              <>
                <Sparkles size={15} strokeWidth={1.75} color="#4595FF" />
                Waiting for {pendingFriends.map((f) => f.name).join(', ')} to finish their Year{' '}
                {room.seasonYear} offseason...
              </>
            ) : (
              <>
                <CheckCircle2 size={15} strokeWidth={1.75} color="#22C58B" />
                All managers ready. Launching Year {room.seasonYear}...
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
