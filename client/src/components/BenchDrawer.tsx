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

const FONT_UI = "'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace";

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
      detail: 'Veteran closer (87–93 OVR) · +2.5 OVR impact on sub-in',
      color: '#fbbf24',
      bg: 'rgba(245, 158, 11, 0.12)',
      border: 'rgba(251, 191, 36, 0.34)',
      feeM: player.annualSalary ?? 2.5,
    };
  }
  if (player.benchTrait === 'META_SPECIALIST') {
    return {
      label: 'META SPEC +3',
      detail: 'Patch specialist (85–90 OVR) · +3 OVR when meta aligns',
      color: '#38bdf8',
      bg: 'rgba(56, 189, 248, 0.12)',
      border: 'rgba(56, 189, 248, 0.34)',
      feeM: player.annualSalary ?? 2.5,
    };
  }
  return {
    label: 'PRODIGY',
    detail: 'Academy talent (82–86 OVR) · +3 to +4 OVR annual growth',
    color: '#34d399',
    bg: 'rgba(16, 185, 129, 0.12)',
    border: 'rgba(52, 211, 153, 0.34)',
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
        background: 'rgba(0, 0, 0, 0.78)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
        fontFamily: FONT_UI,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 1020,
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#111114',
          border: '1px solid rgba(255, 255, 255, 0.09)',
          borderRadius: 14,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.82)',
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
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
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
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: '-0.01em',
                  color: '#f4f4f5',
                }}
              >
                {myTeam.name} · Roster &amp; Bench
              </div>
              <div style={{ fontSize: 12.5, color: '#a1a1aa', marginTop: 2 }}>
                Rotate specialists, rest fatigued starters, or shop players to the league market.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                padding: '6px 11px',
                borderRadius: 8,
                background: '#18181b',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 10,
                  fontWeight: 600,
                  color: '#71717a',
                }}
              >
                OVR
              </span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 15,
                  fontWeight: 700,
                  color: '#f4f4f5',
                }}
              >
                {myTeam.rating.totalOvr}
              </span>
            </div>

            <div
              style={{
                padding: '6px 11px',
                borderRadius: 8,
                background: '#18181b',
                border: '1px solid rgba(52, 211, 153, 0.25)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Coins size={13} color="#34d399" />
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#34d399',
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
                background: '#18181b',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#a1a1aa',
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
            borderRadius: 9,
            background: '#09090b',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            fontFamily: FONT_MONO,
            fontSize: 11,
            color: '#a1a1aa',
            lineHeight: 1.5,
          }}
        >
          <Sparkles size={13} color="#a1a1aa" style={{ flexShrink: 0 }} />
          <span>
            <strong style={{ color: '#e4e4e7' }}>Scrim Depth</strong> (+0.2 per 82+ sub) ·{' '}
            <strong style={{ color: '#34d399' }}>Fresh Sub</strong> (+2 OVR on sub-in) ·{' '}
            <strong style={{ color: '#fb7185' }}>Rest Fatigued Starters</strong> ·{' '}
            <strong style={{ color: '#34d399' }}>Prodigies</strong> (+3–4 OVR/yr)
          </span>
        </div>

        {/* Active Shop Offer Inline Bar */}
        {activeShopOffer && (
          <div
            style={{
              padding: 14,
              borderRadius: 10,
              background: '#09090b',
              border: '1px solid rgba(56, 189, 248, 0.3)',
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
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: '#f4f4f5',
                }}
              >
                <Store size={14} color="#38bdf8" />
                <span>
                  Active Market Quotes for{' '}
                  <span style={{ color: '#38bdf8' }}>
                    {shoppedPlayer ? `${shoppedPlayer.ign} (${shoppedPlayer.role})` : 'Shopped Player'}
                  </span>
                </span>
              </div>
              <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: '#71717a' }}>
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
                  background: '#18181b',
                  border: '1px solid rgba(52, 211, 153, 0.28)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 10,
                      color: '#34d399',
                      letterSpacing: '0.06em',
                    }}
                  >
                    CASH BUYOUT
                  </div>
                  <div
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 20,
                      fontWeight: 700,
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
                    padding: '8px 13px',
                    borderRadius: 7,
                    border: '1px solid rgba(52, 211, 153, 0.45)',
                    background: 'rgba(16, 185, 129, 0.14)',
                    color: '#34d399',
                    fontFamily: FONT_UI,
                    fontSize: 12,
                    fontWeight: 700,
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
                    background: '#18181b',
                    border: '1px solid rgba(56, 189, 248, 0.28)',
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
                        fontFamily: FONT_MONO,
                        fontSize: 10,
                        color: '#38bdf8',
                        letterSpacing: '0.06em',
                      }}
                    >
                      SWAP · {activeShopOffer.swapOffer.aiTeamName}
                    </span>
                    {activeShopOffer.swapOffer.cashBonusM > 0 && (
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 10.5,
                          fontWeight: 700,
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
                      borderRadius: 7,
                      border: '1px solid rgba(56, 189, 248, 0.45)',
                      background: 'rgba(56, 189, 248, 0.14)',
                      color: '#38bdf8',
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
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: '#e4e4e7',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Users size={14} color="#a1a1aa" />
                Active Starting 5
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                {fatiguedCount > 0 && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontFamily: FONT_MONO,
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: 4,
                      background: 'rgba(244, 63, 94, 0.14)',
                      border: '1px solid rgba(251, 113, 133, 0.36)',
                      color: '#fb7185',
                    }}
                  >
                    <Activity size={11} />
                    {fatiguedCount} FATIGUED
                  </span>
                )}
                <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: '#71717a' }}>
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
                        border: '1px dashed rgba(255, 255, 255, 0.12)',
                        background: '#09090b',
                        color: '#71717a',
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
                        ? 'rgba(244, 63, 94, 0.06)'
                        : '#18181b',
                      border: starter.fatigued
                        ? '1px solid rgba(251, 113, 133, 0.34)'
                        : isShopped
                          ? '1px solid rgba(56, 189, 248, 0.4)'
                          : '1px solid rgba(255, 255, 255, 0.08)',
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
                        padding: '7px 10px',
                        borderRadius: 7,
                        border: isShopped
                          ? '1px solid rgba(56, 189, 248, 0.45)'
                          : '1px solid rgba(255, 255, 255, 0.12)',
                        background: isShopped ? 'rgba(56, 189, 248, 0.14)' : '#111114',
                        color: isShopped ? '#38bdf8' : '#a1a1aa',
                        fontFamily: FONT_UI,
                        fontSize: 11.5,
                        fontWeight: 600,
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
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: '#e4e4e7',
                }}
              >
                2-Player Bench ({bench.length} / 2)
              </div>
              <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: '#71717a' }}>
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
                      background: '#18181b',
                      border: isShopped
                        ? '1px solid rgba(56, 189, 248, 0.4)'
                        : '1px solid rgba(255, 255, 255, 0.09)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <PlayerCard player={bp} delta={bp.dynamicDelta} />

                    <div
                      style={{
                        fontSize: 11.5,
                        color: '#a1a1aa',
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
                            <strong style={{ color: '#f4f4f5' }}>
                              {currentStarter.ign} ({currentStarter.rating})
                            </strong>
                            {currentStarter.fatigued ? (
                              <span
                                style={{
                                  marginLeft: 6,
                                  fontFamily: FONT_MONO,
                                  fontSize: 10,
                                  color: '#fb7185',
                                }}
                              >
                                FATIGUED
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <strong style={{ color: '#34d399' }}>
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
                          borderRadius: 7,
                          border: '1px solid rgba(244, 244, 245, 0.25)',
                          background: '#f4f4f5',
                          color: '#09090b',
                          fontFamily: FONT_UI,
                          fontWeight: 700,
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
                          borderRadius: 7,
                          border: isShopped
                            ? '1px solid rgba(56, 189, 248, 0.45)'
                            : '1px solid rgba(255, 255, 255, 0.14)',
                          background: isShopped ? 'rgba(56, 189, 248, 0.14)' : '#111114',
                          color: isShopped ? '#38bdf8' : '#e4e4e7',
                          fontFamily: FONT_UI,
                          fontWeight: 600,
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
                          borderRadius: 7,
                          border: '1px solid rgba(251, 113, 133, 0.28)',
                          background: 'rgba(244, 63, 94, 0.08)',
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
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    background: '#09090b',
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
                      <PlusCircle size={20} color="#a1a1aa" />
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: '#f4f4f5',
                        }}
                      >
                        {emptySlotsCount} Open Bench Slot{emptySlotsCount === 1 ? '' : 's'}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: '#71717a',
                          maxWidth: 340,
                          lineHeight: 1.5,
                        }}
                      >
                        Scout 3 guaranteed high-upside candidates: a 6th-Man closer (87–93),
                        an academy Prodigy (82–86), and a Meta Specialist (85–90).
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleScoutBench()}
                        style={{
                          marginTop: 4,
                          padding: '9px 16px',
                          borderRadius: 8,
                          border: '1px solid rgba(244, 244, 245, 0.28)',
                          background: '#f4f4f5',
                          color: '#09090b',
                          fontFamily: FONT_UI,
                          fontWeight: 700,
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
                            fontSize: 11.5,
                            fontWeight: 700,
                            letterSpacing: '0.05em',
                            textTransform: 'uppercase',
                            color: '#e4e4e7',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <Search size={13} color="#a1a1aa" />
                          Scouted High-Upside Candidates
                        </span>
                        <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: '#71717a' }}>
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
                                background: '#18181b',
                                border: '1px solid rgba(255, 255, 255, 0.09)',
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
                                    fontFamily: FONT_MONO,
                                    fontSize: 10,
                                    fontWeight: 700,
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
                                    fontFamily: FONT_MONO,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    color: canAfford ? '#34d399' : '#fb7185',
                                  }}
                                >
                                  Fee: ${trait.feeM.toFixed(1)}M
                                </span>
                              </div>

                              <div style={{ fontSize: 11.5, color: '#a1a1aa' }}>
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
                                  borderRadius: 7,
                                  border: canAfford
                                    ? '1px solid rgba(52, 211, 153, 0.42)'
                                    : '1px solid rgba(255, 255, 255, 0.08)',
                                  background: canAfford
                                    ? 'rgba(16, 185, 129, 0.14)'
                                    : '#111114',
                                  color: canAfford ? '#34d399' : '#52525b',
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
