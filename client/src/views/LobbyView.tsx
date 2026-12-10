import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Globe,
  Image as ImageIcon,
  Play,
  Shield,
  Upload,
  Users,
} from 'lucide-react';
import { GameMode, HOME_LEAGUES, HomeLeague, LogoIconId, RoomState, TeamLogo } from '@shared/types';
import { LOGO_ICONS, LOGO_PALETTES } from '@shared/logos';
import { getSavedPlayerName, savePlayerName } from '../socket';
import { TeamBadge } from '../components/TeamBadge';

interface LobbyViewProps {
  room: RoomState | null;
  playerId: string;
  initialRoomCode: string;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
}

const FONT_DISPLAY = "var(--font-display, 'Barlow Condensed', system-ui, sans-serif)";
const FONT_BODY = "var(--font-body, 'Plus Jakarta Sans', system-ui, sans-serif)";
const FONT_MONO = "var(--font-mono, 'JetBrains Mono', ui-monospace, monospace)";

const GAME_MODES: Array<{
  id: GameMode;
  title: string;
  desc: string;
  accent: string;
}> = [
  {
    id: 'HALL_OF_FAME',
    title: 'Hall of Fame',
    desc: 'All-time 2013–2025 Worlds legends across all regions.',
    accent: '#C89B3C',
  },
  {
    id: 'FRANCHISE_MANAGER',
    title: 'Franchise Manager',
    desc: 'Region-locked domestic talent + youth regens (max 2 imports). Train, bootcamp & upgrade facilities to rival LCK/LPL.',
    accent: '#1D7AFC',
  },
];

const REGION_META: Record<HomeLeague, { full: string; color: string; desc: string }> = {
  LEC: { full: 'EMEA Championship', color: '#1D7AFC', desc: 'Europe & EMEA' },
  LCK: { full: 'League Champions Korea', color: '#4595FF', desc: 'Korean circuit' },
  LPL: { full: 'League Pro League', color: '#E5484D', desc: 'Chinese circuit' },
  LCS: { full: 'League Championship Series', color: '#C89B3C', desc: 'North America' },
};

const panelStyle: React.CSSProperties = {
  background: '#111824',
  border: '1px solid #1E2A3B',
  borderRadius: 10,
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 7,
  border: '1px solid #28374E',
  background: '#0B1018',
  color: '#F1F5FA',
  fontFamily: FONT_BODY,
  fontSize: 13.5,
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.14s ease',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontFamily: FONT_BODY,
  fontSize: 12,
  fontWeight: 600,
  color: '#97A9C2',
  marginBottom: 6,
};

function deriveTeamTag(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9 ]/g, '').trim();
  if (!cleaned) return '';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 5) {
    return words
      .slice(0, 4)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
  }
  if (words.length >= 2) {
    return words
      .map((w) => w[0])
      .join('')
      .toUpperCase();
  }
  return words[0].slice(0, 3).toUpperCase();
}

const SummonersRiftGraphic: React.FC = () => (
  <div
    style={{
      position: 'relative',
      width: '100%',
      borderRadius: 10,
      background: '#111824',
      border: '1px solid #1E2A3B',
      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
      overflow: 'hidden',
    }}
  >
    <svg
      viewBox="0 0 600 206"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block', width: '100%', height: 'auto' }}
      aria-label="Summoner's Rift tactical broadcast diagram"
    >
      <defs>
        <linearGradient id="wm-blue-grad" x1="0" y1="206" x2="290" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D7AFC" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#1D7AFC" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="wm-red-grad" x1="600" y1="0" x2="310" y2="186" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E5484D" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#E5484D" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="wm-gold-line" x1="120" y1="103" x2="480" y2="103" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C89B3C" stopOpacity="0" />
          <stop offset="50%" stopColor="#C89B3C" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#C89B3C" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Subtle architectural coordinate grid */}
      <g stroke="#1E2A3B" strokeWidth="1" opacity="0.55">
        <line x1="0" y1="52" x2="600" y2="52" />
        <line x1="0" y1="103" x2="600" y2="103" />
        <line x1="0" y1="154" x2="600" y2="154" />
        <line x1="150" y1="0" x2="150" y2="206" />
        <line x1="300" y1="0" x2="300" y2="206" />
        <line x1="450" y1="0" x2="450" y2="206" />
      </g>

      {/* Blue Side vs Red Side tactical territory washes */}
      <polygon points="0,206 0,68 355,206" fill="url(#wm-blue-grad)" />
      <polygon points="600,0 600,138 245,0" fill="url(#wm-red-grad)" />

      {/* Summoner's Rift perimeter lanes */}
      <path
        d="M58 176 L58 34 L542 34"
        stroke="#28374E"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <path
        d="M58 176 L542 176 L542 34"
        stroke="#28374E"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />

      {/* Mid lane axis (Blue Nexus to Red Nexus) */}
      <line x1="58" y1="176" x2="542" y2="34" stroke="#28374E" strokeWidth="1.25" />

      {/* River diagonal */}
      <line x1="210" y1="12" x2="390" y2="194" stroke="#1D7AFC" strokeOpacity="0.28" strokeWidth="1.5" />

      {/* Baron & Dragon pit tactical rings */}
      <circle cx="242" cy="58" r="13" stroke="#3B5070" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx="242" cy="58" r="3" fill="#97A9C2" opacity="0.7" />
      <circle cx="358" cy="148" r="13" stroke="#3B5070" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx="358" cy="148" r="3" fill="#C89B3C" opacity="0.8" />

      {/* Blue Side Nexus & outer turrets */}
      <g>
        <polygon points="58,162 72,176 58,190 44,176" fill="#0E1522" stroke="#1D7AFC" strokeWidth="1.8" />
        <circle cx="58" cy="176" r="3.5" fill="#1D7AFC" />
        <circle cx="58" cy="108" r="3" fill="#1D7AFC" opacity="0.75" />
        <circle cx="155" cy="176" r="3" fill="#1D7AFC" opacity="0.75" />
        <circle cx="180" cy="140" r="3" fill="#1D7AFC" opacity="0.85" />
      </g>

      {/* Red Side Nexus & outer turrets */}
      <g>
        <polygon points="542,20 556,34 542,48 528,34" fill="#0E1522" stroke="#E5484D" strokeWidth="1.8" />
        <circle cx="542" cy="34" r="3.5" fill="#E5484D" />
        <circle cx="542" cy="102" r="3" fill="#E5484D" opacity="0.75" />
        <circle cx="445" cy="34" r="3" fill="#E5484D" opacity="0.75" />
        <circle cx="420" cy="70" r="3" fill="#E5484D" opacity="0.85" />
      </g>

      {/* Center Championship Gold architectural horizon */}
      <line x1="120" y1="103" x2="480" y2="103" stroke="url(#wm-gold-line)" strokeWidth="1" />

      {/* Central Worlds Championship Geometric Crest */}
      <g transform="translate(300, 103)">
        <circle r="48" stroke="#1E2A3B" strokeWidth="1" fill="#0E1522" fillOpacity="0.86" />
        <polygon
          points="0,-38 33,-19 33,19 0,38 -33,19 -33,-19"
          fill="#111824"
          stroke="#C89B3C"
          strokeWidth="1.5"
        />
        <polygon
          points="0,-27 23,-13.5 23,13.5 0,27 -23,13.5 -23,-13.5"
          fill="none"
          stroke="#C89B3C"
          strokeOpacity="0.38"
          strokeWidth="1"
        />
        {/* Championship Cup / Chevron geometry */}
        <path
          d="M-13 11 L0 -15 L13 11"
          stroke="#C89B3C"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M-19 16 L-5 2"
          stroke="#1D7AFC"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M19 16 L5 2"
          stroke="#E5484D"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="0" cy="-15" r="2.2" fill="#E5B95C" />
      </g>

      {/* Crisp Broadcast Side Annotations */}
      <g fontFamily="JetBrains Mono, ui-monospace, monospace" fontSize="10" fontWeight="600">
        <text x="86" y="180" fill="#4595FF" letterSpacing="1.2">
          BLUE SIDE
        </text>
        <text x="454" y="38" fill="#FF6B70" letterSpacing="1.2">
          RED SIDE
        </text>
        <text x="300" y="191" fill="#7689A3" textAnchor="middle" letterSpacing="1.6" fontSize="9.5">
          WORLDS CHAMPIONSHIP STAGE
        </text>
      </g>
    </svg>
  </div>
);

export const LobbyView: React.FC<LobbyViewProps> = ({
  room,
  playerId,
  initialRoomCode,
  busy,
  onAction,
}) => {
  // Landing screen state — INDEPENDENT Host and Join manager names
  const [entryTab, setEntryTab] = useState<'host' | 'join'>(() =>
    initialRoomCode ? 'join' : 'host'
  );
  const [hostName, setHostName] = useState<string>(() => getSavedPlayerName() || '');
  const [joinName, setJoinName] = useState<string>(() => getSavedPlayerName() || '');
  const [initialTeamName, setInitialTeamName] = useState<string>('');
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);

  // Lobby customization state
  const myTeam = room
    ? room.humanTeamIds.map((id) => room.teams[id]).find((t) => t?.ownerPlayerId === playerId) ?? null
    : null;
  const isHost = room ? room.hostPlayerId === playerId : false;

  const [teamName, setTeamName] = useState<string>('');
  const [teamTag, setTeamTag] = useState<string>('');
  const [tagTouched, setTagTouched] = useState<boolean>(false);
  const [managerName, setManagerName] = useState<string>('');
  const [logo, setLogo] = useState<TeamLogo>({
    icon: 'dragon',
    primaryColor: '#0e7490',
    accentColor: '#38bdf8',
  });
  const [customUrl, setCustomUrl] = useState<string>('');
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const dirtyTextRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialRoomCode) {
      setJoinCode((prev) => prev || initialRoomCode);
      setEntryTab('join');
    }
  }, [initialRoomCode]);

  // Sync local customization inputs when entering a room or when team changes
  useEffect(() => {
    setTagTouched(false);
    dirtyTextRef.current = false;
    setSyncStatus('idle');
    if (!myTeam) return;
    setTeamName(myTeam.name);
    setTeamTag(myTeam.tag);
    setManagerName(myTeam.ownerName ?? '');
    setLogo(myTeam.logo);
    setCustomUrl(myTeam.logo.customUrl ?? '');
  }, [room?.code, myTeam?.id]);

  // Clear pending debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = hostName.trim() || 'Summoner';
    savePlayerName(cleanName);
    await onAction('room:create', {
      playerId,
      playerName: cleanName,
      teamName: initialTeamName.trim() || undefined,
    });
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    const cleanName = joinName.trim() || 'Summoner';
    savePlayerName(cleanName);
    await onAction('room:join', {
      code,
      playerId,
      playerName: cleanName,
    });
  };

  const handleLoadSnapshotFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSnapshotError(null);
    try {
      const text = await file.text();
      const snapshot = JSON.parse(text) as Record<string, unknown>;
      if (!snapshot || typeof snapshot !== 'object' || !('teams' in snapshot) || !('phase' in snapshot)) {
        setSnapshotError('Invalid Dynasty snapshot file. Please select a Worlds Mayhem .json save.');
        return;
      }
      const activeName = (entryTab === 'host' ? hostName : joinName).trim() || 'Summoner';
      savePlayerName(activeName);
      await onAction('dynasty:loadSnapshot', {
        playerId,
        playerName: activeName,
        snapshot,
      });
    } catch {
      setSnapshotError('Could not read JSON file. Please check the file and try again.');
    }
  };

  const handleCopyInvite = async () => {
    if (!room) return;
    const url = `${window.location.origin}/?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      window.prompt('Copy invite link:', url);
    }
  };

  const pushTeamIdentity = useCallback(
    async (
      overrides?: {
        name?: string;
        tag?: string;
        ownerName?: string;
        logo?: TeamLogo;
        customUrl?: string;
      }
    ) => {
      if (!room) return;
      const rawName = overrides?.name ?? teamName;
      const rawTag = overrides?.tag ?? teamTag;
      const rawOwner = overrides?.ownerName ?? managerName;
      const rawCustomUrl = overrides?.customUrl ?? customUrl;
      const baseLogo = overrides?.logo ?? logo;

      const cleanName = rawName.trim();
      const cleanTag = rawTag.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      const resolvedTag = cleanTag.length >= 2 ? cleanTag : deriveTeamTag(cleanName);
      const cleanOwner = rawOwner.trim();
      const nextLogo: TeamLogo = {
        ...baseLogo,
        customUrl: rawCustomUrl.trim() || undefined,
      };

      if (cleanOwner) savePlayerName(cleanOwner);
      if (!tagTouched && resolvedTag && resolvedTag !== rawTag) {
        setTeamTag(resolvedTag);
      }

      setSyncStatus('saving');
      dirtyTextRef.current = false;
      const ok = await onAction('lobby:updateTeam', {
        code: room.code,
        playerId,
        name: cleanName || undefined,
        tag: resolvedTag.length >= 2 ? resolvedTag : undefined,
        ownerName: cleanOwner || undefined,
        logo: nextLogo,
      });
      setSyncStatus(ok ? 'saved' : 'idle');
    },
    [room, teamName, teamTag, managerName, customUrl, logo, tagTouched, onAction, playerId]
  );

  // Auto-save text changes after 500ms debounce
  useEffect(() => {
    if (!room || !myTeam || !dirtyTextRef.current) return;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void pushTeamIdentity();
    }, 500);
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [teamName, teamTag, managerName, customUrl, room, myTeam, pushTeamIdentity]);

  const flushIdentityOnBlur = () => {
    if (!room || !myTeam || !dirtyTextRef.current) return;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    void pushTeamIdentity();
  };

  const handleSelectIcon = (icon: LogoIconId) => {
    const nextLogo: TeamLogo = {
      ...logo,
      icon,
      customUrl: undefined,
    };
    setCustomUrl('');
    setLogo(nextLogo);
    void pushTeamIdentity({ logo: nextLogo, customUrl: '' });
  };

  const handleSelectPalette = (primaryColor: string, accentColor: string) => {
    const nextLogo: TeamLogo = {
      ...logo,
      primaryColor,
      accentColor,
      customUrl: customUrl.trim() || undefined,
    };
    setLogo(nextLogo);
    void pushTeamIdentity({ logo: nextLogo });
  };

  const handleUpdateSettings = (patch: {
    gameMode?: GameMode;
    homeLeague?: HomeLeague;
    rerollsPerPlayer?: number;
  }) => {
    if (!room || !isHost) return;
    void onAction('lobby:updateSettings', {
      code: room.code,
      playerId,
      ...patch,
    });
  };

  const handleStartDraft = () => {
    if (!room || !isHost) return;
    void onAction('lobby:startDraft', {
      code: room.code,
      playerId,
    });
  };

  // =========================================================================
  // STATE 1: NO ROOM YET (BESPOKE BROADCAST ENTRY CONSOLE)
  // =========================================================================
  if (!room) {
    return (
      <div
        style={{
          maxWidth: 1180,
          margin: '0 auto',
          padding: '28px 24px 40px',
          minHeight: 'calc(100vh - 54px)',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <style>{`
          .wm-landing-grid {
            display: grid;
            grid-template-columns: 1.25fr 1fr;
            gap: 36px;
            align-items: center;
            width: 100%;
          }
          .wm-telemetry-strip {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
          .wm-input:focus {
            border-color: #1D7AFC !important;
            box-shadow: 0 0 0 2px rgba(29, 122, 252, 0.22);
          }
          .wm-primary-btn:hover:not(:disabled) {
            background: #4595FF !important;
          }
          .wm-resume-link:hover {
            color: #F1F5FA !important;
          }
          @media (max-width: 860px) {
            .wm-landing-grid {
              grid-template-columns: 1fr;
              gap: 24px;
            }
          }
          @media (max-width: 520px) {
            .wm-telemetry-strip {
              grid-template-columns: repeat(2, minmax(0, 1fr));
            }
          }
        `}</style>

        <div className="wm-landing-grid">
          {/* Left Column: Worlds Championship Broadcast Masthead */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22, minWidth: 0 }}>
            <div>
              <h1
                style={{
                  margin: '0 0 12px',
                  fontFamily: FONT_DISPLAY,
                  fontSize: 'clamp(46px, 5.5vw, 68px)',
                  fontWeight: 800,
                  letterSpacing: '0.015em',
                  color: '#F1F5FA',
                  lineHeight: 0.94,
                }}
              >
                WORLDS MAYHEM
              </h1>
              <p
                style={{
                  margin: 0,
                  maxWidth: 540,
                  fontFamily: FONT_BODY,
                  fontSize: 15,
                  lineHeight: 1.58,
                  color: '#97A9C2',
                }}
              >
                Play Hall of Fame with all-time 2013–2025 Worlds legends, or build a Franchise
                Manager regional dynasty with youth regens, training camps, and facility upgrades
                through Spring, MSI, Summer, and Worlds.
              </p>
            </div>

            {/* Minimalist Summoner's Rift / Worlds Crest Architectural Graphic */}
            <SummonersRiftGraphic />

            {/* Clean 1px-bordered horizontal telemetry strip (NO boxes-inside-boxes) */}
            <div
              className="wm-telemetry-strip"
              style={{
                borderTop: '1px solid #1E2A3B',
                borderBottom: '1px solid #1E2A3B',
              }}
            >
              {[
                { value: '2013–2025', label: 'Worlds Eras' },
                { value: '122', label: 'Rosters' },
                { value: '610', label: 'Pros' },
                { value: '1–4', label: 'Managers' },
              ].map((stat, idx) => (
                <div
                  key={stat.label}
                  style={{
                    padding: '13px 14px',
                    borderLeft: idx > 0 ? '1px solid #1E2A3B' : 'none',
                  }}
                >
                  <div
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 17,
                      fontWeight: 700,
                      color: '#F1F5FA',
                      fontVariantNumeric: 'tabular-nums',
                      lineHeight: 1.2,
                    }}
                  >
                    {stat.value}
                  </div>
                  <div
                    style={{
                      fontFamily: FONT_BODY,
                      fontSize: 12,
                      color: '#7689A3',
                      marginTop: 2,
                    }}
                  >
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Segmented Entry Console */}
          <div
            style={{
              ...panelStyle,
              padding: 24,
              boxShadow:
                'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 18px 44px rgba(0, 0, 0, 0.4)',
            }}
          >
            {/* 2-Tab Segmented Switch */}
            <div
              role="tablist"
              aria-label="Season entry mode"
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 4,
                padding: 4,
                borderRadius: 8,
                background: '#0B1018',
                border: '1px solid #1E2A3B',
                marginBottom: 22,
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={entryTab === 'host'}
                onClick={() => setEntryTab('host')}
                style={{
                  padding: '9px 12px',
                  borderRadius: 6,
                  border: 'none',
                  background: entryTab === 'host' ? '#1F2D42' : 'transparent',
                  boxShadow:
                    entryTab === 'host' ? 'inset 0 1px 0 rgba(255, 255, 255, 0.07)' : 'none',
                  color: entryTab === 'host' ? '#F1F5FA' : '#97A9C2',
                  fontFamily: FONT_BODY,
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'background 0.14s ease, color 0.14s ease',
                }}
              >
                Host Season
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={entryTab === 'join'}
                onClick={() => setEntryTab('join')}
                style={{
                  padding: '9px 12px',
                  borderRadius: 6,
                  border: 'none',
                  background: entryTab === 'join' ? '#1F2D42' : 'transparent',
                  boxShadow:
                    entryTab === 'join' ? 'inset 0 1px 0 rgba(255, 255, 255, 0.07)' : 'none',
                  color: entryTab === 'join' ? '#F1F5FA' : '#97A9C2',
                  fontFamily: FONT_BODY,
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'background 0.14s ease, color 0.14s ease',
                }}
              >
                Join Room
              </button>
            </div>

            {entryTab === 'host' ? (
              <form
                onSubmit={handleCreateRoom}
                style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
              >
                <div>
                  <label htmlFor="wm-host-name" style={labelStyle}>
                    Manager Name
                  </label>
                  <input
                    id="wm-host-name"
                    className="wm-input"
                    style={inputStyle}
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    placeholder="e.g. FakerFan99"
                    maxLength={24}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="wm-initial-team" style={labelStyle}>
                    Organization Name (Optional)
                  </label>
                  <input
                    id="wm-initial-team"
                    className="wm-input"
                    style={inputStyle}
                    value={initialTeamName}
                    onChange={(e) => setInitialTeamName(e.target.value)}
                    placeholder="e.g. Shadow Dragons"
                    maxLength={28}
                  />
                </div>

                <p style={{ margin: 0, fontSize: 12.5, color: '#7689A3', lineHeight: 1.5 }}>
                  Play solo against AI orgs or share your room link for up to 4 human managers.
                </p>

                <button
                  type="submit"
                  disabled={busy}
                  className="wm-primary-btn"
                  style={{
                    marginTop: 4,
                    padding: '12px 16px',
                    borderRadius: 7,
                    border: 'none',
                    background: '#1D7AFC',
                    color: '#FFFFFF',
                    fontFamily: FONT_BODY,
                    fontWeight: 600,
                    fontSize: 14,
                    cursor: busy ? 'not-allowed' : 'pointer',
                    opacity: busy ? 0.65 : 1,
                    transition: 'background 0.14s ease',
                  }}
                >
                  {busy ? 'Creating Season...' : 'Create Season'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleJoinRoom}
                style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
              >
                <div>
                  <label htmlFor="wm-join-name" style={labelStyle}>
                    Manager Name
                  </label>
                  <input
                    id="wm-join-name"
                    className="wm-input"
                    style={inputStyle}
                    value={joinName}
                    onChange={(e) => setJoinName(e.target.value)}
                    placeholder="e.g. CapsEnjoyer"
                    maxLength={24}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="wm-join-code" style={labelStyle}>
                    Room Code
                  </label>
                  <input
                    id="wm-join-code"
                    className="wm-input"
                    style={{
                      ...inputStyle,
                      fontFamily: FONT_MONO,
                      fontSize: 19,
                      fontWeight: 700,
                      letterSpacing: '0.24em',
                      textTransform: 'uppercase',
                      textAlign: 'center',
                    }}
                    value={joinCode}
                    onChange={(e) =>
                      setJoinCode(
                        e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, '')
                          .slice(0, 6)
                      )
                    }
                    placeholder="ABCDE"
                    maxLength={6}
                    required
                  />
                </div>

                <p style={{ margin: 0, fontSize: 12.5, color: '#7689A3', lineHeight: 1.5 }}>
                  Enter the 5-letter room code shared by your host or open an invite link directly.
                </p>

                <button
                  type="submit"
                  disabled={busy || joinCode.trim().length < 4}
                  className="wm-primary-btn"
                  style={{
                    marginTop: 4,
                    padding: '12px 16px',
                    borderRadius: 7,
                    border: 'none',
                    background: '#1D7AFC',
                    color: '#FFFFFF',
                    fontFamily: FONT_BODY,
                    fontWeight: 600,
                    fontSize: 14,
                    cursor: busy || joinCode.trim().length < 4 ? 'not-allowed' : 'pointer',
                    opacity: busy || joinCode.trim().length < 4 ? 0.45 : 1,
                    transition: 'background 0.14s ease',
                  }}
                >
                  {busy ? 'Joining Room...' : 'Join Room'}
                </button>
              </form>
            )}

            {/* Subtle Console Footer: Resume Saved Dynasty */}
            <div
              style={{
                marginTop: 20,
                paddingTop: 16,
                borderTop: '1px solid #1E2A3B',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <label
                className="wm-resume-link"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  color: '#97A9C2',
                  fontSize: 12.5,
                  fontWeight: 500,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  opacity: busy ? 0.55 : 1,
                  transition: 'color 0.14s ease',
                }}
              >
                <Upload size={13} strokeWidth={1.75} />
                <span>{busy ? 'Restoring dynasty...' : 'Resume saved dynasty (.json)'}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={busy}
                  onChange={handleLoadSnapshotFile}
                  style={{ display: 'none' }}
                />
              </label>

              {snapshotError && (
                <div style={{ fontSize: 12, color: '#E5484D', textAlign: 'center' }}>
                  {snapshotError}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STATE 2: INSIDE ROOM LOBBY (WAR ROOM)
  // =========================================================================
  const humanTeams = room.humanTeamIds.map((id) => room.teams[id]).filter(Boolean);
  const emptySeatCount = Math.max(0, 4 - humanTeams.length);
  const previewLogo: TeamLogo = {
    ...logo,
    customUrl: customUrl.trim() || undefined,
  };

  return (
    <div style={{ maxWidth: 1240, margin: '0 auto', padding: '20px 20px 56px' }}>
      <style>{`
        .wm-seats-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
        }
        .wm-lobby-main-grid {
          display: grid;
          grid-template-columns: 1.35fr 1fr;
          gap: 20px;
          align-items: start;
        }
        .wm-crest-grid {
          display: grid;
          grid-template-columns: repeat(8, minmax(0, 1fr));
          gap: 6px;
        }
        .wm-palette-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 6px;
        }
        .wm-input:focus {
          border-color: #1D7AFC !important;
          box-shadow: 0 0 0 2px rgba(29, 122, 252, 0.22);
        }
        .wm-primary-btn:hover:not(:disabled) {
          background: #4595FF !important;
        }
        .wm-tile-btn:hover:not(:disabled) {
          background: #182232 !important;
          border-color: #3B5070 !important;
        }
        @media (max-width: 960px) {
          .wm-lobby-main-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 860px) {
          .wm-seats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 720px) {
          .wm-crest-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }
        @media (max-width: 600px) {
          .wm-palette-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
      `}</style>

      {/* Top War Room Control Bar (ONE prominent Start Draft CTA for Host) */}
      <div
        style={{
          ...panelStyle,
          padding: '16px 20px',
          marginBottom: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11.5, color: '#7689A3', fontWeight: 500, marginBottom: 2 }}>
              Room Code
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 26,
                fontWeight: 700,
                lineHeight: 1.05,
                letterSpacing: '0.14em',
                color: '#F1F5FA',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {room.code}
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyInvite}
            className="wm-tile-btn"
            style={{
              padding: '9px 14px',
              borderRadius: 7,
              border: copiedInvite ? '1px solid #22C58B' : '1px solid #28374E',
              background: copiedInvite ? 'rgba(34, 197, 139, 0.14)' : '#182232',
              color: copiedInvite ? '#22C58B' : '#F1F5FA',
              fontFamily: FONT_BODY,
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              transition: 'background 0.14s ease, border-color 0.14s ease',
            }}
          >
            {copiedInvite ? (
              <Check size={14} strokeWidth={1.75} />
            ) : (
              <Copy size={14} strokeWidth={1.75} color="#97A9C2" />
            )}
            <span>{copiedInvite ? 'Invite Copied' : 'Copy Invite Link'}</span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              fontSize: 12.5,
              color: '#97A9C2',
            }}
          >
            <span>
              <strong
                style={{
                  fontFamily: FONT_MONO,
                  color: '#F1F5FA',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {humanTeams.length}/4
              </strong>{' '}
              Managers
            </span>
            <span style={{ width: 1, height: 14, background: '#1E2A3B' }} aria-hidden="true" />
            <span>
              <strong style={{ fontFamily: FONT_MONO, color: '#F1F5FA' }}>
                {room.settings.homeLeague}
              </strong>{' '}
              League
            </span>
          </div>

          {isHost ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleStartDraft}
              className="wm-primary-btn"
              style={{
                padding: '10px 20px',
                borderRadius: 7,
                border: 'none',
                background: '#1D7AFC',
                color: '#FFFFFF',
                fontFamily: FONT_BODY,
                fontWeight: 600,
                fontSize: 14,
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.65 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                transition: 'background 0.14s ease',
              }}
            >
              <Play size={14} strokeWidth={1.75} />
              <span>{busy ? 'Starting Draft...' : 'Start Draft'}</span>
            </button>
          ) : (
            <span style={{ fontSize: 12.5, color: '#97A9C2', fontWeight: 500 }}>
              Waiting for host to start draft
            </span>
          )}
        </div>
      </div>

      {/* Compact 4-Seat Horizontal Strip */}
      <div style={{ marginBottom: 20 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            marginBottom: 10,
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: FONT_DISPLAY,
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: '0.03em',
              color: '#F1F5FA',
            }}
          >
            Competitor Seats ({humanTeams.length}/4)
          </h2>
          <span style={{ fontSize: 12, color: '#7689A3' }}>
            Open seats auto-fill with {room.settings.homeLeague} AI rivals
          </span>
        </div>

        <div className="wm-seats-grid">
          {humanTeams.map((team) => {
            const isTeamHost = team.ownerPlayerId === room.hostPlayerId;
            const isMe = team.ownerPlayerId === playerId;
            const isOnline = team.connected !== false;
            return (
              <div
                key={team.id}
                style={{
                  padding: '11px 13px',
                  borderRadius: 8,
                  background: isMe ? '#182232' : '#111824',
                  border: isMe ? '1px solid #1D7AFC' : '1px solid #1E2A3B',
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 11,
                  minWidth: 0,
                }}
              >
                <TeamBadge logo={team.logo} tag={team.tag} size={40} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <span
                      style={{
                        fontFamily: FONT_DISPLAY,
                        fontWeight: 700,
                        fontSize: 16,
                        color: '#F1F5FA',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        lineHeight: 1.15,
                      }}
                    >
                      {team.name}
                    </span>
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 10.5,
                        fontWeight: 600,
                        color: '#97A9C2',
                        flexShrink: 0,
                      }}
                    >
                      [{team.tag}]
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      marginTop: 3,
                      fontSize: 12,
                      color: '#97A9C2',
                      minWidth: 0,
                    }}
                  >
                    <span
                      title={isOnline ? 'Online' : 'Offline'}
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: isOnline ? '#22C58B' : '#E5484D',
                        display: 'inline-block',
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {team.ownerName || 'Manager'}
                    </span>
                    {isTeamHost && (
                      <Crown
                        size={11}
                        strokeWidth={1.75}
                        color="#C89B3C"
                        aria-label="Host"
                        style={{ flexShrink: 0 }}
                      />
                    )}
                    {isMe && (
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 9.5,
                          fontWeight: 700,
                          color: '#4595FF',
                          background: 'rgba(29, 122, 252, 0.14)',
                          padding: '1px 5px',
                          borderRadius: 4,
                          flexShrink: 0,
                        }}
                      >
                        YOU
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {Array.from({ length: emptySeatCount }).map((_, idx) => (
            <div
              key={`empty-${idx}`}
              style={{
                padding: '11px 13px',
                borderRadius: 8,
                background: '#0E1522',
                border: '1px solid #1E2A3B',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                color: '#7689A3',
                minHeight: 62,
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: '#111824',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Users size={15} strokeWidth={1.75} color="#7689A3" />
              </div>
              <span style={{ fontSize: 12.5, fontWeight: 500, color: '#7689A3' }}>Open Seat</span>
            </div>
          ))}
        </div>
      </div>

      {/* Main Lower Grid: Team Identity Customizer + Season Settings */}
      <div className="wm-lobby-main-grid">
        {/* Team Identity Customizer (Auto-saved on blur + 500ms debounce) */}
        {myTeam && (
          <div style={{ ...panelStyle, padding: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                paddingBottom: 12,
                borderBottom: '1px solid #1E2A3B',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <Shield size={16} strokeWidth={1.75} color="#97A9C2" />
                <h3
                  style={{
                    margin: 0,
                    fontFamily: FONT_DISPLAY,
                    fontSize: 19,
                    fontWeight: 700,
                    letterSpacing: '0.03em',
                    color: '#F1F5FA',
                  }}
                >
                  Team Identity
                </h3>
              </div>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: syncStatus === 'saved' ? '#22C58B' : '#7689A3',
                }}
              >
                {syncStatus === 'saving'
                  ? 'Saving...'
                  : syncStatus === 'saved'
                    ? 'Saved'
                    : 'Auto-saves live'}
              </span>
            </div>

            {/* Live Badge Preview + Name/Tag/Manager Inputs (tonal surface, no nested card border) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                padding: 14,
                borderRadius: 8,
                background: '#182232',
                flexWrap: 'wrap',
              }}
            >
              <TeamBadge
                logo={previewLogo}
                tag={teamTag || deriveTeamTag(teamName) || myTeam.tag}
                size={68}
              />
              <div
                style={{
                  flex: 1,
                  minWidth: 200,
                  display: 'grid',
                  gridTemplateColumns: '2fr 1fr',
                  gap: 10,
                }}
              >
                <div>
                  <label htmlFor="wm-team-name" style={labelStyle}>
                    Team Name
                  </label>
                  <input
                    id="wm-team-name"
                    className="wm-input"
                    style={inputStyle}
                    value={teamName}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      dirtyTextRef.current = true;
                      setTeamName(nextName);
                      if (!tagTouched) {
                        setTeamTag(deriveTeamTag(nextName));
                      }
                    }}
                    onBlur={flushIdentityOnBlur}
                    maxLength={28}
                    placeholder="Team Name"
                  />
                </div>
                <div>
                  <label htmlFor="wm-team-tag" style={labelStyle}>
                    Tag (2–4)
                  </label>
                  <input
                    id="wm-team-tag"
                    className="wm-input"
                    style={{
                      ...inputStyle,
                      fontFamily: FONT_MONO,
                      textTransform: 'uppercase',
                      fontWeight: 700,
                      textAlign: 'center',
                    }}
                    value={teamTag}
                    onChange={(e) => {
                      dirtyTextRef.current = true;
                      setTagTouched(true);
                      setTeamTag(
                        e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, '')
                          .slice(0, 4)
                      );
                    }}
                    onBlur={flushIdentityOnBlur}
                    maxLength={4}
                    placeholder="TAG"
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="wm-manager-name" style={labelStyle}>
                    Manager Name
                  </label>
                  <input
                    id="wm-manager-name"
                    className="wm-input"
                    style={inputStyle}
                    value={managerName}
                    onChange={(e) => {
                      dirtyTextRef.current = true;
                      setManagerName(e.target.value);
                    }}
                    onBlur={flushIdentityOnBlur}
                    maxLength={24}
                    placeholder="Your Name"
                  />
                </div>
              </div>
            </div>

            {/* 16 Team Emblems — Exact 8x2 Grid (4x4 on mobile), ZERO Orphans */}
            <div>
              <label style={labelStyle}>Team Emblem (16 Crests)</label>
              <div className="wm-crest-grid">
                {LOGO_ICONS.map((item) => {
                  const active = logo.icon === item.id && !customUrl.trim();
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="wm-tile-btn"
                      onClick={() => handleSelectIcon(item.id)}
                      title={item.label}
                      style={{
                        padding: '8px 4px',
                        borderRadius: 7,
                        border: active ? '1px solid #1D7AFC' : '1px solid #1E2A3B',
                        background: active ? '#1F2D42' : '#0E1522',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4,
                        color: active ? '#F1F5FA' : '#97A9C2',
                        transition: 'background 0.14s ease, border-color 0.14s ease',
                      }}
                    >
                      <TeamBadge
                        logo={{
                          icon: item.id,
                          primaryColor: logo.primaryColor,
                          accentColor: logo.accentColor,
                        }}
                        tag={teamTag || deriveTeamTag(teamName) || myTeam.tag}
                        size={28}
                      />
                      <span
                        style={{
                          fontSize: 9.5,
                          fontWeight: active ? 600 : 500,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          maxWidth: '100%',
                        }}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 10 Color Palettes — Exact 5x2 Grid (2x5 on mobile), ZERO Orphans */}
            <div>
              <label style={labelStyle}>Color Palette</label>
              <div className="wm-palette-grid">
                {LOGO_PALETTES.map((pal) => {
                  const active =
                    logo.primaryColor.toLowerCase() === pal.primaryColor.toLowerCase() &&
                    logo.accentColor.toLowerCase() === pal.accentColor.toLowerCase();
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      className="wm-tile-btn"
                      onClick={() => handleSelectPalette(pal.primaryColor, pal.accentColor)}
                      title={pal.name}
                      style={{
                        padding: '7px 8px',
                        borderRadius: 7,
                        border: active ? `1px solid ${pal.accentColor}` : '1px solid #1E2A3B',
                        background: active ? '#1F2D42' : '#0E1522',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                        color: active ? '#F1F5FA' : '#97A9C2',
                        fontSize: 11,
                        fontWeight: active ? 600 : 500,
                        minWidth: 0,
                        transition: 'background 0.14s ease, border-color 0.14s ease',
                      }}
                    >
                      <span
                        style={{
                          width: 15,
                          height: 15,
                          borderRadius: '50%',
                          background: `linear-gradient(135deg, ${pal.primaryColor} 50%, ${pal.accentColor} 50%)`,
                          border: '1px solid rgba(255, 255, 255, 0.2)',
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {pal.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Custom Logo Image URL */}
            <div>
              <label htmlFor="wm-custom-logo" style={labelStyle}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <ImageIcon size={12} strokeWidth={1.75} /> Custom Logo URL (Optional)
                </span>
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="wm-custom-logo"
                  className="wm-input"
                  style={inputStyle}
                  value={customUrl}
                  onChange={(e) => {
                    dirtyTextRef.current = true;
                    setCustomUrl(e.target.value);
                  }}
                  onBlur={flushIdentityOnBlur}
                  placeholder="https://example.com/team-logo.png"
                />
                {customUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomUrl('');
                      const cleared: TeamLogo = { ...logo, customUrl: undefined };
                      setLogo(cleared);
                      void pushTeamIdentity({ logo: cleared, customUrl: '' });
                    }}
                    style={{
                      padding: '0 12px',
                      borderRadius: 7,
                      border: '1px solid rgba(229, 72, 77, 0.4)',
                      background: 'rgba(229, 72, 77, 0.14)',
                      color: '#FF6B70',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Season Settings Panel (Crisp: Home League 2x2 + Draft Rerolls 3x1) */}
        <div style={{ ...panelStyle, padding: 20, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingBottom: 12,
              borderBottom: '1px solid #1E2A3B',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Globe size={16} strokeWidth={1.75} color="#97A9C2" />
              <h3
                style={{
                  margin: 0,
                  fontFamily: FONT_DISPLAY,
                  fontSize: 19,
                  fontWeight: 700,
                  letterSpacing: '0.03em',
                  color: '#F1F5FA',
                }}
              >
                Season Settings
              </h3>
            </div>
            <span style={{ fontSize: 12, fontWeight: 500, color: isHost ? '#97A9C2' : '#7689A3' }}>
              {isHost ? 'Host controls' : 'Host managed'}
            </span>
          </div>

          {/* Game Mode Selector (2-Option) */}
          <div>
            <label style={labelStyle}>Game Mode</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
              {GAME_MODES.map((mode) => {
                const active = (room.settings.gameMode ?? 'HALL_OF_FAME') === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    disabled={!isHost || busy}
                    className={isHost ? 'wm-tile-btn' : undefined}
                    onClick={() => handleUpdateSettings({ gameMode: mode.id })}
                    style={{
                      padding: '12px 13px',
                      borderRadius: 8,
                      border: active ? `1px solid ${mode.accent}` : '1px solid #1E2A3B',
                      background: active ? '#1F2D42' : '#0E1522',
                      textAlign: 'left',
                      cursor: isHost ? 'pointer' : 'default',
                      opacity: !isHost && !active ? 0.55 : 1,
                      transition: 'background 0.14s ease, border-color 0.14s ease',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 3,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: FONT_DISPLAY,
                          fontSize: 18,
                          fontWeight: 700,
                          letterSpacing: '0.03em',
                          color: active ? '#F1F5FA' : '#97A9C2',
                          lineHeight: 1.1,
                        }}
                      >
                        {mode.title}
                      </span>
                      {active && (
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: mode.accent,
                            flexShrink: 0,
                          }}
                        />
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#7689A3', lineHeight: 1.45 }}>
                      {mode.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Home Domestic League (2x2 Grid) */}
          <div>
            <label style={labelStyle}>Home Domestic League</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {HOME_LEAGUES.map((league) => {
                const active = room.settings.homeLeague === league;
                const meta = REGION_META[league];
                return (
                  <button
                    key={league}
                    type="button"
                    disabled={!isHost || busy}
                    className={isHost ? 'wm-tile-btn' : undefined}
                    onClick={() => handleUpdateSettings({ homeLeague: league })}
                    style={{
                      padding: '12px 13px',
                      borderRadius: 8,
                      border: active ? `1px solid ${meta.color}` : '1px solid #1E2A3B',
                      background: active ? '#1F2D42' : '#0E1522',
                      textAlign: 'left',
                      cursor: isHost ? 'pointer' : 'default',
                      opacity: !isHost && !active ? 0.55 : 1,
                      transition: 'background 0.14s ease, border-color 0.14s ease',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 2,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: FONT_DISPLAY,
                          fontSize: 18,
                          fontWeight: 700,
                          letterSpacing: '0.03em',
                          color: active ? '#F1F5FA' : '#97A9C2',
                          lineHeight: 1.1,
                        }}
                      >
                        {league}
                      </span>
                      {active && (
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: meta.color,
                          }}
                        />
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#7689A3' }}>{meta.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Draft Rerolls Per Player (3x1 Grid) */}
          <div>
            <label style={labelStyle}>Draft Rerolls Per Player</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
              {[2, 3, 4].map((count) => {
                const active = room.settings.rerollsPerPlayer === count;
                return (
                  <button
                    key={count}
                    type="button"
                    disabled={!isHost || busy}
                    className={isHost ? 'wm-tile-btn' : undefined}
                    onClick={() => handleUpdateSettings({ rerollsPerPlayer: count })}
                    style={{
                      padding: '12px 10px',
                      borderRadius: 8,
                      border: active ? '1px solid #1D7AFC' : '1px solid #1E2A3B',
                      background: active ? '#1F2D42' : '#0E1522',
                      color: active ? '#F1F5FA' : '#97A9C2',
                      textAlign: 'center',
                      cursor: isHost ? 'pointer' : 'default',
                      opacity: !isHost && !active ? 0.55 : 1,
                      transition: 'background 0.14s ease, border-color 0.14s ease',
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FONT_MONO,
                        fontWeight: 700,
                        fontSize: 15,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {count}
                    </div>
                    <div style={{ fontSize: 11, color: '#7689A3', marginTop: 2 }}>
                      {count === 3 ? 'Default' : 'Rerolls'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
