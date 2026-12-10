import React, { useEffect, useMemo, useState } from 'react';
import {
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

const FONT_DISPLAY = "'Barlow Condensed', system-ui, sans-serif";
const FONT_BODY = "'Plus Jakarta Sans', system-ui, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";

const panelStyle: React.CSSProperties = {
  background: '#111824',
  border: '1px solid #1E2A3B',
  borderRadius: 10,
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 8px 24px rgba(0, 0, 0, 0.32)',
};

const elevatedStripStyle: React.CSSProperties = {
  background: '#182232',
  borderRadius: 8,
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

  // Scroll to top when auction opens or resolves
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [room.phase, auction?.resolved]);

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
          color: '#97A9C2',
          fontFamily: FONT_BODY,
          fontSize: 14,
          ...panelStyle,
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
    <div
      style={{
        maxWidth: 1280,
        margin: '0 auto',
        padding: '18px 20px 64px',
        fontFamily: FONT_BODY,
      }}
    >
      {/* Top Multiplayer Status Bar */}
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
          <span>Bidding Room</span>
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
                  ? '1px solid rgba(29, 122, 252, 0.55)'
                  : teamLocked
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
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  color: '#22C58B',
                }}
              >
                ${team.budget.toFixed(1)}M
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
                  background: teamLocked
                    ? 'rgba(34, 197, 139, 0.14)'
                    : 'rgba(151, 169, 194, 0.1)',
                  color: teamLocked ? '#22C58B' : '#97A9C2',
                }}
              >
                {teamLocked && <Check size={11} strokeWidth={2} />}
                {teamLocked ? 'Locked' : 'Bidding'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Header Band */}
      <div
        style={{
          ...panelStyle,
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
              background: 'rgba(29, 122, 252, 0.14)',
              border: '1px solid rgba(29, 122, 252, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#4595FF',
              flexShrink: 0,
            }}
          >
            <Gavel size={20} strokeWidth={1.75} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1
                style={{
                  margin: 0,
                  fontFamily: FONT_DISPLAY,
                  fontSize: 'clamp(22px, 2.6vw, 28px)',
                  fontWeight: 800,
                  letterSpacing: '0.02em',
                  color: '#F1F5FA',
                  lineHeight: 1.1,
                }}
              >
                {isOffseason
                  ? 'Offseason Free Agency Steal Auction'
                  : 'Pre-Summer Free Agency Auction'}
              </h1>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  padding: '2px 8px',
                  borderRadius: 6,
                  background: '#182232',
                  border: '1px solid #28374E',
                  color: '#97A9C2',
                }}
              >
                Year {room.seasonYear}
              </span>
            </div>
            <div style={{ fontSize: 13, color: '#97A9C2', marginTop: 4 }}>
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
                ...elevatedStripStyle,
                padding: '8px 14px',
                border: '1px solid #1E2A3B',
                textAlign: 'right',
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: '#7689A3',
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
                  color: '#22C58B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 6,
                }}
              >
                <Coins size={15} strokeWidth={1.75} color="#22C58B" />${myBudget.toFixed(1)}M
              </div>
            </div>

            {!auction.resolved && (
              <div
                style={{
                  ...elevatedStripStyle,
                  padding: '8px 14px',
                  border:
                    remainingBudget > 0
                      ? '1px solid rgba(34, 197, 139, 0.32)'
                      : '1px solid rgba(229, 72, 77, 0.42)',
                  textAlign: 'right',
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: '#7689A3',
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
                    color: remainingBudget > 0 ? '#F1F5FA' : '#FF6B70',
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
                    ...panelStyle,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    borderColor: isBidding
                      ? '#1D7AFC'
                      : isRivalExpiring
                        ? 'rgba(229, 72, 77, 0.55)'
                        : '#1E2A3B',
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
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: isRivalExpiring ? '#FF6B70' : '#97A9C2',
                        background: isRivalExpiring
                          ? 'rgba(229, 72, 77, 0.14)'
                          : '#182232',
                        border: isRivalExpiring
                          ? '1px solid rgba(229, 72, 77, 0.45)'
                          : '1px solid #28374E',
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
                        ...elevatedStripStyle,
                        padding: '8px 10px',
                        fontSize: 12,
                        color: '#97A9C2',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span>
                        Your {ROLE_LABELS[player.role]}:{' '}
                        {currentStarter ? (
                          <strong style={{ color: '#F1F5FA', fontWeight: 600 }}>
                            {currentStarter.ign}{' '}
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 11,
                                fontVariantNumeric: 'tabular-nums',
                                color: '#97A9C2',
                              }}
                            >
                              ({currentStarter.rating})
                            </span>
                          </strong>
                        ) : (
                          <strong style={{ color: '#22C58B', fontWeight: 600 }}>Open Slot</strong>
                        )}
                      </span>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 10.5,
                          color: '#97A9C2',
                          fontWeight: 600,
                          padding: '2px 6px',
                          borderRadius: 4,
                          background: '#111824',
                          border: '1px solid #28374E',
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
                        ...elevatedStripStyle,
                        padding: 12,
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
                            fontSize: 11.5,
                            fontWeight: 600,
                            color: '#97A9C2',
                          }}
                        >
                          {isLocked ? 'Locked Bid' : 'Secret Bid'}
                        </span>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <span
                            style={{
                              fontFamily: FONT_MONO,
                              fontSize: 15,
                              fontWeight: 700,
                              fontVariantNumeric: 'tabular-nums',
                              color: isBidding ? '#F1F5FA' : '#7689A3',
                            }}
                          >
                            {currentBid > 0 ? `$${currentBid.toFixed(1)}M` : '$0.0M'}
                          </span>
                          <span
                            style={{
                              fontFamily: FONT_MONO,
                              fontSize: 11,
                              fontWeight: 600,
                              padding: '2px 6px',
                              borderRadius: 5,
                              background: isBidding
                                ? 'rgba(29, 122, 252, 0.16)'
                                : '#111824',
                              color: isBidding ? '#4595FF' : '#7689A3',
                            }}
                          >
                            {currentBid > 0 ? `${currentYears}Y` : 'PASS'}
                          </span>
                        </div>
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
                            fontSize: 12,
                            fontWeight: 500,
                            color: '#97A9C2',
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
                            background: '#0B1018',
                            border: '1px solid #28374E',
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
                                  padding: '4px 11px',
                                  borderRadius: 5,
                                  border: 'none',
                                  background: selected ? '#1D7AFC' : 'transparent',
                                  color: selected ? '#F1F5FA' : '#97A9C2',
                                  fontFamily: FONT_MONO,
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  fontVariantNumeric: 'tabular-nums',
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
                              accentColor: '#1D7AFC',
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
                                border: '1px solid #28374E',
                                background: '#111824',
                                color: currentBid > 0 ? '#F1F5FA' : '#7689A3',
                                fontFamily: FONT_MONO,
                                fontSize: 11,
                                fontWeight: 600,
                                fontVariantNumeric: 'tabular-nums',
                                cursor: busy || currentBid <= 0 ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                              }}
                            >
                              <Minus size={11} strokeWidth={2} /> $0.5M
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
                                    ? '1px solid rgba(34, 197, 139, 0.4)'
                                    : '1px solid #1E2A3B',
                                background:
                                  remainingBudget >= 0.5
                                    ? 'rgba(34, 197, 139, 0.12)'
                                    : '#111824',
                                color: remainingBudget >= 0.5 ? '#22C58B' : '#7689A3',
                                fontFamily: FONT_MONO,
                                fontSize: 11,
                                fontWeight: 600,
                                fontVariantNumeric: 'tabular-nums',
                                cursor:
                                  busy || remainingBudget < 0.5 ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                              }}
                            >
                              <Plus size={11} strokeWidth={2} /> $0.5M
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
                                padding: '6px 11px',
                                borderRadius: 6,
                                border: '1px solid #28374E',
                                background: '#1F2D42',
                                color: '#F1F5FA',
                                fontFamily: FONT_BODY,
                                fontSize: 11.5,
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
                        ...elevatedStripStyle,
                        padding: 10,
                        color: '#7689A3',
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
                ...panelStyle,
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
                    fontFamily: FONT_DISPLAY,
                    fontSize: 18,
                    fontWeight: 700,
                    color: '#F1F5FA',
                    letterSpacing: '0.01em',
                  }}
                >
                  Ready to submit your sealed envelope?
                </div>
                <div style={{ fontSize: 12.5, color: '#97A9C2', marginTop: 3 }}>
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
                  borderRadius: 8,
                  border: '1px solid #4595FF',
                  background: '#1D7AFC',
                  color: '#F1F5FA',
                  fontFamily: FONT_BODY,
                  fontWeight: 700,
                  fontSize: 13.5,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  opacity: busy ? 0.6 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Lock size={15} strokeWidth={1.75} />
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
                        opacity: 0.9,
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
                ...panelStyle,
                padding: '18px 24px',
                borderColor: 'rgba(34, 197, 139, 0.4)',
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
                  <CheckCircle2 size={22} strokeWidth={1.75} color="#22C58B" />
                  <div>
                    <div
                      style={{
                        fontFamily: FONT_DISPLAY,
                        fontWeight: 700,
                        fontSize: 19,
                        color: '#F1F5FA',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span>Secret Bids Locked</span>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 13,
                          fontWeight: 600,
                          color: '#22C58B',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        Total ${totalAllocated.toFixed(1)}M
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, color: '#97A9C2', marginTop: 2 }}>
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
                    borderTop: '1px solid #1E2A3B',
                  }}
                >
                  {lockedBidSummary.map((entry) => (
                    <div
                      key={entry.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '5px 10px',
                        borderRadius: 6,
                        background: '#182232',
                        fontSize: 12,
                      }}
                    >
                      <span style={{ color: '#F1F5FA', fontWeight: 600 }}>{entry.ign}</span>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 11.5,
                          fontWeight: 600,
                          color: '#22C58B',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        ${entry.amount.toFixed(1)}M
                      </span>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 10.5,
                          fontWeight: 600,
                          color: '#4595FF',
                          padding: '1px 5px',
                          borderRadius: 4,
                          background: 'rgba(29, 122, 252, 0.14)',
                        }}
                      >
                        {entry.years}Y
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
                    ...panelStyle,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    borderColor: isMyWin
                      ? 'rgba(34, 197, 139, 0.5)'
                      : winnerTeam
                        ? '#28374E'
                        : '#1E2A3B',
                  }}
                >
                  {/* Winner Strip */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: isMyWin ? 'rgba(34, 197, 139, 0.12)' : '#182232',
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
                                fontSize: 11,
                                fontWeight: 600,
                                color: isMyWin ? '#22C58B' : '#97A9C2',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <Trophy size={11} strokeWidth={1.75} />
                              {isMyWin ? 'Signed by You' : 'Winning Org'}
                            </div>
                            <div
                              style={{
                                fontFamily: FONT_DISPLAY,
                                fontSize: 16,
                                fontWeight: 700,
                                color: '#F1F5FA',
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
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            flexShrink: 0,
                          }}
                        >
                          <span
                            style={{
                              fontFamily: FONT_MONO,
                              fontSize: 14,
                              fontWeight: 700,
                              fontVariantNumeric: 'tabular-nums',
                              color: isMyWin ? '#22C58B' : '#F1F5FA',
                            }}
                          >
                            ${item.winningBid.toFixed(1)}M
                          </span>
                          {winningYears && (
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 11,
                                fontWeight: 700,
                                padding: '2px 6px',
                                borderRadius: 4,
                                background: '#111824',
                                color: '#4595FF',
                              }}
                            >
                              {winningYears}Y
                            </span>
                          )}
                        </div>
                      </>
                    ) : (
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: '#7689A3',
                          width: '100%',
                          textAlign: 'center',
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
                        fontSize: 11,
                        fontWeight: 600,
                        color: isRivalExpiring ? '#FF6B70' : '#97A9C2',
                        background: isRivalExpiring
                          ? 'rgba(229, 72, 77, 0.14)'
                          : '#182232',
                        border: isRivalExpiring
                          ? '1px solid rgba(229, 72, 77, 0.45)'
                          : '1px solid #28374E',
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
                      ...elevatedStripStyle,
                      padding: '8px 10px',
                      fontSize: 11.5,
                      color: '#97A9C2',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span style={{ color: '#7689A3', fontWeight: 600 }}>Bids</span>
                    {sortedBids.length > 0 ? (
                      sortedBids.map((b) => {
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
                          <span
                            key={b.teamId}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '2px 7px',
                              borderRadius: 5,
                              background: isWinnerBid
                                ? 'rgba(34, 197, 139, 0.12)'
                                : '#111824',
                              color: isWinnerBid ? '#F1F5FA' : '#97A9C2',
                              fontWeight: isWinnerBid ? 600 : 500,
                            }}
                          >
                            <span>{b.teamName}</span>
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 11,
                                fontVariantNumeric: 'tabular-nums',
                                color: isWinnerBid ? '#22C58B' : '#97A9C2',
                              }}
                            >
                              ${b.amount.toFixed(1)}M{bYears ? ` (${bYears}Y)` : ''}
                            </span>
                          </span>
                        );
                      })
                    ) : (
                      <span style={{ color: '#7689A3' }}>All managers passed</span>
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
                borderRadius: 8,
                border: '1px solid #4595FF',
                background: '#1D7AFC',
                color: '#F1F5FA',
                fontFamily: FONT_BODY,
                fontWeight: 700,
                fontSize: 14,
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.6 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {busy
                ? 'Advancing...'
                : isOffseason
                  ? 'Proceed to Offseason Redraft'
                  : 'Continue to Pre-Summer Transfer Window'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};
