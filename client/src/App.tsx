import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Briefcase,
  Check,
  Copy,
  Download,
  Dumbbell,
  Globe,
  MessageSquare,
  Send,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { GamePhase, MatchSeries, RoomState } from '@shared/types';
import { emitAction, getOrCreatePlayerId, getSavedPlayerName, socket } from './socket';
import { LiveMatchModal } from './components/LiveMatchModal';
import { BenchDrawer } from './components/BenchDrawer';
import { DilemmaModal } from './components/DilemmaModal';
import { DynastyModal } from './components/DynastyModal';
import { CoachSponsorModal } from './components/CoachSponsorModal';
import { NewsTicker } from './components/NewsTicker';
import { PowerRankingsModal } from './components/PowerRankingsModal';
import { TrainingHubModal } from './components/TrainingHubModal';
import { LobbyView } from './views/LobbyView';
import { DraftView } from './views/DraftView';
import { TransferView } from './views/TransferView';
import { AuctionView } from './views/AuctionView';
import { SeasonView } from './views/SeasonView';
import { SummaryView } from './views/SummaryView';
import { OffseasonView } from './views/OffseasonView';

function extractRoomCodeFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const queryCode = params.get('room');
  if (queryCode) return queryCode.trim().toUpperCase();

  const pathMatch = window.location.pathname.match(/\/room\/([A-Za-z0-9]+)/i);
  if (pathMatch?.[1]) return pathMatch[1].trim().toUpperCase();

  return '';
}

function findMatchById(room: RoomState | null, matchId: string | null): MatchSeries | null {
  if (!room || !matchId) return null;

  const pools: Array<MatchSeries | null | undefined> = [];

  if (room.spring) {
    for (const round of room.spring.schedule) {
      pools.push(...round);
    }
    pools.push(
      room.spring.playoffs.semifinal1,
      room.spring.playoffs.semifinal2,
      room.spring.playoffs.finals
    );
  }

  if (room.msi) {
    pools.push(...room.msi.quarterfinals, ...room.msi.semifinals, room.msi.finals);
  }

  if (room.summer) {
    for (const round of room.summer.schedule) {
      pools.push(...round);
    }
    pools.push(
      room.summer.playoffs.semifinal1,
      room.summer.playoffs.semifinal2,
      room.summer.playoffs.finals
    );
  }

  if (room.worlds) {
    for (const group of room.worlds.groups) {
      pools.push(...group.matches);
    }
    pools.push(...room.worlds.quarterfinals, ...room.worlds.semifinals, room.worlds.finals);
  }

  for (const m of pools) {
    if (m && m.id === matchId) return m;
  }
  return null;
}

const PHASE_LABELS: Record<GamePhase, string> = {
  LOBBY: 'War Room Lobby',
  DRAFT: 'All-Time Draft',
  PRE_SPRING_TRANSFER: 'Pre-Spring Transfer',
  SPRING_REGULAR: 'Spring Split',
  SPRING_PLAYOFFS: 'Spring Playoffs',
  MSI: 'Mid-Season Invitational',
  PRE_SUMMER_AUCTION: 'Free Agency Auction',
  PRE_SUMMER_TRANSFER: 'Pre-Summer Transfer',
  SUMMER_REGULAR: 'Summer Split',
  SUMMER_PLAYOFFS: 'Summer Playoffs',
  WORLDS_GROUPS: 'Worlds Groups',
  WORLDS_KNOCKOUT: 'Worlds Knockouts',
  SEASON_SUMMARY: 'Season Hall of Fame',
  OFFSEASON_AUCTION: 'Offseason Steal Auction',
  OFFSEASON: 'Dynasty Offseason',
};

const FONT_DISPLAY = "var(--font-display, 'Barlow Condensed', system-ui, sans-serif)";
const FONT_BODY = "var(--font-body, 'Plus Jakarta Sans', system-ui, sans-serif)";
const FONT_MONO = "var(--font-mono, 'JetBrains Mono', ui-monospace, monospace)";

const WorldsEmblem: React.FC = () => (
  <svg
    width="26"
    height="26"
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
  >
    <polygon
      points="14,2 25,8.5 25,19.5 14,26 3,19.5 3,8.5"
      fill="#111824"
      stroke="#C89B3C"
      strokeWidth="1.5"
    />
    <polygon
      points="14,6 21,10.2 21,17.8 14,22 7,17.8 7,10.2"
      fill="#182232"
      stroke="#28374E"
      strokeWidth="1"
    />
    <path d="M9.5 17.5L14 9L18.5 17.5" stroke="#C89B3C" strokeWidth="1.6" strokeLinejoin="round" />
    <line x1="8" y1="19.5" x2="13.2" y2="14.3" stroke="#1D7AFC" strokeWidth="1.4" strokeLinecap="round" />
    <line x1="20" y1="19.5" x2="14.8" y2="14.3" stroke="#E5484D" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const NavDivider: React.FC = () => (
  <span
    aria-hidden="true"
    style={{
      width: 1,
      height: 18,
      background: '#1E2A3B',
      flexShrink: 0,
    }}
  />
);

type ConnectionState = 'connecting' | 'connected' | 'disconnected';

export const App: React.FC = () => {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [initialRoomCode, setInitialRoomCode] = useState<string>(() => extractRoomCodeFromUrl());
  const [room, setRoom] = useState<RoomState | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>(() =>
    socket.connected ? 'connected' : 'connecting'
  );
  const [busy, setBusy] = useState<boolean>(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Local completed-match replay modal
  const [localReplayMatchId, setLocalReplayMatchId] = useState<string | null>(null);

  // Bench Drawer, Dynasty Hall of Fame, Staff & Deals, Training Hub, and Global Power Rankings Modals
  const [benchOpen, setBenchOpen] = useState<boolean>(false);
  const [dynastyOpen, setDynastyOpen] = useState<boolean>(false);
  const [staffOpen, setStaffOpen] = useState<boolean>(false);
  const [rankingsOpen, setRankingsOpen] = useState<boolean>(false);
  const [trainingOpen, setTrainingOpen] = useState<boolean>(false);

  // Room Chat drawer state
  const [chatOpen, setChatOpen] = useState<boolean>(false);
  const [chatInput, setChatInput] = useState<string>('');
  const [seenChatCount, setSeenChatCount] = useState<number>(0);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const roomCodeRef = useRef<string | null>(null);
  const errorTimerRef = useRef<number | null>(null);
  const attemptedInitialRejoinRef = useRef<boolean>(false);

  // Auto-scroll to top on phase transitions
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [room?.phase]);

  const showError = useCallback((msg: string) => {
    setErrorToast(msg);
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
    }
    errorTimerRef.current = window.setTimeout(() => {
      setErrorToast(null);
      errorTimerRef.current = null;
    }, 5000);
  }, []);

  const clearStaleRoom = useCallback(
    (msg?: string) => {
      roomCodeRef.current = null;
      setRoom(null);
      setInitialRoomCode('');
      setLocalReplayMatchId(null);
      setChatOpen(false);
      setBenchOpen(false);
      setDynastyOpen(false);
      setStaffOpen(false);
      setRankingsOpen(false);
      setTrainingOpen(false);
      if (window.location.search || window.location.pathname !== '/') {
        window.history.replaceState(null, '', '/');
      }
      if (msg) {
        showError(msg);
      }
    },
    [showError]
  );

  useEffect(() => {
    roomCodeRef.current = room?.code ?? null;
  }, [room?.code]);

  // Keep URL query param synced with joined room code
  useEffect(() => {
    if (!room?.code) return;
    const desired = `/?room=${room.code}`;
    if (`${window.location.pathname}${window.location.search}` !== desired) {
      window.history.replaceState(null, '', desired);
    }
  }, [room?.code]);

  // Socket.IO subscriptions
  useEffect(() => {
    const handleRoomState = (nextRoom: RoomState) => {
      setRoom(nextRoom);
    };

    const handleConnect = () => {
      setConnectionState('connected');
      // Re-attach cleanly if we were already in a room before disconnect
      const activeCode = roomCodeRef.current;
      if (activeCode) {
        void emitAction('room:join', {
          code: activeCode,
          playerId,
          playerName: getSavedPlayerName() || 'Manager',
        }).then((res) => {
          if (res.ok && res.room) {
            setRoom(res.room);
          } else if (
            !res.ok &&
            (res.errorCode === 'ROOM_NOT_FOUND' || /Room ".*" not found/i.test(res.error || ''))
          ) {
            clearStaleRoom(
              `Room "${activeCode}" expired after a server restart. Create a new room to continue.`
            );
          }
        });
      } else if (initialRoomCode && !attemptedInitialRejoinRef.current) {
        // Attempt silent one-shot rejoin if page was refreshed with ?room=CODE
        attemptedInitialRejoinRef.current = true;
        const savedName = getSavedPlayerName();
        if (savedName) {
          void emitAction('room:join', {
            code: initialRoomCode,
            playerId,
            playerName: savedName,
          }).then((res) => {
            if (res.ok && res.room) {
              setRoom(res.room);
            } else if (
              !res.ok &&
              (res.errorCode === 'ROOM_NOT_FOUND' || /Room ".*" not found/i.test(res.error || ''))
            ) {
              setInitialRoomCode('');
              window.history.replaceState(null, '', '/');
            }
          });
        }
      }
    };

    const handleDisconnect = () => {
      setConnectionState('disconnected');
    };

    socket.on('room:state', handleRoomState);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    if (socket.connected) {
      setConnectionState('connected');
      if (initialRoomCode && !roomCodeRef.current && !attemptedInitialRejoinRef.current) {
        handleConnect();
      }
    }

    return () => {
      socket.off('room:state', handleRoomState);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
    };
  }, [playerId, initialRoomCode, clearStaleRoom]);

  // Track read messages when chat drawer is open
  const totalChatCount = room?.chatLog.length ?? 0;
  useEffect(() => {
    if (chatOpen) {
      setSeenChatCount(totalChatCount);
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatOpen, totalChatCount]);

  const unreadChatCount = chatOpen ? 0 : Math.max(0, totalChatCount - seenChatCount);

  const handleAction = useCallback(
    async (event: string, payload: Record<string, unknown>): Promise<boolean> => {
      setBusy(true);
      try {
        const res = await emitAction(event, payload);
        if (res.room) {
          setRoom(res.room);
        }
        if (!res.ok) {
          const isRoomNotFound =
            res.errorCode === 'ROOM_NOT_FOUND' || /Room ".*" not found/i.test(res.error || '');
          if (isRoomNotFound && roomCodeRef.current) {
            clearStaleRoom(
              `Room "${roomCodeRef.current}" is no longer active (server restarted). Create a new room below.`
            );
          } else {
            showError(res.error || 'Action failed. Please try again.');
          }
          return false;
        }
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Network error';
        showError(msg);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [showError, clearStaleRoom]
  );

  const myTeam = useMemo(() => {
    if (!room) return null;
    return (
      room.humanTeamIds
        .map((id) => room.teams[id])
        .find((t) => t?.ownerPlayerId === playerId) ?? null
    );
  }, [room, playerId]);

  const isHost = Boolean(room && room.hostPlayerId === playerId);
  const isActiveSeason = Boolean(room && room.phase !== 'LOBBY');

  const hasPendingIncomingOffer = Boolean(
    room &&
      myTeam &&
      (room.offerSheets ?? []).some(
        (o) => o.targetTeamId === myTeam.id && o.status === 'PENDING'
      )
  );
  const hasPendingIncomingTrade = Boolean(
    room &&
      myTeam &&
      (room.tradeOffers ?? []).some(
        (t) => t.toTeamId === myTeam.id && t.status === 'PENDING'
      )
  );
  const hasUrgentIncomingDeal = hasPendingIncomingOffer || hasPendingIncomingTrade;
  const showStaffAlertDot = Boolean(
    room && myTeam && (!myTeam.sponsor || hasUrgentIncomingDeal)
  );

  const handleSaveSnapshot = () => {
    if (!room) return;
    const json = JSON.stringify(room, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `worlds-mayhem-year-${room.seasonYear}-${room.code}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyInvite = async () => {
    if (!room) return;
    const url = `${window.location.origin}/?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      window.prompt('Copy room invite link:', url);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    await handleAction('chat:send', { code: room.code, playerId, text });
  };

  // Resolve active synced live match OR local replay match
  const isSyncedLiveModal = Boolean(room?.activeMatchId);
  const modalMatchId = room?.activeMatchId ?? localReplayMatchId;
  const modalMatch = useMemo(
    () => findMatchById(room, modalMatchId),
    [room, modalMatchId]
  );
  const modalTeamA = modalMatch && room ? room.teams[modalMatch.teamAId] ?? null : null;
  const modalTeamB = modalMatch && room ? room.teams[modalMatch.teamBId] ?? null : null;

  const handleCloseMatchModal = () => {
    if (isSyncedLiveModal && room) {
      void handleAction('match:closeLive', { code: room.code, playerId });
    } else {
      setLocalReplayMatchId(null);
    }
  };

  const navBtnStyle = (active = false, highlightColor?: string): React.CSSProperties => ({
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    padding: '0 9px',
    borderRadius: 6,
    border: 'none',
    background: active ? '#1F2D42' : 'transparent',
    color: highlightColor ?? (active ? '#F1F5FA' : '#97A9C2'),
    fontFamily: FONT_BODY,
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'background 0.14s ease, color 0.14s ease',
  });

  const connDotColor =
    connectionState === 'connected'
      ? '#22C58B'
      : connectionState === 'connecting'
        ? '#7689A3'
        : '#E5484D';
  const connLabel =
    connectionState === 'connected'
      ? 'Live'
      : connectionState === 'connecting'
        ? 'Connecting'
        : 'Offline';

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#0B1018',
        color: '#F1F5FA',
        fontFamily: FONT_BODY,
      }}
    >
      <style>{`
        .wm-broadcast-nav-btn:hover {
          background: #182232 !important;
          color: #F1F5FA !important;
        }
        .wm-broadcast-nav-btn:focus-visible {
          outline: 2px solid #1D7AFC;
          outline-offset: -2px;
        }
      `}</style>

      {/* TOP BROADCAST DESK NAVBAR */}
      <header
        className="wm-navbar"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 60,
          minHeight: 54,
          padding: '0 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          background: '#0E1522',
          borderBottom: '1px solid #1E2A3B',
        }}
      >
        {/* Left Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <WorldsEmblem />
          <span
            style={{
              fontFamily: FONT_DISPLAY,
              fontWeight: 800,
              fontSize: 20,
              letterSpacing: '0.04em',
              color: '#F1F5FA',
              lineHeight: 1,
              whiteSpace: 'nowrap',
            }}
          >
            WORLDS MAYHEM
          </span>
          {room && (
            <>
              <NavDivider />
              <span
                style={{
                  fontFamily: FONT_BODY,
                  fontSize: 12.5,
                  fontWeight: 500,
                  color: '#97A9C2',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {PHASE_LABELS[room.phase]}
              </span>
              <NavDivider />
              <span
                style={{
                  fontFamily: FONT_BODY,
                  fontSize: 11.5,
                  fontWeight: 600,
                  color:
                    room.settings.gameMode === 'FRANCHISE_MANAGER' ? '#4595FF' : '#C89B3C',
                  whiteSpace: 'nowrap',
                }}
              >
                {room.settings.gameMode === 'FRANCHISE_MANAGER' ? 'Franchise GM' : 'Hall of Fame'}
              </span>
            </>
          )}
        </div>

        {/* Right Controls */}
        <div
          className="wm-navbar-actions"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
          }}
        >
          {/* Active Season Broadcast Controls (hidden in LOBBY) */}
          {isActiveSeason && room && (
            <>
              {/* League & Year */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '0 8px',
                  height: 32,
                  color: '#F1F5FA',
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap',
                }}
              >
                <Globe size={13} strokeWidth={1.75} color="#7689A3" />
                <span>
                  {room.settings.homeLeague} Y{room.seasonYear}
                </span>
              </div>

              {/* Budget */}
              {myTeam && (
                <>
                  <NavDivider />
                  <div
                    title="Organization Budget for Auctions & GM Decisions"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '0 8px',
                      height: 32,
                      color: '#22C58B',
                      fontFamily: FONT_MONO,
                      fontSize: 12.5,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    ${myTeam.budget.toFixed(1)}M
                  </div>
                </>
              )}

              {/* Fallback GM Dilemma Alert (while live match is covering the modal) */}
              {myTeam?.activeDilemma && room.activeMatchId && (
                <>
                  <NavDivider />
                  <div
                    title="You have an active GM Dilemma waiting after this live match"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '0 8px',
                      height: 28,
                      borderRadius: 6,
                      background: 'rgba(200, 155, 60, 0.14)',
                      color: '#E5B95C',
                      fontSize: 12,
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <AlertCircle size={13} strokeWidth={1.75} />
                    <span>GM Dilemma</span>
                  </div>
                </>
              )}

              {/* Bench Drawer */}
              {myTeam && room.phase !== 'DRAFT' && (
                <>
                  <NavDivider />
                  <button
                    type="button"
                    className="wm-broadcast-nav-btn"
                    onClick={() => setBenchOpen((prev) => !prev)}
                    style={navBtnStyle(benchOpen)}
                  >
                    <Users size={14} strokeWidth={1.75} color={benchOpen ? '#F1F5FA' : '#7689A3'} />
                    <span>Bench</span>
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 11,
                        color: '#7689A3',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      ({myTeam.bench.length}/2)
                    </span>
                  </button>
                </>
              )}

              {/* Training Hub (Franchise Manager only) */}
              {myTeam &&
                room.settings.gameMode === 'FRANCHISE_MANAGER' &&
                room.phase !== 'DRAFT' && (
                  <>
                    <NavDivider />
                    <button
                      type="button"
                      className="wm-broadcast-nav-btn"
                      onClick={() => setTrainingOpen(true)}
                      title="Training Hub, Facilities & Regional Academy Scouting"
                      style={navBtnStyle(trainingOpen)}
                    >
                      <Dumbbell
                        size={14}
                        strokeWidth={1.75}
                        color={
                          trainingOpen
                            ? '#F1F5FA'
                            : !myTeam.trainingUsedThisStage
                              ? '#4595FF'
                              : '#7689A3'
                        }
                      />
                      <span>Training</span>
                      {!myTeam.trainingUsedThisStage && (
                        <span
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: '50%',
                            background: '#1D7AFC',
                            display: 'inline-block',
                            flexShrink: 0,
                          }}
                        />
                      )}
                    </button>
                  </>
                )}

              {/* Staff & Deals */}
              {myTeam && (
                <>
                  <NavDivider />
                  <button
                    type="button"
                    className="wm-broadcast-nav-btn"
                    onClick={() => setStaffOpen(true)}
                    title="Hire Head Coach, sign Season Sponsor, manage Offer Sheets & Trades"
                    style={navBtnStyle(staffOpen, hasUrgentIncomingDeal ? '#FF6B70' : undefined)}
                  >
                    <Briefcase
                      size={14}
                      strokeWidth={1.75}
                      color={
                        hasUrgentIncomingDeal ? '#E5484D' : staffOpen ? '#F1F5FA' : '#7689A3'
                      }
                    />
                    <span>Staff &amp; Deals</span>
                    {showStaffAlertDot && (
                      <span
                        className="wm-pulse-dot"
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: '#E5484D',
                          display: 'inline-block',
                          flexShrink: 0,
                        }}
                      />
                    )}
                  </button>
                </>
              )}

              {/* Global Power Rankings */}
              {myTeam && room.powerRankings && (
                <>
                  <NavDivider />
                  <button
                    type="button"
                    className="wm-broadcast-nav-btn"
                    onClick={() => setRankingsOpen(true)}
                    title="View Global Power Rankings"
                    style={navBtnStyle(rankingsOpen)}
                  >
                    <BarChart3
                      size={14}
                      strokeWidth={1.75}
                      color={rankingsOpen ? '#F1F5FA' : '#7689A3'}
                    />
                    <span>Rankings</span>
                  </button>
                </>
              )}

              {/* Dynasty Hall of Fame */}
              <NavDivider />
              <button
                type="button"
                className="wm-broadcast-nav-btn"
                onClick={() => setDynastyOpen(true)}
                style={navBtnStyle(dynastyOpen)}
              >
                <Trophy
                  size={14}
                  strokeWidth={1.75}
                  color={dynastyOpen ? '#E5B95C' : '#C89B3C'}
                />
                <span>Dynasty</span>
              </button>

              {/* Save Snapshot */}
              {myTeam && (
                <>
                  <NavDivider />
                  <button
                    type="button"
                    className="wm-broadcast-nav-btn"
                    onClick={handleSaveSnapshot}
                    title="Download Dynasty JSON snapshot to resume later"
                    style={navBtnStyle(false)}
                  >
                    <Download size={13} strokeWidth={1.75} color="#7689A3" />
                    <span>Save</span>
                  </button>
                </>
              )}

              <NavDivider />
            </>
          )}

          {/* Room Code Copy Button (LOBBY + Active Season) */}
          {room && (
            <>
              <button
                type="button"
                className="wm-broadcast-nav-btn"
                onClick={handleCopyInvite}
                title="Click to copy multiplayer invite link"
                style={{
                  ...navBtnStyle(false, copiedCode ? '#22C58B' : '#F1F5FA'),
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  background: copiedCode ? 'rgba(34, 197, 139, 0.12)' : 'transparent',
                }}
              >
                <span>{room.code}</span>
                {copiedCode ? (
                  <Check size={13} strokeWidth={1.75} color="#22C58B" />
                ) : (
                  <Copy size={13} strokeWidth={1.75} color="#7689A3" />
                )}
              </button>

              <NavDivider />

              {/* Room Chat */}
              <button
                type="button"
                className="wm-broadcast-nav-btn"
                onClick={() => setChatOpen((prev) => !prev)}
                style={navBtnStyle(chatOpen)}
              >
                <MessageSquare
                  size={14}
                  strokeWidth={1.75}
                  color={chatOpen ? '#F1F5FA' : '#7689A3'}
                />
                <span>Chat</span>
                {unreadChatCount > 0 && (
                  <span
                    style={{
                      minWidth: 17,
                      height: 17,
                      padding: '0 4px',
                      borderRadius: 999,
                      background: '#E5484D',
                      color: '#F1F5FA',
                      fontFamily: FONT_MONO,
                      fontSize: 10,
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {unreadChatCount > 99 ? '99+' : unreadChatCount}
                  </span>
                )}
              </button>

              <NavDivider />
            </>
          )}

          {/* Socket Connection Dot */}
          <div
            title={
              connectionState === 'connected'
                ? 'Connected to multiplayer server'
                : connectionState === 'connecting'
                  ? 'Connecting to multiplayer server...'
                  : 'Disconnected — attempting to reconnect'
            }
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '0 8px',
              height: 32,
              color: connectionState === 'connected' ? '#97A9C2' : '#7689A3',
              fontFamily: FONT_BODY,
              fontSize: 12,
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: connDotColor,
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            <span>{connLabel}</span>
          </div>
        </div>
      </header>

      {/* BREAKING NEWS & ALL-PRO TICKER */}
      {room && (room.newsFeed?.length ?? 0) > 0 && (
        <NewsTicker news={room.newsFeed} allProHistory={room.allProHistory ?? []} />
      )}

      {/* ERROR TOAST BANNER */}
      {errorToast && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            top: 66,
            right: 20,
            zIndex: 120,
            maxWidth: 420,
            padding: '12px 16px',
            borderRadius: 10,
            background: '#111824',
            border: '1px solid rgba(229, 72, 77, 0.5)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 14px 36px rgba(0, 0, 0, 0.65)',
            color: '#F1F5FA',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          <AlertCircle size={17} strokeWidth={1.75} color="#E5484D" style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{errorToast}</span>
          <button
            type="button"
            onClick={() => setErrorToast(null)}
            aria-label="Dismiss error"
            style={{
              background: 'none',
              border: 'none',
              color: '#97A9C2',
              cursor: 'pointer',
              padding: 2,
              display: 'inline-flex',
            }}
          >
            <X size={15} strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* ACTIVE GAME PHASE VIEW */}
      <main>
        {!room || room.phase === 'LOBBY' ? (
          <LobbyView
            room={room}
            playerId={playerId}
            initialRoomCode={initialRoomCode}
            busy={busy}
            onAction={handleAction}
          />
        ) : room.phase === 'DRAFT' ? (
          <DraftView
            room={room}
            playerId={playerId}
            myTeam={myTeam}
            busy={busy}
            onAction={handleAction}
          />
        ) : room.phase === 'PRE_SUMMER_AUCTION' || room.phase === 'OFFSEASON_AUCTION' ? (
          <AuctionView
            room={room}
            playerId={playerId}
            myTeam={myTeam}
            busy={busy}
            onAction={handleAction}
          />
        ) : room.phase === 'PRE_SPRING_TRANSFER' || room.phase === 'PRE_SUMMER_TRANSFER' ? (
          <TransferView
            room={room}
            playerId={playerId}
            myTeam={myTeam}
            busy={busy}
            onAction={handleAction}
          />
        ) : room.phase === 'SEASON_SUMMARY' ? (
          <SummaryView
            room={room}
            playerId={playerId}
            myTeam={myTeam}
            isHost={isHost}
            busy={busy}
            onAction={handleAction}
          />
        ) : room.phase === 'OFFSEASON' ? (
          <OffseasonView
            room={room}
            playerId={playerId}
            myTeam={myTeam}
            busy={busy}
            onAction={handleAction}
          />
        ) : (
          <SeasonView
            room={room}
            playerId={playerId}
            myTeam={myTeam}
            busy={busy}
            onAction={handleAction}
            onReplayMatch={(matchId) => setLocalReplayMatchId(matchId)}
          />
        )}
      </main>

      {/* ROOM CHAT DRAWER */}
      {room && chatOpen && (
        <aside
          style={{
            position: 'fixed',
            top: 54,
            right: 0,
            bottom: 0,
            width: 'min(360px, 100vw)',
            zIndex: 80,
            background: '#111824',
            borderLeft: '1px solid #1E2A3B',
            boxShadow: '-14px 0 36px rgba(0, 0, 0, 0.55)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              padding: '13px 16px',
              borderBottom: '1px solid #1E2A3B',
              background: '#0E1522',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessageSquare size={15} strokeWidth={1.75} color="#97A9C2" />
              <span
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontWeight: 700,
                  fontSize: 16,
                  letterSpacing: '0.03em',
                  color: '#F1F5FA',
                }}
              >
                Room Chat
              </span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 11,
                  fontWeight: 600,
                  color: '#7689A3',
                  padding: '2px 6px',
                  borderRadius: 4,
                  background: '#182232',
                }}
              >
                {room.code}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Close room chat"
              style={{
                background: 'none',
                border: 'none',
                color: '#97A9C2',
                cursor: 'pointer',
                padding: 4,
                display: 'inline-flex',
              }}
            >
              <X size={17} strokeWidth={1.75} />
            </button>
          </div>

          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            {room.chatLog.length === 0 ? (
              <div style={{ fontSize: 12.5, color: '#7689A3', textAlign: 'center', marginTop: 24 }}>
                No messages yet. Say hi or talk strategy with your league.
              </div>
            ) : (
              room.chatLog.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    padding: msg.isSystem ? '7px 10px' : '9px 12px',
                    borderRadius: 8,
                    background: msg.isSystem ? '#0E1522' : '#182232',
                    borderBottom: '1px solid #1E2A3B',
                  }}
                >
                  {msg.isSystem ? (
                    <div style={{ fontSize: 11.5, color: '#97A9C2' }}>{msg.text}</div>
                  ) : (
                    <>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 3,
                        }}
                      >
                        <span style={{ fontSize: 12, fontWeight: 600, color: '#F1F5FA' }}>
                          {msg.sender}
                        </span>
                        <span
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 10,
                            color: '#7689A3',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: '#F1F5FA', wordBreak: 'break-word' }}>
                        {msg.text}
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={handleSendChat}
            style={{
              padding: 12,
              borderTop: '1px solid #1E2A3B',
              background: '#0E1522',
              display: 'flex',
              gap: 8,
            }}
          >
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Message room..."
              maxLength={240}
              style={{
                flex: 1,
                padding: '9px 12px',
                borderRadius: 7,
                border: '1px solid #28374E',
                background: '#0B1018',
                color: '#F1F5FA',
                fontFamily: FONT_BODY,
                fontSize: 13,
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={!chatInput.trim()}
              aria-label="Send message"
              style={{
                padding: '0 13px',
                borderRadius: 7,
                border: 'none',
                background: '#1D7AFC',
                color: '#FFFFFF',
                cursor: chatInput.trim() ? 'pointer' : 'not-allowed',
                opacity: chatInput.trim() ? 1 : 0.4,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Send size={15} strokeWidth={1.75} />
            </button>
          </form>
        </aside>
      )}

      {/* LIVE MATCH / REPLAY MODAL */}
      {modalMatch && modalTeamA && modalTeamB && (
        <LiveMatchModal
          match={modalMatch}
          teamA={modalTeamA}
          teamB={modalTeamB}
          viewerTeamId={myTeam?.id}
          onClose={handleCloseMatchModal}
        />
      )}

      {/* BENCH MANAGEMENT DRAWER */}
      {room && myTeam && benchOpen && (
        <BenchDrawer
          room={room}
          myTeam={myTeam}
          playerId={playerId}
          busy={busy}
          onAction={handleAction}
          onClose={() => setBenchOpen(false)}
        />
      )}

      {/* DYNASTY HISTORY & HALL OF FAME MODAL */}
      {room && dynastyOpen && (
        <DynastyModal room={room} onClose={() => setDynastyOpen(false)} />
      )}

      {/* STAFF, SPONSORS & OFFER SHEETS MODAL */}
      {room && myTeam && staffOpen && (
        <CoachSponsorModal
          room={room}
          myTeam={myTeam}
          playerId={playerId}
          busy={busy}
          onAction={handleAction}
          onClose={() => setStaffOpen(false)}
        />
      )}

      {/* GLOBAL POWER RANKINGS MODAL */}
      {room && rankingsOpen && room.powerRankings && (
        <PowerRankingsModal room={room} onClose={() => setRankingsOpen(false)} />
      )}

      {/* FRANCHISE MANAGER TRAINING HUB MODAL */}
      {trainingOpen && room && myTeam && (
        <TrainingHubModal
          room={room}
          myTeam={myTeam}
          playerId={playerId}
          busy={busy}
          onAction={handleAction}
          onClose={() => setTrainingOpen(false)}
        />
      )}

      {/* INTERACTIVE GM DILEMMA MODAL */}
      {room && myTeam?.activeDilemma && !room.activeMatchId && (
        <DilemmaModal
          room={room}
          myTeam={myTeam}
          dilemma={myTeam.activeDilemma}
          playerId={playerId}
          busy={busy}
          onAction={handleAction}
        />
      )}
    </div>
  );
};

export default App;
