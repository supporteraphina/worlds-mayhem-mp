import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Dices,
  Eye,
  Lock,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { CompetitorTeam, ROLE_LABELS, ROLES, RoomState } from '@shared/types';
import { getContractCost, getPlayerAnnualSalary } from '@shared/rating';
import { getPlayerPhotoUrl } from '@shared/mediaMap';
import { HistoricalTeamCrest, RoleIcon, TeamBadge } from '../components/TeamBadge';
import { PlayerCard, getTierInfo } from '../components/PlayerCard';
import { RiftMinimap } from '../components/RiftMinimap';

interface DraftViewProps {
  room: RoomState;
  playerId: string;
  myTeam: CompetitorTeam | null;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
}

const cardStyle: React.CSSProperties = {
  background: '#111114',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  borderRadius: 12,
};

const MiniPlayerAvatar: React.FC<{
  playerId: string;
  ign: string;
  borderColor: string;
  textColor?: string;
  size?: number;
}> = ({ playerId, ign, borderColor, textColor = '#fafafa', size = 28 }) => {
  const src = getPlayerPhotoUrl(playerId, ign);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImg = Boolean(src) && failedSrc !== src;
  const initials = ign.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || '?';

  if (showImg && src) {
    return (
      <img
        src={src}
        alt={ign}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          objectFit: 'cover',
          objectPosition: 'top center',
          border: `1.5px solid ${borderColor}`,
          background: '#18181b',
          flexShrink: 0,
          display: 'block',
        }}
      />
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        border: `1.5px solid ${borderColor}`,
        background: '#18181b',
        color: textColor,
        fontSize: Math.max(9, Math.round(size * 0.36)),
        fontWeight: 700,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        letterSpacing: '0.02em',
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      {initials}
    </div>
  );
};

export const DraftView: React.FC<DraftViewProps> = ({
  room,
  playerId,
  myTeam,
  busy,
  onAction,
}) => {
  const [peekTeamId, setPeekTeamId] = useState<string | null>(null);
  const [browseAllTeams, setBrowseAllTeams] = useState<boolean>(false);

  const humanTeams = useMemo(
    () => room.humanTeamIds.map((id) => room.teams[id]).filter(Boolean),
    [room.humanTeamIds, room.teams]
  );

  const peekTeam = peekTeamId ? room.teams[peekTeamId] ?? null : null;

  if (!myTeam) {
    return (
      <div style={{ maxWidth: 900, margin: '40px auto', padding: 24, textAlign: 'center', color: '#cbd5e1' }}>
        Spectating draft...
      </div>
    );
  }

  const isDone = myTeam.draftRound > 5;
  const offer = myTeam.currentDraftOffer;
  const effectiveSelectedTeamId = browseAllTeams ? null : offer?.selectedTeamId ?? null;
  const selectedHistoricalTeam =
    offer && effectiveSelectedTeamId
      ? offer.teams.find((t) => t.id === effectiveSelectedTeamId) ?? null
      : null;

  // Track filled roles & drafted IGNs (case-insensitive)
  const filledRoles = new Set(ROLES.filter((r) => Boolean(myTeam.roster[r])));
  const draftedIgns = new Set(
    ROLES.map((r) => myTeam.roster[r]?.ign.toLowerCase()).filter(Boolean) as string[]
  );

  const headerSubtitle = isDone
    ? 'ROSTER COMPLETE — WAITING FOR FRIENDS'
    : !offer
      ? 'SPIN TO REVEAL 3 HISTORICAL WORLDS TEAMS'
      : !selectedHistoricalTeam
        ? 'SELECT A TEAM'
        : 'CHOOSE YOUR PLAYER';

  const handleSpin = async () => {
    setBrowseAllTeams(false);
    await onAction('draft:spin', { code: room.code, playerId });
  };

  const handleReroll = async () => {
    setBrowseAllTeams(false);
    await onAction('draft:reroll', { code: room.code, playerId });
  };

  const handleSelectTeam = async (historicalTeamId: string) => {
    setBrowseAllTeams(false);
    await onAction('draft:selectTeam', {
      code: room.code,
      playerId,
      historicalTeamId,
    });
  };

  const handlePickPlayer = async (
    role: (typeof ROLES)[number],
    contractYears: 1 | 2 | 3
  ) => {
    setBrowseAllTeams(false);
    await onAction('draft:pickPlayer', {
      code: room.code,
      playerId,
      role,
      contractYears,
    });
  };

  const pendingFriends = humanTeams.filter((t) => t.draftRound <= 5 && t.id !== myTeam.id);

  return (
    <div style={{ maxWidth: 1320, margin: '0 auto', padding: '16px 20px 60px' }}>
      {/* Top Multiplayer Progress Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 16,
          padding: '10px 14px',
          borderRadius: 10,
          background: '#111114',
          border: '1px solid rgba(255, 255, 255, 0.09)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#71717a',
            marginRight: 4,
          }}
        >
          <Users size={13} color="#a1a1aa" />
          Managers
        </div>

        {humanTeams.map((team) => {
          const teamDone = team.draftRound > 5;
          const isMe = team.id === myTeam.id;
          return (
            <button
              key={team.id}
              type="button"
              onClick={() => setPeekTeamId(team.id)}
              title="Click to inspect drafted minimap"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 11px',
                borderRadius: 8,
                border: isMe
                  ? '1px solid rgba(255, 255, 255, 0.28)'
                  : teamDone
                    ? '1px solid rgba(52, 211, 153, 0.35)'
                    : '1px solid rgba(255, 255, 255, 0.09)',
                background: isMe ? '#18181b' : '#16161a',
                color: '#fafafa',
                cursor: 'pointer',
                fontSize: 12,
              }}
            >
              <TeamBadge
                logo={team.logo}
                tag={team.tag}
                teamName={team.name}
                useOfficialLogo={!team.isHuman}
                size={22}
              />
              <span style={{ fontWeight: 600 }}>{team.name}</span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '2px 6px',
                  borderRadius: 5,
                  background: teamDone ? 'rgba(16, 185, 129, 0.14)' : '#09090b',
                  color: teamDone ? '#6ee7b7' : '#a1a1aa',
                }}
              >
                {teamDone ? (
                  <>
                    <Check size={10} /> DONE
                  </>
                ) : (
                  `R${team.draftRound}/5`
                )}
              </span>
              {teamDone && (
                <span
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#fafafa',
                  }}
                >
                  {team.rating.totalOvr} OVR
                </span>
              )}
              <Eye size={13} color="#71717a" />
            </button>
          );
        })}
      </div>

      {/* Broadcast Header Band */}
      <div
        style={{
          ...cardStyle,
          padding: '16px 22px',
          marginBottom: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              padding: '7px 12px',
              borderRadius: 8,
              background: isDone ? 'rgba(16, 185, 129, 0.14)' : '#18181b',
              border: isDone
                ? '1px solid rgba(52, 211, 153, 0.4)'
                : '1px solid rgba(255, 255, 255, 0.14)',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: isDone ? '#6ee7b7' : '#fafafa',
              lineHeight: 1,
            }}
          >
            {isDone ? '5/5 COMPLETE' : `ROUND ${myTeam.draftRound}/5`}
          </div>
          <div>
            <div
              style={{
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: '-0.01em',
                color: '#fafafa',
              }}
            >
              {headerSubtitle}
            </div>
            <div style={{ fontSize: 12, color: '#a1a1aa' }}>
              {isDone
                ? 'All 5 starting roles locked in. Pre-Spring Transfer Market opens once everyone finishes.'
                : 'Pick 1 player per round from Worlds 2013–2025 legends. Match team, year, or region for Synergy OVR.'}
            </div>
            {!isDone && (
              <div
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 11,
                  color: '#71717a',
                  marginTop: 3,
                }}
              >
                1Y = 1x (expires after Y1) · 2Y = 1.5x · 3Y = 2x (locked 3 yrs)
              </div>
            )}
          </div>
        </div>

        {!isDone && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '7px 12px',
                borderRadius: 8,
                background: '#16161a',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                fontSize: 12,
                color: '#a1a1aa',
              }}
            >
              <Coins size={13} color="#34d399" />
              <span>Budget</span>
              <strong
                style={{
                  color: '#6ee7b7',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 13.5,
                  fontWeight: 700,
                }}
              >
                ${myTeam.budget.toFixed(1)}M
              </strong>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '7px 12px',
                borderRadius: 8,
                background: '#16161a',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                fontSize: 12,
                color: '#a1a1aa',
              }}
            >
              <RefreshCw size={13} color="#a1a1aa" />
              <span>Rerolls</span>
              <strong
                style={{
                  color: '#fafafa',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 13.5,
                  fontWeight: 700,
                }}
              >
                {myTeam.rerollsLeft}
              </strong>
            </div>
          </div>
        )}
      </div>

      {/* Main Split Layout: Left Draft Stage | Right Minimap & OVR */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.38fr) minmax(320px, 1fr)',
          gap: 22,
          alignItems: 'start',
        }}
      >
        {/* LEFT PANEL */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* CASE A: DRAFT COMPLETE */}
          {isDone && (
            <div
              style={{
                ...cardStyle,
                padding: 24,
                borderColor: 'rgba(52, 211, 153, 0.35)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
                <CheckCircle2 size={24} color="#34d399" />
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontFamily: "'Space Grotesk', sans-serif",
                      fontSize: 20,
                      fontWeight: 700,
                      color: '#fafafa',
                    }}
                  >
                    {myTeam.name} Roster Locked
                  </h2>
                  <div
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 12.5,
                      color: '#a1a1aa',
                      marginTop: 2,
                    }}
                  >
                    Base {myTeam.rating.baseAvg.toFixed(1)} + Synergy +
                    {myTeam.rating.synergyBonus.toFixed(1)} ={' '}
                    <strong style={{ color: '#fafafa' }}>{myTeam.rating.totalOvr} OVR</strong>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
                {ROLES.map((role) => {
                  const p = myTeam.roster[role];
                  if (!p) return null;
                  return <PlayerCard key={p.id} player={p} compact />;
                })}
              </div>

              {pendingFriends.length > 0 ? (
                <div
                  style={{
                    padding: '11px 14px',
                    borderRadius: 8,
                    background: '#16161a',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    color: '#a1a1aa',
                    fontSize: 13,
                    fontWeight: 500,
                  }}
                >
                  Waiting for {pendingFriends.map((f) => `${f.name} (R${f.draftRound}/5)`).join(', ')}...
                </div>
              ) : (
                <div
                  style={{
                    padding: '11px 14px',
                    borderRadius: 8,
                    background: 'rgba(16, 185, 129, 0.12)',
                    border: '1px solid rgba(52, 211, 153, 0.35)',
                    color: '#6ee7b7',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  All managers finished. Advancing to Pre-Spring Transfer Market...
                </div>
              )}
            </div>
          )}

          {/* CASE B: NEED TO SPIN */}
          {!isDone && !offer && (
            <div
              style={{
                ...cardStyle,
                padding: '52px 28px',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  width: 64,
                  height: 64,
                  margin: '0 auto 18px',
                  borderRadius: 14,
                  background: '#18181b',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fafafa',
                }}
              >
                <Dices size={30} />
              </div>

              <h2
                style={{
                  margin: '0 0 10px',
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#fafafa',
                  letterSpacing: '-0.01em',
                }}
              >
                Round {myTeam.draftRound} Worlds Spin
              </h2>
              <p
                style={{
                  margin: '0 auto 28px',
                  maxWidth: 440,
                  fontSize: 14,
                  color: '#a1a1aa',
                  lineHeight: 1.6,
                }}
              >
                Draw 3 iconic World Championship rosters from 2013 to 2025. Choose 1 team, then
                draft 1 player for an open role on your minimap.
              </p>

              <button
                type="button"
                disabled={busy}
                onClick={handleSpin}
                style={{
                  padding: '14px 44px',
                  borderRadius: 9,
                  border: '1px solid #fafafa',
                  background: '#fafafa',
                  color: '#09090b',
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontWeight: 800,
                  fontSize: 16,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  cursor: busy ? 'not-allowed' : 'pointer',
                  opacity: busy ? 0.6 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 9,
                }}
              >
                <Dices size={18} />
                {busy ? 'Spinning...' : 'SPIN'}
              </button>
              <div style={{ marginTop: 12, fontSize: 12, color: '#71717a' }}>
                Reveal 3 Historical Worlds Teams
              </div>
            </div>
          )}

          {/* CASE C: CHOOSE 1 OF 3 HISTORICAL TEAMS */}
          {!isDone && offer && !selectedHistoricalTeam && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {offer.teams.map((hTeam) => {
                  const availableCount = ROLES.filter(
                    (role) =>
                      !filledRoles.has(role) &&
                      !draftedIgns.has(hTeam.players[role].ign.toLowerCase())
                  ).length;

                  return (
                    <div
                      key={hTeam.id}
                      onClick={() => {
                        if (!busy && availableCount > 0) void handleSelectTeam(hTeam.id);
                      }}
                      style={{
                        ...cardStyle,
                        position: 'relative',
                        padding: 18,
                        cursor: busy || availableCount === 0 ? 'not-allowed' : 'pointer',
                        transition: 'border-color 0.14s ease, background 0.14s ease',
                        opacity: availableCount === 0 ? 0.5 : 1,
                      }}
                    >
                      {/* Team Header */}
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
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <HistoricalTeamCrest
                            teamName={hTeam.teamName}
                            shortName={hTeam.shortName}
                            primaryColor={hTeam.primaryColor}
                            accentColor={hTeam.accentColor}
                            size={44}
                          />
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  fontFamily: "'Space Grotesk', sans-serif",
                                  fontWeight: 700,
                                  fontSize: 16.5,
                                  color: '#fafafa',
                                }}
                              >
                                {hTeam.teamName}
                              </span>
                              <span
                                style={{
                                  fontFamily: "'JetBrains Mono', monospace",
                                  fontSize: 12,
                                  fontWeight: 700,
                                  color: '#fafafa',
                                  background: '#18181b',
                                  border: '1px solid rgba(255, 255, 255, 0.1)',
                                  padding: '2px 7px',
                                  borderRadius: 5,
                                }}
                              >
                                {hTeam.year}
                              </span>
                              <span
                                style={{
                                  fontFamily: "'JetBrains Mono', monospace",
                                  fontSize: 10.5,
                                  fontWeight: 600,
                                  color: '#a1a1aa',
                                  background: '#16161a',
                                  border: '1px solid rgba(255, 255, 255, 0.08)',
                                  padding: '2px 7px',
                                  borderRadius: 5,
                                }}
                              >
                                {hTeam.region}
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: '#a1a1aa', marginTop: 2 }}>
                              {hTeam.worldsResult}
                            </div>
                          </div>
                        </div>

                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            padding: '6px 12px',
                            borderRadius: 7,
                            background: '#18181b',
                            border: '1px solid rgba(255, 255, 255, 0.14)',
                            color: '#fafafa',
                            fontFamily: "'Space Grotesk', sans-serif",
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          Select Team
                          <ArrowRight size={13} />
                        </span>
                      </div>

                      {/* 3x2 Grid of all 5 players + Eligible count chip */}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                          gap: 8,
                        }}
                      >
                        {ROLES.map((role) => {
                          const p = hTeam.players[role];
                          const isFilled = filledRoles.has(role);
                          const isDupIgn = draftedIgns.has(p.ign.toLowerCase());
                          const dimmed = isFilled || isDupIgn;
                          const tier = getTierInfo(p.rating);
                          return (
                            <div
                              key={role}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 6,
                                padding: '7px 9px',
                                borderRadius: 8,
                                background: dimmed ? '#0c0c0f' : '#16161a',
                                border: dimmed
                                  ? '1px solid rgba(255, 255, 255, 0.05)'
                                  : '1px solid rgba(255, 255, 255, 0.09)',
                                opacity: dimmed ? 0.42 : 1,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                                <MiniPlayerAvatar
                                  playerId={p.id}
                                  ign={p.ign}
                                  borderColor={tier.border}
                                  textColor={tier.color}
                                  size={28}
                                />
                                <RoleIcon role={role} size={14} />
                                <div style={{ minWidth: 0 }}>
                                  <div
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 600,
                                      color: '#fafafa',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      textDecoration: isFilled ? 'line-through' : 'none',
                                    }}
                                  >
                                    {p.ign}
                                  </div>
                                  <div
                                    style={{
                                      fontFamily: "'JetBrains Mono', monospace",
                                      fontSize: 9.5,
                                      color: '#71717a',
                                    }}
                                  >
                                    {isFilled ? 'FILLED' : isDupIgn ? 'DUPLICATE' : ROLE_LABELS[role]}
                                  </div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                                <span
                                  style={{
                                    fontFamily: "'JetBrains Mono', monospace",
                                    fontSize: 10.5,
                                    fontWeight: 600,
                                    color: '#a1a1aa',
                                    whiteSpace: 'nowrap',
                                  }}
                                  title="Base 1-Year Annual Salary"
                                >
                                  ${getPlayerAnnualSalary(p.rating).toFixed(1)}M
                                </span>
                                <span
                                  title={`${tier.label} Tier`}
                                  style={{
                                    fontFamily: "'JetBrains Mono', monospace",
                                    fontSize: 10.5,
                                    fontWeight: 700,
                                    lineHeight: 1,
                                    padding: '4px 6px',
                                    borderRadius: 5,
                                    color: tier.color,
                                    background: tier.bg,
                                    border: `1px solid ${tier.border}`,
                                    flexShrink: 0,
                                  }}
                                >
                                  {tier.shortLabel}
                                </span>
                              </div>
                            </div>
                          );
                        })}

                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            alignItems: 'center',
                            padding: '7px 9px',
                            borderRadius: 8,
                            background: '#16161a',
                            border: '1px dashed rgba(255, 255, 255, 0.14)',
                            fontSize: 11,
                            color: '#e4e4e7',
                            fontWeight: 600,
                            textAlign: 'center',
                          }}
                        >
                          <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                            {availableCount} Open Slot{availableCount === 1 ? '' : 's'}
                          </span>
                          <span style={{ fontSize: 10, color: '#71717a', fontWeight: 500 }}>
                            Click card to pick
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reroll Button */}
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}>
                <button
                  type="button"
                  disabled={busy || myTeam.rerollsLeft <= 0}
                  onClick={handleReroll}
                  style={{
                    padding: '11px 24px',
                    borderRadius: 8,
                    border:
                      myTeam.rerollsLeft > 0
                        ? '1px solid rgba(255, 255, 255, 0.16)'
                        : '1px solid rgba(255, 255, 255, 0.07)',
                    background: myTeam.rerollsLeft > 0 ? '#18181b' : '#111114',
                    color: myTeam.rerollsLeft > 0 ? '#fafafa' : '#52525b',
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontWeight: 700,
                    fontSize: 13,
                    letterSpacing: '0.04em',
                    cursor: busy || myTeam.rerollsLeft <= 0 ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <RefreshCw size={14} />
                  <span>Reroll</span>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: '#a1a1aa' }}>
                    ({myTeam.rerollsLeft} left)
                  </span>
                </button>
              </div>
            </>
          )}

          {/* CASE D: PICK PLAYER FROM SELECTED HISTORICAL TEAM */}
          {!isDone && offer && selectedHistoricalTeam && (
            <div style={{ ...cardStyle, padding: 20 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginBottom: 16,
                  flexWrap: 'wrap',
                }}
              >
                <button
                  type="button"
                  onClick={() => setBrowseAllTeams(true)}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 7,
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    background: '#18181b',
                    color: '#fafafa',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <ArrowLeft size={14} />
                  Back to 3 Teams
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <HistoricalTeamCrest
                    teamName={selectedHistoricalTeam.teamName}
                    shortName={selectedHistoricalTeam.shortName}
                    primaryColor={selectedHistoricalTeam.primaryColor}
                    accentColor={selectedHistoricalTeam.accentColor}
                    size={38}
                  />
                  <div>
                    <div
                      style={{
                        fontFamily: "'Space Grotesk', sans-serif",
                        fontWeight: 700,
                        fontSize: 16,
                        color: '#fafafa',
                      }}
                    >
                      {selectedHistoricalTeam.teamName}{' '}
                      <span style={{ fontFamily: "'JetBrains Mono', monospace", color: '#a1a1aa' }}>
                        ({selectedHistoricalTeam.year})
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: '#a1a1aa' }}>
                      {selectedHistoricalTeam.region} · {selectedHistoricalTeam.worldsResult}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 12, color: '#a1a1aa', marginBottom: 12 }}>
                Choose a contract length to draft an available starter into your open role (Budget:{' '}
                <strong style={{ fontFamily: "'JetBrains Mono', monospace", color: '#6ee7b7' }}>
                  ${myTeam.budget.toFixed(1)}M
                </strong>
                ):
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {(() => {
                  const openRolesList = ROLES.filter((role) => !filledRoles.has(role));
                  const remainingOpenAfter = openRolesList.length - 1;
                  const minReserve = remainingOpenAfter * 0.8;
                  const contractOptions: Array<1 | 2 | 3> = [1, 2, 3];

                  return openRolesList.map((role) => {
                    const player = selectedHistoricalTeam.players[role];
                    const isDuplicate = draftedIgns.has(player.ign.toLowerCase());
                    return (
                      <div
                        key={role}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                          padding: 10,
                          borderRadius: 10,
                          background: '#16161a',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                        }}
                      >
                        <PlayerCard
                          player={player}
                          hideRating
                          disabled={busy || isDuplicate}
                          subtitle={
                            isDuplicate
                              ? 'Already on your roster — duplicate player disabled'
                              : `${selectedHistoricalTeam.teamName} '${String(selectedHistoricalTeam.year).slice(-2)} · ${ROLE_LABELS[role]}`
                          }
                        />

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                            gap: 8,
                          }}
                        >
                          {contractOptions.map((years) => {
                            const cost = getContractCost(player.rating, years);
                            const isEmergencyFallback = years === 1 && player.rating < 80;
                            const unaffordable =
                              !isEmergencyFallback && cost > myTeam.budget - minReserve + 0.001;
                            const btnDisabled = busy || isDuplicate || unaffordable;
                            const isLongest = years === 3;

                            return (
                              <button
                                key={years}
                                type="button"
                                disabled={btnDisabled}
                                onClick={() => void handlePickPlayer(role, years)}
                                title={
                                  isDuplicate
                                    ? `${player.ign} is already on your roster`
                                    : unaffordable
                                      ? `Costs $${cost.toFixed(1)}M (must keep $${minReserve.toFixed(1)}M reserve for remaining ${remainingOpenAfter} slot${remainingOpenAfter === 1 ? '' : 's'})`
                                      : years === 1
                                        ? `Sign for 1 year ($${cost.toFixed(1)}M) — expires after Year 1`
                                        : years === 2
                                          ? `Sign for 2 years ($${cost.toFixed(1)}M) — locked for 2 seasons`
                                          : `Sign for 3 years ($${cost.toFixed(1)}M) — locked for 3 seasons`
                                }
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: 7,
                                  border: btnDisabled
                                    ? '1px solid rgba(255, 255, 255, 0.06)'
                                    : isLongest
                                      ? '1px solid rgba(255, 255, 255, 0.24)'
                                      : '1px solid rgba(255, 255, 255, 0.12)',
                                  background: btnDisabled ? '#0c0c0f' : '#18181b',
                                  color: btnDisabled ? '#52525b' : '#fafafa',
                                  fontFamily: "'JetBrains Mono', monospace",
                                  fontWeight: 700,
                                  fontSize: 12,
                                  cursor: btnDisabled ? 'not-allowed' : 'pointer',
                                  opacity: btnDisabled ? 0.55 : 1,
                                  textAlign: 'center',
                                }}
                              >
                                {years}Y · ${cost.toFixed(1)}M
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT PANEL: LIVE MINIMAP & TEAM POWER RATING */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 74 }}>
          <div style={{ ...cardStyle, padding: 16 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <TeamBadge
                  logo={myTeam.logo}
                  tag={myTeam.tag}
                  teamName={myTeam.name}
                  useOfficialLogo={!myTeam.isHuman}
                  size={34}
                />
                <div>
                  <div
                    style={{
                      fontFamily: "'Space Grotesk', sans-serif",
                      fontWeight: 700,
                      fontSize: 14,
                      color: '#fafafa',
                    }}
                  >
                    {myTeam.name}
                  </div>
                  <div
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 11,
                      color: '#71717a',
                    }}
                  >
                    {filledRoles.size}/5 Starters Drafted
                  </div>
                </div>
              </div>
              {isDone ? (
                <span
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 16,
                    fontWeight: 700,
                    color: '#fafafa',
                  }}
                >
                  {myTeam.rating.totalOvr} OVR
                </span>
              ) : (
                <span
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 10.5,
                    fontWeight: 600,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: '#a1a1aa',
                    padding: '3px 8px',
                    borderRadius: 6,
                    background: '#16161a',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                  }}
                >
                  Drafting
                </span>
              )}
            </div>

            <RiftMinimap allyTeam={myTeam} hideRatings={!isDone} />
          </div>

          {/* Live Team Power Rating Card */}
          <div style={{ ...cardStyle, padding: 18 }}>
            <div
              style={{
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: 12.5,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#a1a1aa',
                marginBottom: 12,
              }}
            >
              Team Power Rating
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 10,
                marginBottom: isDone ? 14 : 10,
              }}
            >
              <div
                style={{
                  padding: '10px 8px',
                  borderRadius: 8,
                  background: '#16161a',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 10,
                    color: '#71717a',
                    fontWeight: 600,
                    marginBottom: 4,
                  }}
                >
                  TOTAL OVR
                </div>
                {isDone ? (
                  <div
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 24,
                      fontWeight: 700,
                      lineHeight: 1.1,
                      color: '#fafafa',
                    }}
                  >
                    {myTeam.rating.totalOvr}
                  </div>
                ) : (
                  <div
                    title="Revealed after Round 5"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 16,
                      fontWeight: 700,
                      lineHeight: 1.5,
                      color: '#71717a',
                    }}
                  >
                    <Lock size={13} />
                    ???
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: '10px 8px',
                  borderRadius: 8,
                  background: '#16161a',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 10,
                    color: '#71717a',
                    fontWeight: 600,
                    marginBottom: 4,
                  }}
                >
                  BASE AVG
                </div>
                {isDone ? (
                  <div
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 24,
                      fontWeight: 700,
                      lineHeight: 1.1,
                      color: '#e4e4e7',
                    }}
                  >
                    {myTeam.rating.baseAvg.toFixed(1)}
                  </div>
                ) : (
                  <div
                    title="Revealed after Round 5"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 16,
                      fontWeight: 700,
                      lineHeight: 1.5,
                      color: '#71717a',
                    }}
                  >
                    <Lock size={13} />
                    ???
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: '10px 8px',
                  borderRadius: 8,
                  background: '#16161a',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 10,
                    color: '#71717a',
                    fontWeight: 600,
                    marginBottom: 4,
                  }}
                >
                  SYNERGY
                </div>
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 24,
                    fontWeight: 700,
                    lineHeight: 1.1,
                    color: myTeam.rating.synergyBonus > 0 ? '#34d399' : '#71717a',
                  }}
                >
                  +{myTeam.rating.synergyBonus.toFixed(1)}
                </div>
              </div>
            </div>

            {!isDone && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  fontSize: 11,
                  color: '#71717a',
                  marginBottom: 12,
                }}
              >
                <Lock size={11} />
                <span>OVR revealed after Round 5</span>
              </div>
            )}

            {myTeam.rating.synergyNotes.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {myTeam.rating.synergyNotes.map((note, idx) => (
                  <span
                    key={`${note}-${idx}`}
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '4px 8px',
                      borderRadius: 6,
                      background: '#16161a',
                      border: '1px solid rgba(52, 211, 153, 0.3)',
                      color: '#6ee7b7',
                    }}
                  >
                    {note}
                  </span>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 12, color: '#71717a' }}>
                Draft teammates from the same org, Worlds year, or region to unlock Synergy bonuses.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Friend Roster Peek Modal */}
      {peekTeam && (
        <div
          onClick={() => setPeekTeamId(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            background: 'rgba(9, 9, 11, 0.82)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              ...cardStyle,
              width: '100%',
              maxWidth: 540,
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: 22,
              borderColor: 'rgba(255, 255, 255, 0.14)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <TeamBadge
                  logo={peekTeam.logo}
                  tag={peekTeam.tag}
                  teamName={peekTeam.name}
                  useOfficialLogo={!peekTeam.isHuman}
                  size={42}
                />
                <div>
                  <div
                    style={{
                      fontFamily: "'Space Grotesk', sans-serif",
                      fontWeight: 700,
                      fontSize: 16.5,
                      color: '#fafafa',
                    }}
                  >
                    {peekTeam.name}{' '}
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", color: '#a1a1aa' }}>
                      [{peekTeam.tag}]
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#a1a1aa' }}>
                    {peekTeam.ownerName ? `Manager: ${peekTeam.ownerName} · ` : ''}
                    {peekTeam.draftRound > 5 ? (
                      <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        OVR <strong style={{ color: '#fafafa' }}>{peekTeam.rating.totalOvr}</strong>{' '}
                        (Base {peekTeam.rating.baseAvg.toFixed(1)} + Syn +{peekTeam.rating.synergyBonus.toFixed(1)})
                      </span>
                    ) : (
                      <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        Drafting (R{peekTeam.draftRound}/5) · Syn{' '}
                        <strong style={{ color: '#34d399' }}>+{peekTeam.rating.synergyBonus.toFixed(1)}</strong> · OVR
                        locked
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPeekTeamId(null)}
                style={{
                  background: '#18181b',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: 8,
                  padding: 6,
                  color: '#a1a1aa',
                  cursor: 'pointer',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <RiftMinimap allyTeam={peekTeam} hideRatings={peekTeam.draftRound <= 5} />

            {peekTeam.rating.synergyNotes.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
                {peekTeam.rating.synergyNotes.map((note, idx) => (
                  <span
                    key={`${note}-${idx}`}
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '3px 8px',
                      borderRadius: 6,
                      background: '#16161a',
                      border: '1px solid rgba(52, 211, 153, 0.3)',
                      color: '#6ee7b7',
                    }}
                  >
                    {note}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
