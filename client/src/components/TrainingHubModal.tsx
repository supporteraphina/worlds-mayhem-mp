import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  Building2,
  Check,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  Plane,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  CompetitorTeam,
  FacilityLevels,
  PlayerTrainingFocus,
  ProPlayer,
  ROLES,
  ROLE_LABELS,
  RoomState,
  TrainingProgramId,
} from '@shared/types';
import { RoleIcon, TeamBadge } from './TeamBadge';

export interface TrainingHubModalProps {
  room: RoomState;
  myTeam: CompetitorTeam;
  playerId: string;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
  onClose: () => void;
}

type HubTab = 'training' | 'academy' | 'facilities';
type FacilityKey = keyof FacilityLevels;

const FONT_SERIF = "var(--font-serif, 'Cinzel', serif)";
const FONT_DISPLAY = "var(--font-display, 'Bebas Neue', sans-serif)";
const FONT_BODY = "var(--font-sans, 'Inter', system-ui, sans-serif)";

const BOOTCAMP_COST_M = 3.5;
const REGEN_SIGN_COST_M = 1.2;

interface TrainingProgramConfig {
  id: TrainingProgramId;
  title: string;
  costM: number;
  summary: string;
  detail: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  accent: 'teal' | 'emerald' | 'gold';
}

const TRAINING_PROGRAMS: TrainingProgramConfig[] = [
  {
    id: 'MECHANICS_GRIND',
    title: 'Mechanics & SoloQ Grind',
    costM: 0,
    summary: 'Boosts young players (<= 22y / Prodigies) +1 to +2 OVR toward Potential.',
    detail: 'Slight fatigue risk for high-volume starters.',
    icon: Dumbbell,
    accent: 'teal',
  },
  {
    id: 'MACRO_LAB',
    title: 'Macro & Draft Lab',
    costM: 0,
    summary: 'Adds +0.4 Team Cohesion and boosts 2 starters +1 OVR.',
    detail: 'Zero fatigue risk across the roster.',
    icon: Brain,
    accent: 'emerald',
  },
  {
    id: 'KOREA_BOOTCAMP',
    title: 'Korea / China Bootcamp',
    costM: BOOTCAMP_COST_M,
    summary: 'Guarantees In Form (+0.6 OVR) and boosts every starter below Potential (+1 to +2 OVR).',
    detail: 'Premier international scrim block.',
    icon: Plane,
    accent: 'gold',
  },
  {
    id: 'RECOVERY',
    title: 'Recovery & Mental Reset',
    costM: 0,
    summary: 'Clears all starter fatigue and morale issues.',
    detail: 'Grants Fresh Sub boost for rotation depth.',
    icon: HeartPulse,
    accent: 'emerald',
  },
];

const FOCUS_OPTIONS: Array<{ id: PlayerTrainingFocus; label: string }> = [
  { id: 'MECHANICS', label: 'Mechanics' },
  { id: 'MACRO', label: 'Macro' },
  { id: 'TEAMFIGHT', label: 'Teamfight' },
  { id: 'MENTAL', label: 'Mental' },
];

interface FacilityConfig {
  key: FacilityKey;
  title: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  perk: string;
  tiers: [string, string, string];
}

function getFacilityUpgradeCost(level: 1 | 2 | 3): number | null {
  if (level === 1) return 5.0;
  if (level === 2) return 9.0;
  return null;
}

function formatMoney(amountM: number): string {
  return `$${amountM.toFixed(1)}M`;
}

export const TrainingHubModal: React.FC<TrainingHubModalProps> = ({
  room,
  myTeam,
  playerId,
  busy,
  onAction,
  onClose,
}) => {
  const [tab, setTab] = useState<HubTab>('training');
  const [replacingRegenId, setReplacingRegenId] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const facilities: FacilityLevels = useMemo(
    () => ({
      training: myTeam.facilities?.training ?? 1,
      academy: myTeam.facilities?.academy ?? 1,
      analytics: myTeam.facilities?.analytics ?? 1,
    }),
    [myTeam.facilities]
  );

  const squadRows = useMemo(() => {
    const rows: Array<{ player: ProPlayer; isStarter: boolean }> = [];
    for (const role of ROLES) {
      const starter = myTeam.roster[role];
      if (starter) {
        rows.push({ player: starter, isStarter: true });
      }
    }
    for (const sub of myTeam.bench ?? []) {
      rows.push({ player: sub, isStarter: false });
    }
    return rows;
  }, [myTeam.roster, myTeam.bench]);

  const recentLogs = useMemo(() => {
    const entries = myTeam.trainingLog ?? [];
    return entries.slice(-5).reverse();
  }, [myTeam.trainingLog]);

  const academyOffer = myTeam.academyScoutOffer ?? [];
  const maxTrainingPerStage =
    room.phase === 'SPRING_REGULAR' || room.phase === 'SUMMER_REGULAR' ? 2 : 1;
  const trainingUses =
    myTeam.trainingUsesThisStage ?? (myTeam.trainingUsedThisStage ? 1 : 0);
  const trainingRemaining = Math.max(0, maxTrainingPerStage - trainingUses);
  const trainingUsed = trainingUses >= maxTrainingPerStage;
  const academyScoutsUsed =
    myTeam.academyScoutsThisStage ?? (myTeam.academyScoutUsedThisStage ? 3 : 0);
  const academyScoutsLeft = Math.max(0, 3 - academyScoutsUsed);
  const academyScoutUsed = academyScoutsLeft <= 0;
  const effectiveBootcampCost =
    myTeam.coach?.perkId === 'GAME5_CLUTCH' ? 2.2 : BOOTCAMP_COST_M;
  const effectiveRegenSignCost =
    myTeam.coach?.perkId === 'PLAYOFF_PREP' ? 0.7 : REGEN_SIGN_COST_M;
  const facilityDiscountMult =
    myTeam.coach?.perkId === 'CONTRACT_NEGOTIATOR' ? 0.8 : 1.0;

  const effectivePrograms = useMemo(
    () =>
      TRAINING_PROGRAMS.map((p) =>
        p.id === 'KOREA_BOOTCAMP'
          ? { ...p, costM: effectiveBootcampCost }
          : p
      ),
    [effectiveBootcampCost]
  );

  const facilityConfigs: FacilityConfig[] = useMemo(
    () => [
      {
        key: 'training',
        title: 'Training Facility',
        icon: Dumbbell,
        perk: 'Accelerates player OVR growth toward Potential across training blocks and offseason progression.',
        tiers: [
          'Lv 1: Standard scrim rooms and VOD setup',
          'Lv 2: Dedicated coaching booths for faster growth',
          'Lv 3: World-class performance center',
        ],
      },
      {
        key: 'academy',
        title: 'Youth Academy',
        icon: GraduationCap,
        perk: `Produces higher-potential ${room.settings.homeLeague} regens with ceilings up to 99 POT at max level.`,
        tiers: [
          'Lv 1: Regional scouting pipeline (up to 96 POT)',
          'Lv 2: High-upside domestic talent intake (up to 97 POT)',
          'Lv 3: Generational regens up to 99 POT',
        ],
      },
      {
        key: 'analytics',
        title: 'Sports Analytics',
        icon: TrendingUp,
        perk: 'Cuts starter fatigue accumulation and unlocks a measurable Bo5 series preparation edge.',
        tiers: [
          'Lv 1: Basic match telemetry tracking',
          'Lv 2: Reduced fatigue across long splits',
          'Lv 3: Full Bo5 draft and adaptation edge',
        ],
      },
    ],
    [room.settings.homeLeague]
  );

  const handleRunProgram = async (program: TrainingProgramId, costM: number) => {
    if (busy || trainingUsed || myTeam.budget < costM) return;
    await onAction('training:runProgram', {
      code: room.code,
      playerId,
      program,
    });
  };

  const handleSetFocus = async (targetPlayerId: string, focus: PlayerTrainingFocus) => {
    if (busy) return;
    await onAction('training:setFocus', {
      code: room.code,
      playerId,
      targetPlayerId,
      focus,
    });
  };

  const handleScoutRegens = async () => {
    if (busy || academyScoutUsed) return;
    await onAction('academy:scoutRegens', {
      code: room.code,
      playerId,
    });
  };

  const handleSignRegen = async (regenId: string, replaceTarget?: string) => {
    if (busy || myTeam.budget < effectiveRegenSignCost) return;
    if ((myTeam.bench?.length ?? 0) >= 2 && !replaceTarget) {
      setReplacingRegenId(regenId);
      return;
    }
    const ok = await onAction('academy:signRegen', {
      code: room.code,
      playerId,
      regenId,
      replaceTarget,
    });
    if (ok) {
      setReplacingRegenId(null);
    }
  };

  const handleUpgradeFacility = async (facility: FacilityKey, costM: number) => {
    if (busy || myTeam.budget < costM) return;
    await onAction('facility:upgrade', {
      code: room.code,
      playerId,
      facility,
    });
  };

  const activeProgramTitle = useMemo(() => {
    if (!myTeam.trainingProgram) return null;
    return TRAINING_PROGRAMS.find((p) => p.id === myTeam.trainingProgram)?.title ?? null;
  }, [myTeam.trainingProgram]);

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Development Hub"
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
        fontFamily: FONT_BODY,
        color: '#f0e6d2',
      }}
    >
      <style>{`
        .thm-programs-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }
        .thm-cards-3 {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }
        .thm-program-card {
          transition: background-color 140ms ease, border-color 140ms ease, transform 140ms ease;
        }
        .thm-program-card:not(:disabled):hover {
          background-color: rgba(16, 27, 46, 0.96) !important;
          border-color: rgba(200, 170, 110, 0.65) !important;
          transform: translateY(-1px);
        }
        .thm-btn-gold {
          transition: filter 140ms ease, transform 140ms ease;
        }
        .thm-btn-gold:not(:disabled):hover {
          filter: brightness(1.08);
        }
        .thm-btn-teal {
          transition: background-color 140ms ease, border-color 140ms ease;
        }
        .thm-btn-teal:not(:disabled):hover {
          background-color: rgba(10, 200, 185, 0.25) !important;
          border-color: rgba(10, 200, 185, 0.8) !important;
        }
        .thm-focus-btn {
          transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
        }
        .thm-focus-btn:not(:disabled):hover {
          background-color: rgba(10, 200, 185, 0.16) !important;
          color: #f0e6d2 !important;
        }
        .thm-tab-btn {
          transition: color 140ms ease, background-color 140ms ease;
        }
        .thm-tab-btn:hover {
          color: #f0d79a !important;
          background-color: rgba(200, 170, 110, 0.1) !important;
        }
        @media (max-width: 820px) {
          .thm-cards-3 {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 680px) {
          .thm-programs-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 1020,
          maxHeight: 'calc(100dvh - 32px)',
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
            padding: '16px 20px',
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
                  fontSize: 21,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  color: '#f0e6d2',
                  lineHeight: 1.15,
                }}
              >
                Development Hub
              </h2>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 10,
                  marginTop: 3,
                  fontSize: 12.5,
                  color: '#9fb0c8',
                }}
              >
                <span>{myTeam.name}</span>
                <span style={{ width: 1, height: 12, background: 'rgba(200, 170, 110, 0.3)' }} />
                <span>Season {room.seasonYear}</span>
                <span style={{ width: 1, height: 12, background: 'rgba(200, 170, 110, 0.3)' }} />
                <span style={{ color: '#c8aa6e', fontWeight: 600 }}>
                  {room.settings.homeLeague}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 12px',
                borderRadius: 8,
                background: 'rgba(8, 15, 28, 0.85)',
                border: '1px solid rgba(10, 200, 185, 0.45)',
              }}
            >
              <span style={{ fontSize: 11.5, color: '#9fb0c8' }}>Org Budget</span>
              <span
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 20,
                  letterSpacing: '0.04em',
                  lineHeight: 1,
                  color: '#5eead4',
                }}
              >
                {formatMoney(myTeam.budget)}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Development Hub"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 34,
                height: 34,
                borderRadius: 8,
                background: 'rgba(8, 15, 28, 0.85)',
                border: '1px solid rgba(200, 170, 110, 0.35)',
                color: '#c8aa6e',
                cursor: 'pointer',
              }}
            >
              <X size={17} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Development Hub sections"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'stretch',
            background: 'rgba(5, 11, 20, 0.72)',
            borderBottom: '1px solid rgba(200, 170, 110, 0.24)',
            padding: '0 20px',
            gap: 4,
            flexShrink: 0,
          }}
        >
          {(
            [
              { id: 'training', label: 'Training & Bootcamp', icon: Dumbbell },
              {
                id: 'academy',
                label: 'Youth Academy',
                icon: GraduationCap,
                badge: academyOffer.length > 0 ? academyOffer.length : undefined,
              },
              { id: 'facilities', label: 'Org Facilities', icon: Building2 },
            ] as Array<{
              id: HubTab;
              label: string;
              icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
              badge?: number;
            }>
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className="thm-tab-btn"
                onClick={() => setTab(item.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '12px 15px',
                  background: active ? 'rgba(200, 170, 110, 0.14)' : 'transparent',
                  border: 'none',
                  borderBottom: active ? '2px solid #c8aa6e' : '2px solid transparent',
                  color: active ? '#f0d79a' : '#9fb0c8',
                  fontFamily: FONT_BODY,
                  fontSize: 13.5,
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer',
                }}
              >
                <Icon size={15} strokeWidth={1.75} />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      padding: '1px 6px',
                      borderRadius: 999,
                      background: 'rgba(10, 200, 185, 0.18)',
                      border: '1px solid rgba(10, 200, 185, 0.45)',
                      color: '#5eead4',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '18px 20px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
          }}
        >
          {/* TAB 1: TRAINING & BOOTCAMP */}
          {tab === 'training' && (
            <>
              {/* Top status strip */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '12px 16px',
                  background: 'rgba(8, 15, 28, 0.85)',
                  border: '1px solid rgba(200, 170, 110, 0.28)',
                  borderRadius: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '4px 10px',
                      borderRadius: 6,
                      fontSize: 12.5,
                      fontWeight: 700,
                      background: trainingUsed
                        ? 'rgba(159, 176, 200, 0.12)'
                        : 'rgba(10, 200, 185, 0.16)',
                      border: trainingUsed
                        ? '1px solid rgba(200, 170, 110, 0.2)'
                        : '1px solid rgba(10, 200, 185, 0.45)',
                      color: trainingUsed ? '#9fb0c8' : '#5eead4',
                    }}
                  >
                    <Check size={14} strokeWidth={1.75} />
                    {trainingUsed
                      ? 'Session completed for this stage'
                      : `${trainingRemaining} of ${maxTrainingPerStage} session${
                          maxTrainingPerStage === 1 ? '' : 's'
                        } available this stage`}
                  </span>
                  {trainingUsed && activeProgramTitle && (
                    <span style={{ fontSize: 12.5, color: '#9fb0c8' }}>
                      Ran <strong style={{ color: '#f0d79a' }}>{activeProgramTitle}</strong>
                    </span>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 14,
                    fontSize: 12.5,
                    color: '#9fb0c8',
                  }}
                >
                  <span>
                    Training Facility{' '}
                    <strong
                      style={{
                        fontFamily: FONT_DISPLAY,
                        fontSize: 17,
                        letterSpacing: '0.04em',
                        color: '#f0d79a',
                      }}
                    >
                      Lv {facilities.training}
                    </strong>
                  </span>
                  <span style={{ width: 1, height: 12, background: 'rgba(200, 170, 110, 0.3)' }} />
                  <span>
                    Budget{' '}
                    <strong
                      style={{
                        fontFamily: FONT_DISPLAY,
                        fontSize: 17,
                        letterSpacing: '0.04em',
                        color: '#5eead4',
                      }}
                    >
                      {formatMoney(myTeam.budget)}
                    </strong>
                  </span>
                </div>
              </div>

              {/* 2x2 Training Programs Grid */}
              <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: FONT_SERIF,
                      fontSize: 17,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: '#f0d79a',
                    }}
                  >
                    Stage Training Programs
                  </h3>
                  <span style={{ fontSize: 12.5, color: '#9fb0c8' }}>
                    Select one program to run for your roster this stage
                  </span>
                </div>

                <div className="thm-programs-grid">
                  {effectivePrograms.map((prog) => {
                    const Icon = prog.icon;
                    const canAfford = myTeam.budget >= prog.costM;
                    const wasSelected = trainingUsed && myTeam.trainingProgram === prog.id;
                    const disabled = trainingUsed || busy || !canAfford;

                    const iconColor =
                      prog.accent === 'gold'
                        ? '#f0d79a'
                        : prog.accent === 'emerald'
                          ? '#34d399'
                          : '#5eead4';

                    const iconBg =
                      prog.accent === 'gold'
                        ? 'rgba(200, 170, 110, 0.16)'
                        : prog.accent === 'emerald'
                          ? 'rgba(16, 185, 129, 0.16)'
                          : 'rgba(10, 200, 185, 0.16)';

                    return (
                      <button
                        key={prog.id}
                        type="button"
                        className="thm-program-card"
                        disabled={disabled}
                        onClick={() => handleRunProgram(prog.id, prog.costM)}
                        style={{
                          textAlign: 'left',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 12,
                          padding: 16,
                          borderRadius: 11,
                          background: wasSelected
                            ? 'linear-gradient(155deg, rgba(16, 36, 54, 0.95), rgba(8, 15, 28, 0.96))'
                            : 'rgba(8, 15, 28, 0.85)',
                          border: wasSelected
                            ? '1px solid rgba(10, 200, 185, 0.65)'
                            : '1px solid rgba(200, 170, 110, 0.28)',
                          cursor: disabled ? 'not-allowed' : 'pointer',
                          opacity: trainingUsed && !wasSelected ? 0.52 : !canAfford ? 0.65 : 1,
                          color: '#f0e6d2',
                          fontFamily: FONT_BODY,
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              justifyContent: 'space-between',
                              gap: 10,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  width: 34,
                                  height: 34,
                                  borderRadius: 8,
                                  background: iconBg,
                                  border: `1px solid ${iconColor}44`,
                                  color: iconColor,
                                  flexShrink: 0,
                                }}
                              >
                                <Icon size={17} strokeWidth={1.75} />
                              </span>
                              <span
                                style={{
                                  fontFamily: FONT_SERIF,
                                  fontSize: 15.5,
                                  fontWeight: 700,
                                  letterSpacing: '0.04em',
                                  lineHeight: 1.2,
                                  color: '#f0e6d2',
                                }}
                              >
                                {prog.title}
                              </span>
                            </div>

                            <span
                              style={{
                                fontFamily: FONT_DISPLAY,
                                fontSize: 16,
                                letterSpacing: '0.05em',
                                padding: '2px 9px',
                                borderRadius: 6,
                                flexShrink: 0,
                                background:
                                  prog.costM > 0
                                    ? canAfford
                                      ? 'rgba(200, 170, 110, 0.16)'
                                      : 'rgba(244, 63, 94, 0.16)'
                                    : 'rgba(10, 200, 185, 0.16)',
                                border:
                                  prog.costM > 0
                                    ? canAfford
                                      ? '1px solid rgba(200, 170, 110, 0.45)'
                                      : '1px solid rgba(251, 113, 133, 0.45)'
                                    : '1px solid rgba(10, 200, 185, 0.45)',
                                color:
                                  prog.costM > 0
                                    ? canAfford
                                      ? '#f0d79a'
                                      : '#fb7185'
                                    : '#5eead4',
                              }}
                            >
                              {prog.costM > 0 ? formatMoney(prog.costM) : 'FREE'}
                            </span>
                          </div>

                          <p
                            style={{
                              margin: 0,
                              fontSize: 13,
                              lineHeight: 1.45,
                              color: '#e2d9c5',
                            }}
                          >
                            {prog.summary}
                          </p>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            paddingTop: 10,
                            borderTop: '1px solid rgba(200, 170, 110, 0.18)',
                            fontSize: 12,
                          }}
                        >
                          <span style={{ color: '#9fb0c8' }}>{prog.detail}</span>
                          {wasSelected ? (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                fontWeight: 700,
                                color: '#5eead4',
                                flexShrink: 0,
                              }}
                            >
                              <Check size={13} strokeWidth={2} />
                              Completed
                            </span>
                          ) : !canAfford && !trainingUsed ? (
                            <span style={{ color: '#fb7185', fontWeight: 700, flexShrink: 0 }}>
                              Low budget
                            </span>
                          ) : !trainingUsed ? (
                            <span style={{ color: '#c8aa6e', fontWeight: 700, flexShrink: 0 }}>
                              Run session →
                            </span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Squad Development Table */}
              <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: FONT_SERIF,
                      fontSize: 17,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: '#f0d79a',
                    }}
                  >
                    Squad Development
                  </h3>
                  <span style={{ fontSize: 12.5, color: '#9fb0c8' }}>
                    Assign individual training focus for starters and bench
                  </span>
                </div>

                <div
                  style={{
                    overflowX: 'auto',
                    background: 'rgba(8, 15, 28, 0.85)',
                    border: '1px solid rgba(200, 170, 110, 0.28)',
                    borderRadius: 11,
                  }}
                >
                  <table
                    style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      minWidth: 660,
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          background: 'rgba(16, 27, 46, 0.85)',
                          borderBottom: '1px solid rgba(200, 170, 110, 0.24)',
                          textAlign: 'left',
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          color: '#c8aa6e',
                        }}
                      >
                        <th style={{ padding: '10px 14px' }}>Player</th>
                        <th style={{ padding: '10px 12px', width: 72 }}>Age</th>
                        <th style={{ padding: '10px 14px', width: 210 }}>OVR / POT</th>
                        <th style={{ padding: '10px 14px', width: 290 }}>Training Focus</th>
                      </tr>
                    </thead>
                    <tbody>
                      {squadRows.map(({ player, isStarter }, idx) => {
                        const ovr = player.rating;
                        const pot = Math.max(ovr, player.potential ?? ovr);
                        const roomToGrow = Math.max(0, pot - ovr);
                        const fillPct = pot > 0 ? Math.min(100, Math.max(8, (ovr / pot) * 100)) : 100;
                        const currentFocus: PlayerTrainingFocus = player.trainingFocus ?? 'MECHANICS';
                        const isYoung = player.age !== undefined && player.age <= 22;
                        const isElitePot = pot >= 92;

                        return (
                          <tr
                            key={player.id}
                            style={{
                              borderBottom:
                                idx === squadRows.length - 1
                                  ? 'none'
                                  : '1px solid rgba(200, 170, 110, 0.14)',
                              background: isStarter ? 'transparent' : 'rgba(5, 11, 20, 0.45)',
                            }}
                          >
                            {/* Player */}
                            <td style={{ padding: '11px 14px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: 28,
                                    height: 28,
                                    borderRadius: 6,
                                    background: 'rgba(16, 27, 46, 0.9)',
                                    border: '1px solid rgba(200, 170, 110, 0.28)',
                                    flexShrink: 0,
                                  }}
                                >
                                  <RoleIcon role={player.role} size={15} />
                                </span>
                                <div style={{ minWidth: 0 }}>
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 7,
                                      flexWrap: 'wrap',
                                    }}
                                  >
                                    <span
                                      style={{
                                        fontFamily: FONT_DISPLAY,
                                        fontSize: 20,
                                        letterSpacing: '0.04em',
                                        color: '#f0e6d2',
                                        lineHeight: 1.05,
                                      }}
                                    >
                                      {player.ign}
                                    </span>
                                    {player.nationality && (
                                      <span
                                        style={{
                                          fontSize: 10.5,
                                          fontWeight: 700,
                                          padding: '1px 6px',
                                          borderRadius: 4,
                                          background: 'rgba(16, 27, 46, 0.9)',
                                          border: '1px solid rgba(200, 170, 110, 0.28)',
                                          color: '#c8aa6e',
                                        }}
                                      >
                                        {player.nationality}
                                      </span>
                                    )}
                                    {!isStarter && (
                                      <span
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 600,
                                          padding: '1px 6px',
                                          borderRadius: 4,
                                          background: 'rgba(159, 176, 200, 0.14)',
                                          color: '#9fb0c8',
                                        }}
                                      >
                                        Bench
                                      </span>
                                    )}
                                    {player.fatigued && (
                                      <span
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          padding: '1px 6px',
                                          borderRadius: 4,
                                          background: 'rgba(244, 63, 94, 0.16)',
                                          border: '1px solid rgba(251, 113, 133, 0.4)',
                                          color: '#fb7185',
                                        }}
                                      >
                                        Fatigued
                                      </span>
                                    )}
                                    {player.freshSubBoost && (
                                      <span
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          padding: '1px 6px',
                                          borderRadius: 4,
                                          background: 'rgba(10, 200, 185, 0.16)',
                                          border: '1px solid rgba(10, 200, 185, 0.4)',
                                          color: '#5eead4',
                                        }}
                                      >
                                        Fresh Sub
                                      </span>
                                    )}
                                    {(player.isProspect || player.benchTrait === 'PRODIGY') && (
                                      <span
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: 3,
                                          fontSize: 11,
                                          fontWeight: 700,
                                          padding: '1px 6px',
                                          borderRadius: 4,
                                          background: 'rgba(200, 170, 110, 0.18)',
                                          border: '1px solid rgba(200, 170, 110, 0.45)',
                                          color: '#f0d79a',
                                        }}
                                      >
                                        <Sparkles size={11} strokeWidth={1.75} />
                                        Prodigy
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ fontSize: 11.5, color: '#9fb0c8', marginTop: 2 }}>
                                    {ROLE_LABELS[player.role]}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Age */}
                            <td
                              style={{
                                padding: '11px 12px',
                                fontFamily: FONT_DISPLAY,
                                fontSize: 17,
                                letterSpacing: '0.04em',
                                color: isYoung ? '#5eead4' : '#9fb0c8',
                              }}
                            >
                              {player.age !== undefined ? `${player.age}y` : '—'}
                            </td>

                            {/* OVR / POT */}
                            <td style={{ padding: '11px 14px' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'baseline',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                  }}
                                >
                                  <div style={{ fontFamily: FONT_DISPLAY, letterSpacing: '0.04em' }}>
                                    <span
                                      style={{
                                        fontSize: 18,
                                        color: '#f0e6d2',
                                      }}
                                    >
                                      {ovr}
                                    </span>
                                    <span style={{ fontSize: 14, color: '#7d8fa8' }}> / </span>
                                    <span
                                      style={{
                                        fontSize: 17,
                                        color: isElitePot ? '#f0d79a' : '#5eead4',
                                      }}
                                    >
                                      {pot}
                                    </span>
                                  </div>
                                  <span
                                    style={{
                                      fontSize: 11,
                                      fontWeight: 700,
                                      color: roomToGrow > 0 ? '#5eead4' : '#7d8fa8',
                                    }}
                                  >
                                    {roomToGrow > 0 ? `+${roomToGrow} upside` : 'Peak'}
                                  </span>
                                </div>

                                <div
                                  style={{
                                    height: 6,
                                    width: '100%',
                                    borderRadius: 999,
                                    background: 'rgba(5, 11, 20, 0.9)',
                                    border: '1px solid rgba(200, 170, 110, 0.24)',
                                    overflow: 'hidden',
                                    position: 'relative',
                                  }}
                                >
                                  {/* Potential ceiling track */}
                                  <div
                                    style={{
                                      position: 'absolute',
                                      inset: 0,
                                      background:
                                        roomToGrow > 0
                                          ? 'rgba(10, 200, 185, 0.22)'
                                          : 'transparent',
                                    }}
                                  />
                                  {/* Current OVR fill */}
                                  <div
                                    style={{
                                      position: 'relative',
                                      height: '100%',
                                      width: `${fillPct}%`,
                                      background:
                                        roomToGrow > 0
                                          ? 'linear-gradient(90deg, #0ac8b9 0%, #5eead4 100%)'
                                          : 'linear-gradient(90deg, #9b7939 0%, #c8aa6e 100%)',
                                      borderRadius: 999,
                                    }}
                                  />
                                </div>
                              </div>
                            </td>

                            {/* Training Focus */}
                            <td style={{ padding: '11px 14px' }}>
                              <div
                                role="group"
                                aria-label={`Training focus for ${player.ign}`}
                                style={{
                                  display: 'inline-flex',
                                  flexWrap: 'wrap',
                                  gap: 4,
                                  padding: 3,
                                  borderRadius: 8,
                                  background: 'rgba(5, 11, 20, 0.85)',
                                  border: '1px solid rgba(200, 170, 110, 0.24)',
                                }}
                              >
                                {FOCUS_OPTIONS.map((opt) => {
                                  const selected = currentFocus === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      disabled={busy}
                                      className="thm-focus-btn"
                                      onClick={() => handleSetFocus(player.id, opt.id)}
                                      style={{
                                        padding: '4px 8px',
                                        borderRadius: 6,
                                        border: selected
                                          ? '1px solid rgba(10, 200, 185, 0.55)'
                                          : '1px solid transparent',
                                        background: selected
                                          ? 'rgba(10, 200, 185, 0.2)'
                                          : 'transparent',
                                        color: selected ? '#5eead4' : '#9fb0c8',
                                        fontFamily: FONT_BODY,
                                        fontSize: 11.5,
                                        fontWeight: selected ? 700 : 500,
                                        cursor: busy ? 'not-allowed' : 'pointer',
                                      }}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Recent Training Log */}
              <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h3
                  style={{
                    margin: 0,
                    fontFamily: FONT_SERIF,
                    fontSize: 16.5,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: '#f0d79a',
                  }}
                >
                  Recent Training Log
                </h3>

                <div
                  style={{
                    background: 'rgba(8, 15, 28, 0.85)',
                    border: '1px solid rgba(200, 170, 110, 0.28)',
                    borderRadius: 10,
                    overflow: 'hidden',
                  }}
                >
                  {recentLogs.length === 0 ? (
                    <div
                      style={{
                        padding: '14px 16px',
                        fontSize: 13,
                        color: '#9fb0c8',
                      }}
                    >
                      No training sessions logged yet this season.
                    </div>
                  ) : (
                    recentLogs.map((entry, idx) => (
                      <div
                        key={`${idx}-${entry.slice(0, 24)}`}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 10,
                          padding: '10px 14px',
                          borderBottom:
                            idx === recentLogs.length - 1
                              ? 'none'
                              : '1px solid rgba(200, 170, 110, 0.14)',
                          fontSize: 13,
                          lineHeight: 1.4,
                          color: '#f0e6d2',
                        }}
                      >
                        <TrendingUp
                          size={14}
                          strokeWidth={1.75}
                          style={{ color: '#0ac8b9', marginTop: 2, flexShrink: 0 }}
                        />
                        <span>{entry}</span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </>
          )}

          {/* TAB 2: REGIONAL YOUTH ACADEMY */}
          {tab === 'academy' && (
            <>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 14,
                  padding: '16px 18px',
                  background: 'rgba(8, 15, 28, 0.85)',
                  border: '1px solid rgba(200, 170, 110, 0.28)',
                  borderRadius: 11,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <h3
                      style={{
                        margin: 0,
                        fontFamily: FONT_SERIF,
                        fontSize: 19,
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        color: '#f0e6d2',
                      }}
                    >
                      {room.settings.homeLeague} Regens
                    </h3>
                    <span
                      style={{
                        fontFamily: FONT_DISPLAY,
                        fontSize: 15,
                        letterSpacing: '0.05em',
                        padding: '2px 9px',
                        borderRadius: 6,
                        background:
                          facilities.academy === 3
                            ? 'rgba(200, 170, 110, 0.18)'
                            : 'rgba(10, 200, 185, 0.16)',
                        border:
                          facilities.academy === 3
                            ? '1px solid rgba(200, 170, 110, 0.5)'
                            : '1px solid rgba(10, 200, 185, 0.45)',
                        color: facilities.academy === 3 ? '#f0d79a' : '#5eead4',
                      }}
                    >
                      Youth Academy Lv {facilities.academy} / 3
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: '#9fb0c8' }}>
                    Scout emerging regional talent aged 17 to 21 on affordable 3-year development
                    contracts. Upgrade your Youth Academy to raise prospect potential ceilings.
                  </p>
                </div>

                <button
                  type="button"
                  className="thm-btn-gold"
                  disabled={busy || academyScoutUsed}
                  onClick={handleScoutRegens}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 16px',
                    borderRadius: 8,
                    border: academyScoutUsed
                      ? '1px solid rgba(148, 163, 184, 0.25)'
                      : '1px solid rgba(240, 215, 154, 0.65)',
                    background: academyScoutUsed
                      ? 'rgba(15, 23, 42, 0.6)'
                      : 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)',
                    color: academyScoutUsed ? '#64748b' : '#09111f',
                    fontFamily: FONT_BODY,
                    fontSize: 13,
                    fontWeight: 800,
                    cursor: busy || academyScoutUsed ? 'not-allowed' : 'pointer',
                    opacity: busy || academyScoutUsed ? 0.65 : 1,
                    flexShrink: 0,
                  }}
                >
                  <GraduationCap size={16} strokeWidth={2} />
                  <span>
                    {academyScoutUsed
                      ? 'All 3 Scouts Used This Stage'
                      : `Scout 3 Prospects (${academyScoutsLeft}/3 left)`}
                  </span>
                </button>
              </div>

              {academyOffer.length === 0 ? (
                <div
                  style={{
                    padding: '36px 20px',
                    textAlign: 'center',
                    background: 'rgba(8, 15, 28, 0.85)',
                    border: '1px solid rgba(200, 170, 110, 0.28)',
                    borderRadius: 11,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 44,
                      height: 44,
                      borderRadius: 10,
                      background: 'rgba(200, 170, 110, 0.16)',
                      border: '1px solid rgba(200, 170, 110, 0.4)',
                      color: '#f0d79a',
                    }}
                  >
                    <GraduationCap size={22} strokeWidth={1.75} />
                  </span>
                  <div
                    style={{
                      fontFamily: FONT_SERIF,
                      fontSize: 17,
                      fontWeight: 700,
                      letterSpacing: '0.05em',
                      color: '#f0e6d2',
                    }}
                  >
                    No Scouted Prospects Available
                  </div>
                  <p style={{ margin: 0, maxWidth: 440, fontSize: 13, color: '#9fb0c8' }}>
                    Run a regional scouting report to uncover 3 {room.settings.homeLeague} academy
                    prospects ready to sign to your roster.
                  </p>
                </div>
              ) : (
                <div className="thm-cards-3">
                  {academyOffer.map((prospect) => {
                    const ovr = prospect.rating;
                    const pot = Math.max(ovr, prospect.potential ?? ovr);
                    const isElite = pot >= 92;
                    const canAfford = myTeam.budget >= effectiveRegenSignCost;
                    const fillPct = pot > 0 ? Math.min(100, Math.max(10, (ovr / pot) * 100)) : 100;

                    return (
                      <div
                        key={prospect.id}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 14,
                          padding: 16,
                          background: 'rgba(8, 15, 28, 0.85)',
                          border: isElite
                            ? '1px solid rgba(200, 170, 110, 0.6)'
                            : '1px solid rgba(200, 170, 110, 0.28)',
                          borderRadius: 11,
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                          {/* Top row: Role + Nationality + Deal */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <RoleIcon role={prospect.role} size={16} />
                              <span
                                style={{
                                  fontSize: 12.5,
                                  fontWeight: 600,
                                  color: '#9fb0c8',
                                }}
                              >
                                {ROLE_LABELS[prospect.role]}
                              </span>
                              {prospect.nationality && (
                                <span
                                  style={{
                                    fontSize: 10.5,
                                    fontWeight: 700,
                                    padding: '1px 6px',
                                    borderRadius: 4,
                                    background: 'rgba(16, 27, 46, 0.9)',
                                    border: '1px solid rgba(200, 170, 110, 0.28)',
                                    color: '#c8aa6e',
                                  }}
                                >
                                  {prospect.nationality}
                                </span>
                              )}
                            </div>

                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: 4,
                                background: 'rgba(16, 27, 46, 0.9)',
                                border: '1px solid rgba(200, 170, 110, 0.28)',
                                color: '#f0d79a',
                              }}
                            >
                              3Y Deal
                            </span>
                          </div>

                          {/* IGN & Age */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'baseline',
                              justifyContent: 'space-between',
                              gap: 8,
                            }}
                          >
                            <div
                              style={{
                                fontFamily: FONT_DISPLAY,
                                fontSize: 28,
                                letterSpacing: '0.04em',
                                color: '#f0e6d2',
                                lineHeight: 1.05,
                              }}
                            >
                              {prospect.ign}
                            </div>
                            <span
                              style={{
                                fontFamily: FONT_DISPLAY,
                                fontSize: 17,
                                letterSpacing: '0.04em',
                                color: '#9fb0c8',
                              }}
                            >
                              {prospect.age ?? 18}y
                            </span>
                          </div>

                          {/* OVR & POT telemetry */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 10,
                              paddingTop: 10,
                              borderTop: '1px solid rgba(200, 170, 110, 0.2)',
                            }}
                          >
                            <div>
                              <div style={{ fontSize: 11, color: '#9fb0c8' }}>Current OVR</div>
                              <div
                                style={{
                                  fontFamily: FONT_DISPLAY,
                                  fontSize: 28,
                                  letterSpacing: '0.04em',
                                  lineHeight: 1.05,
                                  color: '#f0e6d2',
                                  marginTop: 2,
                                }}
                              >
                                {ovr}
                              </div>
                            </div>

                            <div style={{ textAlign: 'right' }}>
                              <div style={{ fontSize: 11, color: '#9fb0c8' }}>Potential</div>
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  marginTop: 3,
                                  padding: '3px 9px',
                                  borderRadius: 6,
                                  background: isElite
                                    ? 'rgba(200, 170, 110, 0.18)'
                                    : 'rgba(10, 200, 185, 0.16)',
                                  border: isElite
                                    ? '1px solid rgba(200, 170, 110, 0.48)'
                                    : '1px solid rgba(10, 200, 185, 0.45)',
                                  color: isElite ? '#f0d79a' : '#5eead4',
                                  fontFamily: FONT_DISPLAY,
                                  fontSize: 18,
                                  letterSpacing: '0.04em',
                                  lineHeight: 1.1,
                                }}
                              >
                                {isElite && <Sparkles size={13} strokeWidth={1.75} />}
                                <span>{pot} POT</span>
                              </div>
                            </div>
                          </div>

                          {/* Growth runway bar */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            <div
                              style={{
                                height: 6,
                                borderRadius: 999,
                                background: 'rgba(5, 11, 20, 0.9)',
                                border: '1px solid rgba(200, 170, 110, 0.24)',
                                overflow: 'hidden',
                                position: 'relative',
                              }}
                            >
                              <div
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  background: 'rgba(10, 200, 185, 0.22)',
                                }}
                              />
                              <div
                                style={{
                                  position: 'relative',
                                  height: '100%',
                                  width: `${fillPct}%`,
                                  background: 'linear-gradient(90deg, #0ac8b9 0%, #5eead4 100%)',
                                  borderRadius: 999,
                                }}
                              />
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: 11.5,
                                color: '#9fb0c8',
                              }}
                            >
                              <span>Development runway</span>
                              <span
                                style={{
                                  fontFamily: FONT_DISPLAY,
                                  fontSize: 15,
                                  letterSpacing: '0.04em',
                                  color: '#5eead4',
                                }}
                              >
                                +{Math.max(0, pot - ovr)} OVR
                              </span>
                            </div>
                          </div>
                        </div>

                        {replacingRegenId === prospect.id ? (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 6,
                              padding: 10,
                              borderRadius: 8,
                              background: 'rgba(6, 13, 24, 0.9)',
                              border: '1px solid rgba(200, 170, 110, 0.45)',
                            }}
                          >
                            <div style={{ fontSize: 11, fontWeight: 800, color: '#f5dfa4' }}>
                              Bench Full (2/2) — Choose who to replace:
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleSignRegen(prospect.id, 'STARTER')}
                              style={{
                                width: '100%',
                                padding: '7px 10px',
                                borderRadius: 6,
                                border: '1px solid rgba(10, 200, 185, 0.55)',
                                background: 'rgba(10, 200, 185, 0.14)',
                                color: '#5eead4',
                                fontSize: 11.5,
                                fontWeight: 700,
                                textAlign: 'left',
                                cursor: busy ? 'not-allowed' : 'pointer',
                              }}
                            >
                              Start at {prospect.role} — replace{' '}
                              {myTeam.roster[prospect.role]?.ign ?? 'Starter'} (
                              {myTeam.roster[prospect.role]?.rating ?? '?'} OVR)
                            </button>
                            {(myTeam.bench ?? []).map((b) => (
                              <button
                                key={b.id}
                                type="button"
                                disabled={busy}
                                onClick={() => void handleSignRegen(prospect.id, b.id)}
                                style={{
                                  width: '100%',
                                  padding: '7px 10px',
                                  borderRadius: 6,
                                  border: '1px solid rgba(248, 113, 113, 0.45)',
                                  background: 'rgba(248, 113, 113, 0.1)',
                                  color: '#fca5a5',
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  textAlign: 'left',
                                  cursor: busy ? 'not-allowed' : 'pointer',
                                }}
                              >
                                Replace Bench: {b.ign} ({b.role} · {b.rating} OVR
                                {b.potential ? ` / ${b.potential} POT` : ''})
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => setReplacingRegenId(null)}
                              style={{
                                width: '100%',
                                padding: '5px 8px',
                                borderRadius: 6,
                                border: '1px solid rgba(148, 163, 184, 0.25)',
                                background: 'transparent',
                                color: '#94a3b8',
                                fontSize: 11,
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="thm-btn-teal"
                            disabled={busy || !canAfford}
                            onClick={() => void handleSignRegen(prospect.id)}
                            style={{
                              width: '100%',
                              padding: '10px 14px',
                              borderRadius: 8,
                              border: canAfford
                                ? '1px solid rgba(10, 200, 185, 0.55)'
                                : '1px solid rgba(200, 170, 110, 0.16)',
                              background: canAfford
                                ? 'rgba(10, 200, 185, 0.16)'
                                : 'rgba(16, 27, 46, 0.65)',
                              color: canAfford ? '#5eead4' : '#64748b',
                              fontFamily: FONT_BODY,
                              fontSize: 13,
                              fontWeight: 700,
                              cursor: busy || !canAfford ? 'not-allowed' : 'pointer',
                              opacity: busy ? 0.6 : 1,
                            }}
                          >
                            {canAfford
                              ? (myTeam.bench?.length ?? 0) >= 2
                                ? `Sign & Choose Slot (${formatMoney(effectiveRegenSignCost)})`
                                : `Sign (${formatMoney(effectiveRegenSignCost)})`
                              : `Need ${formatMoney(effectiveRegenSignCost)}`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB 3: ORG FACILITIES */}
          {tab === 'facilities' && (
            <>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '14px 18px',
                  background: 'rgba(8, 15, 28, 0.85)',
                  border: '1px solid rgba(200, 170, 110, 0.28)',
                  borderRadius: 11,
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: FONT_SERIF,
                      fontSize: 18,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: '#f0e6d2',
                    }}
                  >
                    Organization Infrastructure
                  </h3>
                  <p style={{ margin: '3px 0 0', fontSize: 13, color: '#9fb0c8' }}>
                    Permanent multi-season upgrades for player growth, academy scouting, and Bo5
                    preparation.
                  </p>
                </div>

                <div
                  style={{
                    fontFamily: FONT_DISPLAY,
                    fontSize: 20,
                    letterSpacing: '0.04em',
                    color: '#5eead4',
                  }}
                >
                  Available: {formatMoney(myTeam.budget)}
                </div>
              </div>

              <div className="thm-cards-3">
                {facilityConfigs.map((fac) => {
                  const Icon = fac.icon;
                  const level = facilities[fac.key];
                  const baseUpgradeCost = getFacilityUpgradeCost(level);
                  const upgradeCost =
                    baseUpgradeCost !== null
                      ? Math.round(baseUpgradeCost * facilityDiscountMult * 10) / 10
                      : null;
                  const nextLevel = level < 3 ? level + 1 : null;
                  const isMax = level === 3;
                  const canAfford = upgradeCost !== null && myTeam.budget >= upgradeCost;

                  return (
                    <div
                      key={fac.key}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 16,
                        padding: 18,
                        background: 'rgba(8, 15, 28, 0.85)',
                        border: isMax
                          ? '1px solid rgba(200, 170, 110, 0.58)'
                          : '1px solid rgba(200, 170, 110, 0.28)',
                        borderRadius: 11,
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {/* Header row */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: 36,
                                height: 36,
                                borderRadius: 8,
                                background: isMax
                                  ? 'rgba(200, 170, 110, 0.18)'
                                  : 'rgba(10, 200, 185, 0.16)',
                                border: isMax
                                  ? '1px solid rgba(200, 170, 110, 0.45)'
                                  : '1px solid rgba(10, 200, 185, 0.45)',
                                color: isMax ? '#f0d79a' : '#5eead4',
                              }}
                            >
                              <Icon size={18} strokeWidth={1.75} />
                            </span>
                            <h4
                              style={{
                                margin: 0,
                                fontFamily: FONT_SERIF,
                                fontSize: 16,
                                fontWeight: 700,
                                letterSpacing: '0.04em',
                                color: '#f0e6d2',
                              }}
                            >
                              {fac.title}
                            </h4>
                          </div>

                          <span
                            style={{
                              fontFamily: FONT_DISPLAY,
                              fontSize: 16,
                              letterSpacing: '0.05em',
                              padding: '2px 9px',
                              borderRadius: 6,
                              background: isMax
                                ? 'rgba(200, 170, 110, 0.18)'
                                : 'rgba(16, 27, 46, 0.9)',
                              border: isMax
                                ? '1px solid rgba(200, 170, 110, 0.5)'
                                : '1px solid rgba(200, 170, 110, 0.28)',
                              color: isMax ? '#f0d79a' : '#f0e6d2',
                            }}
                          >
                            Lv {level}
                          </span>
                        </div>

                        {/* 3-segment level progress bar */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                          {[1, 2, 3].map((step) => {
                            const filled = step <= level;
                            return (
                              <div
                                key={step}
                                style={{
                                  height: 6,
                                  borderRadius: 999,
                                  background: filled
                                    ? isMax
                                      ? 'linear-gradient(90deg, #c8aa6e 0%, #f0d79a 100%)'
                                      : 'linear-gradient(90deg, #0ac8b9 0%, #5eead4 100%)'
                                    : 'rgba(5, 11, 20, 0.9)',
                                  border: filled ? 'none' : '1px solid rgba(200, 170, 110, 0.22)',
                                }}
                              />
                            );
                          })}
                        </div>

                        <p
                          style={{
                            margin: 0,
                            fontSize: 13,
                            lineHeight: 1.48,
                            color: '#9fb0c8',
                          }}
                        >
                          {fac.perk}
                        </p>

                        {/* Tier list */}
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                            paddingTop: 10,
                            borderTop: '1px solid rgba(200, 170, 110, 0.18)',
                          }}
                        >
                          {fac.tiers.map((tierText, tierIdx) => {
                            const unlocked = tierIdx + 1 <= level;
                            return (
                              <div
                                key={tierText}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 7,
                                  fontSize: 12,
                                  color: unlocked ? '#f0e6d2' : '#7d8fa8',
                                }}
                              >
                                <Check
                                  size={13}
                                  strokeWidth={2}
                                  style={{
                                    color: unlocked ? '#0ac8b9' : 'rgba(200, 170, 110, 0.28)',
                                    flexShrink: 0,
                                  }}
                                />
                                <span>{tierText}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Upgrade CTA or Max Level badge */}
                      {isMax || upgradeCost === null || nextLevel === null ? (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            padding: '10px 14px',
                            borderRadius: 8,
                            background: 'rgba(200, 170, 110, 0.18)',
                            border: '1px solid rgba(200, 170, 110, 0.45)',
                            color: '#f0d79a',
                            fontSize: 13,
                            fontWeight: 700,
                          }}
                        >
                          <Sparkles size={15} strokeWidth={1.75} />
                          <span>Max Level</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="thm-btn-gold"
                          disabled={busy || !canAfford}
                          onClick={() => handleUpgradeFacility(fac.key, upgradeCost)}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            borderRadius: 8,
                            border: canAfford
                              ? '1px solid rgba(240, 215, 154, 0.65)'
                              : '1px solid rgba(200, 170, 110, 0.16)',
                            background: canAfford
                              ? 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)'
                              : 'rgba(16, 27, 46, 0.65)',
                            color: canAfford ? '#09111f' : '#64748b',
                            fontFamily: FONT_BODY,
                            fontSize: 13,
                            fontWeight: 800,
                            cursor: busy || !canAfford ? 'not-allowed' : 'pointer',
                            opacity: busy ? 0.6 : 1,
                          }}
                        >
                          {`Upgrade to Lv ${nextLevel} (${formatMoney(upgradeCost)})`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default TrainingHubModal;
