import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Coins,
  Dices,
  Eye,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { CompetitorTeam, ROLE_LABELS, ROLES, Role, RoomState } from '@shared/types';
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

const FONT_DISPLAY = "'Barlow Condensed', system-ui, sans-serif";
const FONT_BODY = "'Plus Jakarta Sans', system-ui, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";

const SURFACE_1: React.CSSProperties = {
  background: '#111824',
  border: '1px solid #1E2A3B',
  borderRadius: 10,
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
};

const MiniPlayerAvatar: React.FC<{
  playerId: string;
  ign: string;
  borderColor: string;
  bgTint?: string;
  textColor?: string;
  size?: number;
}> = ({ playerId, ign, borderColor, bgTint = '#182232', textColor = '#F1F5FA', size = 28 }) => {
  const src = getPlayerPhotoUrl(playerId, ign);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const showImg = Boolean(src) && failedSrc !== src;
  const isLoaded = Boolean(src) && loadedSrc === src;
  const initials = ign.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || '?';

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: '50%',
        border: `1.5px solid ${borderColor}`,
        background: `radial-gradient(circle at 30% 25%, ${bgTint}, #0B1018 85%)`,
        color: textColor,
        fontFamily: FONT_DISPLAY,
        fontSize: Math.max(10, Math.round(size * 0.4)),
        fontWeight: 700,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      <span aria-hidden={isLoaded} style={{ lineHeight: 1 }}>
        {initials}
      </span>
      {showImg && src && (
        <img
          src={src}
          alt={ign}
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedSrc(src)}
          onError={() => setFailedSrc(src)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'top center',
            display: 'block',
            opacity: isLoaded ? 1 : 0,
            transition: 'opacity 0.16s ease',
          }}
        />
      )}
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
  const [expandedPick, setExpandedPick] = useState<{ teamId: string; role: Role } | null>(null);

  const humanTeams = useMemo(
    () => room.humanTeamIds.map((id) => room.teams[id]).filter(Boolean),
    [room.humanTeamIds, room.teams]
  );

  // Auto-scroll to top on every draft round transition
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setExpandedPick(null);
  }, [myTeam?.draftRound]);

  // Reset inline expanded row whenever a new 3-team offer arrives (spin / reroll)
  const offerKey = myTeam?.currentDraftOffer?.teams.map((t) => t.id).join(',') ?? '';
  useEffect(() => {
    setExpandedPick(null);
  }, [offerKey]);

  const peekTeam = peekTeamId ? room.teams[peekTeamId] ?? null : null;

  if (!myTeam) {
    return (
      <div
        style={{
          ...SURFACE_1,
          maxWidth: 720,
          margin: '32px auto',
          padding: 24,
          textAlign: 'center',
          color: '#97A9C2',
          fontFamily: FONT_BODY,
          fontSize: 14,
        }}
      >
        Spectating draft...
      </div>
    );
  }

  const isDone = myTeam.draftRound > 5;
  const offer = myTeam.currentDraftOffer;

  const filledRoles = new Set(ROLES.filter((r) => Boolean(myTeam.roster[r])));
  const openRolesList = ROLES.filter((r) => !filledRoles.has(r));
  const remainingOpenAfter = Math.max(0, openRolesList.length - 1);
  const minReserve = remainingOpenAfter * 0.8;
  const draftedIgns = new Set(
    ROLES.map((r) => myTeam.roster[r]?.ign.toLowerCase()).filter(Boolean) as string[]
  );

  const handleSpin = async () => {
    setExpandedPick(null);
    await onAction('draft:spin', { code: room.code, playerId });
  };

  const handleReroll = async () => {
    setExpandedPick(null);
    await onAction('draft:reroll', { code: room.code, playerId });
  };

  const handleInlinePick = async (
    historicalTeamId: string,
    role: Role,
    contractYears: 1 | 2 | 3
  ) => {
    if (busy) return;
    if (offer?.selectedTeamId !== historicalTeamId) {
      const selected = await onAction('draft:selectTeam', {
        code: room.code,
        playerId,
        historicalTeamId,
      });
      if (!selected) return;
    }
    const picked = await onAction('draft:pickPlayer', {
      code: room.code,
      playerId,
      role,
      contractYears,
    });
    if (picked) {
      setExpandedPick(null);
    }
  };

  const pendingFriends = humanTeams.filter((t) => t.draftRound <= 5 && t.id !== myTeam.id);
  const contractOptions: Array<1 | 2 | 3> = [1, 2, 3];

  return (
    <div style={{ maxWidth: 1380, margin: '0 auto', padding: '12px 18px 40px', fontFamily: FONT_BODY }}>
      {/* Single Compact Broadcast Header Bar */}
      <div
        style={{
          ...SURFACE_1,
          padding: '10px 16px',
          marginBottom: 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        {/* Left: Round & Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: isDone ? '#22C58B' : '#1D7AFC',
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontFamily: FONT_DISPLAY,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.02em',
              color: '#F1F5FA',
              lineHeight: 1,
            }}
          >
            {isDone ? 'Draft Complete' : `Round ${myTeam.draftRound} of 5`}
          </span>
        </div>

        {/* Center: Managers Progress Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexWrap: 'wrap',
            flex: '1 1 auto',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12,
              fontWeight: 600,
              color: '#7689A3',
              marginRight: 2,
            }}
          >
            <Users size={13} strokeWidth={1.75} />
            Managers
          </span>

          {humanTeams.map((team) => {
            const teamDone = team.draftRound > 5;
            const isMe = team.id === myTeam.id;
            return (
              <button
                key={team.id}
                type="button"
                onClick={() => setPeekTeamId(team.id)}
                title="Inspect drafted minimap"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 9px',
                  borderRadius: 7,
                  border: isMe
                    ? '1px solid #3B5070'
                    : '1px solid #1E2A3B',
                  background: isMe ? '#1F2D42' : '#182232',
                  color: '#F1F5FA',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontFamily: FONT_BODY,
                }}
              >
                <TeamBadge
                  logo={team.logo}
                  tag={team.tag}
                  teamName={team.name}
                  useOfficialLogo={!team.isHuman}
                  size={18}
                />
                <span style={{ fontWeight: 600 }}>{team.name}</span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    fontFamily: FONT_MONO,
                    fontSize: 10.5,
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums',
                    color: teamDone ? '#22C58B' : '#97A9C2',
                  }}
                >
                  {teamDone ? (
                    <>
                      <Check size={11} strokeWidth={2} />
                      {team.rating.totalOvr}
                    </>
                  ) : (
                    `R${team.draftRound}/5`
                  )}
                </span>
                <Eye size={12} strokeWidth={1.75} color="#7689A3" />
              </button>
            );
          })}
        </div>

        {/* Right: Rerolls & Budget (single source of truth) */}
        {!isDone && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#97A9C2' }}>
              <RefreshCw size={13} strokeWidth={1.75} color="#97A9C2" />
              <span>Rerolls</span>
              <strong
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 13,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  color: '#F1F5FA',
                }}
              >
                {myTeam.rerollsLeft}
              </strong>
            </div>

            <span style={{ width: 1, height: 16, background: '#1E2A3B' }} />

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#97A9C2' }}>
              <Coins size={13} strokeWidth={1.75} color="#22C58B" />
              <span>Budget</span>
              <strong
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 13.5,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  color: '#22C58B',
                }}
              >
                ${myTeam.budget.toFixed(1)}M
              </strong>
            </div>
          </div>
        )}
      </div>

      {/* Main Split Layout: Left 3-Column Draft Stage | Right Minimap Rail */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.85fr) minmax(300px, 0.92fr)',
          gap: 16,
          alignItems: 'start',
        }}
      >
        {/* LEFT STAGE */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
          {/* CASE A: DRAFT COMPLETE */}
          {isDone && (
            <div style={{ ...SURFACE_1, padding: 20 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  paddingBottom: 14,
                  marginBottom: 14,
                  borderBottom: '1px solid #1E2A3B',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <CheckCircle2 size={22} strokeWidth={1.75} color="#22C58B" />
                  <div>
                    <h2
                      style={{
                        margin: 0,
                        fontFamily: FONT_DISPLAY,
                        fontSize: 22,
                        fontWeight: 700,
                        color: '#F1F5FA',
                        lineHeight: 1.1,
                      }}
                    >
                      {myTeam.name} Roster Locked
                    </h2>
                    <div style={{ fontSize: 12.5, color: '#97A9C2', marginTop: 2 }}>
                      All 5 starting roles filled. Transfer Market opens once every manager finishes.
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 13,
                    fontVariantNumeric: 'tabular-nums',
                    color: '#97A9C2',
                  }}
                >
                  Base {myTeam.rating.baseAvg.toFixed(1)} + Synergy +{myTeam.rating.synergyBonus.toFixed(1)} ={' '}
                  <strong style={{ color: '#F1F5FA', fontSize: 15 }}>{myTeam.rating.totalOvr} OVR</strong>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                {ROLES.map((role) => {
                  const p = myTeam.roster[role];
                  if (!p) return null;
                  return <PlayerCard key={p.id} player={p} compact />;
                })}
              </div>

              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: pendingFriends.length > 0 ? '#182232' : 'rgba(34, 197, 139, 0.12)',
                  border: pendingFriends.length > 0 ? '1px solid #1E2A3B' : '1px solid rgba(34, 197, 139, 0.35)',
                  color: pendingFriends.length > 0 ? '#97A9C2' : '#22C58B',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {pendingFriends.length > 0
                  ? `Waiting for ${pendingFriends.map((f) => `${f.name} (R${f.draftRound}/5)`).join(', ')}...`
                  : 'All managers finished. Advancing to Pre-Spring Transfer Market...'}
              </div>
            </div>
          )}

          {/* CASE B: CLEAN PRE-SPIN STAGE */}
          {!isDone && !offer && (
            <div
              style={{
                ...SURFACE_1,
                padding: '38px 28px',
                textAlign: 'center',
                background:
                  'radial-gradient(ellipse at top, rgba(29, 122, 252, 0.12) 0%, #111824 68%)',
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  margin: '0 auto 14px',
                  borderRadius: 12,
                  background: '#182232',
                  border: '1px solid #28374E',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#4595FF',
                }}
              >
                <Dices size={24} strokeWidth={1.75} />
              </div>

              <h2
                style={{
                  margin: '0 0 8px',
                  fontFamily: FONT_DISPLAY,
                  fontSize: 26,
                  fontWeight: 700,
                  color: '#F1F5FA',
                  letterSpacing: '0.01em',
                }}
              >
                Round {myTeam.draftRound} Worlds Draft
              </h2>
              <p
                style={{
                  margin: '0 auto 22px',
                  maxWidth: 460,
                  fontSize: 13.5,
                  color: '#97A9C2',
                  lineHeight: 1.55,
                }}
              >
                Draw 3 historical Worlds rosters (2013–2025) side by side. Click any open starter
                and lock in a 1Y, 2Y, or 3Y contract.
              </p>

              <button
                type="button"
                disabled={busy}
                onClick={handleSpin}
                style={{
                  padding: '12px 28px',
                  borderRadius: 8,
                  border: '1px solid #4595FF',
                  background: '#1D7AFC',
                  color: '#F1F5FA',
                  fontFamily: FONT_BODY,
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  opacity: busy ? 0.65 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.2)',
                }}
              >
                <Dices size={17} strokeWidth={1.75} />
                {busy ? 'Spinning...' : 'Spin 3 Teams'}
              </button>
            </div>
          )}

          {/* CASE C: 3-COLUMN SIDE-BY-SIDE BROADCAST DRAFT STAGE */}
          {!isDone && offer && (
            <>
              <div
                className="wm-broadcast-grid-3"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 12,
                  alignItems: 'start',
                }}
              >
                {offer.teams.map((hTeam) => {
                  const hasExpandedInTeam = expandedPick?.teamId === hTeam.id;
                  const isChampion = /champion|winner|1st/i.test(hTeam.worldsResult);

                  return (
                    <div
                      key={hTeam.id}
                      style={{
                        ...SURFACE_1,
                        borderColor: hasExpandedInTeam ? '#1D7AFC' : '#1E2A3B',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                        transition: 'border-color 0.14s ease',
                      }}
                    >
                      {/* Compact Broadcast Column Header */}
                      <div
                        style={{
                          padding: '11px 12px',
                          background: '#182232',
                          borderBottom: '1px solid #1E2A3B',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          minWidth: 0,
                        }}
                      >
                        <HistoricalTeamCrest
                          teamName={hTeam.teamName}
                          shortName={hTeam.shortName}
                          primaryColor={hTeam.primaryColor}
                          accentColor={hTeam.accentColor}
                          size={36}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontFamily: FONT_DISPLAY,
                              fontWeight: 700,
                              fontSize: 17,
                              lineHeight: 1.15,
                              color: '#F1F5FA',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                            title={hTeam.teamName}
                          >
                            {hTeam.teamName}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              marginTop: 3,
                              flexWrap: 'wrap',
                            }}
                          >
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 11,
                                fontWeight: 700,
                                fontVariantNumeric: 'tabular-nums',
                                color: '#F1F5FA',
                              }}
                            >
                              {hTeam.year}
                            </span>
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 10.5,
                                fontWeight: 600,
                                color: '#97A9C2',
                                padding: '1px 5px',
                                borderRadius: 4,
                                background: '#111824',
                                border: '1px solid #1E2A3B',
                              }}
                            >
                              {hTeam.region}
                            </span>
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                color: isChampion ? '#C89B3C' : '#7689A3',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                              title={hTeam.worldsResult}
                            >
                              {hTeam.worldsResult}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* 5 Clean Vertical Role Rows (TOP -> SUP) separated by 1px hairlines */}
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        {ROLES.map((role, idx) => {
                          const p = hTeam.players[role];
                          const isFilled = filledRoles.has(role);
                          const isDupIgn = draftedIgns.has(p.ign.toLowerCase());
                          const dimmed = isFilled || isDupIgn;
                          const tier = getTierInfo(p.rating);
                          const isExpanded =
                            !dimmed &&
                            expandedPick?.teamId === hTeam.id &&
                            expandedPick?.role === role;
                          const annualSalary = getPlayerAnnualSalary(p.rating);

                          return (
                            <div
                              key={role}
                              style={{
                                borderTop: idx > 0 ? '1px solid #1E2A3B' : 'none',
                                background: isExpanded ? '#1F2D42' : 'transparent',
                                transition: 'background 0.12s ease',
                              }}
                            >
                              <button
                                type="button"
                                disabled={busy || dimmed}
                                onClick={() => {
                                  if (busy || dimmed) return;
                                  setExpandedPick((prev) =>
                                    prev && prev.teamId === hTeam.id && prev.role === role
                                      ? null
                                      : { teamId: hTeam.id, role }
                                  );
                                }}
                                style={{
                                  width: '100%',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 8,
                                  padding: '8px 11px',
                                  background: 'transparent',
                                  border: 'none',
                                  textAlign: 'left',
                                  cursor: busy || dimmed ? 'not-allowed' : 'pointer',
                                  opacity: dimmed ? 0.36 : 1,
                                  fontFamily: FONT_BODY,
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                                  <MiniPlayerAvatar
                                    playerId={p.id}
                                    ign={p.ign}
                                    borderColor={tier.border}
                                    bgTint={hTeam.primaryColor}
                                    textColor={tier.color}
                                    size={28}
                                  />
                                  <RoleIcon role={role} size={13} />
                                  <div style={{ minWidth: 0 }}>
                                    <div
                                      style={{
                                        fontFamily: FONT_DISPLAY,
                                        fontSize: 15.5,
                                        fontWeight: 700,
                                        lineHeight: 1.15,
                                        color: '#F1F5FA',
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
                                        fontSize: 10.5,
                                        fontWeight: 500,
                                        color: '#7689A3',
                                        lineHeight: 1.2,
                                      }}
                                    >
                                      {isFilled
                                        ? 'Filled'
                                        : isDupIgn
                                          ? 'On roster'
                                          : ROLE_LABELS[role]}
                                    </div>
                                  </div>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                                  <span
                                    style={{
                                      fontFamily: FONT_MONO,
                                      fontSize: 11,
                                      fontWeight: 600,
                                      fontVariantNumeric: 'tabular-nums',
                                      color: '#97A9C2',
                                    }}
                                    title="1-Year base salary"
                                  >
                                    ${annualSalary.toFixed(1)}M
                                  </span>
                                  <span
                                    title={`${tier.label} Tier`}
                                    style={{
                                      fontFamily: FONT_MONO,
                                      fontSize: 10,
                                      fontWeight: 700,
                                      lineHeight: 1,
                                      minWidth: 24,
                                      textAlign: 'center',
                                      padding: '4px 5px',
                                      borderRadius: 4,
                                      color: tier.color,
                                      background: tier.bg,
                                      border: `1px solid ${tier.border}`,
                                    }}
                                  >
                                    {tier.shortLabel}
                                  </span>
                                </div>
                              </button>

                              {/* Inline 3-Button Contract Lock-In Bar */}
                              {isExpanded && (
                                <div
                                  style={{
                                    padding: '7px 10px 9px',
                                    background: '#182232',
                                    borderTop: '1px solid #1E2A3B',
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                                    gap: 6,
                                  }}
                                >
                                  {contractOptions.map((years) => {
                                    const cost = getContractCost(p.rating, years);
                                    const isEmergencyFallback = years === 1 && p.rating < 80;
                                    const unaffordable =
                                      !isEmergencyFallback &&
                                      cost > myTeam.budget - minReserve + 0.001;
                                    const btnDisabled = busy || unaffordable;

                                    return (
                                      <button
                                        key={years}
                                        type="button"
                                        disabled={btnDisabled}
                                        onClick={() => void handleInlinePick(hTeam.id, role, years)}
                                        title={
                                          unaffordable
                                            ? `Costs $${cost.toFixed(1)}M (keep $${minReserve.toFixed(1)}M reserve for remaining ${remainingOpenAfter} slot${remainingOpenAfter === 1 ? '' : 's'})`
                                            : `Sign ${p.ign} for ${years} year${years > 1 ? 's' : ''} ($${cost.toFixed(1)}M)`
                                        }
                                        style={{
                                          padding: '6px 4px',
                                          borderRadius: 6,
                                          border: btnDisabled
                                            ? '1px solid #1E2A3B'
                                            : '1px solid rgba(29, 122, 252, 0.55)',
                                          background: btnDisabled
                                            ? '#111824'
                                            : 'rgba(29, 122, 252, 0.16)',
                                          color: btnDisabled ? '#7689A3' : '#F1F5FA',
                                          fontFamily: FONT_MONO,
                                          fontSize: 11,
                                          fontWeight: 700,
                                          fontVariantNumeric: 'tabular-nums',
                                          cursor: btnDisabled ? 'not-allowed' : 'pointer',
                                          opacity: btnDisabled ? 0.5 : 1,
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          gap: 1,
                                          lineHeight: 1.2,
                                        }}
                                      >
                                        <span>{years}Y</span>
                                        <span
                                          style={{
                                            fontSize: 10,
                                            fontWeight: 600,
                                            color: btnDisabled ? '#7689A3' : '#4595FF',
                                          }}
                                        >
                                          ${cost.toFixed(1)}M
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Compact Bottom Bar: Contract Legend + Secondary Reroll */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                  padding: '4px 2px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    fontSize: 11.5,
                    color: '#7689A3',
                    flexWrap: 'wrap',
                  }}
                >
                  <span>Click any open player to choose contract length</span>
                  <span style={{ fontFamily: FONT_MONO, color: '#97A9C2' }}>1Y 1x</span>
                  <span style={{ fontFamily: FONT_MONO, color: '#97A9C2' }}>2Y 1.5x</span>
                  <span style={{ fontFamily: FONT_MONO, color: '#97A9C2' }}>3Y 2x</span>
                </div>

                <button
                  type="button"
                  disabled={busy || myTeam.rerollsLeft <= 0}
                  onClick={handleReroll}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 7,
                    border:
                      myTeam.rerollsLeft > 0 ? '1px solid #28374E' : '1px solid #1E2A3B',
                    background: myTeam.rerollsLeft > 0 ? '#182232' : '#111824',
                    color: myTeam.rerollsLeft > 0 ? '#F1F5FA' : '#7689A3',
                    fontFamily: FONT_BODY,
                    fontWeight: 600,
                    fontSize: 12.5,
                    cursor: busy || myTeam.rerollsLeft <= 0 ? 'not-allowed' : 'pointer',
                    opacity: myTeam.rerollsLeft > 0 ? 1 : 0.55,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                  }}
                >
                  <RefreshCw size={13} strokeWidth={1.75} />
                  <span>Reroll 3 Teams</span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 11.5,
                      color: '#97A9C2',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    ({myTeam.rerollsLeft})
                  </span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* RIGHT RAIL: SUMMONER'S RIFT MINIMAP HERO WIDGET */}
        <div style={{ position: 'sticky', top: 68 }}>
          <div style={{ ...SURFACE_1, padding: 16 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                marginBottom: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <TeamBadge
                  logo={myTeam.logo}
                  tag={myTeam.tag}
                  teamName={myTeam.name}
                  useOfficialLogo={!myTeam.isHuman}
                  size={32}
                />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontFamily: FONT_DISPLAY,
                      fontWeight: 700,
                      fontSize: 17,
                      lineHeight: 1.1,
                      color: '#F1F5FA',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {myTeam.name}
                  </div>
                  <div
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 11,
                      fontVariantNumeric: 'tabular-nums',
                      color: '#7689A3',
                      marginTop: 2,
                    }}
                  >
                    {filledRoles.size}/5 Starters Drafted
                  </div>
                </div>
              </div>

              {isDone && (
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 15,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: '#F1F5FA',
                  }}
                >
                  {myTeam.rating.totalOvr} OVR
                </span>
              )}
            </div>

            <RiftMinimap allyTeam={myTeam} hideRatings={!isDone} />

            {/* Underneath Minimap: Synergy Strip while drafting; Full Rating Reveal once done */}
            <div
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid #1E2A3B',
              }}
            >
              {isDone ? (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: 10,
                    marginBottom: myTeam.rating.synergyNotes.length > 0 ? 12 : 0,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 11, color: '#7689A3', fontWeight: 500 }}>Total OVR</div>
                    <div
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 22,
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        color: '#F1F5FA',
                        lineHeight: 1.2,
                      }}
                    >
                      {myTeam.rating.totalOvr}
                    </div>
                  </div>
                  <div style={{ borderLeft: '1px solid #1E2A3B', paddingLeft: 10 }}>
                    <div style={{ fontSize: 11, color: '#7689A3', fontWeight: 500 }}>Base Avg</div>
                    <div
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 22,
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        color: '#97A9C2',
                        lineHeight: 1.2,
                      }}
                    >
                      {myTeam.rating.baseAvg.toFixed(1)}
                    </div>
                  </div>
                  <div style={{ borderLeft: '1px solid #1E2A3B', paddingLeft: 10 }}>
                    <div style={{ fontSize: 11, color: '#7689A3', fontWeight: 500 }}>Synergy</div>
                    <div
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 22,
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        color: myTeam.rating.synergyBonus > 0 ? '#22C58B' : '#7689A3',
                        lineHeight: 1.2,
                      }}
                    >
                      +{myTeam.rating.synergyBonus.toFixed(1)}
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                  }}
                >
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: '#97A9C2' }}>
                    Synergy Chemistry
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 14,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: myTeam.rating.synergyBonus > 0 ? '#22C58B' : '#7689A3',
                    }}
                  >
                    +{myTeam.rating.synergyBonus.toFixed(1)}
                  </span>
                </div>
              )}

              {myTeam.rating.synergyNotes.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {myTeam.rating.synergyNotes.map((note, idx) => (
                    <span
                      key={`${note}-${idx}`}
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 5,
                        background: '#182232',
                        border: '1px solid #1E2A3B',
                        color: '#22C58B',
                      }}
                    >
                      {note}
                    </span>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 12, color: '#7689A3', lineHeight: 1.45 }}>
                  Match organization, Worlds year, or region across roles to build Synergy OVR.
                </div>
              )}
            </div>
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
            background: 'rgba(11, 16, 24, 0.82)',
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
              ...SURFACE_1,
              borderColor: '#28374E',
              width: '100%',
              maxWidth: 520,
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: 20,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
                paddingBottom: 12,
                borderBottom: '1px solid #1E2A3B',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <TeamBadge
                  logo={peekTeam.logo}
                  tag={peekTeam.tag}
                  teamName={peekTeam.name}
                  useOfficialLogo={!peekTeam.isHuman}
                  size={38}
                />
                <div>
                  <div
                    style={{
                      fontFamily: FONT_DISPLAY,
                      fontWeight: 700,
                      fontSize: 19,
                      color: '#F1F5FA',
                      lineHeight: 1.1,
                    }}
                  >
                    {peekTeam.name}{' '}
                    <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: '#97A9C2' }}>
                      [{peekTeam.tag}]
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#97A9C2', marginTop: 2 }}>
                    {peekTeam.ownerName ? `${peekTeam.ownerName} — ` : ''}
                    {peekTeam.draftRound > 5 ? (
                      <span style={{ fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' }}>
                        OVR <strong style={{ color: '#F1F5FA' }}>{peekTeam.rating.totalOvr}</strong>{' '}
                        (Base {peekTeam.rating.baseAvg.toFixed(1)}, Synergy +{peekTeam.rating.synergyBonus.toFixed(1)})
                      </span>
                    ) : (
                      <span style={{ fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' }}>
                        Round {peekTeam.draftRound}/5, Synergy{' '}
                        <strong style={{ color: '#22C58B' }}>+{peekTeam.rating.synergyBonus.toFixed(1)}</strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPeekTeamId(null)}
                style={{
                  background: '#182232',
                  border: '1px solid #28374E',
                  borderRadius: 7,
                  padding: 6,
                  color: '#97A9C2',
                  cursor: 'pointer',
                  display: 'inline-flex',
                }}
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>

            <RiftMinimap allyTeam={peekTeam} hideRatings={peekTeam.draftRound <= 5} />

            {peekTeam.rating.synergyNotes.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
                {peekTeam.rating.synergyNotes.map((note, idx) => (
                  <span
                    key={`${note}-${idx}`}
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '3px 8px',
                      borderRadius: 5,
                      background: '#182232',
                      border: '1px solid #1E2A3B',
                      color: '#22C58B',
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
