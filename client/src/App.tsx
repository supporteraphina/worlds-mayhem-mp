import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Briefcase,
  Calendar,
  Check,
  Coins,
  Copy,
  Download,
  Dumbbell,
  Globe,
  MessageSquare,
  Send,
  Trophy,
  Users,
  Wifi,
  WifiOff,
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
      room.spring.playoffs.upperQf1,
      room.spring.playoffs.upperQf2,
      room.spring.playoffs.semifinal1,
      room.spring.playoffs.semifinal2,
      room.spring.playoffs.upperFinals,
      room.spring.playoffs.lowerRound1,
      room.spring.playoffs.lowerRound1A,
      room.spring.playoffs.lowerRound1B,
      room.spring.playoffs.lowerRound2,
      room.spring.playoffs.lowerFinals,
      room.spring.playoffs.finals
    );
    if (room.spring.academy) {
      for (const round of room.spring.academy.schedule) {
        pools.push(...round);
      }
      const ap = room.spring.academy.playoffs;
      pools.push(
        ap.upperQf1,
        ap.upperQf2,
        ap.semifinal1,
        ap.semifinal2,
        ap.upperFinals,
        ap.lowerRound1,
        ap.lowerRound1A,
        ap.lowerRound1B,
        ap.lowerRound2,
        ap.lowerFinals,
        ap.finals
      );
    }
    if (room.spring.amateur) {
      for (const round of room.spring.amateur.schedule) {
        pools.push(...round);
      }
      const amp = room.spring.amateur.playoffs;
      pools.push(
        amp.upperQf1, amp.upperQf2, amp.semifinal1, amp.semifinal2,
        amp.upperFinals, amp.lowerRound1, amp.lowerRound1A, amp.lowerRound1B,
        amp.lowerRound2, amp.lowerFinals, amp.finals
      );
    }
  }

  if (room.msi) {
    pools.push(...room.msi.quarterfinals, ...room.msi.semifinals, room.msi.finals);
  }

  if (room.summer) {
    for (const round of room.summer.schedule) {
      pools.push(...round);
    }
    pools.push(
      room.summer.playoffs.upperQf1,
      room.summer.playoffs.upperQf2,
      room.summer.playoffs.semifinal1,
      room.summer.playoffs.semifinal2,
      room.summer.playoffs.upperFinals,
      room.summer.playoffs.lowerRound1,
      room.summer.playoffs.lowerRound1A,
      room.summer.playoffs.lowerRound1B,
      room.summer.playoffs.lowerRound2,
      room.summer.playoffs.lowerFinals,
      room.summer.playoffs.finals
    );
    if (room.summer.academy) {
      for (const round of room.summer.academy.schedule) {
        pools.push(...round);
      }
      const ap = room.summer.academy.playoffs;
      pools.push(
        ap.upperQf1,
        ap.upperQf2,
        ap.semifinal1,
        ap.semifinal2,
        ap.upperFinals,
        ap.lowerRound1,
        ap.lowerRound1A,
        ap.lowerRound1B,
        ap.lowerRound2,
        ap.lowerFinals,
        ap.finals
      );
    }
    if (room.summer.amateur) {
      for (const round of room.summer.amateur.schedule) {
        pools.push(...round);
      }
      const amp = room.summer.amateur.playoffs;
      pools.push(
        amp.upperQf1, amp.upperQf2, amp.semifinal1, amp.semifinal2,
        amp.upperFinals, amp.lowerRound1, amp.lowerRound1A, amp.lowerRound1B,
        amp.lowerRound2, amp.lowerFinals, amp.finals
      );
    }
  }

  if (room.worlds) {
    for (const group of room.worlds.groups) {
      pools.push(...group.matches);
    }
    pools.push(
      ...room.worlds.quarterfinals,
      ...room.worlds.semifinals,
      room.worlds.finals,
      room.worlds.academyGauntlet?.semifinal,
      room.worlds.academyGauntlet?.final,
      room.worlds.amateurGauntlet?.semifinal,
      room.worlds.amateurGauntlet?.final
    );
  }

  for (const m of pools) {
    if (m && m.id === matchId) return m;
  }
  return null;
}

const PHASE_LABELS: Record<GamePhase, string> = {
  LOBBY: 'Lobby',
  DRAFT: 'All-Time Draft',
  PRE_SPRING_TRANSFER: 'Pre-Spring Transfer',
  SPRING_REGULAR: 'Spring Split',
  SPRING_PLAYOFFS: 'Spring Playoffs',
  MSI: 'MSI',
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

export const App: React.FC = () => {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [initialRoomCode, setInitialRoomCode] = useState<string>(() => extractRoomCodeFromUrl());
  const [room, setRoom] = useState<RoomState | null>(null);
  const [connected, setConnected] = useState<boolean>(() => socket.connected);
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
      setConnected(true);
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
      setConnected(false);
    };

    socket.on('room:state', handleRoomState);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    setConnected(socket.connected);
    if (socket.connected && initialRoomCode && !roomCodeRef.current && !attemptedInitialRejoinRef.current) {
      handleConnect();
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

  return (
    <div
      style={{
        minHeight: '100vh',
        background:
          'radial-gradient(circle at 20% 0%, rgba(10, 200, 185, 0.08) 0%, transparent 40%), radial-gradient(circle at 80% 0%, rgba(200, 170, 110, 0.08) 0%, transparent 45%), #050b14',
        color: '#f0e6d2',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      {/* HEXTECH TOP NAVBAR */}
      <header
        className="wm-navbar"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 60,
          height: 60,
          padding: '0 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          background: 'rgba(6, 12, 24, 0.92)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid rgba(200, 170, 110, 0.35)',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.45)',
        }}
      >
        {/* Left Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              background: 'linear-gradient(135deg, rgba(200, 170, 110, 0.25), rgba(10, 200, 185, 0.2))',
              border: '1px solid #c8aa6e',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f5dfa4',
              flexShrink: 0,
            }}
          >
            <Trophy size={18} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  fontFamily: "'Cinzel', serif",
                  fontWeight: 800,
                  fontSize: 16,
                  letterSpacing: '0.09em',
                  color: '#f0e6d2',
                  whiteSpace: 'nowrap',
                }}
              >
                WORLDS MAYHEM
              </span>
              <span
                style={{
                  fontSize: 9,
                  fontWeight: 800,
                  letterSpacing: '0.12em',
                  color: '#04121e',
                  background: '#0ac8b9',
                  padding: '2px 6px',
                  borderRadius: 4,
                }}
              >
                MP
              </span>
              {room && (
                <span
                  style={{
                    fontSize: 9,
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color:
                      room.settings.gameMode === 'FRANCHISE_MANAGER' ? '#5eead4' : '#f5dfa4',
                    background:
                      room.settings.gameMode === 'FRANCHISE_MANAGER'
                        ? 'rgba(10, 200, 185, 0.14)'
                        : 'rgba(200, 170, 110, 0.14)',
                    border:
                      room.settings.gameMode === 'FRANCHISE_MANAGER'
                        ? '1px solid rgba(10, 200, 185, 0.45)'
                        : '1px solid rgba(200, 170, 110, 0.45)',
                    padding: '2px 7px',
                    borderRadius: 4,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {room.settings.gameMode === 'FRANCHISE_MANAGER' ? 'Franchise GM' : 'Hall of Fame'}
                </span>
              )}
            </div>
            {room && (
              <div style={{ fontSize: 10, color: '#a09b8c', letterSpacing: '0.08em' }}>
                {PHASE_LABELS[room.phase].toUpperCase()}
              </div>
            )}
          </div>
        </div>

        {/* Right Controls */}
        <div
          className="wm-navbar-actions"
          style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
        >
          {/* Active Home League + Year Pills */}
          {room && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '5px 11px',
                  borderRadius: 999,
                  background: 'rgba(10, 200, 185, 0.12)',
                  border: '1px solid rgba(10, 200, 185, 0.42)',
                  color: '#5eead4',
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                <Globe size={13} />
                {room.settings.homeLeague}
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 10px',
                  borderRadius: 999,
                  background: 'rgba(200, 170, 110, 0.14)',
                  border: '1px solid rgba(200, 170, 110, 0.45)',
                  color: '#f5dfa4',
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                <Calendar size={12} />
                Year {room.seasonYear}
              </div>
            </div>
          )}

          {/* Budget Pill */}
          {room && myTeam && (
            <div
              title="Organization Budget for Auctions & GM Decisions"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 11px',
                borderRadius: 999,
                background:
                  'linear-gradient(135deg, rgba(16, 185, 129, 0.16) 0%, rgba(250, 204, 21, 0.14) 100%)',
                border: '1px solid rgba(52, 211, 153, 0.5)',
                color: '#6ee7b7',
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              <Coins size={13} color="#facc15" />
              <span>${myTeam.budget.toFixed(1)}M</span>
            </div>
          )}

          {/* Fallback GM Dilemma Alert Pill (while live match is covering the modal) */}
          {room && myTeam?.activeDilemma && room.activeMatchId && (
            <div
              title="You have an active GM Dilemma waiting after this live match"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 10px',
                borderRadius: 999,
                background: 'rgba(245, 158, 11, 0.2)',
                border: '1px solid rgba(251, 191, 36, 0.65)',
                color: '#fde047',
                fontSize: 11,
                fontWeight: 800,
              }}
            >
              <AlertCircle size={13} />
              <span>GM Dilemma</span>
            </div>
          )}

          {/* Bench Drawer Button */}
          {room && myTeam && room.phase !== 'LOBBY' && room.phase !== 'DRAFT' && (
            <button
              type="button"
              onClick={() => setBenchOpen((prev) => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 8,
                border: benchOpen
                  ? '1px solid #0ac8b9'
                  : '1px solid rgba(56, 189, 248, 0.4)',
                background: benchOpen
                  ? 'rgba(10, 200, 185, 0.18)'
                  : 'rgba(15, 27, 48, 0.85)',
                color: benchOpen ? '#5eead4' : '#bae6fd',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Users size={14} />
              Bench ({myTeam.bench.length}/2)
            </button>
          )}

          {/* Training Hub Button (Franchise Manager only) */}
          {room &&
            myTeam &&
            room.settings.gameMode === 'FRANCHISE_MANAGER' &&
            room.phase !== 'LOBBY' &&
            room.phase !== 'DRAFT' && (
              <button
                type="button"
                onClick={() => setTrainingOpen(true)}
                title="Training Hub, Facilities & Regional Academy Scouting"
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 11px',
                  borderRadius: 8,
                  border: trainingOpen
                    ? '1px solid #0ac8b9'
                    : !myTeam.trainingUsedThisStage
                      ? '1px solid rgba(10, 200, 185, 0.65)'
                      : '1px solid rgba(200, 170, 110, 0.35)',
                  background: trainingOpen
                    ? 'rgba(10, 200, 185, 0.22)'
                    : !myTeam.trainingUsedThisStage
                      ? 'rgba(10, 200, 185, 0.12)'
                      : 'rgba(15, 27, 48, 0.85)',
                  color: trainingOpen || !myTeam.trainingUsedThisStage ? '#5eead4' : '#f0e6d2',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Dumbbell size={14} />
                <span>Training</span>
                {!myTeam.trainingUsedThisStage && (
                  <span
                    className="wm-pulse-dot"
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: '#0ac8b9',
                      boxShadow: '0 0 8px rgba(10, 200, 185, 0.9)',
                      display: 'inline-block',
                      flexShrink: 0,
                    }}
                  />
                )}
              </button>
            )}

          {/* Staff & Deals Button */}
          {room && myTeam && (
            <button
              type="button"
              onClick={() => setStaffOpen(true)}
              title="Hire Head Coach, sign Season Sponsor, manage Offer Sheets & Trades"
              style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 8,
                border: staffOpen
                  ? '1px solid #0ac8b9'
                  : hasUrgentIncomingDeal
                    ? '1px solid rgba(248, 113, 113, 0.7)'
                    : '1px solid rgba(200, 170, 110, 0.45)',
                background: staffOpen
                  ? 'rgba(10, 200, 185, 0.18)'
                  : hasUrgentIncomingDeal
                    ? 'rgba(239, 68, 68, 0.16)'
                    : 'rgba(15, 27, 48, 0.85)',
                color: staffOpen ? '#5eead4' : hasUrgentIncomingDeal ? '#fecaca' : '#f5dfa4',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Briefcase size={14} />
              <span>Staff &amp; Deals</span>
              {showStaffAlertDot && (
                <span
                  className="wm-pulse-dot"
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: hasUrgentIncomingDeal ? '#ef4444' : '#f59e0b',
                    boxShadow: hasUrgentIncomingDeal
                      ? '0 0 8px rgba(239, 68, 68, 0.9)'
                      : '0 0 8px rgba(245, 158, 11, 0.9)',
                    display: 'inline-block',
                    flexShrink: 0,
                  }}
                />
              )}
            </button>
          )}

          {/* Global Power Rankings Button */}
          {room && myTeam && room.powerRankings && (
            <button
              type="button"
              onClick={() => setRankingsOpen(true)}
              title="View Global Power Rankings"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 8,
                border: rankingsOpen
                  ? '1px solid #facc15'
                  : '1px solid rgba(168, 85, 247, 0.5)',
                background: rankingsOpen
                  ? 'rgba(250, 204, 21, 0.2)'
                  : 'rgba(168, 85, 247, 0.14)',
                color: rankingsOpen ? '#fef08a' : '#e9d5ff',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <BarChart3 size={14} />
              Rankings
            </button>
          )}

          {/* Dynasty Hall of Fame Button */}
          {room && (
            <button
              type="button"
              onClick={() => setDynastyOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 8,
                border: dynastyOpen
                  ? '1px solid #facc15'
                  : '1px solid rgba(250, 204, 21, 0.42)',
                background: dynastyOpen
                  ? 'rgba(250, 204, 21, 0.2)'
                  : 'rgba(200, 170, 110, 0.12)',
                color: '#fef08a',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Trophy size={14} />
              Dynasty
            </button>
          )}

          {/* Save Dynasty Snapshot Button */}
          {room && myTeam && (
            <button
              type="button"
              onClick={handleSaveSnapshot}
              title="Download Dynasty JSON snapshot to resume later"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 10px',
                borderRadius: 8,
                border: '1px solid rgba(52, 211, 153, 0.42)',
                background: 'rgba(16, 185, 129, 0.12)',
                color: '#6ee7b7',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Download size={13} />
              Save
            </button>
          )}

          {/* Room Code Pill + Copy Invite */}
          {room && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Click to copy multiplayer invite link"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '5px 12px',
                borderRadius: 999,
                background: copiedCode
                  ? 'rgba(16, 185, 129, 0.2)'
                  : 'rgba(200, 170, 110, 0.14)',
                border: copiedCode
                  ? '1px solid #34d399'
                  : '1px solid rgba(200, 170, 110, 0.48)',
                color: copiedCode ? '#6ee7b7' : '#f5dfa4',
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: '0.09em',
                cursor: 'pointer',
              }}
            >
              <span>{room.code}</span>
              {copiedCode ? <Check size={13} /> : <Copy size={13} />}
            </button>
          )}

          {/* Toggleable Room Chat Button */}
          {room && (
            <button
              type="button"
              onClick={() => setChatOpen((prev) => !prev)}
              style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 8,
                border: chatOpen
                  ? '1px solid #0ac8b9'
                  : '1px solid rgba(200, 170, 110, 0.35)',
                background: chatOpen
                  ? 'rgba(10, 200, 185, 0.18)'
                  : 'rgba(15, 27, 48, 0.85)',
                color: chatOpen ? '#5eead4' : '#f0e6d2',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <MessageSquare size={14} />
              Chat
              {unreadChatCount > 0 && (
                <span
                  style={{
                    minWidth: 18,
                    height: 18,
                    padding: '0 5px',
                    borderRadius: 999,
                    background: '#ef4444',
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 900,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {unreadChatCount > 99 ? '99+' : unreadChatCount}
                </span>
              )}
            </button>
          )}

          {/* Socket Connection Status */}
          <div
            title={connected ? 'Connected to multiplayer server' : 'Reconnecting...'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '5px 9px',
              borderRadius: 999,
              background: connected
                ? 'rgba(34, 197, 94, 0.12)'
                : 'rgba(245, 158, 11, 0.15)',
              border: connected
                ? '1px solid rgba(34, 197, 94, 0.35)'
                : '1px solid rgba(245, 158, 11, 0.45)',
              color: connected ? '#4ade80' : '#fbbf24',
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            {connected ? <Wifi size={12} /> : <WifiOff size={12} />}
            <span>{connected ? 'Live' : 'Offline'}</span>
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
            top: 72,
            right: 20,
            zIndex: 120,
            maxWidth: 420,
            padding: '12px 16px',
            borderRadius: 10,
            background: 'rgba(69, 10, 10, 0.96)',
            border: '1px solid rgba(248, 113, 113, 0.7)',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.55)',
            color: '#fecaca',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <AlertCircle size={18} color="#f87171" style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{errorToast}</span>
          <button
            type="button"
            onClick={() => setErrorToast(null)}
            style={{
              background: 'none',
              border: 'none',
              color: '#fca5a5',
              cursor: 'pointer',
              padding: 2,
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ACTIVE GAME PHASE VIEW */}
      <main key={room?.phase ?? 'LOBBY'} className="wm-phase-enter">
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
            top: 60,
            right: 0,
            bottom: 0,
            width: 'min(360px, 100vw)',
            zIndex: 80,
            background: 'rgba(7, 14, 27, 0.97)',
            backdropFilter: 'blur(12px)',
            borderLeft: '1px solid rgba(200, 170, 110, 0.42)',
            boxShadow: '-12px 0 32px rgba(0, 0, 0, 0.55)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              padding: '14px 16px',
              borderBottom: '1px solid rgba(200, 170, 110, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessageSquare size={16} color="#0ac8b9" />
              <span
                style={{
                  fontFamily: "'Cinzel', serif",
                  fontWeight: 700,
                  fontSize: 14,
                  letterSpacing: '0.07em',
                  color: '#f0e6d2',
                }}
              >
                ROOM CHAT · {room.code}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: 4,
              }}
            >
              <X size={18} />
            </button>
          </div>

          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            {room.chatLog.length === 0 ? (
              <div style={{ fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 24 }}>
                No messages yet. Say hi or trash-talk your friends!
              </div>
            ) : (
              room.chatLog.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    padding: msg.isSystem ? '6px 10px' : '9px 11px',
                    borderRadius: 8,
                    background: msg.isSystem
                      ? 'rgba(200, 170, 110, 0.09)'
                      : 'rgba(15, 27, 48, 0.85)',
                    border: msg.isSystem
                      ? '1px solid rgba(200, 170, 110, 0.22)'
                      : '1px solid rgba(148, 163, 184, 0.16)',
                  }}
                >
                  {msg.isSystem ? (
                    <div style={{ fontSize: 11, color: '#e6cb8e', fontStyle: 'italic' }}>
                      ✦ {msg.text}
                    </div>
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
                        <span style={{ fontSize: 11, fontWeight: 800, color: '#5eead4' }}>
                          {msg.sender}
                        </span>
                        <span style={{ fontSize: 10, color: '#64748b' }}>
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: '#f0e6d2', wordBreak: 'break-word' }}>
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
              borderTop: '1px solid rgba(200, 170, 110, 0.25)',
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
                borderRadius: 8,
                border: '1px solid rgba(200, 170, 110, 0.35)',
                background: 'rgba(6, 12, 24, 0.9)',
                color: '#f0e6d2',
                fontSize: 13,
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={!chatInput.trim()}
              style={{
                padding: '0 13px',
                borderRadius: 8,
                border: '1px solid #0ac8b9',
                background: 'rgba(10, 200, 185, 0.2)',
                color: '#5eead4',
                cursor: chatInput.trim() ? 'pointer' : 'not-allowed',
                opacity: chatInput.trim() ? 1 : 0.5,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Send size={15} />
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
          roomCode={room?.code}
          playerId={playerId}
          onAction={handleAction}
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
