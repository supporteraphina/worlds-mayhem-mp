import React, { useMemo, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Newspaper,
  Radio,
  Trophy,
  X,
} from 'lucide-react';
import { AllProAward, NewsItem, ROLES } from '@shared/types';
import { getPlayerPhotoUrl } from '@shared/mediaMap';
import { getRatingTier } from '@shared/rating';
import { RoleIcon } from './TeamBadge';

export interface NewsTickerProps {
  news: NewsItem[];
  allProHistory: AllProAward[];
}

type DrawerTab = 'news' | 'allpro';

const CATEGORY_META: Record<
  NewsItem['category'],
  { tag: string; color: string; bg: string; border: string }
> = {
  TRANSFER: {
    tag: '[SOURCES]',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.1)',
    border: 'rgba(56, 189, 248, 0.28)',
  },
  OFFER_SHEET: {
    tag: '[SOURCES]',
    color: '#fb923c',
    bg: 'rgba(249, 115, 22, 0.1)',
    border: 'rgba(251, 146, 60, 0.3)',
  },
  UPSET: {
    tag: '[UPSET]',
    color: '#f87171',
    bg: 'rgba(239, 68, 68, 0.1)',
    border: 'rgba(248, 113, 113, 0.3)',
  },
  META: {
    tag: '[META]',
    color: '#c084fc',
    bg: 'rgba(192, 132, 252, 0.1)',
    border: 'rgba(192, 132, 252, 0.3)',
  },
  AWARD: {
    tag: '[AWARD]',
    color: '#fbbf24',
    bg: 'rgba(250, 204, 21, 0.1)',
    border: 'rgba(250, 204, 21, 0.28)',
  },
  DRAMA: {
    tag: '[DRAMA]',
    color: '#f472b6',
    bg: 'rgba(244, 114, 182, 0.1)',
    border: 'rgba(244, 114, 182, 0.28)',
  },
};

const MiniPortrait: React.FC<{ playerId: string; ign: string; borderColor: string }> = ({
  playerId,
  ign,
  borderColor,
}) => {
  const src = getPlayerPhotoUrl(playerId, ign);
  const [failed, setFailed] = useState(false);
  const initials = ign.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'PR';

  return (
    <div
      style={{
        width: 40,
        height: 40,
        borderRadius: '50%',
        border: `1.5px solid ${borderColor}`,
        background: '#18181b',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={ign}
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
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: 13,
            fontWeight: 700,
            color: '#fafafa',
          }}
        >
          {initials}
        </span>
      )}
    </div>
  );
};

export const NewsTicker: React.FC<NewsTickerProps> = ({ news, allProHistory }) => {
  const [open, setOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('news');
  const [index, setIndex] = useState(0);

  const sortedNews = useMemo(
    () => [...(news ?? [])].sort((a, b) => b.timestamp - a.timestamp),
    [news]
  );

  const sortedAllPro = useMemo(
    () =>
      [...(allProHistory ?? [])].sort((a, b) => {
        if (b.seasonYear !== a.seasonYear) return b.seasonYear - a.seasonYear;
        if (a.split === b.split) return 0;
        return a.split === 'SUMMER' ? -1 : 1;
      }),
    [allProHistory]
  );

  const safeIndex = sortedNews.length > 0 ? index % sortedNews.length : 0;
  const activeItem = sortedNews[safeIndex] ?? null;
  const activeMeta = activeItem ? CATEGORY_META[activeItem.category] : null;

  return (
    <>
      {/* Sleek single-row Breaking News Bar */}
      <div
        style={{
          width: '100%',
          background: '#111114',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '6px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            minWidth: 0,
            flex: 1,
            overflow: 'hidden',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '2px 7px',
              borderRadius: 5,
              background: '#18181b',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#f87171',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.06em',
              flexShrink: 0,
            }}
          >
            <Radio size={11} />
            WIRE
          </span>

          {activeItem && activeMeta ? (
            <>
              <span
                style={{
                  padding: '2px 6px',
                  borderRadius: 5,
                  background: activeMeta.bg,
                  border: `1px solid ${activeMeta.border}`,
                  color: activeMeta.color,
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  flexShrink: 0,
                }}
              >
                {activeMeta.tag}
              </span>
              <span
                onClick={() => {
                  setDrawerTab('news');
                  setOpen(true);
                }}
                title={activeItem.headline}
                style={{
                  fontSize: 12.5,
                  color: '#e4e4e7',
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  cursor: 'pointer',
                  minWidth: 0,
                }}
              >
                {activeItem.headline}
              </span>
            </>
          ) : (
            <span
              style={{
                fontSize: 12,
                color: '#71717a',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              League Wire live — breaking transfers, upsets, patch meta &amp; All-Pro awards will
              appear here.
            </span>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexShrink: 0,
          }}
        >
          {sortedNews.length > 1 && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <button
                type="button"
                aria-label="Previous headline"
                onClick={() =>
                  setIndex((prev) => (prev - 1 + sortedNews.length) % sortedNews.length)
                }
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 6,
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  background: '#18181b',
                  color: '#a1a1aa',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ChevronLeft size={13} />
              </button>
              <button
                type="button"
                aria-label="Next headline"
                onClick={() => setIndex((prev) => (prev + 1) % sortedNews.length)}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 6,
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  background: '#18181b',
                  color: '#a1a1aa',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ChevronRight size={13} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 6,
              border: '1px solid rgba(255, 255, 255, 0.1)',
              background: '#18181b',
              color: '#e4e4e7',
              fontSize: 11.5,
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <Newspaper size={12} color="#a1a1aa" />
            <span>All News &amp; All-Pro</span>
            {(sortedNews.length > 0 || sortedAllPro.length > 0) && (
              <span
                style={{
                  padding: '1px 5px',
                  borderRadius: 4,
                  background: '#27272a',
                  color: '#fafafa',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 10,
                  fontWeight: 700,
                }}
              >
                {sortedNews.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Full News & All-Pro Drawer Modal */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 98,
            background: 'rgba(9, 9, 11, 0.82)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 860,
              maxHeight: '88vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              background: '#111114',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              borderRadius: 14,
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.78)',
            }}
          >
            {/* Drawer Header */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '16px 20px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <Newspaper size={18} color="#a1a1aa" />
                <h2
                  style={{
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontSize: 17,
                    fontWeight: 700,
                    color: '#fafafa',
                    letterSpacing: '-0.01em',
                  }}
                >
                  League Wire &amp; All-Pro Honors
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close News & All-Pro drawer"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  background: '#18181b',
                  color: '#a1a1aa',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Tabs */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                padding: '10px 20px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                background: '#0c0c0f',
              }}
            >
              <button
                type="button"
                onClick={() => setDrawerTab('news')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 13px',
                  borderRadius: 7,
                  border:
                    drawerTab === 'news'
                      ? '1px solid #fafafa'
                      : '1px solid rgba(255, 255, 255, 0.1)',
                  background: drawerTab === 'news' ? '#fafafa' : '#18181b',
                  color: drawerTab === 'news' ? '#09090b' : '#a1a1aa',
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
              >
                <Radio size={13} />
                Breaking News ({sortedNews.length})
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('allpro')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 13px',
                  borderRadius: 7,
                  border:
                    drawerTab === 'allpro'
                      ? '1px solid #fafafa'
                      : '1px solid rgba(255, 255, 255, 0.1)',
                  background: drawerTab === 'allpro' ? '#fafafa' : '#18181b',
                  color: drawerTab === 'allpro' ? '#09090b' : '#a1a1aa',
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
              >
                <Award size={13} />
                All-Pro 1st Teams ({sortedAllPro.length})
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: 20, overflowY: 'auto', flex: 1, minHeight: 0 }}>
              {drawerTab === 'news' ? (
                sortedNews.length === 0 ? (
                  <div style={{ fontSize: 13, color: '#71717a', textAlign: 'center', padding: 24 }}>
                    No breaking stories yet. Play matches, sign coaches, or drop offer sheets to
                    make headlines.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {sortedNews.map((item) => {
                      const meta = CATEGORY_META[item.category];
                      return (
                        <div
                          key={item.id}
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: 10,
                            padding: '10px 13px',
                            borderRadius: 8,
                            background: '#16161a',
                            border: '1px solid rgba(255, 255, 255, 0.08)',
                          }}
                        >
                          <span
                            style={{
                              padding: '2px 6px',
                              borderRadius: 5,
                              background: '#18181b',
                              border: '1px solid rgba(255, 255, 255, 0.08)',
                              color: '#a1a1aa',
                              fontFamily: "'JetBrains Mono', monospace",
                              fontSize: 10,
                              fontWeight: 700,
                            }}
                          >
                            Y{item.seasonYear}
                          </span>
                          <span
                            style={{
                              padding: '2px 7px',
                              borderRadius: 5,
                              background: meta.bg,
                              border: `1px solid ${meta.border}`,
                              color: meta.color,
                              fontFamily: "'JetBrains Mono', monospace",
                              fontSize: 10,
                              fontWeight: 700,
                            }}
                          >
                            {meta.tag}
                          </span>
                          <span
                            style={{
                              fontSize: 13,
                              color: '#e4e4e7',
                              flex: '1 1 260px',
                              minWidth: 0,
                              lineHeight: 1.4,
                            }}
                          >
                            {item.headline}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : sortedAllPro.length === 0 ? (
                <div style={{ fontSize: 13, color: '#71717a', textAlign: 'center', padding: 24 }}>
                  Split All-Pro 1st Teams are announced at the end of Spring and Summer Regular
                  Seasons.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {sortedAllPro.map((award) => (
                    <div
                      key={`${award.seasonYear}-${award.split}`}
                      style={{
                        padding: 16,
                        borderRadius: 11,
                        background: '#16161a',
                        border: '1px solid rgba(255, 255, 255, 0.09)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          marginBottom: 12,
                        }}
                      >
                        <Trophy size={15} color="#fafafa" />
                        <h3
                          style={{
                            fontFamily: "'Space Grotesk', sans-serif",
                            fontSize: 15,
                            fontWeight: 700,
                            color: '#fafafa',
                          }}
                        >
                          Year {award.seasonYear} · {award.split === 'SPRING' ? 'Spring' : 'Summer'}{' '}
                          Split All-Pro 1st Team
                        </h3>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                          gap: 10,
                        }}
                      >
                        {ROLES.map((role) => {
                          const entry = award.players[role];
                          if (!entry) return null;
                          const tier = getRatingTier(entry.player.rating);
                          return (
                            <div
                              key={role}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                textAlign: 'center',
                                gap: 6,
                                padding: '10px 8px',
                                borderRadius: 9,
                                background: '#111114',
                                border: '1px solid rgba(255, 255, 255, 0.09)',
                              }}
                            >
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  fontFamily: "'JetBrains Mono', monospace",
                                  fontSize: 10,
                                  fontWeight: 700,
                                  color: '#a1a1aa',
                                }}
                              >
                                <RoleIcon role={role} size={13} />
                                {role}
                              </div>
                              <MiniPortrait
                                playerId={entry.player.id}
                                ign={entry.player.ign}
                                borderColor={tier.color}
                              />
                              <div
                                style={{
                                  fontFamily: "'Space Grotesk', sans-serif",
                                  fontWeight: 700,
                                  fontSize: 13,
                                  color: '#fafafa',
                                  maxWidth: '100%',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {entry.player.ign}
                              </div>
                              <div
                                style={{
                                  fontFamily: "'JetBrains Mono', monospace",
                                  fontSize: 11,
                                  color: '#a1a1aa',
                                }}
                              >
                                [{entry.teamTag}] ·{' '}
                                <span style={{ color: tier.color, fontWeight: 700 }}>
                                  {entry.player.rating} OVR
                                </span>
                              </div>
                              <div
                                style={{
                                  fontFamily: "'JetBrains Mono', monospace",
                                  fontSize: 10.5,
                                  fontWeight: 600,
                                  color: '#e4e4e7',
                                }}
                              >
                                {entry.mvpPoints} MVP pts
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
