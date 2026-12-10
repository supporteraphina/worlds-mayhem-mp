import fs from 'node:fs';
import path from 'node:path';
import {
  CompetitorTeam,
  HOME_LEAGUES,
  HistoricalTeam,
  HomeLeague,
  LeagueStandingRow,
  MatchSeries,
  MsiState,
  PreSpringTransferState,
  PreSummerTransferState,
  ProPlayer,
  ROLES,
  Region,
  Role,
  RoomState,
  SplitState,
  TeamLogo,
  WorldsGroup,
  WorldsState,
} from '../../shared/types.js';
import { DEFAULT_HUMAN_LOGOS, LOGO_ICONS } from '../../shared/logos.js';
import {
  HISTORICAL_TEAMS,
  PLAYERS_BY_ROLE,
} from '../../shared/playersDb.js';
import {
  LeagueOrgTemplate,
  MINOR_REGION_ORGS,
  REGIONAL_ORGS,
} from '../../shared/leagueTeams.js';
import {
  calculateSeriesWinProb,
  calculateTeamRating,
} from '../../shared/rating.js';
import { simulateMatchSeries } from './simulator.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const VALID_LOGO_ICONS = new Set(LOGO_ICONS.map((i) => i.id));

function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now()
    .toString(36)
    .slice(-4)}`;
}

export function deriveTeamTag(teamName: string): string {
  const words = teamName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length >= 2) {
    const initials = words
      .slice(0, 4)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
    return initials.length >= 2 ? initials : initials.padEnd(2, 'X');
  }

  if (words.length === 1) {
    const raw = words[0].slice(0, 3).toUpperCase();
    return raw.length >= 2 ? raw : raw.padEnd(2, 'X');
  }

  return 'TM';
}

function defaultPreSpringState(): PreSpringTransferState {
  return {
    status: 'CHOOSE_ROLE',
    targetRole: null,
    options: [],
  };
}

function defaultPreSummerState(): PreSummerTransferState {
  return {
    status: 'CHOOSE_MODE',
    mode: null,
    teamOptions: [],
    selectedTeamId: null,
    targetRole: null,
    playerOptions: [],
  };
}

function createPendingMatch(params: {
  id: string;
  stage: MatchSeries['stage'];
  label: string;
  roundIndex: number;
  bestOf: 1 | 3 | 5;
  teamA: CompetitorTeam;
  teamB: CompetitorTeam;
}): MatchSeries {
  const teamAOvr = params.teamA.rating.totalOvr;
  const teamBOvr = params.teamB.rating.totalOvr;
  return {
    id: params.id,
    stage: params.stage,
    label: params.label,
    roundIndex: params.roundIndex,
    bestOf: params.bestOf,
    teamAId: params.teamA.id,
    teamBId: params.teamB.id,
    teamAOvr,
    teamBOvr,
    teamAWinProb: calculateSeriesWinProb(teamAOvr, teamBOvr, params.bestOf),
    scoreA: 0,
    scoreB: 0,
    winnerId: null,
    status: 'PENDING',
    games: [],
  };
}

function sortStandings(
  rows: LeagueStandingRow[],
  teams: Record<string, CompetitorTeam>
): LeagueStandingRow[] {
  // Refresh OVR on all rows
  for (const row of rows) {
    const t = teams[row.teamId];
    if (t) {
      row.ovr = t.rating.totalOvr;
    }
  }

  // Group by win count to compute tiebreak H2H within tied groups
  const byWins = new Map<number, Set<string>>();
  for (const row of rows) {
    const set = byWins.get(row.wins) ?? new Set<string>();
    set.add(row.teamId);
    byWins.set(row.wins, set);
  }

  return [...rows].sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;

    const tiedSet = byWins.get(a.wins);
    if (tiedSet && tiedSet.size === 2) {
      const aBeatB = a.headToHeadWins[b.teamId] ?? 0;
      const bBeatA = b.headToHeadWins[a.teamId] ?? 0;
      if (bBeatA !== aBeatB) return bBeatA - aBeatB;
    } else if (tiedSet && tiedSet.size > 2) {
      let aSubWins = 0;
      let bSubWins = 0;
      for (const oppId of tiedSet) {
        if (oppId !== a.teamId) aSubWins += a.headToHeadWins[oppId] ?? 0;
        if (oppId !== b.teamId) bSubWins += b.headToHeadWins[oppId] ?? 0;
      }
      if (bSubWins !== aSubWins) return bSubWins - aSubWins;
    }

    if (b.ovr !== a.ovr) return b.ovr - a.ovr;
    // Unbiased tiebreak (never favors player 1 seat ID over player 2)
    const hash = (s: string) => {
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    };
    return hash(a.teamId) - hash(b.teamId);
  });
}

function applyMatchToStandings(
  rows: LeagueStandingRow[],
  match: MatchSeries,
  teams: Record<string, CompetitorTeam>
): LeagueStandingRow[] {
  if (!match.winnerId) return rows;
  const winnerId = match.winnerId;
  const loserId = match.winnerId === match.teamAId ? match.teamBId : match.teamAId;

  const updated = rows.map((row) => {
    if (row.teamId === winnerId) {
      return {
        ...row,
        wins: row.wins + 1,
        streak: row.streak >= 0 ? row.streak + 1 : 1,
        headToHeadWins: {
          ...row.headToHeadWins,
          [loserId]: (row.headToHeadWins[loserId] ?? 0) + 1,
        },
      };
    }
    if (row.teamId === loserId) {
      return {
        ...row,
        losses: row.losses + 1,
        streak: row.streak <= 0 ? row.streak - 1 : -1,
      };
    }
    return row;
  });

  return sortStandings(updated, teams);
}

function createSplitState(
  name: 'SPRING' | 'SUMMER',
  teamIds: string[],
  teams: Record<string, CompetitorTeam>
): SplitState {
  const ordered = shuffle(teamIds);
  const n = ordered.length; // 8
  const totalRounds = n - 1; // 7
  const stage = name === 'SPRING' ? 'SPRING_REGULAR' : 'SUMMER_REGULAR';
  const schedule: MatchSeries[][] = [];

  // Circle (Berger) method for single round-robin
  const rotating = ordered.slice(1);
  for (let r = 0; r < totalRounds; r++) {
    const roundTeams = [ordered[0], ...rotating];
    const roundMatches: MatchSeries[] = [];

    for (let i = 0; i < n / 2; i++) {
      let idA = roundTeams[i];
      let idB = roundTeams[n - 1 - i];
      if (r % 2 === 1 && i === 0) {
        [idA, idB] = [idB, idA];
      } else if ((r + i) % 2 === 1 && i > 0) {
        [idA, idB] = [idB, idA];
      }

      roundMatches.push(
        createPendingMatch({
          id: `${name.toLowerCase()}-r${r + 1}-m${i + 1}`,
          stage,
          label: `Round ${r + 1}`,
          roundIndex: r,
          bestOf: 1,
          teamA: teams[idA],
          teamB: teams[idB],
        })
      );
    }

    schedule.push(roundMatches);
    // Rotate clockwise: move last element to front of rotating
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  const standings = sortStandings(
    ordered.map((teamId) => ({
      teamId,
      wins: 0,
      losses: 0,
      ovr: teams[teamId].rating.totalOvr,
      streak: 0,
      headToHeadWins: {},
    })),
    teams
  );

  return {
    name,
    currentRound: 1,
    totalRounds,
    schedule,
    standings,
    playoffs: {
      semifinal1: null,
      semifinal2: null,
      finals: null,
      championId: null,
      runnerUpId: null,
      qualifiedIds: [],
    },
  };
}

export class RoomManager {
  private rooms = new Map<string, RoomState>();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly persistPath =
    process.env.ROOMS_DATA_FILE ||
    path.join(process.env.TMPDIR || '/tmp', 'worlds-mayhem-rooms.json');

  constructor() {
    this.loadPersistedRooms();
  }

  private loadPersistedRooms(): void {
    try {
      if (!fs.existsSync(this.persistPath)) return;
      const raw = fs.readFileSync(this.persistPath, 'utf8');
      const parsed = JSON.parse(raw) as {
        rooms?: Array<{ savedAt: number; state: RoomState }>;
      };
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      for (const entry of parsed.rooms ?? []) {
        if (entry?.state?.code && entry.savedAt > cutoff) {
          this.rooms.set(entry.state.code, entry.state);
        }
      }
      if (this.rooms.size > 0) {
        console.log(
          `[worlds-mayhem-mp] restored ${this.rooms.size} persisted room(s)`
        );
      }
    } catch {
      // Ignore corrupt/missing cache file on boot
    }
  }

  public schedulePersist(): void {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      try {
        const now = Date.now();
        const payload = {
          rooms: Array.from(this.rooms.values()).map((state) => ({
            savedAt: now,
            state,
          })),
        };
        fs.writeFileSync(this.persistPath, JSON.stringify(payload), 'utf8');
      } catch {
        // Non-fatal in read-only filesystems
      }
    }, 300);
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getRoom(code: string): RoomState | undefined {
    return this.rooms.get(code.trim().toUpperCase());
  }

  private requireRoom(code: string): RoomState {
    const normalized = code.trim().toUpperCase();
    const room = this.rooms.get(normalized);
    if (!room) {
      throw new Error(`Room "${normalized}" not found.`);
    }
    return room;
  }

  private requireHumanTeam(room: RoomState, playerId: string): CompetitorTeam {
    for (const id of room.humanTeamIds) {
      const team = room.teams[id];
      if (team && team.ownerPlayerId === playerId) {
        return team;
      }
    }
    throw new Error('You are not a player in this room.');
  }

  private requireHost(room: RoomState, playerId: string): void {
    if (room.hostPlayerId !== playerId) {
      throw new Error('Only the room host can perform this action.');
    }
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      for (let i = 0; i < 5; i++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return uid('RM').slice(-5).toUpperCase();
  }

  private recalcTeamRating(team: CompetitorTeam): void {
    team.rating = calculateTeamRating(team.roster, {
      formBonus: team.formBonus,
      formNotes: team.formNotes,
      cohesionBonus: team.cohesionBonus,
      cohesionNotes: team.cohesionNotes,
    });
  }

  private resetDynamicTeamState(team: CompetitorTeam): void {
    team.formBonus = 0;
    team.formNotes = [];
    team.cohesionBonus = 0;
    team.cohesionNotes = [];
    team.keptRosterPreSpring = undefined;
    team.keptRosterPreSummer = undefined;
    team.madeSpringPlayoffs = false;
    team.wonSpringRegular = false;
    team.wonSpringSplit = false;
    team.msiDeepRun = false;
    team.wonMsi = false;
  }

  private recomputeCohesion(team: CompetitorTeam): void {
    let raw = 0;
    const notes: string[] = [];

    if (team.keptRosterPreSpring) {
      raw += 0.3;
      notes.push('🛡️ Intact Draft Core (+0.3)');
    }
    if (team.madeSpringPlayoffs && team.keptRosterPreSpring) {
      raw += 0.3;
      notes.push('🛡️ Playoff Core (+0.3)');
    }
    if (team.wonSpringRegular) {
      raw += 0.5;
      notes.push('👑 1st Regular Season (+0.5)');
    }
    if (team.wonSpringSplit) {
      raw += 0.4;
      notes.push('🏆 Spring Split Champs (+0.4)');
    }
    if (team.wonMsi) {
      raw += 0.9;
      notes.push('🏆 MSI Champions Chemistry (+0.9)');
    } else if (team.msiDeepRun) {
      raw += 0.5;
      notes.push('🌍 MSI Deep Run (+0.5)');
    }

    if (team.keptRosterPreSummer === true) {
      if (team.wonMsi || team.wonSpringRegular || team.wonSpringSplit) {
        raw += 0.8;
        notes.push('🛡️ Championship Continuity (+0.8)');
      } else if (team.madeSpringPlayoffs || team.msiDeepRun) {
        raw += 0.5;
        notes.push('🛡️ Roster Continuity (+0.5)');
      } else {
        raw += 0.3;
        notes.push('🛡️ Unchanged Core (+0.3)');
      }
    } else if (team.keptRosterPreSummer === false) {
      if (raw > 0) {
        raw = Math.round(raw * 0.5 * 10) / 10;
        notes.push('Roster Swap (-50% continuity)');
      }
    }

    team.cohesionBonus = Math.min(2.0, Math.round(raw * 10) / 10);
    team.cohesionNotes = team.cohesionBonus > 0 ? notes : [];
    this.recalcTeamRating(team);
  }

  private refreshPendingMatch(room: RoomState, match: MatchSeries | null): void {
    if (!match || match.status === 'COMPLETED') return;
    const teamA = room.teams[match.teamAId];
    const teamB = room.teams[match.teamBId];
    if (!teamA || !teamB) return;
    match.teamAOvr = teamA.rating.totalOvr;
    match.teamBOvr = teamB.rating.totalOvr;
    match.teamAWinProb = calculateSeriesWinProb(
      match.teamAOvr,
      match.teamBOvr,
      match.bestOf
    );
  }

  private refreshPendingMatchesAndStandings(room: RoomState): void {
    const refreshStandingsRows = (rows: LeagueStandingRow[]) => {
      for (const row of rows) {
        const t = room.teams[row.teamId];
        if (t) {
          row.ovr = t.rating.totalOvr;
        }
      }
    };

    if (room.spring) {
      refreshStandingsRows(room.spring.standings);
      for (const rd of room.spring.schedule) {
        for (const m of rd) this.refreshPendingMatch(room, m);
      }
      this.refreshPendingMatch(room, room.spring.playoffs.semifinal1);
      this.refreshPendingMatch(room, room.spring.playoffs.semifinal2);
      this.refreshPendingMatch(room, room.spring.playoffs.finals);
    }

    if (room.msi) {
      for (const m of room.msi.quarterfinals) this.refreshPendingMatch(room, m);
      for (const m of room.msi.semifinals) this.refreshPendingMatch(room, m);
      this.refreshPendingMatch(room, room.msi.finals);
    }

    if (room.summer) {
      refreshStandingsRows(room.summer.standings);
      for (const rd of room.summer.schedule) {
        for (const m of rd) this.refreshPendingMatch(room, m);
      }
      this.refreshPendingMatch(room, room.summer.playoffs.semifinal1);
      this.refreshPendingMatch(room, room.summer.playoffs.semifinal2);
      this.refreshPendingMatch(room, room.summer.playoffs.finals);
    }

    if (room.worlds) {
      for (const g of room.worlds.groups) {
        refreshStandingsRows(g.standings);
        for (const m of g.matches) this.refreshPendingMatch(room, m);
      }
      for (const m of room.worlds.quarterfinals) this.refreshPendingMatch(room, m);
      for (const m of room.worlds.semifinals) this.refreshPendingMatch(room, m);
      this.refreshPendingMatch(room, room.worlds.finals);
    }
  }

  private findSplitTopMvpTeamId(room: RoomState, split: SplitState): string | null {
    const scoreByKey = new Map<
      string,
      { teamId: string; playerId: string; points: number }
    >();

    const addPoints = (teamId: string, playerId: string, pts: number) => {
      const key = `${teamId}::${playerId}`;
      const existing = scoreByKey.get(key);
      if (existing) {
        existing.points += pts;
      } else {
        scoreByKey.set(key, { teamId, playerId, points: pts });
      }
    };

    for (const rd of split.schedule) {
      for (const m of rd) {
        if (m.status !== 'COMPLETED') continue;
        for (const g of m.games) {
          addPoints(g.mvpTeamId, g.mvpPlayerId, 1);
        }
        if (m.mvpPlayer) {
          addPoints(m.mvpPlayer.teamId, m.mvpPlayer.id, 1);
        }
      }
    }

    // Fallback to team.mvpPoints across home league if schedule matches had no recorded games
    if (scoreByKey.size === 0) {
      for (const teamId of room.homeLeagueTeamIds) {
        const team = room.teams[teamId];
        if (!team) continue;
        for (const [playerId, pts] of Object.entries(team.mvpPoints)) {
          if (pts > 0) {
            addPoints(teamId, playerId, pts);
          }
        }
      }
    }

    let bestTeamId: string | null = null;
    let bestPoints = -1;
    let bestRating = -1;

    for (const entry of scoreByKey.values()) {
      if (!room.homeLeagueTeamIds.includes(entry.teamId)) continue;
      const team = room.teams[entry.teamId];
      if (!team) continue;
      const player = Object.values(team.roster).find(
        (p) => p && p.id === entry.playerId
      );
      const rating = player?.rating ?? 0;
      if (
        entry.points > bestPoints ||
        (entry.points === bestPoints && rating > bestRating)
      ) {
        bestPoints = entry.points;
        bestRating = rating;
        bestTeamId = entry.teamId;
      }
    }

    return bestTeamId;
  }

  private applyRegularSeasonForm(room: RoomState, split: SplitState): void {
    const firstPlaceId = split.standings[0]?.teamId ?? null;
    const topMvpTeamId = this.findSplitTopMvpTeamId(room, split);

    for (const teamId of room.homeLeagueTeamIds) {
      const team = room.teams[teamId];
      if (!team) continue;
      const row = split.standings.find((s) => s.teamId === teamId);
      const hasHotStreak = (row?.streak ?? 0) >= 3;
      const isFirstPlace = firstPlaceId === teamId;
      const hasSplitMvp = topMvpTeamId === teamId;

      const notes: string[] = [];
      if (hasHotStreak) {
        notes.push(`🔥 Hot Streak (${row!.streak}W)`);
      }
      if (isFirstPlace) {
        notes.push('🔥 #1 Regular Season Form');
      }
      if (hasSplitMvp) {
        notes.push('🔥 MVP Carry Form');
      }

      if (notes.length > 0) {
        team.formBonus = 1.0;
        team.formNotes = notes;
      } else {
        team.formBonus = 0;
        team.formNotes = [];
      }
      this.recalcTeamRating(team);
    }
  }

  private applyWorldsKnockoutForm(room: RoomState, match: MatchSeries): void {
    if (!match.winnerId) return;
    const winnerId = match.winnerId;
    const loserId = winnerId === match.teamAId ? match.teamBId : match.teamAId;
    const winnerTeam = room.teams[winnerId];
    const loserTeam = room.teams[loserId];
    const loserScore = Math.min(match.scoreA, match.scoreB);

    if (winnerTeam) {
      if (loserScore <= 1) {
        winnerTeam.formBonus = 1.0;
        winnerTeam.formNotes = ['🔥 Knockout Surge (+1.0)'];
      } else {
        winnerTeam.formBonus = 0;
        winnerTeam.formNotes = [];
      }
      this.recalcTeamRating(winnerTeam);
    }

    if (loserTeam) {
      loserTeam.formBonus = 0;
      loserTeam.formNotes = [];
      this.recalcTeamRating(loserTeam);
    }
  }

  private addSystemMessage(room: RoomState, text: string): void {
    room.chatLog.push({
      id: uid('sys'),
      sender: 'System',
      text,
      timestamp: Date.now(),
      isSystem: true,
    });
    if (room.chatLog.length > 60) {
      room.chatLog = room.chatLog.slice(-60);
    }
  }

  public createRoom(
    playerId: string,
    playerName: string,
    teamName?: string
  ): RoomState {
    const cleanPlayer = playerName.trim().slice(0, 20) || 'Player 1';
    const cleanTeamName =
      teamName?.trim().slice(0, 24) ||
      `${cleanPlayer}'s Squad`.slice(0, 24);
    const code = this.generateRoomCode();
    const teamId = `human-${playerId}`;

    const firstTeam: CompetitorTeam = {
      id: teamId,
      name: cleanTeamName,
      tag: deriveTeamTag(cleanTeamName),
      logo: { ...DEFAULT_HUMAN_LOGOS[0] },
      region: 'LEC',
      isHuman: true,
      ownerPlayerId: playerId,
      ownerName: cleanPlayer,
      connected: true,
      roster: {},
      rating: calculateTeamRating({}),
      draftRound: 1,
      rerollsLeft: 3,
      currentDraftOffer: null,
      preSpringTransfer: defaultPreSpringState(),
      preSummerTransfer: defaultPreSummerState(),
      mvpPoints: {},
      titles: [],
      formBonus: 0,
      formNotes: [],
      cohesionBonus: 0,
      cohesionNotes: [],
      keptRosterPreSpring: undefined,
      keptRosterPreSummer: undefined,
      madeSpringPlayoffs: false,
      wonSpringRegular: false,
      wonSpringSplit: false,
      msiDeepRun: false,
      wonMsi: false,
    };
    this.recalcTeamRating(firstTeam);

    const room: RoomState = {
      code,
      hostPlayerId: playerId,
      phase: 'LOBBY',
      settings: {
        homeLeague: 'LEC',
        rerollsPerPlayer: 3,
        leagueSize: 8,
      },
      teams: {
        [teamId]: firstTeam,
      },
      homeLeagueTeamIds: [teamId],
      humanTeamIds: [teamId],
      spring: null,
      msi: null,
      summer: null,
      worlds: null,
      activeMatchId: null,
      activeMatchRevealStep: 0,
      h2hRecords: [],
      chatLog: [],
    };

    this.addSystemMessage(room, `${cleanPlayer} created room ${code}.`);
    this.rooms.set(code, room);
    return room;
  }

  public joinRoom(
    code: string,
    playerId: string,
    playerName: string
  ): RoomState {
    const room = this.requireRoom(code);
    const cleanPlayer = playerName.trim().slice(0, 20) || 'Challenger';

    // Seamless reconnect if playerId already owns a team in this room
    for (const id of room.humanTeamIds) {
      const existing = room.teams[id];
      if (existing && existing.ownerPlayerId === playerId) {
        existing.connected = true;
        if (!existing.ownerName && cleanPlayer) {
          existing.ownerName = cleanPlayer;
        }
        return room;
      }
    }

    if (room.phase !== 'LOBBY') {
      throw new Error('This season has already started. Only existing players can reconnect.');
    }

    if (room.humanTeamIds.length >= 4) {
      throw new Error('Room is full (maximum 4 human players).');
    }

    const slotIdx = room.humanTeamIds.length;
    const teamId = `human-${playerId}`;
    const defaultName = `${cleanPlayer}'s Squad`.slice(0, 24);
    const defaultLogo = DEFAULT_HUMAN_LOGOS[slotIdx % DEFAULT_HUMAN_LOGOS.length];

    const newTeam: CompetitorTeam = {
      id: teamId,
      name: defaultName,
      tag: deriveTeamTag(defaultName),
      logo: { ...defaultLogo },
      region: room.settings.homeLeague,
      isHuman: true,
      ownerPlayerId: playerId,
      ownerName: cleanPlayer,
      connected: true,
      roster: {},
      rating: calculateTeamRating({}),
      draftRound: 1,
      rerollsLeft: room.settings.rerollsPerPlayer,
      currentDraftOffer: null,
      preSpringTransfer: defaultPreSpringState(),
      preSummerTransfer: defaultPreSummerState(),
      mvpPoints: {},
      titles: [],
      formBonus: 0,
      formNotes: [],
      cohesionBonus: 0,
      cohesionNotes: [],
      keptRosterPreSpring: undefined,
      keptRosterPreSummer: undefined,
      madeSpringPlayoffs: false,
      wonSpringRegular: false,
      wonSpringSplit: false,
      msiDeepRun: false,
      wonMsi: false,
    };
    this.recalcTeamRating(newTeam);

    room.teams[teamId] = newTeam;
    room.humanTeamIds.push(teamId);
    room.homeLeagueTeamIds.push(teamId);
    this.addSystemMessage(room, `${cleanPlayer} joined the lobby.`);

    return room;
  }

  public setDisconnected(code: string, playerId: string): RoomState | null {
    const room = this.getRoom(code);
    if (!room) return null;

    for (const id of room.humanTeamIds) {
      const team = room.teams[id];
      if (team && team.ownerPlayerId === playerId) {
        team.connected = false;
        return room;
      }
    }
    return null;
  }

  public updateTeamProfile(
    code: string,
    playerId: string,
    updates: {
      name?: string;
      tag?: string;
      logo?: TeamLogo;
      ownerName?: string;
    }
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'LOBBY') {
      throw new Error('Team profile can only be edited in the lobby.');
    }
    const team = this.requireHumanTeam(room, playerId);

    const oldName = team.name;
    const oldAutoTag = deriveTeamTag(oldName);
    let nameChanged = false;

    if (updates.name !== undefined) {
      const cleaned = updates.name.trim().slice(0, 24);
      if (cleaned.length < 1) {
        throw new Error('Team name cannot be empty.');
      }
      nameChanged = cleaned !== oldName;
      team.name = cleaned;
    }

    if (updates.tag !== undefined) {
      const cleanedTag = updates.tag
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 4);
      if (nameChanged && (cleanedTag.length === 0 || cleanedTag === oldAutoTag)) {
        team.tag = deriveTeamTag(team.name);
      } else {
        if (cleanedTag.length < 2) {
          throw new Error('Team tag must be 2 to 4 letters/numbers.');
        }
        team.tag = cleanedTag;
      }
    } else if (nameChanged) {
      team.tag = deriveTeamTag(team.name);
    }

    if (updates.ownerName !== undefined) {
      const cleanedOwner = updates.ownerName.trim().slice(0, 20);
      if (cleanedOwner.length >= 1) {
        team.ownerName = cleanedOwner;
      }
    }

    if (updates.logo !== undefined) {
      const nextLogo: TeamLogo = {
        icon: VALID_LOGO_ICONS.has(updates.logo.icon)
          ? updates.logo.icon
          : team.logo.icon,
        primaryColor: updates.logo.primaryColor || team.logo.primaryColor,
        accentColor: updates.logo.accentColor || team.logo.accentColor,
      };
      if (updates.logo.customUrl && updates.logo.customUrl.trim()) {
        nextLogo.customUrl = updates.logo.customUrl.trim().slice(0, 500);
      }
      team.logo = nextLogo;
    }

    return room;
  }

  public updateRoomSettings(
    code: string,
    playerId: string,
    updates: {
      homeLeague?: HomeLeague;
      rerollsPerPlayer?: number;
    }
  ): RoomState {
    const room = this.requireRoom(code);
    this.requireHost(room, playerId);
    if (room.phase !== 'LOBBY') {
      throw new Error('Room settings can only be changed in the lobby.');
    }

    if (updates.homeLeague !== undefined) {
      if (!HOME_LEAGUES.includes(updates.homeLeague)) {
        throw new Error('Invalid home league.');
      }
      room.settings.homeLeague = updates.homeLeague;
      for (const id of room.humanTeamIds) {
        const team = room.teams[id];
        if (team) team.region = updates.homeLeague;
      }
    }

    if (updates.rerollsPerPlayer !== undefined) {
      const val = Math.floor(Number(updates.rerollsPerPlayer));
      if (!Number.isFinite(val)) {
        throw new Error('Invalid reroll count.');
      }
      room.settings.rerollsPerPlayer = Math.max(0, Math.min(10, val));
      for (const id of room.humanTeamIds) {
        const team = room.teams[id];
        if (team) team.rerollsLeft = room.settings.rerollsPerPlayer;
      }
    }

    return room;
  }

  public startDraft(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    this.requireHost(room, playerId);
    if (room.phase !== 'LOBBY') {
      throw new Error('Draft can only be started from the lobby.');
    }
    if (room.humanTeamIds.length < 1 || room.humanTeamIds.length > 4) {
      throw new Error('Room must have between 1 and 4 players.');
    }

    // Keep only human teams and reset all season state
    const cleanTeams: Record<string, CompetitorTeam> = {};
    for (const id of room.humanTeamIds) {
      const team = room.teams[id];
      if (!team) continue;
      team.region = room.settings.homeLeague;
      team.roster = {};
      this.resetDynamicTeamState(team);
      this.recalcTeamRating(team);
      team.draftRound = 1;
      team.rerollsLeft = room.settings.rerollsPerPlayer;
      team.currentDraftOffer = null;
      team.preSpringTransfer = defaultPreSpringState();
      team.preSummerTransfer = defaultPreSummerState();
      team.mvpPoints = {};
      team.titles = [];
      cleanTeams[id] = team;
    }

    room.teams = cleanTeams;
    room.homeLeagueTeamIds = [...room.humanTeamIds];
    room.spring = null;
    room.msi = null;
    room.summer = null;
    room.worlds = null;
    room.activeMatchId = null;
    room.activeMatchRevealStep = 0;
    room.h2hRecords = [];
    room.seasonAwards = undefined;
    room.phase = 'DRAFT';

    this.addSystemMessage(
      room,
      `Worlds Draft has begun! Spin 3 historic rosters per round to build your ${room.settings.homeLeague} superteam.`
    );

    return room;
  }

  private pickValidHistoricalTeamsForDraft(
    room: RoomState,
    team: CompetitorTeam,
    count: number,
    excludeTeamIds: Set<string>
  ): HistoricalTeam[] {
    const unfilledRoles = ROLES.filter((r) => !team.roster[r]);
    const ownIgns = new Set(
      Object.values(team.roster)
        .filter((p): p is ProPlayer => Boolean(p))
        .map((p) => p.ign.toLowerCase())
    );

    const otherHumanPlayerIds = new Set<string>();
    for (const hid of room.humanTeamIds) {
      if (hid === team.id) continue;
      const other = room.teams[hid];
      if (!other) continue;
      for (const p of Object.values(other.roster)) {
        if (p) otherHumanPlayerIds.add(p.id);
      }
    }

    const isValidTeam = (ht: HistoricalTeam): boolean =>
      unfilledRoles.some((role) => !ownIgns.has(ht.players[role].ign.toLowerCase()));

    const hasUnclaimedOption = (ht: HistoricalTeam): boolean =>
      unfilledRoles.some(
        (role) =>
          !ownIgns.has(ht.players[role].ign.toLowerCase()) &&
          !otherHumanPlayerIds.has(ht.players[role].id)
      );

    const preferred = shuffle(
      HISTORICAL_TEAMS.filter(
        (ht) =>
          !excludeTeamIds.has(ht.id) &&
          isValidTeam(ht) &&
          hasUnclaimedOption(ht)
      )
    );

    const picked: HistoricalTeam[] = [];
    const pickedIds = new Set<string>();

    for (const ht of preferred) {
      if (picked.length >= count) break;
      picked.push(ht);
      pickedIds.add(ht.id);
    }

    if (picked.length < count) {
      const secondary = shuffle(
        HISTORICAL_TEAMS.filter(
          (ht) => !excludeTeamIds.has(ht.id) && !pickedIds.has(ht.id) && isValidTeam(ht)
        )
      );
      for (const ht of secondary) {
        if (picked.length >= count) break;
        picked.push(ht);
        pickedIds.add(ht.id);
      }
    }

    if (picked.length < count) {
      const fallback = shuffle(
        HISTORICAL_TEAMS.filter((ht) => !pickedIds.has(ht.id) && isValidTeam(ht))
      );
      for (const ht of fallback) {
        if (picked.length >= count) break;
        picked.push(ht);
        pickedIds.add(ht.id);
      }
    }

    return picked;
  }

  public spinDraft(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'DRAFT') {
      throw new Error('Not currently in the Draft phase.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (team.draftRound > 5) {
      throw new Error('Your 5-man roster is already complete.');
    }
    if (team.currentDraftOffer !== null) {
      throw new Error('You already have an active draft offer.');
    }

    const teams = this.pickValidHistoricalTeamsForDraft(room, team, 3, new Set());
    team.currentDraftOffer = {
      round: team.draftRound,
      teams,
      selectedTeamId: null,
    };

    return room;
  }

  public rerollDraft(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'DRAFT') {
      throw new Error('Not currently in the Draft phase.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (team.currentDraftOffer === null) {
      throw new Error('Spin a draft offer before rerolling.');
    }
    if (team.rerollsLeft <= 0) {
      throw new Error('No rerolls remaining.');
    }

    const prevIds = new Set(team.currentDraftOffer.teams.map((t) => t.id));
    team.rerollsLeft -= 1;
    const teams = this.pickValidHistoricalTeamsForDraft(room, team, 3, prevIds);
    team.currentDraftOffer = {
      round: team.draftRound,
      teams,
      selectedTeamId: null,
    };

    return room;
  }

  public selectDraftTeam(
    code: string,
    playerId: string,
    historicalTeamId: string
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'DRAFT') {
      throw new Error('Not currently in the Draft phase.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (!team.currentDraftOffer) {
      throw new Error('No active draft offer.');
    }
    const found = team.currentDraftOffer.teams.find(
      (t) => t.id === historicalTeamId
    );
    if (!found) {
      throw new Error('Selected team is not in your current offer.');
    }

    team.currentDraftOffer.selectedTeamId = historicalTeamId;
    return room;
  }

  public pickDraftPlayer(
    code: string,
    playerId: string,
    role: Role
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'DRAFT') {
      throw new Error('Not currently in the Draft phase.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (!team.currentDraftOffer || !team.currentDraftOffer.selectedTeamId) {
      throw new Error('Select a historical team first.');
    }
    if (!ROLES.includes(role)) {
      throw new Error('Invalid role.');
    }
    if (team.roster[role]) {
      throw new Error(`Your ${role} slot is already filled.`);
    }

    const selectedTeam = team.currentDraftOffer.teams.find(
      (t) => t.id === team.currentDraftOffer?.selectedTeamId
    );
    if (!selectedTeam) {
      throw new Error('Selected team not found in current offer.');
    }

    const player = selectedTeam.players[role];
    const duplicateIgn = Object.values(team.roster).some(
      (p) => p && p.ign.toLowerCase() === player.ign.toLowerCase()
    );
    if (duplicateIgn) {
      throw new Error(`${player.ign} is already on your roster!`);
    }

    team.roster[role] = player;
    this.recalcTeamRating(team);
    team.draftRound += 1;
    team.currentDraftOffer = null;

    // Check if all human teams have finished all 5 rounds
    const allDone = room.humanTeamIds.every(
      (id) => (room.teams[id]?.draftRound ?? 0) > 5
    );
    if (allDone) {
      this.finalizeDraftAndSetupPreSpring(room);
    }

    return room;
  }

  private getUsedPlayerIds(room: RoomState): Set<string> {
    const used = new Set<string>();
    for (const team of Object.values(room.teams)) {
      for (const p of Object.values(team.roster)) {
        if (p) used.add(p.id);
      }
    }
    return used;
  }

  private generateAiRoster(
    usedPlayerIds: Set<string>,
    targetOvr: number,
    preferredRegion?: Region
  ): Partial<Record<Role, ProPlayer>> {
    const roster: Partial<Record<Role, ProPlayer>> = {};
    const teamIgns = new Set<string>();

    for (const role of ROLES) {
      const pool = PLAYERS_BY_ROLE[role].filter(
        (p) => !usedPlayerIds.has(p.id) && !teamIgns.has(p.ign.toLowerCase())
      );
      const effectivePool =
        pool.length > 0
          ? pool
          : PLAYERS_BY_ROLE[role].filter(
              (p) => !teamIgns.has(p.ign.toLowerCase())
            );

      // Score candidates by closeness to targetOvr with jitter so rosters feel authentic
      const bandCandidates = effectivePool.filter(
        (p) => Math.abs(p.rating - targetOvr) <= 5
      );
      const wideCandidates =
        bandCandidates.length >= 4
          ? bandCandidates
          : effectivePool.filter((p) => Math.abs(p.rating - targetOvr) <= 9);
      const candidates =
        wideCandidates.length > 0 ? wideCandidates : effectivePool;

      // Slight preference for regional flavor (35% chance to pick matching region if available)
      let chosen: ProPlayer;
      if (preferredRegion && Math.random() < 0.35) {
        const regMatches = candidates.filter((p) => p.region === preferredRegion);
        chosen =
          regMatches.length > 0
            ? regMatches[Math.floor(Math.random() * regMatches.length)]
            : candidates[Math.floor(Math.random() * candidates.length)];
      } else {
        chosen = candidates[Math.floor(Math.random() * candidates.length)];
      }

      roster[role] = chosen;
      teamIgns.add(chosen.ign.toLowerCase());
      usedPlayerIds.add(chosen.id);
    }

    return roster;
  }

  private createAiTeam(
    org: LeagueOrgTemplate,
    usedPlayerIds: Set<string>,
    targetOvr: number,
    idPrefix: string
  ): CompetitorTeam {
    const roster = this.generateAiRoster(usedPlayerIds, targetOvr, org.region);
    const aiTeam: CompetitorTeam = {
      id: `${idPrefix}-${org.tag.toLowerCase()}-${Math.random().toString(36).slice(2, 6)}`,
      name: org.name,
      tag: org.tag,
      logo: { ...org.logo },
      region: org.region,
      isHuman: false,
      roster,
      rating: calculateTeamRating({}),
      draftRound: 6,
      rerollsLeft: 0,
      currentDraftOffer: null,
      preSpringTransfer: { status: 'DONE', targetRole: null, options: [] },
      preSummerTransfer: {
        status: 'DONE',
        mode: null,
        teamOptions: [],
        selectedTeamId: null,
        targetRole: null,
        playerOptions: [],
      },
      mvpPoints: {},
      titles: [],
      formBonus: 0,
      formNotes: [],
      cohesionBonus: 0,
      cohesionNotes: [],
      keptRosterPreSpring: undefined,
      keptRosterPreSummer: undefined,
      madeSpringPlayoffs: false,
      wonSpringRegular: false,
      wonSpringSplit: false,
      msiDeepRun: false,
      wonMsi: false,
    };
    this.recalcTeamRating(aiTeam);
    return aiTeam;
  }

  private finalizeDraftAndSetupPreSpring(room: RoomState): void {
    const homeLeague = room.settings.homeLeague;
    const neededAi = room.settings.leagueSize - room.humanTeamIds.length;
    const usedPlayerIds = this.getUsedPlayerIds(room);

    const humanNames = new Set(
      room.humanTeamIds.map((id) => room.teams[id].name.toLowerCase())
    );
    const humanTags = new Set(
      room.humanTeamIds.map((id) => room.teams[id].tag.toLowerCase())
    );

    const orgPool = REGIONAL_ORGS[homeLeague];
    const nonColliding = orgPool.filter(
      (org) =>
        !humanNames.has(org.name.toLowerCase()) &&
        !humanTags.has(org.tag.toLowerCase())
    );
    const fallbackOrgs = orgPool.filter((org) => !nonColliding.includes(org));
    const chosenOrgs = [...nonColliding, ...fallbackOrgs].slice(0, neededAi);

    // Spread AI team strengths realistically between ~79 and ~91 OVR
    const targetBands = shuffle([90, 88, 86, 85, 83, 81, 79]).slice(
      0,
      chosenOrgs.length
    );

    const aiTeamIds: string[] = [];
    for (let i = 0; i < chosenOrgs.length; i++) {
      const aiTeam = this.createAiTeam(
        chosenOrgs[i],
        usedPlayerIds,
        targetBands[i] ?? 84,
        'ai'
      );
      room.teams[aiTeam.id] = aiTeam;
      aiTeamIds.push(aiTeam.id);
    }

    room.homeLeagueTeamIds = [...room.humanTeamIds, ...aiTeamIds];

    for (const hid of room.humanTeamIds) {
      const human = room.teams[hid];
      if (human) {
        human.preSpringTransfer = defaultPreSpringState();
      }
    }

    room.phase = 'PRE_SPRING_TRANSFER';
    this.addSystemMessage(
      room,
      `Draft complete! ${homeLeague} league rosters are set. Pre-Spring Transfer Window is now open!`
    );
  }

  private buildLeagueTransferOptions(
    room: RoomState,
    humanTeam: CompetitorTeam,
    role: Role
  ): Array<{
    player: ProPlayer;
    sourceTeamId: string | null;
    sourceTeamName: string;
  }> {
    const otherRoleIgns = new Set(
      ROLES.filter((r) => r !== role)
        .map((r) => humanTeam.roster[r]?.ign.toLowerCase())
        .filter((x): x is string => Boolean(x))
    );
    const currentPlayerId = humanTeam.roster[role]?.id;

    const options: Array<{
      player: ProPlayer;
      sourceTeamId: string | null;
      sourceTeamName: string;
    }> = [];
    const chosenIds = new Set<string>();
    if (currentPlayerId) chosenIds.add(currentPlayerId);

    // Prioritize AI teams in the Home League
    const aiTeams = shuffle(
      room.homeLeagueTeamIds
        .map((id) => room.teams[id])
        .filter((t): t is CompetitorTeam => Boolean(t && !t.isHuman))
    );

    for (const ai of aiTeams) {
      if (options.length >= 5) break;
      const p = ai.roster[role];
      if (!p) continue;
      if (chosenIds.has(p.id)) continue;
      if (otherRoleIgns.has(p.ign.toLowerCase())) continue;

      chosenIds.add(p.id);
      options.push({
        player: p,
        sourceTeamId: ai.id,
        sourceTeamName: `${ai.name} (${ai.region})`,
      });
    }

    // Fill remaining slots up to 5 from unused Free Agents in PLAYERS_BY_ROLE[role]
    if (options.length < 5) {
      const usedIds = this.getUsedPlayerIds(room);
      const freeAgents = shuffle(
        PLAYERS_BY_ROLE[role].filter(
          (p) =>
            !usedIds.has(p.id) &&
            !chosenIds.has(p.id) &&
            !otherRoleIgns.has(p.ign.toLowerCase())
        )
      );

      for (const fa of freeAgents) {
        if (options.length >= 5) break;
        chosenIds.add(fa.id);
        options.push({
          player: fa,
          sourceTeamId: null,
          sourceTeamName: 'Free Agent',
        });
      }
    }

    // Shuffle options so order doesn't spoil hidden OVR ratings
    return shuffle(options);
  }

  public preSpringSelectRole(
    code: string,
    playerId: string,
    role: Role
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'PRE_SPRING_TRANSFER') {
      throw new Error('Not currently in the Pre-Spring Transfer Window.');
    }
    if (!ROLES.includes(role)) {
      throw new Error('Invalid role.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (team.preSpringTransfer.status !== 'CHOOSE_ROLE') {
      throw new Error('Role has already been selected for this transfer window.');
    }

    const options = this.buildLeagueTransferOptions(room, team, role);
    team.preSpringTransfer = {
      status: 'CHOOSE_PLAYER',
      targetRole: role,
      options,
    };

    return room;
  }

  public preSpringConfirmSwap(
    code: string,
    playerId: string,
    chosenPlayerId: string | null
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'PRE_SPRING_TRANSFER') {
      throw new Error('Not currently in the Pre-Spring Transfer Window.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (team.preSpringTransfer.status === 'DONE') {
      return room;
    }

    if (chosenPlayerId === null) {
      team.keptRosterPreSpring = true;
      this.recomputeCohesion(team);
      team.preSpringTransfer = {
        ...team.preSpringTransfer,
        status: 'DONE',
      };
      this.addSystemMessage(room, `${team.name} kept their drafted roster.`);
    } else {
      if (
        team.preSpringTransfer.status !== 'CHOOSE_PLAYER' ||
        !team.preSpringTransfer.targetRole
      ) {
        throw new Error('Select a role first.');
      }

      const targetRole = team.preSpringTransfer.targetRole;
      const option = team.preSpringTransfer.options.find(
        (o) => o.player.id === chosenPlayerId
      );
      if (!option) {
        throw new Error('Chosen player is not in your transfer options.');
      }

      const swappedOut = team.roster[targetRole];
      const swappedIn = option.player;
      team.roster[targetRole] = swappedIn;
      team.keptRosterPreSpring = false;
      this.recomputeCohesion(team);

      if (option.sourceTeamId) {
        const sourceTeam = room.teams[option.sourceTeamId];
        if (
          sourceTeam &&
          !sourceTeam.isHuman &&
          swappedOut &&
          sourceTeam.roster[targetRole]?.id === swappedIn.id
        ) {
          sourceTeam.roster[targetRole] = swappedOut;
          this.recalcTeamRating(sourceTeam);
        }
      }

      team.preSpringTransfer = {
        ...team.preSpringTransfer,
        status: 'DONE',
        swappedIn,
        swappedOut,
      };

      this.addSystemMessage(
        room,
        `${team.name} acquired ${swappedIn.ign} '${String(swappedIn.year).slice(-2)} (${swappedIn.rating}) from ${option.sourceTeamName}!`
      );
    }

    const allDone = room.humanTeamIds.every(
      (id) => room.teams[id]?.preSpringTransfer.status === 'DONE'
    );
    if (allDone) {
      room.spring = createSplitState('SPRING', room.homeLeagueTeamIds, room.teams);
      room.phase = 'SPRING_REGULAR';
      this.addSystemMessage(
        room,
        `${room.settings.homeLeague} Spring Split is live! 7 rounds of regular season action.`
      );
    }

    return room;
  }

  private checkPreSummerAllDone(room: RoomState): void {
    const allDone = room.humanTeamIds.every(
      (id) => room.teams[id]?.preSummerTransfer.status === 'DONE'
    );
    if (allDone) {
      // Fresh split: reset temporary form bonus for all home league teams
      for (const teamId of room.homeLeagueTeamIds) {
        const t = room.teams[teamId];
        if (!t) continue;
        t.formBonus = 0;
        t.formNotes = [];
        this.recalcTeamRating(t);
      }

      room.summer = createSplitState('SUMMER', room.homeLeagueTeamIds, room.teams);
      room.phase = 'SUMMER_REGULAR';
      this.addSystemMessage(
        room,
        `${room.settings.homeLeague} Summer Split is live! Top 4 qualify for Worlds!`
      );
    }
  }

  public preSummerChooseMode(
    code: string,
    playerId: string,
    mode: 'WORLDS_SPIN' | 'LEAGUE_POACH' | 'SKIP'
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'PRE_SUMMER_TRANSFER') {
      throw new Error('Not currently in the Pre-Summer Transfer Window.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (team.preSummerTransfer.status !== 'CHOOSE_MODE') {
      throw new Error('Transfer mode has already been selected.');
    }

    if (mode === 'SKIP') {
      team.keptRosterPreSummer = true;
      this.recomputeCohesion(team);
      team.preSummerTransfer = {
        ...defaultPreSummerState(),
        status: 'DONE',
      };
      this.addSystemMessage(room, `${team.name} skipped the Pre-Summer transfer window.`);
      this.checkPreSummerAllDone(room);
      return room;
    }

    if (mode === 'WORLDS_SPIN') {
      // Spin 5 distinct random HistoricalTeams (5 options instead of 3!)
      const valid = shuffle(
        HISTORICAL_TEAMS.filter((ht) =>
          ROLES.some((role) => {
            const p = ht.players[role];
            const otherIgns = ROLES.filter((r) => r !== role)
              .map((r) => team.roster[r]?.ign.toLowerCase())
              .filter(Boolean);
            return (
              p.id !== team.roster[role]?.id &&
              !otherIgns.includes(p.ign.toLowerCase())
            );
          })
        )
      ).slice(0, 5);

      team.preSummerTransfer = {
        status: 'SPIN_TEAMS',
        mode: 'WORLDS_SPIN',
        teamOptions: valid,
        selectedTeamId: null,
        targetRole: null,
        playerOptions: [],
      };
      return room;
    }

    if (mode === 'LEAGUE_POACH') {
      team.preSummerTransfer = {
        status: 'CHOOSE_ROLE_FOR_LEAGUE',
        mode: 'LEAGUE_POACH',
        teamOptions: [],
        selectedTeamId: null,
        targetRole: null,
        playerOptions: [],
      };
      return room;
    }

    throw new Error('Invalid transfer mode.');
  }

  public preSummerSelectTeam(
    code: string,
    playerId: string,
    historicalTeamId: string
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'PRE_SUMMER_TRANSFER') {
      throw new Error('Not currently in the Pre-Summer Transfer Window.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (
      team.preSummerTransfer.status !== 'SPIN_TEAMS' ||
      team.preSummerTransfer.mode !== 'WORLDS_SPIN'
    ) {
      throw new Error('Not in Worlds Spin selection step.');
    }

    const found = team.preSummerTransfer.teamOptions.find(
      (t) => t.id === historicalTeamId
    );
    if (!found) {
      throw new Error('Selected team is not in your 5 spun teams.');
    }

    team.preSummerTransfer.selectedTeamId = historicalTeamId;
    return room;
  }

  public preSummerPickTeamPlayer(
    code: string,
    playerId: string,
    role: Role
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'PRE_SUMMER_TRANSFER') {
      throw new Error('Not currently in the Pre-Summer Transfer Window.');
    }
    if (!ROLES.includes(role)) {
      throw new Error('Invalid role.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (
      team.preSummerTransfer.status !== 'SPIN_TEAMS' ||
      !team.preSummerTransfer.selectedTeamId
    ) {
      throw new Error('Select a Worlds team first.');
    }

    const selectedTeam = team.preSummerTransfer.teamOptions.find(
      (t) => t.id === team.preSummerTransfer.selectedTeamId
    );
    if (!selectedTeam) {
      throw new Error('Selected team not found.');
    }

    const incoming = selectedTeam.players[role];
    const duplicateInOtherRole = ROLES.filter((r) => r !== role).some(
      (r) => team.roster[r]?.ign.toLowerCase() === incoming.ign.toLowerCase()
    );
    if (duplicateInOtherRole) {
      throw new Error(`${incoming.ign} is already playing another role on your roster!`);
    }

    const swappedOut = team.roster[role];
    team.roster[role] = incoming;
    team.keptRosterPreSummer = false;
    this.recomputeCohesion(team);

    team.preSummerTransfer = {
      ...team.preSummerTransfer,
      status: 'DONE',
      targetRole: role,
      swappedIn: incoming,
      swappedOut,
    };

    this.addSystemMessage(
      room,
      `${team.name} signed ${incoming.ign} '${String(incoming.year).slice(-2)} (${incoming.rating}) via Worlds Spin!`
    );

    this.checkPreSummerAllDone(room);
    return room;
  }

  public preSummerSelectLeagueRole(
    code: string,
    playerId: string,
    role: Role
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'PRE_SUMMER_TRANSFER') {
      throw new Error('Not currently in the Pre-Summer Transfer Window.');
    }
    if (!ROLES.includes(role)) {
      throw new Error('Invalid role.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (
      team.preSummerTransfer.status !== 'CHOOSE_ROLE_FOR_LEAGUE' ||
      team.preSummerTransfer.mode !== 'LEAGUE_POACH'
    ) {
      throw new Error('Not in League Poach role selection step.');
    }

    const playerOptions = this.buildLeagueTransferOptions(room, team, role);
    team.preSummerTransfer = {
      ...team.preSummerTransfer,
      status: 'CHOOSE_PLAYER',
      targetRole: role,
      playerOptions,
    };

    return room;
  }

  public preSummerConfirmLeagueSwap(
    code: string,
    playerId: string,
    chosenPlayerId: string | null
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'PRE_SUMMER_TRANSFER') {
      throw new Error('Not currently in the Pre-Summer Transfer Window.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (team.preSummerTransfer.status === 'DONE') {
      return room;
    }

    if (chosenPlayerId === null) {
      team.keptRosterPreSummer = true;
      this.recomputeCohesion(team);
      team.preSummerTransfer = {
        ...team.preSummerTransfer,
        status: 'DONE',
      };
      this.addSystemMessage(room, `${team.name} kept their current roster for Summer.`);
    } else {
      if (
        team.preSummerTransfer.status !== 'CHOOSE_PLAYER' ||
        !team.preSummerTransfer.targetRole
      ) {
        throw new Error('Choose a role first.');
      }

      const targetRole = team.preSummerTransfer.targetRole;
      const option = team.preSummerTransfer.playerOptions.find(
        (o) => o.player.id === chosenPlayerId
      );
      if (!option) {
        throw new Error('Chosen player is not in your transfer options.');
      }

      const swappedOut = team.roster[targetRole];
      const swappedIn = option.player;
      team.roster[targetRole] = swappedIn;
      team.keptRosterPreSummer = false;
      this.recomputeCohesion(team);

      if (option.sourceTeamId) {
        const sourceTeam = room.teams[option.sourceTeamId];
        if (
          sourceTeam &&
          !sourceTeam.isHuman &&
          swappedOut &&
          sourceTeam.roster[targetRole]?.id === swappedIn.id
        ) {
          sourceTeam.roster[targetRole] = swappedOut;
          this.recalcTeamRating(sourceTeam);
        }
      }

      team.preSummerTransfer = {
        ...team.preSummerTransfer,
        status: 'DONE',
        swappedIn,
        swappedOut,
      };

      this.addSystemMessage(
        room,
        `${team.name} poached ${swappedIn.ign} '${String(swappedIn.year).slice(-2)} (${swappedIn.rating}) from ${option.sourceTeamName}!`
      );
    }

    this.checkPreSummerAllDone(room);
    return room;
  }

  private recordMvpAndH2H(room: RoomState, match: MatchSeries): void {
    // Award MVP points from each simulated game + series MVP
    for (const game of match.games) {
      const mvpTeam = room.teams[game.mvpTeamId];
      if (mvpTeam) {
        mvpTeam.mvpPoints[game.mvpPlayerId] =
          (mvpTeam.mvpPoints[game.mvpPlayerId] ?? 0) + 1;
      }
    }

    if (match.mvpPlayer) {
      const mvpTeam = room.teams[match.mvpPlayer.teamId];
      if (mvpTeam) {
        const bonus =
          match.bestOf === 5
            ? match.label.toLowerCase().includes('final') &&
              !match.label.toLowerCase().includes('semi') &&
              !match.label.toLowerCase().includes('quarter')
              ? 3
              : 2
            : 1;
        mvpTeam.mvpPoints[match.mvpPlayer.id] =
          (mvpTeam.mvpPoints[match.mvpPlayer.id] ?? 0) + bonus;
      }
    }

    // Track Human-vs-Human H2H records
    const teamA = room.teams[match.teamAId];
    const teamB = room.teams[match.teamBId];
    if (teamA?.isHuman && teamB?.isHuman && match.winnerId) {
      const [firstId, secondId] = [teamA.id, teamB.id].sort();
      let rec = room.h2hRecords.find(
        (r) => r.teamAId === firstId && r.teamBId === secondId
      );
      if (!rec) {
        rec = {
          teamAId: firstId,
          teamBId: secondId,
          seriesWinsA: 0,
          seriesWinsB: 0,
          gameWinsA: 0,
          gameWinsB: 0,
        };
        room.h2hRecords.push(rec);
      }

      const firstIsMatchA = firstId === match.teamAId;
      const gamesFirst = firstIsMatchA ? match.scoreA : match.scoreB;
      const gamesSecond = firstIsMatchA ? match.scoreB : match.scoreA;

      rec.gameWinsA += gamesFirst;
      rec.gameWinsB += gamesSecond;
      if (match.winnerId === firstId) {
        rec.seriesWinsA += 1;
      } else {
        rec.seriesWinsB += 1;
      }
    }
  }

  private isHumanVsHuman(room: RoomState, match: MatchSeries): boolean {
    const a = room.teams[match.teamAId];
    const b = room.teams[match.teamBId];
    return Boolean(a?.isHuman && b?.isHuman);
  }

  private findAndApplyCompletedMatch(
    room: RoomState,
    matchId: string
  ): { match: MatchSeries; wasAlreadyCompleted: boolean } {
    // 1. Spring Regular / Playoffs
    if (room.spring) {
      const sp = room.spring;
      for (let r = 0; r < sp.schedule.length; r++) {
        const idx = sp.schedule[r].findIndex((m) => m.id === matchId);
        if (idx !== -1) {
          const current = sp.schedule[r][idx];
          if (current.status === 'COMPLETED') {
            return { match: current, wasAlreadyCompleted: true };
          }
          const completed = simulateMatchSeries(
            current,
            room.teams[current.teamAId],
            room.teams[current.teamBId]
          );
          sp.schedule[r][idx] = completed;
          sp.standings = applyMatchToStandings(sp.standings, completed, room.teams);
          this.recordMvpAndH2H(room, completed);
          this.syncSplitCurrentRound(sp);
          return { match: completed, wasAlreadyCompleted: false };
        }
      }

      const playoffRes = this.tryCompletePlayoffMatch(room, sp, matchId);
      if (playoffRes) return playoffRes;
    }

    // 2. MSI
    if (room.msi) {
      const msiRes = this.tryCompleteMsiMatch(room, room.msi, matchId);
      if (msiRes) return msiRes;
    }

    // 3. Summer Regular / Playoffs
    if (room.summer) {
      const su = room.summer;
      for (let r = 0; r < su.schedule.length; r++) {
        const idx = su.schedule[r].findIndex((m) => m.id === matchId);
        if (idx !== -1) {
          const current = su.schedule[r][idx];
          if (current.status === 'COMPLETED') {
            return { match: current, wasAlreadyCompleted: true };
          }
          const completed = simulateMatchSeries(
            current,
            room.teams[current.teamAId],
            room.teams[current.teamBId]
          );
          su.schedule[r][idx] = completed;
          su.standings = applyMatchToStandings(su.standings, completed, room.teams);
          this.recordMvpAndH2H(room, completed);
          this.syncSplitCurrentRound(su);
          return { match: completed, wasAlreadyCompleted: false };
        }
      }

      const playoffRes = this.tryCompletePlayoffMatch(room, su, matchId);
      if (playoffRes) return playoffRes;
    }

    // 4. Worlds Groups & Knockout
    if (room.worlds) {
      const w = room.worlds;
      for (const group of w.groups) {
        const idx = group.matches.findIndex((m) => m.id === matchId);
        if (idx !== -1) {
          const current = group.matches[idx];
          if (current.status === 'COMPLETED') {
            return { match: current, wasAlreadyCompleted: true };
          }
          const completed = simulateMatchSeries(
            current,
            room.teams[current.teamAId],
            room.teams[current.teamBId]
          );
          group.matches[idx] = completed;
          group.standings = applyMatchToStandings(
            group.standings,
            completed,
            room.teams
          );
          if (group.matches.every((m) => m.status === 'COMPLETED')) {
            group.advancingIds = group.standings.slice(0, 2).map((s) => s.teamId);
          }
          this.recordMvpAndH2H(room, completed);
          this.syncWorldsGroupRound(w);
          return { match: completed, wasAlreadyCompleted: false };
        }
      }

      const koRes = this.tryCompleteWorldsKnockoutMatch(room, w, matchId);
      if (koRes) return koRes;
    }

    throw new Error(`Match "${matchId}" not found.`);
  }

  private syncSplitCurrentRound(split: SplitState): void {
    for (let r = 0; r < split.schedule.length; r++) {
      if (split.schedule[r].some((m) => m.status !== 'COMPLETED')) {
        split.currentRound = r + 1;
        return;
      }
    }
    split.currentRound = split.totalRounds;
  }

  private syncWorldsGroupRound(worlds: WorldsState): void {
    for (let r = 0; r < 3; r++) {
      const hasPending = worlds.groups.some((g) =>
        g.matches.some((m) => m.roundIndex === r && m.status !== 'COMPLETED')
      );
      if (hasPending) {
        worlds.currentGroupRound = r + 1;
        return;
      }
    }
    worlds.currentGroupRound = 3;
  }

  private tryCompletePlayoffMatch(
    room: RoomState,
    split: SplitState,
    matchId: string
  ): { match: MatchSeries; wasAlreadyCompleted: boolean } | null {
    const p = split.playoffs;
    const isSpring = split.name === 'SPRING';
    const stage = isSpring ? 'SPRING_PLAYOFFS' : 'SUMMER_PLAYOFFS';
    const prefix = isSpring ? 'spring' : 'summer';

    if (p.semifinal1?.id === matchId) {
      if (p.semifinal1.status === 'COMPLETED') {
        return { match: p.semifinal1, wasAlreadyCompleted: true };
      }
      p.semifinal1 = simulateMatchSeries(
        p.semifinal1,
        room.teams[p.semifinal1.teamAId],
        room.teams[p.semifinal1.teamBId]
      );
      this.recordMvpAndH2H(room, p.semifinal1);
      this.maybeCreateSplitFinals(room, split, stage, prefix);
      return { match: p.semifinal1, wasAlreadyCompleted: false };
    }

    if (p.semifinal2?.id === matchId) {
      if (p.semifinal2.status === 'COMPLETED') {
        return { match: p.semifinal2, wasAlreadyCompleted: true };
      }
      p.semifinal2 = simulateMatchSeries(
        p.semifinal2,
        room.teams[p.semifinal2.teamAId],
        room.teams[p.semifinal2.teamBId]
      );
      this.recordMvpAndH2H(room, p.semifinal2);
      this.maybeCreateSplitFinals(room, split, stage, prefix);
      return { match: p.semifinal2, wasAlreadyCompleted: false };
    }

    if (p.finals?.id === matchId) {
      if (p.finals.status === 'COMPLETED') {
        return { match: p.finals, wasAlreadyCompleted: true };
      }
      p.finals = simulateMatchSeries(
        p.finals,
        room.teams[p.finals.teamAId],
        room.teams[p.finals.teamBId]
      );
      this.recordMvpAndH2H(room, p.finals);

      const champId = p.finals.winnerId!;
      const runnerId =
        champId === p.finals.teamAId ? p.finals.teamBId : p.finals.teamAId;
      p.championId = champId;
      p.runnerUpId = runnerId;

      const title = `${room.settings.homeLeague} ${
        isSpring ? 'Spring' : 'Summer'
      } Champion`;
      const champTeam = room.teams[champId];
      if (champTeam && !champTeam.titles.includes(title)) {
        champTeam.titles.push(title);
      }

      if (isSpring) {
        p.qualifiedIds = [champId, runnerId];
        if (champTeam) {
          champTeam.wonSpringSplit = true;
          this.recomputeCohesion(champTeam);
        }
        this.refreshPendingMatchesAndStandings(room);
      } else {
        const playoffFour = new Set<string>([champId, runnerId]);
        if (p.semifinal1) {
          playoffFour.add(p.semifinal1.teamAId);
          playoffFour.add(p.semifinal1.teamBId);
        }
        if (p.semifinal2) {
          playoffFour.add(p.semifinal2.teamAId);
          playoffFour.add(p.semifinal2.teamBId);
        }
        p.qualifiedIds = Array.from(playoffFour);
      }

      this.addSystemMessage(
        room,
        `${champTeam.name} wins the ${room.settings.homeLeague} ${
          isSpring ? 'Spring' : 'Summer'
        } Championship (${p.finals.scoreA}-${p.finals.scoreB})!`
      );

      return { match: p.finals, wasAlreadyCompleted: false };
    }

    return null;
  }

  private maybeCreateSplitFinals(
    room: RoomState,
    split: SplitState,
    stage: 'SPRING_PLAYOFFS' | 'SUMMER_PLAYOFFS',
    prefix: string
  ): void {
    const p = split.playoffs;
    if (
      !p.finals &&
      p.semifinal1?.status === 'COMPLETED' &&
      p.semifinal2?.status === 'COMPLETED' &&
      p.semifinal1.winnerId &&
      p.semifinal2.winnerId
    ) {
      p.finals = createPendingMatch({
        id: `${prefix}-finals`,
        stage,
        label: 'Grand Finals',
        roundIndex: 1,
        bestOf: 5,
        teamA: room.teams[p.semifinal1.winnerId],
        teamB: room.teams[p.semifinal2.winnerId],
      });
    }
  }

  private tryCompleteMsiMatch(
    room: RoomState,
    msi: MsiState,
    matchId: string
  ): { match: MatchSeries; wasAlreadyCompleted: boolean } | null {
    const qfIdx = msi.quarterfinals.findIndex((m) => m.id === matchId);
    if (qfIdx !== -1) {
      const current = msi.quarterfinals[qfIdx];
      if (current.status === 'COMPLETED') {
        return { match: current, wasAlreadyCompleted: true };
      }
      const completed = simulateMatchSeries(
        current,
        room.teams[current.teamAId],
        room.teams[current.teamBId]
      );
      msi.quarterfinals[qfIdx] = completed;
      this.recordMvpAndH2H(room, completed);

      if (
        msi.semifinals.length === 0 &&
        msi.quarterfinals.every((m) => m.status === 'COMPLETED' && m.winnerId)
      ) {
        msi.semifinals = [
          createPendingMatch({
            id: 'msi-sf-1',
            stage: 'MSI',
            label: 'MSI Semifinal 1',
            roundIndex: 1,
            bestOf: 5,
            teamA: room.teams[msi.quarterfinals[0].winnerId!],
            teamB: room.teams[msi.quarterfinals[1].winnerId!],
          }),
          createPendingMatch({
            id: 'msi-sf-2',
            stage: 'MSI',
            label: 'MSI Semifinal 2',
            roundIndex: 1,
            bestOf: 5,
            teamA: room.teams[msi.quarterfinals[2].winnerId!],
            teamB: room.teams[msi.quarterfinals[3].winnerId!],
          }),
        ];
      }
      return { match: completed, wasAlreadyCompleted: false };
    }

    const sfIdx = msi.semifinals.findIndex((m) => m.id === matchId);
    if (sfIdx !== -1) {
      const current = msi.semifinals[sfIdx];
      if (current.status === 'COMPLETED') {
        return { match: current, wasAlreadyCompleted: true };
      }
      const completed = simulateMatchSeries(
        current,
        room.teams[current.teamAId],
        room.teams[current.teamBId]
      );
      msi.semifinals[sfIdx] = completed;
      this.recordMvpAndH2H(room, completed);

      // Semifinalists / finalists earn MSI deep run cohesion
      const sfTeamA = room.teams[completed.teamAId];
      const sfTeamB = room.teams[completed.teamBId];
      if (sfTeamA) {
        sfTeamA.msiDeepRun = true;
        this.recomputeCohesion(sfTeamA);
      }
      if (sfTeamB) {
        sfTeamB.msiDeepRun = true;
        this.recomputeCohesion(sfTeamB);
      }

      if (
        !msi.finals &&
        msi.semifinals.length === 2 &&
        msi.semifinals.every((m) => m.status === 'COMPLETED' && m.winnerId)
      ) {
        msi.finals = createPendingMatch({
          id: 'msi-finals',
          stage: 'MSI',
          label: 'MSI Grand Finals',
          roundIndex: 2,
          bestOf: 5,
          teamA: room.teams[msi.semifinals[0].winnerId!],
          teamB: room.teams[msi.semifinals[1].winnerId!],
        });
      }
      this.refreshPendingMatchesAndStandings(room);
      return { match: completed, wasAlreadyCompleted: false };
    }

    if (msi.finals?.id === matchId) {
      if (msi.finals.status === 'COMPLETED') {
        return { match: msi.finals, wasAlreadyCompleted: true };
      }
      msi.finals = simulateMatchSeries(
        msi.finals,
        room.teams[msi.finals.teamAId],
        room.teams[msi.finals.teamBId]
      );
      this.recordMvpAndH2H(room, msi.finals);

      const champId = msi.finals.winnerId!;
      const runnerId =
        champId === msi.finals.teamAId ? msi.finals.teamBId : msi.finals.teamAId;
      msi.championId = champId;
      msi.runnerUpId = runnerId;

      const champTeam = room.teams[champId];
      if (champTeam && !champTeam.titles.includes('MSI Champion')) {
        champTeam.titles.push('MSI Champion');
      }
      if (champTeam) {
        champTeam.msiDeepRun = true;
        champTeam.wonMsi = true;
        this.recomputeCohesion(champTeam);
      }
      const runnerTeam = room.teams[runnerId];
      if (runnerTeam) {
        runnerTeam.msiDeepRun = true;
        this.recomputeCohesion(runnerTeam);
      }
      this.refreshPendingMatchesAndStandings(room);

      this.addSystemMessage(
        room,
        `${champTeam.name} lifts the MSI Trophy (${msi.finals.scoreA}-${msi.finals.scoreB})!`
      );
      return { match: msi.finals, wasAlreadyCompleted: false };
    }

    return null;
  }

  private tryCompleteWorldsKnockoutMatch(
    room: RoomState,
    worlds: WorldsState,
    matchId: string
  ): { match: MatchSeries; wasAlreadyCompleted: boolean } | null {
    const qfIdx = worlds.quarterfinals.findIndex((m) => m.id === matchId);
    if (qfIdx !== -1) {
      const current = worlds.quarterfinals[qfIdx];
      if (current.status === 'COMPLETED') {
        return { match: current, wasAlreadyCompleted: true };
      }
      const completed = simulateMatchSeries(
        current,
        room.teams[current.teamAId],
        room.teams[current.teamBId]
      );
      worlds.quarterfinals[qfIdx] = completed;
      this.recordMvpAndH2H(room, completed);
      this.applyWorldsKnockoutForm(room, completed);

      if (
        worlds.semifinals.length === 0 &&
        worlds.quarterfinals.every((m) => m.status === 'COMPLETED' && m.winnerId)
      ) {
        worlds.semifinals = [
          createPendingMatch({
            id: 'worlds-sf-1',
            stage: 'WORLDS_KNOCKOUT',
            label: 'Worlds Semifinal 1',
            roundIndex: 1,
            bestOf: 5,
            teamA: room.teams[worlds.quarterfinals[0].winnerId!],
            teamB: room.teams[worlds.quarterfinals[1].winnerId!],
          }),
          createPendingMatch({
            id: 'worlds-sf-2',
            stage: 'WORLDS_KNOCKOUT',
            label: 'Worlds Semifinal 2',
            roundIndex: 1,
            bestOf: 5,
            teamA: room.teams[worlds.quarterfinals[2].winnerId!],
            teamB: room.teams[worlds.quarterfinals[3].winnerId!],
          }),
        ];
      }
      this.refreshPendingMatchesAndStandings(room);
      return { match: completed, wasAlreadyCompleted: false };
    }

    const sfIdx = worlds.semifinals.findIndex((m) => m.id === matchId);
    if (sfIdx !== -1) {
      const current = worlds.semifinals[sfIdx];
      if (current.status === 'COMPLETED') {
        return { match: current, wasAlreadyCompleted: true };
      }
      const completed = simulateMatchSeries(
        current,
        room.teams[current.teamAId],
        room.teams[current.teamBId]
      );
      worlds.semifinals[sfIdx] = completed;
      this.recordMvpAndH2H(room, completed);
      this.applyWorldsKnockoutForm(room, completed);

      if (
        !worlds.finals &&
        worlds.semifinals.length === 2 &&
        worlds.semifinals.every((m) => m.status === 'COMPLETED' && m.winnerId)
      ) {
        worlds.finals = createPendingMatch({
          id: 'worlds-finals',
          stage: 'WORLDS_KNOCKOUT',
          label: 'Worlds Grand Finals',
          roundIndex: 2,
          bestOf: 5,
          teamA: room.teams[worlds.semifinals[0].winnerId!],
          teamB: room.teams[worlds.semifinals[1].winnerId!],
        });
      }
      this.refreshPendingMatchesAndStandings(room);
      return { match: completed, wasAlreadyCompleted: false };
    }

    if (worlds.finals?.id === matchId) {
      if (worlds.finals.status === 'COMPLETED') {
        return { match: worlds.finals, wasAlreadyCompleted: true };
      }
      worlds.finals = simulateMatchSeries(
        worlds.finals,
        room.teams[worlds.finals.teamAId],
        room.teams[worlds.finals.teamBId]
      );
      this.recordMvpAndH2H(room, worlds.finals);
      this.applyWorldsKnockoutForm(room, worlds.finals);

      const champId = worlds.finals.winnerId!;
      const runnerId =
        champId === worlds.finals.teamAId
          ? worlds.finals.teamBId
          : worlds.finals.teamAId;
      worlds.championId = champId;
      worlds.runnerUpId = runnerId;

      const champTeam = room.teams[champId];
      if (champTeam && !champTeam.titles.includes('Worlds Champion')) {
        champTeam.titles.push('Worlds Champion');
      }

      worlds.worldsMvp = this.computeWorldsMvp(room, worlds);

      this.addSystemMessage(
        room,
        `${champTeam.name} ARE YOUR WORLD CHAMPIONS (${worlds.finals.scoreA}-${worlds.finals.scoreB})!`
      );
      return { match: worlds.finals, wasAlreadyCompleted: false };
    }

    return null;
  }

  private computeWorldsMvp(
    room: RoomState,
    worlds: WorldsState
  ): WorldsState['worldsMvp'] {
    const scoreByKey = new Map<
      string,
      { playerId: string; teamId: string; points: number }
    >();

    const addPoints = (teamId: string, playerId: string, pts: number) => {
      const key = `${teamId}::${playerId}`;
      const existing = scoreByKey.get(key);
      if (existing) {
        existing.points += pts;
      } else {
        scoreByKey.set(key, { playerId, teamId, points: pts });
      }
    };

    const allWorldsMatches: MatchSeries[] = [
      ...worlds.groups.flatMap((g) => g.matches),
      ...worlds.quarterfinals,
      ...worlds.semifinals,
      ...(worlds.finals ? [worlds.finals] : []),
    ];

    for (const m of allWorldsMatches) {
      if (m.status !== 'COMPLETED') continue;
      for (const g of m.games) {
        addPoints(g.mvpTeamId, g.mvpPlayerId, 1);
      }
      if (m.mvpPlayer) {
        const isFinals = m.id === 'worlds-finals';
        addPoints(
          m.mvpPlayer.teamId,
          m.mvpPlayer.id,
          isFinals ? 4 : m.bestOf === 5 ? 2 : 1
        );
      }
    }

    // Worlds Finals MVP always comes from the World Champion's Grand Finals MVP
    if (worlds.finals?.status === 'COMPLETED' && worlds.finals.mvpPlayer) {
      const fMvp = worlds.finals.mvpPlayer;
      const champTeam = room.teams[fMvp.teamId];
      const champPlayer = champTeam
        ? Object.values(champTeam.roster).find((p) => p && p.id === fMvp.id)
        : undefined;
      if (champTeam && champPlayer) {
        const key = `${champTeam.id}::${champPlayer.id}`;
        const pts = scoreByKey.get(key)?.points ?? 4;
        return {
          player: champPlayer,
          teamId: champTeam.id,
          teamName: champTeam.name,
          points: pts,
        };
      }
    }

    // Fallback: prefer champion team players if tied or close
    let bestEntry:
      | { player: ProPlayer; teamId: string; teamName: string; points: number }
      | undefined;

    for (const entry of scoreByKey.values()) {
      const team = room.teams[entry.teamId];
      if (!team) continue;
      const player = Object.values(team.roster).find(
        (p) => p && p.id === entry.playerId
      );
      if (!player) continue;

      if (
        !bestEntry ||
        entry.points > bestEntry.points ||
        (entry.points === bestEntry.points &&
          entry.teamId === worlds.championId &&
          bestEntry.teamId !== worlds.championId) ||
        (entry.points === bestEntry.points &&
          player.rating > bestEntry.player.rating)
      ) {
        bestEntry = {
          player,
          teamId: team.id,
          teamName: team.name,
          points: entry.points,
        };
      }
    }

    return bestEntry;
  }

  public playMatch(
    code: string,
    playerId: string,
    matchId: string,
    watchLive: boolean
  ): RoomState {
    const room = this.requireRoom(code);
    this.requireHumanTeam(room, playerId);

    const { match } = this.findAndApplyCompletedMatch(room, matchId);

    if (watchLive) {
      room.activeMatchId = match.id;
      room.activeMatchRevealStep = 0;
    }

    return room;
  }

  private getPendingMatchesForCurrentRound(room: RoomState): MatchSeries[] {
    switch (room.phase) {
      case 'SPRING_REGULAR': {
        const sp = room.spring;
        if (!sp) return [];
        const roundMatches = sp.schedule[sp.currentRound - 1] ?? [];
        const pending = roundMatches.filter((m) => m.status !== 'COMPLETED');
        if (pending.length > 0) return pending;
        // Look for next round with pending matches
        for (const rd of sp.schedule) {
          const p = rd.filter((m) => m.status !== 'COMPLETED');
          if (p.length > 0) return p;
        }
        return [];
      }
      case 'SPRING_PLAYOFFS': {
        const p = room.spring?.playoffs;
        if (!p) return [];
        const semis = [p.semifinal1, p.semifinal2].filter(
          (m): m is MatchSeries => Boolean(m && m.status !== 'COMPLETED')
        );
        if (semis.length > 0) return semis;
        return p.finals && p.finals.status !== 'COMPLETED' ? [p.finals] : [];
      }
      case 'MSI': {
        const msi = room.msi;
        if (!msi) return [];
        const qfs = msi.quarterfinals.filter((m) => m.status !== 'COMPLETED');
        if (qfs.length > 0) return qfs;
        const sfs = msi.semifinals.filter((m) => m.status !== 'COMPLETED');
        if (sfs.length > 0) return sfs;
        return msi.finals && msi.finals.status !== 'COMPLETED' ? [msi.finals] : [];
      }
      case 'SUMMER_REGULAR': {
        const su = room.summer;
        if (!su) return [];
        const roundMatches = su.schedule[su.currentRound - 1] ?? [];
        const pending = roundMatches.filter((m) => m.status !== 'COMPLETED');
        if (pending.length > 0) return pending;
        for (const rd of su.schedule) {
          const p = rd.filter((m) => m.status !== 'COMPLETED');
          if (p.length > 0) return p;
        }
        return [];
      }
      case 'SUMMER_PLAYOFFS': {
        const p = room.summer?.playoffs;
        if (!p) return [];
        const semis = [p.semifinal1, p.semifinal2].filter(
          (m): m is MatchSeries => Boolean(m && m.status !== 'COMPLETED')
        );
        if (semis.length > 0) return semis;
        return p.finals && p.finals.status !== 'COMPLETED' ? [p.finals] : [];
      }
      case 'WORLDS_GROUPS': {
        const w = room.worlds;
        if (!w) return [];
        const targetRound = w.currentGroupRound - 1;
        const pending = w.groups.flatMap((g) =>
          g.matches.filter(
            (m) => m.roundIndex === targetRound && m.status !== 'COMPLETED'
          )
        );
        if (pending.length > 0) return pending;
        return w.groups.flatMap((g) =>
          g.matches.filter((m) => m.status !== 'COMPLETED')
        );
      }
      case 'WORLDS_KNOCKOUT': {
        const w = room.worlds;
        if (!w) return [];
        const qfs = w.quarterfinals.filter((m) => m.status !== 'COMPLETED');
        if (qfs.length > 0) return qfs;
        const sfs = w.semifinals.filter((m) => m.status !== 'COMPLETED');
        if (sfs.length > 0) return sfs;
        return w.finals && w.finals.status !== 'COMPLETED' ? [w.finals] : [];
      }
      default:
        return [];
    }
  }

  public simCurrentRound(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    this.requireHumanTeam(room, playerId);

    if (room.phase === 'WORLDS_KNOCKOUT') {
      throw new Error(
        'Worlds Knockout matches must be played one by one so you never accidentally skip the bracket.'
      );
    }

    const pending = this.getPendingMatchesForCurrentRound(room);
    let h2hMatchId: string | null = null;

    for (const m of pending) {
      const { match } = this.findAndApplyCompletedMatch(room, m.id);
      if (!h2hMatchId && this.isHumanVsHuman(room, match)) {
        h2hMatchId = match.id;
      }
    }

    room.activeMatchId = h2hMatchId;
    room.activeMatchRevealStep = 0;

    return room;
  }

  public simPhaseToEnd(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    this.requireHumanTeam(room, playerId);

    if (room.phase === 'WORLDS_KNOCKOUT') {
      throw new Error(
        'Worlds Knockout matches must be played one by one so you never accidentally skip the bracket.'
      );
    }

    // Loop up to 12 iterations to finish all rounds/bracket layers in current stage
    for (let guard = 0; guard < 12; guard++) {
      const pending = this.getPendingMatchesForCurrentRound(room);
      if (pending.length === 0) break;
      for (const m of pending) {
        this.findAndApplyCompletedMatch(room, m.id);
      }
    }

    room.activeMatchId = null;
    room.activeMatchRevealStep = 0;
    return room;
  }

  private buildInternationalTeamsForMsi(room: RoomState): string[] {
    const homeLeague = room.settings.homeLeague;
    const usedPlayerIds = this.getUsedPlayerIds(room);

    // 6 international teams: strong LCK/LPL seeds + other major + PCS
    const plan: Array<{ org: LeagueOrgTemplate; targetOvr: number }> = [];

    if (homeLeague === 'LEC' || homeLeague === 'LCS') {
      const otherWest: HomeLeague = homeLeague === 'LEC' ? 'LCS' : 'LEC';
      plan.push(
        { org: REGIONAL_ORGS.LCK[0], targetOvr: 93 },
        { org: REGIONAL_ORGS.LCK[1], targetOvr: 91 },
        { org: REGIONAL_ORGS.LPL[0], targetOvr: 92 },
        { org: REGIONAL_ORGS.LPL[1], targetOvr: 89 },
        { org: REGIONAL_ORGS[otherWest][0], targetOvr: 86 },
        { org: MINOR_REGION_ORGS[0], targetOvr: 82 } // PSG Talon (PCS)
      );
    } else if (homeLeague === 'LCK') {
      plan.push(
        { org: REGIONAL_ORGS.LPL[0], targetOvr: 93 },
        { org: REGIONAL_ORGS.LPL[1], targetOvr: 90 },
        { org: REGIONAL_ORGS.LEC[0], targetOvr: 87 },
        { org: REGIONAL_ORGS.LEC[1], targetOvr: 85 },
        { org: REGIONAL_ORGS.LCS[0], targetOvr: 85 },
        { org: MINOR_REGION_ORGS[0], targetOvr: 82 }
      );
    } else {
      // LPL home league
      plan.push(
        { org: REGIONAL_ORGS.LCK[0], targetOvr: 94 },
        { org: REGIONAL_ORGS.LCK[1], targetOvr: 91 },
        { org: REGIONAL_ORGS.LEC[0], targetOvr: 87 },
        { org: REGIONAL_ORGS.LEC[1], targetOvr: 85 },
        { org: REGIONAL_ORGS.LCS[0], targetOvr: 85 },
        { org: MINOR_REGION_ORGS[0], targetOvr: 82 }
      );
    }

    const intlIds: string[] = [];
    for (const item of plan) {
      const aiTeam = this.createAiTeam(
        item.org,
        usedPlayerIds,
        item.targetOvr,
        'intl'
      );
      room.teams[aiTeam.id] = aiTeam;
      intlIds.push(aiTeam.id);
    }

    return intlIds;
  }

  private buildInternationalTeamsForWorlds(room: RoomState): string[] {
    const homeLeague = room.settings.homeLeague;
    const usedPlayerIds = this.getUsedPlayerIds(room);

    // Reuse existing international teams created at MSI for season continuity!
    const existingIntl = Object.values(room.teams).filter(
      (t) => !t.isHuman && !room.homeLeagueTeamIds.includes(t.id)
    );
    const existingNames = new Set(existingIntl.map((t) => t.name.toLowerCase()));
    const intlIds = existingIntl.map((t) => t.id);

    const addFromList = (
      orgs: LeagueOrgTemplate[],
      desiredRegionTotal: number,
      targetOvrs: number[]
    ) => {
      const currentCount = intlIds.filter(
        (id) => room.teams[id]?.region === orgs[0].region
      ).length;
      const toAdd = Math.max(0, desiredRegionTotal - currentCount);
      let added = 0;
      for (const org of orgs) {
        if (added >= toAdd) break;
        if (existingNames.has(org.name.toLowerCase())) continue;
        const aiTeam = this.createAiTeam(
          org,
          usedPlayerIds,
          targetOvrs[added] ?? 85,
          'intl'
        );
        room.teams[aiTeam.id] = aiTeam;
        intlIds.push(aiTeam.id);
        existingNames.add(org.name.toLowerCase());
        added++;
      }
    };

    if (homeLeague === 'LEC' || homeLeague === 'LCS') {
      const otherWest: HomeLeague = homeLeague === 'LEC' ? 'LCS' : 'LEC';
      addFromList(REGIONAL_ORGS.LCK, 4, [91, 89, 87, 86]);
      addFromList(REGIONAL_ORGS.LPL, 4, [90, 88, 86, 85]);
      addFromList(REGIONAL_ORGS[otherWest], 2, [85, 83]);
      addFromList(
        MINOR_REGION_ORGS.filter((o) => o.region === 'PCS'),
        1,
        [82]
      );
      addFromList(
        MINOR_REGION_ORGS.filter((o) => o.region === 'VCS'),
        1,
        [80]
      );
    } else if (homeLeague === 'LCK') {
      addFromList(REGIONAL_ORGS.LPL, 4, [91, 89, 87, 86]);
      addFromList(REGIONAL_ORGS.LEC, 3, [86, 84, 82]);
      addFromList(REGIONAL_ORGS.LCS, 3, [85, 83, 81]);
      addFromList(
        MINOR_REGION_ORGS.filter((o) => o.region === 'PCS'),
        1,
        [82]
      );
      addFromList(
        MINOR_REGION_ORGS.filter((o) => o.region === 'VCS'),
        1,
        [80]
      );
    } else {
      // LPL home league
      addFromList(REGIONAL_ORGS.LCK, 4, [92, 90, 88, 86]);
      addFromList(REGIONAL_ORGS.LEC, 3, [86, 84, 82]);
      addFromList(REGIONAL_ORGS.LCS, 3, [85, 83, 81]);
      addFromList(
        MINOR_REGION_ORGS.filter((o) => o.region === 'PCS'),
        1,
        [82]
      );
      addFromList(
        MINOR_REGION_ORGS.filter((o) => o.region === 'VCS'),
        1,
        [80]
      );
    }

    return intlIds.slice(0, 12);
  }

  private buildWorldsGroup(
    name: 'A' | 'B' | 'C' | 'D',
    teamIds: string[],
    teams: Record<string, CompetitorTeam>
  ): WorldsGroup {
    // 4 teams -> 3 rounds, 2 Bo1 matches per round = 6 matches
    const pairsByRound: Array<[number, number][]> = [
      [
        [0, 1],
        [2, 3],
      ],
      [
        [0, 2],
        [1, 3],
      ],
      [
        [0, 3],
        [1, 2],
      ],
    ];

    const matches: MatchSeries[] = [];
    for (let r = 0; r < pairsByRound.length; r++) {
      pairsByRound[r].forEach(([iA, iB], mIdx) => {
        matches.push(
          createPendingMatch({
            id: `worlds-g${name.toLowerCase()}-r${r + 1}-m${mIdx + 1}`,
            stage: 'WORLDS_GROUPS',
            label: `Group ${name} · Round ${r + 1}`,
            roundIndex: r,
            bestOf: 1,
            teamA: teams[teamIds[iA]],
            teamB: teams[teamIds[iB]],
          })
        );
      });
    }

    const standings = sortStandings(
      teamIds.map((teamId) => ({
        teamId,
        wins: 0,
        losses: 0,
        ovr: teams[teamId].rating.totalOvr,
        streak: 0,
        headToHeadWins: {},
      })),
      teams
    );

    return {
      name,
      teamIds,
      matches,
      standings,
      advancingIds: [],
    };
  }

  public advancePhase(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    this.requireHumanTeam(room, playerId);

    switch (room.phase) {
      case 'SPRING_REGULAR': {
        const sp = room.spring;
        if (!sp) throw new Error('Spring Split not initialized.');
        const allDone = sp.schedule.every((rd) =>
          rd.every((m) => m.status === 'COMPLETED')
        );
        if (!allDone) {
          throw new Error('Finish all Spring Regular Season matches first.');
        }

        const top4 = sp.standings.slice(0, 4).map((s) => s.teamId);
        const top4Set = new Set(top4);
        const firstPlaceId = sp.standings[0]?.teamId ?? null;

        // Apply regular season hot streaks / form & Spring cohesion milestones
        this.applyRegularSeasonForm(room, sp);
        for (const teamId of room.homeLeagueTeamIds) {
          const team = room.teams[teamId];
          if (!team) continue;
          team.madeSpringPlayoffs = top4Set.has(teamId);
          team.wonSpringRegular = firstPlaceId === teamId;
          this.recomputeCohesion(team);
        }
        this.refreshPendingMatchesAndStandings(room);

        sp.playoffs = {
          semifinal1: createPendingMatch({
            id: 'spring-sf-1',
            stage: 'SPRING_PLAYOFFS',
            label: 'Semifinal 1 (#1 vs #4)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[top4[0]],
            teamB: room.teams[top4[3]],
          }),
          semifinal2: createPendingMatch({
            id: 'spring-sf-2',
            stage: 'SPRING_PLAYOFFS',
            label: 'Semifinal 2 (#2 vs #3)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[top4[1]],
            teamB: room.teams[top4[2]],
          }),
          finals: null,
          championId: null,
          runnerUpId: null,
          qualifiedIds: [],
        };

        room.phase = 'SPRING_PLAYOFFS';
        room.activeMatchId = null;
        this.addSystemMessage(
          room,
          `${room.settings.homeLeague} Spring Playoffs have begun! Top 2 qualify for MSI.`
        );
        return room;
      }

      case 'SPRING_PLAYOFFS': {
        const sp = room.spring;
        if (!sp || sp.playoffs.finals?.status !== 'COMPLETED') {
          throw new Error('Finish the Spring Playoffs Finals first.');
        }

        const homeTop2 = sp.playoffs.qualifiedIds.slice(0, 2);
        const intl6 = this.buildInternationalTeamsForMsi(room);

        // Spring Champion carries momentum into MSI; reset others
        const springChampId = sp.playoffs.championId;
        for (const team of Object.values(room.teams)) {
          if (team.id === springChampId) {
            team.formBonus = 1.0;
            team.formNotes = ['🔥 Spring Champion Form (+1.0)'];
          } else {
            team.formBonus = 0;
            team.formNotes = [];
          }
          this.recalcTeamRating(team);
        }
        this.refreshPendingMatchesAndStandings(room);

        // Sort international teams by OVR to create exciting seeded QFs
        const intlSorted = [...intl6].sort(
          (a, b) => room.teams[b].rating.totalOvr - room.teams[a].rating.totalOvr
        );

        // Place Home #1 in QF1, Home #2 in QF3 (opposite sides of bracket)
        const qfs: MatchSeries[] = [
          createPendingMatch({
            id: 'msi-qf-1',
            stage: 'MSI',
            label: 'MSI Quarterfinal 1',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[homeTop2[0]],
            teamB: room.teams[intlSorted[4]],
          }),
          createPendingMatch({
            id: 'msi-qf-2',
            stage: 'MSI',
            label: 'MSI Quarterfinal 2',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[intlSorted[0]],
            teamB: room.teams[intlSorted[3]],
          }),
          createPendingMatch({
            id: 'msi-qf-3',
            stage: 'MSI',
            label: 'MSI Quarterfinal 3',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[homeTop2[1]],
            teamB: room.teams[intlSorted[2]],
          }),
          createPendingMatch({
            id: 'msi-qf-4',
            stage: 'MSI',
            label: 'MSI Quarterfinal 4',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[intlSorted[1]],
            teamB: room.teams[intlSorted[5]],
          }),
        ];

        room.msi = {
          participantIds: [...homeTop2, ...intl6],
          quarterfinals: qfs,
          semifinals: [],
          finals: null,
          championId: null,
          runnerUpId: null,
        };

        room.phase = 'MSI';
        room.activeMatchId = null;
        this.addSystemMessage(
          room,
          `Mid-Season Invitational (MSI) is live! 8 international titans battle in Bo5 knockouts.`
        );
        return room;
      }

      case 'MSI': {
        if (!room.msi || room.msi.finals?.status !== 'COMPLETED') {
          throw new Error('Finish the MSI Grand Finals first.');
        }

        for (const hid of room.humanTeamIds) {
          const team = room.teams[hid];
          if (team) {
            team.preSummerTransfer = defaultPreSummerState();
          }
        }

        room.phase = 'PRE_SUMMER_TRANSFER';
        room.activeMatchId = null;
        this.addSystemMessage(
          room,
          `Pre-Summer Transfer Window is open! Choose Worlds Spin (5 teams!) or League Poach.`
        );
        return room;
      }

      case 'SUMMER_REGULAR': {
        const su = room.summer;
        if (!su) throw new Error('Summer Split not initialized.');
        const allDone = su.schedule.every((rd) =>
          rd.every((m) => m.status === 'COMPLETED')
        );
        if (!allDone) {
          throw new Error('Finish all Summer Regular Season matches first.');
        }

        const top4 = su.standings.slice(0, 4).map((s) => s.teamId);

        // Apply Summer regular season hot streaks / form before creating playoffs
        this.applyRegularSeasonForm(room, su);
        this.refreshPendingMatchesAndStandings(room);

        su.playoffs = {
          semifinal1: createPendingMatch({
            id: 'summer-sf-1',
            stage: 'SUMMER_PLAYOFFS',
            label: 'Semifinal 1 (#1 vs #4)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[top4[0]],
            teamB: room.teams[top4[3]],
          }),
          semifinal2: createPendingMatch({
            id: 'summer-sf-2',
            stage: 'SUMMER_PLAYOFFS',
            label: 'Semifinal 2 (#2 vs #3)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[top4[1]],
            teamB: room.teams[top4[2]],
          }),
          finals: null,
          championId: null,
          runnerUpId: null,
          qualifiedIds: [],
        };

        room.phase = 'SUMMER_PLAYOFFS';
        room.activeMatchId = null;
        this.addSystemMessage(
          room,
          `${room.settings.homeLeague} Summer Playoffs have begun! All 4 playoff teams qualify for Worlds!`
        );
        return room;
      }

      case 'SUMMER_PLAYOFFS': {
        const su = room.summer;
        if (!su || su.playoffs.finals?.status !== 'COMPLETED') {
          throw new Error('Finish the Summer Playoffs Finals first.');
        }

        const homeTop4 = su.playoffs.qualifiedIds.slice(0, 4);
        const intl12 = this.buildInternationalTeamsForWorlds(room);

        // Summer Champion enters Worlds Groups in form; reset others
        const summerChampId = su.playoffs.championId;
        for (const team of Object.values(room.teams)) {
          if (team.id === summerChampId) {
            team.formBonus = 1.0;
            team.formNotes = ['🔥 Summer Champion Form (+1.0)'];
          } else {
            team.formBonus = 0;
            team.formNotes = [];
          }
          this.recalcTeamRating(team);
        }
        this.refreshPendingMatchesAndStandings(room);

        // Pot-based balanced seeding into 4 groups (A, B, C, D)
        // Each Home League qualifier goes into a DIFFERENT group so friends don't all collide in Groups!
        const intlSorted = [...intl12].sort(
          (a, b) => room.teams[b].rating.totalOvr - room.teams[a].rating.totalOvr
        );
        const pot1 = shuffle(homeTop4);
        const pot2 = shuffle(intlSorted.slice(0, 4));
        const pot3 = shuffle(intlSorted.slice(4, 8));
        const pot4 = shuffle(intlSorted.slice(8, 12));

        const groupNames: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
        const groups = groupNames.map((name, i) =>
          this.buildWorldsGroup(
            name,
            [pot1[i], pot2[i], pot3[i], pot4[i]],
            room.teams
          )
        );

        room.worlds = {
          participantIds: [...homeTop4, ...intl12],
          groups,
          currentGroupRound: 1,
          quarterfinals: [],
          semifinals: [],
          finals: null,
          championId: null,
          runnerUpId: null,
        };

        room.phase = 'WORLDS_GROUPS';
        room.activeMatchId = null;
        this.addSystemMessage(
          room,
          `The World Championship Group Stage is live! 16 teams across Groups A–D, top 2 per group advance.`
        );
        return room;
      }

      case 'WORLDS_GROUPS': {
        const w = room.worlds;
        if (!w) throw new Error('Worlds not initialized.');
        const allDone = w.groups.every((g) =>
          g.matches.every((m) => m.status === 'COMPLETED')
        );
        if (!allDone) {
          throw new Error('Finish all Worlds Group Stage matches first.');
        }

        for (const g of w.groups) {
          if (g.advancingIds.length < 2) {
            g.advancingIds = g.standings.slice(0, 2).map((s) => s.teamId);
          }
        }

        // Advancing teams that went undefeated (3-0) in Worlds Groups gain hot-streak form
        const undefeatedAdvancers = new Set<string>();
        for (const g of w.groups) {
          for (const teamId of g.advancingIds) {
            const row = g.standings.find((s) => s.teamId === teamId);
            if (row && row.wins >= 3 && row.losses === 0) {
              undefeatedAdvancers.add(teamId);
            }
          }
        }
        for (const team of Object.values(room.teams)) {
          if (undefeatedAdvancers.has(team.id)) {
            team.formBonus = 1.0;
            team.formNotes = ['🔥 3-0 Groups Hot Streak (+1.0)'];
          } else {
            team.formBonus = 0;
            team.formNotes = [];
          }
          this.recalcTeamRating(team);
        }
        this.refreshPendingMatchesAndStandings(room);

        const [groupA, groupB, groupC, groupD] = w.groups;
        w.quarterfinals = [
          createPendingMatch({
            id: 'worlds-qf-1',
            stage: 'WORLDS_KNOCKOUT',
            label: 'Quarterfinal 1 (A1 vs B2)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[groupA.advancingIds[0]],
            teamB: room.teams[groupB.advancingIds[1]],
          }),
          createPendingMatch({
            id: 'worlds-qf-2',
            stage: 'WORLDS_KNOCKOUT',
            label: 'Quarterfinal 2 (C1 vs D2)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[groupC.advancingIds[0]],
            teamB: room.teams[groupD.advancingIds[1]],
          }),
          createPendingMatch({
            id: 'worlds-qf-3',
            stage: 'WORLDS_KNOCKOUT',
            label: 'Quarterfinal 3 (B1 vs A2)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[groupB.advancingIds[0]],
            teamB: room.teams[groupA.advancingIds[1]],
          }),
          createPendingMatch({
            id: 'worlds-qf-4',
            stage: 'WORLDS_KNOCKOUT',
            label: 'Quarterfinal 4 (D1 vs C2)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[groupD.advancingIds[0]],
            teamB: room.teams[groupC.advancingIds[1]],
          }),
        ];

        room.phase = 'WORLDS_KNOCKOUT';
        room.activeMatchId = null;
        this.addSystemMessage(
          room,
          `Worlds Knockout Stage is set! Best-of-5 Quarterfinals begin now.`
        );
        return room;
      }

      case 'WORLDS_KNOCKOUT': {
        const w = room.worlds;
        if (!w || w.finals?.status !== 'COMPLETED') {
          throw new Error('Finish the Worlds Grand Finals first.');
        }

        const springChampId = room.spring?.playoffs.championId ?? null;
        const msiChampId = room.msi?.championId ?? null;
        const summerChampId = room.summer?.playoffs.championId ?? null;
        const worldsChampId = w.championId ?? null;

        const goldenRoadTeamId =
          springChampId &&
          springChampId === msiChampId &&
          springChampId === summerChampId &&
          springChampId === worldsChampId
            ? springChampId
            : null;

        // Compute Season MVP across all teams
        let seasonMvp:
          | {
              player: ProPlayer;
              teamId: string;
              teamName: string;
              points: number;
            }
          | undefined;

        for (const team of Object.values(room.teams)) {
          for (const [pId, pts] of Object.entries(team.mvpPoints)) {
            const player = Object.values(team.roster).find(
              (p) => p && p.id === pId
            );
            if (!player) continue;
            if (
              !seasonMvp ||
              pts > seasonMvp.points ||
              (pts === seasonMvp.points && player.rating > seasonMvp.player.rating)
            ) {
              seasonMvp = {
                player,
                teamId: team.id,
                teamName: team.name,
                points: pts,
              };
            }
          }
        }

        room.seasonAwards = {
          springChampId,
          msiChampId,
          summerChampId,
          worldsChampId,
          goldenRoadTeamId,
          seasonMvp,
        };

        room.phase = 'SEASON_SUMMARY';
        room.activeMatchId = null;
        this.addSystemMessage(
          room,
          goldenRoadTeamId
            ? `HISTORIC GOLDEN ROAD COMPLETED BY ${room.teams[goldenRoadTeamId].name.toUpperCase()}!`
            : `Season complete! Review the Hall of Fame awards or start a new season.`
        );
        return room;
      }

      default:
        throw new Error(`Cannot advance directly from phase "${room.phase}".`);
    }
  }

  public closeLiveMatch(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    this.requireHumanTeam(room, playerId);
    room.activeMatchId = null;
    room.activeMatchRevealStep = 0;
    return room;
  }

  public sendChat(code: string, playerId: string, text: string): RoomState {
    const room = this.requireRoom(code);
    const cleaned = text.trim().slice(0, 240);
    if (!cleaned) {
      throw new Error('Chat message cannot be empty.');
    }

    let sender = 'Spectator';
    for (const id of room.humanTeamIds) {
      const team = room.teams[id];
      if (team && team.ownerPlayerId === playerId) {
        sender = team.ownerName || team.name;
        break;
      }
    }

    room.chatLog.push({
      id: uid('msg'),
      sender,
      text: cleaned,
      timestamp: Date.now(),
    });
    if (room.chatLog.length > 60) {
      room.chatLog = room.chatLog.slice(-60);
    }

    return room;
  }

  public startNewSeason(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    this.requireHost(room, playerId);
    if (room.phase !== 'SEASON_SUMMARY') {
      throw new Error('A new season can only be started from the Season Summary.');
    }

    const preservedHumans: Record<string, CompetitorTeam> = {};
    for (const hid of room.humanTeamIds) {
      const team = room.teams[hid];
      if (!team) continue;
      const resetTeam: CompetitorTeam = {
        ...team,
        region: room.settings.homeLeague,
        roster: {},
        rating: calculateTeamRating({}),
        draftRound: 1,
        rerollsLeft: room.settings.rerollsPerPlayer,
        currentDraftOffer: null,
        preSpringTransfer: defaultPreSpringState(),
        preSummerTransfer: defaultPreSummerState(),
        mvpPoints: {},
        titles: [],
      };
      this.resetDynamicTeamState(resetTeam);
      this.recalcTeamRating(resetTeam);
      preservedHumans[hid] = resetTeam;
    }

    room.teams = preservedHumans;
    room.homeLeagueTeamIds = [...room.humanTeamIds];
    room.spring = null;
    room.msi = null;
    room.summer = null;
    room.worlds = null;
    room.activeMatchId = null;
    room.activeMatchRevealStep = 0;
    room.h2hRecords = [];
    room.seasonAwards = undefined;
    room.phase = 'LOBBY';

    this.addSystemMessage(
      room,
      'New season lobby opened! Customize teams or start the next Worlds Draft.'
    );

    return room;
  }
}
