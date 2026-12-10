import React, { useMemo, useState } from 'react';
import {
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

export interface CoachSponsorModalProps {
  room: RoomState;
  myTeam: CompetitorTeam;
  playerId: string;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
  onClose: () => void;
}

type FrontOfficeTab = 'coach' | 'sponsor' | 'contracts';

const modalCardStyle: React.CSSProperties = {
  background: 'linear-gradient(165deg, rgba(14, 24, 42, 0.98) 0%, rgba(5, 11, 20, 0.99) 100%)',
  border: '1px solid rgba(200, 170, 110, 0.5)',
  borderRadius: 14,
  boxShadow: '0 22px 60px rgba(0, 0, 0, 0.75)',
};

const TIER_STYLES: Record<
  SponsorContract['tier'],
  { accent: string; bg: string; border: string; badgeText: string }
> = {
  SAFE: {
    accent: '#34d399',
    bg: 'rgba(16, 185, 129, 0.1)',
    border: 'rgba(52, 211, 153, 0.42)',
    badgeText: 'SAFE TIER',
  },
  CONTENDER: {
    accent: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.1)',
    border: 'rgba(56, 189, 248, 0.45)',
    badgeText: 'CONTENDER TIER',
  },
  DYNASTY: {
    accent: '#facc15',
    bg: 'rgba(250, 204, 21, 0.1)',
    border: 'rgba(250, 204, 21, 0.5)',
    badgeText: 'DYNASTY TIER',
  },
};

const STATUS_STYLES: Record<
  SponsorContract['status'],
  { color: string; bg: string; border: string }
> = {
  ACTIVE: {
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.16)',
    border: 'rgba(56, 189, 248, 0.48)',
  },
  PAID: {
    color: '#34d399',
    bg: 'rgba(16, 185, 129, 0.18)',
    border: 'rgba(52, 211, 153, 0.52)',
  },
  FAILED: {
    color: '#f87171',
    bg: 'rgba(239, 68, 68, 0.18)',
    border: 'rgba(248, 113, 113, 0.5)',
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

  const [tab, setTab] = useState<FrontOfficeTab>(
    incomingOfferCount > 0 ? 'contracts' : 'coach'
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

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 96,
        background: 'rgba(3, 8, 18, 0.82)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="hex-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          ...modalCardStyle,
          width: '100%',
          maxWidth: 980,
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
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
            padding: '18px 22px 14px',
            borderBottom: '1px solid rgba(200, 170, 110, 0.25)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <TeamBadge
              logo={myTeam.logo}
              tag={myTeam.tag}
              teamName={myTeam.name}
              useOfficialLogo={!myTeam.isHuman}
              size={40}
            />
            <div style={{ minWidth: 0 }}>
              <h2
                style={{
                  fontFamily: "var(--font-serif, 'Cinzel', serif)",
                  fontSize: 19,
                  letterSpacing: '0.05em',
                  color: '#f0d79a',
                  lineHeight: 1.2,
                }}
              >
                Front Office HQ
              </h2>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                {myTeam.name} · Year {room.seasonYear}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 99,
                background: 'rgba(250, 204, 21, 0.12)',
                border: '1px solid rgba(250, 204, 21, 0.4)',
                color: '#facc15',
                fontWeight: 800,
                fontSize: 13,
              }}
            >
              <Coins size={15} />
              ${myTeam.budget.toFixed(1)}M
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Front Office Modal"
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                border: '1px solid rgba(200, 170, 110, 0.35)',
                background: 'rgba(15, 23, 42, 0.8)',
                color: '#cbd5e1',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            padding: '12px 22px',
            borderBottom: '1px solid rgba(200, 170, 110, 0.18)',
            background: 'rgba(5, 10, 20, 0.55)',
            flexShrink: 0,
          }}
        >
          {(
            [
              { id: 'coach', label: '🎓 Head Coach', icon: GraduationCap },
              { id: 'sponsor', label: '💼 Season Sponsor', icon: Briefcase },
              {
                id: 'contracts',
                label: '📄 Extensions & Offer Sheets',
                icon: FileSignature,
                badge: incomingOfferCount,
              },
            ] as Array<{
              id: FrontOfficeTab;
              label: string;
              icon: React.FC<{ size?: number }>;
              badge?: number;
            }>
          ).map((item) => {
            const active = tab === item.id;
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
                  borderRadius: 9,
                  border: active
                    ? '1px solid rgba(200, 170, 110, 0.7)'
                    : '1px solid rgba(148, 163, 184, 0.2)',
                  background: active
                    ? 'linear-gradient(180deg, rgba(200, 170, 110, 0.22), rgba(120, 90, 40, 0.24))'
                    : 'rgba(14, 25, 45, 0.65)',
                  color: active ? '#f5dfa4' : '#94a3b8',
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span
                    style={{
                      padding: '1px 6px',
                      borderRadius: 99,
                      background: '#ef4444',
                      color: '#fff',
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
          {/* TAB 1: LEGENDARY HEAD COACH */}
          {tab === 'coach' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Current Signed Coach Banner */}
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: myTeam.coach
                    ? `linear-gradient(135deg, ${myTeam.coach.accentColor}22, rgba(8, 16, 30, 0.92))`
                    : 'rgba(10, 19, 34, 0.72)',
                  border: myTeam.coach
                    ? `1px solid ${myTeam.coach.accentColor}88`
                    : '1px dashed rgba(200, 170, 110, 0.35)',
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
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      color: myTeam.coach ? myTeam.coach.accentColor : '#94a3b8',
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
                            fontFamily: "var(--font-serif, 'Cinzel', serif)",
                            fontSize: 18,
                            fontWeight: 800,
                            color: '#f8fafc',
                          }}
                        >
                          {myTeam.coach.name}
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: 6,
                            background: 'rgba(255,255,255,0.08)',
                            color: '#e2e8f0',
                          }}
                        >
                          {myTeam.coach.region}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: '#e2e8f0', marginTop: 4 }}>
                        <Sparkles
                          size={13}
                          style={{ verticalAlign: '-2px', marginRight: 5 }}
                          color={myTeam.coach.accentColor}
                        />
                        {myTeam.coach.perkLabel}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>
                      No Head Coach signed yet. Hire a legendary coach below for a permanent
                      tactical perk!
                    </div>
                  )}
                </div>
                {myTeam.coach && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '5px 11px',
                      borderRadius: 99,
                      background: 'rgba(16, 185, 129, 0.16)',
                      border: '1px solid rgba(52, 211, 153, 0.45)',
                      color: '#6ee7b7',
                      fontSize: 11.5,
                      fontWeight: 800,
                    }}
                  >
                    <CheckCircle2 size={14} />
                    ACTIVE
                  </span>
                )}
              </div>

              {/* All Legendary Coaches Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(255px, 1fr))',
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
                          ? `linear-gradient(155deg, ${coach.accentColor}1f, rgba(9, 18, 34, 0.95))`
                          : 'rgba(10, 19, 34, 0.85)',
                        border: isMine
                          ? `1px solid ${coach.accentColor}99`
                          : '1px solid rgba(200, 170, 110, 0.22)',
                        borderTop: `3px solid ${coach.accentColor}`,
                        opacity: takenByRival ? 0.72 : 1,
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
                              fontFamily: "var(--font-serif, 'Cinzel', serif)",
                              fontSize: 16,
                              fontWeight: 800,
                              color: '#f8fafc',
                            }}
                          >
                            {coach.name}
                          </div>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              padding: '2px 7px',
                              borderRadius: 6,
                              background: 'rgba(148, 163, 184, 0.14)',
                              color: '#cbd5e1',
                            }}
                          >
                            {coach.region}
                          </span>
                        </div>

                        <div
                          style={{
                            marginTop: 8,
                            fontSize: 12.5,
                            color: '#cbd5e1',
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
                          paddingTop: 8,
                          borderTop: '1px solid rgba(148, 163, 184, 0.14)',
                        }}
                      >
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 800,
                            color: '#facc15',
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
                              fontSize: 11.5,
                              fontWeight: 800,
                              color: '#34d399',
                            }}
                          >
                            <CheckCircle2 size={14} />
                            Signed
                          </span>
                        ) : takenByRival ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '3px 8px',
                              borderRadius: 6,
                              background: 'rgba(239, 68, 68, 0.16)',
                              border: '1px solid rgba(248, 113, 113, 0.4)',
                              color: '#fca5a5',
                              fontSize: 11,
                              fontWeight: 700,
                              maxWidth: 165,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                            title={`Signed by ${owner?.name}`}
                          >
                            <Lock size={11} />
                            Taken by {owner?.tag || owner?.name}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || !canAfford}
                            onClick={() => handleSignCoach(coach)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: 7,
                              border: '1px solid rgba(200, 170, 110, 0.55)',
                              background: canAfford
                                ? 'linear-gradient(180deg, rgba(200, 170, 110, 0.25), rgba(120, 90, 40, 0.35))'
                                : 'rgba(30, 41, 59, 0.55)',
                              color: canAfford ? '#f5dfa4' : '#64748b',
                              fontWeight: 700,
                              fontSize: 12,
                              cursor: busy || !canAfford ? 'not-allowed' : 'pointer',
                            }}
                          >
                            Sign Coach (${coach.cost.toFixed(1)}M)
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
                        background: `linear-gradient(145deg, ${tierStyle.bg}, rgba(8, 16, 30, 0.96))`,
                        border: `1px solid ${tierStyle.border}`,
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
                        <div>
                          <div
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              letterSpacing: '0.09em',
                              color: tierStyle.accent,
                            }}
                          >
                            YEAR {room.seasonYear} ACTIVE SPONSORSHIP · {tierStyle.badgeText}
                          </div>
                          <h3
                            style={{
                              fontFamily: "var(--font-serif, 'Cinzel', serif)",
                              fontSize: 22,
                              color: '#f8fafc',
                              marginTop: 4,
                            }}
                          >
                            {sp.name}
                          </h3>
                        </div>

                        <span
                          style={{
                            padding: '5px 12px',
                            borderRadius: 99,
                            fontSize: 12,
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
                          gap: 16,
                          padding: '12px 14px',
                          borderRadius: 9,
                          background: 'rgba(5, 10, 20, 0.7)',
                          border: '1px solid rgba(148, 163, 184, 0.16)',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 11, color: '#94a3b8' }}>PAYOUT</div>
                          <div
                            style={{
                              fontFamily: "var(--font-display, 'Bebas Neue', sans-serif)",
                              fontSize: 28,
                              letterSpacing: '0.04em',
                              color: '#facc15',
                              lineHeight: 1.1,
                            }}
                          >
                            +${sp.payoutM.toFixed(1)}M
                          </div>
                        </div>
                        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                          <div style={{ fontSize: 11, color: '#94a3b8' }}>OBJECTIVE</div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: '#f1f5f9' }}>
                            {sp.goalLabel}
                          </div>
                          <div style={{ fontSize: 12.5, color: '#94a3b8', marginTop: 2 }}>
                            {sp.description}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <>
                  <div style={{ fontSize: 13, color: '#cbd5e1' }}>
                    Choose your Year <strong>{room.seasonYear}</strong> title sponsor. Higher
                    ambitions pay bigger cash bonuses if you hit the target!
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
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
                            background: `linear-gradient(160deg, ${tierStyle.bg}, rgba(8, 16, 30, 0.95))`,
                            border: `1px solid ${tierStyle.border}`,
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
                                  fontWeight: 800,
                                  letterSpacing: '0.09em',
                                  color: tierStyle.accent,
                                }}
                              >
                                {tierStyle.badgeText}
                              </span>
                              <Trophy size={15} color={tierStyle.accent} />
                            </div>
                            <div
                              style={{
                                fontFamily: "var(--font-serif, 'Cinzel', serif)",
                                fontSize: 18,
                                fontWeight: 800,
                                color: '#f8fafc',
                                marginTop: 6,
                              }}
                            >
                              {tpl.name}
                            </div>
                            <div
                              style={{
                                fontFamily: "var(--font-display, 'Bebas Neue', sans-serif)",
                                fontSize: 34,
                                letterSpacing: '0.04em',
                                color: '#facc15',
                                lineHeight: 1.05,
                                marginTop: 8,
                              }}
                            >
                              +${tpl.payoutM.toFixed(1)}M
                            </div>
                            <div
                              style={{
                                fontSize: 13,
                                fontWeight: 700,
                                color: '#e2e8f0',
                                marginTop: 8,
                              }}
                            >
                              Goal: {tpl.goalLabel}
                            </div>
                            <p
                              style={{
                                margin: '6px 0 0',
                                fontSize: 12.5,
                                color: '#94a3b8',
                                lineHeight: 1.45,
                              }}
                            >
                              {tpl.description}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSelectSponsor(tpl.id)}
                            style={{
                              width: '100%',
                              padding: '10px 14px',
                              borderRadius: 9,
                              border: `1px solid ${tierStyle.border}`,
                              background: `linear-gradient(180deg, ${tierStyle.accent}33, ${tierStyle.accent}18)`,
                              color: '#f8fafc',
                              fontWeight: 800,
                              fontSize: 13,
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

          {/* TAB 3: EXTENSIONS & OFFER SHEETS */}
          {tab === 'contracts' && (
            <OfferSheetPanel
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
