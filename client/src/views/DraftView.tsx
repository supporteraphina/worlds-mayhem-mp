import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  Dices,
  Eye,
  RefreshCw,
  Search,
  Sparkles,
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
  background: 'linear-gradient(165deg, rgba(16, 27, 46, 0.94) 0%, rgba(8, 15, 28, 0.97) 100%)',
  border: '1px solid rgba(200, 170, 110, 0.34)',
  borderRadius: 12,
  boxShadow: '0 10px 28px rgba(0, 0, 0, 0.45)',
};

const MiniPlayerAvatar: React.FC<{
  playerId: string;
  ign: string;
  borderColor: string;
  textColor?: string;
  size?: number;
}> = ({ playerId, ign, borderColor, textColor = '#f0e6d2', size = 28 }) => {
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
          background: '#07101f',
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
        background: 'rgba(12, 22, 40, 0.95)',
        color: textColor,
        fontSize: Math.max(9, Math.round(size * 0.36)),
        fontWeight: 800,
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
  const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
  const filledRoles = new Set(ROLES.filter((r) => Boolean(myTeam.roster[r])));
  const draftedIgns = new Set(
    ROLES.map((r) => myTeam.roster[r]?.ign.toLowerCase()).filter(Boolean) as string[]
  );
  const takenByOtherManagers = new Set<string>();
  if (isFranchise) {
    for (const hid of room.humanTeamIds) {
      if (hid === myTeam.id) continue;
      const other = room.teams[hid];
      if (!other) continue;
      for (const r of ROLES) {
        const p = other.roster[r];
        if (p) takenByOtherManagers.add(p.ign.toLowerCase());
      }
      for (const b of other.bench ?? []) {
        takenByOtherManagers.add(b.ign.toLowerCase());
      }
    }
  }

  const scoutReportsLeft = myTeam.scoutReportsLeft ?? 0;
  const minHumanRound = Math.min(...humanTeams.map((t) => t.draftRound));
  const waitingForRoundSync = !isDone && !offer && myTeam.draftRound > minHumanRound;
  const friendsBehindRound = humanTeams.filter(
    (t) => t.id !== myTeam.id && t.draftRound <= minHumanRound
  );

  const headerSubtitle = isDone
    ? 'ROSTER COMPLETE — WAITING FOR FRIENDS'
    : waitingForRoundSync
      ? `ROUND ${minHumanRound} LOCKED — WAITING FOR OTHER MANAGERS`
      : !offer
        ? isFranchise
          ? `SPIN TO REVEAL CURRENT ${room.settings.homeLeague} PROS & ACADEMY PROSPECTS`
          : 'SPIN TO REVEAL 3 HISTORICAL WORLDS TEAMS'
        : !selectedHistoricalTeam
          ? isFranchise
            ? `SCOUT UPSIDE (${scoutReportsLeft} LEFT) OR SELECT A TEAM`
            : 'SELECT A TEAM'
          : 'CHOOSE YOUR PLAYER';

  const handleSpin = async () => {
    setBrowseAllTeams(false);
    await onAction('draft:spin', { code: room.code, playerId });
  };

  const handleReroll = async () => {
    setBrowseAllTeams(false);
    await onAction('draft:reroll', { code: room.code, playerId });
  };

  const handleScoutTeam = async (historicalTeamId: string) => {
    await onAction('draft:scoutTeam', {
      code: room.code,
      playerId,
      historicalTeamId,
    });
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
          marginBottom: 18,
          padding: '10px 14px',
          borderRadius: 10,
          background: 'rgba(8, 15, 28, 0.85)',
          border: '1px solid rgba(200, 170, 110, 0.25)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#94a3b8',
            marginRight: 4,
          }}
        >
          <Users size={14} color="#c8aa6e" />
          Managers:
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
                gap: 9,
                padding: '6px 12px',
                borderRadius: 999,
                border: isMe
                  ? '1px solid rgba(10, 200, 185, 0.7)'
                  : teamDone
                    ? '1px solid rgba(52, 211, 153, 0.5)'
                    : '1px solid rgba(200, 170, 110, 0.3)',
                background: isMe
                  ? 'rgba(10, 200, 185, 0.14)'
                  : 'rgba(15, 27, 48, 0.85)',
                color: '#f0e6d2',
                cursor: 'pointer',
                fontSize: 12,
              }}
            >
              <TeamBadge
                logo={team.logo}
                tag={team.tag}
                teamName={team.name}
                useOfficialLogo={!team.isHuman}
                size={24}
              />
              <span style={{ fontWeight: 700 }}>{team.name}</span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: teamDone
                    ? 'rgba(16, 185, 129, 0.2)'
                    : 'rgba(200, 170, 110, 0.16)',
                  color: teamDone ? '#6ee7b7' : '#e6cb8e',
                }}
              >
                {teamDone ? 'DONE ✓' : `R${team.draftRound}/5`}
              </span>
              {teamDone && (
                <span
                  style={{
                    fontFamily: "'Bebas Neue', sans-serif",
                    fontSize: 15,
                    letterSpacing: '0.06em',
                    color: '#38bdf8',
                  }}
                >
                  {team.rating.totalOvr} OVR
                </span>
              )}
              <Eye size={13} color="#94a3b8" />
            </button>
          );
        })}
      </div>

      {/* Iconic Worlds Mayhem Header Band */}
      <div
        className="hex-card"
        style={{
          ...cardStyle,
          padding: '16px 24px',
          marginBottom: 22,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          background:
            'linear-gradient(90deg, rgba(16, 27, 46, 0.96) 0%, rgba(200, 170, 110, 0.12) 50%, rgba(16, 27, 46, 0.96) 100%)',
          borderColor: 'rgba(200, 170, 110, 0.5)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              padding: '6px 14px',
              borderRadius: 8,
              background: isDone ? 'rgba(16, 185, 129, 0.2)' : 'rgba(200, 170, 110, 0.2)',
              border: isDone ? '1px solid #34d399' : '1px solid #c8aa6e',
              fontFamily: "'Bebas Neue', sans-serif",
              fontSize: 22,
              letterSpacing: '0.1em',
              color: isDone ? '#6ee7b7' : '#f5dfa4',
              lineHeight: 1,
            }}
          >
            {isDone ? '5 / 5 COMPLETE' : `ROUND ${myTeam.draftRound} / 5`}
          </div>
          <div>
            <div
              style={{
                fontFamily: "'Cinzel', serif",
                fontSize: 19,
                fontWeight: 800,
                letterSpacing: '0.07em',
                color: '#f0e6d2',
              }}
            >
              {headerSubtitle}
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              {isDone
                ? 'All 5 starting roles locked in. Pre-Spring Transfer Market opens once everyone finishes.'
                : 'Pick 1 player per round from Worlds 2013–2025 legends. Match team/year/region for Synergy OVR!'}
            </div>
            {!isDone && (
              <div style={{ fontSize: 11, color: '#c8aa6e', marginTop: 3, fontWeight: 600 }}>
                1Y = 1x (expires after Year 1) · 2Y = 1.5x · 3Y = 2x (locked 3 yrs)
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
                padding: '7px 13px',
                borderRadius: 8,
                background: 'rgba(6, 13, 24, 0.85)',
                border: '1px solid rgba(52, 211, 153, 0.45)',
                fontSize: 12,
                color: '#cbd5e1',
              }}
            >
              <Coins size={14} color="#facc15" />
              Budget:{' '}
              <strong
                style={{
                  color: '#6ee7b7',
                  fontFamily: "'Bebas Neue', sans-serif",
                  fontSize: 17,
                  letterSpacing: '0.05em',
                  lineHeight: 1,
                }}
              >
                ${myTeam.budget.toFixed(1)}M
              </strong>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 13px',
                borderRadius: 8,
                background: 'rgba(6, 13, 24, 0.78)',
                border: '1px solid rgba(10, 200, 185, 0.35)',
                fontSize: 12,
                color: '#cbd5e1',
              }}
            >
              <RefreshCw size={14} color="#0ac8b9" />
              Rerolls Left: <strong style={{ color: '#5eead4' }}>{myTeam.rerollsLeft}</strong>
            </div>
          </div>
        )}
      </div>

      {/* Main Split Layout: Left Draft Stage | Right Minimap & OVR */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.38fr) minmax(320px, 1fr)',
          gap: 24,
          alignItems: 'start',
        }}
      >
        {/* LEFT PANEL */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* CASE A: DRAFT COMPLETE */}
          {isDone && (
            <div
              className="hex-card"
              style={{
                ...cardStyle,
                padding: 24,
                borderColor: 'rgba(52, 211, 153, 0.5)',
                background:
                  'radial-gradient(circle at top, rgba(16, 185, 129, 0.14) 0%, rgba(11, 20, 36, 0.97) 65%)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
                <CheckCircle2 size={28} color="#34d399" />
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontFamily: "'Cinzel', serif",
                      fontSize: 22,
                      color: '#f0e6d2',
                    }}
                  >
                    {myTeam.name} Roster Locked!
                  </h2>
                  <div style={{ fontSize: 13, color: '#94a3b8' }}>
                    Base Avg {myTeam.rating.baseAvg.toFixed(1)} + Synergy +
                    {myTeam.rating.synergyBonus.toFixed(1)} ={' '}
                    <strong style={{ color: '#facc15' }}>{myTeam.rating.totalOvr} Total OVR</strong>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
                {ROLES.map((role) => {
                  const p = myTeam.roster[role];
                  if (!p) return null;
                  return <PlayerCard key={p.id} player={p} compact />;
                })}
              </div>

              {pendingFriends.length > 0 ? (
                <div
                  style={{
                    padding: '12px 16px',
                    borderRadius: 10,
                    background: 'rgba(10, 200, 185, 0.1)',
                    border: '1px solid rgba(10, 200, 185, 0.35)',
                    color: '#99f6e4',
                    fontSize: 13,
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <Sparkles size={16} />
                  Waiting for {pendingFriends.map((f) => `${f.name} (R${f.draftRound}/5)`).join(', ')}...
                </div>
              ) : (
                <div
                  style={{
                    padding: '12px 16px',
                    borderRadius: 10,
                    background: 'rgba(200, 170, 110, 0.14)',
                    border: '1px solid rgba(200, 170, 110, 0.4)',
                    color: '#f5dfa4',
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  All managers finished! Advancing to Pre-Spring Transfer Market...
                </div>
              )}
            </div>
          )}

          {/* CASE B0: WAITING FOR OTHER MANAGERS TO FINISH CURRENT ROUND */}
          {waitingForRoundSync && (
            <div
              className="hex-card"
              style={{
                ...cardStyle,
                padding: '46px 28px',
                textAlign: 'center',
                background:
                  'radial-gradient(ellipse at center, rgba(10, 200, 185, 0.12) 0%, rgba(11, 20, 36, 0.96) 65%)',
                borderColor: 'rgba(10, 200, 185, 0.45)',
              }}
            >
              <div
                style={{
                  width: 64,
                  height: 64,
                  margin: '0 auto 16px',
                  borderRadius: '50%',
                  background: 'rgba(52, 211, 153, 0.14)',
                  border: '2px solid rgba(52, 211, 153, 0.55)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#34d399',
                }}
              >
                <CheckCircle2 size={32} />
              </div>

              <h2
                style={{
                  margin: '0 0 10px',
                  fontFamily: "'Cinzel', serif",
                  fontSize: 22,
                  color: '#f0e6d2',
                  letterSpacing: '0.07em',
                }}
              >
                ROUND {minHumanRound} PICK LOCKED
              </h2>
              <p
                style={{
                  margin: '0 auto 20px',
                  maxWidth: 460,
                  fontSize: 14,
                  color: '#94a3b8',
                  lineHeight: 1.6,
                }}
              >
                Synchronized draft is active so every manager drafts Round {myTeam.draftRound} at the
                same time. Waiting for{' '}
                <strong style={{ color: '#5eead4' }}>
                  {friendsBehindRound.map((f) => f.name).join(', ')}
                </strong>{' '}
                to finish Round {minHumanRound}...
              </p>
            </div>
          )}

          {/* CASE B: NEED TO SPIN */}
          {!isDone && !offer && !waitingForRoundSync && (
            <div
              className="hex-card"
              style={{
                ...cardStyle,
                padding: '54px 28px',
                textAlign: 'center',
                background:
                  'radial-gradient(ellipse at center, rgba(10, 200, 185, 0.14) 0%, rgba(11, 20, 36, 0.96) 65%)',
                borderColor: 'rgba(200, 170, 110, 0.5)',
              }}
            >
              <div
                style={{
                  width: 72,
                  height: 72,
                  margin: '0 auto 18px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, rgba(200, 170, 110, 0.2), rgba(10, 200, 185, 0.2))',
                  border: '2px solid rgba(200, 170, 110, 0.6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f5dfa4',
                  boxShadow: '0 0 30px rgba(10, 200, 185, 0.25)',
                }}
              >
                <Dices size={34} />
              </div>

              <h2
                style={{
                  margin: '0 0 10px',
                  fontFamily: "'Cinzel', serif",
                  fontSize: 24,
                  color: '#f0e6d2',
                  letterSpacing: '0.07em',
                }}
              >
                {isFranchise
                  ? `ROUND ${myTeam.draftRound} ${room.settings.homeLeague} DRAFT`
                  : `ROUND ${myTeam.draftRound} WORLDS SPIN`}
              </h2>
              <p style={{ margin: '0 auto 28px', maxWidth: 440, fontSize: 14, color: '#94a3b8', lineHeight: 1.6 }}>
                {isFranchise
                  ? `Reveal current ${room.settings.homeLeague} pro rosters and high-upside regional prospects. Use Scout Upside to inspect potential ceilings before drafting.`
                  : 'Draw 3 iconic World Championship rosters from 2013 to 2025. Choose 1 team, then draft 1 player for an open role on your minimap.'}
              </p>

              <button
                type="button"
                disabled={busy}
                onClick={handleSpin}
                style={{
                  padding: '16px 46px',
                  borderRadius: 10,
                  border: '1.5px solid #f5dfa4',
                  background: 'linear-gradient(135deg, #c8aa6e 0%, #0ac8b9 100%)',
                  color: '#06111e',
                  fontFamily: "'Cinzel', serif",
                  fontWeight: 900,
                  fontSize: 18,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  cursor: busy ? 'not-allowed' : 'pointer',
                  boxShadow: '0 0 32px rgba(10, 200, 185, 0.35), 0 0 20px rgba(200, 170, 110, 0.3)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <Sparkles size={20} />
                {busy ? 'Spinning...' : 'SPIN'}
              </button>
              <div style={{ marginTop: 12, fontSize: 12, color: '#a09b8c' }}>
                Reveal 3 Historical Worlds Teams
              </div>
            </div>
          )}

          {/* CASE C: CHOOSE 1 OF 3 HISTORICAL TEAMS */}
          {!isDone && offer && !selectedHistoricalTeam && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {offer.teams.map((hTeam, teamIdx) => {
                  const availableCount = ROLES.filter((role) => {
                    const ign = hTeam.players[role].ign.toLowerCase();
                    return (
                      !filledRoles.has(role) &&
                      !draftedIgns.has(ign) &&
                      !takenByOtherManagers.has(ign)
                    );
                  }).length;

                  return (
                    <div
                      key={hTeam.id}
                      className="hex-card hex-card-interactive anim-spin-reveal"
                      onClick={() => {
                        if (!busy && availableCount > 0) void handleSelectTeam(hTeam.id);
                      }}
                      style={{
                        ...cardStyle,
                        position: 'relative',
                        padding: 18,
                        cursor: busy || availableCount === 0 ? 'not-allowed' : 'pointer',
                        borderColor: 'rgba(200, 170, 110, 0.45)',
                        animationDelay: `${teamIdx * 75}ms`,
                        opacity: availableCount === 0 ? 0.55 : 1,
                      }}
                    >
                      {/* Decorative Gold Corner Brackets */}
                      <span
                        style={{
                          position: 'absolute',
                          top: 6,
                          left: 6,
                          width: 10,
                          height: 10,
                          borderTop: '2px solid #c8aa6e',
                          borderLeft: '2px solid #c8aa6e',
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: 6,
                          right: 6,
                          width: 10,
                          height: 10,
                          borderTop: '2px solid #c8aa6e',
                          borderRight: '2px solid #c8aa6e',
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          bottom: 6,
                          left: 6,
                          width: 10,
                          height: 10,
                          borderBottom: '2px solid #c8aa6e',
                          borderLeft: '2px solid #c8aa6e',
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          bottom: 6,
                          right: 6,
                          width: 10,
                          height: 10,
                          borderBottom: '2px solid #c8aa6e',
                          borderRight: '2px solid #c8aa6e',
                        }}
                      />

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
                            size={46}
                          />
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  fontFamily: "'Cinzel', serif",
                                  fontWeight: 800,
                                  fontSize: 17,
                                  color: '#f0e6d2',
                                }}
                              >
                                {hTeam.teamName}
                              </span>
                              <span
                                style={{
                                  fontFamily: "'Bebas Neue', sans-serif",
                                  fontSize: 16,
                                  letterSpacing: '0.08em',
                                  color:
                                    isFranchise && hTeam.id.startsWith('regen-team-')
                                      ? '#f5dfa4'
                                      : '#0ac8b9',
                                  background:
                                    isFranchise && hTeam.id.startsWith('regen-team-')
                                      ? 'rgba(200, 170, 110, 0.18)'
                                      : 'rgba(10, 200, 185, 0.14)',
                                  padding: '1px 8px',
                                  borderRadius: 4,
                                }}
                              >
                                {isFranchise
                                  ? hTeam.id.startsWith('regen-team-')
                                    ? 'PROSPECTS'
                                    : 'CURRENT'
                                  : hTeam.year}
                              </span>
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 800,
                                  color: '#cbd5e1',
                                  background: 'rgba(148, 163, 184, 0.16)',
                                  padding: '2px 7px',
                                  borderRadius: 4,
                                }}
                              >
                                {hTeam.region}
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: '#c8aa6e', marginTop: 2, fontWeight: 600 }}>
                              {hTeam.worldsResult}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          {isFranchise && (() => {
                            const isTeamScouted = ROLES.every((r) => Boolean(hTeam.players[r].scouted));
                            return (
                              <button
                                type="button"
                                disabled={busy || isTeamScouted || scoutReportsLeft <= 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleScoutTeam(hTeam.id);
                                }}
                                title={
                                  isTeamScouted
                                    ? 'All 5 players on this team have been scouted'
                                    : scoutReportsLeft <= 0
                                      ? 'No Scout Reports left this draft'
                                      : 'Reveal exact Potential ceiling & Upside Grade for all 5 players'
                                }
                                style={{
                                  padding: '6px 11px',
                                  borderRadius: 6,
                                  background: isTeamScouted
                                    ? 'rgba(52, 211, 153, 0.14)'
                                    : scoutReportsLeft > 0
                                      ? 'rgba(10, 200, 185, 0.16)'
                                      : 'rgba(15, 23, 42, 0.5)',
                                  border: isTeamScouted
                                    ? '1px solid rgba(52, 211, 153, 0.45)'
                                    : scoutReportsLeft > 0
                                      ? '1px solid rgba(10, 200, 185, 0.55)'
                                      : '1px solid rgba(148, 163, 184, 0.2)',
                                  color: isTeamScouted
                                    ? '#6ee7b7'
                                    : scoutReportsLeft > 0
                                      ? '#5eead4'
                                      : '#64748b',
                                  fontSize: 11,
                                  fontWeight: 800,
                                  letterSpacing: '0.06em',
                                  textTransform: 'uppercase',
                                  cursor:
                                    busy || isTeamScouted || scoutReportsLeft <= 0
                                      ? 'not-allowed'
                                      : 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                }}
                              >
                                <Search size={12} />
                                {isTeamScouted ? 'Scouted ✓' : `Scout Upside (${scoutReportsLeft})`}
                              </button>
                            );
                          })()}

                          <span
                            style={{
                              padding: '6px 12px',
                              borderRadius: 6,
                              background: 'rgba(200, 170, 110, 0.18)',
                              border: '1px solid rgba(200, 170, 110, 0.5)',
                              color: '#f5dfa4',
                              fontSize: 11,
                              fontWeight: 800,
                              letterSpacing: '0.07em',
                              textTransform: 'uppercase',
                            }}
                          >
                            Select Team →
                          </span>
                        </div>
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
                          const isTakenByOther = takenByOtherManagers.has(p.ign.toLowerCase());
                          const dimmed = isFilled || isDupIgn || isTakenByOther;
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
                                background: dimmed
                                  ? 'rgba(6, 12, 24, 0.4)'
                                  : 'rgba(6, 13, 24, 0.85)',
                                border: dimmed
                                  ? '1px solid rgba(148, 163, 184, 0.14)'
                                  : `1px solid ${tier.border}`,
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
                                      fontWeight: 700,
                                      color: '#f0e6d2',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      textDecoration:
                                        isFilled || isTakenByOther ? 'line-through' : 'none',
                                    }}
                                  >
                                    {p.ign}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: 9,
                                      color: isTakenByOther ? '#f87171' : '#94a3b8',
                                      fontWeight: isTakenByOther ? 800 : 400,
                                    }}
                                  >
                                    {isFilled
                                      ? 'FILLED'
                                      : isTakenByOther
                                        ? 'TAKEN'
                                        : isDupIgn
                                          ? 'DUPLICATE'
                                          : isFranchise && p.age
                                            ? `${ROLE_LABELS[role]} · ${p.age}y`
                                            : ROLE_LABELS[role]}
                                  </div>
                                  {isFranchise && !isFilled && !isTakenByOther && !isDupIgn && (
                                    <div
                                      style={{
                                        fontSize: 9,
                                        marginTop: 1,
                                        fontWeight: 800,
                                        color: p.scouted
                                          ? (p.potential ?? 0) >= 94
                                            ? '#facc15'
                                            : (p.potential ?? 0) >= 91
                                              ? '#5eead4'
                                              : (p.potential ?? 0) >= 88
                                                ? '#6ee7b7'
                                                : '#cbd5e1'
                                          : '#64748b',
                                      }}
                                    >
                                      {p.scouted && p.potential
                                        ? `${p.scoutGrade ?? 'A'} · ${p.potential} POT`
                                        : 'Upside: ???'}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 700,
                                    color: '#94a3b8',
                                    whiteSpace: 'nowrap',
                                  }}
                                  title="Base 1-Year Annual Salary"
                                >
                                  ${getPlayerAnnualSalary(p.rating).toFixed(1)}M
                                </span>
                                <span
                                  title={`${tier.label} Tier`}
                                  style={{
                                    fontFamily: "'Bebas Neue', sans-serif",
                                    fontSize: 13,
                                    letterSpacing: '0.06em',
                                    lineHeight: 1,
                                    padding: '4px 7px',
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
                            background: 'rgba(10, 200, 185, 0.08)',
                            border: '1px dashed rgba(10, 200, 185, 0.3)',
                            fontSize: 11,
                            color: '#5eead4',
                            fontWeight: 700,
                            textAlign: 'center',
                          }}
                        >
                          <span>{availableCount} Open Slot{availableCount === 1 ? '' : 's'}</span>
                          <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 500 }}>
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
                    padding: '12px 28px',
                    borderRadius: 8,
                    border:
                      myTeam.rerollsLeft > 0
                        ? '1px solid rgba(10, 200, 185, 0.65)'
                        : '1px solid rgba(148, 163, 184, 0.25)',
                    background:
                      myTeam.rerollsLeft > 0
                        ? 'rgba(10, 200, 185, 0.14)'
                        : 'rgba(15, 23, 42, 0.6)',
                    color: myTeam.rerollsLeft > 0 ? '#5eead4' : '#64748b',
                    fontWeight: 800,
                    fontSize: 13,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    cursor: busy || myTeam.rerollsLeft <= 0 ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <RefreshCw size={15} />
                  REROLL ({myTeam.rerollsLeft} left)
                </button>
              </div>
            </>
          )}

          {/* CASE D: PICK PLAYER FROM SELECTED HISTORICAL TEAM */}
          {!isDone && offer && selectedHistoricalTeam && (
            <div className="hex-card" style={{ ...cardStyle, padding: 20 }}>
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
                    border: '1px solid rgba(200, 170, 110, 0.4)',
                    background: 'rgba(6, 13, 24, 0.78)',
                    color: '#e6cb8e',
                    fontSize: 12,
                    fontWeight: 700,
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
                        fontFamily: "'Cinzel', serif",
                        fontWeight: 800,
                        fontSize: 16,
                        color: '#f0e6d2',
                      }}
                    >
                      {selectedHistoricalTeam.teamName} ({selectedHistoricalTeam.year})
                    </div>
                    <div style={{ fontSize: 11, color: '#c8aa6e' }}>
                      {selectedHistoricalTeam.region} · {selectedHistoricalTeam.worldsResult}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 12 }}>
                Choose a contract length to draft an available starter into your open role (Budget:{' '}
                <strong style={{ color: '#6ee7b7' }}>${myTeam.budget.toFixed(1)}M</strong>):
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
                    const isTakenByOther = takenByOtherManagers.has(player.ign.toLowerCase());
                    const isBlocked = isDuplicate || isTakenByOther;
                    return (
                      <div
                        key={role}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                          padding: 10,
                          borderRadius: 10,
                          background: 'rgba(6, 13, 24, 0.65)',
                          border: '1px solid rgba(200, 170, 110, 0.22)',
                        }}
                      >
                        <PlayerCard
                          player={player}
                          hideRating
                          disabled={busy || isBlocked}
                          subtitle={
                            isTakenByOther
                              ? 'Already drafted by another manager — unavailable'
                              : isDuplicate
                                ? 'Already on your roster — duplicate player disabled'
                                : isFranchise
                                  ? `${selectedHistoricalTeam.teamName} · ${ROLE_LABELS[role]}${player.age ? ` · Age ${player.age}` : ''}${
                                      player.scouted && player.potential
                                        ? ` · ${player.scoutGrade ?? 'A'} Upside (${player.potential} POT)`
                                        : ' · Unscouted Upside'
                                    }`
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
                            const btnDisabled = busy || isBlocked || unaffordable;
                            const isLongest = years === 3;
                            const isMid = years === 2;

                            return (
                              <button
                                key={years}
                                type="button"
                                disabled={btnDisabled}
                                onClick={() => void handlePickPlayer(role, years)}
                                title={
                                  isTakenByOther
                                    ? `${player.ign} has already been drafted by another manager`
                                    : isDuplicate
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
                                    ? '1px solid rgba(148, 163, 184, 0.2)'
                                    : isLongest
                                      ? '1px solid rgba(10, 200, 185, 0.65)'
                                      : isMid
                                        ? '1px solid rgba(200, 170, 110, 0.6)'
                                        : '1px solid rgba(148, 163, 184, 0.45)',
                                  background: btnDisabled
                                    ? 'rgba(15, 23, 42, 0.5)'
                                    : isLongest
                                      ? 'rgba(10, 200, 185, 0.16)'
                                      : isMid
                                        ? 'rgba(200, 170, 110, 0.16)'
                                        : 'rgba(30, 41, 59, 0.72)',
                                  color: btnDisabled
                                    ? '#64748b'
                                    : isLongest
                                      ? '#5eead4'
                                      : isMid
                                        ? '#f5dfa4'
                                        : '#e2e8f0',
                                  fontWeight: 800,
                                  fontSize: 12,
                                  letterSpacing: '0.03em',
                                  cursor: btnDisabled ? 'not-allowed' : 'pointer',
                                  opacity: btnDisabled ? 0.55 : 1,
                                  textAlign: 'center',
                                }}
                              >
                                {years} Yr · ${cost.toFixed(1)}M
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 76 }}>
          <div className="hex-card" style={{ ...cardStyle, padding: 16 }}>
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
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#f0e6d2' }}>
                    {myTeam.name}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>
                    {filledRoles.size} / 5 Starters Drafted
                  </div>
                </div>
              </div>
              {isDone ? (
                <span
                  style={{
                    fontFamily: "'Bebas Neue', sans-serif",
                    fontSize: 22,
                    color: '#c8aa6e',
                    letterSpacing: '0.06em',
                  }}
                >
                  {myTeam.rating.totalOvr} OVR
                </span>
              ) : (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: '#94a3b8',
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: 'rgba(148, 163, 184, 0.12)',
                    border: '1px solid rgba(148, 163, 184, 0.24)',
                  }}
                >
                  Drafting...
                </span>
              )}
            </div>

            <RiftMinimap allyTeam={myTeam} hideRatings={!isDone} />
          </div>

          {/* Live Team Power Rating Card */}
          <div className="hex-card" style={{ ...cardStyle, padding: 18 }}>
            <div
              style={{
                fontFamily: "'Cinzel', serif",
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: '0.1em',
                color: '#c8aa6e',
                marginBottom: 12,
              }}
            >
              TEAM POWER RATING
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 10,
                marginBottom: isDone ? 14 : 8,
              }}
            >
              <div
                style={{
                  padding: '10px 8px',
                  borderRadius: 8,
                  background: 'rgba(6, 13, 24, 0.78)',
                  border: isDone
                    ? '1px solid rgba(200, 170, 110, 0.35)'
                    : '1px dashed rgba(200, 170, 110, 0.28)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 700 }}>TOTAL OVR</div>
                {isDone ? (
                  <div
                    style={{
                      fontFamily: "'Bebas Neue', sans-serif",
                      fontSize: 30,
                      lineHeight: 1.05,
                      color: '#facc15',
                    }}
                  >
                    {myTeam.rating.totalOvr}
                  </div>
                ) : (
                  <div
                    title="Revealed after Round 5"
                    style={{
                      fontFamily: "'Bebas Neue', sans-serif",
                      fontSize: 24,
                      lineHeight: 1.3,
                      color: '#94a3b8',
                      letterSpacing: '0.08em',
                    }}
                  >
                    🔒 ???
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: '10px 8px',
                  borderRadius: 8,
                  background: 'rgba(6, 13, 24, 0.78)',
                  border: isDone
                    ? '1px solid rgba(148, 163, 184, 0.2)'
                    : '1px dashed rgba(148, 163, 184, 0.22)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 700 }}>BASE AVG</div>
                {isDone ? (
                  <div
                    style={{
                      fontFamily: "'Bebas Neue', sans-serif",
                      fontSize: 30,
                      lineHeight: 1.05,
                      color: '#f0e6d2',
                    }}
                  >
                    {myTeam.rating.baseAvg.toFixed(1)}
                  </div>
                ) : (
                  <div
                    title="Revealed after Round 5"
                    style={{
                      fontFamily: "'Bebas Neue', sans-serif",
                      fontSize: 24,
                      lineHeight: 1.3,
                      color: '#94a3b8',
                      letterSpacing: '0.08em',
                    }}
                  >
                    🔒 ???
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: '10px 8px',
                  borderRadius: 8,
                  background: 'rgba(6, 13, 24, 0.78)',
                  border: '1px solid rgba(10, 200, 185, 0.35)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 700 }}>SYNERGY</div>
                <div
                  style={{
                    fontFamily: "'Bebas Neue', sans-serif",
                    fontSize: 30,
                    lineHeight: 1.05,
                    color: myTeam.rating.synergyBonus > 0 ? '#0ac8b9' : '#64748b',
                  }}
                >
                  +{myTeam.rating.synergyBonus.toFixed(1)}
                </div>
              </div>
            </div>

            {!isDone && (
              <div
                style={{
                  fontSize: 11,
                  color: '#a09b8c',
                  textAlign: 'center',
                  marginBottom: 12,
                  letterSpacing: '0.03em',
                }}
              >
                🔒 Revealed after Round 5
              </div>
            )}

            {myTeam.rating.synergyNotes.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {myTeam.rating.synergyNotes.map((note, idx) => (
                  <span
                    key={`${note}-${idx}`}
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '4px 9px',
                      borderRadius: 999,
                      background: 'rgba(10, 200, 185, 0.14)',
                      border: '1px solid rgba(10, 200, 185, 0.38)',
                      color: '#5eead4',
                    }}
                  >
                    ✦ {note}
                  </span>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 12, color: '#64748b' }}>
                Draft teammates from the same org, Worlds year, or region to unlock Synergy bonuses!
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
            background: 'rgba(3, 8, 18, 0.78)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            className="hex-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              ...cardStyle,
              width: '100%',
              maxWidth: 540,
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: 22,
              borderColor: 'rgba(200, 170, 110, 0.55)',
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
                  <div style={{ fontFamily: "'Cinzel', serif", fontWeight: 800, fontSize: 17, color: '#f0e6d2' }}>
                    {peekTeam.name} [{peekTeam.tag}]
                  </div>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>
                    {peekTeam.ownerName ? `Manager: ${peekTeam.ownerName} · ` : ''}
                    {peekTeam.draftRound > 5 ? (
                      <>
                        Total OVR: <strong style={{ color: '#facc15' }}>{peekTeam.rating.totalOvr}</strong>{' '}
                        (Base {peekTeam.rating.baseAvg.toFixed(1)} + Syn +{peekTeam.rating.synergyBonus.toFixed(1)})
                      </>
                    ) : (
                      <>
                        Drafting (R{peekTeam.draftRound}/5) · Syn{' '}
                        <strong style={{ color: '#0ac8b9' }}>+{peekTeam.rating.synergyBonus.toFixed(1)}</strong> · 🔒 OVR
                        revealed after Round 5
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPeekTeamId(null)}
                style={{
                  background: 'rgba(148, 163, 184, 0.14)',
                  border: '1px solid rgba(148, 163, 184, 0.28)',
                  borderRadius: 8,
                  padding: 6,
                  color: '#cbd5e1',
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
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 9px',
                      borderRadius: 999,
                      background: 'rgba(10, 200, 185, 0.14)',
                      border: '1px solid rgba(10, 200, 185, 0.35)',
                      color: '#5eead4',
                    }}
                  >
                    ✦ {note}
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
