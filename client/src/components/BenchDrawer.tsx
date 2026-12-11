import React, { useMemo } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Banknote,
  Coins,
  PlusCircle,
  Search,
  Sparkles,
  Store,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CompetitorTeam,
  ProPlayer,
  ROLE_LABELS,
  ROLES,
  RoomState,
} from '@shared/types';
import { PlayerCard } from './PlayerCard';
import { TeamBadge } from './TeamBadge';

export interface BenchDrawerProps {
  room: RoomState;
  myTeam: CompetitorTeam;
  playerId: string;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
  onClose: () => void;
}

const FONT_SERIF = "var(--font-serif, 'Cinzel', serif)";
const FONT_DISPLAY = "var(--font-display, 'Bebas Neue', sans-serif)";
const FONT_UI = "var(--font-sans, 'Inter', -apple-system, BlinkMacSystemFont, sans-serif)";

function getBenchScoutTraitMeta(player: ProPlayer): {
  label: string;
  detail: string;
  color: string;
  bg: string;
  border: string;
  feeM: number;
} {
  if (player.benchTrait === 'CLUTCH_SUB') {
    return {
      label: '6TH MAN +2.5',
      detail: 'Clutch closer · +2.5 OVR impact on sub-in',
      color: '#f0d79a',
      bg: 'rgba(200, 170, 110, 0.16)',
      border: 'rgba(200, 170, 110, 0.45)',
      feeM: player.annualSalary ?? 2.5,
    };
  }
  if (player.benchTrait === 'META_SPECIALIST') {
    return {
      label: 'META SPEC +3',
      detail: 'Patch specialist · +3 OVR when meta aligns',
      color: '#5eead4',
      bg: 'rgba(10, 200, 185, 0.16)',
      border: 'rgba(10, 200, 185, 0.48)',
      feeM: player.annualSalary ?? 2.5,
    };
  }
  return {
    label: 'PRODIGY',
    detail: 'High-upside talent · fast annual OVR growth',
    color: '#34d399',
    bg: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(52, 211, 153, 0.45)',
    feeM: player.annualSalary ?? 2.0,
  };
}

export const BenchDrawer: React.FC<BenchDrawerProps> = ({
  room,
  myTeam,
  playerId,
  busy,
  onAction,
  onClose,
}) => {
  const bench = myTeam.bench ?? [];
  const emptySlotsCount = Math.max(0, 2 - bench.length);
  const scoutOffer = myTeam.benchScoutOffer ?? [];
  const activeShopOffer = myTeam.activeShopOffer ?? null;

  const shoppedPlayer = useMemo(() => {
    if (!activeShopOffer) return null;
    for (const role of ROLES) {
      const s = myTeam.roster[role];
      if (s && s.id === activeShopOffer.playerId) return s;
    }
    return bench.find((b) => b.id === activeShopOffer.playerId) ?? null;
  }, [activeShopOffer, myTeam.roster, bench]);

  const fatiguedCount = useMemo(
    () => ROLES.filter((r) => myTeam.roster[r]?.fatigued).length,
    [myTeam.roster]
  );

  const handleSwapStarter = async (benchPlayerId: string) => {
    if (busy) return;
    await onAction('bench:swapStarter', {
      code: room.code,
      playerId,
      benchPlayerId,
    });
  };

  const handleRelease = async (benchPlayerId: string) => {
    if (busy) return;
    await onAction('bench:release', {
      code: room.code,
      playerId,
      benchPlayerId,
    });
  };

  const handleScoutBench = async () => {
    if (busy) return;
    await onAction('bench:scout', {
      code: room.code,
      playerId,
    });
  };

  const handleSignBench = async (chosenPlayerId: string) => {
    if (busy) return;
    await onAction('bench:sign', {
      code: room.code,
      playerId,
      chosenPlayerId,
    });
  };

  const handleShopPlayer = async (targetPlayerId: string) => {
    if (busy) return;
    await onAction('trade:shopPlayer', {
      code: room.code,
      playerId,
      targetPlayerId,
    });
  };

  const handleAcceptAiBuyout = async () => {
    if (busy) return;
    await onAction('trade:acceptAiBuyout', {
      code: room.code,
      playerId,
    });
  };

  const handleAcceptAiSwap = async () => {
    if (busy) return;
    await onAction('trade:acceptAiSwap', {
      code: room.code,
      playerId,
    });
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95,
        background: 'rgba(3, 7, 16, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
        fontFamily: FONT_UI,
        color: '#f0e6d2',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 1020,
          maxHeight: '90vh',
          overflowY: 'auto',
          background:
            'linear-gradient(165deg, rgba(16, 27, 46, 0.98) 0%, rgba(6, 12, 24, 0.99) 100%)',
          border: '1px solid rgba(200, 170, 110, 0.45)',
          borderRadius: 14,
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.7)',
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            paddingBottom: 14,
            borderBottom: '1px solid rgba(200, 170, 110, 0.28)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <TeamBadge
              logo={myTeam.logo}
              tag={myTeam.tag}
              teamName={myTeam.name}
              useOfficialLogo={!myTeam.isHuman}
              size={40}
            />
            <div>
              <div
                style={{
                  fontFamily: FONT_SERIF,
                  fontSize: 19,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  color: '#f0e6d2',
                }}
              >
                {myTeam.name} · Roster &amp; Bench
              </div>
              <div style={{ fontSize: 12.5, color: '#9fb0c8', marginTop: 2 }}>
                Rotate specialists, rest fatigued starters, or shop players to the league market.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                padding: '5px 12px',
                borderRadius: 8,
                background: 'rgba(8, 15, 28, 0.85)',
                border: '1px solid rgba(200, 170, 110, 0.35)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: '#c8aa6e',
                }}
              >
                OVR
              </span>
              <span
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 20,
                  letterSpacing: '0.04em',
                  lineHeight: 1,
                  color: '#f0e6d2',
                }}
              >
                {myTeam.rating.totalOvr}
              </span>
            </div>

            <div
              style={{
                padding: '5px 12px',
                borderRadius: 8,
                background: 'rgba(8, 15, 28, 0.85)',
                border: '1px solid rgba(10, 200, 185, 0.45)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Coins size={14} color="#0ac8b9" />
              <span
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 19,
                  letterSpacing: '0.04em',
                  lineHeight: 1,
                  color: '#5eead4',
                }}
              >
                ${myTeam.budget.toFixed(1)}M
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close bench manager"
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                background: 'rgba(8, 15, 28, 0.85)',
                border: '1px solid rgba(200, 170, 110, 0.32)',
                color: '#c8aa6e',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Bench Value Strip */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: 'rgba(8, 15, 28, 0.85)',
            border: '1px solid rgba(200, 170, 110, 0.28)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            fontSize: 12,
            color: '#9fb0c8',
            lineHeight: 1.5,
          }}
        >
          <Sparkles size={14} color="#c8aa6e" style={{ flexShrink: 0 }} />
          <span>
            <strong style={{ color: '#f0d79a' }}>Scrim Depth</strong> (+0.2 per 82+ sub) ·{' '}
            <strong style={{ color: '#5eead4' }}>Fresh Sub</strong> (+2 OVR on sub-in) ·{' '}
            <strong style={{ color: '#fb7185' }}>Rest Fatigued Starters</strong> ·{' '}
            <strong style={{ color: '#34d399' }}>Prodigies</strong> (+3–4 OVR/yr)
          </span>
        </div>

        {/* Active Shop Offer Inline Bar */}
        {activeShopOffer && (
          <div
            style={{
              padding: 14,
              borderRadius: 11,
              background:
                'linear-gradient(155deg, rgba(10, 32, 48, 0.88) 0%, rgba(8, 15, 28, 0.94) 100%)',
              border: '1px solid rgba(10, 200, 185, 0.48)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  fontFamily: FONT_SERIF,
                  fontSize: 13.5,
                  fontWeight: 700,
                  letterSpacing: '0.05em',
                  color: '#f0e6d2',
                }}
              >
                <Store size={15} color="#0ac8b9" />
                <span>
                  Active Market Quotes for{' '}
                  <span style={{ color: '#5eead4' }}>
                    {shoppedPlayer ? `${shoppedPlayer.ign} (${shoppedPlayer.role})` : 'Shopped Player'}
                  </span>
                </span>
              </div>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: '#c8aa6e',
                }}
              >
                INSTANT LEAGUE DEALS
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 10,
              }}
            >
              <div
                style={{
                  padding: 12,
                  borderRadius: 9,
                  background: 'rgba(8, 15, 28, 0.88)',
                  border: '1px solid rgba(200, 170, 110, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: '#c8aa6e',
                      letterSpacing: '0.08em',
                    }}
                  >
                    CASH BUYOUT
                  </div>
                  <div
                    style={{
                      fontFamily: FONT_DISPLAY,
                      fontSize: 26,
                      letterSpacing: '0.04em',
                      lineHeight: 1.05,
                      color: '#34d399',
                      marginTop: 2,
                    }}
                  >
                    +${activeShopOffer.cashBuyoutM.toFixed(1)}M
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAcceptAiBuyout()}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 8,
                    border: '1px solid rgba(240, 215, 154, 0.65)',
                    background: 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)',
                    color: '#09111f',
                    fontFamily: FONT_UI,
                    fontSize: 12,
                    fontWeight: 800,
                    cursor: busy ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Banknote size={13} />
                  Sell for Cash
                </button>
              </div>

              {activeShopOffer.swapOffer && (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 9,
                    background: 'rgba(8, 15, 28, 0.88)',
                    border: '1px solid rgba(10, 200, 185, 0.38)',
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
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: '#5eead4',
                        letterSpacing: '0.08em',
                      }}
                    >
                      SWAP · {activeShopOffer.swapOffer.aiTeamName}
                    </span>
                    {activeShopOffer.swapOffer.cashBonusM > 0 && (
                      <span
                        style={{
                          fontFamily: FONT_DISPLAY,
                          fontSize: 16,
                          letterSpacing: '0.04em',
                          color: '#34d399',
                        }}
                      >
                        +${activeShopOffer.swapOffer.cashBonusM.toFixed(1)}M
                      </span>
                    )}
                  </div>
                  <PlayerCard player={activeShopOffer.swapOffer.incomingPlayer} compact />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAcceptAiSwap()}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid rgba(10, 200, 185, 0.55)',
                      background: 'rgba(10, 200, 185, 0.16)',
                      color: '#5eead4',
                      fontFamily: FONT_UI,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: busy ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <ArrowLeftRight size={13} />
                    Accept Swap
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Two-Column Body: Starting 5 | 2-Player Bench */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
            gap: 18,
            alignItems: 'start',
          }}
        >
          {/* Active Starting 5 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div
                style={{
                  fontFamily: FONT_SERIF,
                  fontSize: 13.5,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: '#c8aa6e',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Users size={14} color="#c8aa6e" />
                Active Starting 5
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                {fatiguedCount > 0 && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 10.5,
                      fontWeight: 700,
                      letterSpacing: '0.05em',
                      padding: '2px 7px',
                      borderRadius: 4,
                      background: 'rgba(244, 63, 94, 0.16)',
                      border: '1px solid rgba(251, 113, 133, 0.42)',
                      color: '#fb7185',
                    }}
                  >
                    <Activity size={11} />
                    {fatiguedCount} FATIGUED
                  </span>
                )}
                <span style={{ fontSize: 11.5, color: '#9fb0c8', fontWeight: 600 }}>
                  Base {myTeam.rating.baseAvg.toFixed(1)} · Syn +{myTeam.rating.synergyBonus.toFixed(1)}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {ROLES.map((role) => {
                const starter = myTeam.roster[role];
                if (!starter) {
                  return (
                    <div
                      key={role}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 10,
                        border: '1px dashed rgba(200, 170, 110, 0.25)',
                        background: 'rgba(8, 15, 28, 0.65)',
                        color: '#7d8fa8',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      {ROLE_LABELS[role]} — Empty Starter Slot
                    </div>
                  );
                }
                const isShopped = activeShopOffer?.playerId === starter.id;
                return (
                  <div
                    key={starter.id}
                    style={{
                      padding: 8,
                      borderRadius: 10,
                      background: starter.fatigued
                        ? 'rgba(56, 14, 24, 0.55)'
                        : 'rgba(8, 15, 28, 0.85)',
                      border: starter.fatigued
                        ? '1px solid rgba(251, 113, 133, 0.45)'
                        : isShopped
                          ? '1px solid rgba(10, 200, 185, 0.52)'
                          : '1px solid rgba(200, 170, 110, 0.28)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <PlayerCard
                        player={starter}
                        compact
                        delta={starter.dynamicDelta}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleShopPlayer(starter.id)}
                      title={`Shop ${starter.ign} on the league market`}
                      style={{
                        padding: '7px 11px',
                        borderRadius: 7,
                        border: isShopped
                          ? '1px solid rgba(10, 200, 185, 0.55)'
                          : '1px solid rgba(200, 170, 110, 0.35)',
                        background: isShopped
                          ? 'rgba(10, 200, 185, 0.16)'
                          : 'rgba(16, 27, 46, 0.85)',
                        color: isShopped ? '#5eead4' : '#f0d79a',
                        fontFamily: FONT_UI,
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: busy ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        flexShrink: 0,
                      }}
                    >
                      <Store size={12} />
                      Shop
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2-Player Bench */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div
                style={{
                  fontFamily: FONT_SERIF,
                  fontSize: 13.5,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: '#c8aa6e',
                }}
              >
                2-Player Bench ({bench.length} / 2)
              </div>
              <span style={{ fontSize: 11.5, color: '#0ac8b9', fontWeight: 600 }}>
                Instant Role Swap
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {bench.map((bp) => {
                const currentStarter = myTeam.roster[bp.role];
                const isShopped = activeShopOffer?.playerId === bp.id;
                return (
                  <div
                    key={bp.id}
                    style={{
                      padding: 12,
                      borderRadius: 11,
                      background: 'rgba(8, 15, 28, 0.85)',
                      border: isShopped
                        ? '1px solid rgba(10, 200, 185, 0.52)'
                        : '1px solid rgba(200, 170, 110, 0.3)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <PlayerCard player={bp} delta={bp.dynamicDelta} />

                    <div
                      style={{
                        fontSize: 12,
                        color: '#9fb0c8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span>
                        {currentStarter ? (
                          <>
                            Replaces Starting {bp.role}:{' '}
                            <strong style={{ color: '#f0e6d2' }}>
                              {currentStarter.ign} ({currentStarter.rating})
                            </strong>
                            {currentStarter.fatigued ? (
                              <span
                                style={{
                                  marginLeft: 6,
                                  fontSize: 10,
                                  fontWeight: 700,
                                  letterSpacing: '0.05em',
                                  color: '#fb7185',
                                }}
                              >
                                FATIGUED
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <strong style={{ color: '#5eead4' }}>
                            Moves directly into open {bp.role} slot
                          </strong>
                        )}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 7 }}>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSwapStarter(bp.id)}
                        style={{
                          flex: '1 1 170px',
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: '1px solid rgba(240, 215, 154, 0.65)',
                          background: 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)',
                          color: '#09111f',
                          fontFamily: FONT_UI,
                          fontWeight: 800,
                          fontSize: 12,
                          cursor: busy ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                        }}
                      >
                        <ArrowLeftRight size={13} />
                        Swap Into Starting {bp.role}
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleShopPlayer(bp.id)}
                        title="Shop this player for instant cash buyout or AI swap"
                        style={{
                          padding: '8px 11px',
                          borderRadius: 8,
                          border: isShopped
                            ? '1px solid rgba(10, 200, 185, 0.55)'
                            : '1px solid rgba(10, 200, 185, 0.42)',
                          background: 'rgba(10, 200, 185, 0.16)',
                          color: '#5eead4',
                          fontFamily: FONT_UI,
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: busy ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <Store size={12} />
                        Shop / Sell
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRelease(bp.id)}
                        title="Release player from bench"
                        style={{
                          padding: '8px 10px',
                          borderRadius: 8,
                          border: '1px solid rgba(251, 113, 133, 0.38)',
                          background: 'rgba(244, 63, 94, 0.12)',
                          color: '#fb7185',
                          fontFamily: FONT_UI,
                          fontWeight: 600,
                          fontSize: 12,
                          cursor: busy ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Trash2 size={12} />
                        Release
                      </button>
                    </div>
                  </div>
                );
              })}

              {bench.length < 2 && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 11,
                    border: '1px solid rgba(200, 170, 110, 0.28)',
                    background: 'rgba(8, 15, 28, 0.85)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  {scoutOffer.length === 0 ? (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        textAlign: 'center',
                        gap: 8,
                        padding: '10px 6px',
                      }}
                    >
                      <PlusCircle size={22} color="#c8aa6e" />
                      <div
                        style={{
                          fontFamily: FONT_SERIF,
                          fontSize: 14,
                          fontWeight: 700,
                          letterSpacing: '0.05em',
                          color: '#f0e6d2',
                        }}
                      >
                        {emptySlotsCount} Open Bench Slot{emptySlotsCount === 1 ? '' : 's'}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: '#9fb0c8',
                          maxWidth: 340,
                          lineHeight: 1.5,
                        }}
                      >
                        {room.settings.gameMode === 'FRANCHISE_MANAGER'
                          ? 'Scout 3 tier-matched specialists (max +5 OVR above your team average): a 6th-Man closer, a Prodigy, and a Meta Specialist.'
                          : 'Scout 3 guaranteed high-upside candidates: a 6th-Man closer (87–93), an academy Prodigy (82–86), and a Meta Specialist (85–90).'}
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleScoutBench()}
                        style={{
                          marginTop: 4,
                          padding: '9px 16px',
                          borderRadius: 8,
                          border: '1px solid rgba(240, 215, 154, 0.65)',
                          background: 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)',
                          color: '#09111f',
                          fontFamily: FONT_UI,
                          fontWeight: 800,
                          fontSize: 12.5,
                          cursor: busy ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 7,
                        }}
                      >
                        <Search size={14} />
                        {busy ? 'Scouting...' : 'Scout 3 High-Upside Bench Players'}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <span
                          style={{
                            fontFamily: FONT_SERIF,
                            fontSize: 12.5,
                            fontWeight: 700,
                            letterSpacing: '0.06em',
                            textTransform: 'uppercase',
                            color: '#f0d79a',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <Search size={13} color="#c8aa6e" />
                          Scouted High-Upside Candidates
                        </span>
                        <span
                          style={{
                            fontFamily: FONT_DISPLAY,
                            fontSize: 15,
                            letterSpacing: '0.04em',
                            color: '#c8aa6e',
                          }}
                        >
                          $2.0M–$2.5M FEE
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {scoutOffer.map((p) => {
                          const trait = getBenchScoutTraitMeta(p);
                          const canAfford = myTeam.budget + 0.001 >= trait.feeM;
                          return (
                            <div
                              key={p.id}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 8,
                                padding: 10,
                                borderRadius: 9,
                                background: 'rgba(10, 19, 34, 0.9)',
                                border: '1px solid rgba(200, 170, 110, 0.28)',
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 6,
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 800,
                                    letterSpacing: '0.06em',
                                    padding: '2px 7px',
                                    borderRadius: 4,
                                    color: trait.color,
                                    background: trait.bg,
                                    border: `1px solid ${trait.border}`,
                                  }}
                                >
                                  {trait.label}
                                </span>
                                <span
                                  style={{
                                    fontFamily: FONT_DISPLAY,
                                    fontSize: 16,
                                    letterSpacing: '0.04em',
                                    color: canAfford ? '#5eead4' : '#fb7185',
                                  }}
                                >
                                  FEE: ${trait.feeM.toFixed(1)}M
                                </span>
                              </div>

                              <div style={{ fontSize: 11.5, color: '#9fb0c8' }}>
                                {trait.detail}
                              </div>

                              <PlayerCard player={p} compact />

                              <button
                                type="button"
                                disabled={busy || !canAfford}
                                onClick={() => void handleSignBench(p.id)}
                                title={
                                  canAfford
                                    ? `Sign ${p.ign} to your bench for $${trait.feeM.toFixed(1)}M`
                                    : `Need $${trait.feeM.toFixed(1)}M (you have $${myTeam.budget.toFixed(1)}M)`
                                }
                                style={{
                                  width: '100%',
                                  padding: '8px 12px',
                                  borderRadius: 8,
                                  border: canAfford
                                    ? '1px solid rgba(10, 200, 185, 0.55)'
                                    : '1px solid rgba(200, 170, 110, 0.16)',
                                  background: canAfford
                                    ? 'rgba(10, 200, 185, 0.16)'
                                    : 'rgba(16, 27, 46, 0.6)',
                                  color: canAfford ? '#5eead4' : '#64748b',
                                  fontFamily: FONT_UI,
                                  fontWeight: 700,
                                  fontSize: 12,
                                  cursor: busy || !canAfford ? 'not-allowed' : 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 6,
                                }}
                              >
                                <Coins size={13} />
                                Sign to Bench (${trait.feeM.toFixed(1)}M)
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
