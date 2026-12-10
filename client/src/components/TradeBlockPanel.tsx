import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  Check,
  Inbox,
  Send,
  Store,
  X,
} from 'lucide-react';
import {
  CompetitorTeam,
  ProPlayer,
  ROLES,
  RoomState,
  TradeOffer,
} from '@shared/types';
import { PlayerCard } from './PlayerCard';
import { TeamBadge } from './TeamBadge';

export interface TradeBlockPanelProps {
  room: RoomState;
  myTeam: CompetitorTeam;
  playerId: string;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
}

const FONT_SERIF = "var(--font-serif, 'Cinzel', serif)";
const FONT_DISPLAY = "var(--font-display, 'Bebas Neue', sans-serif)";
const FONT_UI = "var(--font-sans, 'Inter', -apple-system, BlinkMacSystemFont, sans-serif)";

const sectionStyle: React.CSSProperties = {
  background: 'rgba(8, 15, 28, 0.85)',
  border: '1px solid rgba(200, 170, 110, 0.28)',
  borderRadius: 12,
  padding: 16,
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
};

const sectionHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 10,
  paddingBottom: 10,
  borderBottom: '1px solid rgba(200, 170, 110, 0.2)',
};

const sectionTitleStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  fontFamily: FONT_SERIF,
  fontSize: 14,
  fontWeight: 700,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: '#f0d79a',
};

const labelStyle: React.CSSProperties = {
  fontSize: 10.5,
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: '#c8aa6e',
};

const selectStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 11px',
  borderRadius: 8,
  background: 'rgba(6, 12, 24, 0.92)',
  border: '1px solid rgba(200, 170, 110, 0.35)',
  color: '#f0e6d2',
  fontFamily: FONT_UI,
  fontSize: 13,
  outline: 'none',
};

function getTeamPlayers(team: CompetitorTeam): Array<{ player: ProPlayer; isBench: boolean }> {
  const list: Array<{ player: ProPlayer; isBench: boolean }> = [];
  for (const role of ROLES) {
    const p = team.roster[role];
    if (p) list.push({ player: p, isBench: false });
  }
  for (const bp of team.bench ?? []) {
    list.push({ player: bp, isBench: true });
  }
  return list;
}

export const TradeBlockPanel: React.FC<TradeBlockPanelProps> = ({
  room,
  myTeam,
  playerId,
  busy,
  onAction,
}) => {
  const allTradeOffers = room.tradeOffers ?? [];

  const incomingOffers = useMemo(
    () =>
      allTradeOffers.filter(
        (offer) => offer.toTeamId === myTeam.id && offer.status === 'PENDING'
      ),
    [allTradeOffers, myTeam.id]
  );

  const outgoingOffers = useMemo(
    () =>
      allTradeOffers.filter(
        (offer) => offer.fromTeamId === myTeam.id && offer.status === 'PENDING'
      ),
    [allTradeOffers, myTeam.id]
  );

  const myPlayers = useMemo(() => getTeamPlayers(myTeam), [myTeam]);

  const friendTeams = useMemo(
    () =>
      room.humanTeamIds
        .filter((id) => id !== myTeam.id)
        .map((id) => room.teams[id])
        .filter((t): t is CompetitorTeam => Boolean(t)),
    [room.humanTeamIds, room.teams, myTeam.id]
  );

  const [offeredPlayerId, setOfferedPlayerId] = useState<string>(
    myPlayers[0]?.player.id ?? ''
  );
  const [targetTeamId, setTargetTeamId] = useState<string>(
    friendTeams[0]?.id ?? ''
  );
  const [requestedPlayerId, setRequestedPlayerId] = useState<string>('');
  const [requestedCashM, setRequestedCashM] = useState<number>(0);

  const effectiveOfferedId = myPlayers.some((p) => p.player.id === offeredPlayerId)
    ? offeredPlayerId
    : myPlayers[0]?.player.id ?? '';

  const effectiveTargetTeamId = friendTeams.some((t) => t.id === targetTeamId)
    ? targetTeamId
    : friendTeams[0]?.id ?? '';

  const selectedFriend = useMemo(
    () => friendTeams.find((t) => t.id === effectiveTargetTeamId) ?? null,
    [friendTeams, effectiveTargetTeamId]
  );

  const friendPlayers = useMemo(
    () => (selectedFriend ? getTeamPlayers(selectedFriend) : []),
    [selectedFriend]
  );

  const effectiveRequestedPlayerId = friendPlayers.some(
    (p) => p.player.id === requestedPlayerId
  )
    ? requestedPlayerId
    : '';

  const activeShopOffer = myTeam.activeShopOffer ?? null;
  const shoppedPlayer = useMemo(() => {
    if (!activeShopOffer) return null;
    return myPlayers.find((p) => p.player.id === activeShopOffer.playerId)?.player ?? null;
  }, [activeShopOffer, myPlayers]);

  const handleRespondTrade = async (
    offer: TradeOffer,
    decision: 'ACCEPT' | 'DECLINE'
  ) => {
    if (busy) return;
    await onAction('trade:respond', {
      code: room.code,
      playerId,
      tradeOfferId: offer.id,
      decision,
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

  const handleProposeTrade = async () => {
    if (busy || !effectiveOfferedId || !effectiveTargetTeamId) return;
    const ok = await onAction('trade:propose', {
      code: room.code,
      playerId,
      toTeamId: effectiveTargetTeamId,
      offeredPlayerId: effectiveOfferedId,
      requestedPlayerId: effectiveRequestedPlayerId || null,
      requestedCashM,
    });
    if (ok) {
      setRequestedPlayerId('');
      setRequestedCashM(0);
    }
  };

  const canSendProposal =
    !busy &&
    Boolean(effectiveOfferedId) &&
    Boolean(effectiveTargetTeamId) &&
    (Boolean(effectiveRequestedPlayerId) || requestedCashM > 0);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        fontFamily: FONT_UI,
        color: '#f0e6d2',
      }}
    >
      {/* SECTION 1: INCOMING TRADE OFFERS FROM FRIENDS */}
      <section style={sectionStyle}>
        <div style={sectionHeaderStyle}>
          <div style={sectionTitleStyle}>
            <Inbox size={15} color="#c8aa6e" />
            <span>Incoming Trade Offers</span>
            {incomingOffers.length > 0 && (
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: 99,
                  background: 'rgba(200, 170, 110, 0.2)',
                  border: '1px solid rgba(200, 170, 110, 0.5)',
                  color: '#f0d79a',
                }}
              >
                {incomingOffers.length} PENDING
              </span>
            )}
          </div>
          <span style={{ fontSize: 11.5, color: '#9fb0c8' }}>
            Direct Manager Proposals
          </span>
        </div>

        {incomingOffers.length === 0 ? (
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 9,
              background: 'rgba(5, 11, 20, 0.72)',
              border: '1px solid rgba(200, 170, 110, 0.16)',
              color: '#9fb0c8',
              fontSize: 12.5,
            }}
          >
            No pending trade offers from rival managers.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {incomingOffers.map((offer) => {
              const fromTeam = room.teams[offer.fromTeamId];
              const canAffordCash =
                offer.requestedCashM <= 0 || myTeam.budget + 0.001 >= offer.requestedCashM;
              return (
                <div
                  key={offer.id}
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    background: 'rgba(10, 19, 34, 0.9)',
                    border: '1px solid rgba(200, 170, 110, 0.36)',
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
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {fromTeam && (
                        <TeamBadge
                          logo={fromTeam.logo}
                          tag={fromTeam.tag}
                          teamName={fromTeam.name}
                          useOfficialLogo={!fromTeam.isHuman}
                          size={24}
                        />
                      )}
                      <span style={{ fontSize: 13.5, fontWeight: 700, color: '#f0e6d2' }}>
                        {offer.fromTeamName}
                      </span>
                      <span style={{ fontSize: 12, color: '#9fb0c8' }}>proposed a trade</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        type="button"
                        disabled={busy || !canAffordCash}
                        onClick={() => void handleRespondTrade(offer, 'ACCEPT')}
                        title={
                          canAffordCash
                            ? 'Accept this trade immediately'
                            : `Requires $${offer.requestedCashM.toFixed(1)}M cash`
                        }
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '7px 14px',
                          borderRadius: 8,
                          border: canAffordCash
                            ? '1px solid rgba(240, 215, 154, 0.65)'
                            : '1px solid rgba(200, 170, 110, 0.16)',
                          background: canAffordCash
                            ? 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)'
                            : 'rgba(16, 27, 46, 0.65)',
                          color: canAffordCash ? '#09111f' : '#64748b',
                          fontFamily: FONT_UI,
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: busy || !canAffordCash ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <Check size={13} />
                        Accept Trade
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRespondTrade(offer, 'DECLINE')}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '7px 12px',
                          borderRadius: 8,
                          border: '1px solid rgba(251, 113, 133, 0.4)',
                          background: 'rgba(244, 63, 94, 0.14)',
                          color: '#fb7185',
                          fontFamily: FONT_UI,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: busy ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <X size={13} />
                        Decline
                      </button>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                      gap: 12,
                    }}
                  >
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 9,
                        background: 'rgba(6, 12, 24, 0.88)',
                        border: '1px solid rgba(10, 200, 185, 0.34)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <span style={{ ...labelStyle, color: '#5eead4' }}>You Receive</span>
                      <PlayerCard player={offer.offeredPlayer} compact />
                    </div>

                    <div
                      style={{
                        padding: 10,
                        borderRadius: 9,
                        background: 'rgba(6, 12, 24, 0.88)',
                        border: '1px solid rgba(200, 170, 110, 0.3)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <span style={{ ...labelStyle, color: '#f0d79a' }}>You Send</span>
                      {offer.requestedPlayer && (
                        <PlayerCard player={offer.requestedPlayer} compact />
                      )}
                      {offer.requestedCashM > 0 && (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '7px 10px',
                            borderRadius: 7,
                            background: 'rgba(200, 170, 110, 0.14)',
                            border: '1px solid rgba(200, 170, 110, 0.38)',
                            fontFamily: FONT_DISPLAY,
                            fontSize: 17,
                            letterSpacing: '0.04em',
                            color: '#f0d79a',
                          }}
                        >
                          <Banknote size={14} color="#c8aa6e" />
                          ${offer.requestedCashM.toFixed(1)}M Cash
                        </div>
                      )}
                      {!offer.requestedPlayer && offer.requestedCashM <= 0 && (
                        <div style={{ fontSize: 12, color: '#9fb0c8' }}>
                          No return asset requested
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {outgoingOffers.length > 0 && (
          <div
            style={{
              paddingTop: 8,
              borderTop: '1px solid rgba(200, 170, 110, 0.18)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <span style={labelStyle}>Outgoing Pending Proposals ({outgoingOffers.length})</span>
            {outgoingOffers.map((offer) => (
              <div
                key={offer.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'rgba(5, 11, 20, 0.78)',
                  border: '1px solid rgba(200, 170, 110, 0.2)',
                  fontSize: 12,
                  color: '#9fb0c8',
                }}
              >
                <span>
                  Sent <strong style={{ color: '#f0e6d2' }}>{offer.offeredPlayer.ign}</strong> to{' '}
                  <strong style={{ color: '#f0e6d2' }}>{offer.toTeamName}</strong> for{' '}
                  {offer.requestedPlayer ? (
                    <strong style={{ color: '#f0d79a' }}>{offer.requestedPlayer.ign}</strong>
                  ) : null}
                  {offer.requestedPlayer && offer.requestedCashM > 0 ? ' + ' : ''}
                  {offer.requestedCashM > 0 ? (
                    <span style={{ color: '#34d399', fontWeight: 700 }}>
                      ${offer.requestedCashM.toFixed(1)}M
                    </span>
                  ) : null}
                </span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: '#c8aa6e',
                  }}
                >
                  AWAITING REPLY
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 2: UNLOAD / SELL PLAYER TO LEAGUE (INSTANT MARKET) */}
      <section style={sectionStyle}>
        <div style={sectionHeaderStyle}>
          <div style={sectionTitleStyle}>
            <Store size={15} color="#0ac8b9" />
            <span>League Trade Market</span>
          </div>
          <span style={{ fontSize: 11.5, color: '#9fb0c8' }}>
            Instant AI Buyout &amp; Swap Quotes
          </span>
        </div>

        {/* Active Shop Offer Cards */}
        {activeShopOffer && (
          <div
            style={{
              padding: 14,
              borderRadius: 10,
              background:
                'linear-gradient(155deg, rgba(10, 32, 48, 0.88) 0%, rgba(8, 15, 28, 0.94) 100%)',
              border: '1px solid rgba(10, 200, 185, 0.45)',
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
              <span
                style={{
                  fontFamily: FONT_SERIF,
                  fontSize: 13.5,
                  fontWeight: 700,
                  letterSpacing: '0.05em',
                  color: '#f0e6d2',
                }}
              >
                Active League Quotes for{' '}
                <span style={{ color: '#5eead4' }}>
                  {shoppedPlayer ? `${shoppedPlayer.ign} (${shoppedPlayer.role})` : 'Selected Player'}
                </span>
              </span>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  color: '#c8aa6e',
                }}
              >
                CHOOSE ONE DEAL OR SHOP ANOTHER
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: 12,
              }}
            >
              {/* Instant Cash Buyout */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 9,
                  background: 'rgba(8, 15, 28, 0.9)',
                  border: '1px solid rgba(200, 170, 110, 0.35)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span style={{ ...labelStyle, color: '#f0d79a' }}>Instant Cash Buyout</span>
                    <Banknote size={14} color="#c8aa6e" />
                  </div>
                  <div
                    style={{
                      fontFamily: FONT_DISPLAY,
                      fontSize: 32,
                      letterSpacing: '0.04em',
                      color: '#34d399',
                      lineHeight: 1.05,
                    }}
                  >
                    +${activeShopOffer.cashBuyoutM.toFixed(1)}M
                  </div>
                  <div style={{ fontSize: 12, color: '#9fb0c8', lineHeight: 1.4 }}>
                    Liquidate contract immediately to the league pool and add cash to your budget.
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAcceptAiBuyout()}
                  style={{
                    width: '100%',
                    padding: '9px 14px',
                    borderRadius: 8,
                    border: '1px solid rgba(240, 215, 154, 0.65)',
                    background: 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)',
                    color: '#09111f',
                    fontFamily: FONT_UI,
                    fontSize: 12.5,
                    fontWeight: 800,
                    cursor: busy ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Banknote size={14} />
                  Sell for Cash
                </button>
              </div>

              {/* League Swap Deal */}
              {activeShopOffer.swapOffer && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 9,
                    background: 'rgba(8, 15, 28, 0.9)',
                    border: '1px solid rgba(10, 200, 185, 0.4)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span style={{ ...labelStyle, color: '#5eead4' }}>
                        League Swap Deal · {activeShopOffer.swapOffer.aiTeamName}
                      </span>
                      {activeShopOffer.swapOffer.cashBonusM > 0 && (
                        <span
                          style={{
                            fontFamily: FONT_DISPLAY,
                            fontSize: 16,
                            letterSpacing: '0.04em',
                            padding: '1px 8px',
                            borderRadius: 4,
                            background: 'rgba(16, 185, 129, 0.16)',
                            border: '1px solid rgba(52, 211, 153, 0.4)',
                            color: '#34d399',
                          }}
                        >
                          +${activeShopOffer.swapOffer.cashBonusM.toFixed(1)}M
                        </span>
                      )}
                    </div>

                    <PlayerCard player={activeShopOffer.swapOffer.incomingPlayer} compact />
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAcceptAiSwap()}
                    style={{
                      width: '100%',
                      padding: '9px 14px',
                      borderRadius: 8,
                      border: '1px solid rgba(10, 200, 185, 0.55)',
                      background: 'rgba(10, 200, 185, 0.16)',
                      color: '#5eead4',
                      fontFamily: FONT_UI,
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: busy ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <ArrowLeftRight size={14} />
                    Accept Swap
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Roster List for Shopping */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: 10,
          }}
        >
          {myPlayers.map(({ player, isBench }) => {
            const isShopped = activeShopOffer?.playerId === player.id;
            return (
              <div
                key={player.id}
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: isShopped
                    ? 'rgba(16, 27, 46, 0.92)'
                    : 'rgba(5, 11, 20, 0.82)',
                  border: isShopped
                    ? '1px solid rgba(10, 200, 185, 0.52)'
                    : '1px solid rgba(200, 170, 110, 0.24)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <PlayerCard player={player} compact />
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span style={labelStyle}>
                    {isBench ? 'BENCH' : `STARTER · ${player.role}`}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleShopPlayer(player.id)}
                    style={{
                      padding: '6px 11px',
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
                    }}
                  >
                    <Store size={12} />
                    {isShopped ? 'Refresh Quotes' : 'Shop Player'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: OFFER DIRECT TRADE TO A FRIEND */}
      {room.humanTeamIds.length > 1 && friendTeams.length > 0 && (
        <section style={sectionStyle}>
          <div style={sectionHeaderStyle}>
            <div style={sectionTitleStyle}>
              <Send size={15} color="#c8aa6e" />
              <span>Offer Direct Trade to a Friend</span>
            </div>
            <span style={{ fontSize: 11.5, color: '#9fb0c8' }}>
              Player-for-Player or Cash Deal
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: 12,
            }}
          >
            {/* 1. Player you offer */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={labelStyle}>Your Player to Offer</label>
              <select
                value={effectiveOfferedId}
                onChange={(e) => setOfferedPlayerId(e.target.value)}
                style={selectStyle}
              >
                {myPlayers.map(({ player, isBench }) => (
                  <option key={player.id} value={player.id}>
                    {player.ign} ({player.role} · {player.rating} OVR{isBench ? ' · Bench' : ''})
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Target Friend Team */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={labelStyle}>Target Manager</label>
              <select
                value={effectiveTargetTeamId}
                onChange={(e) => {
                  setTargetTeamId(e.target.value);
                  setRequestedPlayerId('');
                }}
                style={selectStyle}
              >
                {friendTeams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name} ({team.tag}) — ${team.budget.toFixed(1)}M
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Optional Requested Player */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={labelStyle}>Request Player (Optional)</label>
              <select
                value={effectiveRequestedPlayerId}
                onChange={(e) => setRequestedPlayerId(e.target.value)}
                style={selectStyle}
              >
                <option value="">Cash Only (No Player)</option>
                {friendPlayers.map(({ player, isBench }) => (
                  <option key={player.id} value={player.id}>
                    {player.ign} ({player.role} · {player.rating} OVR{isBench ? ' · Bench' : ''})
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Optional Cash Requested ($0-$15M) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <label style={labelStyle}>Cash Requested</label>
                <span
                  style={{
                    fontFamily: FONT_DISPLAY,
                    fontSize: 18,
                    letterSpacing: '0.04em',
                    color: requestedCashM > 0 ? '#5eead4' : '#7d8fa8',
                  }}
                >
                  ${requestedCashM.toFixed(1)}M
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={15}
                step={0.5}
                value={requestedCashM}
                onChange={(e) => setRequestedCashM(Number(e.target.value))}
                style={{
                  width: '100%',
                  marginTop: 7,
                  accentColor: '#0ac8b9',
                  cursor: 'pointer',
                }}
              />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 10.5,
                  color: '#7d8fa8',
                }}
              >
                <span>$0M</span>
                <span>$7.5M</span>
                <span>$15M</span>
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              paddingTop: 10,
              borderTop: '1px solid rgba(200, 170, 110, 0.18)',
            }}
          >
            <span style={{ fontSize: 12, color: '#9fb0c8' }}>
              {canSendProposal
                ? 'Proposal will appear immediately in the target manager’s Trade Block.'
                : 'Select a player to request or add cash ($0.5M–$15.0M) to send an offer.'}
            </span>

            <button
              type="button"
              disabled={!canSendProposal}
              onClick={() => void handleProposeTrade()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '9px 16px',
                borderRadius: 8,
                border: canSendProposal
                  ? '1px solid rgba(240, 215, 154, 0.65)'
                  : '1px solid rgba(200, 170, 110, 0.16)',
                background: canSendProposal
                  ? 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)'
                  : 'rgba(16, 27, 46, 0.65)',
                color: canSendProposal ? '#09111f' : '#64748b',
                fontFamily: FONT_UI,
                fontSize: 12.5,
                fontWeight: 800,
                cursor: canSendProposal ? 'pointer' : 'not-allowed',
              }}
            >
              <Send size={13} />
              Send Trade Offer
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
