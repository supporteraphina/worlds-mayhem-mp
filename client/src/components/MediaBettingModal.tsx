import React, { useState } from 'react';
import { Coins, Flame, Mic, Shield, Sparkles, Target, Trophy, X } from 'lucide-react';
import { CompetitorTeam, RoomState } from '@shared/types';

interface MediaBettingModalProps {
  room: RoomState;
  myTeam: CompetitorTeam;
  playerId: string;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
  onClose: () => void;
}

export const MediaBettingModal: React.FC<MediaBettingModalProps> = ({
  room,
  myTeam,
  playerId,
  busy,
  onAction,
  onClose,
}) => {
  const [tab, setTab] = useState<'BETS' | 'BOUNTIES' | 'PRESS'>('BETS');
  const [targetWins, setTargetWins] = useState<3 | 4 | 5>(3);
  const [stakeM, setStakeM] = useState<number>(1.0);

  const isRegular =
    room.phase === 'SPRING_REGULAR' || room.phase === 'SUMMER_REGULAR';
  const activeBet = myTeam.activePropBet ?? null;
  const betsUsed = myTeam.propBetsUsedThisSplit ?? 0;
  const activeBounty = myTeam.activeBounty ?? null;
  const availableBounties = myTeam.availableBounties ?? [];
  const press = myTeam.pressConference ?? {
    usedThisSplit: false,
    pendingTrashTalk: null,
    lastQuoteSummary: null,
  };

  const mult = targetWins === 5 ? 3.8 : targetWins === 4 ? 2.4 : 1.6;
  const potentialPayout = Math.round(stakeM * mult * 10) / 10;

  const tierScale = (myTeam.leagueTier ?? 1) === 3 ? 0.7 : (myTeam.leagueTier ?? 1) === 2 ? 1.0 : 1.4;
  const trashBonus = Math.round(1.4 * tierScale * 10) / 10;
  const hypeBonus = Math.round(0.5 * tierScale * 10) / 10;
  const humbleBonus = Math.round(0.6 * tierScale * 10) / 10;

  return (
    <div
      className="wm-modal-backdrop"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 110,
        background: 'rgba(3, 8, 18, 0.84)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="hex-card wm-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 680,
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: 24,
          borderColor: 'rgba(200, 170, 110, 0.58)',
          background: 'linear-gradient(180deg, #0d182b 0%, #070e1b 100%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 900, letterSpacing: '0.16em', color: '#c8aa6e' }}>
              SPONSORS · MEDIA DAY · CALL YOUR SHOT
            </div>
            <h2 style={{ margin: '2px 0 0', fontFamily: "'Cinzel', serif", fontSize: 22, color: '#f0e6d2' }}>
              {myTeam.name} · Media &amp; Prop Bets
            </h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 11px',
                borderRadius: 999,
                background: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid rgba(52, 211, 153, 0.45)',
                color: '#6ee7b7',
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              <Coins size={13} color="#facc15" />${myTeam.budget.toFixed(1)}M
            </span>
            <button
              type="button"
              onClick={onClose}
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                border: '1px solid rgba(200, 170, 110, 0.4)',
                background: 'rgba(10, 19, 34, 0.9)',
                color: '#cbd5e1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(
            [
              { id: 'BETS', label: '🎰 Call Your Shot (5G)', badge: activeBet?.status === 'ACTIVE' ? 'LIVE' : null },
              { id: 'BOUNTIES', label: '🤝 Flash Bounties', badge: activeBounty?.status === 'ACTIVE' ? 'LIVE' : null },
              { id: 'PRESS', label: '🎙️ Press Conference', badge: !press.usedThisSplit ? 'NEW' : null },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 8,
                  border: active ? '1.5px solid #c8aa6e' : '1px solid rgba(148, 163, 184, 0.25)',
                  background: active ? 'rgba(200, 170, 110, 0.18)' : 'rgba(6, 12, 24, 0.65)',
                  color: active ? '#f5dfa4' : '#94a3b8',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>{t.label}</span>
                {t.badge && (
                  <span
                    style={{
                      fontSize: 9,
                      fontWeight: 900,
                      padding: '1px 5px',
                      borderRadius: 4,
                      background: t.badge === 'LIVE' ? '#0ac8b9' : '#facc15',
                      color: '#04121e',
                    }}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: SPLIT PROP BETS */}
        {tab === 'BETS' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, fontSize: 13, color: '#cbd5e1', lineHeight: 1.5 }}>
              Back your roster over the next <strong>5 Regular Season matches</strong>. Hit your win target to multiply your stake straight into your org budget ({3 - betsUsed} bets remaining this split).
            </p>

            {activeBet && (
              <div
                style={{
                  padding: 16,
                  borderRadius: 10,
                  border:
                    activeBet.status === 'WON'
                      ? '1.5px solid #34d399'
                      : activeBet.status === 'LOST'
                        ? '1.5px solid #f87171'
                        : '1.5px solid #0ac8b9',
                  background: 'rgba(10, 20, 36, 0.85)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 900, color: '#5eead4' }}>
                    {activeBet.status === 'ACTIVE'
                      ? '🎰 ACTIVE 5-GAME PROP BET'
                      : activeBet.status === 'WON'
                        ? '✅ PROP BET CASHED!'
                        : '❌ PROP BET MISSED'}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 900, color: '#facc15' }}>
                    Stake ${activeBet.stakeM.toFixed(1)}M → Payout ${activeBet.payoutM.toFixed(1)}M ({activeBet.multiplier}x)
                  </span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#f8fafc' }}>
                  Progress: {activeBet.winsSoFar} / {activeBet.targetWins} Wins Needed ({activeBet.gamesPlayed} of {activeBet.gamesTotal} games played)
                </div>
              </div>
            )}

            {isRegular && (!activeBet || activeBet.status !== 'ACTIVE') && betsUsed < 3 && (
              <div
                style={{
                  padding: 16,
                  borderRadius: 10,
                  border: '1px solid rgba(200, 170, 110, 0.35)',
                  background: 'rgba(8, 15, 28, 0.78)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#c8aa6e', marginBottom: 8 }}>
                    1. PICK YOUR 5-GAME TARGET
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {(
                      [
                        { wins: 3, mult: '1.6x', label: 'Win 3+ of 5' },
                        { wins: 4, mult: '2.4x', label: 'Win 4+ of 5' },
                        { wins: 5, mult: '3.8x', label: 'Go 5-0 Clean' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.wins}
                        type="button"
                        onClick={() => setTargetWins(opt.wins)}
                        style={{
                          padding: '10px 8px',
                          borderRadius: 8,
                          border:
                            targetWins === opt.wins
                              ? '1.5px solid #facc15'
                              : '1px solid rgba(148, 163, 184, 0.25)',
                          background:
                            targetWins === opt.wins
                              ? 'rgba(250, 204, 21, 0.16)'
                              : 'rgba(15, 23, 42, 0.65)',
                          color: '#f8fafc',
                          cursor: 'pointer',
                          textAlign: 'center',
                        }}
                      >
                        <div style={{ fontSize: 13, fontWeight: 900 }}>{opt.label}</div>
                        <div style={{ fontSize: 12, fontWeight: 800, color: '#facc15', marginTop: 2 }}>
                          {opt.mult} Payout
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#c8aa6e', marginBottom: 8 }}>
                    2. SELECT STAKE
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {[0.5, 1.0, 2.0, 3.0].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        disabled={myTeam.budget < amt}
                        onClick={() => setStakeM(amt)}
                        style={{
                          padding: '7px 14px',
                          borderRadius: 8,
                          border:
                            stakeM === amt
                              ? '1.5px solid #0ac8b9'
                              : '1px solid rgba(148, 163, 184, 0.25)',
                          background:
                            stakeM === amt ? 'rgba(10, 200, 185, 0.18)' : 'rgba(15, 23, 42, 0.65)',
                          color: myTeam.budget < amt ? '#475569' : '#f8fafc',
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: myTeam.budget < amt ? 'not-allowed' : 'pointer',
                        }}
                      >
                        ${amt.toFixed(1)}M
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy || myTeam.budget < stakeM}
                  onClick={() =>
                    void onAction('season:placePropBet', {
                      code: room.code,
                      playerId,
                      targetWins,
                      stakeM,
                    })
                  }
                  style={{
                    padding: '12px 18px',
                    borderRadius: 10,
                    border: '1.5px solid #fef08a',
                    background: 'linear-gradient(135deg, #facc15 0%, #c8aa6e 100%)',
                    color: '#09111f',
                    fontSize: 13,
                    fontWeight: 900,
                    letterSpacing: '0.06em',
                    cursor: busy || myTeam.budget < stakeM ? 'not-allowed' : 'pointer',
                  }}
                >
                  🎰 LOCK PROP BET: STAKE ${stakeM.toFixed(1)}M TO WIN ${potentialPayout.toFixed(1)}M
                </button>
              </div>
            )}

            {!isRegular && (
              <div style={{ fontSize: 12, color: '#94a3b8' }}>
                Prop Bets reopen at the start of the next Regular Season split.
              </div>
            )}
          </div>
        )}

        {/* TAB 2: FLASH SPONSOR BOUNTIES */}
        {tab === 'BOUNTIES' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13, color: '#cbd5e1', lineHeight: 1.5 }}>
              Accept 1 free <strong>Flash Sponsor Bounty</strong> at a time during Regular Season. Clear the mini-goal in time to collect bonus sponsor cash!
            </p>

            {activeBounty && (
              <div
                style={{
                  padding: 15,
                  borderRadius: 10,
                  border:
                    activeBounty.status === 'COMPLETED'
                      ? '1.5px solid #34d399'
                      : activeBounty.status === 'FAILED'
                        ? '1.5px solid #f87171'
                        : '1.5px solid #0ac8b9',
                  background: 'rgba(10, 20, 36, 0.85)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ color: '#f8fafc', fontSize: 14 }}>
                    <Target size={14} style={{ display: 'inline', marginRight: 6 }} />
                    {activeBounty.title}
                  </strong>
                  <span style={{ color: '#34d399', fontWeight: 900, fontSize: 13 }}>
                    +${activeBounty.rewardM.toFixed(1)}M
                  </span>
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                  {activeBounty.description}
                </div>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#5eead4', marginTop: 8 }}>
                  Status: {activeBounty.status} · Progress {activeBounty.progress}/{activeBounty.target} ({activeBounty.gamesPlayed}/{activeBounty.gamesTotal} games)
                </div>
              </div>
            )}

            {isRegular && (!activeBounty || activeBounty.status !== 'ACTIVE') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {availableBounties.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      padding: 14,
                      borderRadius: 10,
                      border: '1px solid rgba(200, 170, 110, 0.3)',
                      background: 'rgba(8, 15, 28, 0.78)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 220 }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#f0e6d2' }}>
                        {b.title}
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                        {b.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void onAction('season:acceptBounty', {
                          code: room.code,
                          playerId,
                          bountyId: b.id,
                        })
                      }
                      style={{
                        padding: '8px 14px',
                        borderRadius: 8,
                        border: '1px solid #34d399',
                        background: 'rgba(16, 185, 129, 0.18)',
                        color: '#6ee7b7',
                        fontSize: 12,
                        fontWeight: 900,
                        cursor: busy ? 'not-allowed' : 'pointer',
                      }}
                    >
                      Accept (+${b.rewardM.toFixed(1)}M)
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PRESS CONFERENCE */}
        {tab === 'PRESS' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, fontSize: 13, color: '#cbd5e1', lineHeight: 1.5 }}>
              Step up to the mic once per split! Choose your media narrative to balance sponsor money, viral hype, and locker-room chemistry.
            </p>

            {press.usedThisSplit ? (
              <div
                style={{
                  padding: 16,
                  borderRadius: 10,
                  border: '1px solid rgba(200, 170, 110, 0.4)',
                  background: 'rgba(10, 20, 36, 0.85)',
                  color: '#f5dfa4',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                <Mic size={15} style={{ display: 'inline', marginRight: 6 }} />
                {press.lastQuoteSummary ?? 'Press Conference completed for this split!'}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void onAction('season:answerPress', {
                      code: room.code,
                      playerId,
                      stance: 'TRASH_TALK',
                    })
                  }
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    border: '1px solid rgba(248, 113, 113, 0.55)',
                    background: 'rgba(239, 68, 68, 0.12)',
                    textAlign: 'left',
                    cursor: busy ? 'not-allowed' : 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fca5a5', fontWeight: 900, fontSize: 14 }}>
                    <Flame size={16} /> 🔥 Trash-Talk the League (High Risk / Viral Reward)
                  </div>
                  <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 4 }}>
                    Win your next match for <strong>+${trashBonus.toFixed(1)}M</strong> viral sponsor bonus &amp; <strong>+0.4 Form</strong>. Lose and get memed (-0.2 Form).
                  </div>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void onAction('season:answerPress', {
                      code: room.code,
                      playerId,
                      stance: 'HYPE_ROOKIE',
                    })
                  }
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    border: '1px solid rgba(250, 204, 21, 0.5)',
                    background: 'rgba(250, 204, 21, 0.1)',
                    textAlign: 'left',
                    cursor: busy ? 'not-allowed' : 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fef08a', fontWeight: 900, fontSize: 14 }}>
                    <Sparkles size={16} /> 🌟 Put the Spotlight on Your Youngest Rookie
                  </div>
                  <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 4 }}>
                    Instant <strong>+${hypeBonus.toFixed(1)}M</strong> sponsor spotlight + your youngest starter surges <strong>+1 OVR</strong> (if under potential).
                  </div>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void onAction('season:answerPress', {
                      code: room.code,
                      playerId,
                      stance: 'HUMBLE',
                    })
                  }
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    border: '1px solid rgba(52, 211, 153, 0.5)',
                    background: 'rgba(16, 185, 129, 0.1)',
                    textAlign: 'left',
                    cursor: busy ? 'not-allowed' : 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#6ee7b7', fontWeight: 900, fontSize: 14 }}>
                    <Shield size={16} /> 🛡️ Stay Humble &amp; Thank the Fans (PR Safe)
                  </div>
                  <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 4 }}>
                    Guaranteed <strong>+${humbleBonus.toFixed(1)}M</strong> sponsor payout &amp; <strong>+0.2 Team Cohesion</strong>.
                  </div>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
