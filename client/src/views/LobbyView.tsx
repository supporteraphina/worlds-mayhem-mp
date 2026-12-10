import React, { useEffect, useState } from 'react';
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
import { HOME_LEAGUES, HomeLeague, LogoIconId, RoomState, TeamLogo } from '@shared/types';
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

const REGION_META: Record<HomeLeague, { full: string; color: string; desc: string }> = {
  LEC: { full: 'EMEA Championship', color: '#38bdf8', desc: 'Europe & EMEA — Default' },
  LCK: { full: 'League Champions Korea', color: '#818cf8', desc: 'Korean powerhouse circuit' },
  LPL: { full: 'League Pro League', color: '#f87171', desc: 'Chinese aggressive meta' },
  LCS: { full: 'League Championship Series', color: '#fbbf24', desc: 'North American stage' },
};

const cardStyle: React.CSSProperties = {
  background: '#111114',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  borderRadius: 12,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 13px',
  borderRadius: 8,
  border: '1px solid rgba(255, 255, 255, 0.1)',
  background: '#09090b',
  color: '#fafafa',
  fontSize: 14,
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: '#a1a1aa',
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
  const [playerName, setPlayerName] = useState<string>(() => getSavedPlayerName() || '');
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
  const [savedIdentity, setSavedIdentity] = useState<boolean>(false);

  useEffect(() => {
    if (initialRoomCode && !joinCode) {
      setJoinCode(initialRoomCode);
    }
  }, [initialRoomCode, joinCode]);

  // Sync local customization inputs when entering a room or when team changes
  useEffect(() => {
    setTagTouched(false);
    if (!myTeam) return;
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

  const handleUpdateSettings = (patch: { homeLeague?: HomeLeague; rerollsPerPlayer?: number }) => {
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
        {/* Broadcast Hero Banner */}
        <div
          style={{
            ...cardStyle,
            position: 'relative',
            overflow: 'hidden',
            padding: '40px 32px 34px',
            marginBottom: 24,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '5px 12px',
              borderRadius: 6,
              border: '1px solid rgba(255, 255, 255, 0.1)',
              background: '#16161a',
              color: '#a1a1aa',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              marginBottom: 18,
            }}
          >
            <Sparkles size={12} color="#fafafa" />
            2013–2025 All-Time Worlds Pool · 1–4 Managers
          </div>

          <h1
            style={{
              margin: '0 0 12px',
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: 'clamp(30px, 4.4vw, 48px)',
              fontWeight: 700,
              letterSpacing: '-0.025em',
              color: '#fafafa',
              lineHeight: 1.08,
            }}
          >
            WORLDS MAYHEM
          </h1>

          <p
            style={{
              margin: '0 auto 28px',
              maxWidth: 680,
              fontSize: 15,
              lineHeight: 1.6,
              color: '#a1a1aa',
            }}
          >
            Draft all-time Worlds legends (2013–2025) with year-specific ratings, execute 5-option
            transfers, and compete with 1–4 managers across Spring, MSI, Summer &amp; Worlds.
          </p>

          {/* 4-Step Flow Strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: 12,
              maxWidth: 940,
              margin: '0 auto',
            }}
          >
            {[
              {
                icon: <Flame size={15} color="#e4e4e7" />,
                title: '01 · All-Time Draft',
                text: 'Spin 3 historical Worlds teams per round & build roster synergy.',
              },
              {
                icon: <RefreshCw size={15} color="#e4e4e7" />,
                title: '02 · 5-Option Transfers',
                text: 'Scout 5 league players pre-Spring & spin 5 Worlds teams pre-Summer.',
              },
              {
                icon: <Swords size={15} color="#e4e4e7" />,
                title: '03 · Spring, MSI & Summer',
                text: 'Climb your domestic league & watch live Bo5 series together.',
              },
              {
                icon: <Trophy size={15} color="#e4e4e7" />,
                title: '04 · Worlds & Golden Road',
                text: '16-team Worlds Groups & Knockouts plus head-to-head rivalries.',
              },
            ].map((step) => (
              <div
                key={step.title}
                style={{
                  padding: '13px 14px',
                  borderRadius: 9,
                  background: '#16161a',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  textAlign: 'left',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: '#fafafa',
                    marginBottom: 5,
                  }}
                >
                  {step.icon}
                  {step.title}
                </div>
                <div style={{ fontSize: 12, color: '#a1a1aa', lineHeight: 1.45 }}>{step.text}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Create / Join Split Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 20,
          }}
        >
          {/* Create Multiplayer Room Card */}
          <form
            onSubmit={handleCreateRoom}
            style={{
              ...cardStyle,
              padding: 26,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 9,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#18181b',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#fafafa',
                }}
              >
                <Plus size={18} />
              </div>
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontSize: 17,
                    fontWeight: 700,
                    color: '#fafafa',
                    letterSpacing: '-0.01em',
                  }}
                >
                  Host a New Season
                </h2>
                <div style={{ fontSize: 12, color: '#a1a1aa' }}>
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
                padding: '12px 18px',
                borderRadius: 8,
                border: '1px solid #fafafa',
                background: '#fafafa',
                color: '#09090b',
                fontFamily: "'Space Grotesk', sans-serif",
                fontWeight: 700,
                fontSize: 14,
                letterSpacing: '0.02em',
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.65 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <Crown size={15} />
              {busy ? 'Creating Room...' : 'Create Room'}
            </button>
          </form>

          {/* Join Existing Room Card */}
          <form
            onSubmit={handleJoinRoom}
            style={{
              ...cardStyle,
              padding: 26,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 9,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#18181b',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#fafafa',
                }}
              >
                <Users size={18} />
              </div>
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontSize: 17,
                    fontWeight: 700,
                    color: '#fafafa',
                    letterSpacing: '-0.01em',
                  }}
                >
                  Join Friend&apos;s Room
                </h2>
                <div style={{ fontSize: 12, color: '#a1a1aa' }}>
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
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 20,
                  fontWeight: 700,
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
                padding: '12px 18px',
                borderRadius: 8,
                border: '1px solid rgba(255, 255, 255, 0.16)',
                background: '#18181b',
                color: '#fafafa',
                fontFamily: "'Space Grotesk', sans-serif",
                fontWeight: 700,
                fontSize: 14,
                letterSpacing: '0.02em',
                cursor: busy || joinCode.trim().length < 4 ? 'not-allowed' : 'pointer',
                opacity: busy || joinCode.trim().length < 4 ? 0.45 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <Play size={15} />
              {busy ? 'Joining Room...' : 'Join Room'}
            </button>
          </form>
        </div>

        {/* Resume Saved Dynasty Snapshot Card */}
        <div
          style={{
            ...cardStyle,
            marginTop: 20,
            padding: '20px 26px',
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
                width: 40,
                height: 40,
                borderRadius: 9,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#18181b',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#fafafa',
                flexShrink: 0,
              }}
            >
              <Upload size={18} />
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontSize: 16,
                  fontWeight: 700,
                  color: '#fafafa',
                  letterSpacing: '-0.01em',
                }}
              >
                Resume Saved Dynasty
              </h2>
              <div style={{ fontSize: 12.5, color: '#a1a1aa', marginTop: 2 }}>
                Import an exported{' '}
                <code style={{ fontFamily: "'JetBrains Mono', monospace", color: '#e4e4e7' }}>
                  .json
                </code>{' '}
                Dynasty snapshot to restore your exact multi-year room, rosters, and history.
              </div>
              {snapshotError && (
                <div style={{ fontSize: 12, color: '#f87171', marginTop: 6, fontWeight: 600 }}>
                  {snapshotError}
                </div>
              )}
            </div>
          </div>

          <label
            style={{
              padding: '10px 18px',
              borderRadius: 8,
              border: '1px solid rgba(255, 255, 255, 0.14)',
              background: '#18181b',
              color: '#fafafa',
              fontFamily: "'Space Grotesk', sans-serif",
              fontWeight: 700,
              fontSize: 13,
              cursor: busy ? 'not-allowed' : 'pointer',
              opacity: busy ? 0.6 : 1,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              whiteSpace: 'nowrap',
            }}
          >
            <Upload size={14} />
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
        style={{
          ...cardStyle,
          padding: '18px 24px',
          marginBottom: 22,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <div>
            <div
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: '#71717a',
                marginBottom: 2,
              }}
            >
              MULTIPLAYER ROOM CODE
            </div>
            <div
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 32,
                fontWeight: 700,
                lineHeight: 1.05,
                letterSpacing: '0.16em',
                color: '#fafafa',
              }}
            >
              {room.code}
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyInvite}
            style={{
              padding: '9px 15px',
              borderRadius: 8,
              border: copiedInvite
                ? '1px solid rgba(52, 211, 153, 0.5)'
                : '1px solid rgba(255, 255, 255, 0.14)',
              background: copiedInvite ? 'rgba(16, 185, 129, 0.14)' : '#18181b',
              color: copiedInvite ? '#6ee7b7' : '#fafafa',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {copiedInvite ? <Check size={14} /> : <Copy size={14} color="#a1a1aa" />}
            {copiedInvite ? 'Copied!' : 'Copy Invite Link'}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              background: '#16161a',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              fontSize: 12,
              color: '#a1a1aa',
            }}
          >
            <strong
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                color: '#fafafa',
              }}
            >
              {humanTeams.length}/4
            </strong>{' '}
            Managers Joined ·{' '}
            <strong
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                color: '#fafafa',
              }}
            >
              {room.settings.homeLeague}
            </strong>{' '}
            Home League
          </div>
          {isHost && (
            <button
              type="button"
              disabled={busy}
              onClick={handleStartDraft}
              style={{
                padding: '10px 20px',
                borderRadius: 8,
                border: '1px solid #fafafa',
                background: '#fafafa',
                color: '#09090b',
                fontFamily: "'Space Grotesk', sans-serif",
                fontWeight: 700,
                fontSize: 13.5,
                letterSpacing: '0.02em',
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Play size={15} />
              Start Draft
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
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <span
            style={{
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#a1a1aa',
            }}
          >
            Competitor Seats ({humanTeams.length}/4)
          </span>
          <span style={{ fontSize: 12, color: '#71717a' }}>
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
                style={{
                  ...cardStyle,
                  padding: 16,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  background: isMe ? '#16161a' : '#111114',
                  borderColor: isMe
                    ? 'rgba(255, 255, 255, 0.28)'
                    : 'rgba(255, 255, 255, 0.09)',
                }}
              >
                <TeamBadge logo={team.logo} tag={team.tag} size={50} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontFamily: "'Space Grotesk', sans-serif",
                        fontWeight: 700,
                        fontSize: 15,
                        color: '#fafafa',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {team.name}
                    </span>
                    <span
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 11,
                        fontWeight: 600,
                        color: '#a1a1aa',
                        background: '#18181b',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        padding: '1px 6px',
                        borderRadius: 4,
                      }}
                    >
                      {team.tag}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      marginTop: 5,
                      fontSize: 12,
                      color: '#a1a1aa',
                    }}
                  >
                    <span
                      title={isOnline ? 'Online' : 'Offline'}
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: isOnline ? '#22c55e' : '#ef4444',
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
                          color: '#e4e4e7',
                          fontWeight: 600,
                          fontSize: 11,
                        }}
                      >
                        <Crown size={11} /> Host
                      </span>
                    )}
                    {isMe && (
                      <span
                        style={{
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 10,
                          fontWeight: 700,
                          color: '#09090b',
                          background: '#fafafa',
                          padding: '1px 5px',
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
                border: '1px dashed rgba(255, 255, 255, 0.12)',
                background: '#0c0c0f',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                color: '#71717a',
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: '50%',
                  border: '1px dashed rgba(255, 255, 255, 0.14)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Users size={18} />
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#a1a1aa' }}>
                  Waiting for friend...
                </div>
                <div style={{ fontSize: 11, color: '#71717a' }}>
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
          gap: 20,
          alignItems: 'start',
        }}
      >
        {/* Customize Your Team Panel */}
        {myTeam && (
          <form
            onSubmit={handleSaveIdentityForm}
            style={{ ...cardStyle, padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Shield size={17} color="#a1a1aa" />
                <h3
                  style={{
                    margin: 0,
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontSize: 16,
                    fontWeight: 700,
                    color: '#fafafa',
                  }}
                >
                  Customize Your Team
                </h3>
              </div>
              <span style={{ fontSize: 11, color: '#71717a' }}>Live synced to lobby</span>
            </div>

            {/* Live Badge Preview + Name/Tag Inputs */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                padding: 14,
                borderRadius: 10,
                background: '#16161a',
                border: '1px solid rgba(255, 255, 255, 0.08)',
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
                    style={{
                      ...inputStyle,
                      fontFamily: "'JetBrains Mono', monospace",
                      textTransform: 'uppercase',
                      fontWeight: 700,
                      textAlign: 'center',
                    }}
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
                          ? '1.5px solid #fafafa'
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        background: active ? '#27272a' : '#16161a',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 5,
                        color: active ? '#fafafa' : '#a1a1aa',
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
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        background: active ? '#27272a' : '#16161a',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        color: active ? '#fafafa' : '#a1a1aa',
                        fontSize: 11,
                        fontWeight: active ? 700 : 500,
                      }}
                    >
                      <span
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          background: `linear-gradient(135deg, ${pal.primaryColor} 50%, ${pal.accentColor} 50%)`,
                          border: '1px solid rgba(255,255,255,0.22)',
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
                      border: '1px solid rgba(239, 68, 68, 0.35)',
                      background: 'rgba(239, 68, 68, 0.1)',
                      color: '#fca5a5',
                      fontSize: 12,
                      fontWeight: 600,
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
                  ? '1px solid rgba(52, 211, 153, 0.5)'
                  : '1px solid rgba(255, 255, 255, 0.14)',
                background: savedIdentity ? 'rgba(16, 185, 129, 0.14)' : '#18181b',
                color: savedIdentity ? '#6ee7b7' : '#fafafa',
                fontFamily: "'Space Grotesk', sans-serif",
                fontWeight: 700,
                fontSize: 13,
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              {savedIdentity ? <Check size={15} /> : <Save size={15} />}
              {savedIdentity ? 'Team Identity Saved' : 'Save Team Identity'}
            </button>
          </form>
        )}

        {/* Season Settings Panel */}
        <div
          style={{ ...cardStyle, padding: 22, display: 'flex', flexDirection: 'column', gap: 20 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Globe size={17} color="#a1a1aa" />
              <h3
                style={{
                  margin: 0,
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontSize: 16,
                  fontWeight: 700,
                  color: '#fafafa',
                }}
              >
                Season Settings
              </h3>
            </div>
            <span
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 11,
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: 6,
                background: '#18181b',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                color: isHost ? '#fafafa' : '#71717a',
              }}
            >
              {isHost ? 'HOST CONTROLS' : 'HOST MANAGED'}
            </span>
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
                      borderRadius: 9,
                      border: active
                        ? `1.5px solid ${meta.color}`
                        : '1px solid rgba(255, 255, 255, 0.09)',
                      background: active ? '#18181b' : '#16161a',
                      textAlign: 'left',
                      cursor: isHost ? 'pointer' : 'default',
                      opacity: !isHost && !active ? 0.55 : 1,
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
                          fontFamily: "'Space Grotesk', sans-serif",
                          fontSize: 15,
                          fontWeight: 700,
                          color: active ? '#fafafa' : '#e4e4e7',
                        }}
                      >
                        {league}
                      </span>
                      {active && (
                        <span
                          style={{
                            fontFamily: "'JetBrains Mono', monospace",
                            fontSize: 9.5,
                            fontWeight: 700,
                            color: '#09090b',
                            background: meta.color,
                            padding: '1px 6px',
                            borderRadius: 4,
                          }}
                        >
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: '#a1a1aa' }}>{meta.desc}</div>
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
                      borderRadius: 9,
                      border: active
                        ? '1.5px solid #fafafa'
                        : '1px solid rgba(255, 255, 255, 0.09)',
                      background: active ? '#18181b' : '#16161a',
                      color: active ? '#fafafa' : '#a1a1aa',
                      fontFamily: "'JetBrains Mono', monospace",
                      fontWeight: 700,
                      fontSize: 14,
                      cursor: isHost ? 'pointer' : 'default',
                      opacity: !isHost && !active ? 0.55 : 1,
                    }}
                  >
                    {count} Rerolls
                    {count === 3 && (
                      <div
                        style={{
                          fontFamily: "'Inter', sans-serif",
                          fontSize: 10,
                          fontWeight: 500,
                          color: '#a1a1aa',
                          marginTop: 2,
                        }}
                      >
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
              borderRadius: 9,
              background: '#16161a',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              fontSize: 12,
              color: '#a1a1aa',
              lineHeight: 1.65,
            }}
          >
            <div
              style={{
                fontFamily: "'Space Grotesk', sans-serif",
                fontWeight: 700,
                fontSize: 12,
                letterSpacing: '0.06em',
                color: '#fafafa',
                marginBottom: 6,
              }}
            >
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
                padding: '14px 20px',
                borderRadius: 9,
                border: '1px solid #fafafa',
                background: '#fafafa',
                color: '#09090b',
                fontFamily: "'Space Grotesk', sans-serif",
                fontWeight: 700,
                fontSize: 15,
                letterSpacing: '0.02em',
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 9,
              }}
            >
              <Play size={16} />
              {busy
                ? 'Starting Draft...'
                : `Start Draft (${humanTeams.length} Player${humanTeams.length > 1 ? 's' : ''})`}
            </button>
          ) : (
            <div
              style={{
                padding: '13px 16px',
                borderRadius: 9,
                border: '1px solid rgba(255, 255, 255, 0.1)',
                background: '#16161a',
                color: '#a1a1aa',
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
