import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { Server, Socket } from 'socket.io';
import {
  DifficultyLevel,
  GameMode,
  HomeLeague,
  PlayerTrainingFocus,
  Role,
  RoomState,
  TeamLogo,
  TeamPlaystyle,
  TrainingProgramId,
} from '../../shared/types.js';
import { RoomManager } from './roomManager.js';

type AckFn = (res: {
  ok: boolean;
  room?: RoomState;
  error?: string;
  errorCode?: string;
}) => void;

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  pingInterval: 15000,
  pingTimeout: 30000,
});

const roomManager = new RoomManager();
const socketToMember = new Map<string, { code: string; playerId: string }>();

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: roomManager.getRoomCount() });
});

const clientDistPath = path.resolve(process.cwd(), 'dist/client');
app.use(express.static(clientDistPath));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
    return next();
  }
  const indexHtml = path.join(clientDistPath, 'index.html');
  if (fs.existsSync(indexHtml)) {
    return res.sendFile(indexHtml);
  }
  return res.status(404).json({ ok: false, error: 'Client build not found' });
});

function broadcastRoom(room: RoomState): void {
  io.to(room.code).emit('room:state', room);
}

function attachSocketToRoom(socket: Socket, code: string, playerId: string): void {
  const normalized = code.trim().toUpperCase();
  const prev = socketToMember.get(socket.id);
  if (prev && prev.code !== normalized) {
    socket.leave(prev.code);
  }
  socket.join(normalized);
  socketToMember.set(socket.id, { code: normalized, playerId });
}

function handleAction(
  socket: Socket,
  code: string | undefined,
  playerId: string | undefined,
  fn: () => RoomState,
  ack?: AckFn
): void {
  try {
    const room = fn();
    roomManager.schedulePersist();
    if (playerId) {
      attachSocketToRoom(socket, code ?? room.code, playerId);
    }
    broadcastRoom(room);
    ack?.({ ok: true, room });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    const isNotFound = /^Room ".*" not found\.$/i.test(message);
    ack?.({
      ok: false,
      error: message,
      ...(isNotFound ? { errorCode: 'ROOM_NOT_FOUND' } : {}),
    });
  }
}

io.on('connection', (socket) => {
  socket.on(
    'room:create',
    (
      payload: { playerId: string; playerName: string; teamName?: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        undefined,
        payload?.playerId,
        () =>
          roomManager.createRoom(
            payload.playerId,
            payload.playerName,
            payload.teamName
          ),
        ack
      );
    }
  );

  socket.on(
    'room:join',
    (
      payload: { code: string; playerId: string; playerName: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.joinRoom(
            payload.code,
            payload.playerId,
            payload.playerName
          ),
        ack
      );
    }
  );

  socket.on(
    'lobby:updateTeam',
    (
      payload: {
        code: string;
        playerId: string;
        name?: string;
        tag?: string;
        logo?: TeamLogo;
        ownerName?: string;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.updateTeamProfile(payload.code, payload.playerId, {
            name: payload.name,
            tag: payload.tag,
            logo: payload.logo,
            ownerName: payload.ownerName,
          }),
        ack
      );
    }
  );

  socket.on(
    'lobby:updateSettings',
    (
      payload: {
        code: string;
        playerId: string;
        gameMode?: GameMode;
        difficulty?: DifficultyLevel;
        homeLeague?: HomeLeague;
        rerollsPerPlayer?: number;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.updateRoomSettings(payload.code, payload.playerId, {
            gameMode: payload.gameMode,
            difficulty: payload.difficulty,
            homeLeague: payload.homeLeague,
            rerollsPerPlayer: payload.rerollsPerPlayer,
          }),
        ack
      );
    }
  );

  socket.on(
    'season:placePropBet',
    (
      payload: {
        code: string;
        playerId: string;
        targetWins: 3 | 4 | 5;
        stakeM: number;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.placePropBet(
            payload.code,
            payload.playerId,
            payload.targetWins,
            payload.stakeM
          ),
        ack
      );
    }
  );

  socket.on(
    'season:acceptBounty',
    (
      payload: {
        code: string;
        playerId: string;
        bountyId: string;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.acceptFlashBounty(
            payload.code,
            payload.playerId,
            payload.bountyId
          ),
        ack
      );
    }
  );

  socket.on(
    'season:answerPress',
    (
      payload: {
        code: string;
        playerId: string;
        stance: 'TRASH_TALK' | 'HYPE_ROOKIE' | 'HUMBLE';
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.answerPressConference(
            payload.code,
            payload.playerId,
            payload.stance
          ),
        ack
      );
    }
  );

  socket.on(
    'team:setPlaystyle',
    (
      payload: {
        code: string;
        playerId: string;
        playstyle: TeamPlaystyle;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.setTeamPlaystyle(
            payload.code,
            payload.playerId,
            payload.playstyle
          ),
        ack
      );
    }
  );

  socket.on(
    'lobby:startDraft',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.startDraft(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'draft:spin',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.spinDraft(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'draft:reroll',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.rerollDraft(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'draft:selectTeam',
    (
      payload: { code: string; playerId: string; historicalTeamId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.selectDraftTeam(
            payload.code,
            payload.playerId,
            payload.historicalTeamId
          ),
        ack
      );
    }
  );

  socket.on(
    'draft:scoutTeam',
    (
      payload: { code: string; playerId: string; historicalTeamId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.scoutDraftOfferTeam(
            payload.code,
            payload.playerId,
            payload.historicalTeamId
          ),
        ack
      );
    }
  );

  socket.on(
    'draft:pickPlayer',
    (
      payload: {
        code: string;
        playerId: string;
        role: Role;
        contractYears?: 1 | 2 | 3;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.pickDraftPlayer(
            payload.code,
            payload.playerId,
            payload.role,
            payload.contractYears
          ),
        ack
      );
    }
  );

  socket.on(
    'transfer:preSpringSelectRole',
    (
      payload: { code: string; playerId: string; role: Role },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.preSpringSelectRole(
            payload.code,
            payload.playerId,
            payload.role
          ),
        ack
      );
    }
  );

  socket.on(
    'transfer:preSpringConfirm',
    (
      payload: {
        code: string;
        playerId: string;
        chosenPlayerId: string | null;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.preSpringConfirmSwap(
            payload.code,
            payload.playerId,
            payload.chosenPlayerId
          ),
        ack
      );
    }
  );

  socket.on(
    'transfer:preSummerMode',
    (
      payload: {
        code: string;
        playerId: string;
        mode: 'WORLDS_SPIN' | 'LEAGUE_POACH' | 'SKIP';
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.preSummerChooseMode(
            payload.code,
            payload.playerId,
            payload.mode
          ),
        ack
      );
    }
  );

  socket.on(
    'transfer:preSummerSelectTeam',
    (
      payload: { code: string; playerId: string; historicalTeamId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.preSummerSelectTeam(
            payload.code,
            payload.playerId,
            payload.historicalTeamId
          ),
        ack
      );
    }
  );

  socket.on(
    'transfer:preSummerPickTeamPlayer',
    (
      payload: { code: string; playerId: string; role: Role },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.preSummerPickTeamPlayer(
            payload.code,
            payload.playerId,
            payload.role
          ),
        ack
      );
    }
  );

  socket.on(
    'transfer:preSummerSelectLeagueRole',
    (
      payload: { code: string; playerId: string; role: Role },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.preSummerSelectLeagueRole(
            payload.code,
            payload.playerId,
            payload.role
          ),
        ack
      );
    }
  );

  socket.on(
    'transfer:preSummerConfirmLeague',
    (
      payload: {
        code: string;
        playerId: string;
        chosenPlayerId: string | null;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.preSummerConfirmLeagueSwap(
            payload.code,
            payload.playerId,
            payload.chosenPlayerId
          ),
        ack
      );
    }
  );

  const scheduleSmiteExpiry = (room: RoomState, matchId: string) => {
    setTimeout(() => {
      const updated = roomManager.forceResolveExpiredSmite(room.code, matchId);
      if (updated) {
        broadcastRoom(updated);
      }
    }, 9500);
  };

  socket.on(
    'match:smite',
    (
      payload: {
        code: string;
        playerId: string;
        matchId: string;
        hpAtClick?: number;
        ms?: number;
        skip?: boolean;
        ready?: boolean;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => {
          const updated = roomManager.submitSmiteAttempt(
            payload.code,
            payload.playerId,
            payload.matchId,
            {
              hpAtClick: payload.hpAtClick,
              ms: payload.ms,
              skip: payload.skip,
              ready: payload.ready,
            }
          );
          if (payload.ready) {
            scheduleSmiteExpiry(updated, payload.matchId);
          }
          return updated;
        },
        ack
      );
    }
  );

  socket.on(
    'match:play',
    (
      payload: {
        code: string;
        playerId: string;
        matchId: string;
        watchLive: boolean;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => {
          const updated = roomManager.playMatch(
            payload.code,
            payload.playerId,
            payload.matchId,
            Boolean(payload.watchLive)
          );
          if (payload.watchLive) {
            scheduleSmiteExpiry(updated, payload.matchId);
          }
          return updated;
        },
        ack
      );
    }
  );

  socket.on(
    'match:simRound',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.simCurrentRound(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'match:simToEnd',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.simPhaseToEnd(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'match:closeLive',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.closeLiveMatch(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'phase:advance',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.advancePhase(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'season:new',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.startNewSeason(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'bench:swapStarter',
    (
      payload: { code: string; playerId: string; benchPlayerId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.swapBenchStarter(
            payload.code,
            payload.playerId,
            payload.benchPlayerId
          ),
        ack
      );
    }
  );

  socket.on(
    'bench:release',
    (
      payload: { code: string; playerId: string; benchPlayerId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.releaseBenchPlayer(
            payload.code,
            payload.playerId,
            payload.benchPlayerId
          ),
        ack
      );
    }
  );

  socket.on(
    'bench:scout',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.scoutBenchPlayers(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'bench:sign',
    (
      payload: { code: string; playerId: string; chosenPlayerId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.signBenchPlayer(
            payload.code,
            payload.playerId,
            payload.chosenPlayerId
          ),
        ack
      );
    }
  );

  socket.on(
    'dilemma:resolve',
    (
      payload: { code: string; playerId: string; choice: 'A' | 'B' },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.resolveDilemma(
            payload.code,
            payload.playerId,
            payload.choice
          ),
        ack
      );
    }
  );

  socket.on(
    'auction:submitBids',
    (
      payload: {
        code: string;
        playerId: string;
        bids: Record<string, number>;
        bidYears?: Record<string, 1 | 2 | 3>;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.submitAuctionBids(
            payload.code,
            payload.playerId,
            payload.bids,
            payload.bidYears
          ),
        ack
      );
    }
  );

  socket.on(
    'auction:continue',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.continueFromAuction(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'dynasty:startOffseason',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.startOffseason(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'offseason:confirmKeepers',
    (
      payload: { code: string; playerId: string; keptPlayerIds: string[] },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.offseasonConfirmKeepers(
            payload.code,
            payload.playerId,
            payload.keptPlayerIds
          ),
        ack
      );
    }
  );

  socket.on(
    'offseason:spin',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.offseasonSpin(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'offseason:reroll',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.offseasonReroll(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'offseason:selectTeam',
    (
      payload: { code: string; playerId: string; historicalTeamId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.offseasonSelectTeam(
            payload.code,
            payload.playerId,
            payload.historicalTeamId
          ),
        ack
      );
    }
  );

  socket.on(
    'offseason:scoutTeam',
    (
      payload: { code: string; playerId: string; historicalTeamId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.offseasonScoutOfferTeam(
            payload.code,
            payload.playerId,
            payload.historicalTeamId
          ),
        ack
      );
    }
  );

  socket.on(
    'offseason:pickPlayer',
    (
      payload: {
        code: string;
        playerId: string;
        role: Role;
        contractYears?: 1 | 2 | 3;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.offseasonPickPlayer(
            payload.code,
            payload.playerId,
            payload.role,
            payload.contractYears
          ),
        ack
      );
    }
  );

  socket.on(
    'coach:sign',
    (
      payload: { code: string; playerId: string; coachId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.signCoach(payload.code, payload.playerId, payload.coachId),
        ack
      );
    }
  );

  socket.on(
    'sponsor:select',
    (
      payload: { code: string; playerId: string; sponsorId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.selectSponsor(
            payload.code,
            payload.playerId,
            payload.sponsorId
          ),
        ack
      );
    }
  );

  socket.on(
    'contract:extend',
    (
      payload: {
        code: string;
        playerId: string;
        targetPlayerId: string;
        extraYears: 1 | 2;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.extendContract(
            payload.code,
            payload.playerId,
            payload.targetPlayerId,
            payload.extraYears
          ),
        ack
      );
    }
  );

  socket.on(
    'offerSheet:send',
    (
      payload: {
        code: string;
        playerId: string;
        targetTeamId: string;
        targetPlayerId: string;
        offerAmountM: number;
        contractYears: 2 | 3;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.sendOfferSheet(
            payload.code,
            payload.playerId,
            payload.targetTeamId,
            payload.targetPlayerId,
            payload.offerAmountM,
            payload.contractYears
          ),
        ack
      );
    }
  );

  socket.on(
    'offerSheet:respond',
    (
      payload: {
        code: string;
        playerId: string;
        offerSheetId: string;
        decision: 'MATCH' | 'LET_WALK';
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.respondOfferSheet(
            payload.code,
            payload.playerId,
            payload.offerSheetId,
            payload.decision
          ),
        ack
      );
    }
  );

  socket.on(
    'trade:shopPlayer',
    (
      payload: { code: string; playerId: string; targetPlayerId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.shopPlayer(
            payload.code,
            payload.playerId,
            payload.targetPlayerId
          ),
        ack
      );
    }
  );

  socket.on(
    'trade:acceptAiBuyout',
    (
      payload: { code: string; playerId: string; targetPlayerId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.acceptAiBuyout(
            payload.code,
            payload.playerId,
            payload.targetPlayerId
          ),
        ack
      );
    }
  );

  socket.on(
    'trade:acceptAiSwap',
    (
      payload: { code: string; playerId: string; targetPlayerId: string },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.acceptAiSwap(
            payload.code,
            payload.playerId,
            payload.targetPlayerId
          ),
        ack
      );
    }
  );

  socket.on(
    'trade:propose',
    (
      payload: {
        code: string;
        playerId: string;
        toTeamId: string;
        offeredPlayerId: string;
        requestedPlayerId?: string | null;
        requestedCashM: number;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.proposeTrade(
            payload.code,
            payload.playerId,
            payload.toTeamId,
            payload.offeredPlayerId,
            payload.requestedPlayerId ?? null,
            payload.requestedCashM
          ),
        ack
      );
    }
  );

  socket.on(
    'trade:respond',
    (
      payload: {
        code: string;
        playerId: string;
        tradeOfferId: string;
        decision: 'ACCEPT' | 'DECLINE';
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.respondTrade(
            payload.code,
            payload.playerId,
            payload.tradeOfferId,
            payload.decision
          ),
        ack
      );
    }
  );

  socket.on(
    'training:runProgram',
    (
      payload: {
        code: string;
        playerId: string;
        program: TrainingProgramId;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.runTrainingProgram(
            payload.code,
            payload.playerId,
            payload.program
          ),
        ack
      );
    }
  );

  socket.on(
    'training:setFocus',
    (
      payload: {
        code: string;
        playerId: string;
        targetPlayerId: string;
        focus: PlayerTrainingFocus;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.setPlayerTrainingFocus(
            payload.code,
            payload.playerId,
            payload.targetPlayerId,
            payload.focus
          ),
        ack
      );
    }
  );

  socket.on(
    'facility:upgrade',
    (
      payload: {
        code: string;
        playerId: string;
        facility: 'training' | 'academy' | 'analytics';
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.upgradeFacility(
            payload.code,
            payload.playerId,
            payload.facility
          ),
        ack
      );
    }
  );

  socket.on(
    'academy:scoutRegens',
    (payload: { code: string; playerId: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () => roomManager.scoutAcademyRegens(payload.code, payload.playerId),
        ack
      );
    }
  );

  socket.on(
    'academy:signRegen',
    (
      payload: {
        code: string;
        playerId: string;
        regenId: string;
        replaceTarget?: string;
      },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.signAcademyRegen(
            payload.code,
            payload.playerId,
            payload.regenId,
            payload.replaceTarget
          ),
        ack
      );
    }
  );

  socket.on(
    'dynasty:loadSnapshot',
    (
      payload: { playerId: string; playerName: string; snapshot: RoomState },
      ack?: AckFn
    ) => {
      handleAction(
        socket,
        undefined,
        payload?.playerId,
        () =>
          roomManager.loadDynastySnapshot(
            payload.playerId,
            payload.playerName,
            payload.snapshot
          ),
        ack
      );
    }
  );

  socket.on(
    'chat:send',
    (payload: { code: string; playerId: string; text: string }, ack?: AckFn) => {
      handleAction(
        socket,
        payload?.code,
        payload?.playerId,
        () =>
          roomManager.sendChat(payload.code, payload.playerId, payload.text),
        ack
      );
    }
  );

  socket.on('disconnect', () => {
    const member = socketToMember.get(socket.id);
    socketToMember.delete(socket.id);
    if (!member) return;

    // Only mark disconnected if no other active socket belongs to the same player in this room
    const stillConnectedElsewhere = Array.from(socketToMember.values()).some(
      (m) => m.code === member.code && m.playerId === member.playerId
    );
    if (stillConnectedElsewhere) return;

    const updated = roomManager.setDisconnected(member.code, member.playerId);
    if (updated) {
      broadcastRoom(updated);
    }
  });
});

const PORT = Number(process.env.PORT) || 3000;
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[worlds-mayhem-mp] server listening on http://0.0.0.0:${PORT}`);
});
