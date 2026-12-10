import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Gavel,
  Lock,
  Minus,
  Plus,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import {
  AuctionResultItem,
  CompetitorTeam,
  PreSummerAuctionState,
  ROLE_LABELS,
  RoomState,
} from '@shared/types';
import { PlayerCard } from '../components/PlayerCard';
import { TeamBadge } from '../components/TeamBadge';

export interface AuctionViewProps {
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

function roundHalf(val: number): number {
  return Math.max(0, Math.round(val * 2) / 2);
}

function roundTenth(val: number): number {
  return Math.max(0, Math.round(val * 10) / 10);
}

type ContractTerm = 1 | 2 | 3;

const CONTRACT_TERMS: ContractTerm[] = [1, 2, 3];

function normalizeTerm(val: unknown): ContractTerm | undefined {
  if (val === 1 || val === 2 || val === 3) return val;
  return undefined;
}

type AuctionStateWithYears = PreSummerAuctionState & {
  bidYearsByTeam?: Record<string, Record<string, number>>;
};

type AuctionResultItemWithYears = AuctionResultItem & {
  winningYears?: number;
  contractYears?: number;
  allBids: Array<{
    teamId: string;
    teamName: string;
    amount: number;
    years?: number;
    contractYears?: number;
  }>;
};

export const AuctionView: React.FC<AuctionViewProps> = ({
  room,
  playerId,
  myTeam,
  busy,
  onAction,
}) => {
  const auction = room.auction as AuctionStateWithYears | null | undefined;
  const [bids, setBids] = useState<Record<string, number>>({});
  const [bidYears, setBidYears] = useState<Record<string, ContractTerm>>({});

  const humanTeams = useMemo(
    () => room.humanTeamIds.map((id) => room.teams[id]).filter(Boolean),
    [room.humanTeamIds, room.teams]
  );

  // Reset/initialize local bids when candidates change
  const candidateKey = useMemo(
    () => (auction?.candidates ?? []).map((c) => c.id).join('|'),
    [auction?.candidates]
  );

  useEffect(() => {
    if (!auction) return;
    const saved = myTeam ? auction.bidsByTeam[myTeam.id] : undefined;
    const savedYears = myTeam ? auction.bidYearsByTeam?.[myTeam.id] : undefined;
    const next: Record<string, number> = {};
    const nextYears: Record<string, ContractTerm> = {};
    for (const c of auction.candidates) {
      next[c.id] = saved?.[c.id] ?? 0;
      nextYears[c.id] = normalizeTerm(savedYears?.[c.id]) ?? 1;
    }
    setBids(next);
    setBidYears(nextYears);
  }, [candidateKey, myTeam?.id, auction?.resolved]);

  if (!auction) {
    return (
      <div
        style={{
          maxWidth: 960,
          margin: '48px auto',
          padding: 28,
          textAlign: 'center',
          color: '#94a3b8',
          ...cardStyle,
        }}
      >
        {room.phase === 'OFFSEASON_AUCTION'
          ? 'Preparing Offseason Free Agency Steal Auction...'
          : 'Preparing Pre-Summer Free Agency Auction...'}
      </div>
    );
  }

  const isOffseason = Boolean(auction.isOffseason || room.phase === 'OFFSEASON_AUCTION');
  const isLocked = Boolean(myTeam && auction.lockedTeamIds.includes(myTeam.id));
  const myBudget = myTeam ? roundTenth(myTeam.budget) : 0;
  const activeBids = isLocked && myTeam && auction.bidsByTeam[myTeam.id]
    ? auction.bidsByTeam[myTeam.id]
    : bids;

  const activeBidYears: Record<string, ContractTerm> = {};
  const serverYears =
    isLocked && myTeam ? auction.bidYearsByTeam?.[myTeam.id] : undefined;
  for (const c of auction.candidates) {
    activeBidYears[c.id] = normalizeTerm(serverYears?.[c.id]) ?? bidYears[c.id] ?? 1;
  }

  const totalAllocated = roundTenth(
    auction.candidates.reduce((sum, c) => sum + (activeBids[c.id] ?? 0), 0)
  );
  const remainingBudget = roundTenth(Math.max(0, myBudget - totalAllocated));

  const setBidForPlayer = (candidateId: string, rawAmount: number) => {
    if (!myTeam || isLocked || auction.resolved) return;
    setBids((prev) => {
      const otherTotal = auction.candidates.reduce(
        (sum, c) => (c.id === candidateId ? sum : sum + (prev[c.id] ?? 0)),
        0
      );
      const maxAllowed = roundHalf(Math.max(0, myBudget - otherTotal));
      const clamped = Math.min(maxAllowed, roundHalf(rawAmount));
      return { ...prev, [candidateId]: clamped };
    });
  };

  const setYearsForPlayer = (candidateId: string, term: ContractTerm) => {
    if (!myTeam || isLocked || auction.resolved) return;
    setBidYears((prev) => ({ ...prev, [candidateId]: term }));
  };

  const handleLockBids = async () => {
    if (!myTeam || busy || isLocked) return;
    const cleanedBids: Record<string, number> = {};
    const cleanedYears: Record<string, ContractTerm> = {};
    for (const c of auction.candidates) {
      cleanedBids[c.id] = roundTenth(bids[c.id] ?? 0);
      cleanedYears[c.id] = bidYears[c.id] ?? 1;
    }
    await onAction('auction:submitBids', {
      code: room.code,
      playerId,
      bids: cleanedBids,
      bidYears: cleanedYears,
    });
  };

  const handleContinue = async () => {
    if (busy) return;
    await onAction('auction:continue', {
      code: room.code,
      playerId,
    });
  };

  const pendingTeams = humanTeams.filter((t) => !auction.lockedTeamIds.includes(t.id));

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto', padding: '16px 20px 64px' }}>
      {/* Top Multiplayer Status Bar */}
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
          Bidding Room:
        </div>

        {humanTeams.map((team) => {
          const teamLocked = auction.lockedTeamIds.includes(team.id) || auction.resolved;
          const isMe = myTeam?.id === team.id;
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
                  : teamLocked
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
                  fontFamily: "'Bebas Neue', sans-serif",
                  fontSize: 15,
                  letterSpacing: '0.05em',
                  color: '#f5dfa4',
                }}
              >
                ${team.budget.toFixed(1)}M
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: teamLocked
                    ? 'rgba(16, 185, 129, 0.2)'
                    : 'rgba(200, 170, 110, 0.16)',
                  color: teamLocked ? '#6ee7b7' : '#e6cb8e',
                }}
              >
                {teamLocked ? 'Locked ✓' : 'Bidding...'}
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
          padding: '18px 24px',
          marginBottom: 22,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          background:
            'linear-gradient(90deg, rgba(16, 27, 46, 0.96) 0%, rgba(200, 170, 110, 0.14) 50%, rgba(16, 27, 46, 0.96) 100%)',
          borderColor: 'rgba(200, 170, 110, 0.52)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 10,
              background: 'rgba(200, 170, 110, 0.18)',
              border: '1px solid rgba(200, 170, 110, 0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f5dfa4',
              flexShrink: 0,
            }}
          >
            <Gavel size={24} />
          </div>
          <div>
            <div
              style={{
                fontFamily: "'Cinzel', serif",
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: '#f0e6d2',
              }}
            >
              {isOffseason
                ? `YEAR ${room.seasonYear} OFFSEASON · FREE AGENCY STEAL AUCTION`
                : `YEAR ${room.seasonYear} · PRE-SUMMER FREE AGENCY BIDDING WAR`}
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
              {auction.resolved
                ? isOffseason
                  ? 'All secret bids revealed! Winners claim their offseason free agency targets before Redraft.'
                  : 'All secret bids revealed! Winners claim their free agent stars for the Summer push.'
                : isOffseason
                  ? "Expiring stars from rival human rosters & top free agents! Bid secretly to steal your friends' expiring players or re-sign your own."
                  : 'Blind auction on 4 shared stars. OVR numbers stay hidden until bids lock — outsmart your rivals!'}
            </div>
          </div>
        </div>

        {myTeam && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div
              style={{
                padding: '8px 14px',
                borderRadius: 9,
                background: 'rgba(6, 13, 24, 0.85)',
                border: '1px solid rgba(200, 170, 110, 0.45)',
                textAlign: 'right',
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: '#94a3b8',
                  textTransform: 'uppercase',
                }}
              >
                Org Budget
              </div>
              <div
                style={{
                  fontFamily: "'Bebas Neue', sans-serif",
                  fontSize: 24,
                  lineHeight: 1.05,
                  color: '#f5dfa4',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Coins size={16} color="#c8aa6e" />${myBudget.toFixed(1)}M
              </div>
            </div>

            {!auction.resolved && (
              <div
                style={{
                  padding: '8px 14px',
                  borderRadius: 9,
                  background: 'rgba(6, 13, 24, 0.85)',
                  border:
                    remainingBudget > 0
                      ? '1px solid rgba(10, 200, 185, 0.45)'
                      : '1px solid rgba(248, 113, 113, 0.45)',
                  textAlign: 'right',
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    color: '#94a3b8',
                    textTransform: 'uppercase',
                  }}
                >
                  Unallocated Cash
                </div>
                <div
                  style={{
                    fontFamily: "'Bebas Neue', sans-serif",
                    fontSize: 24,
                    lineHeight: 1.05,
                    color: remainingBudget > 0 ? '#5eead4' : '#fca5a5',
                  }}
                >
                  ${remainingBudget.toFixed(1)}M
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* STATE 1: BIDDING IN PROGRESS */}
      {!auction.resolved && (
        <>
          <div
            className="wm-auction-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 18,
              marginBottom: 24,
            }}
          >
            {auction.candidates.map((player) => {
              const currentBid = roundTenth(activeBids[player.id] ?? 0);
              const currentYears: ContractTerm = activeBidYears[player.id] ?? 1;
              const maxForThisPlayer = roundHalf(currentBid + remainingBudget);
              const currentStarter = myTeam?.roster[player.role] ?? null;
              const isBidding = currentBid > 0;
              const origin = auction.candidateOrigins?.[player.id];
              const isRivalExpiring = Boolean(origin && origin.startsWith('Expiring from'));

              return (
                <div
                  key={player.id}
                  className="hex-card"
                  style={{
                    ...cardStyle,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    borderColor: isBidding
                      ? 'rgba(10, 200, 185, 0.6)'
                      : isRivalExpiring
                        ? 'rgba(248, 113, 113, 0.55)'
                        : 'rgba(200, 170, 110, 0.34)',
                    boxShadow: isBidding
                      ? '0 0 24px rgba(10, 200, 185, 0.16), 0 10px 28px rgba(0, 0, 0, 0.45)'
                      : cardStyle.boxShadow,
                  }}
                >
                  {isOffseason && origin && (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        alignSelf: 'flex-start',
                        gap: 6,
                        padding: '4px 10px',
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 800,
                        letterSpacing: '0.05em',
                        color: isRivalExpiring ? '#fca5a5' : '#99f6e4',
                        background: isRivalExpiring
                          ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.24) 0%, rgba(245, 158, 11, 0.2) 100%)'
                          : 'rgba(10, 200, 185, 0.14)',
                        border: isRivalExpiring
                          ? '1px solid rgba(248, 113, 113, 0.65)'
                          : '1px solid rgba(10, 200, 185, 0.4)',
                      }}
                    >
                      {isRivalExpiring ? `🔥 ${origin}` : origin}
                    </div>
                  )}

                  <PlayerCard player={player} hideRating />

                  {/* Roster comparison context */}
                  {myTeam && (
                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'rgba(5, 11, 20, 0.72)',
                        border: '1px solid rgba(148, 163, 184, 0.16)',
                        fontSize: 11,
                        color: '#94a3b8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span>
                        Your {ROLE_LABELS[player.role]}:{' '}
                        {currentStarter ? (
                          <strong style={{ color: '#e2e8f0' }}>
                            {currentStarter.ign} ({currentStarter.rating} OVR)
                          </strong>
                        ) : (
                          <strong style={{ color: '#5eead4' }}>Open Slot</strong>
                        )}
                      </span>
                      <span
                        style={{
                          fontSize: 10,
                          color: '#c8aa6e',
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        {player.region}
                      </span>
                    </div>
                  )}

                  {/* Bid Controls */}
                  {myTeam ? (
                    <div
                      style={{
                        padding: '12px',
                        borderRadius: 9,
                        background: 'rgba(6, 13, 24, 0.85)',
                        border: isBidding
                          ? '1px solid rgba(200, 170, 110, 0.48)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            letterSpacing: '0.07em',
                            textTransform: 'uppercase',
                            color: '#94a3b8',
                          }}
                        >
                          {isLocked ? 'Locked Secret Bid' : 'Your Secret Bid'}
                        </span>
                        <span
                          style={{
                            fontFamily: "'Bebas Neue', sans-serif",
                            fontSize: 22,
                            letterSpacing: '0.06em',
                            color: isBidding ? '#f5dfa4' : '#64748b',
                          }}
                        >
                          {currentBid > 0
                            ? `$${currentBid.toFixed(1)}M · ${currentYears}Y`
                            : '$0.0M · PASS'}
                        </span>
                      </div>

                      {/* Contract Length 1Y / 2Y / 3Y Picker */}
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
                            fontSize: 10,
                            fontWeight: 700,
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                            color: '#94a3b8',
                          }}
                        >
                          Contract Length
                        </span>
                        <div
                          role="group"
                          aria-label={`Contract length for ${player.ign}`}
                          style={{
                            display: 'inline-grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: 4,
                            padding: 3,
                            borderRadius: 7,
                            background: 'rgba(10, 19, 34, 0.9)',
                            border: '1px solid rgba(200, 170, 110, 0.28)',
                          }}
                        >
                          {CONTRACT_TERMS.map((term) => {
                            const selected = currentYears === term;
                            return (
                              <button
                                key={term}
                                type="button"
                                disabled={busy || isLocked}
                                onClick={() => setYearsForPlayer(player.id, term)}
                                style={{
                                  padding: '3px 10px',
                                  borderRadius: 5,
                                  border: selected
                                    ? '1px solid #0ac8b9'
                                    : '1px solid transparent',
                                  background: selected
                                    ? 'rgba(10, 200, 185, 0.22)'
                                    : 'transparent',
                                  color: selected ? '#5eead4' : '#94a3b8',
                                  fontFamily: "'Bebas Neue', sans-serif",
                                  fontSize: 14,
                                  letterSpacing: '0.08em',
                                  cursor: busy || isLocked ? 'not-allowed' : 'pointer',
                                  opacity: isLocked && !selected ? 0.45 : 1,
                                }}
                              >
                                {term}Y
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {!isLocked && (
                        <>
                          <input
                            type="range"
                            min={0}
                            max={Math.max(0.5, maxForThisPlayer)}
                            step={0.5}
                            value={currentBid}
                            disabled={busy || maxForThisPlayer <= 0}
                            onChange={(e) =>
                              setBidForPlayer(player.id, parseFloat(e.target.value))
                            }
                            style={{
                              width: '100%',
                              accentColor: '#0ac8b9',
                              cursor: busy ? 'not-allowed' : 'pointer',
                            }}
                          />

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: '1fr 1fr auto',
                              gap: 6,
                            }}
                          >
                            <button
                              type="button"
                              disabled={busy || currentBid <= 0}
                              onClick={() => setBidForPlayer(player.id, currentBid - 0.5)}
                              style={{
                                padding: '6px 8px',
                                borderRadius: 6,
                                border: '1px solid rgba(148, 163, 184, 0.28)',
                                background: 'rgba(15, 27, 48, 0.85)',
                                color: currentBid > 0 ? '#e2e8f0' : '#475569',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: busy || currentBid <= 0 ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                              }}
                            >
                              <Minus size={12} /> $0.5M
                            </button>

                            <button
                              type="button"
                              disabled={busy || remainingBudget < 0.5}
                              onClick={() => setBidForPlayer(player.id, currentBid + 0.5)}
                              style={{
                                padding: '6px 8px',
                                borderRadius: 6,
                                border: '1px solid rgba(10, 200, 185, 0.45)',
                                background: 'rgba(10, 200, 185, 0.14)',
                                color: remainingBudget >= 0.5 ? '#5eead4' : '#475569',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor:
                                  busy || remainingBudget < 0.5 ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                              }}
                            >
                              <Plus size={12} /> $0.5M
                            </button>

                            <button
                              type="button"
                              disabled={busy || (remainingBudget < 0.5 && currentBid === 0)}
                              onClick={() =>
                                setBidForPlayer(
                                  player.id,
                                  remainingBudget > 0 ? maxForThisPlayer : 0
                                )
                              }
                              style={{
                                padding: '6px 10px',
                                borderRadius: 6,
                                border: '1px solid rgba(200, 170, 110, 0.45)',
                                background: 'rgba(200, 170, 110, 0.14)',
                                color: '#f5dfa4',
                                fontSize: 11,
                                fontWeight: 800,
                                cursor: busy ? 'not-allowed' : 'pointer',
                              }}
                            >
                              {remainingBudget > 0 ? 'Max' : 'Pass'}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: '10px',
                        borderRadius: 8,
                        background: 'rgba(6, 13, 24, 0.6)',
                        color: '#64748b',
                        fontSize: 12,
                        textAlign: 'center',
                      }}
                    >
                      Spectating secret bids...
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Lock Bids Action / Waiting Panel */}
          {myTeam && !isLocked && (
            <div
              className="hex-card"
              style={{
                ...cardStyle,
                padding: '18px 24px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
                borderColor: 'rgba(200, 170, 110, 0.5)',
              }}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#f0e6d2' }}>
                  Ready to submit your sealed envelope?
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                  Highest bid wins each star (you only pay for players you win). Unspent budget
                  carries forward!
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleLockBids}
                style={{
                  padding: '14px 30px',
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
                <Lock size={16} />
                {busy
                  ? 'Locking...'
                  : `Lock Secret Bids (Total: $${totalAllocated.toFixed(1)}M)`}
              </button>
            </div>
          )}

          {myTeam && isLocked && (
            <div
              className="hex-card"
              style={{
                ...cardStyle,
                padding: '18px 24px',
                borderColor: 'rgba(52, 211, 153, 0.5)',
                background:
                  'radial-gradient(circle at left, rgba(16, 185, 129, 0.14) 0%, rgba(10, 19, 34, 0.96) 70%)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <CheckCircle2 size={24} color="#34d399" />
                <div>
                  <div
                    style={{
                      fontFamily: "'Cinzel', serif",
                      fontWeight: 800,
                      fontSize: 16,
                      color: '#6ee7b7',
                    }}
                  >
                    Secret Bids Locked! (Total Committed: ${totalAllocated.toFixed(1)}M)
                  </div>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                    {pendingTeams.length > 0
                      ? `Waiting for ${pendingTeams.map((t) => t.name).join(', ')} to lock their bids...`
                      : 'All managers locked! Resolving auction results...'}
                  </div>
                </div>
              </div>
              <Sparkles size={18} color="#0ac8b9" />
            </div>
          )}
        </>
      )}

      {/* STATE 2: AUCTION RESULTS REVEAL */}
      {auction.resolved && (
        <>
          <div
            className="wm-auction-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 18,
              marginBottom: 24,
            }}
          >
            {(auction.results as AuctionResultItemWithYears[]).map((item) => {
              const winnerTeam = item.winnerTeamId ? room.teams[item.winnerTeamId] : null;
              const isMyWin = Boolean(myTeam && item.winnerTeamId === myTeam.id);
              const sortedBids = [...item.allBids]
                .filter((b) => b.amount > 0)
                .sort((a, b) => b.amount - a.amount);
              const winningYears =
                normalizeTerm(item.winningYears) ??
                normalizeTerm(item.contractYears) ??
                normalizeTerm(item.player.contractYearsLeft) ??
                (item.winnerTeamId
                  ? normalizeTerm(
                      auction.bidYearsByTeam?.[item.winnerTeamId]?.[item.player.id]
                    )
                  : undefined) ??
                (isMyWin ? bidYears[item.player.id] : undefined);

              return (
                <div
                  key={item.player.id}
                  className="hex-card"
                  style={{
                    ...cardStyle,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    borderColor: isMyWin
                      ? 'rgba(52, 211, 153, 0.7)'
                      : winnerTeam
                        ? 'rgba(200, 170, 110, 0.55)'
                        : 'rgba(148, 163, 184, 0.25)',
                    boxShadow: isMyWin
                      ? '0 0 28px rgba(16, 185, 129, 0.2), 0 10px 28px rgba(0, 0, 0, 0.45)'
                      : cardStyle.boxShadow,
                  }}
                >
                  {/* Winner Banner */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: winnerTeam
                        ? isMyWin
                          ? 'rgba(16, 185, 129, 0.16)'
                          : 'rgba(200, 170, 110, 0.14)'
                        : 'rgba(148, 163, 184, 0.1)',
                      border: winnerTeam
                        ? isMyWin
                          ? '1px solid rgba(52, 211, 153, 0.45)'
                          : '1px solid rgba(200, 170, 110, 0.4)'
                        : '1px solid rgba(148, 163, 184, 0.22)',
                    }}
                  >
                    {winnerTeam ? (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <TeamBadge
                            logo={winnerTeam.logo}
                            tag={winnerTeam.tag}
                            teamName={winnerTeam.name}
                            useOfficialLogo={!winnerTeam.isHuman}
                            size={28}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 10,
                                fontWeight: 800,
                                letterSpacing: '0.07em',
                                textTransform: 'uppercase',
                                color: isMyWin ? '#6ee7b7' : '#c8aa6e',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <Trophy size={11} />
                              {isMyWin ? 'Signed by You!' : 'Winning Org'}
                            </div>
                            <div
                              style={{
                                fontSize: 13,
                                fontWeight: 800,
                                color: '#f0e6d2',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {winnerTeam.name}
                            </div>
                          </div>
                        </div>

                        <div
                          style={{
                            fontFamily: "'Bebas Neue', sans-serif",
                            fontSize: 22,
                            letterSpacing: '0.06em',
                            color: '#f5dfa4',
                            flexShrink: 0,
                          }}
                        >
                          ${item.winningBid.toFixed(1)}M
                          {winningYears ? ` · ${winningYears}Y` : ''}
                        </div>
                      </>
                    ) : (
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: '#94a3b8',
                          width: '100%',
                          textAlign: 'center',
                        }}
                      >
                        Unsold — No Bids Placed
                      </div>
                    )}
                  </div>

                  {/* Revealed Player Card with full OVR */}
                  {isOffseason && auction.candidateOrigins?.[item.player.id] && (() => {
                    const origin = auction.candidateOrigins[item.player.id];
                    const isRivalExpiring = origin.startsWith('Expiring from');
                    return (
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          alignSelf: 'flex-start',
                          gap: 6,
                          padding: '3px 9px',
                          borderRadius: 999,
                          fontSize: 10,
                          fontWeight: 800,
                          letterSpacing: '0.05em',
                          color: isRivalExpiring ? '#fca5a5' : '#99f6e4',
                          background: isRivalExpiring
                            ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.24) 0%, rgba(245, 158, 11, 0.2) 100%)'
                            : 'rgba(10, 200, 185, 0.14)',
                          border: isRivalExpiring
                            ? '1px solid rgba(248, 113, 113, 0.65)'
                            : '1px solid rgba(10, 200, 185, 0.4)',
                        }}
                      >
                        {isRivalExpiring ? `🔥 ${origin}` : origin}
                      </div>
                    );
                  })()}
                  <PlayerCard player={item.player} />

                  {/* All Friends' Secret Bids Breakdown */}
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'rgba(5, 11, 20, 0.78)',
                      border: '1px solid rgba(148, 163, 184, 0.16)',
                      fontSize: 11,
                      color: '#94a3b8',
                      lineHeight: 1.5,
                    }}
                  >
                    <span
                      style={{
                        color: '#cbd5e1',
                        fontWeight: 700,
                        marginRight: 6,
                      }}
                    >
                      Secret Bids:
                    </span>
                    {sortedBids.length > 0 ? (
                      sortedBids.map((b, idx) => {
                        const bYears =
                          normalizeTerm(b.years) ??
                          normalizeTerm(b.contractYears) ??
                          normalizeTerm(
                            auction.bidYearsByTeam?.[b.teamId]?.[item.player.id]
                          ) ??
                          (b.teamId === item.winnerTeamId ? winningYears : undefined) ??
                          (myTeam && b.teamId === myTeam.id
                            ? bidYears[item.player.id]
                            : undefined);
                        return (
                          <React.Fragment key={b.teamId}>
                            {idx > 0 && <span style={{ margin: '0 6px', color: '#475569' }}>·</span>}
                            <span
                              style={{
                                color:
                                  b.teamId === item.winnerTeamId ? '#f5dfa4' : '#cbd5e1',
                                fontWeight: b.teamId === item.winnerTeamId ? 700 : 500,
                              }}
                            >
                              {b.teamName}: ${b.amount.toFixed(1)}M
                              {bYears ? ` · ${bYears}Y` : ''}
                            </span>
                          </React.Fragment>
                        );
                      })
                    ) : (
                      <span style={{ color: '#64748b' }}>All managers passed</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Continue Button */}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <button
              type="button"
              disabled={busy}
              onClick={handleContinue}
              style={{
                padding: '15px 36px',
                borderRadius: 10,
                border: '1.5px solid #f5dfa4',
                background: 'linear-gradient(135deg, #c8aa6e 0%, #9b7a3c 100%)',
                color: '#06111e',
                fontFamily: "'Cinzel', serif",
                fontWeight: 900,
                fontSize: 15,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                cursor: busy ? 'not-allowed' : 'pointer',
                boxShadow: '0 0 30px rgba(200, 170, 110, 0.35)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              {busy
                ? 'Advancing...'
                : isOffseason
                  ? 'Proceed to Offseason Redraft →'
                  : 'Continue to Pre-Summer Transfer Window'}
              {!isOffseason && <ArrowRight size={18} />}
            </button>
          </div>
        </>
      )}
    </div>
  );
};
