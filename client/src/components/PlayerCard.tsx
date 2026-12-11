import React, { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import type { ProPlayer } from '@shared/types';
import { getPlayerPhotoUrl, getTeamLogoUrl } from '@shared/mediaMap';
import { PLAYER_TRAITS } from '@shared/realism';
import { RoleIcon } from './TeamBadge';

export interface TierInfo {
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  border: string;
}

export function getTierInfo(rating: number): TierInfo {
  if (rating >= 95) {
    return {
      label: 'Challenger',
      shortLabel: 'CH',
      color: '#f5d07a',
      bg: 'rgba(200, 170, 110, 0.18)',
      border: 'rgba(245, 208, 122, 0.65)',
    };
  }
  if (rating >= 90) {
    return {
      label: 'Grandmaster',
      shortLabel: 'GM',
      color: '#f87171',
      bg: 'rgba(239, 68, 68, 0.16)',
      border: 'rgba(248, 113, 113, 0.6)',
    };
  }
  if (rating >= 85) {
    return {
      label: 'Master',
      shortLabel: 'M',
      color: '#c084fc',
      bg: 'rgba(168, 85, 247, 0.16)',
      border: 'rgba(192, 132, 252, 0.55)',
    };
  }
  if (rating >= 80) {
    return {
      label: 'Diamond',
      shortLabel: 'D',
      color: '#38bdf8',
      bg: 'rgba(56, 189, 248, 0.16)',
      border: 'rgba(56, 189, 248, 0.55)',
    };
  }
  if (rating >= 75) {
    return {
      label: 'Emerald',
      shortLabel: 'E',
      color: '#34d399',
      bg: 'rgba(16, 185, 129, 0.15)',
      border: 'rgba(52, 211, 153, 0.5)',
    };
  }
  return {
    label: 'Silver',
    shortLabel: 'S',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.14)',
    border: 'rgba(148, 163, 184, 0.45)',
  };
}

function getInitials(ign: string): string {
  const cleaned = ign.replace(/[^A-Za-z0-9 ]/g, '').trim();
  if (!cleaned) return 'PRO';
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  // Check camelCase capitals like "TheShy", "JackeyLove", "CoreJJ"
  const caps = cleaned.match(/[A-Z]/g);
  if (caps && caps.length >= 2) {
    return (caps[0] + caps[1]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export interface PlayerCardProps {
  player: ProPlayer;
  compact?: boolean;
  selected?: boolean;
  disabled?: boolean;
  hideRating?: boolean;
  delta?: number;
  subtitle?: string;
  onClick?: () => void;
}

export const PlayerCard: React.FC<PlayerCardProps> = ({
  player,
  compact = false,
  selected = false,
  disabled = false,
  hideRating = false,
  delta,
  subtitle,
  onClick,
}) => {
  const tier = getTierInfo(player.rating);
  const initials = getInitials(player.ign);
  const interactive = Boolean(onClick) && !disabled;

  const photoUrl = getPlayerPhotoUrl(player.id, player.ign);
  const teamLogoUrl = getTeamLogoUrl(player.teamName, player.teamShort);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [player.id, photoUrl]);

  useEffect(() => {
    setLogoFailed(false);
  }, [player.id, teamLogoUrl]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick?.();
    }
  };

  return (
    <div
      className={[
        'wm-player-card',
        compact ? 'wm-player-card--compact' : '',
        selected ? 'wm-player-card--selected' : '',
        disabled ? 'wm-player-card--disabled' : '',
        interactive ? 'wm-player-card--interactive' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        borderColor: selected ? '#38bdf8' : tier.border,
        boxShadow: selected
          ? '0 0 0 1px rgba(56, 189, 248, 0.55), 0 0 22px rgba(56, 189, 248, 0.25)'
          : undefined,
      }}
      onClick={interactive ? onClick : undefined}
      onKeyDown={handleKeyDown}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-disabled={disabled || undefined}
      aria-pressed={interactive ? selected : undefined}
    >
      {/* Left accent stripe in historical team color */}
      <span
        className="wm-player-card__stripe"
        style={{
          background: `linear-gradient(180deg, ${player.accentColor}, ${player.primaryColor})`,
        }}
      />

      {/* Avatar crest */}
      <div
        className="wm-player-card__avatar"
        style={{
          borderColor: tier.color,
          background: `radial-gradient(circle at 30% 25%, ${player.primaryColor}, #070e1d 82%)`,
          boxShadow: `0 0 14px ${tier.bg}`,
        }}
      >
        {photoUrl && !photoFailed ? (
          <img
            src={photoUrl}
            referrerPolicy="no-referrer"
            alt={player.ign}
            onError={() => setPhotoFailed(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'top center',
              borderRadius: '50%',
              display: 'block',
            }}
          />
        ) : (
          <span className="wm-player-card__initials">{initials}</span>
        )}
        <span
          className="wm-player-card__role-pip"
          title={player.role}
        >
          <RoleIcon role={player.role} size={compact ? 11 : 12} />
        </span>
      </div>

      {/* Main identity */}
      <div className="wm-player-card__info">
        <div className="wm-player-card__top-row">
          <span className="wm-player-card__ign">{player.ign}</span>
          <span className="wm-player-card__role-tag">
            <RoleIcon role={player.role} size={12} />
            {player.role}
          </span>
        </div>

        <div className="wm-player-card__meta" style={{ flexWrap: 'wrap' }}>
          <span className="wm-player-card__history-pill">
            {teamLogoUrl && !logoFailed ? (
              <img
                src={teamLogoUrl}
                alt={player.teamShort}
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                style={{
                  width: 14,
                  height: 14,
                  objectFit: 'contain',
                  flexShrink: 0,
                  display: 'block',
                }}
              />
            ) : (
              <span
                className="wm-player-card__team-dot"
                style={{ backgroundColor: player.accentColor }}
              />
            )}
            <span>
              {player.year} · {player.teamShort}
            </span>
          </span>

          {typeof player.age === 'number' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1px 6px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: '#cbd5e1',
                background: 'rgba(148, 163, 184, 0.14)',
                border: '1px solid rgba(148, 163, 184, 0.35)',
                whiteSpace: 'nowrap',
              }}
              title={
                player.nationality
                  ? `Age ${player.age} (${player.nationality})`
                  : `Age ${player.age}`
              }
            >
              {player.nationality ? `${player.age}y ${player.nationality}` : `${player.age}y`}
            </span>
          )}

          {typeof player.potential === 'number' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1px 6px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: player.potential >= 90 ? '#34d399' : '#cbd5e1',
                background:
                  player.potential >= 90
                    ? 'rgba(16, 185, 129, 0.16)'
                    : 'rgba(148, 163, 184, 0.14)',
                border:
                  player.potential >= 90
                    ? '1px solid rgba(52, 211, 153, 0.5)'
                    : '1px solid rgba(148, 163, 184, 0.35)',
                whiteSpace: 'nowrap',
              }}
              title={`Potential ceiling: ${player.potential} OVR`}
            >
              POT {player.potential}
            </span>
          )}

          {player.trait && PLAYER_TRAITS[player.trait] && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1px 6px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: '0.04em',
                color: PLAYER_TRAITS[player.trait].color,
                background: PLAYER_TRAITS[player.trait].bg,
                border: `1px solid ${PLAYER_TRAITS[player.trait].color}55`,
                whiteSpace: 'nowrap',
              }}
              title={`${PLAYER_TRAITS[player.trait].label}: ${PLAYER_TRAITS[player.trait].description}`}
            >
              {PLAYER_TRAITS[player.trait].emoji} {PLAYER_TRAITS[player.trait].shortLabel}
            </span>
          )}

          {player.retiringSoon && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1px 6px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: '0.04em',
                color: '#fde68a',
                background: 'rgba(245, 158, 11, 0.18)',
                border: '1px solid rgba(251, 191, 36, 0.5)',
                whiteSpace: 'nowrap',
              }}
              title="Final Dance: This veteran is on Retirement Watch and may retire after this season."
            >
              🕯️ Final Dance
            </span>
          )}

          {typeof player.contractYearsLeft === 'number' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1px 6px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: '0.06em',
                whiteSpace: 'nowrap',
                color:
                  player.contractYearsLeft >= 2
                    ? '#5eead4'
                    : player.contractYearsLeft === 1
                      ? '#f5dfa4'
                      : '#fca5a5',
                background:
                  player.contractYearsLeft >= 2
                    ? 'rgba(10, 200, 185, 0.16)'
                    : player.contractYearsLeft === 1
                      ? 'rgba(200, 170, 110, 0.16)'
                      : 'rgba(239, 68, 68, 0.2)',
                border:
                  player.contractYearsLeft >= 2
                    ? '1px solid rgba(10, 200, 185, 0.5)'
                    : player.contractYearsLeft === 1
                      ? '1px solid rgba(200, 170, 110, 0.45)'
                      : '1px solid rgba(248, 113, 113, 0.6)',
              }}
              title={
                player.contractYearsLeft >= 2
                  ? `Locked for ${player.contractYearsLeft} seasons`
                  : player.contractYearsLeft === 1
                    ? 'Expires after this season — can be stolen in Offseason Free Agency'
                    : 'Expiring free agent'
              }
            >
              {player.contractYearsLeft >= 2
                ? `📄 ${player.contractYearsLeft}Y`
                : player.contractYearsLeft === 1
                  ? '📄 1Y'
                  : '⏰ EXPIRING'}
            </span>
          )}

          {player.benchTrait === 'CLUTCH_SUB' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1px 6px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: '#f5dfa4',
                background: 'rgba(200, 170, 110, 0.18)',
                border: '1px solid rgba(200, 170, 110, 0.55)',
                whiteSpace: 'nowrap',
              }}
              title="6th Man Clutch Sub: +2.5 OVR impact when subbed into a series"
            >
              6TH MAN +2.5
            </span>
          )}

          {player.benchTrait === 'META_SPECIALIST' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1px 6px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: '#5eead4',
                background: 'rgba(10, 200, 185, 0.16)',
                border: '1px solid rgba(10, 200, 185, 0.5)',
                whiteSpace: 'nowrap',
              }}
              title="Meta Specialist: +3 OVR when patch meta favors this role"
            >
              META SPEC +3
            </span>
          )}

          {(player.benchTrait === 'PRODIGY' || player.isProspect) && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1px 6px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: '#34d399',
                background: 'rgba(16, 185, 129, 0.16)',
                border: '1px solid rgba(52, 211, 153, 0.5)',
                whiteSpace: 'nowrap',
              }}
              title="Prodigy with accelerated +3 to +4 OVR annual growth"
            >
              PRODIGY
            </span>
          )}

          {player.fatigued && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1px 6px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: '#fca5a5',
                background: 'rgba(239, 68, 68, 0.2)',
                border: '1px solid rgba(248, 113, 113, 0.58)',
                whiteSpace: 'nowrap',
              }}
              title="Fatigued (-2 OVR) — swap to bench to recover"
            >
              FATIGUED -2
            </span>
          )}

          {player.freshSubBoost && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1px 6px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: '#34d399',
                background: 'rgba(16, 185, 129, 0.18)',
                border: '1px solid rgba(52, 211, 153, 0.52)',
                whiteSpace: 'nowrap',
              }}
              title="Fresh Sub boost (+2 OVR) active after coming off the bench"
            >
              FRESH SUB +2
            </span>
          )}

          {player.wantsTrade && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '1px 6px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: '#fbbf24',
                background: 'rgba(245, 158, 11, 0.18)',
                border: '1px solid rgba(245, 158, 11, 0.55)',
                whiteSpace: 'nowrap',
              }}
              title="This player is unhappy and wants a trade"
            >
              ⚠️ WANTS OUT
            </span>
          )}

          {!compact && player.accolade && (
            <span className="wm-player-card__accolade" title={player.accolade}>
              <Award size={11} />
              <span>{player.accolade}</span>
            </span>
          )}
        </div>

        {subtitle && <div className="wm-player-card__subtitle">{subtitle}</div>}
      </div>

      {/* Right OVR / Tier + Delta column */}
      <div className="wm-player-card__right">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {!hideRating && player.dynamicDelta !== undefined && player.dynamicDelta !== 0 && (
            <span
              title={`Dynamic rating change: ${player.dynamicDelta > 0 ? `+${player.dynamicDelta}` : player.dynamicDelta} OVR`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '2px 5px',
                borderRadius: 999,
                fontSize: 10,
                fontWeight: 800,
                lineHeight: 1.1,
                whiteSpace: 'nowrap',
                color: player.dynamicDelta > 0 ? '#4ade80' : '#f87171',
                background:
                  player.dynamicDelta > 0
                    ? 'rgba(74, 222, 128, 0.15)'
                    : 'rgba(248, 113, 113, 0.15)',
                border:
                  player.dynamicDelta > 0
                    ? '1px solid rgba(74, 222, 128, 0.45)'
                    : '1px solid rgba(248, 113, 113, 0.45)',
              }}
            >
              {player.dynamicDelta > 0 ? `▲+${player.dynamicDelta}` : `▼${player.dynamicDelta}`}
            </span>
          )}

          <div
            className="wm-player-card__ovr"
            style={{
              color: tier.color,
              background: tier.bg,
              borderColor: tier.border,
            }}
            title={hideRating ? `${tier.label} Tier` : `${tier.label} (${player.rating} OVR)`}
          >
            <span className="wm-player-card__ovr-val">
              {hideRating ? tier.shortLabel : player.rating}
            </span>
            {!compact && (
              <span className="wm-player-card__ovr-label">{hideRating ? 'TIER' : 'OVR'}</span>
            )}
          </div>
        </div>

        {!hideRating && typeof delta === 'number' && delta !== 0 && (
          <span
            className={`wm-player-card__delta ${
              delta > 0 ? 'wm-player-card__delta--pos' : 'wm-player-card__delta--neg'
            }`}
          >
            {delta > 0 ? `+${delta}` : delta} OVR
          </span>
        )}
      </div>
    </div>
  );
};
