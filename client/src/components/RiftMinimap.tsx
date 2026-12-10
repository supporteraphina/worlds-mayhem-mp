import React, { useEffect, useState } from 'react';
import { ROLES, type CompetitorTeam, type ProPlayer, type Role } from '@shared/types';
import { getPlayerPhotoUrl } from '@shared/mediaMap';
import { RoleIcon } from './TeamBadge';
import { getTierInfo } from './PlayerCard';

export interface RiftMinimapProps {
  allyTeam: CompetitorTeam;
  opponentTeam?: CompetitorTeam;
  highlightRole?: Role | null;
  onSlotClick?: (role: Role) => void;
  hideRatings?: boolean;
}

interface Coord {
  x: number;
  y: number;
}

const SINGLE_POSITIONS: Record<Role, Coord> = {
  TOP: { x: 18, y: 18 },
  JGL: { x: 31, y: 41 },
  MID: { x: 50, y: 50 },
  ADC: { x: 64, y: 86 },
  SUP: { x: 86, y: 66 },
};

const MATCH_BLUE_POSITIONS: Record<Role, Coord> = {
  TOP: { x: 14, y: 31 },
  JGL: { x: 28, y: 48 },
  MID: { x: 42, y: 60 },
  ADC: { x: 67, y: 87 },
  SUP: { x: 48, y: 85 },
};

const MATCH_RED_POSITIONS: Record<Role, Coord> = {
  TOP: { x: 30, y: 14 },
  JGL: { x: 70, y: 29 },
  MID: { x: 58, y: 40 },
  ADC: { x: 86, y: 74 },
  SUP: { x: 85, y: 56 },
};

function shortInitials(ign: string): string {
  const clean = ign.replace(/[^A-Za-z0-9]/g, '');
  if (!clean) return 'P';
  const caps = clean.match(/[A-Z]/g);
  if (caps && caps.length >= 2) {
    return (caps[0] + caps[1]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function shortYear(year: number): string {
  return `'${String(year).slice(-2)}`;
}

const MinimapPlayerPhoto: React.FC<{ player: ProPlayer }> = ({ player }) => {
  const photoUrl = getPlayerPhotoUrl(player.id, player.ign);
  const [err, setErr] = useState(false);

  useEffect(() => {
    setErr(false);
  }, [player.id, photoUrl]);

  if (!photoUrl || err) {
    return <span className="wm-rift-node__initials">{shortInitials(player.ign)}</span>;
  }

  return (
    <span
      style={{
        width: '100%',
        height: '100%',
        borderRadius: '50%',
        overflow: 'hidden',
        display: 'block',
      }}
    >
      <img
        src={photoUrl}
        alt={player.ign}
        referrerPolicy="no-referrer"
        onError={() => setErr(true)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'top center',
          borderRadius: '50%',
          display: 'block',
        }}
      />
    </span>
  );
};

export const RiftMinimap: React.FC<RiftMinimapProps> = ({
  allyTeam,
  opponentTeam,
  highlightRole = null,
  onSlotClick,
  hideRatings = false,
}) => {
  const isMatchMode = Boolean(opponentTeam);

  const renderNode = (
    role: Role,
    player: ProPlayer | undefined,
    coord: Coord,
    side: 'ally' | 'opponent'
  ) => {
    const isHighlighted = highlightRole === role;
    const interactive = Boolean(onSlotClick) && !isMatchMode;
    const tier = player ? getTierInfo(player.rating) : null;

    return (
      <div
        key={`${side}-${role}`}
        className={[
          'wm-rift-node',
          `wm-rift-node--${side}`,
          player ? 'wm-rift-node--filled' : 'wm-rift-node--empty',
          isMatchMode ? 'wm-rift-node--match' : '',
          isHighlighted ? 'wm-rift-node--highlight' : '',
          interactive ? 'wm-rift-node--clickable' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{
          left: `${coord.x}%`,
          top: `${coord.y}%`,
        }}
        onClick={interactive ? () => onSlotClick?.(role) : undefined}
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined}
        onKeyDown={
          interactive
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSlotClick?.(role);
                }
              }
            : undefined
        }
        title={
          player
            ? hideRatings
              ? `${role}: ${player.ign} (${player.year} ${player.teamShort}) — ${tier?.label ?? ''} Tier`
              : `${role}: ${player.ign} (${player.year} ${player.teamShort}) — ${player.rating} OVR`
            : `${role} — Empty Slot`
        }
      >
        <div
          className="wm-rift-node__circle"
          style={
            player
              ? {
                  background: `radial-gradient(circle at 30% 25%, ${player.primaryColor}, #071020 85%)`,
                }
              : undefined
          }
        >
          {player ? (
            <MinimapPlayerPhoto player={player} />
          ) : (
            <RoleIcon role={role} size={isMatchMode ? 13 : 17} />
          )}

          {player && tier && (
            <span
              className="wm-rift-node__ovr"
              style={{
                color: tier.color,
                borderColor: tier.border,
              }}
            >
              {hideRatings ? tier.shortLabel : player.rating}
            </span>
          )}
        </div>

        <div className="wm-rift-node__pill">
          {player ? (
            <>
              <span className="wm-rift-node__ign">{player.ign}</span>
              {!isMatchMode && (
                <span className="wm-rift-node__yr">{shortYear(player.year)}</span>
              )}
            </>
          ) : (
            <span className="wm-rift-node__empty-label">{role}</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={`wm-rift-map ${isMatchMode ? 'wm-rift-map--match' : ''}`}>
      {/* Stylized Hextech Summoner's Rift SVG */}
      <svg
        viewBox="0 0 400 400"
        className="wm-rift-map__svg"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Summoner's Rift tactical minimap"
      >
        <defs>
          <radialGradient id="riftBgGrad" cx="50%" cy="50%" r="72%">
            <stop offset="0%" stopColor="#0d1b2f" />
            <stop offset="100%" stopColor="#050a14" />
          </radialGradient>
          <linearGradient id="riverGrad" x1="15%" y1="15%" x2="85%" y2="85%">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.22" />
          </linearGradient>
          <radialGradient id="blueBaseGlow" cx="12%" cy="88%" r="28%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="redBaseGlow" cx="88%" cy="12%" r="28%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="baronGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="dragonGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Base terrain */}
        <rect x="0" y="0" width="400" height="400" fill="url(#riftBgGrad)" />

        {/* Subtle Hextech tactical grid */}
        <g stroke="rgba(200, 170, 110, 0.06)" strokeWidth="1">
          <line x1="80" y1="0" x2="80" y2="400" />
          <line x1="160" y1="0" x2="160" y2="400" />
          <line x1="240" y1="0" x2="240" y2="400" />
          <line x1="320" y1="0" x2="320" y2="400" />
          <line x1="0" y1="80" x2="400" y2="80" />
          <line x1="0" y1="160" x2="400" y2="160" />
          <line x1="0" y1="240" x2="400" y2="240" />
          <line x1="0" y1="320" x2="400" y2="320" />
        </g>

        {/* Jungle landmass islands */}
        <g fill="#0c1b2c" stroke="rgba(56, 189, 248, 0.14)" strokeWidth="1.2">
          {/* Top-left blue jungle */}
          <path d="M58 102 C66 84, 112 78, 152 106 L194 166 C168 192, 128 216, 84 242 C62 212, 52 146, 58 102 Z" />
          {/* Bottom-left blue jungle */}
          <path d="M126 276 C168 250, 206 232, 232 206 L292 254 C308 296, 294 332, 250 342 C196 346, 152 328, 126 276 Z" />
          {/* Top-right red jungle */}
          <path d="M108 58 C158 50, 218 58, 272 124 C236 150, 198 172, 168 196 L108 144 C92 108, 92 74, 108 58 Z" />
          {/* Bottom-right red jungle */}
          <path d="M206 232 C238 206, 276 184, 316 158 C342 194, 348 256, 338 298 C318 318, 286 318, 248 292 L206 232 Z" />
        </g>

        {/* Subtle jungle brush accents */}
        <g fill="rgba(16, 185, 129, 0.12)" stroke="rgba(16, 185, 129, 0.22)" strokeWidth="1">
          <ellipse cx="118" cy="146" rx="22" ry="12" transform="rotate(-24 118 146)" />
          <ellipse cx="192" cy="296" rx="24" ry="12" transform="rotate(-18 192 296)" />
          <ellipse cx="206" cy="102" rx="24" ry="12" transform="rotate(-20 206 102)" />
          <ellipse cx="288" cy="248" rx="22" ry="12" transform="rotate(-26 288 248)" />
        </g>

        {/* Diagonal River (top-left to bottom-right) */}
        <path
          d="M52 54 C112 108, 156 158, 200 200 C244 242, 288 292, 348 346"
          stroke="url(#riverGrad)"
          strokeWidth="34"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M66 68 C122 118, 164 166, 200 200 C236 234, 278 282, 334 332"
          stroke="rgba(56, 189, 248, 0.28)"
          strokeWidth="2"
          strokeDasharray="6 8"
          fill="none"
        />

        {/* Lanes: Top, Bot, Mid */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Outer lane carved track */}
          <path
            d="M42 326 L42 62 Q42 42 62 42 L326 42"
            stroke="#152740"
            strokeWidth="26"
          />
          <path
            d="M74 358 L338 358 Q358 358 358 338 L358 74"
            stroke="#152740"
            strokeWidth="26"
          />
          <path d="M68 332 L332 68" stroke="#152740" strokeWidth="24" />

          {/* Subtle lane trim lines */}
          <path
            d="M42 326 L42 62 Q42 42 62 42 L326 42"
            stroke="rgba(200, 170, 110, 0.22)"
            strokeWidth="1.4"
          />
          <path
            d="M74 358 L338 358 Q358 358 358 338 L358 74"
            stroke="rgba(200, 170, 110, 0.22)"
            strokeWidth="1.4"
          />
          <path
            d="M68 332 L332 68"
            stroke="rgba(200, 170, 110, 0.2)"
            strokeWidth="1.4"
          />
        </g>

        {/* Baron Nashor Pit (upper-left river alcove) */}
        <g transform="translate(132, 116)">
          <circle cx="0" cy="0" r="20" fill="url(#baronGlow)" />
          <circle
            cx="0"
            cy="0"
            r="10"
            fill="#140d24"
            stroke="rgba(192, 132, 252, 0.65)"
            strokeWidth="1.4"
          />
          <path d="M-4 2 L0 -5 L4 2 L0 5 Z" fill="#c084fc" />
        </g>

        {/* Elemental Dragon Pit (lower-right river alcove) */}
        <g transform="translate(268, 284)">
          <circle cx="0" cy="0" r="20" fill="url(#dragonGlow)" />
          <circle
            cx="0"
            cy="0"
            r="10"
            fill="#221409"
            stroke="rgba(245, 158, 11, 0.7)"
            strokeWidth="1.4"
          />
          <path d="M-4.5 1 L0 -5 L4.5 1 L2 4.5 L-2 4.5 Z" fill="#f59e0b" />
        </g>

        {/* Blue Nexus Corner (Bottom-Left) */}
        <rect x="0" y="280" width="120" height="120" fill="url(#blueBaseGlow)" />
        <path
          d="M12 388 L12 316 Q56 322 84 388 Z"
          fill="rgba(56, 189, 248, 0.14)"
          stroke="rgba(56, 189, 248, 0.48)"
          strokeWidth="1.5"
        />
        <polygon
          points="36,348 48,360 36,372 24,360"
          fill="#38bdf8"
          stroke="#e0f2fe"
          strokeWidth="1.5"
        />

        {/* Red Nexus Corner (Top-Right) */}
        <rect x="280" y="0" width="120" height="120" fill="url(#redBaseGlow)" />
        <path
          d="M388 12 L388 84 Q344 78 316 12 Z"
          fill="rgba(239, 68, 68, 0.14)"
          stroke="rgba(239, 68, 68, 0.48)"
          strokeWidth="1.5"
        />
        <polygon
          points="364,28 376,40 364,52 352,40"
          fill="#ef4444"
          stroke="#fee2e2"
          strokeWidth="1.5"
        />

        {/* Outer brass map frame */}
        <rect
          x="2"
          y="2"
          width="396"
          height="396"
          rx="10"
          fill="none"
          stroke="rgba(200, 170, 110, 0.42)"
          strokeWidth="2"
        />
      </svg>

      {/* Corner side tags in match mode */}
      {isMatchMode && opponentTeam && (
        <>
          <div className="wm-rift-corner-tag wm-rift-corner-tag--blue">
            <span className="wm-rift-corner-dot wm-rift-corner-dot--blue" />
            <span>{allyTeam.tag}</span>
          </div>
          <div className="wm-rift-corner-tag wm-rift-corner-tag--red">
            <span>{opponentTeam.tag}</span>
            <span className="wm-rift-corner-dot wm-rift-corner-dot--red" />
          </div>
        </>
      )}

      {/* Player nodes */}
      {!isMatchMode &&
        ROLES.map((role) =>
          renderNode(role, allyTeam.roster[role], SINGLE_POSITIONS[role], 'ally')
        )}

      {isMatchMode && opponentTeam && (
        <>
          {ROLES.map((role) =>
            renderNode(role, allyTeam.roster[role], MATCH_BLUE_POSITIONS[role], 'ally')
          )}
          {ROLES.map((role) =>
            renderNode(
              role,
              opponentTeam.roster[role],
              MATCH_RED_POSITIONS[role],
              'opponent'
            )
          )}
        </>
      )}
    </div>
  );
};
