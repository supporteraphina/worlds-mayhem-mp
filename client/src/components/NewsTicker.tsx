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

const FONT_DISPLAY = "var(--font-display, 'Barlow Condensed', system-ui, sans-serif)";
const FONT_BODY = "var(--font-body, 'Plus Jakarta Sans', system-ui, sans-serif)";
const FONT_MONO = "var(--font-mono, 'JetBrains Mono', ui-monospace, monospace)";

const CATEGORY_META: Record<
  NewsItem['category'],
  { tag: string; color: string; bg: string }
> = {
  TRANSFER: {
    tag: 'SOURCES',
    color: '#4595FF',
    bg: 'rgba(29, 122, 252, 0.14)',
  },
  OFFER_SHEET: {
    tag: 'SOURCES',
    color: '#E5B95C',
    bg: 'rgba(200, 155, 60, 0.14)',
  },
  UPSET: {
    tag: 'UPSET',
    color: '#FF6B70',
    bg: 'rgba(229, 72, 77, 0.14)',
  },
  META: {
    tag: 'META',
    color: '#97A9C2',
    bg: 'rgba(151, 169, 194, 0.14)',
  },
  AWARD: {
    tag: 'AWARD',
    color: '#E5B95C',
    bg: 'rgba(200, 155, 60, 0.14)',
  },
  DRAMA: {
    tag: 'DRAMA',
    color: '#FF6B70',
    bg: 'rgba(229, 72, 77, 0.14)',
  },
};

const MiniPortrait: React.FC<{ playerId: string; ign: string; borderColor: string }> = ({
  playerId,
  ign,
  borderColor,
}) => {
  const src = getPlayerPhotoUrl(playerId, ign);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const initials = ign.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'PR';

  return (
    <div
      style={{
        position: 'relative',
        width: 40,
        height: 40,
        borderRadius: '50%',
        border: `1.5px solid ${borderColor}`,
        background: '#182232',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {(!src || failed || !loaded) && (
        <span
          style={{
            fontFamily: FONT_DISPLAY,
            fontSize: 14,
            fontWeight: 700,
            color: '#F1F5FA',
          }}
        >
          {initials}
        </span>
      )}
      {src && !failed && (
        <img
          src={src}
          alt={ign}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          style={{
            position: loaded ? 'static' : 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'top center',
            display: 'block',
            opacity: loaded ? 1 : 0,
          }}
        />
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
      <style>{`
        .wm-wire-btn:hover {
          background: #182232 !important;
          color: #F1F5FA !important;
        }
        .wm-allpro-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 8px;
        }
        @media (max-width: 720px) {
          .wm-allpro-grid {
            grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
          }
        }
      `}</style>

      {/* Sleek Broadcast Wire Strip */}
      <div
        style={{
          width: '100%',
          background: '#0E1522',
          borderBottom: '1px solid #1E2A3B',
          padding: '6px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            minWidth: 0,
            flex: 1,
            overflow: 'hidden',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: '#E5484D',
              fontFamily: FONT_MONO,
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: '0.06em',
              flexShrink: 0,
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: '#E5484D',
                display: 'inline-block',
              }}
            />
            WIRE
          </span>

          <span
            aria-hidden="true"
            style={{ width: 1, height: 14, background: '#1E2A3B', flexShrink: 0 }}
          />

          {activeItem && activeMeta ? (
            <>
              <span
                style={{
                  padding: '2px 7px',
                  borderRadius: 4,
                  background: activeMeta.bg,
                  color: activeMeta.color,
                  fontFamily: FONT_MONO,
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.05em',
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
                  fontFamily: FONT_BODY,
                  fontSize: 12.5,
                  color: '#F1F5FA',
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
                fontFamily: FONT_BODY,
                fontSize: 12,
                color: '#7689A3',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              League Wire live — breaking transfers, upsets, patch meta, and All-Pro awards appear
              here.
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
                className="wm-wire-btn"
                aria-label="Previous headline"
                onClick={() =>
                  setIndex((prev) => (prev - 1 + sortedNews.length) % sortedNews.length)
                }
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 5,
                  border: '1px solid #1E2A3B',
                  background: '#111824',
                  color: '#97A9C2',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ChevronLeft size={13} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                className="wm-wire-btn"
                aria-label="Next headline"
                onClick={() => setIndex((prev) => (prev + 1) % sortedNews.length)}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 5,
                  border: '1px solid #1E2A3B',
                  background: '#111824',
                  color: '#97A9C2',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ChevronRight size={13} strokeWidth={1.75} />
              </button>
            </div>
          )}

          <button
            type="button"
            className="wm-wire-btn"
            onClick={() => setOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 9px',
              borderRadius: 5,
              border: '1px solid #1E2A3B',
              background: '#111824',
              color: '#97A9C2',
              fontFamily: FONT_BODY,
              fontSize: 11.5,
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <Newspaper size={12} strokeWidth={1.75} />
            <span>All News &amp; All-Pro</span>
            {(sortedNews.length > 0 || sortedAllPro.length > 0) && (
              <span
                style={{
                  padding: '1px 5px',
                  borderRadius: 4,
                  background: '#182232',
                  color: '#F1F5FA',
                  fontFamily: FONT_MONO,
                  fontSize: 10,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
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
            background: 'rgba(11, 16, 24, 0.82)',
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
              background: '#111824',
              border: '1px solid #1E2A3B',
              borderRadius: 12,
              boxShadow:
                'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 24px 64px rgba(0, 0, 0, 0.72)',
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
                padding: '15px 20px',
                background: '#0E1522',
                borderBottom: '1px solid #1E2A3B',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <Newspaper size={17} strokeWidth={1.75} color="#97A9C2" />
                <h2
                  style={{
                    margin: 0,
                    fontFamily: FONT_DISPLAY,
                    fontSize: 20,
                    fontWeight: 700,
                    letterSpacing: '0.03em',
                    color: '#F1F5FA',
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
                  width: 30,
                  height: 30,
                  borderRadius: 7,
                  border: '1px solid #28374E',
                  background: '#182232',
                  color: '#97A9C2',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={15} strokeWidth={1.75} />
              </button>
            </div>

            {/* Tabs */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                padding: '10px 20px',
                borderBottom: '1px solid #1E2A3B',
                background: '#0E1522',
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
                  borderRadius: 6,
                  border: drawerTab === 'news' ? '1px solid #1D7AFC' : '1px solid #1E2A3B',
                  background: drawerTab === 'news' ? '#1F2D42' : '#111824',
                  color: drawerTab === 'news' ? '#F1F5FA' : '#97A9C2',
                  fontFamily: FONT_BODY,
                  fontWeight: 600,
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
              >
                <Radio size={13} strokeWidth={1.75} />
                <span>Breaking News</span>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 11,
                    color: drawerTab === 'news' ? '#4595FF' : '#7689A3',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {sortedNews.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('allpro')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 13px',
                  borderRadius: 6,
                  border: drawerTab === 'allpro' ? '1px solid #1D7AFC' : '1px solid #1E2A3B',
                  background: drawerTab === 'allpro' ? '#1F2D42' : '#111824',
                  color: drawerTab === 'allpro' ? '#F1F5FA' : '#97A9C2',
                  fontFamily: FONT_BODY,
                  fontWeight: 600,
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
              >
                <Award size={13} strokeWidth={1.75} />
                <span>All-Pro 1st Teams</span>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 11,
                    color: drawerTab === 'allpro' ? '#4595FF' : '#7689A3',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {sortedAllPro.length}
                </span>
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: 20, overflowY: 'auto', flex: 1, minHeight: 0 }}>
              {drawerTab === 'news' ? (
                sortedNews.length === 0 ? (
                  <div style={{ fontSize: 13, color: '#7689A3', textAlign: 'center', padding: 24 }}>
                    No breaking stories yet. Play matches, sign coaches, or drop offer sheets to
                    make headlines.
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      borderTop: '1px solid #1E2A3B',
                    }}
                  >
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
                            padding: '11px 10px',
                            borderBottom: '1px solid #1E2A3B',
                          }}
                        >
                          <span
                            style={{
                              padding: '2px 6px',
                              borderRadius: 4,
                              background: '#182232',
                              color: '#97A9C2',
                              fontFamily: FONT_MONO,
                              fontSize: 10.5,
                              fontWeight: 700,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            Y{item.seasonYear}
                          </span>
                          <span
                            style={{
                              padding: '2px 7px',
                              borderRadius: 4,
                              background: meta.bg,
                              color: meta.color,
                              fontFamily: FONT_MONO,
                              fontSize: 10,
                              fontWeight: 700,
                              letterSpacing: '0.05em',
                            }}
                          >
                            {meta.tag}
                          </span>
                          <span
                            style={{
                              fontFamily: FONT_BODY,
                              fontSize: 13,
                              color: '#F1F5FA',
                              flex: '1 1 260px',
                              minWidth: 0,
                              lineHeight: 1.45,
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
                <div style={{ fontSize: 13, color: '#7689A3', textAlign: 'center', padding: 24 }}>
                  Split All-Pro 1st Teams are announced at the end of Spring and Summer Regular
                  Seasons.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  {sortedAllPro.map((award) => (
                    <div
                      key={`${award.seasonYear}-${award.split}`}
                      style={{
                        padding: 16,
                        borderRadius: 9,
                        background: '#182232',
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
                        <Trophy size={15} strokeWidth={1.75} color="#C89B3C" />
                        <h3
                          style={{
                            margin: 0,
                            fontFamily: FONT_DISPLAY,
                            fontSize: 18,
                            fontWeight: 700,
                            letterSpacing: '0.02em',
                            color: '#F1F5FA',
                          }}
                        >
                          Year {award.seasonYear} {award.split === 'SPRING' ? 'Spring' : 'Summer'}{' '}
                          Split All-Pro 1st Team
                        </h3>
                      </div>

                      <div className="wm-allpro-grid">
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
                                padding: '11px 8px',
                                borderRadius: 8,
                                background: '#111824',
                              }}
                            >
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  fontFamily: FONT_MONO,
                                  fontSize: 10,
                                  fontWeight: 700,
                                  color: '#97A9C2',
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
                                  fontFamily: FONT_DISPLAY,
                                  fontWeight: 700,
                                  fontSize: 16,
                                  color: '#F1F5FA',
                                  maxWidth: '100%',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  lineHeight: 1.15,
                                }}
                              >
                                {entry.player.ign}
                              </div>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  fontFamily: FONT_MONO,
                                  fontSize: 11,
                                  color: '#97A9C2',
                                  fontVariantNumeric: 'tabular-nums',
                                }}
                              >
                                <span>[{entry.teamTag}]</span>
                                <span style={{ color: tier.color, fontWeight: 700 }}>
                                  {entry.player.rating}
                                </span>
                              </div>
                              <div
                                style={{
                                  fontFamily: FONT_MONO,
                                  fontSize: 10.5,
                                  fontWeight: 600,
                                  color: '#7689A3',
                                  fontVariantNumeric: 'tabular-nums',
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
