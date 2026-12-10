import React, { useEffect } from 'react';
import { Award, Crown, RotateCcw, Sparkles, Swords, Trophy } from 'lucide-react';
import { CompetitorTeam, ROLE_LABELS, ROLES, RoomState } from '@shared/types';
import { TeamBadge } from '../components/TeamBadge';
import { PlayerCard } from '../components/PlayerCard';

interface SummaryViewProps {
  room: RoomState;
  playerId: string;
  myTeam: CompetitorTeam | null;
  isHost: boolean;
  busy: boolean;
  onAction: (event: string, payload: Record<string, unknown>) => Promise<boolean>;
}

const FONT_DISPLAY = "'Barlow Condensed', system-ui, sans-serif";
const FONT_BODY = "'Plus Jakarta Sans', system-ui, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";

const panelStyle: React.CSSProperties = {
  background: '#111824',
  border: '1px solid #1E2A3B',
  borderRadius: 10,
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 8px 24px rgba(0, 0, 0, 0.32)',
};

export const SummaryView: React.FC<SummaryViewProps> = ({
  room,
  playerId,
  myTeam,
  isHost,
  busy,
  onAction,
}) => {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [room.phase, room.seasonYear]);

  const awards = room.seasonAwards;
  const springChampId = awards?.springChampId ?? room.spring?.playoffs.championId ?? null;
  const msiChampId = awards?.msiChampId ?? room.msi?.championId ?? null;
  const summerChampId = awards?.summerChampId ?? room.summer?.playoffs.championId ?? null;
  const worldsChampId = awards?.worldsChampId ?? room.worlds?.championId ?? null;
  const goldenRoadTeam = awards?.goldenRoadTeamId
    ? room.teams[awards.goldenRoadTeamId] ?? null
    : null;

  const trophySlots = [
    {
      label: `${room.settings.homeLeague} Spring Champion`,
      team: springChampId ? room.teams[springChampId] ?? null : null,
      isWorlds: false,
    },
    {
      label: 'MSI Champion',
      team: msiChampId ? room.teams[msiChampId] ?? null : null,
      isWorlds: false,
    },
    {
      label: `${room.settings.homeLeague} Summer Champion`,
      team: summerChampId ? room.teams[summerChampId] ?? null : null,
      isWorlds: false,
    },
    {
      label: 'World Champion',
      team: worldsChampId ? room.teams[worldsChampId] ?? null : null,
      isWorlds: true,
    },
  ];

  const humanTeams = room.humanTeamIds.map((id) => room.teams[id]).filter(Boolean);
  const humanIdSet = new Set(room.humanTeamIds);

  // Build Friend H2H records (only pairs involving two human teams)
  const friendH2H = room.h2hRecords.filter(
    (rec) => humanIdSet.has(rec.teamAId) && humanIdSet.has(rec.teamBId)
  );

  const seasonMvp = awards?.seasonMvp ?? null;
  const worldsMvp = room.worlds?.worldsMvp ?? null;

  const yearAllPro = (room.allProHistory ?? [])
    .filter((a) => a.seasonYear === room.seasonYear)
    .sort((a, b) => (a.split === 'SUMMER' ? -1 : b.split === 'SUMMER' ? 1 : 0));

  const handleStartOffseason = () => {
    if (!isHost) return;
    void onAction('dynasty:startOffseason', { code: room.code, playerId });
  };

  const handleNewSeason = () => {
    if (!isHost) return;
    void onAction('season:new', { code: room.code, playerId });
  };

  return (
    <div
      style={{
        maxWidth: 1280,
        margin: '0 auto',
        padding: '22px 20px 72px',
        fontFamily: FONT_BODY,
      }}
    >
      {/* Broadcast Hall of Fame Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 12,
          paddingBottom: 16,
          marginBottom: 24,
          borderBottom: '1px solid #1E2A3B',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 10,
              background: 'rgba(200, 155, 60, 0.14)',
              border: '1px solid rgba(200, 155, 60, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#C89B3C',
              flexShrink: 0,
            }}
          >
            <Trophy size={22} strokeWidth={1.75} />
          </div>
          <div>
            <h1
              style={{
                margin: 0,
                fontFamily: FONT_DISPLAY,
                fontSize: 'clamp(28px, 3.6vw, 40px)',
                fontWeight: 800,
                letterSpacing: '0.02em',
                color: '#F1F5FA',
                lineHeight: 1.05,
              }}
            >
              Year {room.seasonYear} Hall of Fame &amp; Season Recap
            </h1>
            <div style={{ fontSize: 13, color: '#97A9C2', marginTop: 4 }}>
              Official championship honors, MVP awards, and final manager rosters
            </div>
          </div>
        </div>

        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 12,
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            padding: '5px 11px',
            borderRadius: 7,
            background: '#111824',
            border: '1px solid #28374E',
            color: '#97A9C2',
          }}
        >
          Dynasty Archive {room.seasonYear}
        </span>
      </div>

      {/* GOLDEN ROAD BANNER */}
      {goldenRoadTeam && (
        <div
          style={{
            ...panelStyle,
            padding: '24px 26px',
            marginBottom: 24,
            borderColor: '#C89B3C',
            background:
              'linear-gradient(135deg, rgba(200, 155, 60, 0.14) 0%, #111824 58%)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <TeamBadge
              logo={goldenRoadTeam.logo}
              tag={goldenRoadTeam.tag}
              teamName={goldenRoadTeam.name}
              useOfficialLogo={!goldenRoadTeam.isHuman}
              size={58}
            />
            <div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  color: '#E5B95C',
                  fontFamily: FONT_DISPLAY,
                  fontSize: 28,
                  fontWeight: 800,
                  lineHeight: 1.05,
                }}
              >
                <Crown size={22} strokeWidth={1.75} color="#C89B3C" />
                <span>Golden Road Achieved</span>
              </div>
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#F1F5FA',
                  marginTop: 4,
                }}
              >
                {goldenRoadTeam.name} [{goldenRoadTeam.tag}]
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                  marginTop: 4,
                  fontSize: 12.5,
                  color: '#97A9C2',
                }}
              >
                {goldenRoadTeam.ownerName && <span>Managed by {goldenRoadTeam.ownerName}</span>}
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 12,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: '#E5B95C',
                  }}
                >
                  {goldenRoadTeam.rating.totalOvr} OVR
                </span>
                <span>Undisputed Dynasty</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {['Spring', 'MSI', 'Summer', 'Worlds'].map((stage) => (
              <span
                key={stage}
                style={{
                  padding: '4px 10px',
                  borderRadius: 6,
                  background: 'rgba(200, 155, 60, 0.14)',
                  border: '1px solid rgba(200, 155, 60, 0.4)',
                  color: '#E5B95C',
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              >
                {stage}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 4 TROPHY CARDS IN A ROW */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 16,
          marginBottom: 26,
        }}
      >
        {trophySlots.map((slot) => {
          const team = slot.team;
          const isMine = team && myTeam && team.id === myTeam.id;
          return (
            <div
              key={slot.label}
              style={{
                ...panelStyle,
                padding: 20,
                textAlign: 'center',
                borderColor: slot.isWorlds
                  ? 'rgba(200, 155, 60, 0.55)'
                  : 'rgba(200, 155, 60, 0.28)',
                background: slot.isWorlds
                  ? 'linear-gradient(180deg, rgba(200, 155, 60, 0.12) 0%, #111824 62%)'
                  : '#111824',
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  color: slot.isWorlds ? '#E5B95C' : '#C89B3C',
                  marginBottom: 14,
                }}
              >
                <Trophy size={14} strokeWidth={1.75} color="#C89B3C" />
                <span>{slot.label}</span>
              </div>

              {team ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <TeamBadge
                    logo={team.logo}
                    tag={team.tag}
                    teamName={team.name}
                    useOfficialLogo={!team.isHuman}
                    size={60}
                  />
                  <div>
                    <div
                      style={{
                        fontFamily: FONT_DISPLAY,
                        fontSize: 22,
                        fontWeight: 800,
                        color: '#F1F5FA',
                        lineHeight: 1.1,
                      }}
                    >
                      {team.name}
                    </div>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                        marginTop: 6,
                        fontSize: 12,
                        color: '#97A9C2',
                      }}
                    >
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 11,
                          padding: '1px 6px',
                          borderRadius: 4,
                          background: '#182232',
                          color: '#97A9C2',
                        }}
                      >
                        {team.region}
                      </span>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 12,
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          color: slot.isWorlds ? '#E5B95C' : '#F1F5FA',
                        }}
                      >
                        {team.rating.totalOvr} OVR
                      </span>
                      {team.ownerName && <span>{team.ownerName}</span>}
                    </div>
                    {isMine && (
                      <div style={{ marginTop: 8 }}>
                        <span
                          style={{
                            display: 'inline-block',
                            fontSize: 10.5,
                            fontWeight: 700,
                            color: '#F1F5FA',
                            background: '#1D7AFC',
                            padding: '2px 8px',
                            borderRadius: 5,
                          }}
                        >
                          Your Trophy
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ color: '#7689A3', fontSize: 13, padding: '20px 0' }}>TBD</div>
              )}
            </div>
          );
        })}
      </div>

      {/* MVP SPOTLIGHTS + FRIEND H2H RIVALRY BOARD */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 20,
          marginBottom: 28,
        }}
      >
        {/* Season MVP & Worlds MVP Spotlight Cards */}
        <div style={{ ...panelStyle, padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <Award size={19} strokeWidth={1.75} color="#C89B3C" />
            <h2
              style={{
                margin: 0,
                fontFamily: FONT_DISPLAY,
                fontSize: 22,
                fontWeight: 800,
                color: '#F1F5FA',
              }}
            >
              MVP Spotlights
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {seasonMvp ? (
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 6,
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      color: '#4595FF',
                    }}
                  >
                    <Award size={13} strokeWidth={1.75} />
                    <span>Season MVP</span>
                    <span style={{ color: '#97A9C2', fontWeight: 500 }}>{seasonMvp.teamName}</span>
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 11.5,
                      fontVariantNumeric: 'tabular-nums',
                      color: '#97A9C2',
                    }}
                  >
                    {seasonMvp.points} pts
                  </span>
                </div>
                <PlayerCard
                  player={seasonMvp.player}
                  selected
                  subtitle={`Season MVP — ${seasonMvp.teamName}`}
                />
              </div>
            ) : (
              <div style={{ fontSize: 13, color: '#7689A3' }}>Season MVP not recorded.</div>
            )}

            {worldsMvp ? (
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 6,
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      color: '#E5B95C',
                    }}
                  >
                    <Trophy size={13} strokeWidth={1.75} color="#C89B3C" />
                    <span>Worlds Finals MVP</span>
                    <span style={{ color: '#97A9C2', fontWeight: 500 }}>{worldsMvp.teamName}</span>
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 11.5,
                      fontVariantNumeric: 'tabular-nums',
                      color: '#97A9C2',
                    }}
                  >
                    {worldsMvp.points} pts
                  </span>
                </div>
                <PlayerCard
                  player={worldsMvp.player}
                  selected
                  subtitle={`Worlds MVP — ${worldsMvp.teamName}`}
                />
              </div>
            ) : (
              <div style={{ fontSize: 13, color: '#7689A3' }}>Worlds MVP not recorded.</div>
            )}
          </div>
        </div>

        {/* Friend vs Friend Head-to-Head Rivalry Board */}
        <div style={{ ...panelStyle, padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <Swords size={19} strokeWidth={1.75} color="#1D7AFC" />
            <h2
              style={{
                margin: 0,
                fontFamily: FONT_DISPLAY,
                fontSize: 22,
                fontWeight: 800,
                color: '#F1F5FA',
              }}
            >
              Head-to-Head Rivalries
            </h2>
          </div>

          {humanTeams.length < 2 ? (
            <div
              style={{
                padding: '28px 18px',
                borderRadius: 8,
                background: '#182232',
                color: '#97A9C2',
                fontSize: 13,
                textAlign: 'center',
                lineHeight: 1.6,
              }}
            >
              Solo Season complete. Invite 1–3 friends in the lobby next season to track full-season
              Friend vs Friend series &amp; game rivalries.
            </div>
          ) : friendH2H.length === 0 ? (
            <div
              style={{
                padding: '24px 16px',
                borderRadius: 8,
                background: '#182232',
                color: '#97A9C2',
                fontSize: 13,
                textAlign: 'center',
              }}
            >
              No head-to-head friend matches recorded this season.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {friendH2H.map((rec) => {
                const teamA = room.teams[rec.teamAId];
                const teamB = room.teams[rec.teamBId];
                if (!teamA || !teamB) return null;
                const aLeads = rec.seriesWinsA > rec.seriesWinsB;
                const bLeads = rec.seriesWinsB > rec.seriesWinsA;
                return (
                  <div
                    key={`${rec.teamAId}-${rec.teamBId}`}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 8,
                      background: '#182232',
                    }}
                  >
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr auto 1fr',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <TeamBadge
                          logo={teamA.logo}
                          tag={teamA.tag}
                          teamName={teamA.name}
                          useOfficialLogo={!teamA.isHuman}
                          size={34}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontFamily: FONT_DISPLAY,
                              fontWeight: 700,
                              fontSize: 17,
                              color: aLeads ? '#4595FF' : '#F1F5FA',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {teamA.name}
                          </div>
                          <div style={{ fontSize: 11, color: '#7689A3' }}>
                            {teamA.ownerName || teamA.tag}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'center' }}>
                        <div
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 22,
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                            lineHeight: 1.1,
                            color: '#F1F5FA',
                          }}
                        >
                          <span style={{ color: aLeads ? '#22C58B' : '#F1F5FA' }}>
                            {rec.seriesWinsA}
                          </span>
                          <span style={{ color: '#7689A3', margin: '0 6px' }}>-</span>
                          <span style={{ color: bLeads ? '#22C58B' : '#F1F5FA' }}>
                            {rec.seriesWinsB}
                          </span>
                        </div>
                        <div style={{ fontSize: 10.5, fontWeight: 600, color: '#7689A3', marginTop: 2 }}>
                          Series W–L
                        </div>
                        <div
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 11,
                            fontVariantNumeric: 'tabular-nums',
                            color: '#97A9C2',
                            marginTop: 2,
                          }}
                        >
                          Games {rec.gameWinsA}–{rec.gameWinsB}
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: 10,
                          minWidth: 0,
                        }}
                      >
                        <div style={{ minWidth: 0, textAlign: 'right' }}>
                          <div
                            style={{
                              fontFamily: FONT_DISPLAY,
                              fontWeight: 700,
                              fontSize: 17,
                              color: bLeads ? '#FF6B70' : '#F1F5FA',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {teamB.name}
                          </div>
                          <div style={{ fontSize: 11, color: '#7689A3' }}>
                            {teamB.ownerName || teamB.tag}
                          </div>
                        </div>
                        <TeamBadge
                          logo={teamB.logo}
                          tag={teamB.tag}
                          teamName={teamB.name}
                          useOfficialLogo={!teamB.isHuman}
                          size={34}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ALL-PRO 1ST TEAM AWARDS (SPRING & SUMMER) */}
      {yearAllPro.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <Award size={19} strokeWidth={1.75} color="#C89B3C" />
            <h2
              style={{
                margin: 0,
                fontFamily: FONT_DISPLAY,
                fontSize: 24,
                fontWeight: 800,
                color: '#F1F5FA',
              }}
            >
              Year {room.seasonYear} All-Pro 1st Team
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
              gap: 18,
            }}
          >
            {yearAllPro.map((allPro) => {
              const isSummer = allPro.split === 'SUMMER';
              const accent = isSummer ? '#C89B3C' : '#1D7AFC';
              const accentHi = isSummer ? '#E5B95C' : '#4595FF';
              return (
                <div
                  key={`${allPro.seasonYear}-${allPro.split}`}
                  style={{
                    ...panelStyle,
                    padding: 18,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingBottom: 10,
                      marginBottom: 12,
                      borderBottom: '1px solid #1E2A3B',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 7,
                        fontFamily: FONT_DISPLAY,
                        fontSize: 19,
                        fontWeight: 800,
                        color: accentHi,
                      }}
                    >
                      <Award size={15} strokeWidth={1.75} color={accent} />
                      <span>
                        {isSummer ? 'Summer' : 'Spring'} All-Pro 1st Team
                      </span>
                    </span>
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 11.5,
                        fontVariantNumeric: 'tabular-nums',
                        color: '#97A9C2',
                      }}
                    >
                      {room.settings.homeLeague} {allPro.seasonYear}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {ROLES.map((role) => {
                      const entry = allPro.players[role];
                      if (!entry) return null;
                      return (
                        <div
                          key={`${allPro.split}-${role}`}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '8px 11px',
                            borderRadius: 8,
                            background: '#182232',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                            <span
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 10.5,
                                fontWeight: 700,
                                color: accentHi,
                                background: '#111824',
                                border: '1px solid #28374E',
                                padding: '2px 6px',
                                borderRadius: 5,
                                minWidth: 36,
                                textAlign: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {role}
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'baseline',
                                  gap: 6,
                                  minWidth: 0,
                                }}
                              >
                                <span
                                  style={{
                                    fontFamily: FONT_DISPLAY,
                                    fontWeight: 700,
                                    fontSize: 16,
                                    color: '#F1F5FA',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}
                                >
                                  {entry.player.ign}
                                </span>
                                <span
                                  style={{
                                    fontFamily: FONT_MONO,
                                    fontSize: 11,
                                    color: '#7689A3',
                                    flexShrink: 0,
                                  }}
                                >
                                  {entry.player.year} {entry.player.teamShort}
                                </span>
                              </div>
                              <div style={{ fontSize: 11.5, color: '#97A9C2' }}>
                                {ROLE_LABELS[role]} — {entry.teamName} [{entry.teamTag}]
                              </div>
                            </div>
                          </div>

                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 17,
                                fontWeight: 700,
                                fontVariantNumeric: 'tabular-nums',
                                lineHeight: 1.1,
                                color: '#E5B95C',
                              }}
                            >
                              {entry.player.rating}
                            </div>
                            <div
                              style={{
                                fontFamily: FONT_MONO,
                                fontSize: 10.5,
                                fontVariantNumeric: 'tabular-nums',
                                color: '#7689A3',
                              }}
                            >
                              {entry.mvpPoints} pts
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* FINAL HUMAN ROSTERS SHOWCASE */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <Crown size={19} strokeWidth={1.75} color="#C89B3C" />
          <h2
            style={{
              margin: 0,
              fontFamily: FONT_DISPLAY,
              fontSize: 24,
              fontWeight: 800,
              color: '#F1F5FA',
            }}
          >
            Final Manager Rosters
          </h2>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: 18,
          }}
        >
          {humanTeams.map((team) => {
            const isMine = myTeam && team.id === myTeam.id;
            return (
              <div
                key={team.id}
                style={{
                  ...panelStyle,
                  padding: 18,
                  borderColor: isMine ? 'rgba(29, 122, 252, 0.55)' : '#1E2A3B',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <TeamBadge
                      logo={team.logo}
                      tag={team.tag}
                      teamName={team.name}
                      useOfficialLogo={!team.isHuman}
                      size={44}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontFamily: FONT_DISPLAY,
                          fontWeight: 800,
                          fontSize: 20,
                          color: '#F1F5FA',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          lineHeight: 1.1,
                        }}
                      >
                        {team.name}
                      </div>
                      <div style={{ fontSize: 12, color: '#97A9C2', marginTop: 2 }}>
                        {team.ownerName || 'Manager'} [{team.tag}]
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 20,
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        lineHeight: 1.1,
                        color: '#4595FF',
                      }}
                    >
                      {team.rating.totalOvr} OVR
                    </div>
                    <div
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 11,
                        fontVariantNumeric: 'tabular-nums',
                        color: '#22C58B',
                      }}
                    >
                      +{team.rating.synergyBonus.toFixed(1)} Syn
                    </div>
                  </div>
                </div>

                {/* Dynasty Career Stats & Budget */}
                {(() => {
                  const dt = team.dynastyTitles;
                  const careerTotal = dt.spring + dt.msi + dt.summer + dt.worlds;
                  return (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 6,
                        marginBottom: 10,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 11.5,
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          padding: '3px 9px',
                          borderRadius: 6,
                          background: 'rgba(34, 197, 139, 0.12)',
                          border: '1px solid rgba(34, 197, 139, 0.35)',
                          color: '#22C58B',
                        }}
                      >
                        Budget ${team.budget.toFixed(1)}M
                      </span>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 11.5,
                          fontWeight: 600,
                          fontVariantNumeric: 'tabular-nums',
                          padding: '3px 9px',
                          borderRadius: 6,
                          background: 'rgba(200, 155, 60, 0.12)',
                          border: '1px solid rgba(200, 155, 60, 0.35)',
                          color: '#E5B95C',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                        title={`Worlds: ${dt.worlds}, MSI: ${dt.msi}, Summer: ${dt.summer}, Spring: ${dt.spring}, Golden Roads: ${dt.goldenRoads}`}
                      >
                        <Crown size={11} strokeWidth={1.75} />
                        Career Titles {careerTotal}
                        {dt.worlds > 0 ? ` (${dt.worlds}W)` : ''}
                        {dt.goldenRoads > 0 ? ` (${dt.goldenRoads} GR)` : ''}
                      </span>
                    </div>
                  );
                })()}

                {/* Head Coach & Sponsor Outcome */}
                {(team.coach || team.sponsor) && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 6,
                      marginBottom: 10,
                    }}
                  >
                    {team.coach && (
                      <span
                        title={team.coach.perkLabel}
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '3px 9px',
                          borderRadius: 6,
                          background: '#182232',
                          border: '1px solid #28374E',
                          color: '#97A9C2',
                        }}
                      >
                        Coach: {team.coach.name} ({team.coach.perkLabel})
                      </span>
                    )}
                    {team.sponsor && (
                      <span
                        title={`${team.sponsor.goalLabel} (+$${team.sponsor.payoutM}M)`}
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '3px 9px',
                          borderRadius: 6,
                          background:
                            team.sponsor.status === 'PAID'
                              ? 'rgba(34, 197, 139, 0.12)'
                              : team.sponsor.status === 'FAILED'
                                ? 'rgba(229, 72, 77, 0.12)'
                                : 'rgba(200, 155, 60, 0.12)',
                          border:
                            team.sponsor.status === 'PAID'
                              ? '1px solid rgba(34, 197, 139, 0.35)'
                              : team.sponsor.status === 'FAILED'
                                ? '1px solid rgba(229, 72, 77, 0.38)'
                                : '1px solid rgba(200, 155, 60, 0.35)',
                          color:
                            team.sponsor.status === 'PAID'
                              ? '#22C58B'
                              : team.sponsor.status === 'FAILED'
                                ? '#FF6B70'
                                : '#E5B95C',
                        }}
                      >
                        Sponsor: {team.sponsor.name} — {team.sponsor.status}
                        {team.sponsor.status === 'PAID' ? ` (+$${team.sponsor.payoutM}M)` : ''}
                      </span>
                    )}
                  </div>
                )}

                {/* Titles Won */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                  {team.titles.length > 0 ? (
                    team.titles.map((title, idx) => (
                      <span
                        key={`${title}-${idx}`}
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: 6,
                          background: 'rgba(200, 155, 60, 0.14)',
                          border: '1px solid rgba(200, 155, 60, 0.4)',
                          color: '#E5B95C',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Trophy size={11} strokeWidth={1.75} /> {title}
                      </span>
                    ))
                  ) : (
                    <span style={{ fontSize: 11.5, color: '#7689A3' }}>
                      No major trophies this season
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {ROLES.map((role) => {
                    const p = team.roster[role];
                    if (!p) return null;
                    return <PlayerCard key={p.id} player={p} compact />;
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Continue Dynasty or Full Reset Actions */}
      <div style={{ textAlign: 'center' }}>
        {isHost ? (
          <div
            style={{
              display: 'inline-flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
            }}
          >
            <button
              type="button"
              disabled={busy}
              onClick={handleStartOffseason}
              style={{
                padding: '13px 28px',
                borderRadius: 8,
                border: '1px solid #4595FF',
                background: '#1D7AFC',
                color: '#F1F5FA',
                fontFamily: FONT_BODY,
                fontWeight: 700,
                fontSize: 14.5,
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.6 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 9,
              }}
            >
              <Sparkles size={16} strokeWidth={1.75} />
              {busy
                ? 'Launching Offseason...'
                : `Continue to Year ${room.seasonYear + 1} Offseason`}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleNewSeason}
              style={{
                padding: '13px 20px',
                borderRadius: 8,
                border: '1px solid #28374E',
                background: '#182232',
                color: '#97A9C2',
                fontFamily: FONT_BODY,
                fontWeight: 600,
                fontSize: 13.5,
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <RotateCcw size={14} strokeWidth={1.75} />
              Full Reset to Lobby
            </button>
          </div>
        ) : (
          <div
            style={{
              display: 'inline-block',
              padding: '12px 24px',
              borderRadius: 8,
              background: '#111824',
              border: '1px solid #1E2A3B',
              color: '#97A9C2',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            Waiting for the host to launch Year {room.seasonYear + 1} Offseason or reset the lobby...
          </div>
        )}
      </div>
    </div>
  );
};
