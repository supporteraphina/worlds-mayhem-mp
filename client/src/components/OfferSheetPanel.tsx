import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Coins,
  FileSignature,
  Flame,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  CompetitorTeam,
  OfferSheet,
  ProPlayer,
  ROLES,
  RoomState,
} from '@shared/types';
import { hasCoachPerk } from '@shared/coaches';
import { getPlayerAnnualSalary, getRatingTier } from '@shared/rating';
import { RoleIcon, TeamBadge } from './TeamBadge';

export interface OfferSheetPanelProps {
  room: RoomState;
  myTeam: CompetitorTeam;
  playerId: string;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
}

const sectionBoxStyle: React.CSSProperties = {
  background: 'rgba(8, 16, 30, 0.78)',
  border: '1px solid rgba(200, 170, 110, 0.24)',
  borderRadius: 12,
  padding: 16,
  minWidth: 0,
};

function roundTenth(val: number): number {
  return Math.round(val * 10) / 10;
}

function getExtensionCost(
  player: ProPlayer,
  addYears: 1 | 2,
  hasGrabbzDiscount: boolean
): number {
  const annual = player.annualSalary ?? getPlayerAnnualSalary(player.rating);
  const raw = annual * 0.9 * addYears;
  const discounted = hasGrabbzDiscount ? raw * 0.85 : raw;
  return roundTenth(discounted);
}

export const OfferSheetPanel: React.FC<OfferSheetPanelProps> = ({
  room,
  myTeam,
  playerId,
  busy,
  onAction,
}) => {
  const hasGrabbz = hasCoachPerk(myTeam.coach, 'CONTRACT_NEGOTIATOR');
  const offerSheets = room.offerSheets ?? [];

  const incomingPending = useMemo(
    () =>
      offerSheets.filter(
        (os) => os.targetTeamId === myTeam.id && os.status === 'PENDING'
      ),
    [offerSheets, myTeam.id]
  );

  const outgoingPending = useMemo(
    () =>
      offerSheets.filter(
        (os) => os.fromTeamId === myTeam.id && os.status === 'PENDING'
      ),
    [offerSheets, myTeam.id]
  );

  const pendingPlayerIds = useMemo(
    () =>
      new Set(
        offerSheets
          .filter((os) => os.status === 'PENDING')
          .map((os) => os.player.id)
      ),
    [offerSheets]
  );

  const extendablePlayers = useMemo(() => {
    const list: Array<{ player: ProPlayer; isBench: boolean }> = [];
    for (const role of ROLES) {
      const p = myTeam.roster[role];
      if (p && (p.contractYearsLeft ?? 1) < 3) {
        list.push({ player: p, isBench: false });
      }
    }
    for (const p of myTeam.bench ?? []) {
      if ((p.contractYearsLeft ?? 1) < 3) {
        list.push({ player: p, isBench: true });
      }
    }
    return list.sort((a, b) => b.player.rating - a.player.rating);
  }, [myTeam.roster, myTeam.bench]);

  const rivalExpiringTargets = useMemo(() => {
    const targets: Array<{
      rivalTeam: CompetitorTeam;
      player: ProPlayer;
      isBench: boolean;
      minOffer: number;
    }> = [];

    for (const teamId of room.humanTeamIds) {
      if (teamId === myTeam.id) continue;
      const rival = room.teams[teamId];
      if (!rival) continue;

      const addIfExpiring = (p: ProPlayer | undefined, isBench: boolean) => {
        if (!p) return;
        if ((p.contractYearsLeft ?? 1) !== 1) return;
        const annual = p.annualSalary ?? getPlayerAnnualSalary(p.rating);
        const minOffer = roundTenth(annual * 1.3);
        targets.push({ rivalTeam: rival, player: p, isBench, minOffer });
      };

      for (const role of ROLES) {
        addIfExpiring(rival.roster[role], false);
      }
      for (const bp of rival.bench ?? []) {
        addIfExpiring(bp, true);
      }
    }

    return targets.sort((a, b) => b.player.rating - a.player.rating);
  }, [room.humanTeamIds, room.teams, myTeam.id]);

  // Per-target local offer inputs
  const [offerAmounts, setOfferAmounts] = useState<Record<string, string>>({});
  const [offerYears, setOfferYears] = useState<Record<string, 2 | 3>>({});

  const getAmountFor = (pId: string, minOffer: number): number => {
    const raw = offerAmounts[pId];
    if (raw === undefined || raw === '') return minOffer;
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) ? parsed : minOffer;
  };

  const getYearsFor = (pId: string): 2 | 3 => offerYears[pId] ?? 2;

  const handleRespondOfferSheet = async (
    offerSheet: OfferSheet,
    acceptMatch: boolean
  ) => {
    if (busy) return;
    await onAction('offerSheet:respond', {
      code: room.code,
      playerId,
      offerSheetId: offerSheet.id,
      decision: acceptMatch ? 'MATCH' : 'LET_WALK',
    });
  };

  const handleExtend = async (targetPlayerId: string, extraYears: 1 | 2) => {
    if (busy) return;
    await onAction('contract:extend', {
      code: room.code,
      playerId,
      targetPlayerId,
      extraYears,
    });
  };

  const handleSendOfferSheet = async (
    rivalTeamId: string,
    targetPlayer: ProPlayer,
    minOffer: number
  ) => {
    if (busy) return;
    const amt = roundTenth(getAmountFor(targetPlayer.id, minOffer));
    const years = getYearsFor(targetPlayer.id);
    if (amt < minOffer || amt > myTeam.budget) return;
    await onAction('offerSheet:send', {
      code: room.code,
      playerId,
      targetTeamId: rivalTeamId,
      targetPlayerId: targetPlayer.id,
      offerAmountM: amt,
      contractYears: years,
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
      {/* SECTION 1: INCOMING OFFER SHEETS */}
      <div
        style={{
          ...sectionBoxStyle,
          borderColor:
            incomingPending.length > 0
              ? 'rgba(239, 68, 68, 0.65)'
              : 'rgba(200, 170, 110, 0.24)',
          background:
            incomingPending.length > 0
              ? 'linear-gradient(155deg, rgba(60, 14, 24, 0.55), rgba(10, 18, 34, 0.92))'
              : sectionBoxStyle.background,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <ShieldAlert
              size={18}
              color={incomingPending.length > 0 ? '#f87171' : '#c8aa6e'}
            />
            <h3
              style={{
                fontFamily: "var(--font-serif, 'Cinzel', serif)",
                fontSize: 15,
                letterSpacing: '0.04em',
                color: incomingPending.length > 0 ? '#fecaca' : '#f0d79a',
              }}
            >
              Incoming Offer Sheets
              {incomingPending.length > 0 ? ' — Action Required!' : ''}
            </h3>
          </div>
          {incomingPending.length > 0 && (
            <span
              style={{
                padding: '2px 9px',
                borderRadius: 99,
                fontSize: 11,
                fontWeight: 800,
                background: 'rgba(239, 68, 68, 0.22)',
                border: '1px solid rgba(248, 113, 113, 0.55)',
                color: '#fca5a5',
              }}
            >
              {incomingPending.length} PENDING
            </span>
          )}
        </div>

        {incomingPending.length === 0 ? (
          <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
            No rival has dropped a poison-pill offer sheet on your roster right now.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {incomingPending.map((os) => {
              const rivalTeam = room.teams[os.fromTeamId];
              const tier = getRatingTier(os.player.rating);
              const canAffordMatch = myTeam.budget >= os.offerAmountM;

              return (
                <div
                  key={os.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: 'rgba(6, 12, 24, 0.88)',
                    border: '1px solid rgba(248, 113, 113, 0.42)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      minWidth: 0,
                      flex: '1 1 240px',
                    }}
                  >
                    {rivalTeam && (
                      <TeamBadge
                        logo={rivalTeam.logo}
                        tag={rivalTeam.tag}
                        teamName={rivalTeam.name}
                        useOfficialLogo={!rivalTeam.isHuman}
                        size={34}
                      />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: 6,
                          fontWeight: 700,
                          fontSize: 13.5,
                          color: '#f8fafc',
                        }}
                      >
                        <RoleIcon role={os.player.role} size={14} />
                        <span>{os.player.ign}</span>
                        <span
                          style={{
                            fontSize: 11.5,
                            fontWeight: 800,
                            color: tier.color,
                            padding: '1px 6px',
                            borderRadius: 6,
                            background: tier.bg,
                            border: `1px solid ${tier.border}`,
                          }}
                        >
                          {os.player.rating} OVR
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2 }}>
                        <strong style={{ color: '#fca5a5' }}>{os.fromTeamName}</strong>{' '}
                        offered{' '}
                        <strong style={{ color: '#facc15' }}>
                          ${os.offerAmountM.toFixed(1)}M
                        </strong>{' '}
                        for <strong>{os.contractYears}Y</strong>. Match to keep or let them
                        walk.
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <button
                      type="button"
                      disabled={busy || !canAffordMatch}
                      onClick={() => handleRespondOfferSheet(os, true)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '8px 13px',
                        borderRadius: 8,
                        border: '1px solid rgba(52, 211, 153, 0.55)',
                        background: canAffordMatch
                          ? 'linear-gradient(180deg, rgba(16, 185, 129, 0.28), rgba(6, 78, 59, 0.5))'
                          : 'rgba(30, 41, 59, 0.6)',
                        color: canAffordMatch ? '#6ee7b7' : '#64748b',
                        fontWeight: 700,
                        fontSize: 12.5,
                        cursor: busy || !canAffordMatch ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <Check size={14} />
                      Match Offer (${os.offerAmountM.toFixed(1)}M)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRespondOfferSheet(os, false)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '8px 13px',
                        borderRadius: 8,
                        border: '1px solid rgba(248, 113, 113, 0.5)',
                        background: 'rgba(127, 29, 29, 0.35)',
                        color: '#fca5a5',
                        fontWeight: 700,
                        fontSize: 12.5,
                        cursor: busy ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <XCircle size={14} />
                      Let Walk
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 2: EXTEND YOUR OWN PLAYERS */}
      <div style={sectionBoxStyle}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileSignature size={17} color="#38bdf8" />
            <h3
              style={{
                fontFamily: "var(--font-serif, 'Cinzel', serif)",
                fontSize: 15,
                letterSpacing: '0.04em',
                color: '#f0d79a',
              }}
            >
              Extend Your Own Players
            </h3>
          </div>
          {hasGrabbz && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 9px',
                borderRadius: 99,
                fontSize: 11,
                fontWeight: 700,
                background: 'rgba(239, 68, 68, 0.16)',
                border: '1px solid rgba(248, 113, 113, 0.45)',
                color: '#fca5a5',
              }}
            >
              <Sparkles size={12} />
              GrabbZ -15% Extension Discount Active
            </span>
          )}
        </div>

        {extendablePlayers.length === 0 ? (
          <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
            All of your players are already locked on max 3-year contracts.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {extendablePlayers.map(({ player, isBench }) => {
              const yearsLeft = player.contractYearsLeft ?? 1;
              const tier = getRatingTier(player.rating);
              const cost1 = getExtensionCost(player, 1, hasGrabbz);
              const cost2 = getExtensionCost(player, 2, hasGrabbz);
              const canAdd2 = yearsLeft <= 1;
              const canAfford1 = myTeam.budget >= cost1;
              const canAfford2 = myTeam.budget >= cost2;

              return (
                <div
                  key={player.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 9,
                    background: 'rgba(13, 24, 43, 0.72)',
                    border: '1px solid rgba(148, 163, 184, 0.16)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      minWidth: 0,
                      flex: '1 1 200px',
                    }}
                  >
                    <RoleIcon role={player.role} size={15} />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 13.5,
                          fontWeight: 700,
                          color: '#f1f5f9',
                        }}
                      >
                        <span>{player.ign}</span>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            color: tier.color,
                            padding: '1px 6px',
                            borderRadius: 5,
                            background: tier.bg,
                            border: `1px solid ${tier.border}`,
                          }}
                        >
                          {player.rating}
                        </span>
                        {isBench && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              color: '#94a3b8',
                              padding: '1px 6px',
                              borderRadius: 5,
                              background: 'rgba(148, 163, 184, 0.12)',
                            }}
                          >
                            BENCH
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 1 }}>
                        {player.teamShort} {player.year} ·{' '}
                        <span
                          style={{
                            color: yearsLeft <= 1 ? '#fbbf24' : '#38bdf8',
                            fontWeight: 600,
                          }}
                        >
                          {yearsLeft}Y left
                        </span>
                        {yearsLeft <= 1 ? ' (Vulnerable to Offer Sheets!)' : ''}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                    <button
                      type="button"
                      disabled={busy || !canAfford1}
                      onClick={() => handleExtend(player.id, 1)}
                      style={{
                        padding: '6px 11px',
                        borderRadius: 7,
                        border: '1px solid rgba(56, 189, 248, 0.45)',
                        background: canAfford1
                          ? 'rgba(14, 116, 144, 0.25)'
                          : 'rgba(30, 41, 59, 0.5)',
                        color: canAfford1 ? '#7dd3fc' : '#64748b',
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: busy || !canAfford1 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      +1 Yr (${cost1.toFixed(1)}M)
                    </button>
                    {canAdd2 && (
                      <button
                        type="button"
                        disabled={busy || !canAfford2}
                        onClick={() => handleExtend(player.id, 2)}
                        style={{
                          padding: '6px 11px',
                          borderRadius: 7,
                          border: '1px solid rgba(200, 170, 110, 0.5)',
                          background: canAfford2
                            ? 'rgba(200, 170, 110, 0.18)'
                            : 'rgba(30, 41, 59, 0.5)',
                          color: canAfford2 ? '#f0d79a' : '#64748b',
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: busy || !canAfford2 ? 'not-allowed' : 'pointer',
                        }}
                      >
                        +2 Yr (${cost2.toFixed(1)}M)
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 3: DROP POISON-PILL OFFER SHEET ON A RIVAL */}
      <div style={sectionBoxStyle}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flame size={17} color="#f97316" />
            <h3
              style={{
                fontFamily: "var(--font-serif, 'Cinzel', serif)",
                fontSize: 15,
                letterSpacing: '0.04em',
                color: '#f0d79a',
              }}
            >
              Drop Poison-Pill Offer Sheet on a Rival
            </h3>
          </div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12,
              fontWeight: 700,
              color: '#facc15',
            }}
          >
            <Coins size={13} />
            Budget: ${myTeam.budget.toFixed(1)}M
          </span>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: 12, color: '#94a3b8' }}>
          Target rival human teams&apos; expiring (1Y) players with an offer of at least 1.3x
          their annual salary. The rival must match your offer out of their own budget or lose
          the player to you!
        </p>

        {outgoingPending.length > 0 && (
          <div
            style={{
              marginBottom: 12,
              padding: '9px 12px',
              borderRadius: 8,
              background: 'rgba(250, 204, 21, 0.08)',
              border: '1px solid rgba(250, 204, 21, 0.3)',
              fontSize: 12,
              color: '#fde68a',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={13} />
              Outgoing Offer Sheets Awaiting Rival Decision:
            </strong>
            {outgoingPending.map((os) => (
              <div key={os.id}>
                • <strong>{os.player.ign}</strong> ({os.targetTeamName}) — $
                {os.offerAmountM.toFixed(1)}M / {os.contractYears}Y
              </div>
            ))}
          </div>
        )}

        {rivalExpiringTargets.length === 0 ? (
          <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
            No rival human teams currently have expiring (1Y) players available to target.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {rivalExpiringTargets.map(({ rivalTeam, player, isBench, minOffer }) => {
              const tier = getRatingTier(player.rating);
              const isPending = pendingPlayerIds.has(player.id);
              const currentAmt = getAmountFor(player.id, minOffer);
              const currentYrs = getYearsFor(player.id);
              const maxOffer = roundTenth(myTeam.budget);
              const canAfford =
                !isPending &&
                myTeam.budget >= minOffer &&
                currentAmt >= minOffer &&
                currentAmt <= myTeam.budget;

              return (
                <div
                  key={`${rivalTeam.id}-${player.id}`}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 9,
                    background: 'rgba(13, 24, 43, 0.72)',
                    border: '1px solid rgba(249, 115, 22, 0.22)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      minWidth: 0,
                      flex: '1 1 210px',
                    }}
                  >
                    <TeamBadge
                      logo={rivalTeam.logo}
                      tag={rivalTeam.tag}
                      teamName={rivalTeam.name}
                      useOfficialLogo={!rivalTeam.isHuman}
                      size={30}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 13.5,
                          fontWeight: 700,
                          color: '#f8fafc',
                        }}
                      >
                        <RoleIcon role={player.role} size={14} />
                        <span>{player.ign}</span>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            color: tier.color,
                            padding: '1px 6px',
                            borderRadius: 5,
                            background: tier.bg,
                            border: `1px solid ${tier.border}`,
                          }}
                        >
                          {player.rating}
                        </span>
                        {isBench && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              color: '#94a3b8',
                            }}
                          >
                            (Bench)
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 1 }}>
                        {rivalTeam.name} · Min Offer:{' '}
                        <span style={{ color: '#fbbf24', fontWeight: 700 }}>
                          ${minOffer.toFixed(1)}M
                        </span>
                      </div>
                    </div>
                  </div>

                  {isPending ? (
                    <span
                      style={{
                        padding: '5px 10px',
                        borderRadius: 7,
                        fontSize: 11.5,
                        fontWeight: 700,
                        background: 'rgba(250, 204, 21, 0.14)',
                        border: '1px solid rgba(250, 204, 21, 0.35)',
                        color: '#fde047',
                      }}
                    >
                      OFFER PENDING
                    </span>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: 7,
                      }}
                    >
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          background: 'rgba(5, 10, 20, 0.85)',
                          border: '1px solid rgba(200, 170, 110, 0.35)',
                          borderRadius: 7,
                          padding: '3px 7px',
                        }}
                      >
                        <span style={{ fontSize: 12, color: '#facc15', fontWeight: 700 }}>
                          $
                        </span>
                        <input
                          type="number"
                          step={0.5}
                          min={minOffer}
                          max={Math.max(minOffer, maxOffer)}
                          value={offerAmounts[player.id] ?? minOffer.toFixed(1)}
                          onChange={(e) =>
                            setOfferAmounts((prev) => ({
                              ...prev,
                              [player.id]: e.target.value,
                            }))
                          }
                          aria-label={`Offer amount for ${player.ign}`}
                          style={{
                            width: 58,
                            background: 'transparent',
                            border: 'none',
                            outline: 'none',
                            color: '#f8fafc',
                            fontWeight: 700,
                            fontSize: 12.5,
                          }}
                        />
                        <span style={{ fontSize: 11, color: '#94a3b8' }}>M</span>
                      </div>

                      <div
                        style={{
                          display: 'inline-flex',
                          borderRadius: 7,
                          overflow: 'hidden',
                          border: '1px solid rgba(200, 170, 110, 0.35)',
                        }}
                      >
                        {([2, 3] as const).map((yr) => {
                          const active = currentYrs === yr;
                          return (
                            <button
                              key={yr}
                              type="button"
                              onClick={() =>
                                setOfferYears((prev) => ({ ...prev, [player.id]: yr }))
                              }
                              style={{
                                padding: '5px 8px',
                                border: 'none',
                                background: active
                                  ? 'rgba(200, 170, 110, 0.28)'
                                  : 'rgba(5, 10, 20, 0.8)',
                                color: active ? '#f0d79a' : '#94a3b8',
                                fontWeight: 700,
                                fontSize: 11.5,
                                cursor: 'pointer',
                              }}
                            >
                              {yr}Y
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        disabled={busy || !canAfford}
                        onClick={() => handleSendOfferSheet(rivalTeam.id, player, minOffer)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 7,
                          border: '1px solid rgba(249, 115, 22, 0.55)',
                          background: canAfford
                            ? 'linear-gradient(180deg, rgba(234, 88, 12, 0.38), rgba(154, 52, 18, 0.55))'
                            : 'rgba(30, 41, 59, 0.55)',
                          color: canAfford ? '#fed7aa' : '#64748b',
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: busy || !canAfford ? 'not-allowed' : 'pointer',
                        }}
                      >
                        Send Offer Sheet
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
