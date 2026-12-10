import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Coins,
  Crown,
  Landmark,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import { CompetitorTeam, HallOfFameEntry, RoomState } from '@shared/types';
import { getPlayerPhotoUrl } from '@shared/mediaMap';
import { RoleIcon, TeamBadge } from './TeamBadge';
import { getTierInfo } from './PlayerCard';

export interface DynastyModalProps {
  room: RoomState;
  onClose: () => void;
}

type DynastyTab = 'leaderboard' | 'history' | 'hof';

const cardStyle: React.CSSProperties = {
  background: 'linear-gradient(165deg, rgba(14, 24, 42, 0.98) 0%, rgba(5, 11, 20, 0.99) 100%)',
  border: '1px solid rgba(200, 170, 110, 0.48)',
  borderRadius: 14,
  boxShadow: '0 22px 60px rgba(0, 0, 0, 0.72)',
};

const HofPortrait: React.FC<{ entry: HallOfFameEntry; borderColor: string }> = ({
  entry,
  borderColor,
}) => {
  const src = getPlayerPhotoUrl(entry.playerId, entry.ign);
  const [failed, setFailed] = useState(false);
  const initials = entry.ign.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'LG';

  return (
    <div
      style={{
        width: 58,
        height: 58,
        borderRadius: '50%',
        border: `2px solid ${borderColor}`,
        background: 'radial-gradient(circle at 30% 25%, rgba(200, 170, 110, 0.3), #060d1b 82%)',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        boxShadow: '0 0 16px rgba(200, 170, 110, 0.22)',
      }}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={entry.ign}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'top center',
            display: 'block',
          }}
        />
      ) : (
        <span
          style={{
            fontFamily: "'Cinzel', serif",
            fontWeight: 800,
            fontSize: 18,
            color: '#f5dfa4',
          }}
        >
          {initials}
        </span>
      )}
    </div>
  );
};

export const DynastyModal: React.FC<DynastyModalProps> = ({ room, onClose }) => {
  const [tab, setTab] = useState<DynastyTab>('leaderboard');

  const humanTeamIdSet = useMemo(() => new Set(room.humanTeamIds), [room.humanTeamIds]);

  const rankedManagers = useMemo(() => {
    const teams = room.humanTeamIds
      .map((id) => room.teams[id])
      .filter((t): t is CompetitorTeam => Boolean(t));

    return [...teams].sort((a, b) => {
      const dtA = a.dynastyTitles;
      const dtB = b.dynastyTitles;
      if (dtB.worlds !== dtA.worlds) return dtB.worlds - dtA.worlds;
      if (dtB.goldenRoads !== dtA.goldenRoads) return dtB.goldenRoads - dtA.goldenRoads;
      if (dtB.msi !== dtA.msi) return dtB.msi - dtA.msi;
      const splitsB = dtB.spring + dtB.summer;
      const splitsA = dtA.spring + dtA.summer;
      if (splitsB !== splitsA) return splitsB - splitsA;
      return b.rating.totalOvr - a.rating.totalOvr;
    });
  }, [room.humanTeamIds, room.teams]);

  const getFriendH2H = (teamId: string): { wins: number; losses: number } => {
    let wins = 0;
    let losses = 0;
    for (const rec of room.h2hRecords ?? []) {
      if (rec.teamAId === teamId && humanTeamIdSet.has(rec.teamBId)) {
        wins += rec.seriesWinsA;
        losses += rec.seriesWinsB;
      } else if (rec.teamBId === teamId && humanTeamIdSet.has(rec.teamAId)) {
        wins += rec.seriesWinsB;
        losses += rec.seriesWinsA;
      }
    }
    return { wins, losses };
  };

  const history = room.dynastyHistory ?? [];
  const hallOfFame = room.hallOfFame ?? [];

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 98,
        background: 'rgba(3, 8, 18, 0.82)',
        backdropFilter: 'blur(7px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
      }}
    >
      <div
        className="hex-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          ...cardStyle,
          width: '100%',
          maxWidth: 1020,
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 24px 14px',
            borderBottom: '1px solid rgba(200, 170, 110, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            background:
              'linear-gradient(90deg, rgba(16, 27, 46, 0.96) 0%, rgba(200, 170, 110, 0.12) 50%, rgba(16, 27, 46, 0.96) 100%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 10,
                background: 'rgba(200, 170, 110, 0.18)',
                border: '1px solid rgba(200, 170, 110, 0.55)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#f5dfa4',
              }}
            >
              <Crown size={22} />
            </div>
            <div>
              <div
                style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: 20,
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  color: '#f0e6d2',
                }}
              >
                WORLDS MAYHEM DYNASTY ARCHIVE
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>
                Year {room.seasonYear} · {room.settings.homeLeague} Franchise Era ·{' '}
                {history.length} Completed Season{history.length === 1 ? '' : 's'} ·{' '}
                {hallOfFame.length} Hall of Fame Legend{hallOfFame.length === 1 ? '' : 's'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dynasty Archive"
            style={{
              background: 'rgba(148, 163, 184, 0.14)',
              border: '1px solid rgba(148, 163, 184, 0.28)',
              borderRadius: 8,
              padding: 7,
              color: '#cbd5e1',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Tabs */}
        <div
          style={{
            display: 'flex',
            gap: 8,
            padding: '12px 24px',
            borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
            background: 'rgba(6, 13, 24, 0.65)',
            flexWrap: 'wrap',
          }}
        >
          {(
            [
              { id: 'leaderboard', label: '🏆 All-Time Leaderboard', icon: <Trophy size={14} /> },
              { id: 'history', label: '📅 Year-by-Year Champions', icon: <Calendar size={14} /> },
              { id: 'hof', label: '🏛️ Hall of Fame Legends', icon: <Landmark size={14} /> },
            ] as Array<{ id: DynastyTab; label: string; icon: React.ReactNode }>
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                style={{
                  padding: '8px 16px',
                  borderRadius: 8,
                  border: active
                    ? '1px solid rgba(200, 170, 110, 0.7)'
                    : '1px solid rgba(148, 163, 184, 0.2)',
                  background: active
                    ? 'rgba(200, 170, 110, 0.18)'
                    : 'rgba(10, 19, 34, 0.75)',
                  color: active ? '#f5dfa4' : '#94a3b8',
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: '0.05em',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Tab Body */}
        <div style={{ padding: 22, overflowY: 'auto', flex: 1 }}>
          {/* TAB 1: ALL-TIME LEADERBOARD */}
          {tab === 'leaderboard' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {rankedManagers.map((team, index) => {
                const dt = team.dynastyTitles;
                const splits = dt.spring + dt.summer;
                const h2h = getFriendH2H(team.id);
                const isFirst = index === 0;

                return (
                  <div
                    key={team.id}
                    style={{
                      padding: '14px 18px',
                      borderRadius: 11,
                      background: isFirst
                        ? 'linear-gradient(135deg, rgba(200, 170, 110, 0.14) 0%, rgba(10, 19, 34, 0.94) 65%)'
                        : 'rgba(8, 15, 28, 0.85)',
                      border: isFirst
                        ? '1px solid rgba(200, 170, 110, 0.6)'
                        : '1px solid rgba(148, 163, 184, 0.2)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 14,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 220 }}>
                      <div
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: '50%',
                          background: isFirst
                            ? 'rgba(200, 170, 110, 0.24)'
                            : 'rgba(148, 163, 184, 0.12)',
                          border: isFirst
                            ? '1px solid #f5dfa4'
                            : '1px solid rgba(148, 163, 184, 0.25)',
                          color: isFirst ? '#f5dfa4' : '#94a3b8',
                          fontFamily: "'Bebas Neue', sans-serif",
                          fontSize: 18,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        #{index + 1}
                      </div>

                      <TeamBadge
                        logo={team.logo}
                        tag={team.tag}
                        teamName={team.name}
                        useOfficialLogo={!team.isHuman}
                        size={40}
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
                          {team.name}
                        </div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>
                          {team.ownerName ? `GM: ${team.ownerName} · ` : ''}
                          Current OVR:{' '}
                          <strong style={{ color: '#5eead4' }}>{team.rating.totalOvr}</strong>
                        </div>
                      </div>
                    </div>

                    {/* Trophy & Dynasty Metrics */}
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      {[
                        { label: 'WORLDS', val: dt.worlds, color: '#f5dfa4' },
                        { label: 'MSI', val: dt.msi, color: '#38bdf8' },
                        { label: 'SPLITS', val: splits, color: '#cbd5e1' },
                        { label: 'GOLDEN RD', val: dt.goldenRoads, color: '#fbbf24' },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          style={{
                            minWidth: 66,
                            padding: '6px 10px',
                            borderRadius: 8,
                            background: 'rgba(5, 11, 20, 0.8)',
                            border: '1px solid rgba(148, 163, 184, 0.16)',
                            textAlign: 'center',
                          }}
                        >
                          <div style={{ fontSize: 9, fontWeight: 800, color: '#64748b' }}>
                            {stat.label}
                          </div>
                          <div
                            style={{
                              fontFamily: "'Bebas Neue', sans-serif",
                              fontSize: 22,
                              lineHeight: 1.05,
                              color: stat.val > 0 ? stat.color : '#475569',
                            }}
                          >
                            {stat.val}
                          </div>
                        </div>
                      ))}

                      <div
                        style={{
                          minWidth: 82,
                          padding: '6px 10px',
                          borderRadius: 8,
                          background: 'rgba(5, 11, 20, 0.8)',
                          border: '1px solid rgba(200, 170, 110, 0.3)',
                          textAlign: 'center',
                        }}
                      >
                        <div
                          style={{
                            fontSize: 9,
                            fontWeight: 800,
                            color: '#94a3b8',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                          }}
                        >
                          <Coins size={10} color="#c8aa6e" /> BUDGET
                        </div>
                        <div
                          style={{
                            fontFamily: "'Bebas Neue', sans-serif",
                            fontSize: 21,
                            lineHeight: 1.05,
                            color: '#f5dfa4',
                          }}
                        >
                          ${team.budget.toFixed(1)}M
                        </div>
                      </div>

                      <div
                        style={{
                          minWidth: 92,
                          padding: '6px 10px',
                          borderRadius: 8,
                          background: 'rgba(5, 11, 20, 0.8)',
                          border: '1px solid rgba(10, 200, 185, 0.3)',
                          textAlign: 'center',
                        }}
                      >
                        <div
                          style={{
                            fontSize: 9,
                            fontWeight: 800,
                            color: '#94a3b8',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                          }}
                        >
                          <Swords size={10} color="#0ac8b9" /> FRIEND H2H
                        </div>
                        <div
                          style={{
                            fontFamily: "'Bebas Neue', sans-serif",
                            fontSize: 21,
                            lineHeight: 1.05,
                            color: '#5eead4',
                          }}
                        >
                          {h2h.wins}W - {h2h.losses}L
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: YEAR-BY-YEAR CHAMPIONS */}
          {tab === 'history' && (
            <>
              {history.length === 0 ? (
                <div
                  style={{
                    padding: '44px 20px',
                    textAlign: 'center',
                    color: '#94a3b8',
                    borderRadius: 10,
                    border: '1px dashed rgba(200, 170, 110, 0.3)',
                    background: 'rgba(5, 11, 20, 0.55)',
                  }}
                >
                  <Trophy size={30} color="rgba(200, 170, 110, 0.45)" style={{ marginBottom: 10 }} />
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#e2e8f0' }}>
                    Year {room.seasonYear} is still underway!
                  </div>
                  <div style={{ fontSize: 12, marginTop: 4 }}>
                    Complete Worlds to etch the first dynasty champions into history.
                  </div>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table
                    style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      fontSize: 12,
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          borderBottom: '1px solid rgba(200, 170, 110, 0.3)',
                          color: '#c8aa6e',
                          textAlign: 'left',
                          fontSize: 11,
                          letterSpacing: '0.07em',
                          textTransform: 'uppercase',
                        }}
                      >
                        <th style={{ padding: '10px 12px' }}>Year</th>
                        <th style={{ padding: '10px 12px' }}>Spring</th>
                        <th style={{ padding: '10px 12px' }}>MSI</th>
                        <th style={{ padding: '10px 12px' }}>Summer</th>
                        <th style={{ padding: '10px 12px' }}>Worlds</th>
                        <th style={{ padding: '10px 12px' }}>MVPs</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((rec) => (
                        <tr
                          key={rec.seasonYear}
                          style={{
                            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
                            background: rec.goldenRoadTeamId
                              ? 'rgba(250, 204, 21, 0.06)'
                              : 'transparent',
                          }}
                        >
                          <td style={{ padding: '12px', whiteSpace: 'nowrap' }}>
                            <div
                              style={{
                                fontFamily: "'Bebas Neue', sans-serif",
                                fontSize: 19,
                                color: '#f5dfa4',
                                letterSpacing: '0.06em',
                              }}
                            >
                              YEAR {rec.seasonYear}
                            </div>
                            <div style={{ fontSize: 10, color: '#64748b' }}>{rec.homeLeague}</div>
                            {rec.goldenRoadTeamId && (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  marginTop: 4,
                                  fontSize: 9,
                                  fontWeight: 800,
                                  padding: '2px 6px',
                                  borderRadius: 999,
                                  background: 'rgba(250, 204, 21, 0.18)',
                                  border: '1px solid rgba(250, 204, 21, 0.5)',
                                  color: '#fde047',
                                }}
                              >
                                <Sparkles size={10} /> GOLDEN ROAD
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '12px', color: '#e2e8f0', fontWeight: 600 }}>
                            {rec.springChampName ?? '—'}
                          </td>
                          <td style={{ padding: '12px', color: '#38bdf8', fontWeight: 700 }}>
                            {rec.msiChampName ?? '—'}
                          </td>
                          <td style={{ padding: '12px', color: '#e2e8f0', fontWeight: 600 }}>
                            {rec.summerChampName ?? '—'}
                          </td>
                          <td style={{ padding: '12px', color: '#f5dfa4', fontWeight: 800 }}>
                            {rec.worldsChampName ? `🏆 ${rec.worldsChampName}` : '—'}
                          </td>
                          <td style={{ padding: '12px', color: '#cbd5e1' }}>
                            {rec.seasonMvpIgn && (
                              <div>
                                <span style={{ color: '#94a3b8' }}>Season:</span>{' '}
                                <strong>{rec.seasonMvpIgn}</strong>
                              </div>
                            )}
                            {rec.worldsMvpIgn && (
                              <div>
                                <span style={{ color: '#c8aa6e' }}>Worlds:</span>{' '}
                                <strong style={{ color: '#f5dfa4' }}>{rec.worldsMvpIgn}</strong>
                              </div>
                            )}
                            {!rec.seasonMvpIgn && !rec.worldsMvpIgn && '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {/* TAB 3: HALL OF FAME LEGENDS */}
          {tab === 'hof' && (
            <>
              {hallOfFame.length === 0 ? (
                <div
                  style={{
                    padding: '44px 20px',
                    textAlign: 'center',
                    color: '#94a3b8',
                    borderRadius: 10,
                    border: '1px dashed rgba(200, 170, 110, 0.3)',
                    background: 'rgba(5, 11, 20, 0.55)',
                  }}
                >
                  <Landmark
                    size={30}
                    color="rgba(200, 170, 110, 0.45)"
                    style={{ marginBottom: 10 }}
                  />
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#e2e8f0' }}>
                    The Hall of Fame awaits its first inductee
                  </div>
                  <div style={{ fontSize: 12, marginTop: 4 }}>
                    Veterans who retire after multi-year dynasty runs will be immortalized here.
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
                    gap: 14,
                  }}
                >
                  {hallOfFame.map((entry) => {
                    const tier = getTierInfo(entry.peakOvr);
                    return (
                      <div
                        key={entry.id}
                        style={{
                          padding: 16,
                          borderRadius: 12,
                          background:
                            'linear-gradient(155deg, rgba(200, 170, 110, 0.12) 0%, rgba(8, 15, 28, 0.96) 65%)',
                          border: `1px solid ${tier.border}`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 12,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <HofPortrait entry={entry} borderColor={tier.color} />

                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span
                                style={{
                                  fontFamily: "'Cinzel', serif",
                                  fontWeight: 800,
                                  fontSize: 17,
                                  color: '#f0e6d2',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {entry.ign}
                              </span>
                              <RoleIcon role={entry.role} size={14} />
                            </div>
                            <div style={{ fontSize: 11, color: '#c8aa6e', fontWeight: 700 }}>
                              {entry.orgName}
                            </div>
                            <div style={{ fontSize: 11, color: '#94a3b8' }}>
                              {entry.year} {entry.teamShort} · Retired Year {entry.retiredInYear}
                            </div>
                          </div>

                          <div
                            style={{
                              padding: '5px 9px',
                              borderRadius: 8,
                              background: tier.bg,
                              border: `1px solid ${tier.border}`,
                              textAlign: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <div
                              style={{
                                fontFamily: "'Bebas Neue', sans-serif",
                                fontSize: 22,
                                lineHeight: 1,
                                color: tier.color,
                              }}
                            >
                              {entry.peakOvr}
                            </div>
                            <div style={{ fontSize: 8, fontWeight: 800, color: tier.color }}>
                              PEAK OVR
                            </div>
                          </div>
                        </div>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: 8,
                            paddingTop: 10,
                            borderTop: '1px solid rgba(148, 163, 184, 0.16)',
                            textAlign: 'center',
                          }}
                        >
                          <div>
                            <div style={{ fontSize: 9, fontWeight: 800, color: '#64748b' }}>
                              SEASONS
                            </div>
                            <div
                              style={{
                                fontFamily: "'Bebas Neue', sans-serif",
                                fontSize: 20,
                                color: '#e2e8f0',
                              }}
                            >
                              {entry.seasonsPlayed}
                            </div>
                          </div>
                          <div>
                            <div style={{ fontSize: 9, fontWeight: 800, color: '#64748b' }}>
                              TITLES
                            </div>
                            <div
                              style={{
                                fontFamily: "'Bebas Neue', sans-serif",
                                fontSize: 20,
                                color: '#f5dfa4',
                              }}
                            >
                              {entry.titles}
                            </div>
                          </div>
                          <div>
                            <div
                              style={{
                                fontSize: 9,
                                fontWeight: 800,
                                color: '#64748b',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 2,
                              }}
                            >
                              <Award size={10} color="#0ac8b9" /> MVPS
                            </div>
                            <div
                              style={{
                                fontFamily: "'Bebas Neue', sans-serif",
                                fontSize: 20,
                                color: '#5eead4',
                              }}
                            >
                              {entry.mvps}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
