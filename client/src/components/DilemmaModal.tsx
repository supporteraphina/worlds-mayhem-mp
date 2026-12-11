import React from 'react';
import {
  AlertTriangle,
  Coins,
  Plane,
  Sparkles,
  Zap,
} from 'lucide-react';
import { CompetitorTeam, GmDilemma, GmDilemmaType, RoomState } from '@shared/types';
import { PlayerCard } from './PlayerCard';

export interface DilemmaModalProps {
  room: RoomState;
  myTeam: CompetitorTeam;
  dilemma: GmDilemma;
  playerId: string;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
}

interface DilemmaTheme {
  eyebrow: string;
  accent: string;
  bg: string;
  border: string;
  icon: React.ReactNode;
}

function getDilemmaTheme(type: GmDilemmaType): DilemmaTheme {
  switch (type) {
    case 'TRADE_REQUEST':
      return {
        eyebrow: '⚠️ TRADE DEMAND',
        accent: '#fca5a5',
        bg: 'rgba(239, 68, 68, 0.16)',
        border: 'rgba(248, 113, 113, 0.58)',
        icon: <AlertTriangle size={14} color="#fca5a5" />,
      };
    case 'BOOTCAMP':
      return {
        eyebrow: '✈️ BOOTCAMP',
        accent: '#5eead4',
        bg: 'rgba(10, 200, 185, 0.16)',
        border: 'rgba(10, 200, 185, 0.58)',
        icon: <Plane size={14} color="#5eead4" />,
      };
    case 'ACADEMY_PROSPECT':
      return {
        eyebrow: '🌟 ACADEMY WONDERKID',
        accent: '#f5dfa4',
        bg: 'rgba(200, 170, 110, 0.18)',
        border: 'rgba(245, 223, 164, 0.58)',
        icon: <Sparkles size={14} color="#f5dfa4" />,
      };
    case 'TIER1_BUYOUT':
      return {
        eyebrow: '💼 TIER 1 BUYOUT OFFER',
        accent: '#5eead4',
        bg: 'rgba(10, 200, 185, 0.18)',
        border: 'rgba(94, 234, 212, 0.62)',
        icon: <Coins size={14} color="#5eead4" />,
      };
    case 'EGO_CLASH':
    default:
      return {
        eyebrow: '⚡ LOCKER ROOM',
        accent: '#c084fc',
        bg: 'rgba(168, 85, 247, 0.16)',
        border: 'rgba(192, 132, 252, 0.58)',
        icon: <Zap size={14} color="#c084fc" />,
      };
  }
}

export const DilemmaModal: React.FC<DilemmaModalProps> = ({
  room,
  myTeam,
  dilemma,
  playerId,
  busy,
  onAction,
}) => {
  const theme = getDilemmaTheme(dilemma.type);
  const previewPlayer = dilemma.tradeOfferPlayer ?? dilemma.prospectPlayer ?? null;
  const previewLabel = dilemma.tradeOfferPlayer
    ? 'Incoming Trade Offer'
    : dilemma.prospectPlayer
      ? 'Academy Wonderkid Prospect'
      : null;

  const costA = dilemma.choiceA.cost ?? 0;
  const costB = dilemma.choiceB.cost ?? 0;
  const canAffordA = costA <= myTeam.budget;
  const canAffordB = costB <= myTeam.budget;

  const handleResolve = async (choice: 'A' | 'B') => {
    if (busy) return;
    if (choice === 'A' && !canAffordA) return;
    if (choice === 'B' && !canAffordB) return;
    await onAction('dilemma:resolve', {
      code: room.code,
      playerId,
      choice,
    });
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 105,
        background: 'rgba(3, 8, 18, 0.84)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
      }}
    >
      <div
        className="hex-card"
        style={{
          width: '100%',
          maxWidth: 660,
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: 26,
          borderRadius: 14,
          background:
            'linear-gradient(165deg, rgba(16, 27, 46, 0.98) 0%, rgba(5, 11, 20, 0.99) 100%)',
          border: `1.5px solid ${theme.border}`,
          boxShadow: `0 24px 64px rgba(0, 0, 0, 0.75), 0 0 36px ${theme.bg}`,
        }}
      >
        {/* Top Row: Eyebrow + Budget */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 14,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '5px 12px',
              borderRadius: 999,
              background: theme.bg,
              border: `1px solid ${theme.border}`,
              color: theme.accent,
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
            }}
          >
            {theme.icon}
            {theme.eyebrow}
          </span>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 11px',
              borderRadius: 8,
              background: 'rgba(6, 13, 24, 0.85)',
              border: '1px solid rgba(200, 170, 110, 0.38)',
              fontSize: 12,
              color: '#cbd5e1',
            }}
          >
            <Coins size={14} color="#c8aa6e" />
            <span>Budget:</span>
            <strong
              style={{
                fontFamily: "'Bebas Neue', sans-serif",
                fontSize: 18,
                letterSpacing: '0.05em',
                color: '#f5dfa4',
                lineHeight: 1,
              }}
            >
              ${myTeam.budget.toFixed(1)}M
            </strong>
          </div>
        </div>

        {/* Title & Description */}
        <h2
          style={{
            margin: '0 0 10px',
            fontFamily: "'Cinzel', serif",
            fontSize: 23,
            fontWeight: 800,
            letterSpacing: '0.04em',
            color: '#f0e6d2',
            lineHeight: 1.25,
          }}
        >
          {dilemma.title}
        </h2>

        <p
          style={{
            margin: '0 0 18px',
            fontSize: 14,
            color: '#cbd5e1',
            lineHeight: 1.65,
          }}
        >
          {dilemma.description}
        </p>

        {/* Optional Attached Player Preview */}
        {previewPlayer && (
          <div style={{ marginBottom: 20 }}>
            {previewLabel && (
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#c8aa6e',
                  marginBottom: 7,
                }}
              >
                {previewLabel}
              </div>
            )}
            <PlayerCard player={previewPlayer} delta={previewPlayer.dynamicDelta} />
          </div>
        )}

        {/* Decision Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: 14,
          }}
        >
          {[
            {
              key: 'A' as const,
              choice: dilemma.choiceA,
              cost: costA,
              canAfford: canAffordA,
              accent: '#c8aa6e',
              accentBg: 'rgba(200, 170, 110, 0.14)',
              accentBorder: 'rgba(200, 170, 110, 0.58)',
            },
            {
              key: 'B' as const,
              choice: dilemma.choiceB,
              cost: costB,
              canAfford: canAffordB,
              accent: '#0ac8b9',
              accentBg: 'rgba(10, 200, 185, 0.13)',
              accentBorder: 'rgba(10, 200, 185, 0.55)',
            },
          ].map(({ key, choice, cost, canAfford, accent, accentBg, accentBorder }) => {
            const disabled = busy || !canAfford;
            return (
              <button
                key={key}
                type="button"
                disabled={disabled}
                onClick={() => void handleResolve(key)}
                style={{
                  textAlign: 'left',
                  padding: 16,
                  borderRadius: 11,
                  border: disabled
                    ? '1px solid rgba(148, 163, 184, 0.22)'
                    : `1.5px solid ${accentBorder}`,
                  background: disabled
                    ? 'rgba(10, 18, 32, 0.65)'
                    : `linear-gradient(160deg, ${accentBg} 0%, rgba(6, 13, 24, 0.94) 100%)`,
                  color: '#f0e6d2',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  opacity: disabled ? 0.55 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 10,
                  transition: 'transform 0.14s ease, border-color 0.14s ease',
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 8,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        color: accent,
                      }}
                    >
                      Option {key}
                    </span>

                    {cost > 0 ? (
                      <span
                        style={{
                          fontFamily: "'Bebas Neue', sans-serif",
                          fontSize: 16,
                          letterSpacing: '0.05em',
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: canAfford
                            ? 'rgba(200, 170, 110, 0.18)'
                            : 'rgba(239, 68, 68, 0.18)',
                          border: canAfford
                            ? '1px solid rgba(200, 170, 110, 0.45)'
                            : '1px solid rgba(248, 113, 113, 0.45)',
                          color: canAfford ? '#f5dfa4' : '#fca5a5',
                        }}
                      >
                        -${cost.toFixed(1)}M
                      </span>
                    ) : (
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: 'rgba(16, 185, 129, 0.16)',
                          border: '1px solid rgba(52, 211, 153, 0.35)',
                          color: '#6ee7b7',
                        }}
                      >
                        FREE
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      fontFamily: "'Cinzel', serif",
                      fontSize: 15,
                      fontWeight: 800,
                      color: '#f0e6d2',
                      marginBottom: 6,
                    }}
                  >
                    {choice.label}
                  </div>

                  <div style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.5 }}>
                    {choice.detail}
                  </div>
                </div>

                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    color: !canAfford ? '#fca5a5' : accent,
                    paddingTop: 6,
                    borderTop: '1px solid rgba(148, 163, 184, 0.15)',
                  }}
                >
                  {!canAfford
                    ? `Insufficient Budget ($${myTeam.budget.toFixed(1)}M)`
                    : busy
                      ? 'Resolving...'
                      : `Choose Option ${key} →`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
