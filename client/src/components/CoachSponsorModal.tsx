import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  CheckCircle2,
  Coins,
  FileSignature,
  GraduationCap,
  Lock,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { CompetitorTeam, HeadCoach, RoomState, SponsorContract } from '@shared/types';
import { LEGENDARY_COACHES, SPONSOR_TEMPLATES } from '@shared/coaches';
import { TeamBadge } from './TeamBadge';
import { OfferSheetPanel } from './OfferSheetPanel';
import { TradeBlockPanel } from './TradeBlockPanel';

export interface CoachSponsorModalProps {
  room: RoomState;
  myTeam: CompetitorTeam;
  playerId: string;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
  onClose: () => void;
}

type FrontOfficeTab = 'coach' | 'sponsor' | 'contracts' | 'trades';

const FONT_UI = "'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace";

const TIER_STYLES: Record<
  SponsorContract['tier'],
  { accent: string; bg: string; border: string; badgeText: string }
> = {
  SAFE: {
    accent: '#34d399',
    bg: 'rgba(16, 185, 129, 0.1)',
    border: 'rgba(52, 211, 153, 0.3)',
    badgeText: 'SAFE TIER',
  },
  CONTENDER: {
    accent: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.1)',
    border: 'rgba(56, 189, 248, 0.3)',
    badgeText: 'CONTENDER TIER',
  },
  DYNASTY: {
    accent: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.1)',
    border: 'rgba(251, 191, 36, 0.32)',
    badgeText: 'DYNASTY TIER',
  },
};

const STATUS_STYLES: Record<
  SponsorContract['status'],
  { color: string; bg: string; border: string }
> = {
  ACTIVE: {
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.12)',
    border: 'rgba(56, 189, 248, 0.32)',
  },
  PAID: {
    color: '#34d399',
    bg: 'rgba(16, 185, 129, 0.12)',
    border: 'rgba(52, 211, 153, 0.32)',
  },
  FAILED: {
    color: '#fb7185',
    bg: 'rgba(244, 63, 94, 0.12)',
    border: 'rgba(251, 113, 133, 0.32)',
  },
};

export const CoachSponsorModal: React.FC<CoachSponsorModalProps> = ({
  room,
  myTeam,
  playerId,
  busy,
  onAction,
  onClose,
}) => {
  const incomingOfferCount = useMemo(
    () =>
      (room.offerSheets ?? []).filter(
        (os) => os.targetTeamId === myTeam.id && os.status === 'PENDING'
      ).length,
    [room.offerSheets, myTeam.id]
  );

  const incomingTradeCount = useMemo(
    () =>
      (room.tradeOffers ?? []).filter(
        (tr) => tr.toTeamId === myTeam.id && tr.status === 'PENDING'
      ).length,
    [room.tradeOffers, myTeam.id]
  );

  const [tab, setTab] = useState<FrontOfficeTab>(
    incomingTradeCount > 0
      ? 'trades'
      : incomingOfferCount > 0
        ? 'contracts'
        : 'coach'
  );

  const coachOwners = useMemo(() => {
    const map = new Map<string, CompetitorTeam>();
    for (const id of room.humanTeamIds) {
      const t = room.teams[id];
      if (t?.coach?.id) {
        map.set(t.coach.id, t);
      }
    }
    return map;
  }, [room.humanTeamIds, room.teams]);

  const handleSignCoach = async (coach: HeadCoach) => {
    if (busy) return;
    await onAction('coach:sign', {
      code: room.code,
      playerId,
      coachId: coach.id,
    });
  };

  const handleSelectSponsor = async (sponsorId: string) => {
    if (busy) return;
    await onAction('sponsor:select', {
      code: room.code,
      playerId,
      sponsorId,
    });
  };

  const tabs: Array<{
    id: FrontOfficeTab;
    label: string;
    icon: React.FC<{ size?: number }>;
    badge?: number;
  }> = [
    { id: 'coach', label: 'Head Coach', icon: GraduationCap },
    { id: 'sponsor', label: 'Season Sponsor', icon: Briefcase },
    {
      id: 'contracts',
      label: 'Contracts & Offer Sheets',
      icon: FileSignature,
      badge: incomingOfferCount,
    },
    {
      id: 'trades',
      label: 'Trade Block',
      icon: ArrowLeftRight,
      badge: incomingTradeCount,
    },
  ];

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 96,
        background: 'rgba(0, 0, 0, 0.8)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        fontFamily: FONT_UI,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 1020,
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background: '#111114',
          border: '1px solid rgba(255, 255, 255, 0.09)',
          borderRadius: 14,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.82)',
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
            padding: '16px 22px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <TeamBadge
              logo={myTeam.logo}
              tag={myTeam.tag}
              teamName={myTeam.name}
              useOfficialLogo={!myTeam.isHuman}
              size={38}
            />
            <div style={{ minWidth: 0 }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: '-0.01em',
                  color: '#f4f4f5',
                  lineHeight: 1.2,
                }}
              >
                Front Office HQ
              </h2>
              <div
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 11.5,
                  color: '#71717a',
                  marginTop: 2,
                }}
              >
                {myTeam.name} · Season {room.seasonYear}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 8,
                background: '#18181b',
                border: '1px solid rgba(52, 211, 153, 0.28)',
                color: '#34d399',
                fontFamily: FONT_MONO,
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              <Coins size={14} />
              ${myTeam.budget.toFixed(1)}M
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Front Office Modal"
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                border: '1px solid rgba(255, 255, 255, 0.1)',
                background: '#18181b',
                color: '#a1a1aa',
                display: 'inline-flex',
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
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 6,
            padding: '10px 22px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            background: '#09090b',
            flexShrink: 0,
          }}
        >
          {tabs.map((item) => {
            const active = tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '8px 13px',
                  borderRadius: 8,
                  border: active
                    ? '1px solid rgba(255, 255, 255, 0.2)'
                    : '1px solid transparent',
                  background: active ? '#18181b' : 'transparent',
                  color: active ? '#f4f4f5' : '#a1a1aa',
                  fontFamily: FONT_UI,
                  fontWeight: active ? 700 : 500,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                <Icon size={14} />
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      padding: '1px 6px',
                      borderRadius: 4,
                      background: 'rgba(244, 63, 94, 0.18)',
                      border: '1px solid rgba(251, 113, 133, 0.45)',
                      color: '#fb7185',
                      fontSize: 10.5,
                      fontWeight: 700,
                    }}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div
          style={{
            padding: '18px 22px 22px',
            overflowY: 'auto',
            flex: 1,
            minHeight: 0,
            background: '#09090b',
          }}
        >
          {/* TAB 1: HEAD COACH */}
          {tab === 'coach' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Current Signed Coach Banner */}
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 11,
                  background: '#111114',
                  border: myTeam.coach
                    ? `1px solid ${myTeam.coach.accentColor}55`
                    : '1px dashed rgba(255, 255, 255, 0.14)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 10,
                      fontWeight: 600,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      color: myTeam.coach ? myTeam.coach.accentColor : '#71717a',
                    }}
                  >
                    Current Head Coach
                  </div>
                  {myTeam.coach ? (
                    <>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: 8,
                          marginTop: 4,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 17,
                            fontWeight: 700,
                            color: '#f4f4f5',
                          }}
                        >
                          {myTeam.coach.name}
                        </span>
                        <span
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 10.5,
                            fontWeight: 600,
                            padding: '2px 6px',
                            borderRadius: 4,
                            background: '#18181b',
                            border: '1px solid rgba(255, 255, 255, 0.09)',
                            color: '#a1a1aa',
                          }}
                        >
                          {myTeam.coach.region}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: '#d4d4d8', marginTop: 4 }}>
                        <Sparkles
                          size={12}
                          style={{ verticalAlign: '-2px', marginRight: 5 }}
                          color={myTeam.coach.accentColor}
                        />
                        {myTeam.coach.perkLabel}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 13, color: '#a1a1aa', marginTop: 4 }}>
                      No Head Coach signed yet. Hire a coach below for a permanent tactical perk.
                    </div>
                  )}
                </div>
                {myTeam.coach && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '4px 10px',
                      borderRadius: 6,
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(52, 211, 153, 0.35)',
                      color: '#34d399',
                      fontFamily: FONT_MONO,
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    <CheckCircle2 size={13} />
                    ACTIVE
                  </span>
                )}
              </div>

              {/* All Legendary Coaches Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))',
                  gap: 12,
                }}
              >
                {LEGENDARY_COACHES.map((coach) => {
                  const owner = coachOwners.get(coach.id);
                  const isMine = owner?.id === myTeam.id;
                  const takenByRival = Boolean(owner && !isMine);
                  const canAfford = myTeam.budget >= coach.cost;

                  return (
                    <div
                      key={coach.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: 14,
                        borderRadius: 11,
                        background: isMine ? '#18181b' : '#111114',
                        border: isMine
                          ? `1px solid ${coach.accentColor}66`
                          : '1px solid rgba(255, 255, 255, 0.09)',
                        borderTop: `2px solid ${coach.accentColor}`,
                        opacity: takenByRival ? 0.68 : 1,
                        minWidth: 0,
                      }}
                    >
                      <div>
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
                              fontSize: 15.5,
                              fontWeight: 700,
                              color: '#f4f4f5',
                            }}
                          >
                            {coach.name}
                          </div>
                          <span
                            style={{
                              fontFamily: FONT_MONO,
                              fontSize: 10.5,
                              fontWeight: 600,
                              padding: '2px 6px',
                              borderRadius: 4,
                              background: '#18181b',
                              border: '1px solid rgba(255, 255, 255, 0.08)',
                              color: '#a1a1aa',
                            }}
                          >
                            {coach.region}
                          </span>
                        </div>

                        <div
                          style={{
                            marginTop: 8,
                            fontSize: 12.5,
                            color: '#a1a1aa',
                            lineHeight: 1.45,
                          }}
                        >
                          {coach.perkLabel}
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          paddingTop: 10,
                          borderTop: '1px solid rgba(255, 255, 255, 0.07)',
                        }}
                      >
                        <span
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 13,
                            fontWeight: 700,
                            color: '#e4e4e7',
                          }}
                        >
                          ${coach.cost.toFixed(1)}M
                        </span>

                        {isMine ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontFamily: FONT_MONO,
                              fontSize: 11,
                              fontWeight: 700,
                              color: '#34d399',
                            }}
                          >
                            <CheckCircle2 size={13} />
                            SIGNED
                          </span>
                        ) : takenByRival ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '3px 8px',
                              borderRadius: 5,
                              background: 'rgba(244, 63, 94, 0.12)',
                              border: '1px solid rgba(251, 113, 133, 0.3)',
                              color: '#fb7185',
                              fontFamily: FONT_MONO,
                              fontSize: 10.5,
                              fontWeight: 600,
                              maxWidth: 165,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                            title={`Signed by ${owner?.name}`}
                          >
                            <Lock size={11} />
                            {owner?.tag || owner?.name}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || !canAfford}
                            onClick={() => void handleSignCoach(coach)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: 7,
                              border: canAfford
                                ? '1px solid rgba(244, 244, 245, 0.25)'
                                : '1px solid rgba(255, 255, 255, 0.08)',
                              background: canAfford ? '#f4f4f5' : '#18181b',
                              color: canAfford ? '#09090b' : '#52525b',
                              fontFamily: FONT_UI,
                              fontWeight: 700,
                              fontSize: 12,
                              cursor: busy || !canAfford ? 'not-allowed' : 'pointer',
                            }}
                          >
                            Hire (${coach.cost.toFixed(1)}M)
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: SEASON SPONSOR */}
          {tab === 'sponsor' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {myTeam.sponsor ? (
                (() => {
                  const sp = myTeam.sponsor;
                  const tierStyle = TIER_STYLES[sp.tier];
                  const statusStyle = STATUS_STYLES[sp.status];
                  return (
                    <div
                      style={{
                        padding: 20,
                        borderRadius: 12,
                        background: '#111114',
                        border: `1px solid ${tierStyle.border}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 14,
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
                        <div>
                          <div
                            style={{
                              fontFamily: FONT_MONO,
                              fontSize: 10.5,
                              fontWeight: 700,
                              letterSpacing: '0.08em',
                              color: tierStyle.accent,
                            }}
                          >
                            SEASON {room.seasonYear} ACTIVE SPONSORSHIP · {tierStyle.badgeText}
                          </div>
                          <h3
                            style={{
                              margin: '4px 0 0',
                              fontSize: 21,
                              fontWeight: 700,
                              color: '#f4f4f5',
                            }}
                          >
                            {sp.name}
                          </h3>
                        </div>

                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: 6,
                            fontFamily: FONT_MONO,
                            fontSize: 11,
                            fontWeight: 700,
                            letterSpacing: '0.06em',
                            color: statusStyle.color,
                            background: statusStyle.bg,
                            border: `1px solid ${statusStyle.border}`,
                          }}
                        >
                          {sp.status}
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: 18,
                          padding: '14px 16px',
                          borderRadius: 9,
                          background: '#18181b',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                        }}
                      >
                        <div>
                          <div
                            style={{
                              fontFamily: FONT_MONO,
                              fontSize: 10,
                              color: '#71717a',
                            }}
                          >
                            PAYOUT
                          </div>
                          <div
                            style={{
                              fontFamily: FONT_MONO,
                              fontSize: 26,
                              fontWeight: 700,
                              color: '#34d399',
                              lineHeight: 1.15,
                              marginTop: 2,
                            }}
                          >
                            +${sp.payoutM.toFixed(1)}M
                          </div>
                        </div>
                        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                          <div
                            style={{
                              fontFamily: FONT_MONO,
                              fontSize: 10,
                              color: '#71717a',
                            }}
                          >
                            OBJECTIVE
                          </div>
                          <div
                            style={{
                              fontSize: 14,
                              fontWeight: 700,
                              color: '#f4f4f5',
                              marginTop: 2,
                            }}
                          >
                            {sp.goalLabel}
                          </div>
                          <div style={{ fontSize: 12.5, color: '#a1a1aa', marginTop: 2 }}>
                            {sp.description}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <>
                  <div style={{ fontSize: 13, color: '#a1a1aa' }}>
                    Choose your Season <strong style={{ color: '#f4f4f5' }}>{room.seasonYear}</strong>{' '}
                    title sponsor. Higher ambitions pay larger cash bonuses if you hit the target.
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                      gap: 14,
                    }}
                  >
                    {SPONSOR_TEMPLATES.map((tpl) => {
                      const tierStyle = TIER_STYLES[tpl.tier];
                      return (
                        <div
                          key={tpl.id}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: 14,
                            padding: 18,
                            borderRadius: 12,
                            background: '#111114',
                            border: '1px solid rgba(255, 255, 255, 0.09)',
                            borderTop: `2px solid ${tierStyle.accent}`,
                          }}
                        >
                          <div>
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
                                  fontWeight: 700,
                                  letterSpacing: '0.08em',
                                  color: tierStyle.accent,
                                }}
                              >
                                {tierStyle.badgeText}
                              </span>
                              <Trophy size={14} color={tierStyle.accent} />
                            </div>
                            <div
                              style={{
                                fontSize: 17,
                                fontWeight: 700,
                                color: '#f4f4f5',
                                marginTop: 6,
                              }}
                            >
                              {tpl.name}
                            </div>
                            <div
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 28,
                                fontWeight: 700,
                                color: '#34d399',
                                lineHeight: 1.1,
                                marginTop: 8,
                              }}
                            >
                              +${tpl.payoutM.toFixed(1)}M
                            </div>
                            <div
                              style={{
                                fontSize: 13,
                                fontWeight: 600,
                                color: '#e4e4e7',
                                marginTop: 10,
                              }}
                            >
                              Goal: {tpl.goalLabel}
                            </div>
                            <p
                              style={{
                                margin: '6px 0 0',
                                fontSize: 12.5,
                                color: '#a1a1aa',
                                lineHeight: 1.45,
                              }}
                            >
                              {tpl.description}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSelectSponsor(tpl.id)}
                            style={{
                              width: '100%',
                              padding: '9px 14px',
                              borderRadius: 8,
                              border: `1px solid ${tierStyle.border}`,
                              background: tierStyle.bg,
                              color: tierStyle.accent,
                              fontFamily: FONT_UI,
                              fontWeight: 700,
                              fontSize: 12.5,
                              cursor: busy ? 'not-allowed' : 'pointer',
                            }}
                          >
                            Sign Sponsor Deal
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: CONTRACTS & OFFER SHEETS */}
          {tab === 'contracts' && (
            <OfferSheetPanel
              room={room}
              myTeam={myTeam}
              playerId={playerId}
              busy={busy}
              onAction={onAction}
            />
          )}

          {/* TAB 4: TRADE BLOCK */}
          {tab === 'trades' && (
            <TradeBlockPanel
              room={room}
              myTeam={myTeam}
              playerId={playerId}
              busy={busy}
              onAction={onAction}
            />
          )}
        </div>
      </div>
    </div>
  );
};
