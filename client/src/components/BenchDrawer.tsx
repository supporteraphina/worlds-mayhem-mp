import React from 'react';
import {
  ArrowLeftRight,
  Coins,
  PlusCircle,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CompetitorTeam, ROLE_LABELS, ROLES, RoomState } from '@shared/types';
import { getPlayerAnnualSalary } from '@shared/rating';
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

const cardStyle: React.CSSProperties = {
  background: 'linear-gradient(165deg, rgba(14, 24, 42, 0.98) 0%, rgba(5, 11, 20, 0.99) 100%)',
  border: '1px solid rgba(200, 170, 110, 0.48)',
  borderRadius: 14,
  boxShadow: '0 22px 60px rgba(0, 0, 0, 0.72)',
};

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

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95,
        background: 'rgba(3, 8, 18, 0.8)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
      }}
    >
      <div
        className="hex-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          ...cardStyle,
          width: '100%',
          maxWidth: 960,
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: 22,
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
            paddingBottom: 16,
            marginBottom: 18,
            borderBottom: '1px solid rgba(200, 170, 110, 0.25)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <TeamBadge
              logo={myTeam.logo}
              tag={myTeam.tag}
              teamName={myTeam.name}
              useOfficialLogo={!myTeam.isHuman}
              size={44}
            />
            <div>
              <div
                style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: 19,
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  color: '#f0e6d2',
                }}
              >
                {myTeam.name} · ROSTER &amp; BENCH MANAGER
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                Swap bench specialists into your starting lineup before any series.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                background: 'rgba(6, 13, 24, 0.85)',
                border: '1px solid rgba(200, 170, 110, 0.4)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8' }}>TEAM OVR</span>
              <span
                style={{
                  fontFamily: "'Bebas Neue', sans-serif",
                  fontSize: 21,
                  lineHeight: 1,
                  color: '#f5dfa4',
                }}
              >
                {myTeam.rating.totalOvr}
              </span>
            </div>

            <div
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                background: 'rgba(6, 13, 24, 0.85)',
                border: '1px solid rgba(10, 200, 185, 0.4)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Coins size={14} color="#0ac8b9" />
              <span
                style={{
                  fontFamily: "'Bebas Neue', sans-serif",
                  fontSize: 21,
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
                background: 'rgba(148, 163, 184, 0.14)',
                border: '1px solid rgba(148, 163, 184, 0.28)',
                borderRadius: 8,
                padding: 7,
                color: '#cbd5e1',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Two-Column Body: Starting 5 | 2-Player Bench */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
            gap: 20,
            alignItems: 'start',
          }}
        >
          {/* Active Starting 5 */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: 13,
                  fontWeight: 800,
                  letterSpacing: '0.09em',
                  color: '#c8aa6e',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Users size={14} />
                ACTIVE STARTING 5
              </div>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>
                Base {myTeam.rating.baseAvg.toFixed(1)} · Syn +{myTeam.rating.synergyBonus.toFixed(1)}
              </span>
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
                        border: '1px dashed rgba(148, 163, 184, 0.28)',
                        background: 'rgba(6, 13, 24, 0.5)',
                        color: '#64748b',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      {ROLE_LABELS[role]} — Empty Starter Slot
                    </div>
                  );
                }
                return (
                  <PlayerCard
                    key={starter.id}
                    player={starter}
                    compact
                    delta={starter.dynamicDelta}
                  />
                );
              })}
            </div>
          </div>

          {/* 2-Player Bench */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: 13,
                  fontWeight: 800,
                  letterSpacing: '0.09em',
                  color: '#0ac8b9',
                }}
              >
                2-PLAYER BENCH ({bench.length} / 2)
              </div>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>Instant Starter Swap</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {bench.map((bp) => {
                const currentStarter = myTeam.roster[bp.role];
                return (
                  <div
                    key={bp.id}
                    style={{
                      padding: 12,
                      borderRadius: 11,
                      background: 'rgba(6, 13, 24, 0.82)',
                      border: '1px solid rgba(10, 200, 185, 0.35)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <PlayerCard player={bp} delta={bp.dynamicDelta} />

                    <div
                      style={{
                        fontSize: 11,
                        color: '#94a3b8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>
                        {currentStarter ? (
                          <>
                            Swaps with Starting {bp.role}:{' '}
                            <strong style={{ color: '#e2e8f0' }}>
                              {currentStarter.ign} ({currentStarter.rating} OVR)
                            </strong>
                          </>
                        ) : (
                          <strong style={{ color: '#5eead4' }}>
                            Moves directly into open {bp.role} slot
                          </strong>
                        )}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSwapStarter(bp.id)}
                        style={{
                          flex: 1,
                          padding: '9px 14px',
                          borderRadius: 8,
                          border: '1px solid rgba(10, 200, 185, 0.7)',
                          background:
                            'linear-gradient(135deg, rgba(10, 200, 185, 0.24) 0%, rgba(6, 148, 162, 0.2) 100%)',
                          color: '#5eead4',
                          fontWeight: 800,
                          fontSize: 12,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          cursor: busy ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 7,
                        }}
                      >
                        <ArrowLeftRight size={14} />
                        Swap Into Starting {bp.role}
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRelease(bp.id)}
                        title="Release player from bench"
                        style={{
                          padding: '9px 12px',
                          borderRadius: 8,
                          border: '1px solid rgba(248, 113, 113, 0.35)',
                          background: 'rgba(239, 68, 68, 0.1)',
                          color: '#fca5a5',
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: busy ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <Trash2 size={13} />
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
                    border: '1px solid rgba(10, 200, 185, 0.38)',
                    background:
                      'linear-gradient(160deg, rgba(10, 200, 185, 0.08) 0%, rgba(6, 13, 24, 0.86) 100%)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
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
                        padding: '8px 4px',
                      }}
                    >
                      <PlusCircle size={20} color="#0ac8b9" />
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 800,
                          color: '#f0e6d2',
                          letterSpacing: '0.05em',
                          textTransform: 'uppercase',
                        }}
                      >
                        {emptySlotsCount} Open Bench Slot{emptySlotsCount === 1 ? '' : 's'}
                      </div>
                      <div style={{ fontSize: 11, color: '#94a3b8', maxWidth: 320, lineHeight: 1.5 }}>
                        Scout 3 free-agent specialists mid-season to sign directly onto your bench.
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleScoutBench()}
                        style={{
                          marginTop: 2,
                          padding: '10px 18px',
                          borderRadius: 8,
                          border: '1.5px solid rgba(10, 200, 185, 0.8)',
                          background:
                            'linear-gradient(135deg, rgba(10, 200, 185, 0.28) 0%, rgba(6, 148, 162, 0.22) 100%)',
                          color: '#5eead4',
                          fontWeight: 800,
                          fontSize: 12,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          cursor: busy ? 'not-allowed' : 'pointer',
                          boxShadow: '0 0 18px rgba(10, 200, 185, 0.2)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 7,
                        }}
                      >
                        <Search size={14} />
                        {busy ? 'Scouting...' : 'Scout Bench Free Agents (3 Options)'}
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
                            fontSize: 11,
                            fontWeight: 800,
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                            color: '#5eead4',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <Search size={13} />
                          Scouted Free Agents (Pick 1 to Sign)
                        </span>
                        <span style={{ fontSize: 10, color: '#94a3b8' }}>
                          Cap: $3.0M max
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                        {scoutOffer.map((p) => {
                          const signCost = Math.min(3.0, getPlayerAnnualSalary(p.rating));
                          const canAfford = myTeam.budget + 0.001 >= signCost;
                          return (
                            <div
                              key={p.id}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                                padding: 8,
                                borderRadius: 9,
                                background: 'rgba(5, 11, 20, 0.78)',
                                border: '1px solid rgba(148, 163, 184, 0.2)',
                              }}
                            >
                              <PlayerCard player={p} hideRating compact />
                              <button
                                type="button"
                                disabled={busy || !canAfford}
                                onClick={() => void handleSignBench(p.id)}
                                title={
                                  canAfford
                                    ? `Sign ${p.ign} to your bench for $${signCost.toFixed(1)}M`
                                    : `Need $${signCost.toFixed(1)}M (you have $${myTeam.budget.toFixed(1)}M)`
                                }
                                style={{
                                  width: '100%',
                                  padding: '8px 12px',
                                  borderRadius: 7,
                                  border: canAfford
                                    ? '1px solid rgba(10, 200, 185, 0.65)'
                                    : '1px solid rgba(148, 163, 184, 0.25)',
                                  background: canAfford
                                    ? 'rgba(10, 200, 185, 0.16)'
                                    : 'rgba(15, 23, 42, 0.55)',
                                  color: canAfford ? '#5eead4' : '#64748b',
                                  fontWeight: 800,
                                  fontSize: 12,
                                  letterSpacing: '0.05em',
                                  textTransform: 'uppercase',
                                  cursor: busy || !canAfford ? 'not-allowed' : 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 6,
                                }}
                              >
                                <Coins size={13} />
                                Sign (${signCost.toFixed(1)}M)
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
