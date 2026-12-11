import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Flame,
  Globe,
  Image as ImageIcon,
  Play,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Upload,
  Users,
} from 'lucide-react';
import {
  DifficultyLevel,
  GameMode,
  HOME_LEAGUES,
  HomeLeague,
  LogoIconId,
  RoomState,
  TeamLogo,
} from '@shared/types';
import { LOGO_ICONS, LOGO_PALETTES } from '@shared/logos';
import {
  getSavedPlayerName,
  getSavedTeamIdentity,
  savePlayerName,
  saveTeamIdentity,
} from '../socket';
import { TeamBadge } from '../components/TeamBadge';

interface LobbyViewProps {
  room: RoomState | null;
  playerId: string;
  initialRoomCode: string;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
}

const DIFFICULTY_OPTIONS: Array<{
  id: DifficultyLevel;
  label: string;
  desc: string;
  accent: string;
  bg: string;
}> = [
  {
    id: 'STANDARD',
    label: 'Standard',
    desc: 'Balanced AI rivals, standard auction competition, light slump risk.',
    accent: '#34d399',
    bg: 'rgba(52, 211, 153, 0.14)',
  },
  {
    id: 'PRO',
    label: 'Pro',
    desc: 'Coached AI contenders, 94–96 LCK/LPL bosses, aggressive AI auction bids.',
    accent: '#c8aa6e',
    bg: 'rgba(200, 170, 110, 0.16)',
  },
  {
    id: 'NIGHTMARE',
    label: 'Nightmare',
    desc: 'Ruthless AI superteams, 95–97 Worlds bosses, fierce bidding wars & slumps.',
    accent: '#f87171',
    bg: 'rgba(248, 113, 113, 0.16)',
  },
];

const GAME_MODES: Array<{
  id: GameMode;
  title: string;
  desc: string;
  accent: string;
  activeBg: string;
}> = [
  {
    id: 'HALL_OF_FAME',
    title: 'Hall of Fame',
    desc: 'All-time 2013–2025 Worlds legends across all regions.',
    accent: '#c8aa6e',
    activeBg: 'rgba(200, 170, 110, 0.16)',
  },
  {
    id: 'FRANCHISE_MANAGER',
    title: 'Franchise Manager',
    desc: 'Region-locked domestic talent + youth regens (max 2 imports). Train, bootcamp & upgrade facilities.',
    accent: '#0ac8b9',
    activeBg: 'rgba(10, 200, 185, 0.15)',
  },
];

const REGION_META: Record<HomeLeague, { full: string; color: string; desc: string }> = {
  LEC: { full: 'EMEA Championship', color: '#0ac8b9', desc: 'Europe & EMEA — Default' },
  LCK: { full: 'League Champions Korea', color: '#60a5fa', desc: 'Korean powerhouse circuit' },
  LPL: { full: 'League Pro League', color: '#f87171', desc: 'Chinese aggressive meta' },
  LCS: { full: 'League Championship Series', color: '#facc15', desc: 'North American stage' },
};

const cardStyle: React.CSSProperties = {
  background: 'linear-gradient(165deg, rgba(16, 27, 46, 0.94) 0%, rgba(8, 15, 28, 0.97) 100%)',
  border: '1px solid rgba(200, 170, 110, 0.32)',
  borderRadius: 12,
  boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '11px 14px',
  borderRadius: 8,
  border: '1px solid rgba(200, 170, 110, 0.35)',
  background: 'rgba(6, 12, 24, 0.88)',
  color: '#f0e6d2',
  fontSize: 14,
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: '#a09b8c',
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

export const LobbyView: React.FC<LobbyViewProps> = ({
  room,
  playerId,
  initialRoomCode,
  busy,
  onAction,
}) => {
  // Landing screen state
  const [playerName, setPlayerName] = useState<string>(
    () => getSavedPlayerName() || getSavedTeamIdentity()?.managerName || ''
  );
  const [initialTeamName, setInitialTeamName] = useState<string>(
    () => getSavedTeamIdentity()?.teamName || ''
  );
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const autoAppliedRoomsRef = useRef<Set<string>>(new Set());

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
  const [savedIdentity, setSavedIdentity] = useState<boolean>(false);

  useEffect(() => {
    if (initialRoomCode && !joinCode) {
      setJoinCode(initialRoomCode);
    }
  }, [initialRoomCode, joinCode]);

  // Sync local customization inputs when entering a room or when team changes,
  // and auto-apply saved team identity (name, tag, crest, palette, custom logo URL) to new lobbies
  useEffect(() => {
    setTagTouched(false);
    if (!room || !myTeam) return;

    const saved = getSavedTeamIdentity();
    const shouldAutoApply =
      room.phase === 'LOBBY' &&
      saved &&
      !autoAppliedRoomsRef.current.has(room.code);

    if (shouldAutoApply) {
      autoAppliedRoomsRef.current.add(room.code);
      const nextName = saved.teamName?.trim() || myTeam.name;
      const nextTag = saved.tag?.trim() || myTeam.tag;
      const nextOwner = saved.managerName?.trim() || myTeam.ownerName || '';
      const nextLogo: TeamLogo = saved.logo
        ? {
            icon: saved.logo.icon ?? myTeam.logo.icon,
            primaryColor: saved.logo.primaryColor ?? myTeam.logo.primaryColor,
            accentColor: saved.logo.accentColor ?? myTeam.logo.accentColor,
            customUrl: saved.logo.customUrl?.trim() || undefined,
          }
        : myTeam.logo;

      setTeamName(nextName);
      setTeamTag(nextTag);
      setManagerName(nextOwner);
      setLogo(nextLogo);
      setCustomUrl(nextLogo.customUrl ?? '');

      void onAction('lobby:updateTeam', {
        code: room.code,
        playerId,
        name: nextName || undefined,
        tag: nextTag.length >= 2 ? nextTag : undefined,
        ownerName: nextOwner || undefined,
        logo: nextLogo,
      });
      return;
    }

    setTeamName(myTeam.name);
    setTeamTag(myTeam.tag);
    setManagerName(myTeam.ownerName ?? '');
    setLogo(myTeam.logo);
    setCustomUrl(myTeam.logo.customUrl ?? '');
  }, [room?.code, myTeam?.id]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = playerName.trim() || 'Summoner';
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
    const cleanName = playerName.trim() || 'Summoner';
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
      const cleanName = playerName.trim() || 'Summoner';
      savePlayerName(cleanName);
      await onAction('dynasty:loadSnapshot', {
        playerId,
        playerName: cleanName,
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
      // Fallback prompt if clipboard unavailable
      window.prompt('Copy invite link:', url);
    }
  };

  const pushTeamIdentity = async (nextLogo: TeamLogo, flashSaved = false) => {
    if (!room) return;
    const cleanName = teamName.trim();
    const cleanTag = teamTag.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    const resolvedTag = cleanTag.length >= 2 ? cleanTag : deriveTeamTag(cleanName);
    const cleanOwner = managerName.trim();
    if (cleanOwner) savePlayerName(cleanOwner);
    saveTeamIdentity({
      teamName: cleanName || myTeam?.name,
      tag: resolvedTag.length >= 2 ? resolvedTag : myTeam?.tag,
      managerName: cleanOwner || myTeam?.ownerName,
      logo: nextLogo,
    });
    if (!tagTouched && resolvedTag && resolvedTag !== teamTag) {
      setTeamTag(resolvedTag);
    }
    const ok = await onAction('lobby:updateTeam', {
      code: room.code,
      playerId,
      name: cleanName || undefined,
      tag: resolvedTag.length >= 2 ? resolvedTag : undefined,
      ownerName: cleanOwner || undefined,
      logo: nextLogo,
    });
    if (ok && flashSaved) {
      setSavedIdentity(true);
      setTimeout(() => setSavedIdentity(false), 1800);
    }
  };

  const handleSelectIcon = (icon: LogoIconId) => {
    const nextLogo: TeamLogo = {
      ...logo,
      icon,
      customUrl: customUrl.trim() || undefined,
    };
    setLogo(nextLogo);
    void pushTeamIdentity(nextLogo, false);
  };

  const handleSelectPalette = (primaryColor: string, accentColor: string) => {
    const nextLogo: TeamLogo = {
      ...logo,
      primaryColor,
      accentColor,
      customUrl: customUrl.trim() || undefined,
    };
    setLogo(nextLogo);
    void pushTeamIdentity(nextLogo, false);
  };

  const handleSaveIdentityForm = (e: React.FormEvent) => {
    e.preventDefault();
    const nextLogo: TeamLogo = {
      ...logo,
      customUrl: customUrl.trim() || undefined,
    };
    setLogo(nextLogo);
    void pushTeamIdentity(nextLogo, true);
  };

  const handleUpdateSettings = (patch: {
    gameMode?: GameMode;
    difficulty?: DifficultyLevel;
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
  // STATE 1: NO ROOM YET (LANDING SCREEN)
  // =========================================================================
  if (!room) {
    return (
      <div style={{ maxWidth: 1120, margin: '0 auto', padding: '28px 20px 60px' }}>
        {/* Epic Hextech Hero Banner */}
        <div
          className="hex-card"
          style={{
            ...cardStyle,
            position: 'relative',
            overflow: 'hidden',
            padding: '40px 32px 36px',
            marginBottom: 28,
            textAlign: 'center',
            background:
              'radial-gradient(ellipse at top, rgba(10, 200, 185, 0.16) 0%, rgba(16, 27, 46, 0.96) 55%, rgba(6, 12, 24, 0.99) 100%)',
            border: '1px solid rgba(200, 170, 110, 0.5)',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '5px 14px',
              borderRadius: 999,
              border: '1px solid rgba(10, 200, 185, 0.45)',
              background: 'rgba(10, 200, 185, 0.12)',
              color: '#5eead4',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              marginBottom: 16,
            }}
          >
            <Sparkles size={13} />
            2013–2025 All-Time Worlds Roster Pool · 1–4 Friends
          </div>

          <h1
            style={{
              margin: '0 0 12px',
              fontFamily: "'Cinzel', serif",
              fontSize: 'clamp(28px, 4.4vw, 48px)',
              fontWeight: 800,
              letterSpacing: '0.07em',
              background: 'linear-gradient(180deg, #fff5dc 0%, #c8aa6e 65%, #9a783a 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              lineHeight: 1.12,
            }}
          >
            WORLDS MAYHEM · MULTIPLAYER SEASON
          </h1>

          <p
            style={{
              margin: '0 auto 26px',
              maxWidth: 740,
              fontSize: 15,
              lineHeight: 1.65,
              color: '#cbd5e1',
            }}
          >
            Draft all-time Worlds legends (2013–2025) with year-specific ratings → Make 5-option
            transfers → Battle 1–4 friends across Spring, MSI, Summer &amp; Worlds!
          </p>

          {/* 4-Step Flow Strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: 12,
              maxWidth: 920,
              margin: '0 auto',
            }}
          >
            {[
              {
                icon: <Flame size={16} color="#f59e0b" />,
                title: '1. All-Time Draft',
                text: 'Spin 3 historical Worlds teams per round & build synergy.',
              },
              {
                icon: <RefreshCw size={16} color="#0ac8b9" />,
                title: '2. 5-Option Transfers',
                text: 'Scout 5 league players pre-Spring & spin 5 Worlds teams pre-Summer.',
              },
              {
                icon: <Swords size={16} color="#60a5fa" />,
                title: '3. Spring, MSI & Summer',
                text: 'Climb your domestic league & watch live Bo5 series with friends.',
              },
              {
                icon: <Trophy size={16} color="#facc15" />,
                title: '4. Worlds & Golden Road',
                text: '16-team Worlds Groups & Knockouts plus Friend H2H rivalries.',
              },
            ].map((step) => (
              <div
                key={step.title}
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: 'rgba(6, 13, 24, 0.72)',
                  border: '1px solid rgba(200, 170, 110, 0.2)',
                  textAlign: 'left',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#f0e6d2',
                    marginBottom: 4,
                  }}
                >
                  {step.icon}
                  {step.title}
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.45 }}>{step.text}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Create / Join Split Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 24,
          }}
        >
          {/* Create Multiplayer Room Card */}
          <form
            onSubmit={handleCreateRoom}
            className="hex-card"
            style={{
              ...cardStyle,
              padding: 26,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              borderColor: 'rgba(200, 170, 110, 0.45)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(200, 170, 110, 0.14)',
                  border: '1px solid rgba(200, 170, 110, 0.45)',
                  color: '#c8aa6e',
                }}
              >
                <Plus size={20} />
              </div>
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: "'Cinzel', serif",
                    fontSize: 18,
                    color: '#f0e6d2',
                    letterSpacing: '0.05em',
                  }}
                >
                  HOST A NEW SEASON
                </h2>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>
                  Play solo or invite up to 3 friends with a room link
                </div>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Your Manager Name</label>
              <input
                style={inputStyle}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="e.g. FakerFan99"
                maxLength={24}
                required
              />
            </div>

            <div>
              <label style={labelStyle}>Team Name (Optional)</label>
              <input
                style={inputStyle}
                value={initialTeamName}
                onChange={(e) => setInitialTeamName(e.target.value)}
                placeholder="e.g. Shadow Dragons (customize later in lobby)"
                maxLength={28}
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              style={{
                marginTop: 'auto',
                padding: '13px 18px',
                borderRadius: 8,
                border: '1px solid #e6cb8e',
                background: 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)',
                color: '#09111f',
                fontWeight: 800,
                fontSize: 14,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.65 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <Crown size={16} />
              {busy ? 'Creating Room...' : 'Create Multiplayer Room'}
            </button>
          </form>

          {/* Join Existing Room Card */}
          <form
            onSubmit={handleJoinRoom}
            className="hex-card"
            style={{
              ...cardStyle,
              padding: 26,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              borderColor: 'rgba(10, 200, 185, 0.42)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(10, 200, 185, 0.14)',
                  border: '1px solid rgba(10, 200, 185, 0.45)',
                  color: '#0ac8b9',
                }}
              >
                <Users size={20} />
              </div>
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: "'Cinzel', serif",
                    fontSize: 18,
                    color: '#f0e6d2',
                    letterSpacing: '0.05em',
                  }}
                >
                  JOIN FRIEND&apos;S ROOM
                </h2>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>
                  Enter a 5-letter room code or open an invite link
                </div>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Your Manager Name</label>
              <input
                style={inputStyle}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="e.g. CapsEnjoyer"
                maxLength={24}
                required
              />
            </div>

            <div>
              <label style={labelStyle}>5-Letter Room Code</label>
              <input
                style={{
                  ...inputStyle,
                  fontFamily: "'Bebas Neue', monospace",
                  fontSize: 22,
                  letterSpacing: '0.24em',
                  textTransform: 'uppercase',
                  textAlign: 'center',
                }}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                placeholder="ABCDE"
                maxLength={6}
                required
              />
            </div>

            <button
              type="submit"
              disabled={busy || joinCode.trim().length < 4}
              style={{
                marginTop: 'auto',
                padding: '13px 18px',
                borderRadius: 8,
                border: '1px solid #38bdf8',
                background: 'linear-gradient(135deg, #0ac8b9 0%, #0284c7 100%)',
                color: '#04121e',
                fontWeight: 800,
                fontSize: 14,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                cursor: busy || joinCode.trim().length < 4 ? 'not-allowed' : 'pointer',
                opacity: busy || joinCode.trim().length < 4 ? 0.55 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <Play size={16} />
              {busy ? 'Joining Room...' : 'Join Room'}
            </button>
          </form>
        </div>

        {/* Resume Saved Dynasty Snapshot Card */}
        <div
          className="hex-card"
          style={{
            ...cardStyle,
            marginTop: 22,
            padding: '20px 26px',
            borderColor: 'rgba(52, 211, 153, 0.42)',
            background:
              'linear-gradient(100deg, rgba(16, 27, 46, 0.95) 0%, rgba(16, 185, 129, 0.1) 55%, rgba(8, 15, 28, 0.98) 100%)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 240, flex: 1 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'rgba(16, 185, 129, 0.16)',
                border: '1px solid rgba(52, 211, 153, 0.5)',
                color: '#6ee7b7',
                flexShrink: 0,
              }}
            >
              <Upload size={20} />
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: "'Cinzel', serif",
                  fontSize: 17,
                  color: '#f0e6d2',
                  letterSpacing: '0.05em',
                }}
              >
                RESUME SAVED DYNASTY
              </h2>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                Import an exported <code style={{ color: '#6ee7b7' }}>.json</code> Dynasty snapshot
                to restore your exact multi-year room, rosters, and history immediately.
              </div>
              {snapshotError && (
                <div style={{ fontSize: 12, color: '#fca5a5', marginTop: 6, fontWeight: 600 }}>
                  {snapshotError}
                </div>
              )}
            </div>
          </div>

          <label
            style={{
              padding: '11px 20px',
              borderRadius: 8,
              border: '1px solid rgba(52, 211, 153, 0.7)',
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.24) 0%, rgba(10, 200, 185, 0.18) 100%)',
              color: '#6ee7b7',
              fontWeight: 800,
              fontSize: 13,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              cursor: busy ? 'not-allowed' : 'pointer',
              opacity: busy ? 0.6 : 1,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              whiteSpace: 'nowrap',
            }}
          >
            <Upload size={15} />
            {busy ? 'Restoring...' : 'Load Dynasty .JSON'}
            <input
              type="file"
              accept=".json,application/json"
              disabled={busy}
              onChange={handleLoadSnapshotFile}
              style={{ display: 'none' }}
            />
          </label>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STATE 2: INSIDE ROOM LOBBY (phase === 'LOBBY')
  // =========================================================================
  const humanTeams = room.humanTeamIds.map((id) => room.teams[id]).filter(Boolean);
  const emptySeatCount = Math.max(0, 4 - humanTeams.length);
  const previewLogo: TeamLogo = {
    ...logo,
    customUrl: customUrl.trim() || undefined,
  };

  return (
    <div style={{ maxWidth: 1240, margin: '0 auto', padding: '20px 20px 60px' }}>
      {/* Room Code Header Banner */}
      <div
        className="hex-card"
        style={{
          ...cardStyle,
          padding: '18px 24px',
          marginBottom: 22,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          borderColor: 'rgba(200, 170, 110, 0.5)',
          background:
            'linear-gradient(90deg, rgba(16, 27, 46, 0.98) 0%, rgba(11, 24, 42, 0.98) 65%, rgba(10, 200, 185, 0.12) 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <div>
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: '#a09b8c',
              }}
            >
              MULTIPLAYER ROOM CODE
            </div>
            <div
              style={{
                fontFamily: "'Bebas Neue', monospace",
                fontSize: 38,
                lineHeight: 1,
                letterSpacing: '0.18em',
                color: '#f0e6d2',
                textShadow: '0 0 18px rgba(200, 170, 110, 0.35)',
              }}
            >
              {room.code}
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyInvite}
            style={{
              padding: '10px 16px',
              borderRadius: 8,
              border: copiedInvite
                ? '1px solid #34d399'
                : '1px solid rgba(10, 200, 185, 0.6)',
              background: copiedInvite
                ? 'rgba(16, 185, 129, 0.18)'
                : 'rgba(10, 200, 185, 0.14)',
              color: copiedInvite ? '#6ee7b7' : '#5eead4',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {copiedInvite ? <Check size={15} /> : <Copy size={15} />}
            {copiedInvite ? 'Copied!' : 'Copy Invite Link'}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              background: 'rgba(6, 13, 24, 0.78)',
              border: '1px solid rgba(200, 170, 110, 0.28)',
              fontSize: 12,
              color: '#cbd5e1',
            }}
          >
            <strong style={{ color: '#c8aa6e' }}>{humanTeams.length} / 4</strong> Managers Joined ·{' '}
            <strong style={{ color: '#0ac8b9' }}>{room.settings.homeLeague}</strong> Home League
          </div>
          {isHost && (
            <button
              type="button"
              disabled={busy}
              onClick={handleStartDraft}
              style={{
                padding: '11px 22px',
                borderRadius: 8,
                border: '1px solid #f5dfa4',
                background: 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)',
                color: '#09111f',
                fontWeight: 800,
                fontSize: 14,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 0 22px rgba(200, 170, 110, 0.3)',
              }}
            >
              <Play size={16} />
              Start All-Time Draft
            </button>
          )}
        </div>
      </div>

      {/* 4-Seat Roster Grid */}
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 10,
          }}
        >
          <span
            style={{
              fontFamily: "'Cinzel', serif",
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: '0.1em',
              color: '#c8aa6e',
            }}
          >
            COMPETITOR SEATS ({humanTeams.length}/4)
          </span>
          <span style={{ fontSize: 12, color: '#94a3b8' }}>
            Remaining league slots auto-fill with RNG-drafted {room.settings.homeLeague} rivals
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 14,
          }}
        >
          {humanTeams.map((team) => {
            const isTeamHost = team.ownerPlayerId === room.hostPlayerId;
            const isMe = team.ownerPlayerId === playerId;
            const isOnline = team.connected !== false;
            return (
              <div
                key={team.id}
                className="hex-card"
                style={{
                  ...cardStyle,
                  padding: 16,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  borderColor: isMe
                    ? 'rgba(10, 200, 185, 0.65)'
                    : 'rgba(200, 170, 110, 0.35)',
                  background: isMe
                    ? 'linear-gradient(145deg, rgba(10, 200, 185, 0.12) 0%, rgba(11, 20, 36, 0.96) 100%)'
                    : cardStyle.background,
                }}
              >
                <TeamBadge logo={team.logo} tag={team.tag} size={50} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontWeight: 800,
                        fontSize: 15,
                        color: '#f0e6d2',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {team.name}
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#c8aa6e',
                        background: 'rgba(200, 170, 110, 0.14)',
                        padding: '1px 6px',
                        borderRadius: 4,
                      }}
                    >
                      [{team.tag}]
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      marginTop: 5,
                      fontSize: 12,
                      color: '#94a3b8',
                    }}
                  >
                    <span
                      title={isOnline ? 'Online' : 'Offline'}
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: isOnline ? '#22c55e' : '#ef4444',
                        boxShadow: isOnline ? '0 0 8px #22c55e' : 'none',
                        display: 'inline-block',
                      }}
                    />
                    <span>{team.ownerName || 'Manager'}</span>
                    {isTeamHost && (
                      <span
                        title="Room Host"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                          color: '#facc15',
                          fontWeight: 700,
                          fontSize: 11,
                        }}
                      >
                        <Crown size={12} /> Host
                      </span>
                    )}
                    {isMe && (
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          color: '#04121e',
                          background: '#0ac8b9',
                          padding: '1px 6px',
                          borderRadius: 4,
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
                padding: 16,
                borderRadius: 12,
                border: '1px dashed rgba(148, 163, 184, 0.25)',
                background: 'rgba(8, 15, 28, 0.45)',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                color: '#64748b',
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: '50%',
                  border: '1px dashed rgba(148, 163, 184, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Users size={20} />
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#94a3b8' }}>
                  Waiting for friend...
                </div>
                <div style={{ fontSize: 11, color: '#64748b' }}>
                  Share invite link or start solo anytime
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Lower Grid: Customize Team + Season Settings */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 22,
          alignItems: 'start',
        }}
      >
        {/* Customize Your Team Panel */}
        {myTeam && (
          <form
            onSubmit={handleSaveIdentityForm}
            className="hex-card"
            style={{ ...cardStyle, padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Shield size={18} color="#c8aa6e" />
                <h3
                  style={{
                    margin: 0,
                    fontFamily: "'Cinzel', serif",
                    fontSize: 16,
                    color: '#f0e6d2',
                    letterSpacing: '0.06em',
                  }}
                >
                  CUSTOMIZE YOUR TEAM
                </h3>
              </div>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>Live synced to lobby</span>
            </div>

            {/* Live Badge Preview + Name/Tag Inputs */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                padding: 14,
                borderRadius: 10,
                background: 'rgba(6, 12, 24, 0.78)',
                border: '1px solid rgba(200, 170, 110, 0.22)',
                flexWrap: 'wrap',
              }}
            >
              <TeamBadge logo={previewLogo} tag={teamTag || deriveTeamTag(teamName) || myTeam.tag} size={74} />
              <div style={{ flex: 1, minWidth: 200, display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
                <div>
                  <label style={labelStyle}>Team Name</label>
                  <input
                    style={inputStyle}
                    value={teamName}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setTeamName(nextName);
                      if (!tagTouched) {
                        setTeamTag(deriveTeamTag(nextName));
                      }
                    }}
                    maxLength={28}
                    placeholder="Team Name"
                  />
                </div>
                <div>
                  <label style={labelStyle}>Tag (2–4)</label>
                  <input
                    style={{ ...inputStyle, textTransform: 'uppercase', fontWeight: 800, textAlign: 'center' }}
                    value={teamTag}
                    onChange={(e) => {
                      setTagTouched(true);
                      setTeamTag(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4));
                    }}
                    maxLength={4}
                    placeholder="TAG"
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={labelStyle}>Manager Name</label>
                  <input
                    style={inputStyle}
                    value={managerName}
                    onChange={(e) => setManagerName(e.target.value)}
                    maxLength={24}
                    placeholder="Your Name"
                  />
                </div>
              </div>
            </div>

            {/* Visual 16-Icon Logo Grid */}
            <div>
              <label style={labelStyle}>Team Crest Icon (16 Emblems)</label>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(74px, 1fr))',
                  gap: 8,
                }}
              >
                {LOGO_ICONS.map((item) => {
                  const active = logo.icon === item.id && !customUrl.trim();
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setCustomUrl('');
                        handleSelectIcon(item.id);
                      }}
                      title={item.label}
                      style={{
                        padding: '8px 4px',
                        borderRadius: 8,
                        border: active
                          ? '1.5px solid #0ac8b9'
                          : '1px solid rgba(200, 170, 110, 0.2)',
                        background: active
                          ? 'rgba(10, 200, 185, 0.16)'
                          : 'rgba(6, 12, 24, 0.65)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 5,
                        color: active ? '#f0e6d2' : '#94a3b8',
                      }}
                    >
                      <TeamBadge
                        logo={{
                          icon: item.id,
                          primaryColor: logo.primaryColor,
                          accentColor: logo.accentColor,
                        }}
                        tag={teamTag || deriveTeamTag(teamName) || myTeam.tag}
                        size={32}
                      />
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: active ? 700 : 500,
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

            {/* Visual 10-Palette Color Grid */}
            <div>
              <label style={labelStyle}>Team Color Palette</label>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
                  gap: 8,
                }}
              >
                {LOGO_PALETTES.map((pal) => {
                  const active =
                    logo.primaryColor.toLowerCase() === pal.primaryColor.toLowerCase() &&
                    logo.accentColor.toLowerCase() === pal.accentColor.toLowerCase();
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => handleSelectPalette(pal.primaryColor, pal.accentColor)}
                      style={{
                        padding: '7px 9px',
                        borderRadius: 8,
                        border: active
                          ? `1.5px solid ${pal.accentColor}`
                          : '1px solid rgba(200, 170, 110, 0.2)',
                        background: active
                          ? 'rgba(200, 170, 110, 0.14)'
                          : 'rgba(6, 12, 24, 0.65)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        color: active ? '#f0e6d2' : '#cbd5e1',
                        fontSize: 11,
                        fontWeight: active ? 700 : 500,
                      }}
                    >
                      <span
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          background: `linear-gradient(135deg, ${pal.primaryColor} 50%, ${pal.accentColor} 50%)`,
                          border: '1px solid rgba(255,255,255,0.28)',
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

            {/* Custom Logo Image URL */}
            <div>
              <label style={labelStyle}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <ImageIcon size={12} /> Custom Logo Image URL (Optional)
                </span>
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  style={inputStyle}
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://example.com/my-team-logo.png"
                />
                {customUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomUrl('');
                      const cleared: TeamLogo = { ...logo, customUrl: undefined };
                      setLogo(cleared);
                      void pushTeamIdentity(cleared, false);
                    }}
                    style={{
                      padding: '0 12px',
                      borderRadius: 8,
                      border: '1px solid rgba(248, 113, 113, 0.4)',
                      background: 'rgba(239, 68, 68, 0.12)',
                      color: '#fca5a5',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              style={{
                padding: '11px 16px',
                borderRadius: 8,
                border: savedIdentity
                  ? '1px solid #34d399'
                  : '1px solid rgba(200, 170, 110, 0.6)',
                background: savedIdentity
                  ? 'rgba(16, 185, 129, 0.18)'
                  : 'rgba(200, 170, 110, 0.16)',
                color: savedIdentity ? '#6ee7b7' : '#f0e6d2',
                fontWeight: 700,
                fontSize: 13,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              {savedIdentity ? <Check size={15} /> : <Save size={15} />}
              {savedIdentity ? 'Team Identity Saved!' : 'Save Team Identity'}
            </button>
          </form>
        )}

        {/* Season Settings Panel */}
        <div
          className="hex-card"
          style={{ ...cardStyle, padding: 22, display: 'flex', flexDirection: 'column', gap: 20 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Globe size={18} color="#0ac8b9" />
              <h3
                style={{
                  margin: 0,
                  fontFamily: "'Cinzel', serif",
                  fontSize: 16,
                  color: '#f0e6d2',
                  letterSpacing: '0.06em',
                }}
              >
                SEASON SETTINGS
              </h3>
            </div>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 999,
                background: isHost ? 'rgba(250, 204, 21, 0.14)' : 'rgba(148, 163, 184, 0.14)',
                color: isHost ? '#facc15' : '#94a3b8',
              }}
            >
              {isHost ? 'Host Controls' : 'Host Managed'}
            </span>
          </div>

          {/* Game Mode Selector */}
          <div>
            <label style={labelStyle}>Game Mode</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
              {GAME_MODES.map((mode) => {
                const active = room.settings.gameMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    disabled={!isHost || busy}
                    onClick={() => handleUpdateSettings({ gameMode: mode.id })}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: active
                        ? `1.5px solid ${mode.accent}`
                        : '1px solid rgba(200, 170, 110, 0.2)',
                      background: active ? mode.activeBg : 'rgba(6, 12, 24, 0.65)',
                      textAlign: 'left',
                      cursor: isHost ? 'pointer' : 'default',
                      opacity: !isHost && !active ? 0.65 : 1,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: "'Cinzel', serif",
                          fontSize: 14,
                          fontWeight: 800,
                          color: active ? mode.accent : '#f0e6d2',
                        }}
                      >
                        {mode.title}
                      </span>
                      {active && (
                        <span
                          style={{
                            fontSize: 9,
                            fontWeight: 800,
                            color: '#04121e',
                            background: mode.accent,
                            padding: '1px 6px',
                            borderRadius: 4,
                            flexShrink: 0,
                          }}
                        >
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.4 }}>
                      {mode.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty Selector */}
          <div>
            <label style={labelStyle}>Difficulty</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {DIFFICULTY_OPTIONS.map((opt) => {
                const active = (room.settings.difficulty ?? 'PRO') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!isHost || busy}
                    onClick={() => handleUpdateSettings({ difficulty: opt.id })}
                    style={{
                      padding: '10px 10px',
                      borderRadius: 9,
                      border: active
                        ? `1.5px solid ${opt.accent}`
                        : '1px solid rgba(200, 170, 110, 0.2)',
                      background: active ? opt.bg : 'rgba(6, 12, 24, 0.65)',
                      textAlign: 'left',
                      cursor: isHost ? 'pointer' : 'default',
                      opacity: !isHost && !active ? 0.65 : 1,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: "'Cinzel', serif",
                        fontSize: 13,
                        fontWeight: 800,
                        color: active ? opt.accent : '#f0e6d2',
                      }}
                    >
                      {opt.label}
                    </span>
                    <span style={{ fontSize: 10.5, color: '#94a3b8', lineHeight: 1.35 }}>
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Home League Selector */}
          <div>
            <label style={labelStyle}>Home Domestic League</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
              {HOME_LEAGUES.map((league) => {
                const active = room.settings.homeLeague === league;
                const meta = REGION_META[league];
                return (
                  <button
                    key={league}
                    type="button"
                    disabled={!isHost || busy}
                    onClick={() => handleUpdateSettings({ homeLeague: league })}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: active
                        ? `1.5px solid ${meta.color}`
                        : '1px solid rgba(200, 170, 110, 0.2)',
                      background: active
                        ? 'rgba(10, 200, 185, 0.14)'
                        : 'rgba(6, 12, 24, 0.65)',
                      textAlign: 'left',
                      cursor: isHost ? 'pointer' : 'default',
                      opacity: !isHost && !active ? 0.65 : 1,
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
                          fontFamily: "'Cinzel', serif",
                          fontSize: 16,
                          fontWeight: 800,
                          color: active ? meta.color : '#f0e6d2',
                        }}
                      >
                        {league}
                      </span>
                      {active && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            color: '#04121e',
                            background: meta.color,
                            padding: '1px 6px',
                            borderRadius: 4,
                          }}
                        >
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: '#94a3b8' }}>{meta.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Draft Rerolls Selector */}
          <div>
            <label style={labelStyle}>Draft Rerolls Per Player</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              {[2, 3, 4].map((count) => {
                const active = room.settings.rerollsPerPlayer === count;
                return (
                  <button
                    key={count}
                    type="button"
                    disabled={!isHost || busy}
                    onClick={() => handleUpdateSettings({ rerollsPerPlayer: count })}
                    style={{
                      padding: '12px 10px',
                      borderRadius: 10,
                      border: active
                        ? '1.5px solid #c8aa6e'
                        : '1px solid rgba(200, 170, 110, 0.2)',
                      background: active
                        ? 'rgba(200, 170, 110, 0.18)'
                        : 'rgba(6, 12, 24, 0.65)',
                      color: active ? '#f0e6d2' : '#94a3b8',
                      fontWeight: 800,
                      fontSize: 15,
                      cursor: isHost ? 'pointer' : 'default',
                      opacity: !isHost && !active ? 0.65 : 1,
                    }}
                  >
                    {count} Rerolls
                    {count === 3 && (
                      <div style={{ fontSize: 10, fontWeight: 600, color: '#c8aa6e', marginTop: 2 }}>
                        Recommended
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Season Format Summary */}
          <div
            style={{
              padding: 14,
              borderRadius: 10,
              background: 'rgba(6, 12, 24, 0.72)',
              border: '1px solid rgba(200, 170, 110, 0.2)',
              fontSize: 12,
              color: '#cbd5e1',
              lineHeight: 1.6,
            }}
          >
            <div style={{ fontWeight: 700, color: '#c8aa6e', marginBottom: 6 }}>
              FULL SEASON STRUCTURE
            </div>
            <div>• 5-Round Simultaneous All-Time Worlds Draft (2013–2025)</div>
            <div>• Pre-Spring Transfer Window (5-player league poach)</div>
            <div>• 8-Team {room.settings.homeLeague} Spring Split + Top 4 Bo5 Playoffs</div>
            <div>• 8-Team Mid-Season Invitational (Top 2 from each major region)</div>
            <div>• Pre-Summer Transfer Window (Spin 5 Worlds Teams or 5 League Players)</div>
            <div>• {room.settings.homeLeague} Summer Split + 16-Team World Championship</div>
          </div>

          {/* Start Draft Button / Waiting Notice */}
          {isHost ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleStartDraft}
              style={{
                padding: '15px 20px',
                borderRadius: 10,
                border: '1px solid #f5dfa4',
                background: 'linear-gradient(135deg, #c8aa6e 0%, #9b7939 100%)',
                color: '#09111f',
                fontWeight: 900,
                fontSize: 15,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                boxShadow: '0 0 28px rgba(200, 170, 110, 0.35)',
              }}
            >
              <Play size={18} />
              {busy ? 'Starting Draft...' : `Start All-Time Draft (${humanTeams.length} Player${humanTeams.length > 1 ? 's' : ''})`}
            </button>
          ) : (
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 10,
                border: '1px solid rgba(10, 200, 185, 0.3)',
                background: 'rgba(10, 200, 185, 0.08)',
                color: '#99f6e4',
                fontSize: 13,
                fontWeight: 600,
                textAlign: 'center',
              }}
            >
              Waiting for the room host to start the All-Time Draft...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
