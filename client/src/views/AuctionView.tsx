import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Gavel,
  Lock,
  Minus,
  Plus,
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

type ContractTerm = 1 | 2 | 3;

const CONTRACT_TERMS: ContractTerm[] = [1, 2, 3];

const FONT_HEADING = "'Space Grotesk', sans-serif";
const FONT_MONO = "'JetBrains Mono', monospace";

const cardStyle: React.CSSProperties = {
  background: '#111114',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  borderRadius: 12,
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.42)',
};

const insetPanelStyle: React.CSSProperties = {
  background: '#16161a',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: 9,
};

function roundHalf(val: number): number {
  return Math.max(0, Math.round(val * 2) / 2);
}

function roundTenth(val: number): number {
  return Math.max(0, Math.round(val * 10) / 10);
}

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

  // Reset/initialize local bids and contract terms when candidates change
  const candidateKey = useMemo(
    () => (auction?.candidates ?? []).map((c) => c.id).join('|'),
    [auction?.candidates]
  );

  useEffect(() => {
    if (!auction) return;
    const savedBids = myTeam ? auction.bidsByTeam[myTeam.id] : undefined;
    const savedYears = myTeam ? auction.bidYearsByTeam?.[myTeam.id] : undefined;
    const nextBids: Record<string, number> = {};
    const nextYears: Record<string, ContractTerm> = {};
    for (const c of auction.candidates) {
      nextBids[c.id] = savedBids?.[c.id] ?? 0;
      nextYears[c.id] = normalizeTerm(savedYears?.[c.id]) ?? 1;
    }
    setBids(nextBids);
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
          color: '#a1a1aa',
          fontFamily: FONT_HEADING,
          fontSize: 14,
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

  const activeBids =
    isLocked && myTeam && auction.bidsByTeam[myTeam.id]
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

  const lockedBidSummary = auction.candidates
    .map((c) => ({
      id: c.id,
      ign: c.ign,
      amount: roundTenth(activeBids[c.id] ?? 0),
      years: activeBidYears[c.id] ?? 1,
    }))
    .filter((entry) => entry.amount > 0);

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto', padding: '18px 20px 64px' }}>
      {/* Top Multiplayer Status Bar */}
      <div
        style={{
          ...cardStyle,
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
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#71717a',
            marginRight: 4,
            fontFamily: FONT_HEADING,
          }}
        >
          <Users size={13} color="#a1a1aa" />
          Bidding Room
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
                gap: 8,
                padding: '5px 10px',
                borderRadius: 8,
                border: isMe
                  ? '1px solid rgba(255, 255, 255, 0.24)'
                  : teamLocked
                    ? '1px solid rgba(34, 197, 94, 0.3)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                background: isMe ? '#1c1c21' : '#16161a',
                color: '#fafafa',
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
              <span style={{ fontWeight: 600, fontFamily: FONT_HEADING }}>{team.name}</span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  color: '#22c55e',
                }}
              >
                ${team.budget.toFixed(1)}M
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  padding: '2px 7px',
                  borderRadius: 6,
                  background: teamLocked
                    ? 'rgba(34, 197, 94, 0.12)'
                    : 'rgba(255, 255, 255, 0.05)',
                  border: teamLocked
                    ? '1px solid rgba(34, 197, 94, 0.3)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                  color: teamLocked ? '#4ade80' : '#a1a1aa',
                }}
              >
                {teamLocked && <Check size={10} />}
                {teamLocked ? 'Locked' : 'Bidding'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Header Band */}
      <div
        style={{
          ...cardStyle,
          padding: '20px 24px',
          marginBottom: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: '#16161a',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fafafa',
              flexShrink: 0,
            }}
          >
            <Gavel size={20} />
          </div>
          <div>
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 19,
                fontWeight: 700,
                letterSpacing: '-0.02em',
                color: '#fafafa',
              }}
            >
              {isOffseason
                ? `Year ${room.seasonYear} Offseason · Free Agency Steal Auction`
                : `Year ${room.seasonYear} · Pre-Summer Free Agency Auction`}
            </div>
            <div style={{ fontSize: 12.5, color: '#a1a1aa', marginTop: 3 }}>
              {auction.resolved
                ? isOffseason
                  ? 'All sealed bids revealed. Winners claim their offseason free agency targets before Redraft.'
                  : 'All sealed bids revealed. Winners claim their free agent signings for the Summer split.'
                : isOffseason
                  ? 'Expiring stars from rival rosters and top free agents. Set bid amount and contract length secretly.'
                  : 'Blind auction on shared free agents. Ratings stay hidden until every manager locks in.'}
            </div>
          </div>
        </div>

        {myTeam && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div
              style={{
                ...insetPanelStyle,
                padding: '8px 14px',
                textAlign: 'right',
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                  color: '#71717a',
                  textTransform: 'uppercase',
                  fontFamily: FONT_HEADING,
                }}
              >
                Org Budget
              </div>
              <div
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 19,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: 1.25,
                  color: '#22c55e',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 6,
                }}
              >
                <Coins size={15} color="#22c55e" />${myBudget.toFixed(1)}M
              </div>
            </div>

            {!auction.resolved && (
              <div
                style={{
                  ...insetPanelStyle,
                  padding: '8px 14px',
                  borderColor:
                    remainingBudget > 0
                      ? 'rgba(34, 197, 94, 0.3)'
                      : 'rgba(225, 29, 72, 0.35)',
                  textAlign: 'right',
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    letterSpacing: '0.08em',
                    color: '#71717a',
                    textTransform: 'uppercase',
                    fontFamily: FONT_HEADING,
                  }}
                >
                  Unallocated
                </div>
                <div
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 19,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    lineHeight: 1.25,
                    color: remainingBudget > 0 ? '#fafafa' : '#fb7185',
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
              gap: 16,
              marginBottom: 22,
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
                  style={{
                    ...cardStyle,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    borderColor: isBidding
                      ? 'rgba(255, 255, 255, 0.24)'
                      : isRivalExpiring
                        ? 'rgba(225, 29, 72, 0.38)'
                        : 'rgba(255, 255, 255, 0.09)',
                  }}
                >
                  {isOffseason && origin && (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        alignSelf: 'flex-start',
                        gap: 6,
                        padding: '3px 9px',
                        borderRadius: 6,
                        fontSize: 11,
                        fontWeight: 600,
                        letterSpacing: '0.02em',
                        fontFamily: FONT_HEADING,
                        color: isRivalExpiring ? '#fda4af' : '#d4d4d8',
                        background: isRivalExpiring
                          ? 'rgba(225, 29, 72, 0.14)'
                          : 'rgba(255, 255, 255, 0.06)',
                        border: isRivalExpiring
                          ? '1px solid rgba(225, 29, 72, 0.42)'
                          : '1px solid rgba(255, 255, 255, 0.1)',
                      }}
                    >
                      {origin}
                    </div>
                  )}

                  <PlayerCard player={player} hideRating />

                  {/* Roster comparison context */}
                  {myTeam && (
                    <div
                      style={{
                        ...insetPanelStyle,
                        padding: '8px 10px',
                        fontSize: 11.5,
                        color: '#a1a1aa',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span>
                        Your {ROLE_LABELS[player.role]}:{' '}
                        {currentStarter ? (
                          <strong style={{ color: '#fafafa', fontWeight: 600 }}>
                            {currentStarter.ign}{' '}
                            <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: '#a1a1aa' }}>
                              ({currentStarter.rating})
                            </span>
                          </strong>
                        ) : (
                          <strong style={{ color: '#22c55e', fontWeight: 600 }}>Open Slot</strong>
                        )}
                      </span>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 10,
                          color: '#a1a1aa',
                          fontWeight: 600,
                          padding: '2px 6px',
                          borderRadius: 4,
                          background: 'rgba(255, 255, 255, 0.05)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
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
                        padding: 12,
                        borderRadius: 9,
                        background: '#16161a',
                        border: isBidding
                          ? '1px solid rgba(255, 255, 255, 0.2)'
                          : '1px solid rgba(255, 255, 255, 0.08)',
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
                          gap: 8,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 600,
                            letterSpacing: '0.07em',
                            textTransform: 'uppercase',
                            color: '#71717a',
                            fontFamily: FONT_HEADING,
                          }}
                        >
                          {isLocked ? 'Locked Bid' : 'Secret Bid'}
                        </span>
                        <span
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 15,
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                            color: isBidding ? '#fafafa' : '#71717a',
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
                          gap: 10,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 500,
                            color: '#a1a1aa',
                            fontFamily: FONT_HEADING,
                          }}
                        >
                          Contract Term
                        </span>
                        <div
                          role="group"
                          aria-label={`Contract length for ${player.ign}`}
                          style={{
                            display: 'inline-grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: 2,
                            padding: 2,
                            borderRadius: 7,
                            background: '#09090b',
                            border: '1px solid rgba(255, 255, 255, 0.09)',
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
                                  padding: '4px 10px',
                                  borderRadius: 5,
                                  border: 'none',
                                  background: selected ? '#fafafa' : 'transparent',
                                  color: selected ? '#09090b' : '#a1a1aa',
                                  fontFamily: FONT_MONO,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: busy || isLocked ? 'not-allowed' : 'pointer',
                                  opacity: isLocked && !selected ? 0.45 : 1,
                                  transition: 'background 120ms ease, color 120ms ease',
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
                              accentColor: '#fafafa',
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
                                border: '1px solid rgba(255, 255, 255, 0.09)',
                                background: '#09090b',
                                color: currentBid > 0 ? '#e4e4e7' : '#52525b',
                                fontFamily: FONT_MONO,
                                fontSize: 11,
                                fontWeight: 600,
                                cursor: busy || currentBid <= 0 ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                              }}
                            >
                              <Minus size={11} /> $0.5M
                            </button>

                            <button
                              type="button"
                              disabled={busy || remainingBudget < 0.5}
                              onClick={() => setBidForPlayer(player.id, currentBid + 0.5)}
                              style={{
                                padding: '6px 8px',
                                borderRadius: 6,
                                border:
                                  remainingBudget >= 0.5
                                    ? '1px solid rgba(34, 197, 94, 0.35)'
                                    : '1px solid rgba(255, 255, 255, 0.08)',
                                background:
                                  remainingBudget >= 0.5
                                    ? 'rgba(34, 197, 94, 0.1)'
                                    : '#09090b',
                                color: remainingBudget >= 0.5 ? '#4ade80' : '#52525b',
                                fontFamily: FONT_MONO,
                                fontSize: 11,
                                fontWeight: 600,
                                cursor:
                                  busy || remainingBudget < 0.5 ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                              }}
                            >
                              <Plus size={11} /> $0.5M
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
                                border: '1px solid rgba(255, 255, 255, 0.14)',
                                background: '#1c1c21',
                                color: '#fafafa',
                                fontFamily: FONT_HEADING,
                                fontSize: 11,
                                fontWeight: 600,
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
                        ...insetPanelStyle,
                        padding: 10,
                        color: '#71717a',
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
              style={{
                ...cardStyle,
                padding: '18px 24px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: FONT_HEADING,
                    fontSize: 14,
                    fontWeight: 700,
                    color: '#fafafa',
                  }}
                >
                  Ready to submit your sealed envelope?
                </div>
                <div style={{ fontSize: 12, color: '#a1a1aa', marginTop: 3 }}>
                  Highest bid wins each player (you only pay for players you win). Unspent budget
                  carries forward.
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleLockBids}
                style={{
                  padding: '12px 24px',
                  borderRadius: 9,
                  border: '1px solid #fafafa',
                  background: '#fafafa',
                  color: '#09090b',
                  fontFamily: FONT_HEADING,
                  fontWeight: 700,
                  fontSize: 13.5,
                  letterSpacing: '-0.01em',
                  cursor: busy ? 'not-allowed' : 'pointer',
                  opacity: busy ? 0.6 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Lock size={15} />
                {busy ? (
                  'Locking...'
                ) : (
                  <>
                    <span>Lock Secret Bids</span>
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 12.5,
                        fontVariantNumeric: 'tabular-nums',
                        opacity: 0.8,
                      }}
                    >
                      (${totalAllocated.toFixed(1)}M)
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          {myTeam && isLocked && (
            <div
              style={{
                ...cardStyle,
                padding: '18px 24px',
                borderColor: 'rgba(34, 197, 94, 0.35)',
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
                  gap: 14,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <CheckCircle2 size={20} color="#22c55e" />
                  <div>
                    <div
                      style={{
                        fontFamily: FONT_HEADING,
                        fontWeight: 700,
                        fontSize: 15,
                        color: '#fafafa',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span>Secret Bids Locked</span>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 13,
                          fontWeight: 600,
                          color: '#22c55e',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        Total ${totalAllocated.toFixed(1)}M
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: '#a1a1aa', marginTop: 2 }}>
                      {pendingTeams.length > 0
                        ? `Waiting for ${pendingTeams.map((t) => t.name).join(', ')} to lock their bids...`
                        : 'All managers locked. Resolving auction results...'}
                    </div>
                  </div>
                </div>
              </div>

              {lockedBidSummary.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    paddingTop: 10,
                    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                  }}
                >
                  {lockedBidSummary.map((entry) => (
                    <div
                      key={entry.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '4px 10px',
                        borderRadius: 6,
                        background: '#16161a',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        fontSize: 12,
                      }}
                    >
                      <span style={{ color: '#e4e4e7', fontWeight: 600, fontFamily: FONT_HEADING }}>
                        {entry.ign}
                      </span>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 11.5,
                          fontWeight: 600,
                          color: '#22c55e',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        ${entry.amount.toFixed(1)}M · {entry.years}Y
                      </span>
                    </div>
                  ))}
                </div>
              )}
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
              gap: 16,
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

              const origin = auction.candidateOrigins?.[item.player.id];
              const isRivalExpiring = Boolean(origin && origin.startsWith('Expiring from'));

              return (
                <div
                  key={item.player.id}
                  style={{
                    ...cardStyle,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    borderColor: isMyWin
                      ? 'rgba(34, 197, 94, 0.45)'
                      : winnerTeam
                        ? 'rgba(255, 255, 255, 0.16)'
                        : 'rgba(255, 255, 255, 0.08)',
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
                          ? 'rgba(34, 197, 94, 0.1)'
                          : '#16161a'
                        : '#16161a',
                      border: winnerTeam
                        ? isMyWin
                          ? '1px solid rgba(34, 197, 94, 0.35)'
                          : '1px solid rgba(255, 255, 255, 0.1)'
                        : '1px solid rgba(255, 255, 255, 0.07)',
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
                            size={26}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                letterSpacing: '0.07em',
                                textTransform: 'uppercase',
                                fontFamily: FONT_HEADING,
                                color: isMyWin ? '#4ade80' : '#a1a1aa',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <Trophy size={10} />
                              {isMyWin ? 'Signed by You' : 'Winning Org'}
                            </div>
                            <div
                              style={{
                                fontFamily: FONT_HEADING,
                                fontSize: 13,
                                fontWeight: 700,
                                color: '#fafafa',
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
                            fontFamily: FONT_MONO,
                            fontSize: 14,
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                            color: isMyWin ? '#4ade80' : '#fafafa',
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
                          fontWeight: 600,
                          color: '#71717a',
                          width: '100%',
                          textAlign: 'center',
                          fontFamily: FONT_HEADING,
                        }}
                      >
                        Unsold — No Bids Placed
                      </div>
                    )}
                  </div>

                  {/* Origin Badge */}
                  {isOffseason && origin && (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        alignSelf: 'flex-start',
                        gap: 6,
                        padding: '3px 9px',
                        borderRadius: 6,
                        fontSize: 10.5,
                        fontWeight: 600,
                        letterSpacing: '0.02em',
                        fontFamily: FONT_HEADING,
                        color: isRivalExpiring ? '#fda4af' : '#d4d4d8',
                        background: isRivalExpiring
                          ? 'rgba(225, 29, 72, 0.14)'
                          : 'rgba(255, 255, 255, 0.06)',
                        border: isRivalExpiring
                          ? '1px solid rgba(225, 29, 72, 0.42)'
                          : '1px solid rgba(255, 255, 255, 0.1)',
                      }}
                    >
                      {origin}
                    </div>
                  )}

                  {/* Revealed Player Card with full OVR */}
                  <PlayerCard player={item.player} />

                  {/* All Friends' Secret Bids Breakdown */}
                  <div
                    style={{
                      ...insetPanelStyle,
                      padding: '8px 10px',
                      fontSize: 11.5,
                      color: '#a1a1aa',
                      lineHeight: 1.55,
                    }}
                  >
                    <span
                      style={{
                        color: '#71717a',
                        fontWeight: 600,
                        fontFamily: FONT_HEADING,
                        marginRight: 6,
                      }}
                    >
                      Bids:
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
                        const isWinnerBid = b.teamId === item.winnerTeamId;
                        return (
                          <React.Fragment key={b.teamId}>
                            {idx > 0 && (
                              <span style={{ margin: '0 6px', color: '#52525b' }}>·</span>
                            )}
                            <span
                              style={{
                                color: isWinnerBid ? '#fafafa' : '#a1a1aa',
                                fontWeight: isWinnerBid ? 600 : 400,
                              }}
                            >
                              {b.teamName}:{' '}
                              <span
                                style={{
                                  fontFamily: FONT_MONO,
                                  fontSize: 11,
                                  fontVariantNumeric: 'tabular-nums',
                                  color: isWinnerBid ? '#4ade80' : '#d4d4d8',
                                }}
                              >
                                ${b.amount.toFixed(1)}M{bYears ? ` · ${bYears}Y` : ''}
                              </span>
                            </span>
                          </React.Fragment>
                        );
                      })
                    ) : (
                      <span style={{ color: '#71717a' }}>All managers passed</span>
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
                padding: '13px 28px',
                borderRadius: 9,
                border: '1px solid #fafafa',
                background: '#fafafa',
                color: '#09090b',
                fontFamily: FONT_HEADING,
                fontWeight: 700,
                fontSize: 14,
                letterSpacing: '-0.01em',
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.6 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span>
                {busy
                  ? 'Advancing...'
                  : isOffseason
                    ? 'Proceed to Offseason Redraft'
                    : 'Continue to Pre-Summer Transfer Window'}
              </span>
              {!busy && <ArrowRight size={16} />}
            </button>
          </div>
        </>
      )}
    </div>
  );
};
