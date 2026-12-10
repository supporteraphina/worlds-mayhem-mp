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

const FONT_DISPLAY = "var(--font-display, 'Barlow Condensed', system-ui, sans-serif)";
const FONT_BODY = "var(--font-body, 'Plus Jakarta Sans', system-ui, sans-serif)";
const FONT_MONO = "var(--font-mono, 'JetBrains Mono', ui-monospace, monospace)";

const BOOTCAMP_COST_M = 2.5;
const REGEN_SIGN_COST_M = 1.2;

interface TrainingProgramConfig {
  id: TrainingProgramId;
  title: string;
  costM: number;
  summary: string;
  detail: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  accent: 'blue' | 'emerald' | 'gold';
}

const TRAINING_PROGRAMS: TrainingProgramConfig[] = [
  {
    id: 'MECHANICS_GRIND',
    title: 'Mechanics & SoloQ Grind',
    costM: 0,
    summary: 'Boosts young players (<= 22y / Prodigies) +1 to +2 OVR toward Potential.',
    detail: 'Slight fatigue risk for high-volume starters.',
    icon: Dumbbell,
    accent: 'blue',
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
  if (level === 1) return 4.0;
  if (level === 2) return 7.0;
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
  const trainingUsed = Boolean(myTeam.trainingUsedThisStage);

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
        perk: `Produces higher-potential ${room.settings.homeLeague} regens with ceilings up to 97 POT at max level.`,
        tiers: [
          'Lv 1: Regional scouting pipeline',
          'Lv 2: High-upside domestic talent intake',
          'Lv 3: Generational regens up to 97 POT',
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
    if (busy) return;
    await onAction('academy:scoutRegens', {
      code: room.code,
      playerId,
    });
  };

  const handleSignRegen = async (regenId: string) => {
    if (busy || myTeam.budget < REGEN_SIGN_COST_M) return;
    await onAction('academy:signRegen', {
      code: room.code,
      playerId,
      regenId,
    });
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
        background: 'rgba(6, 10, 16, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        fontFamily: FONT_BODY,
        color: '#F1F5FA',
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
          transition: background-color 140ms ease, border-color 140ms ease;
        }
        .thm-program-card:not(:disabled):hover {
          background-color: #1F2D42 !important;
          border-color: #3B5070 !important;
        }
        .thm-btn-primary {
          transition: background-color 140ms ease, border-color 140ms ease;
        }
        .thm-btn-primary:not(:disabled):hover {
          background-color: #4595FF !important;
        }
        .thm-focus-btn {
          transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
        }
        .thm-focus-btn:not(:disabled):hover {
          background-color: #1F2D42 !important;
          color: #F1F5FA !important;
        }
        .thm-tab-btn {
          transition: color 140ms ease, background-color 140ms ease;
        }
        .thm-tab-btn:hover {
          color: #F1F5FA !important;
          background-color: rgba(31, 45, 66, 0.55) !important;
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
          background: '#111824',
          border: '1px solid #1E2A3B',
          borderRadius: 12,
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 24px 64px rgba(4, 8, 15, 0.82)',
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
            background: '#0B1018',
            borderBottom: '1px solid #1E2A3B',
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
                  fontFamily: FONT_DISPLAY,
                  fontSize: 24,
                  fontWeight: 700,
                  letterSpacing: '0.01em',
                  color: '#F1F5FA',
                  lineHeight: 1.1,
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
                  color: '#97A9C2',
                }}
              >
                <span>{myTeam.name}</span>
                <span style={{ width: 1, height: 12, background: '#28374E' }} />
                <span style={{ fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' }}>
                  Season {room.seasonYear}
                </span>
                <span style={{ width: 1, height: 12, background: '#28374E' }} />
                <span>{room.settings.homeLeague}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 12px',
                borderRadius: 8,
                background: '#182232',
                border: '1px solid #28374E',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05)',
              }}
            >
              <span style={{ fontSize: 12, color: '#97A9C2' }}>Org Budget</span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontVariantNumeric: 'tabular-nums',
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: '#22C58B',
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
                background: '#182232',
                border: '1px solid #28374E',
                color: '#97A9C2',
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
            background: '#111824',
            borderBottom: '1px solid #1E2A3B',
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
                  padding: '12px 14px',
                  background: active ? '#1F2D42' : 'transparent',
                  border: 'none',
                  borderBottom: active ? '2px solid #1D7AFC' : '2px solid transparent',
                  color: active ? '#F1F5FA' : '#97A9C2',
                  fontFamily: FONT_BODY,
                  fontSize: 13.5,
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                }}
              >
                <Icon size={15} strokeWidth={1.75} />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontVariantNumeric: 'tabular-nums',
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: 999,
                      background: 'rgba(34, 197, 139, 0.14)',
                      color: '#22C58B',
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
                  background: '#182232',
                  border: '1px solid #1E2A3B',
                  borderRadius: 10,
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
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
                      fontWeight: 600,
                      background: trainingUsed
                        ? 'rgba(118, 137, 163, 0.14)'
                        : 'rgba(34, 197, 139, 0.14)',
                      color: trainingUsed ? '#97A9C2' : '#22C58B',
                    }}
                  >
                    <Check size={14} strokeWidth={1.75} />
                    {trainingUsed
                      ? 'Session completed for this stage'
                      : '1 session available this stage'}
                  </span>
                  {trainingUsed && activeProgramTitle && (
                    <span style={{ fontSize: 12.5, color: '#97A9C2' }}>
                      Ran {activeProgramTitle}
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
                    color: '#97A9C2',
                  }}
                >
                  <span>
                    Training Facility{' '}
                    <strong
                      style={{
                        fontFamily: FONT_MONO,
                        fontVariantNumeric: 'tabular-nums',
                        color: '#F1F5FA',
                      }}
                    >
                      Lv {facilities.training}
                    </strong>
                  </span>
                  <span style={{ width: 1, height: 12, background: '#28374E' }} />
                  <span>
                    Budget{' '}
                    <strong
                      style={{
                        fontFamily: FONT_MONO,
                        fontVariantNumeric: 'tabular-nums',
                        color: '#22C58B',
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
                      fontFamily: FONT_DISPLAY,
                      fontSize: 20,
                      fontWeight: 700,
                      color: '#F1F5FA',
                    }}
                  >
                    Stage Training Programs
                  </h3>
                  <span style={{ fontSize: 12.5, color: '#7689A3' }}>
                    Select one program to run for your roster this stage
                  </span>
                </div>

                <div className="thm-programs-grid">
                  {TRAINING_PROGRAMS.map((prog) => {
                    const Icon = prog.icon;
                    const canAfford = myTeam.budget >= prog.costM;
                    const wasSelected = trainingUsed && myTeam.trainingProgram === prog.id;
                    const disabled = trainingUsed || busy || !canAfford;

                    const iconColor =
                      prog.accent === 'gold'
                        ? '#C89B3C'
                        : prog.accent === 'emerald'
                          ? '#22C58B'
                          : '#4595FF';

                    const iconBg =
                      prog.accent === 'gold'
                        ? 'rgba(200, 155, 60, 0.14)'
                        : prog.accent === 'emerald'
                          ? 'rgba(34, 197, 139, 0.14)'
                          : 'rgba(29, 122, 252, 0.14)';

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
                          borderRadius: 10,
                          background: wasSelected ? '#1F2D42' : '#182232',
                          border: wasSelected
                            ? '1px solid #22C58B'
                            : '1px solid #1E2A3B',
                          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
                          cursor: disabled ? 'not-allowed' : 'pointer',
                          opacity: trainingUsed && !wasSelected ? 0.52 : !canAfford ? 0.65 : 1,
                          color: '#F1F5FA',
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
                                  color: iconColor,
                                  flexShrink: 0,
                                }}
                              >
                                <Icon size={17} strokeWidth={1.75} />
                              </span>
                              <span
                                style={{
                                  fontFamily: FONT_DISPLAY,
                                  fontSize: 19,
                                  fontWeight: 700,
                                  lineHeight: 1.15,
                                  color: '#F1F5FA',
                                }}
                              >
                                {prog.title}
                              </span>
                            </div>

                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontVariantNumeric: 'tabular-nums',
                                fontSize: 12,
                                fontWeight: 700,
                                padding: '3px 8px',
                                borderRadius: 6,
                                flexShrink: 0,
                                background:
                                  prog.costM > 0
                                    ? canAfford
                                      ? 'rgba(200, 155, 60, 0.14)'
                                      : 'rgba(229, 72, 77, 0.14)'
                                    : 'rgba(34, 197, 139, 0.14)',
                                color:
                                  prog.costM > 0
                                    ? canAfford
                                      ? '#E5B95C'
                                      : '#FF6B70'
                                    : '#22C58B',
                              }}
                            >
                              {prog.costM > 0 ? formatMoney(prog.costM) : 'Free'}
                            </span>
                          </div>

                          <p
                            style={{
                              margin: 0,
                              fontSize: 13,
                              lineHeight: 1.45,
                              color: '#F1F5FA',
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
                            borderTop: '1px solid #1E2A3B',
                            fontSize: 12,
                          }}
                        >
                          <span style={{ color: '#97A9C2' }}>{prog.detail}</span>
                          {wasSelected ? (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                fontWeight: 600,
                                color: '#22C58B',
                                flexShrink: 0,
                              }}
                            >
                              <Check size={13} strokeWidth={2} />
                              Completed
                            </span>
                          ) : !canAfford && !trainingUsed ? (
                            <span style={{ color: '#E5484D', fontWeight: 600, flexShrink: 0 }}>
                              Low budget
                            </span>
                          ) : !trainingUsed ? (
                            <span style={{ color: '#4595FF', fontWeight: 600, flexShrink: 0 }}>
                              Run session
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
                      fontFamily: FONT_DISPLAY,
                      fontSize: 20,
                      fontWeight: 700,
                      color: '#F1F5FA',
                    }}
                  >
                    Squad Development
                  </h3>
                  <span style={{ fontSize: 12.5, color: '#7689A3' }}>
                    Assign individual training focus for starters and bench
                  </span>
                </div>

                <div
                  style={{
                    overflowX: 'auto',
                    background: '#111824',
                    border: '1px solid #1E2A3B',
                    borderRadius: 10,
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
                          background: '#182232',
                          borderBottom: '1px solid #1E2A3B',
                          textAlign: 'left',
                          fontSize: 12,
                          fontWeight: 600,
                          color: '#97A9C2',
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
                                idx === squadRows.length - 1 ? 'none' : '1px solid #1E2A3B',
                              background: isStarter ? 'transparent' : 'rgba(11, 16, 24, 0.35)',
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
                                    background: '#182232',
                                    border: '1px solid #1E2A3B',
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
                                        fontSize: 17,
                                        fontWeight: 700,
                                        color: '#F1F5FA',
                                        lineHeight: 1.1,
                                      }}
                                    >
                                      {player.ign}
                                    </span>
                                    {player.nationality && (
                                      <span
                                        style={{
                                          fontFamily: FONT_MONO,
                                          fontSize: 10.5,
                                          fontWeight: 600,
                                          padding: '1px 5px',
                                          borderRadius: 4,
                                          background: '#182232',
                                          border: '1px solid #28374E',
                                          color: '#97A9C2',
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
                                          background: 'rgba(151, 169, 194, 0.14)',
                                          color: '#97A9C2',
                                        }}
                                      >
                                        Bench
                                      </span>
                                    )}
                                    {player.fatigued && (
                                      <span
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 600,
                                          padding: '1px 6px',
                                          borderRadius: 4,
                                          background: 'rgba(229, 72, 77, 0.14)',
                                          color: '#FF6B70',
                                        }}
                                      >
                                        Fatigued
                                      </span>
                                    )}
                                    {player.freshSubBoost && (
                                      <span
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 600,
                                          padding: '1px 6px',
                                          borderRadius: 4,
                                          background: 'rgba(34, 197, 139, 0.14)',
                                          color: '#22C58B',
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
                                          fontWeight: 600,
                                          padding: '1px 6px',
                                          borderRadius: 4,
                                          background: 'rgba(200, 155, 60, 0.14)',
                                          color: '#E5B95C',
                                        }}
                                      >
                                        <Sparkles size={11} strokeWidth={1.75} />
                                        Prodigy
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ fontSize: 11.5, color: '#7689A3', marginTop: 2 }}>
                                    {ROLE_LABELS[player.role]}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Age */}
                            <td
                              style={{
                                padding: '11px 12px',
                                fontFamily: FONT_MONO,
                                fontVariantNumeric: 'tabular-nums',
                                fontSize: 13,
                                fontWeight: 600,
                                color: isYoung ? '#22C58B' : '#97A9C2',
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
                                    fontFamily: FONT_MONO,
                                    fontVariantNumeric: 'tabular-nums',
                                  }}
                                >
                                  <div>
                                    <span
                                      style={{
                                        fontSize: 14,
                                        fontWeight: 700,
                                        color: '#F1F5FA',
                                      }}
                                    >
                                      {ovr}
                                    </span>
                                    <span style={{ fontSize: 12, color: '#7689A3' }}> / </span>
                                    <span
                                      style={{
                                        fontSize: 13,
                                        fontWeight: 700,
                                        color: isElitePot ? '#E5B95C' : '#22C58B',
                                      }}
                                    >
                                      {pot}
                                    </span>
                                  </div>
                                  <span
                                    style={{
                                      fontSize: 11,
                                      fontWeight: 600,
                                      color: roomToGrow > 0 ? '#22C58B' : '#7689A3',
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
                                    background: '#0B1018',
                                    border: '1px solid #1E2A3B',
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
                                          ? 'rgba(34, 197, 139, 0.22)'
                                          : 'transparent',
                                    }}
                                  />
                                  {/* Current OVR fill */}
                                  <div
                                    style={{
                                      position: 'relative',
                                      height: '100%',
                                      width: `${fillPct}%`,
                                      background: roomToGrow > 0 ? '#22C58B' : '#3B5070',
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
                                  background: '#0B1018',
                                  border: '1px solid #1E2A3B',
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
                                        border: 'none',
                                        background: selected ? '#1D7AFC' : 'transparent',
                                        color: selected ? '#F1F5FA' : '#97A9C2',
                                        fontFamily: FONT_BODY,
                                        fontSize: 11.5,
                                        fontWeight: selected ? 600 : 500,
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
                    fontFamily: FONT_DISPLAY,
                    fontSize: 19,
                    fontWeight: 700,
                    color: '#F1F5FA',
                  }}
                >
                  Recent Training Log
                </h3>

                <div
                  style={{
                    background: '#182232',
                    border: '1px solid #1E2A3B',
                    borderRadius: 10,
                    overflow: 'hidden',
                  }}
                >
                  {recentLogs.length === 0 ? (
                    <div
                      style={{
                        padding: '14px 16px',
                        fontSize: 13,
                        color: '#7689A3',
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
                            idx === recentLogs.length - 1 ? 'none' : '1px solid #1E2A3B',
                          fontSize: 13,
                          lineHeight: 1.4,
                          color: '#F1F5FA',
                        }}
                      >
                        <TrendingUp
                          size={14}
                          strokeWidth={1.75}
                          style={{ color: '#22C58B', marginTop: 2, flexShrink: 0 }}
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
                  background: '#182232',
                  border: '1px solid #1E2A3B',
                  borderRadius: 10,
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <h3
                      style={{
                        margin: 0,
                        fontFamily: FONT_DISPLAY,
                        fontSize: 22,
                        fontWeight: 700,
                        color: '#F1F5FA',
                      }}
                    >
                      {room.settings.homeLeague} Regens
                    </h3>
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontVariantNumeric: 'tabular-nums',
                        fontSize: 12,
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: 6,
                        background:
                          facilities.academy === 3
                            ? 'rgba(200, 155, 60, 0.14)'
                            : 'rgba(29, 122, 252, 0.14)',
                        color: facilities.academy === 3 ? '#E5B95C' : '#4595FF',
                      }}
                    >
                      Youth Academy Lv {facilities.academy} / 3
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: '#97A9C2' }}>
                    Scout emerging regional talent aged 17 to 21 on affordable 3-year development
                    contracts. Upgrade your Youth Academy to raise prospect potential ceilings.
                  </p>
                </div>

                <button
                  type="button"
                  className="thm-btn-primary"
                  disabled={busy}
                  onClick={handleScoutRegens}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 16px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#1D7AFC',
                    color: '#F1F5FA',
                    fontFamily: FONT_BODY,
                    fontSize: 13.5,
                    fontWeight: 600,
                    cursor: busy ? 'not-allowed' : 'pointer',
                    opacity: busy ? 0.6 : 1,
                    flexShrink: 0,
                  }}
                >
                  <GraduationCap size={16} strokeWidth={1.75} />
                  <span>Scout 3 Regional Prospects</span>
                </button>
              </div>

              {academyOffer.length === 0 ? (
                <div
                  style={{
                    padding: '36px 20px',
                    textAlign: 'center',
                    background: '#182232',
                    border: '1px solid #1E2A3B',
                    borderRadius: 10,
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
                      background: 'rgba(29, 122, 252, 0.14)',
                      color: '#4595FF',
                    }}
                  >
                    <GraduationCap size={22} strokeWidth={1.75} />
                  </span>
                  <div
                    style={{
                      fontFamily: FONT_DISPLAY,
                      fontSize: 20,
                      fontWeight: 700,
                      color: '#F1F5FA',
                    }}
                  >
                    No Scouted Prospects Available
                  </div>
                  <p style={{ margin: 0, maxWidth: 440, fontSize: 13, color: '#97A9C2' }}>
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
                    const canAfford = myTeam.budget >= REGEN_SIGN_COST_M;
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
                          background: '#182232',
                          border: isElite
                            ? '1px solid rgba(200, 155, 60, 0.45)'
                            : '1px solid #1E2A3B',
                          borderRadius: 10,
                          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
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
                                  color: '#97A9C2',
                                }}
                              >
                                {ROLE_LABELS[prospect.role]}
                              </span>
                              {prospect.nationality && (
                                <span
                                  style={{
                                    fontFamily: FONT_MONO,
                                    fontSize: 11,
                                    fontWeight: 600,
                                    padding: '1px 6px',
                                    borderRadius: 4,
                                    background: '#111824',
                                    border: '1px solid #28374E',
                                    color: '#97A9C2',
                                  }}
                                >
                                  {prospect.nationality}
                                </span>
                              )}
                            </div>

                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontVariantNumeric: 'tabular-nums',
                                fontSize: 11,
                                fontWeight: 600,
                                padding: '2px 7px',
                                borderRadius: 4,
                                background: '#111824',
                                border: '1px solid #28374E',
                                color: '#97A9C2',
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
                                fontSize: 24,
                                fontWeight: 700,
                                color: '#F1F5FA',
                                lineHeight: 1.1,
                              }}
                            >
                              {prospect.ign}
                            </div>
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontVariantNumeric: 'tabular-nums',
                                fontSize: 13,
                                fontWeight: 600,
                                color: '#97A9C2',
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
                              borderTop: '1px solid #1E2A3B',
                            }}
                          >
                            <div>
                              <div style={{ fontSize: 11.5, color: '#7689A3' }}>Current OVR</div>
                              <div
                                style={{
                                  fontFamily: FONT_MONO,
                                  fontVariantNumeric: 'tabular-nums',
                                  fontSize: 22,
                                  fontWeight: 700,
                                  color: '#F1F5FA',
                                  marginTop: 2,
                                }}
                              >
                                {ovr}
                              </div>
                            </div>

                            <div style={{ textAlign: 'right' }}>
                              <div style={{ fontSize: 11.5, color: '#7689A3' }}>Potential</div>
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  marginTop: 3,
                                  padding: '3px 9px',
                                  borderRadius: 6,
                                  background: isElite
                                    ? 'rgba(200, 155, 60, 0.14)'
                                    : 'rgba(34, 197, 139, 0.14)',
                                  color: isElite ? '#E5B95C' : '#22C58B',
                                  fontFamily: FONT_MONO,
                                  fontVariantNumeric: 'tabular-nums',
                                  fontSize: 15,
                                  fontWeight: 700,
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
                                background: '#0B1018',
                                border: '1px solid #1E2A3B',
                                overflow: 'hidden',
                                position: 'relative',
                              }}
                            >
                              <div
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  background: 'rgba(34, 197, 139, 0.22)',
                                }}
                              />
                              <div
                                style={{
                                  position: 'relative',
                                  height: '100%',
                                  width: `${fillPct}%`,
                                  background: '#22C58B',
                                  borderRadius: 999,
                                }}
                              />
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: 11.5,
                                color: '#7689A3',
                              }}
                            >
                              <span>Development runway</span>
                              <span
                                style={{
                                  fontFamily: FONT_MONO,
                                  fontVariantNumeric: 'tabular-nums',
                                  color: '#22C58B',
                                  fontWeight: 600,
                                }}
                              >
                                +{Math.max(0, pot - ovr)} OVR
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="thm-btn-primary"
                          disabled={busy || !canAfford}
                          onClick={() => handleSignRegen(prospect.id)}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            borderRadius: 8,
                            border: 'none',
                            background: canAfford ? '#1D7AFC' : '#1F2D42',
                            color: canAfford ? '#F1F5FA' : '#7689A3',
                            fontFamily: FONT_BODY,
                            fontSize: 13.5,
                            fontWeight: 600,
                            cursor: busy || !canAfford ? 'not-allowed' : 'pointer',
                            opacity: busy ? 0.6 : 1,
                          }}
                        >
                          {canAfford
                            ? `Sign (${formatMoney(REGEN_SIGN_COST_M)})`
                            : `Need ${formatMoney(REGEN_SIGN_COST_M)}`}
                        </button>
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
                  background: '#182232',
                  border: '1px solid #1E2A3B',
                  borderRadius: 10,
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: FONT_DISPLAY,
                      fontSize: 21,
                      fontWeight: 700,
                      color: '#F1F5FA',
                    }}
                  >
                    Organization Infrastructure
                  </h3>
                  <p style={{ margin: '3px 0 0', fontSize: 13, color: '#97A9C2' }}>
                    Permanent multi-season upgrades for player growth, academy scouting, and Bo5
                    preparation.
                  </p>
                </div>

                <div
                  style={{
                    fontFamily: FONT_MONO,
                    fontVariantNumeric: 'tabular-nums',
                    fontSize: 13.5,
                    fontWeight: 700,
                    color: '#22C58B',
                  }}
                >
                  Available: {formatMoney(myTeam.budget)}
                </div>
              </div>

              <div className="thm-cards-3">
                {facilityConfigs.map((fac) => {
                  const Icon = fac.icon;
                  const level = facilities[fac.key];
                  const upgradeCost = getFacilityUpgradeCost(level);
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
                        background: '#182232',
                        border: isMax
                          ? '1px solid rgba(200, 155, 60, 0.42)'
                          : '1px solid #1E2A3B',
                        borderRadius: 10,
                        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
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
                                  ? 'rgba(200, 155, 60, 0.14)'
                                  : 'rgba(29, 122, 252, 0.14)',
                                color: isMax ? '#E5B95C' : '#4595FF',
                              }}
                            >
                              <Icon size={18} strokeWidth={1.75} />
                            </span>
                            <h4
                              style={{
                                margin: 0,
                                fontFamily: FONT_DISPLAY,
                                fontSize: 20,
                                fontWeight: 700,
                                color: '#F1F5FA',
                              }}
                            >
                              {fac.title}
                            </h4>
                          </div>

                          <span
                            style={{
                              fontFamily: FONT_MONO,
                              fontVariantNumeric: 'tabular-nums',
                              fontSize: 12.5,
                              fontWeight: 700,
                              padding: '3px 8px',
                              borderRadius: 6,
                              background: isMax
                                ? 'rgba(200, 155, 60, 0.14)'
                                : '#111824',
                              border: isMax ? 'none' : '1px solid #28374E',
                              color: isMax ? '#E5B95C' : '#F1F5FA',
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
                                      ? '#C89B3C'
                                      : '#1D7AFC'
                                    : '#0B1018',
                                  border: filled ? 'none' : '1px solid #1E2A3B',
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
                            color: '#97A9C2',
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
                            borderTop: '1px solid #1E2A3B',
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
                                  color: unlocked ? '#F1F5FA' : '#7689A3',
                                }}
                              >
                                <Check
                                  size={13}
                                  strokeWidth={2}
                                  style={{
                                    color: unlocked ? '#22C58B' : '#28374E',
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
                            background: 'rgba(200, 155, 60, 0.14)',
                            color: '#E5B95C',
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
                          className="thm-btn-primary"
                          disabled={busy || !canAfford}
                          onClick={() => handleUpgradeFacility(fac.key, upgradeCost)}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            borderRadius: 8,
                            border: 'none',
                            background: canAfford ? '#1D7AFC' : '#1F2D42',
                            color: canAfford ? '#F1F5FA' : '#7689A3',
                            fontFamily: FONT_BODY,
                            fontSize: 13.5,
                            fontWeight: 600,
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
