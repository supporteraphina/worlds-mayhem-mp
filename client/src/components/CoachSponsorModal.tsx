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

const FONT_SERIF = "var(--font-serif, 'Cinzel', serif)";
const FONT_DISPLAY = "var(--font-display, 'Bebas Neue', sans-serif)";
const FONT_UI = "var(--font-sans, 'Inter', -apple-system, BlinkMacSystemFont, sans-serif)";

const TIER_STYLES: Record<
  SponsorContract['tier'],
  { accent: string; bg: string; border: string; badgeText: string }
> = {
  SAFE: {
    accent: '#34d399',
    bg: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(52, 211, 153, 0.42)',
    badgeText: 'SAFE TIER',
  },
  CONTENDER: {
    accent: '#5eead4',
    bg: 'rgba(10, 200, 185, 0.16)',
    border: 'rgba(10, 200, 185, 0.5)',
    badgeText: 'CONTENDER TIER',
  },
  DYNASTY: {
    accent: '#f0d79a',
    bg: 'rgba(200, 170, 110, 0.18)',
    border: 'rgba(200, 170, 110, 0.55)',
    badgeText: 'DYNASTY TIER',
  },
};

const STATUS_STYLES: Record<
  SponsorContract['status'],
  { color: string; bg: string; border: string }
> = {
  ACTIVE: {
    color: '#5eead4',
    bg: 'rgba(10, 200, 185, 0.16)',
    border: 'rgba(10, 200, 185, 0.45)',
  },
  PAID: {
    color: '#34d399',
    bg: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(52, 211, 153, 0.45)',
  },
  FAILED: {
    color: '#fb7185',
    bg: 'rgba(244, 63, 94, 0.16)',
    border: 'rgba(251, 113, 133, 0.45)',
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
        background: 'rgba(3, 7, 16, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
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
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background:
            'linear-gradient(165deg, rgba(16, 27, 46, 0.98) 0%, rgba(6, 12, 24, 0.99) 100%)',
          border: '1px solid rgba(200, 170, 110, 0.45)',
          borderRadius: 14,
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.7)',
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
            background: 'rgba(6, 12, 24, 0.65)',
            borderBottom: '1px solid rgba(200, 170, 110, 0.28)',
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
                  fontFamily: FONT_SERIF,
                  fontSize: 20,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  color: '#f0e6d2',
                  lineHeight: 1.2,
                }}
              >
                Front Office HQ
              </h2>
              <div
                style={{
                  fontSize: 12,
                  color: '#9fb0c8',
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
                padding: '5px 12px',
                borderRadius: 8,
                background: 'rgba(8, 15, 28, 0.85)',
                border: '1px solid rgba(10, 200, 185, 0.45)',
                color: '#5eead4',
                fontFamily: FONT_DISPLAY,
                letterSpacing: '0.04em',
                fontSize: 19,
                lineHeight: 1,
              }}
            >
              <Coins size={14} color="#0ac8b9" />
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
                border: '1px solid rgba(200, 170, 110, 0.35)',
                background: 'rgba(8, 15, 28, 0.85)',
                color: '#c8aa6e',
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
            borderBottom: '1px solid rgba(200, 170, 110, 0.24)',
            background: 'rgba(5, 11, 20, 0.72)',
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
                  padding: '8px 14px',
                  borderRadius: 8,
                  border: active
                    ? '1px solid rgba(200, 170, 110, 0.55)'
                    : '1px solid transparent',
                  background: active
                    ? 'linear-gradient(135deg, rgba(200, 170, 110, 0.22) 0%, rgba(16, 27, 46, 0.9) 100%)'
                    : 'transparent',
                  color: active ? '#f0d79a' : '#9fb0c8',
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
                      padding: '1px 6px',
                      borderRadius: 99,
                      background: 'rgba(244, 63, 94, 0.2)',
                      border: '1px solid rgba(251, 113, 133, 0.5)',
                      color: '#fda4af',
                      fontSize: 10.5,
                      fontWeight: 800,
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
                  background: 'rgba(8, 15, 28, 0.85)',
                  border: myTeam.coach
                    ? `1px solid ${myTeam.coach.accentColor}77`
                    : '1px dashed rgba(200, 170, 110, 0.3)',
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
                      fontSize: 10.5,
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      color: myTeam.coach ? myTeam.coach.accentColor : '#c8aa6e',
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
                            fontFamily: FONT_SERIF,
                            fontSize: 18,
                            fontWeight: 700,
                            letterSpacing: '0.04em',
                            color: '#f0e6d2',
                          }}
                        >
                          {myTeam.coach.name}
                        </span>
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 4,
                            background: 'rgba(16, 27, 46, 0.9)',
                            border: '1px solid rgba(200, 170, 110, 0.3)',
                            color: '#c8aa6e',
                          }}
                        >
                          {myTeam.coach.region}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 4 }}>
                        <Sparkles
                          size={12}
                          style={{ verticalAlign: '-2px', marginRight: 5 }}
                          color={myTeam.coach.accentColor}
                        />
                        {myTeam.coach.perkLabel}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 13, color: '#9fb0c8', marginTop: 4 }}>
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
                      background: 'rgba(10, 200, 185, 0.16)',
                      border: '1px solid rgba(10, 200, 185, 0.45)',
                      color: '#5eead4',
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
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
                        background: isMine
                          ? 'linear-gradient(155deg, rgba(18, 32, 54, 0.94), rgba(8, 15, 28, 0.96))'
                          : 'rgba(8, 15, 28, 0.85)',
                        border: isMine
                          ? `1px solid ${coach.accentColor}88`
                          : '1px solid rgba(200, 170, 110, 0.28)',
                        borderTop: `2px solid ${coach.accentColor}`,
                        opacity: takenByRival ? 0.65 : 1,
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
                              fontFamily: FONT_SERIF,
                              fontSize: 16,
                              fontWeight: 700,
                              letterSpacing: '0.04em',
                              color: '#f0e6d2',
                            }}
                          >
                            {coach.name}
                          </div>
                          <span
                            style={{
                              fontSize: 10.5,
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: 4,
                              background: 'rgba(16, 27, 46, 0.9)',
                              border: '1px solid rgba(200, 170, 110, 0.28)',
                              color: '#c8aa6e',
                            }}
                          >
                            {coach.region}
                          </span>
                        </div>

                        <div
                          style={{
                            marginTop: 8,
                            fontSize: 12.5,
                            color: '#9fb0c8',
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
                          borderTop: '1px solid rgba(200, 170, 110, 0.18)',
                        }}
                      >
                        <span
                          style={{
                            fontFamily: FONT_DISPLAY,
                            fontSize: 20,
                            letterSpacing: '0.04em',
                            color: '#f0d79a',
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
                              fontSize: 11,
                              fontWeight: 700,
                              letterSpacing: '0.06em',
                              color: '#5eead4',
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
                              background: 'rgba(244, 63, 94, 0.14)',
                              border: '1px solid rgba(251, 113, 133, 0.38)',
                              color: '#fb7185',
                              fontSize: 10.5,
                              fontWeight: 700,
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
                              padding: '6px 13px',
                              borderRadius: 7,
                              border: canAfford
                                ? '1px solid rgba(240, 215, 154, 0.65)'
                                : '1px solid rgba(200, 170, 110, 0.16)',
                              background: canAfford
                                ? 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)'
                                : 'rgba(16, 27, 46, 0.65)',
                              color: canAfford ? '#09111f' : '#64748b',
                              fontFamily: FONT_UI,
                              fontWeight: 800,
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
                        background: 'rgba(8, 15, 28, 0.85)',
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
                              fontFamily: FONT_SERIF,
                              fontSize: 22,
                              fontWeight: 700,
                              letterSpacing: '0.05em',
                              color: '#f0e6d2',
                            }}
                          >
                            {sp.name}
                          </h3>
                        </div>

                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 800,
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
                          background: 'rgba(10, 19, 34, 0.9)',
                          border: '1px solid rgba(200, 170, 110, 0.24)',
                        }}
                      >
                        <div>
                          <div
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              letterSpacing: '0.08em',
                              color: '#c8aa6e',
                            }}
                          >
                            PAYOUT
                          </div>
                          <div
                            style={{
                              fontFamily: FONT_DISPLAY,
                              fontSize: 32,
                              letterSpacing: '0.04em',
                              color: '#34d399',
                              lineHeight: 1.05,
                              marginTop: 2,
                            }}
                          >
                            +${sp.payoutM.toFixed(1)}M
                          </div>
                        </div>
                        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              letterSpacing: '0.08em',
                              color: '#c8aa6e',
                            }}
                          >
                            OBJECTIVE
                          </div>
                          <div
                            style={{
                              fontSize: 14.5,
                              fontWeight: 700,
                              color: '#f0e6d2',
                              marginTop: 2,
                            }}
                          >
                            {sp.goalLabel}
                          </div>
                          <div style={{ fontSize: 12.5, color: '#9fb0c8', marginTop: 2 }}>
                            {sp.description}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <>
                  <div style={{ fontSize: 13, color: '#9fb0c8' }}>
                    Choose your Season <strong style={{ color: '#f0d79a' }}>{room.seasonYear}</strong>{' '}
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
                      const isDynasty = tpl.tier === 'DYNASTY';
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
                            background: 'rgba(8, 15, 28, 0.85)',
                            border: '1px solid rgba(200, 170, 110, 0.28)',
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
                                  fontSize: 10.5,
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
                                fontFamily: FONT_SERIF,
                                fontSize: 18,
                                fontWeight: 700,
                                letterSpacing: '0.04em',
                                color: '#f0e6d2',
                                marginTop: 6,
                              }}
                            >
                              {tpl.name}
                            </div>
                            <div
                              style={{
                                fontFamily: FONT_DISPLAY,
                                fontSize: 34,
                                letterSpacing: '0.04em',
                                color: '#34d399',
                                lineHeight: 1.05,
                                marginTop: 8,
                              }}
                            >
                              +${tpl.payoutM.toFixed(1)}M
                            </div>
                            <div
                              style={{
                                fontSize: 13,
                                fontWeight: 600,
                                color: '#f0e6d2',
                                marginTop: 10,
                              }}
                            >
                              Goal: {tpl.goalLabel}
                            </div>
                            <p
                              style={{
                                margin: '6px 0 0',
                                fontSize: 12.5,
                                color: '#9fb0c8',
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
                              border: isDynasty
                                ? '1px solid rgba(240, 215, 154, 0.65)'
                                : `1px solid ${tierStyle.border}`,
                              background: isDynasty
                                ? 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)'
                                : tierStyle.bg,
                              color: isDynasty ? '#09111f' : tierStyle.accent,
                              fontFamily: FONT_UI,
                              fontWeight: 800,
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
