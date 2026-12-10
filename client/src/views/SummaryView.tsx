import React from 'react';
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

const cardStyle: React.CSSProperties = {
  background: 'linear-gradient(165deg, rgba(16, 27, 46, 0.94) 0%, rgba(8, 15, 28, 0.97) 100%)',
  border: '1px solid rgba(200, 170, 110, 0.36)',
  borderRadius: 12,
  boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
};

export const SummaryView: React.FC<SummaryViewProps> = ({
  room,
  playerId,
  myTeam,
  isHost,
  busy,
  onAction,
}) => {
  const awards = room.seasonAwards;
  const springChampId = awards?.springChampId ?? room.spring?.playoffs.championId ?? null;
  const msiChampId = awards?.msiChampId ?? room.msi?.championId ?? null;
  const summerChampId = awards?.summerChampId ?? room.summer?.playoffs.championId ?? null;
  const worldsChampId = awards?.worldsChampId ?? room.worlds?.championId ?? null;
  const goldenRoadTeam = awards?.goldenRoadTeamId ? room.teams[awards.goldenRoadTeamId] ?? null : null;

  const trophySlots = [
    {
      label: `${room.settings.homeLeague} SPRING CHAMPION`,
      team: springChampId ? room.teams[springChampId] ?? null : null,
      accent: '#38bdf8',
    },
    {
      label: 'MSI CHAMPION',
      team: msiChampId ? room.teams[msiChampId] ?? null : null,
      accent: '#0ac8b9',
    },
    {
      label: `${room.settings.homeLeague} SUMMER CHAMPION`,
      team: summerChampId ? room.teams[summerChampId] ?? null : null,
      accent: '#fb923c',
    },
    {
      label: 'WORLD CHAMPION',
      team: worldsChampId ? room.teams[worldsChampId] ?? null : null,
      accent: '#facc15',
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
    <div style={{ maxWidth: 1280, margin: '0 auto', padding: '20px 20px 70px' }}>
      {/* Header Title */}
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 14px',
            borderRadius: 999,
            border: '1px solid rgba(200, 170, 110, 0.5)',
            background: 'rgba(200, 170, 110, 0.14)',
            color: '#f5dfa4',
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            marginBottom: 10,
          }}
        >
          <Trophy size={13} />
          YEAR {room.seasonYear} · DYNASTY ARCHIVE
        </div>
        <h1
          style={{
            margin: 0,
            fontFamily: "'Cinzel', serif",
            fontSize: 'clamp(26px, 4vw, 42px)',
            fontWeight: 800,
            letterSpacing: '0.07em',
            background: 'linear-gradient(180deg, #fff5dc 0%, #c8aa6e 70%, #8c6b2f 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          YEAR {room.seasonYear} HALL OF FAME &amp; RECAP
        </h1>
      </div>

      {/* GOLDEN ROAD BANNER */}
      {goldenRoadTeam && (
        <div
          className="hex-card"
          style={{
            ...cardStyle,
            padding: '26px 24px',
            marginBottom: 26,
            textAlign: 'center',
            border: '2px solid #facc15',
            background:
              'radial-gradient(ellipse at center, rgba(250, 204, 21, 0.24) 0%, rgba(161, 98, 7, 0.18) 45%, rgba(8, 15, 28, 0.98) 100%)',
            boxShadow: '0 0 42px rgba(250, 204, 21, 0.28)',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              color: '#fef08a',
              fontSize: 12,
              fontWeight: 900,
              letterSpacing: '0.2em',
              marginBottom: 10,
            }}
          >
            <Sparkles size={16} />
            SPRING · MSI · SUMMER · WORLDS
            <Sparkles size={16} />
          </div>
          <div
            style={{
              fontFamily: "'Cinzel', serif",
              fontSize: 'clamp(26px, 4vw, 40px)',
              fontWeight: 900,
              color: '#facc15',
              letterSpacing: '0.1em',
              textShadow: '0 0 24px rgba(250, 204, 21, 0.45)',
              marginBottom: 14,
            }}
          >
            GOLDEN ROAD ACHIEVED
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14 }}>
            <TeamBadge
              logo={goldenRoadTeam.logo}
              tag={goldenRoadTeam.tag}
              teamName={goldenRoadTeam.name}
              useOfficialLogo={!goldenRoadTeam.isHuman}
              size={56}
            />
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontFamily: "'Cinzel', serif", fontSize: 22, fontWeight: 800, color: '#fffbeb' }}>
                {goldenRoadTeam.name} [{goldenRoadTeam.tag}]
              </div>
              <div style={{ fontSize: 13, color: '#fde68a' }}>
                {goldenRoadTeam.ownerName ? `Managed by ${goldenRoadTeam.ownerName} · ` : ''}
                {goldenRoadTeam.rating.totalOvr} Total OVR · Undisputed Dynasty
              </div>
            </div>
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
              className="hex-card"
              style={{
                ...cardStyle,
                padding: 20,
                textAlign: 'center',
                borderColor: `${slot.accent}88`,
                background: `radial-gradient(circle at top, ${slot.accent}22 0%, rgba(9, 17, 32, 0.97) 68%)`,
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: '0.12em',
                  color: slot.accent,
                  marginBottom: 14,
                }}
              >
                <Trophy size={14} />
                {slot.label}
              </div>

              {team ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <TeamBadge
                    logo={team.logo}
                    tag={team.tag}
                    teamName={team.name}
                    useOfficialLogo={!team.isHuman}
                    size={64}
                  />
                  <div>
                    <div
                      style={{
                        fontFamily: "'Cinzel', serif",
                        fontSize: 18,
                        fontWeight: 800,
                        color: '#f0e6d2',
                      }}
                    >
                      {team.name}
                    </div>
                    <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                      {team.region} · <strong style={{ color: slot.accent }}>{team.rating.totalOvr} OVR</strong>
                      {team.ownerName ? ` · ${team.ownerName}` : ''}
                    </div>
                    {isMine && (
                      <span
                        style={{
                          display: 'inline-block',
                          marginTop: 6,
                          fontSize: 10,
                          fontWeight: 800,
                          color: '#04121e',
                          background: '#0ac8b9',
                          padding: '2px 8px',
                          borderRadius: 4,
                        }}
                      >
                        YOUR TROPHY
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ color: '#64748b', fontSize: 13, padding: '20px 0' }}>TBD</div>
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
        <div className="hex-card" style={{ ...cardStyle, padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <Award size={20} color="#facc15" />
            <h2
              style={{
                margin: 0,
                fontFamily: "'Cinzel', serif",
                fontSize: 17,
                color: '#f0e6d2',
                letterSpacing: '0.06em',
              }}
            >
              MVP SPOTLIGHTS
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
                    marginBottom: 6,
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: '#38bdf8' }}>
                    ★ SEASON MVP · {seasonMvp.teamName}
                  </span>
                  <span style={{ fontSize: 11, color: '#94a3b8' }}>{seasonMvp.points} MVP pts</span>
                </div>
                <PlayerCard
                  player={seasonMvp.player}
                  selected
                  subtitle={`Season MVP · ${seasonMvp.teamName}`}
                />
              </div>
            ) : (
              <div style={{ fontSize: 13, color: '#64748b' }}>Season MVP not recorded.</div>
            )}

            {worldsMvp ? (
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: '#facc15' }}>
                    ★ WORLDS FINALS MVP · {worldsMvp.teamName}
                  </span>
                  <span style={{ fontSize: 11, color: '#94a3b8' }}>{worldsMvp.points} pts</span>
                </div>
                <PlayerCard
                  player={worldsMvp.player}
                  selected
                  subtitle={`Worlds MVP · ${worldsMvp.teamName}`}
                />
              </div>
            ) : (
              <div style={{ fontSize: 13, color: '#64748b' }}>Worlds MVP not recorded.</div>
            )}
          </div>
        </div>

        {/* Friend vs Friend Head-to-Head Rivalry Board */}
        <div className="hex-card" style={{ ...cardStyle, padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <Swords size={20} color="#0ac8b9" />
            <h2
              style={{
                margin: 0,
                fontFamily: "'Cinzel', serif",
                fontSize: 17,
                color: '#f0e6d2',
                letterSpacing: '0.06em',
              }}
            >
              FRIEND HEAD-TO-HEAD RIVALRIES
            </h2>
          </div>

          {humanTeams.length < 2 ? (
            <div
              style={{
                padding: '28px 18px',
                borderRadius: 10,
                background: 'rgba(6, 13, 24, 0.72)',
                border: '1px dashed rgba(200, 170, 110, 0.25)',
                color: '#94a3b8',
                fontSize: 13,
                textAlign: 'center',
                lineHeight: 1.6,
              }}
            >
              Solo Season complete! Invite 1–3 friends in the lobby next season to track full-season
              Friend vs Friend series &amp; game rivalries.
            </div>
          ) : friendH2H.length === 0 ? (
            <div
              style={{
                padding: '24px 16px',
                borderRadius: 10,
                background: 'rgba(6, 13, 24, 0.72)',
                color: '#94a3b8',
                fontSize: 13,
                textAlign: 'center',
              }}
            >
              No head-to-head friend matches recorded this season.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                      borderRadius: 10,
                      background: 'rgba(6, 13, 24, 0.82)',
                      border: '1px solid rgba(200, 170, 110, 0.3)',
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
                          size={36}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 800,
                              fontSize: 14,
                              color: aLeads ? '#facc15' : '#f0e6d2',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {teamA.name}
                          </div>
                          <div style={{ fontSize: 11, color: '#94a3b8' }}>
                            {teamA.ownerName || teamA.tag}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'center' }}>
                        <div
                          style={{
                            fontFamily: "'Bebas Neue', sans-serif",
                            fontSize: 28,
                            lineHeight: 1,
                            letterSpacing: '0.08em',
                            color: '#f0e6d2',
                          }}
                        >
                          <span style={{ color: aLeads ? '#4ade80' : '#f0e6d2' }}>
                            {rec.seriesWinsA}
                          </span>
                          <span style={{ color: '#64748b', margin: '0 6px' }}>-</span>
                          <span style={{ color: bLeads ? '#4ade80' : '#f0e6d2' }}>
                            {rec.seriesWinsB}
                          </span>
                        </div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.08em' }}>
                          SERIES W–L
                        </div>
                        <div style={{ fontSize: 11, color: '#0ac8b9', marginTop: 2 }}>
                          Games: {rec.gameWinsA} – {rec.gameWinsB}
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
                              fontWeight: 800,
                              fontSize: 14,
                              color: bLeads ? '#facc15' : '#f0e6d2',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {teamB.name}
                          </div>
                          <div style={{ fontSize: 11, color: '#94a3b8' }}>
                            {teamB.ownerName || teamB.tag}
                          </div>
                        </div>
                        <TeamBadge
                          logo={teamB.logo}
                          tag={teamB.tag}
                          teamName={teamB.name}
                          useOfficialLogo={!teamB.isHuman}
                          size={36}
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
            <Award size={18} color="#facc15" />
            <h2
              style={{
                margin: 0,
                fontFamily: "'Cinzel', serif",
                fontSize: 18,
                color: '#f0e6d2',
                letterSpacing: '0.06em',
              }}
            >
              YEAR {room.seasonYear} ALL-PRO 1ST TEAM AWARDS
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
              const accent = isSummer ? '#fb923c' : '#38bdf8';
              return (
                <div
                  key={`${allPro.seasonYear}-${allPro.split}`}
                  className="hex-card"
                  style={{
                    ...cardStyle,
                    padding: 18,
                    borderColor: `${accent}66`,
                    background: `radial-gradient(circle at top right, ${accent}18 0%, rgba(8, 15, 28, 0.97) 65%)`,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 12,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: "'Cinzel', serif",
                        fontSize: 15,
                        fontWeight: 800,
                        color: accent,
                        letterSpacing: '0.07em',
                      }}
                    >
                      ★ {allPro.split} ALL-PRO 1ST TEAM
                    </span>
                    <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700 }}>
                      {room.settings.homeLeague} · Year {allPro.seasonYear}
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
                            background: 'rgba(6, 13, 24, 0.8)',
                            border: '1px solid rgba(200, 170, 110, 0.22)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 900,
                                letterSpacing: '0.08em',
                                color: accent,
                                background: `${accent}20`,
                                border: `1px solid ${accent}55`,
                                padding: '2px 6px',
                                borderRadius: 5,
                                minWidth: 34,
                                textAlign: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {role}
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontWeight: 800,
                                  fontSize: 13,
                                  color: '#f0e6d2',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {entry.player.ign}{' '}
                                <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8' }}>
                                  ({entry.player.year} {entry.player.teamShort})
                                </span>
                              </div>
                              <div style={{ fontSize: 11, color: '#94a3b8' }}>
                                {ROLE_LABELS[role]} · {entry.teamName} [{entry.teamTag}]
                              </div>
                            </div>
                          </div>

                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div
                              style={{
                                fontFamily: "'Bebas Neue', sans-serif",
                                fontSize: 20,
                                lineHeight: 1,
                                color: '#facc15',
                              }}
                            >
                              {entry.player.rating}
                            </div>
                            <div style={{ fontSize: 10, color: '#64748b' }}>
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
          <Crown size={18} color="#c8aa6e" />
          <h2
            style={{
              margin: 0,
              fontFamily: "'Cinzel', serif",
              fontSize: 18,
              color: '#f0e6d2',
              letterSpacing: '0.06em',
            }}
          >
            FINAL MANAGER ROSTERS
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
                className="hex-card"
                style={{
                  ...cardStyle,
                  padding: 18,
                  borderColor: isMine ? 'rgba(10, 200, 185, 0.6)' : 'rgba(200, 170, 110, 0.35)',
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
                          fontFamily: "'Cinzel', serif",
                          fontWeight: 800,
                          fontSize: 16,
                          color: '#f0e6d2',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {team.name}
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8' }}>
                        {team.ownerName || 'Manager'} · [{team.tag}]
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div
                      style={{
                        fontFamily: "'Bebas Neue', sans-serif",
                        fontSize: 26,
                        lineHeight: 1,
                        color: '#facc15',
                      }}
                    >
                      {team.rating.totalOvr} OVR
                    </div>
                    <div style={{ fontSize: 10, color: '#0ac8b9' }}>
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
                          fontSize: 11,
                          fontWeight: 800,
                          padding: '3px 9px',
                          borderRadius: 999,
                          background: 'rgba(16, 185, 129, 0.15)',
                          border: '1px solid rgba(52, 211, 153, 0.45)',
                          color: '#6ee7b7',
                        }}
                      >
                        Budget: ${team.budget.toFixed(1)}M
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          padding: '3px 9px',
                          borderRadius: 999,
                          background: 'rgba(200, 170, 110, 0.14)',
                          border: '1px solid rgba(200, 170, 110, 0.45)',
                          color: '#f5dfa4',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                        title={`Worlds: ${dt.worlds} · MSI: ${dt.msi} · Summer: ${dt.summer} · Spring: ${dt.spring} · Golden Roads: ${dt.goldenRoads}`}
                      >
                        <Crown size={11} />
                        Dynasty Career Titles: {careerTotal}
                        {dt.worlds > 0 ? ` (${dt.worlds}W)` : ''}
                        {dt.goldenRoads > 0 ? ` · ${dt.goldenRoads}★ GR` : ''}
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
                          fontWeight: 700,
                          padding: '3px 9px',
                          borderRadius: 999,
                          background: 'rgba(10, 200, 185, 0.12)',
                          border: '1px solid rgba(10, 200, 185, 0.42)',
                          color: '#5eead4',
                        }}
                      >
                        Coach: {team.coach.name} · {team.coach.perkLabel}
                      </span>
                    )}
                    {team.sponsor && (
                      <span
                        title={`${team.sponsor.goalLabel} (+$${team.sponsor.payoutM}M)`}
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          padding: '3px 9px',
                          borderRadius: 999,
                          background:
                            team.sponsor.status === 'PAID'
                              ? 'rgba(16, 185, 129, 0.18)'
                              : team.sponsor.status === 'FAILED'
                                ? 'rgba(239, 68, 68, 0.18)'
                                : 'rgba(250, 204, 21, 0.15)',
                          border:
                            team.sponsor.status === 'PAID'
                              ? '1px solid rgba(52, 211, 153, 0.55)'
                              : team.sponsor.status === 'FAILED'
                                ? '1px solid rgba(248, 113, 113, 0.55)'
                                : '1px solid rgba(250, 204, 21, 0.45)',
                          color:
                            team.sponsor.status === 'PAID'
                              ? '#6ee7b7'
                              : team.sponsor.status === 'FAILED'
                                ? '#fca5a5'
                                : '#fef08a',
                        }}
                      >
                        Sponsor: {team.sponsor.name} · {team.sponsor.status}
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
                          fontSize: 10,
                          fontWeight: 800,
                          padding: '3px 8px',
                          borderRadius: 999,
                          background: 'rgba(250, 204, 21, 0.16)',
                          border: '1px solid rgba(250, 204, 21, 0.45)',
                          color: '#fde047',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Trophy size={10} /> {title}
                      </span>
                    ))
                  ) : (
                    <span style={{ fontSize: 11, color: '#64748b' }}>No major trophies this season</span>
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
              gap: 14,
            }}
          >
            <button
              type="button"
              disabled={busy}
              onClick={handleStartOffseason}
              style={{
                padding: '15px 32px',
                borderRadius: 10,
                border: '1.5px solid #fef08a',
                background: 'linear-gradient(135deg, #facc15 0%, #c8aa6e 58%, #9b7939 100%)',
                color: '#09111f',
                fontFamily: "'Cinzel', serif",
                fontWeight: 900,
                fontSize: 15,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                boxShadow: '0 0 34px rgba(250, 204, 21, 0.42)',
              }}
            >
              <Sparkles size={18} />
              {busy
                ? 'Launching Offseason...'
                : `Continue to Year ${room.seasonYear + 1} Offseason (Dynasty)`}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleNewSeason}
              style={{
                padding: '13px 22px',
                borderRadius: 10,
                border: '1px solid rgba(148, 163, 184, 0.4)',
                background: 'rgba(15, 23, 42, 0.55)',
                color: '#cbd5e1',
                fontWeight: 700,
                fontSize: 13,
                letterSpacing: '0.05em',
                cursor: busy ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <RotateCcw size={15} />
              Full Reset to Lobby
            </button>
          </div>
        ) : (
          <div
            style={{
              display: 'inline-block',
              padding: '12px 24px',
              borderRadius: 10,
              background: 'rgba(10, 200, 185, 0.1)',
              border: '1px solid rgba(10, 200, 185, 0.35)',
              color: '#99f6e4',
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
