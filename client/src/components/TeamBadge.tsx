import React, { useEffect, useId, useState } from 'react';
import type { LogoIconId, Role, TeamLogo } from '@shared/types';
import { getTeamLogoUrl } from '@shared/mediaMap';

export interface RoleIconProps {
  role: Role;
  size?: number;
  className?: string;
}

export const RoleIcon: React.FC<RoleIconProps> = ({
  role,
  size = 16,
  className = '',
}) => {
  const baseColor = '#C89B3C';
  const mutedColor = 'rgba(200, 155, 60, 0.32)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`wm-role-icon ${className}`.trim()}
      aria-label={role}
    >
      {role === 'TOP' && (
        <>
          <path d="M3 3H19L15.5 6.5H6.5V15.5L3 19V3Z" fill={baseColor} />
          <path d="M21 21H7.5L10.5 18H18V10.5L21 7.5V21Z" fill={mutedColor} />
          <rect x="10" y="10" width="4" height="4" fill={mutedColor} />
        </>
      )}

      {role === 'JGL' && (
        <>
          <path
            d="M12 2.5C13.8 6.4 14.5 9.8 12 16.5C9.5 9.8 10.2 6.4 12 2.5Z"
            fill={baseColor}
          />
          <path
            d="M4 6.5C7.6 8.2 9.8 11.4 10.4 17.5C6.8 14.8 4.8 11.2 4 6.5Z"
            fill={baseColor}
          />
          <path
            d="M20 6.5C16.4 8.2 14.2 11.4 13.6 17.5C17.2 14.8 19.2 11.2 20 6.5Z"
            fill={baseColor}
          />
          <path d="M9.5 18.5H14.5L12 21.5L9.5 18.5Z" fill={baseColor} />
        </>
      )}

      {role === 'MID' && (
        <>
          <path d="M3 17.5L17.5 3H21V6.5L6.5 21H3V17.5Z" fill={baseColor} />
          <path d="M3 3H12.5L9.5 6H6V9.5L3 12.5V3Z" fill={mutedColor} />
          <path d="M21 21H11.5L14.5 18H18V14.5L21 11.5V21Z" fill={mutedColor} />
        </>
      )}

      {role === 'ADC' && (
        <>
          <path d="M21 21H5L8.5 17.5H17.5V8.5L21 5V21Z" fill={baseColor} />
          <path d="M3 3H16.5L13.5 6H6V13.5L3 16.5V3Z" fill={mutedColor} />
          <rect x="10" y="10" width="4" height="4" fill={mutedColor} />
        </>
      )}

      {role === 'SUP' && (
        <>
          <path
            d="M2 7.5L8.5 8.5L10.5 12.5L6.5 13L2 7.5Z"
            fill={baseColor}
          />
          <path
            d="M22 7.5L15.5 8.5L13.5 12.5L17.5 13L22 7.5Z"
            fill={baseColor}
          />
          <path
            d="M9.5 5.5L12 3.5L14.5 5.5L12 9.5L9.5 5.5Z"
            fill={baseColor}
          />
          <path
            d="M10.2 12L12 10.5L13.8 12L12 20.5L10.2 12Z"
            fill={baseColor}
          />
        </>
      )}
    </svg>
  );
};

function renderLogoEmblem(icon: LogoIconId, accent: string): React.ReactNode {
  switch (icon) {
    case 'dragon':
      return (
        <g fill={accent}>
          <path d="M32 14L25 22L28 24L20 33L27 32L24 41L32 48L40 41L37 32L44 33L36 24L39 22L32 14Z" />
          <path d="M16 24L23 27L19 35L14 31L16 24Z" opacity="0.88" />
          <path d="M48 24L41 27L45 35L50 31L48 24Z" opacity="0.88" />
          <circle cx="29" cy="28" r="1.6" fill="#050a14" />
          <circle cx="35" cy="28" r="1.6" fill="#050a14" />
        </g>
      );

    case 'phoenix':
      return (
        <g fill={accent}>
          <path d="M32 13L35.5 23L49 19L41 30L47 36L36 37L32 49L28 37L17 36L23 30L15 19L28.5 23L32 13Z" />
          <path d="M32 23L35 31L32 38L29 31L32 23Z" fill="#050a14" opacity="0.45" />
        </g>
      );

    case 'crown':
      return (
        <g fill={accent}>
          <path d="M16 40L18 22L26 30L32 17L38 30L46 22L48 40H16Z" />
          <rect x="17" y="42" width="30" height="4.5" rx="1.5" />
          <circle cx="32" cy="34" r="2.4" fill="#050a14" opacity="0.55" />
        </g>
      );

    case 'wolf':
      return (
        <g fill={accent}>
          <path d="M21 15L27 23H37L43 15L45 29L41 39L32 48L23 39L19 29L21 15Z" />
          <polygon points="24,29 29,31 26,33" fill="#050a14" />
          <polygon points="40,29 35,31 38,33" fill="#050a14" />
          <polygon points="29,39 35,39 32,43" fill="#050a14" opacity="0.7" />
        </g>
      );

    case 'lion':
      return (
        <g fill={accent}>
          <path d="M32 13L38 17L45 16L45 23L50 28L46 34L47 41L40 43L32 49L24 43L17 41L18 34L14 28L19 23L19 16L26 17L32 13Z" />
          <path d="M24 26L32 22L40 26L38 38L32 42L26 38L24 26Z" fill="#050a14" opacity="0.35" />
          <circle cx="28" cy="30" r="1.8" fill="#050a14" />
          <circle cx="36" cy="30" r="1.8" fill="#050a14" />
          <polygon points="30,35 34,35 32,38" fill="#050a14" />
        </g>
      );

    case 'blade':
      return (
        <g fill={accent}>
          <path d="M32 11L36.5 22L35 37H29L27.5 22L32 11Z" />
          <path d="M20 35L32 39L44 35L42 40L32 42.5L22 40L20 35Z" />
          <rect x="29.8" y="41" width="4.4" height="8" rx="1.2" />
          <rect x="31.2" y="17" width="1.6" height="17" fill="#050a14" opacity="0.45" />
        </g>
      );

    case 'shield':
      return (
        <g fill={accent}>
          <path d="M32 14L46 19.5V31.5C46 39.5 39.5 45.5 32 49C24.5 45.5 18 39.5 18 31.5V19.5L32 14Z" />
          <path
            d="M32 19L41 22.5V31C41 36.6 36.8 41 32 43.8C27.2 41 23 36.6 23 31V22.5L32 19Z"
            fill="#050a14"
            opacity="0.4"
          />
          <path d="M32 22V41M24 29H40" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
        </g>
      );

    case 'viper':
      return (
        <g fill={accent}>
          <path d="M32 14C23 14 19 20 20 28C21 35 28 38 32 46C36 38 43 35 44 28C45 20 41 14 32 14Z" />
          <path d="M24 25L30 28L25 30L24 25Z" fill="#050a14" />
          <path d="M40 25L34 28L39 30L40 25Z" fill="#050a14" />
          <path d="M28 38L29.5 44L31 39H33L34.5 44L36 38" stroke="#050a14" strokeWidth="1.8" fill="none" />
          <path d="M32 45V50M32 48L29.5 51M32 48L34.5 51" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </g>
      );

    case 'raven':
      return (
        <g fill={accent}>
          <path d="M14 23L27 25L32 16L37 25L50 23L41 33L45 41L35 38L32 47L29 38L19 41L23 33L14 23Z" />
          <path d="M30 28L32 34L34 28H30Z" fill="#050a14" opacity="0.65" />
        </g>
      );

    case 'titan':
      return (
        <g fill={accent}>
          <path d="M20 18L32 13L44 18L46 34L38 46H26L18 34L20 18Z" />
          <path d="M23 27H41L39 32H25L23 27Z" fill="#050a14" />
          <rect x="29" y="36" width="6" height="6" fill="#050a14" opacity="0.55" />
          <path d="M25 29.5H39" stroke={accent} strokeWidth="1.6" />
        </g>
      );

    case 'star':
      return (
        <g fill={accent}>
          <path d="M32 11L36.5 25.5L51 30L36.5 34.5L32 49L27.5 34.5L13 30L27.5 25.5L32 11Z" />
          <circle cx="32" cy="30" r="3.8" fill="#050a14" opacity="0.45" />
        </g>
      );

    case 'lightning':
      return (
        <g fill={accent}>
          <path d="M36 12L19 33H31L27 50L45 27H33L36 12Z" />
        </g>
      );

    case 'skull':
      return (
        <g fill={accent}>
          <path d="M32 14C23 14 18 20.5 18 28.5C18 34 21 37.5 24 39.5V45H40V39.5C43 37.5 46 34 46 28.5C46 20.5 41 14 32 14Z" />
          <circle cx="26.5" cy="29" r="3.4" fill="#050a14" />
          <circle cx="37.5" cy="29" r="3.4" fill="#050a14" />
          <polygon points="32,33 29.8,37 34.2,37" fill="#050a14" />
          <rect x="27" y="40.5" width="2" height="4.5" fill="#050a14" />
          <rect x="31" y="40.5" width="2" height="4.5" fill="#050a14" />
          <rect x="35" y="40.5" width="2" height="4.5" fill="#050a14" />
        </g>
      );

    case 'fox':
      return (
        <g fill={accent}>
          <path d="M18 15L28 24H36L46 15L46 30L32 48L18 30V15Z" />
          <path d="M22 30L32 44L42 30L36 33H28L22 30Z" fill="#050a14" opacity="0.28" />
          <polygon points="24,29 29,30.5 26,32.5" fill="#050a14" />
          <polygon points="40,29 35,30.5 38,32.5" fill="#050a14" />
          <circle cx="32" cy="40" r="2.2" fill="#050a14" />
        </g>
      );

    case 'bear':
      return (
        <g fill={accent}>
          <circle cx="21" cy="20" r="4.8" />
          <circle cx="43" cy="20" r="4.8" />
          <path d="M20 23C20 17.5 25.5 15 32 15C38.5 15 44 17.5 44 23L46 34L39 45H25L18 34L20 23Z" />
          <circle cx="26.5" cy="28" r="2" fill="#050a14" />
          <circle cx="37.5" cy="28" r="2" fill="#050a14" />
          <ellipse cx="32" cy="36.5" rx="6.2" ry="4.8" fill="#050a14" opacity="0.32" />
          <polygon points="29,34 35,34 32,37.5" fill="#050a14" />
        </g>
      );

    case 'trident':
      return (
        <g fill={accent}>
          <path d="M32 11L35.5 19H33.5V49H30.5V19H28.5L32 11Z" />
          <path d="M20 15L23.5 22H21.5V29C21.5 31.8 24 34 27 34H37C40 34 42.5 31.8 42.5 29V22H40.5L44 15L46.5 22H45V29.5C45 34.2 41.2 37.5 36.5 37.5H27.5C22.8 37.5 19 34.2 19 29.5V22H17.5L20 15Z" />
        </g>
      );

    default:
      return <circle cx="32" cy="32" r="10" fill={accent} />;
  }
}

export interface TeamBadgeProps {
  logo: TeamLogo;
  tag: string;
  teamName?: string;
  useOfficialLogo?: boolean;
  size?: number;
  className?: string;
}

export const TeamBadge: React.FC<TeamBadgeProps> = ({
  logo,
  tag,
  teamName,
  useOfficialLogo = false,
  size = 44,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const [customImgFailed, setCustomImgFailed] = useState(false);
  const [customImgLoaded, setCustomImgLoaded] = useState(false);
  const [officialImgFailed, setOfficialImgFailed] = useState(false);
  const [officialImgLoaded, setOfficialImgLoaded] = useState(false);

  const customUrl = logo.customUrl?.trim() || undefined;
  const officialLogoUrl = useOfficialLogo
    ? getTeamLogoUrl(teamName || tag, tag)
    : undefined;

  useEffect(() => {
    setCustomImgFailed(false);
    setCustomImgLoaded(false);
  }, [customUrl]);

  useEffect(() => {
    setOfficialImgFailed(false);
    setOfficialImgLoaded(false);
  }, [officialLogoUrl]);

  const useCustomImg = Boolean(customUrl && !customImgFailed);
  const useOfficialImg = Boolean(!useCustomImg && officialLogoUrl && !officialImgFailed);
  const monogram = (tag || teamName || '?').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 3) || '?';
  const monogramFontSize = Math.max(9, Math.round(size * (monogram.length <= 2 ? 0.38 : 0.31)));
  const gradId = `tb-bg-${uid}`;
  const sheenId = `tb-sheen-${uid}`;
  const clipId = `tb-clip-${uid}`;

  if (useCustomImg) {
    return (
      <div
        className={`wm-team-badge wm-team-badge-img ${className}`.trim()}
        style={{
          position: 'relative',
          width: size,
          height: size,
          borderColor: logo.accentColor || '#28374E',
          background: logo.primaryColor || '#182232',
        }}
        title={teamName || tag}
      >
        {!customImgLoaded && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: "'Barlow Condensed', system-ui, sans-serif",
              fontWeight: 700,
              fontSize: monogramFontSize,
              letterSpacing: '0.03em',
              color: '#F1F5FA',
              opacity: 0.85,
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          >
            {monogram}
          </span>
        )}
        <img
          src={customUrl}
          alt={teamName || tag}
          referrerPolicy="no-referrer"
          onLoad={() => setCustomImgLoaded(true)}
          onError={() => setCustomImgFailed(true)}
          style={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            opacity: customImgLoaded ? 1 : 0,
            transition: 'opacity 0.16s ease',
          }}
        />
      </div>
    );
  }

  if (useOfficialImg) {
    const pad = Math.max(3, Math.round(size * 0.11));
    const radius = Math.max(7, Math.round(size * 0.2));
    return (
      <div
        className={`wm-team-badge wm-team-badge-img ${className}`.trim()}
        style={{
          position: 'relative',
          width: size,
          height: size,
          borderRadius: radius,
          border: `1.5px solid ${logo.accentColor || '#28374E'}`,
          background: `radial-gradient(circle at 30% 25%, ${logo.primaryColor || '#182232'}, #0B1018 85%)`,
          padding: pad,
          boxSizing: 'border-box',
          boxShadow:
            '0 4px 12px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        }}
        title={teamName || tag}
      >
        {!officialImgLoaded && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: "'Barlow Condensed', system-ui, sans-serif",
              fontWeight: 700,
              fontSize: monogramFontSize,
              letterSpacing: '0.03em',
              color: logo.accentColor || '#F1F5FA',
              opacity: 0.88,
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          >
            {monogram}
          </span>
        )}
        <img
          src={officialLogoUrl}
          alt={teamName || tag}
          referrerPolicy="no-referrer"
          onLoad={() => setOfficialImgLoaded(true)}
          onError={() => setOfficialImgFailed(true)}
          style={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
            opacity: officialImgLoaded ? 1 : 0,
            transition: 'opacity 0.16s ease',
          }}
        />
      </div>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`wm-team-badge ${className}`.trim()}
      role="img"
      aria-label={`${tag} crest`}
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={logo.primaryColor} />
          <stop offset="100%" stopColor="#050a14" />
        </linearGradient>
        <linearGradient id={sheenId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="48%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor={logo.accentColor} stopOpacity="0.16" />
        </linearGradient>
        <clipPath id={clipId}>
          <path d="M32 4L56 13.5V32.5C56 46 45.8 55.2 32 60C18.2 55.2 8 46 8 32.5V13.5L32 4Z" />
        </clipPath>
      </defs>

      {/* Outer shield frame */}
      <path
        d="M32 3L57 12.8V32.6C57 46.8 46.2 56.2 32 61C17.8 56.2 7 46.8 7 32.6V12.8L32 3Z"
        fill={`url(#${gradId})`}
        stroke={logo.accentColor}
        strokeWidth="2.4"
      />

      {/* Subtle top-left sheen */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="64" height="64" fill={`url(#${sheenId})`} />
        <path d="M4 10L60 32V4H4V10Z" fill="#ffffff" opacity="0.06" />
      </g>

      {/* Inner beveled Hextech border */}
      <path
        d="M32 7.2L52.6 15.4V32.2C52.6 43.8 43.8 51.8 32 56.2C20.2 51.8 11.4 43.8 11.4 32.2V15.4L32 7.2Z"
        fill="none"
        stroke={logo.accentColor}
        strokeOpacity="0.38"
        strokeWidth="1.2"
      />

      {/* Emblem */}
      {renderLogoEmblem(logo.icon, logo.accentColor)}
    </svg>
  );
};

export interface HistoricalTeamCrestProps {
  shortName: string;
  teamName?: string;
  primaryColor: string;
  accentColor: string;
  size?: number;
}

export const HistoricalTeamCrest: React.FC<HistoricalTeamCrestProps> = ({
  shortName,
  teamName,
  primaryColor,
  accentColor,
  size = 42,
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `hc-grad-${uid}`;
  const officialLogoUrl = getTeamLogoUrl(teamName || shortName, shortName);
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setImgLoaded(false);
  }, [officialLogoUrl]);

  const cleanShort = shortName.toUpperCase().slice(0, 4);

  if (officialLogoUrl && !imgFailed) {
    const radius = Math.max(7, Math.round(size * 0.2));
    const monoFontSize = Math.max(10, Math.round(size * (cleanShort.length <= 2 ? 0.38 : 0.3)));
    return (
      <div
        className="wm-historical-crest"
        style={{
          position: 'relative',
          width: size,
          height: size,
          borderRadius: radius,
          border: `1.5px solid ${accentColor}`,
          background: `radial-gradient(circle at 30% 25%, ${primaryColor}, #0B1018 84%)`,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          boxSizing: 'border-box',
          flexShrink: 0,
          boxShadow:
            '0 3px 10px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        }}
        title={teamName || shortName}
      >
        {!imgLoaded && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: "'Barlow Condensed', system-ui, sans-serif",
              fontWeight: 700,
              fontSize: monoFontSize,
              letterSpacing: '0.04em',
              color: '#F1F5FA',
              opacity: 0.88,
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          >
            {cleanShort.slice(0, 3)}
          </span>
        )}
        <img
          src={officialLogoUrl}
          alt={`${teamName || shortName} logo`}
          referrerPolicy="no-referrer"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgFailed(true)}
          style={{
            position: 'relative',
            zIndex: 1,
            width: '78%',
            height: '78%',
            objectFit: 'contain',
            display: 'block',
            opacity: imgLoaded ? 1 : 0,
            transition: 'opacity 0.16s ease',
          }}
        />
      </div>
    );
  }

  const fontSize = cleanShort.length <= 2 ? 23 : cleanShort.length === 3 ? 19 : 15;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="wm-historical-crest"
      role="img"
      aria-label={`${shortName} historical crest`}
    >
      <defs>
        <linearGradient id={gradId} x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={primaryColor} />
          <stop offset="100%" stopColor="#070e1c" />
        </linearGradient>
      </defs>

      <path
        d="M32 4L55 13V33C55 46 45 55 32 60C19 55 9 46 9 33V13L32 4Z"
        fill={`url(#${gradId})`}
        stroke={accentColor}
        strokeWidth="2.4"
      />

      <path
        d="M32 8.5L50.5 15.8V32.5C50.5 43.2 42.4 50.8 32 55C21.6 50.8 13.5 43.2 13.5 32.5V15.8L32 8.5Z"
        fill="none"
        stroke={accentColor}
        strokeOpacity="0.38"
        strokeWidth="1.2"
      />

      {/* Top diamond stud */}
      <polygon points="32,11 35,14 32,17 29,14" fill={accentColor} opacity="0.85" />

      <text
        x="32"
        y="38"
        textAnchor="middle"
        fill="#f8fafc"
        fontFamily="'Barlow Condensed', system-ui, sans-serif"
        fontWeight="700"
        fontSize={fontSize}
        letterSpacing="1.2"
      >
        {cleanShort}
      </text>

      {/* Bottom accent bar */}
      <rect x="22" y="43.5" width="20" height="2" rx="1" fill={accentColor} opacity="0.8" />
    </svg>
  );
};
