import React from 'react';
import { BarChart3, Skull, Trophy, X } from 'lucide-react';
import { PowerRankingRow, RoomState, TeamLogo } from '@shared/types';
import { TeamBadge } from './TeamBadge';

export interface PowerRankingsModalProps {
  room: RoomState;
  onClose: () => void;
}

const FALLBACK_LOGO: TeamLogo = {
  icon: 'shield',
  primaryColor: '#1e293b',
  accentColor: '#c8aa6e',
};

const TAG_STYLES: Record<
  PowerRankingRow['tagLabel'],
  { color: string; bg: string; border: string }
> = {
  'Title Favorite': {
    color: '#facc15',
    bg: 'rgba(250, 204, 21, 0.16)',
    border: 'rgba(250, 204, 21, 0.48)',
  },
  Contender: {
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.16)',
    border: 'rgba(56, 189, 248, 0.45)',
  },
  'Dark Horse': {
    color: '#c084fc',
    bg: 'rgba(192, 132, 252, 0.16)',
    border: 'rgba(192, 132, 252, 0.45)',
  },
  Underdog: {
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.14)',
    border: 'rgba(148, 163, 184, 0.35)',
  },
};

export const PowerRankingsModal: React.FC<PowerRankingsModalProps> = ({
  room,
  onClose,
}) => {
  const pr = room.powerRankings;
  const isWorlds = pr?.tournament === 'WORLDS';
  const groupOfDeath = pr?.groupOfDeath;
  const rows = pr?.rows ?? [];

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 96,
        background: 'rgba(3, 8, 18, 0.82)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="hex-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 900,
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background:
            'linear-gradient(165deg, rgba(14, 24, 42, 0.98) 0%, rgba(5, 11, 20, 0.99) 100%)',
          border: '1px solid rgba(200, 170, 110, 0.5)',
          borderRadius: 14,
          boxShadow: '0 22px 60px rgba(0, 0, 0, 0.78)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '18px 22px 14px',
            borderBottom: '1px solid rgba(200, 170, 110, 0.25)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: 'rgba(200, 170, 110, 0.14)',
                border: '1px solid rgba(200, 170, 110, 0.42)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#facc15',
                flexShrink: 0,
              }}
            >
              {isWorlds ? <Trophy size={20} /> : <BarChart3 size={20} />}
            </div>
            <div style={{ minWidth: 0 }}>
              <h2
                style={{
                  fontFamily: "var(--font-serif, 'Cinzel', serif)",
                  fontSize: 19,
                  letterSpacing: '0.04em',
                  color: '#f0d79a',
                  lineHeight: 1.2,
                }}
              >
                {pr
                  ? `${pr.tournament} Global Power Rankings`
                  : 'Tournament Power Rankings'}
              </h2>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                Year {room.seasonYear} ·{' '}
                {pr
                  ? isWorlds
                    ? 'Worlds Top 16 Media Poll'
                    : 'MSI Top 8 Media Poll'
                  : 'Published before MSI and Worlds'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Power Rankings Modal"
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              border: '1px solid rgba(200, 170, 110, 0.35)',
              background: 'rgba(15, 23, 42, 0.8)',
              color: '#cbd5e1',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div
          style={{
            padding: '16px 22px 22px',
            overflowY: 'auto',
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          {/* Group of Death Banner */}
          {groupOfDeath && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '12px 16px',
                borderRadius: 11,
                background:
                  'linear-gradient(135deg, rgba(153, 27, 27, 0.42), rgba(120, 53, 15, 0.34), rgba(10, 19, 34, 0.92))',
                border: '1px solid rgba(248, 113, 113, 0.65)',
                boxShadow: '0 0 22px rgba(239, 68, 68, 0.18)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Skull size={20} color="#facc15" />
                <span
                  style={{
                    fontFamily: "var(--font-display, 'Bebas Neue', sans-serif)",
                    fontSize: 22,
                    letterSpacing: '0.07em',
                    color: '#fef08a',
                  }}
                >
                  💀 GROUP OF DEATH: GROUP {groupOfDeath}
                </span>
              </div>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#fecaca',
                }}
              >
                Highest combined OVR group in the Worlds draw!
              </span>
            </div>
          )}

          {!pr || rows.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '32px 16px',
                color: '#94a3b8',
                fontSize: 13.5,
              }}
            >
              Global Power Rankings will unlock once MSI or Worlds begins.
            </div>
          ) : (
            <div
              style={{
                width: '100%',
                overflowX: 'auto',
                borderRadius: 10,
                border: '1px solid rgba(200, 170, 110, 0.24)',
                background: 'rgba(6, 12, 24, 0.78)',
              }}
            >
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  minWidth: 560,
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: 'rgba(14, 25, 45, 0.92)',
                      borderBottom: '1px solid rgba(200, 170, 110, 0.28)',
                      textAlign: 'left',
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      color: '#94a3b8',
                    }}
                  >
                    <th style={{ padding: '10px 12px', width: 54 }}>Rank</th>
                    <th style={{ padding: '10px 12px' }}>Team</th>
                    <th style={{ padding: '10px 12px', width: 84 }}>Region</th>
                    <th style={{ padding: '10px 12px', width: 76 }}>OVR</th>
                    {isWorlds && <th style={{ padding: '10px 12px', width: 84 }}>Group</th>}
                    <th style={{ padding: '10px 12px', width: 140 }}>Media Tier</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const team = room.teams[row.teamId];
                    const isHuman = Boolean(team?.isHuman);
                    const tagStyle = TAG_STYLES[row.tagLabel];
                    const isDeathGroup =
                      Boolean(groupOfDeath) && row.groupName === groupOfDeath;

                    const rankColor =
                      row.rank === 1
                        ? '#facc15'
                        : row.rank === 2
                          ? '#e2e8f0'
                          : row.rank === 3
                            ? '#fb923c'
                            : '#94a3b8';

                    return (
                      <tr
                        key={row.teamId}
                        style={{
                          borderBottom: '1px solid rgba(148, 163, 184, 0.12)',
                          background: isHuman
                            ? 'rgba(200, 170, 110, 0.08)'
                            : 'transparent',
                        }}
                      >
                        <td
                          style={{
                            padding: '10px 12px',
                            fontFamily: "var(--font-display, 'Bebas Neue', sans-serif)",
                            fontSize: 20,
                            letterSpacing: '0.04em',
                            color: rankColor,
                          }}
                        >
                          #{row.rank}
                        </td>

                        <td style={{ padding: '10px 12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <TeamBadge
                              logo={team?.logo ?? FALLBACK_LOGO}
                              tag={row.tag}
                              teamName={row.teamName}
                              useOfficialLogo={!isHuman}
                              size={32}
                            />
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
                                <span>{row.teamName}</span>
                                {isHuman && (
                                  <span
                                    style={{
                                      fontSize: 10,
                                      fontWeight: 800,
                                      padding: '1px 6px',
                                      borderRadius: 5,
                                      background: 'rgba(200, 170, 110, 0.2)',
                                      border: '1px solid rgba(200, 170, 110, 0.45)',
                                      color: '#f5dfa4',
                                    }}
                                  >
                                    MANAGER
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td style={{ padding: '10px 12px' }}>
                          <span
                            style={{
                              padding: '2px 7px',
                              borderRadius: 5,
                              background: 'rgba(148, 163, 184, 0.14)',
                              color: '#cbd5e1',
                              fontSize: 11.5,
                              fontWeight: 700,
                            }}
                          >
                            {row.region}
                          </span>
                        </td>

                        <td
                          style={{
                            padding: '10px 12px',
                            fontWeight: 800,
                            fontSize: 14,
                            color: '#f0d79a',
                          }}
                        >
                          {row.ovr.toFixed(1)}
                        </td>

                        {isWorlds && (
                          <td style={{ padding: '10px 12px' }}>
                            {row.groupName ? (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  padding: '2px 8px',
                                  borderRadius: 6,
                                  fontSize: 11.5,
                                  fontWeight: 800,
                                  background: isDeathGroup
                                    ? 'rgba(239, 68, 68, 0.2)'
                                    : 'rgba(56, 189, 248, 0.12)',
                                  border: isDeathGroup
                                    ? '1px solid rgba(248, 113, 113, 0.55)'
                                    : '1px solid rgba(56, 189, 248, 0.3)',
                                  color: isDeathGroup ? '#fca5a5' : '#7dd3fc',
                                }}
                              >
                                {isDeathGroup ? '💀 ' : ''}Grp {row.groupName}
                              </span>
                            ) : (
                              <span style={{ color: '#64748b', fontSize: 12 }}>—</span>
                            )}
                          </td>
                        )}

                        <td style={{ padding: '10px 12px' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '3px 9px',
                              borderRadius: 99,
                              fontSize: 11.5,
                              fontWeight: 800,
                              color: tagStyle.color,
                              background: tagStyle.bg,
                              border: `1px solid ${tagStyle.border}`,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {row.tagLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
