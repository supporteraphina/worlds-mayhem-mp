import fs from 'node:fs';
import path from 'node:path';
import {
  AcademySplitState,
  AiShopOffer,
  AllProAward,
  AuctionResultItem,
  CompetitorTeam,
  DifficultyLevel,
  FacilityLevels,
  FlashBountyState,
  GameMode,
  GmDilemma,
  HallOfFameEntry,
  HOME_LEAGUES,
  HistoricalTeam,
  HomeLeague,
  LeagueStandingRow,
  MatchSeries,
  MsiState,
  NewsItem,
  OfferSheet,
  PlayerTrainingFocus,
  PowerRankingRow,
  PreSpringTransferState,
  PreSummerTransferState,
  ProPlayer,
  ROLES,
  Region,
  Role,
  RoomState,
  SmiteAttempt,
  SmiteDuelState,
  SplitState,
  TeamLogo,
  TeamPlaystyle,
  TradeOffer,
  TrainingProgramId,
  WorldsGroup,
  WorldsState,
} from '../../shared/types.js';
import {
  ALL_PLAYSTYLES,
  TEAM_PLAYSTYLES,
  assignPlayerTrait,
  getDefaultPlaystyleForRegion,
} from '../../shared/realism.js';
import {
  generateRegionalRegen,
  generateRegionalRegenRoster,
  getScoutGrade,
} from '../../shared/regenGenerator.js';
import { DEFAULT_HUMAN_LOGOS, LOGO_ICONS } from '../../shared/logos.js';
import {
  LEGENDARY_COACHES,
  PATCH_METAS,
  SPONSOR_TEMPLATES,
  getCoachById,
  hasCoachPerk,
} from '../../shared/coaches.js';
import {
  ALL_PLAYERS,
  HISTORICAL_TEAMS,
  PLAYERS_BY_ROLE,
} from '../../shared/playersDb.js';
import {
  ACADEMY_LEAGUE_NAMES,
  ACADEMY_ORGS,
  AMATEUR_LEAGUE_NAMES,
  AMATEUR_ORGS,
  LeagueOrgTemplate,
  MINOR_REGION_ORGS,
  REGIONAL_ORGS,
} from '../../shared/leagueTeams.js';
import {
  STARTING_BUDGET_M,
  calculateSeriesWinProb,
  calculateTeamRating,
  getContractCost,
  getPlayerAnnualSalary,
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

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function defaultFacilities(): FacilityLevels {
  return { training: 1, academy: 1, analytics: 1 };
}

function enrichFranchisePlayer(p: ProPlayer, scouted = false): ProPlayer {
  const cloned = clonePlayer(p);
  if (cloned.age === undefined) {
    cloned.age = randInt(19, 25);
    cloned.potential = Math.min(
      97,
      Math.max(cloned.rating + 2, cloned.rating + randInt(2, 6))
    );
    cloned.trainingFocus = cloned.trainingFocus ?? 'MECHANICS';
  } else {
    cloned.potential =
      cloned.potential ??
      Math.min(97, Math.max(cloned.rating + 2, cloned.rating + randInt(2, 6)));
    cloned.trainingFocus = cloned.trainingFocus ?? 'MECHANICS';
  }
  cloned.scoutGrade = cloned.scoutGrade ?? getScoutGrade(cloned.potential);
  cloned.scouted = cloned.scouted ?? scouted;
  return cloned;
}

function getModernFranchisePlayers(region?: Region): ProPlayer[] {
  const modern = ALL_PLAYERS.filter(
    (p) => p.year >= 2022 && (!region || p.region === region)
  ).sort((a, b) => b.year - a.year || b.rating - a.rating);
  const seenIgns = new Set<string>();
  const deduped: ProPlayer[] = [];
  for (const p of modern) {
    const key = p.ign.toLowerCase();
    if (seenIgns.has(key)) continue;
    seenIgns.add(key);
    deduped.push(p);
  }
  return deduped;
}

function canonicalOrgKey(region: Region, shortName: string): string {
  const s = shortName.toLowerCase();
  if (s === 'mad' || s === 'mdk' || s === 'mkoi') return `${region}:mad-koi`;
  if (s === 'dwg' || s === 'dk') return `${region}:dk`;
  if (s === 'skt' || s === 't1') return `${region}:t1`;
  if (s === 'ssg' || s === 'gen') return `${region}:gen`;
  if (s === 'rox' || s === 'hle') return `${region}:hle`;
  if (s === 'sn' || s === 'wbg') return `${region}:wbg`;
  return `${region}:${s}`;
}

function getModernFranchiseTeams(
  homeLeague: HomeLeague,
  seasonYear: number,
  allRegions = false
): HistoricalTeam[] {
  const modern = HISTORICAL_TEAMS.filter(
    (ht) => ht.year >= 2022 && (allRegions || ht.region === homeLeague)
  ).sort((a, b) => b.year - a.year);

  const seenOrgs = new Set<string>();
  const seenPlayerIgns = new Set<string>();
  const result: HistoricalTeam[] = [];

  for (const ht of modern) {
    const orgKey = canonicalOrgKey(ht.region, ht.shortName);
    if (seenOrgs.has(orgKey)) continue;

    // Skip stale older orgs if 2+ of their players already moved onto newer rosters
    const overlapCount = ROLES.filter((r) =>
      seenPlayerIgns.has(ht.players[r].ign.toLowerCase())
    ).length;
    if (overlapCount >= 2) continue;

    seenOrgs.add(orgKey);

    const players = {} as Record<Role, ProPlayer>;
    for (const r of ROLES) {
      const orig = ht.players[r];
      const ignKey = orig.ign.toLowerCase();
      if (seenPlayerIgns.has(ignKey)) {
        const regen = generateRegionalRegen({
          region: homeLeague,
          role: r,
          year: 2025 + seasonYear,
          academyLevel: 2,
          usedIgns: seenPlayerIgns,
          minOvr: 75,
          maxOvr: 84,
        });
        players[r] = regen;
        seenPlayerIgns.add(regen.ign.toLowerCase());
      } else {
        players[r] = enrichFranchisePlayer(orig, false);
        seenPlayerIgns.add(ignKey);
      }
    }

    result.push({
      ...ht,
      worldsResult: `Current ${ht.region} Roster`,
      players,
    });
  }

  return result;
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now()
    .toString(36)
    .slice(-4)}`;
}

function clonePlayer(p: ProPlayer): ProPlayer {
  return {
    ...p,
    baseRating: p.baseRating ?? p.rating,
    dynamicDelta: p.dynamicDelta ?? 0,
    seasonsPlayed: p.seasonsPlayed ?? 0,
    careerTitles: p.careerTitles ?? 0,
    careerMvps: p.careerMvps ?? 0,
    seasonGrowthApplied: p.seasonGrowthApplied ?? 0,
    annualSalary: p.annualSalary ?? getPlayerAnnualSalary(p.rating),
    trait: p.trait ?? assignPlayerTrait(p),
  };
}

function adjustPlayerRating(
  player: ProPlayer,
  delta: number,
  bypassSeasonCap = false
): number {
  player.baseRating = player.baseRating ?? player.rating;
  const currentDynamic = player.dynamicDelta ?? player.rating - player.baseRating;
  let effectiveDelta = delta;

  if (!bypassSeasonCap) {
    const applied = player.seasonGrowthApplied ?? 0;
    const nextApplied = Math.max(-1, Math.min(1, applied + effectiveDelta));
    effectiveDelta = nextApplied - applied;
    if (effectiveDelta === 0) {
      return 0;
    }
  }

  const maxLifetime =
    player.isProspect || player.benchTrait === 'PRODIGY' ? 8 : 3;
  const minLifetime = -3;
  const clampedDynamic = Math.max(
    minLifetime,
    Math.min(maxLifetime, currentDynamic + effectiveDelta)
  );
  const nextRating = Math.max(58, Math.min(99, player.baseRating + clampedDynamic));
  const actualDelta = nextRating - player.rating;

  player.rating = nextRating;
  player.dynamicDelta = nextRating - player.baseRating;
  if (!bypassSeasonCap) {
    player.seasonGrowthApplied = (player.seasonGrowthApplied ?? 0) + actualDelta;
  }
  return actualDelta;
}

function defaultDynastyTitles() {
  return { spring: 0, msi: 0, summer: 0, worlds: 0, goldenRoads: 0 };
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

function buildDoubleRoundRobinSchedule(
  idPrefix: string,
  stage: MatchSeries['stage'],
  ordered: string[],
  teams: Record<string, CompetitorTeam>
): { schedule: MatchSeries[][]; totalRounds: number } {
  const n = ordered.length;
  const singleLegRounds = n - 1;
  const totalRounds = singleLegRounds * 2;
  const schedule: MatchSeries[][] = [];

  for (let leg = 0; leg < 2; leg++) {
    const rotating = ordered.slice(1);
    for (let r = 0; r < singleLegRounds; r++) {
      const roundNumber = leg * singleLegRounds + r;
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
        if (leg === 1) {
          [idA, idB] = [idB, idA];
        }

        roundMatches.push(
          createPendingMatch({
            id: `${idPrefix}-r${roundNumber + 1}-m${i + 1}`,
            stage,
            label: `Round ${roundNumber + 1}`,
            roundIndex: roundNumber,
            bestOf: 1,
            teamA: teams[idA],
            teamB: teams[idB],
          })
        );
      }

      schedule.push(roundMatches);
      const last = rotating.pop()!;
      rotating.unshift(last);
    }
  }
  return { schedule, totalRounds };
}

function emptyPlayoffsState(): SplitState['playoffs'] {
  return {
    byeTeamIds: [],
    upperQf1: null,
    upperQf2: null,
    semifinal1: null,
    semifinal2: null,
    upperFinals: null,
    lowerRound1: null,
    lowerRound1A: null,
    lowerRound1B: null,
    lowerRound2: null,
    lowerFinals: null,
    finals: null,
    championId: null,
    runnerUpId: null,
    qualifiedIds: [],
  };
}

function createSplitState(
  name: 'SPRING' | 'SUMMER',
  teamIds: string[],
  teams: Record<string, CompetitorTeam>,
  academyOpts?: { teamIds: string[]; leagueName: string },
  amateurOpts?: { teamIds: string[]; leagueName: string }
): SplitState {
  const ordered = shuffle(teamIds);
  const stage = name === 'SPRING' ? 'SPRING_REGULAR' : 'SUMMER_REGULAR';
  const { schedule, totalRounds } = buildDoubleRoundRobinSchedule(
    name.toLowerCase(),
    stage,
    ordered,
    teams
  );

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

  let academy: AcademySplitState | null = null;
  if (academyOpts && academyOpts.teamIds.length >= 4) {
    const acadOrdered = shuffle(academyOpts.teamIds);
    const acadSched = buildDoubleRoundRobinSchedule(
      `${name.toLowerCase()}-acad`,
      stage,
      acadOrdered,
      teams
    );
    const acadStandings = sortStandings(
      acadOrdered.map((teamId) => ({
        teamId,
        wins: 0,
        losses: 0,
        ovr: teams[teamId].rating.totalOvr,
        streak: 0,
        headToHeadWins: {},
      })),
      teams
    );
    academy = {
      leagueName: academyOpts.leagueName,
      currentRound: 1,
      totalRounds: acadSched.totalRounds,
      schedule: acadSched.schedule,
      standings: acadStandings,
      playoffs: emptyPlayoffsState(),
    };
  }

  let amateur: AcademySplitState | null = null;
  if (amateurOpts && amateurOpts.teamIds.length >= 4) {
    const amatOrdered = shuffle(amateurOpts.teamIds);
    const amatSched = buildDoubleRoundRobinSchedule(
      `${name.toLowerCase()}-amat`,
      stage,
      amatOrdered,
      teams
    );
    const amatStandings = sortStandings(
      amatOrdered.map((teamId) => ({
        teamId,
        wins: 0,
        losses: 0,
        ovr: teams[teamId].rating.totalOvr,
        streak: 0,
        headToHeadWins: {},
      })),
      teams
    );
    amateur = {
      leagueName: amateurOpts.leagueName,
      currentRound: 1,
      totalRounds: amatSched.totalRounds,
      schedule: amatSched.schedule,
      standings: amatStandings,
      playoffs: emptyPlayoffsState(),
    };
  }

  return {
    name,
    currentRound: 1,
    totalRounds,
    schedule,
    standings,
    playoffs: emptyPlayoffsState(),
    academy,
    amateur,
  };
}

export class RoomManager {
  private rooms = new Map<string, RoomState>();
  private auctionBidYearsByRoom = new Map<
    string,
    Record<string, Record<string, 1 | 2 | 3>>
  >();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly persistPath =
    process.env.ROOMS_DATA_FILE ||
    path.join(process.env.TMPDIR || '/tmp', 'worlds-mayhem-rooms.json');

  constructor() {
    this.loadPersistedRooms();
  }

  private hydrateRoomState(st: RoomState): void {
    st.seasonYear = st.seasonYear ?? 1;
    st.settings = st.settings ?? {
      gameMode: 'HALL_OF_FAME',
      difficulty: 'PRO',
      homeLeague: 'LEC',
      rerollsPerPlayer: 3,
      leagueSize: 10,
    };
    st.settings.gameMode = st.settings.gameMode ?? 'HALL_OF_FAME';
    st.settings.difficulty = st.settings.difficulty ?? 'PRO';
    st.auction = st.auction ?? null;
    st.dynastyHistory = st.dynastyHistory ?? [];
    st.hallOfFame = st.hallOfFame ?? [];
    st.activeMeta = st.activeMeta ?? null;
    st.newsFeed = st.newsFeed ?? [];
    st.allProHistory = st.allProHistory ?? [];
    st.powerRankings = st.powerRankings ?? null;
    st.offerSheets = st.offerSheets ?? [];
    st.tradeOffers = st.tradeOffers ?? [];
    st.h2hRecords = st.h2hRecords ?? [];
    st.chatLog = st.chatLog ?? [];
    for (const t of Object.values(st.teams ?? {})) {
      t.bench = t.bench ?? [];
      t.benchScoutOffer = t.benchScoutOffer ?? null;
      t.academyScoutOffer = t.academyScoutOffer ?? null;
      t.facilities = t.facilities ?? defaultFacilities();
      t.trainingProgram = t.trainingProgram ?? null;
      t.trainingUsedThisStage = t.trainingUsedThisStage ?? false;
      t.trainingLog = t.trainingLog ?? [];
      t.activeShopOffer = t.activeShopOffer ?? null;
      t.coach = t.coach ?? null;
      t.sponsor = t.sponsor ?? null;
      t.budget = typeof t.budget === 'number' ? t.budget : STARTING_BUDGET_M;
      t.activeDilemma = t.activeDilemma ?? null;
      t.dilemmaHistory = t.dilemmaHistory ?? [];
      t.dynastyTitles = t.dynastyTitles ?? defaultDynastyTitles();
    }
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
          const st = entry.state;
          this.hydrateRoomState(st);
          this.rooms.set(st.code, st);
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
    const rating = calculateTeamRating(team.roster, {
      formBonus: team.formBonus,
      formNotes: team.formNotes,
      cohesionBonus: team.cohesionBonus,
      cohesionNotes: team.cohesionNotes,
    });
    // Support Franchise Manager Cohesion cap up to 1.5 (calculateTeamRating clamps at 1.0)
    const rawCohesion = Math.min(
      1.5,
      Math.max(0, Math.round((team.cohesionBonus ?? 0) * 10) / 10)
    );
    if (rawCohesion > (rating.cohesionBonus ?? 0) && rating.baseAvg > 0) {
      rating.cohesionBonus = rawCohesion;
      rating.cohesionNotes = team.cohesionNotes ?? rating.cohesionNotes ?? [];
      rating.totalOvr = Math.min(
        99.0,
        Math.round(
          (rating.baseAvg +
            rating.synergyBonus +
            (rating.formBonus ?? 0) +
            rawCohesion) *
            10
        ) / 10
      );
    }
    if (hasCoachPerk(team.coach, 'SYNERGY_MASTER') && rating.baseAvg > 0) {
      const nextSynergy = Math.round((rating.synergyBonus + 0.5) * 10) / 10;
      const nextTotal = Math.min(
        99.0,
        Math.round(
          (rating.baseAvg +
            nextSynergy +
            (rating.formBonus ?? 0) +
            (rating.cohesionBonus ?? 0)) *
            10
        ) / 10
      );
      rating.synergyBonus = nextSynergy;
      rating.totalOvr = nextTotal;
      rating.synergyNotes = [
        ...rating.synergyNotes,
        `🧠 Coach ${team.coach!.name} Synergy (+0.5)`,
      ];
    }

    // Scrim Depth passive: +0.2 per bench player with rating >= 82 (max +0.4)
    const qualifyingBench = (team.bench ?? []).filter(
      (p) => p && p.rating >= 82
    ).length;
    if (qualifyingBench > 0 && rating.baseAvg > 0) {
      const scrimBonus = Math.min(
        0.4,
        Math.round(qualifyingBench * 0.2 * 10) / 10
      );
      const nextSynergy =
        Math.round((rating.synergyBonus + scrimBonus) * 10) / 10;
      const nextTotal = Math.min(
        99.0,
        Math.round(
          (rating.baseAvg +
            nextSynergy +
            (rating.formBonus ?? 0) +
            (rating.cohesionBonus ?? 0)) *
            10
        ) / 10
      );
      rating.synergyBonus = nextSynergy;
      rating.totalOvr = nextTotal;
      rating.synergyNotes = [
        ...rating.synergyNotes,
        `Scrim Depth (+${scrimBonus.toFixed(1)})`,
      ];
    }

    team.rating = rating;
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
      raw += 0.2;
      notes.push('🛡️ Intact Draft Core (+0.2)');
    }
    if (team.madeSpringPlayoffs && team.keptRosterPreSpring) {
      raw += 0.1;
      notes.push('🛡️ Playoff Core (+0.1)');
    }
    if (team.wonSpringRegular) {
      raw += 0.2;
      notes.push('👑 1st Regular Season (+0.2)');
    }
    if (team.wonSpringSplit) {
      raw += 0.2;
      notes.push('🏆 Spring Split Champs (+0.2)');
    }
    if (team.wonMsi) {
      raw += 0.4;
      notes.push('🏆 MSI Champions Chemistry (+0.4)');
    } else if (team.msiDeepRun) {
      raw += 0.2;
      notes.push('🌍 MSI Deep Run (+0.2)');
    }

    if (team.keptRosterPreSummer === true) {
      if (team.wonMsi || team.wonSpringRegular || team.wonSpringSplit) {
        raw += 0.3;
        notes.push('🛡️ Championship Continuity (+0.3)');
      } else if (team.madeSpringPlayoffs || team.msiDeepRun) {
        raw += 0.2;
        notes.push('🛡️ Roster Continuity (+0.2)');
      } else {
        raw += 0.1;
        notes.push('🛡️ Unchanged Core (+0.1)');
      }
    } else if (team.keptRosterPreSummer === false) {
      if (raw > 0) {
        raw = Math.round(raw * 0.5 * 10) / 10;
        notes.push('Roster Swap (-50% continuity)');
      }
    }

    if (hasCoachPerk(team.coach, 'COHESION_BOOST')) {
      raw += 0.4;
      notes.push(`🧠 Coach ${team.coach!.name} Cohesion (+0.4)`);
    }

    const macroNotes = (team.cohesionNotes ?? []).filter((n) =>
      n.includes('Macro Lab')
    );
    if (macroNotes.length > 0) {
      raw += macroNotes.length * 0.4;
      notes.push(...macroNotes);
    }

    const cohesionCap = macroNotes.length > 0 ? 1.5 : 1.0;
    team.cohesionBonus = Math.min(cohesionCap, Math.round(raw * 10) / 10);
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
      this.refreshPendingMatch(room, room.spring.playoffs.upperQf1 ?? null);
      this.refreshPendingMatch(room, room.spring.playoffs.upperQf2 ?? null);
      this.refreshPendingMatch(room, room.spring.playoffs.semifinal1);
      this.refreshPendingMatch(room, room.spring.playoffs.semifinal2);
      this.refreshPendingMatch(room, room.spring.playoffs.upperFinals ?? null);
      this.refreshPendingMatch(room, room.spring.playoffs.lowerRound1 ?? null);
      this.refreshPendingMatch(room, room.spring.playoffs.lowerRound1A ?? null);
      this.refreshPendingMatch(room, room.spring.playoffs.lowerRound1B ?? null);
      this.refreshPendingMatch(room, room.spring.playoffs.lowerRound2 ?? null);
      this.refreshPendingMatch(room, room.spring.playoffs.lowerFinals ?? null);
      this.refreshPendingMatch(room, room.spring.playoffs.finals);
      if (room.spring.academy) {
        refreshStandingsRows(room.spring.academy.standings);
        for (const rd of room.spring.academy.schedule) {
          for (const m of rd) this.refreshPendingMatch(room, m);
        }
        const ap = room.spring.academy.playoffs;
        for (const m of [
          ap.upperQf1, ap.upperQf2, ap.semifinal1, ap.semifinal2,
          ap.upperFinals, ap.lowerRound1, ap.lowerRound1A, ap.lowerRound1B,
          ap.lowerRound2, ap.lowerFinals, ap.finals,
        ]) {
          this.refreshPendingMatch(room, m ?? null);
        }
      }
      if (room.spring.amateur) {
        refreshStandingsRows(room.spring.amateur.standings);
        for (const rd of room.spring.amateur.schedule) {
          for (const m of rd) this.refreshPendingMatch(room, m);
        }
        const amp = room.spring.amateur.playoffs;
        for (const m of [
          amp.upperQf1, amp.upperQf2, amp.semifinal1, amp.semifinal2,
          amp.upperFinals, amp.lowerRound1, amp.lowerRound1A, amp.lowerRound1B,
          amp.lowerRound2, amp.lowerFinals, amp.finals,
        ]) {
          this.refreshPendingMatch(room, m ?? null);
        }
      }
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
      this.refreshPendingMatch(room, room.summer.playoffs.upperQf1 ?? null);
      this.refreshPendingMatch(room, room.summer.playoffs.upperQf2 ?? null);
      this.refreshPendingMatch(room, room.summer.playoffs.semifinal1);
      this.refreshPendingMatch(room, room.summer.playoffs.semifinal2);
      this.refreshPendingMatch(room, room.summer.playoffs.upperFinals ?? null);
      this.refreshPendingMatch(room, room.summer.playoffs.lowerRound1 ?? null);
      this.refreshPendingMatch(room, room.summer.playoffs.lowerRound1A ?? null);
      this.refreshPendingMatch(room, room.summer.playoffs.lowerRound1B ?? null);
      this.refreshPendingMatch(room, room.summer.playoffs.lowerRound2 ?? null);
      this.refreshPendingMatch(room, room.summer.playoffs.lowerFinals ?? null);
      this.refreshPendingMatch(room, room.summer.playoffs.finals);
      if (room.summer.academy) {
        refreshStandingsRows(room.summer.academy.standings);
        for (const rd of room.summer.academy.schedule) {
          for (const m of rd) this.refreshPendingMatch(room, m);
        }
        const ap = room.summer.academy.playoffs;
        for (const m of [
          ap.upperQf1, ap.upperQf2, ap.semifinal1, ap.semifinal2,
          ap.upperFinals, ap.lowerRound1, ap.lowerRound1A, ap.lowerRound1B,
          ap.lowerRound2, ap.lowerFinals, ap.finals,
        ]) {
          this.refreshPendingMatch(room, m ?? null);
        }
      }
      if (room.summer.amateur) {
        refreshStandingsRows(room.summer.amateur.standings);
        for (const rd of room.summer.amateur.schedule) {
          for (const m of rd) this.refreshPendingMatch(room, m);
        }
        const amp = room.summer.amateur.playoffs;
        for (const m of [
          amp.upperQf1, amp.upperQf2, amp.semifinal1, amp.semifinal2,
          amp.upperFinals, amp.lowerRound1, amp.lowerRound1A, amp.lowerRound1B,
          amp.lowerRound2, amp.lowerFinals, amp.finals,
        ]) {
          this.refreshPendingMatch(room, m ?? null);
        }
      }
    }

    if (room.worlds) {
      for (const g of room.worlds.groups) {
        refreshStandingsRows(g.standings);
        for (const m of g.matches) this.refreshPendingMatch(room, m);
      }
      for (const m of room.worlds.quarterfinals) this.refreshPendingMatch(room, m);
      for (const m of room.worlds.semifinals) this.refreshPendingMatch(room, m);
      this.refreshPendingMatch(room, room.worlds.finals);
      if (room.worlds.academyGauntlet) {
        this.refreshPendingMatch(room, room.worlds.academyGauntlet.semifinal);
        this.refreshPendingMatch(room, room.worlds.academyGauntlet.final);
      }
      if (room.worlds.amateurGauntlet) {
        this.refreshPendingMatch(room, room.worlds.amateurGauntlet.semifinal);
        this.refreshPendingMatch(room, room.worlds.amateurGauntlet.final);
      }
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
        team.formBonus = 0.6;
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
        winnerTeam.formBonus = 0.6;
        winnerTeam.formNotes = ['🔥 Knockout Surge (+0.6)'];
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

  private pushNews(
    room: RoomState,
    category: NewsItem['category'],
    headline: string
  ): void {
    room.newsFeed = room.newsFeed ?? [];
    room.newsFeed.unshift({
      id: uid('news'),
      seasonYear: room.seasonYear,
      category,
      headline,
      timestamp: Date.now(),
    });
    if (room.newsFeed.length > 40) {
      room.newsFeed = room.newsFeed.slice(0, 40);
    }
  }

  private rollActiveMeta(room: RoomState, contextLabel: string): void {
    const prevId = room.activeMeta?.id;
    const pool = PATCH_METAS.filter((m) => m.id !== prevId);
    const candidates = pool.length > 0 ? pool : PATCH_METAS;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    room.activeMeta = { ...chosen, featuredRoles: [...chosen.featuredRoles] };
    this.pushNews(
      room,
      'META',
      `[META] ${chosen.patch} drops for ${contextLabel}: ${chosen.name} (${chosen.featuredRoles.join(' & ')} spotlight)!`
    );
  }

  private paySponsorIfEligible(
    room: RoomState,
    team: CompetitorTeam | undefined,
    tier: 'SAFE' | 'CONTENDER' | 'DYNASTY',
    reason: string
  ): void {
    if (!team || !team.isHuman || !team.sponsor) return;
    if (team.sponsor.status !== 'ACTIVE' || team.sponsor.tier !== tier) return;
    team.sponsor.status = 'PAID';
    this.awardBudget(team, team.sponsor.payoutM);
    this.addSystemMessage(
      room,
      `💼 Sponsor Goal Met! ${team.name} earned +$${team.sponsor.payoutM.toFixed(1)}M from ${team.sponsor.name} (${reason})!`
    );
    this.pushNews(
      room,
      'AWARD',
      `[SOURCES] ${team.name} cashes in $${team.sponsor.payoutM.toFixed(1)}M from ${team.sponsor.name} (${reason})!`
    );
  }

  private computeAndRecordAllPro(room: RoomState, split: SplitState): void {
    const splitPoints = new Map<string, number>();
    const addPts = (teamId: string, playerId: string, pts: number) => {
      const key = `${teamId}::${playerId}`;
      splitPoints.set(key, (splitPoints.get(key) ?? 0) + pts);
    };

    for (const rd of split.schedule) {
      for (const m of rd) {
        if (m.status !== 'COMPLETED') continue;
        for (const g of m.games) {
          addPts(g.mvpTeamId, g.mvpPlayerId, 1);
        }
        if (m.mvpPlayer) {
          addPts(m.mvpPlayer.teamId, m.mvpPlayer.id, 1);
        }
      }
    }

    const players = {} as AllProAward['players'];
    for (const role of ROLES) {
      let best: {
        player: ProPlayer;
        teamId: string;
        teamName: string;
        teamTag: string;
        mvpPoints: number;
        score: number;
      } | null = null;

      for (const teamId of room.homeLeagueTeamIds) {
        const team = room.teams[teamId];
        if (!team) continue;
        const p = team.roster[role];
        if (!p) continue;
        const mvpPts =
          splitPoints.get(`${teamId}::${p.id}`) ?? team.mvpPoints[p.id] ?? 0;
        const score = mvpPts * 3 + p.rating;
        if (
          !best ||
          score > best.score ||
          (score === best.score && p.rating > best.player.rating)
        ) {
          best = {
            player: clonePlayer(p),
            teamId: team.id,
            teamName: team.name,
            teamTag: team.tag,
            mvpPoints: mvpPts,
            score,
          };
        }
      }

      if (best) {
        players[role] = {
          player: best.player,
          teamId: best.teamId,
          teamName: best.teamName,
          teamTag: best.teamTag,
          mvpPoints: best.mvpPoints,
        };
      }
    }

    if (ROLES.every((r) => Boolean(players[r]))) {
      const award: AllProAward = {
        split: split.name,
        seasonYear: room.seasonYear,
        players,
      };
      room.allProHistory = room.allProHistory ?? [];
      room.allProHistory.push(award);
      const summary = ROLES.map(
        (r) => `${players[r].player.ign} (${players[r].teamTag})`
      ).join(', ');
      this.pushNews(
        room,
        'AWARD',
        `[AWARDS] ${room.settings.homeLeague} ${split.name === 'SPRING' ? 'Spring' : 'Summer'} All-Pro 1st Team: ${summary}!`
      );
    }
  }

  private computePowerRankings(
    room: RoomState,
    tournament: 'MSI' | 'WORLDS',
    participantIds: string[],
    groups?: WorldsGroup[]
  ): void {
    const teamToGroup = new Map<string, 'A' | 'B' | 'C' | 'D'>();
    if (groups) {
      for (const g of groups) {
        for (const tid of g.teamIds) {
          teamToGroup.set(tid, g.name);
        }
      }
    }

    const sorted = participantIds
      .map((id) => room.teams[id])
      .filter((t): t is CompetitorTeam => Boolean(t))
      .sort((a, b) => b.rating.totalOvr - a.rating.totalOvr);

    const n = sorted.length;
    const q1 = Math.ceil(n * 0.25);
    const q2 = Math.ceil(n * 0.5);
    const q3 = Math.ceil(n * 0.75);

    const rows: PowerRankingRow[] = sorted.map((t, idx) => {
      const rank = idx + 1;
      const tagLabel: PowerRankingRow['tagLabel'] =
        rank <= q1
          ? 'Title Favorite'
          : rank <= q2
          ? 'Contender'
          : rank <= q3
          ? 'Dark Horse'
          : 'Underdog';
      const groupName = teamToGroup.get(t.id);
      return {
        rank,
        teamId: t.id,
        teamName: t.name,
        tag: t.tag,
        region: t.region,
        ovr: t.rating.totalOvr,
        tagLabel,
        ...(groupName ? { groupName } : {}),
      };
    });

    let groupOfDeath: 'A' | 'B' | 'C' | 'D' | undefined;
    if (tournament === 'WORLDS' && groups && groups.length > 0) {
      let bestAvg = -1;
      for (const g of groups) {
        const ovrs = g.teamIds
          .map((id) => room.teams[id]?.rating.totalOvr ?? 0)
          .filter((v) => v > 0);
        const avg =
          ovrs.length > 0 ? ovrs.reduce((a, b) => a + b, 0) / ovrs.length : 0;
        if (avg > bestAvg) {
          bestAvg = avg;
          groupOfDeath = g.name;
        }
      }
    }

    room.powerRankings = {
      tournament,
      rows,
      ...(groupOfDeath ? { groupOfDeath } : {}),
    };

    const topTeam = rows[0];
    if (tournament === 'WORLDS') {
      this.pushNews(
        room,
        'AWARD',
        `[MEDIA] Worlds Global Power Rankings released — Group ${groupOfDeath ?? 'A'} named Group of Death! #1 ${topTeam?.teamName ?? 'TBD'} (${topTeam?.ovr ?? 0} OVR).`
      );
    } else {
      this.pushNews(
        room,
        'AWARD',
        `[MEDIA] MSI Global Power Rankings released — #1 ${topTeam?.teamName ?? 'TBD'} (${topTeam?.ovr ?? 0} OVR) named Title Favorite!`
      );
    }
  }

  private getDifficultyConfig(room: RoomState): {
    aiOvrBoost: number;
    bossOvrBoost: number;
    aiAuctionMult: number;
    slumpChance: number;
    budgetMult: number;
  } {
    const diff = room.settings.difficulty ?? 'PRO';
    if (diff === 'NIGHTMARE') {
      return {
        aiOvrBoost: 2.5,
        bossOvrBoost: 2.5,
        aiAuctionMult: 1.25,
        slumpChance: 0.3,
        budgetMult: 0.85,
      };
    }
    if (diff === 'STANDARD') {
      return {
        aiOvrBoost: 0,
        bossOvrBoost: 0,
        aiAuctionMult: 0.85,
        slumpChance: 0.12,
        budgetMult: 1.0,
      };
    }
    // PRO (default)
    return {
      aiOvrBoost: 1.2,
      bossOvrBoost: 1.5,
      aiAuctionMult: 1.05,
      slumpChance: 0.2,
      budgetMult: 0.92,
    };
  }

  private awardBudget(team: CompetitorTeam, amountM: number): void {
    team.budget = Math.max(0, Math.round((team.budget + amountM) * 10) / 10);
  }

  private addToBenchIfRoom(
    team: CompetitorTeam,
    outgoing: ProPlayer | undefined
  ): boolean {
    if (!outgoing) return false;
    if (team.bench.length >= 2) return false;
    const dup = team.bench.some(
      (b) => b.ign.toLowerCase() === outgoing.ign.toLowerCase()
    );
    if (dup) return false;
    team.bench.push(outgoing);
    return true;
  }

  private applyRegularSeasonDynamicRatings(
    room: RoomState,
    split: SplitState
  ): void {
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

    const sortedEntries = Array.from(scoreByKey.values())
      .filter((e) => room.homeLeagueTeamIds.includes(e.teamId))
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        const pA = Object.values(room.teams[a.teamId]?.roster ?? {}).find(
          (p) => p && p.id === a.playerId
        );
        const pB = Object.values(room.teams[b.teamId]?.roster ?? {}).find(
          (p) => p && p.id === b.playerId
        );
        return (pB?.rating ?? 0) - (pA?.rating ?? 0);
      });

    const boostedNotes: string[] = [];
    const topMvp = sortedEntries[0];

    if (topMvp) {
      const team = room.teams[topMvp.teamId];
      if (team) {
        const player = Object.values(team.roster).find(
          (p) => p && p.id === topMvp.playerId
        );
        if (player) {
          const delta = adjustPlayerRating(player, 1);
          player.careerMvps = (player.careerMvps ?? 0) + 1;
          this.recalcTeamRating(team);
          if (team.isHuman && delta > 0) {
            boostedNotes.push(`${player.ign} (${team.tag}) +1 OVR`);
          }
        }
      }
    }

    // Bottom-2 teams with <= 2 wins: 40% chance a random starter dips -1 OVR
    const bottom2 = split.standings.slice(-2);
    for (const row of bottom2) {
      if (row.wins > 2) continue;
      if (Math.random() >= 0.4) continue;
      const team = room.teams[row.teamId];
      if (!team) continue;
      const starters = ROLES.map((r) => team.roster[r]).filter(
        (p): p is ProPlayer => Boolean(p)
      );
      if (starters.length === 0) continue;
      const victim = starters[Math.floor(Math.random() * starters.length)];
      const delta = adjustPlayerRating(victim, -1);
      this.recalcTeamRating(team);
      if (team.isHuman && delta < 0) {
        this.addSystemMessage(
          room,
          `📉 Slump: ${victim.ign} (${team.name}) dipped -1 OVR (${victim.rating}) after a rough split.`
        );
      }
    }

    if (boostedNotes.length > 0) {
      this.addSystemMessage(
        room,
        `⭐ Split MVP Surge: ${boostedNotes.join(', ')}!`
      );
    }

    this.refreshPendingMatchesAndStandings(room);
  }

  private applyChampionshipDynamicRatings(
    room: RoomState,
    champTeam: CompetitorTeam | undefined,
    finalsMatch: MatchSeries
  ): void {
    if (!champTeam) return;
    for (const role of ROLES) {
      const p = champTeam.roster[role];
      if (p) {
        p.careerTitles = (p.careerTitles ?? 0) + 1;
      }
    }
    if (finalsMatch.mvpPlayer && finalsMatch.mvpPlayer.teamId === champTeam.id) {
      const mvpPlayer = Object.values(champTeam.roster).find(
        (p) => p && p.id === finalsMatch.mvpPlayer?.id
      );
      if (mvpPlayer) {
        const delta = adjustPlayerRating(mvpPlayer, 1);
        mvpPlayer.careerMvps = (mvpPlayer.careerMvps ?? 0) + 1;
        if (champTeam.isHuman && delta > 0) {
          this.addSystemMessage(
            room,
            `🏆 Finals MVP ${mvpPlayer.ign} (${champTeam.tag}) surged +1 OVR → ${mvpPlayer.rating}!`
          );
        }
      }
    }
    this.recalcTeamRating(champTeam);
    this.refreshPendingMatchesAndStandings(room);
  }

  private maybeTriggerDilemma(
    room: RoomState,
    team: CompetitorTeam,
    stage: 'SPRING_MID' | 'SUMMER_MID' | 'POST_MSI'
  ): void {
    if (!team.isHuman) return;
    if (team.activeDilemma && !team.activeDilemma.resolved) return;

    const starters = ROLES.map((r) => team.roster[r]).filter(
      (p): p is ProPlayer => Boolean(p)
    );
    if (starters.length === 0) return;

    const split = stage === 'SUMMER_MID' ? room.summer : room.spring;
    const row = split?.standings.find((s) => s.teamId === team.id);
    const currentWins = row?.wins ?? 0;

    const sortedByOvrDesc = [...starters].sort((a, b) => b.rating - a.rating);
    const highestStarter = sortedByOvrDesc[0];
    const lowestStarter = sortedByOvrDesc[sortedByOvrDesc.length - 1];

    const eliteCount = starters.filter((p) => p.rating >= 92).length;
    const canTradeRequest =
      (stage === 'POST_MSI' && !team.madeSpringPlayoffs) ||
      ((stage === 'SPRING_MID' || stage === 'SUMMER_MID') && currentWins <= 3);
    const canEgoClash = eliteCount >= 2 && starters.length >= 2;

    const teamIgns = new Set<string>([
      ...starters.map((p) => p.ign.toLowerCase()),
      ...team.bench.map((p) => p.ign.toLowerCase()),
    ]);
    const usedIds = this.getUsedPlayerIds(room);

    const buildTradeRequest = (): GmDilemma | null => {
      const star = highestStarter;
      const rolePool = PLAYERS_BY_ROLE[star.role].filter(
        (p) =>
          !usedIds.has(p.id) &&
          !teamIgns.has(p.ign.toLowerCase()) &&
          Math.abs(p.rating - star.rating) <= 4
      );
      const fallbackPool = PLAYERS_BY_ROLE[star.role].filter(
        (p) => !teamIgns.has(p.ign.toLowerCase()) && p.id !== star.id
      );
      const pool = rolePool.length > 0 ? rolePool : fallbackPool;
      if (pool.length === 0) return null;

      const offer = clonePlayer(pool[Math.floor(Math.random() * pool.length)]);
      star.wantsTrade = true;

      return {
        id: uid('dil'),
        type: 'TRADE_REQUEST',
        title: `Trade Request: ${star.ign} Wants Out`,
        description: `${star.ign} (${star.rating} OVR) is frustrated with the team's form and requested a trade. A rival org offered ${offer.ign} '${String(offer.year).slice(-2)} (${offer.rating} OVR) + $2.0M cash.`,
        playerId: star.id,
        playerIgn: star.ign,
        tradeOfferPlayer: offer,
        choiceA: {
          label: 'Honor Trade',
          detail: `Swap ${star.ign} for ${offer.ign} (${offer.rating} OVR) + $2.0M cash`,
          cost: 0,
        },
        choiceB: {
          label: 'Convince to Stay',
          detail:
            'Pay $1.5M loyalty bonus to keep them happy (or -2 OVR morale if unaffordable)',
          cost: 1.5,
        },
      };
    };

    const buildEgoClash = (): GmDilemma => ({
      id: uid('dil'),
      type: 'EGO_CLASH',
      title: 'Superstar Ego Clash',
      description: `Multiple 92+ OVR superstars on ${team.name} are clashing over draft priority and carry resources.`,
      playerId: highestStarter.id,
      playerIgn: highestStarter.ign,
      choiceA: {
        label: 'Back Primary Carry',
        detail: `${highestStarter.ign} +1 OVR, ${lowestStarter.ign} -1 OVR`,
        cost: 0,
      },
      choiceB: {
        label: 'Team Mediation',
        detail: 'Spend $1.0M for +0.3 Cohesion and keep everyone focused',
        cost: 1.0,
      },
    });

    const buildBootcamp = (): GmDilemma => ({
      id: uid('dil'),
      type: 'BOOTCAMP',
      title: 'Emergency Korea Bootcamp',
      description: `An opportunity opened for an intensive Seoul scrim block. It will sharpen ${lowestStarter.ign} and fire up the whole roster.`,
      playerId: lowestStarter.id,
      playerIgn: lowestStarter.ign,
      choiceA: {
        label: 'Fund Korea Bootcamp',
        detail: `Spend $2.0M: 🔥 In Form (+0.6) & ${lowestStarter.ign} +1 OVR`,
        cost: 2.0,
      },
      choiceB: {
        label: 'Stay Home',
        detail: 'Save $2.0M and gain +0.3 Cohesion',
        cost: 0,
      },
    });

    const buildAcademyProspect = (): GmDilemma => {
      const role = ROLES[Math.floor(Math.random() * ROLES.length)];
      const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
      const teamBaseAvg = Math.round(team.rating.baseAvg || 60);
      let prospect: ProPlayer;

      if (isFranchise) {
        const capOvr = Math.min(96, teamBaseAvg + 5);
        const minOvr = Math.max(50, Math.min(capOvr - 2, teamBaseAvg));
        prospect = generateRegionalRegen({
          region: room.settings.homeLeague,
          role,
          year: 2025 + room.seasonYear,
          academyLevel: team.facilities?.academy ?? 1,
          usedIgns: teamIgns,
          minOvr,
          maxOvr: capOvr,
        });
        prospect.age = randInt(17, 19);
        prospect.potential = Math.max(prospect.rating + 12, randInt(90, 96));
        prospect.scoutGrade = getScoutGrade(prospect.potential);
        prospect.scouted = true;
        prospect.isProspect = true;
        prospect.accolade = `${room.settings.homeLeague} Academy Wonderkid`;
      } else {
        const candidates = PLAYERS_BY_ROLE[role].filter(
          (p) => !usedIds.has(p.id) && !teamIgns.has(p.ign.toLowerCase())
        );
        const base =
          candidates.length > 0
            ? candidates[Math.floor(Math.random() * candidates.length)]
            : PLAYERS_BY_ROLE[role][
                Math.floor(Math.random() * PLAYERS_BY_ROLE[role].length)
              ];
        const prospectRating = 81 + Math.floor(Math.random() * 4); // 81-84
        prospect = {
          ...clonePlayer(base),
          id: `prospect-${uid('p')}`,
          rating: prospectRating,
          baseRating: prospectRating,
          dynamicDelta: 0,
          seasonsPlayed: 0,
          isProspect: true,
          accolade: 'Academy Wonderkid',
        };
      }

      return {
        id: uid('dil'),
        type: 'ACADEMY_PROSPECT',
        title: `Academy Wonderkid: ${prospect.ign}`,
        description: `Your scouts uncovered a generational ${prospect.role} prospect (${prospect.ign}, ${prospect.rating} OVR${prospect.potential ? `, ${prospect.potential} POT` : ''}) who grows fast every Dynasty year!`,
        playerId: prospect.id,
        playerIgn: prospect.ign,
        prospectPlayer: prospect,
        choiceA: {
          label: 'Promote to Bench',
          detail: `Sign ${prospect.ign} (${prospect.role}, ${prospect.rating} OVR) to your Bench`,
          cost: 0,
        },
        choiceB: {
          label: 'Sell Contract',
          detail: 'Sell prospect rights for +$2.5M to your budget',
          cost: 0,
        },
      };
    };

    const buildTier1Buyout = (): GmDilemma | null => {
      const tier = team.leagueTier ?? 1;
      if (tier !== 2 && tier !== 3) return null;
      const star = highestStarter;
      const minRating = tier === 3 ? 52 : 66;
      if (!star || star.rating < minRating) return null;
      const buyerIds =
        tier === 3
          ? room.academyLeagueTeamIds ?? []
          : room.homeLeagueTeamIds;
      const buyerOrgs = buyerIds
        .map((id) => room.teams[id])
        .filter((t): t is CompetitorTeam => Boolean(t && !t.isHuman));
      const buyer =
        buyerOrgs.length > 0
          ? buyerOrgs[Math.floor(Math.random() * buyerOrgs.length)]
          : null;
      const nextLeagueLabel =
        tier === 3
          ? ACADEMY_LEAGUE_NAMES[room.settings.homeLeague]
          : room.settings.homeLeague;
      const buyerName = buyer?.name ?? `a ${nextLeagueLabel} org`;
      // Realistic scaled buyouts: $0.8M-$1.8M in Amateur, $1.5M-$3.2M in Academy!
      const rawBuyout =
        tier === 3
          ? Math.min(1.8, Math.max(0.8, 0.8 + (star.rating - 50) * 0.08))
          : Math.min(3.2, Math.max(1.5, 1.5 + (star.rating - 64) * 0.14));
      const buyoutM = Math.round(rawBuyout * 10) / 10;

      return {
        id: uid('dil'),
        type: 'TIER1_BUYOUT',
        title: `${tier === 3 ? 'Academy' : 'Tier 1'} Buyout Offer: ${buyerName} Wants ${star.ign}`,
        description: `${buyerName} (${nextLeagueLabel}) is impressed by ${star.ign}'s breakout ${tier === 3 ? 'Amateur' : 'Academy'} split (${star.rating} OVR) and tabled an official $${buyoutM.toFixed(1)}M buyout offer.`,
        playerId: star.id,
        playerIgn: star.ign,
        buyoutOfferM: buyoutM,
        buyerTeamName: buyerName,
        choiceA: {
          label: `Accept $${buyoutM.toFixed(1)}M Buyout`,
          detail: `Sell ${star.ign} to ${buyerName} for +$${buyoutM.toFixed(1)}M cash and promote a replacement`,
          cost: 0,
        },
        choiceB: {
          label: 'Reject & Push for Promotion',
          detail: `Keep ${star.ign} for your Promotion Gauntlet run (+0.2 Team Cohesion)`,
          cost: 0,
        },
      };
    };

    let dilemma: GmDilemma | null = null;
    const roll = Math.random();
    const canBuyout =
      ((team.leagueTier === 2 && highestStarter && highestStarter.rating >= 66) ||
        (team.leagueTier === 3 && highestStarter && highestStarter.rating >= 52));
    if (canBuyout && roll < 0.45) {
      dilemma = buildTier1Buyout();
    } else if (canTradeRequest && roll < 0.55) {
      dilemma = buildTradeRequest();
    } else if (canEgoClash && roll < 0.45) {
      dilemma = buildEgoClash();
    }

    if (!dilemma) {
      const options: Array<() => GmDilemma | null> = [
        buildBootcamp,
        buildAcademyProspect,
      ];
      if (canBuyout) {
        options.push(buildTier1Buyout);
      }
      if (canTradeRequest) options.push(buildTradeRequest);
      if (canEgoClash) options.push(buildEgoClash);
      dilemma = options[Math.floor(Math.random() * options.length)]();
    }

    if (!dilemma) {
      dilemma = buildBootcamp();
    }

    team.activeDilemma = dilemma;
    this.addSystemMessage(
      room,
      `📋 GM Dilemma for ${team.name}: ${dilemma.title}`
    );
    if (dilemma.type === 'TRADE_REQUEST' && dilemma.playerIgn) {
      this.pushNews(
        room,
        'DRAMA',
        `[DRAMA] ${dilemma.playerIgn} has requested a trade out of ${team.name}!`
      );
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
      playstyle: 'OBJECTIVE_CONTROL',
      isHuman: true,
      ownerPlayerId: playerId,
      ownerName: cleanPlayer,
      connected: true,
      roster: {},
      bench: [],
      benchScoutOffer: null,
      academyScoutOffer: null,
      facilities: defaultFacilities(),
      trainingProgram: null,
      trainingUsedThisStage: false,
      trainingLog: [],
      activeShopOffer: null,
      coach: null,
      sponsor: null,
      budget: STARTING_BUDGET_M,
      rating: calculateTeamRating({}),
      draftRound: 1,
      rerollsLeft: 3,
      currentDraftOffer: null,
      preSpringTransfer: defaultPreSpringState(),
      preSummerTransfer: defaultPreSummerState(),
      activeDilemma: null,
      dilemmaHistory: [],
      mvpPoints: {},
      titles: [],
      dynastyTitles: defaultDynastyTitles(),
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
      seasonYear: 1,
      settings: {
        gameMode: 'HALL_OF_FAME',
        difficulty: 'PRO',
        homeLeague: 'LEC',
        rerollsPerPlayer: 3,
        leagueSize: 10,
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
      auction: null,
      activeMatchId: null,
      activeMatchRevealStep: 0,
      h2hRecords: [],
      dynastyHistory: [],
      hallOfFame: [],
      activeMeta: null,
      newsFeed: [],
      allProHistory: [],
      powerRankings: null,
      offerSheets: [],
      tradeOffers: [],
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
      // Allow friends to claim a disconnected human seat (e.g., after loading a Dynasty Save)
      const disconnectedSeats = room.humanTeamIds
        .map((id) => room.teams[id])
        .filter((t): t is CompetitorTeam => Boolean(t && !t.connected));
      const matchedSeat =
        disconnectedSeats.find(
          (t) =>
            t.ownerName &&
            t.ownerName.trim().toLowerCase() === cleanPlayer.toLowerCase()
        ) ?? disconnectedSeats[0];

      if (matchedSeat) {
        matchedSeat.ownerPlayerId = playerId;
        matchedSeat.ownerName = cleanPlayer;
        matchedSeat.connected = true;
        this.addSystemMessage(
          room,
          `${cleanPlayer} took over ${matchedSeat.name}'s seat.`
        );
        return room;
      }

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
      bench: [],
      benchScoutOffer: null,
      academyScoutOffer: null,
      facilities: defaultFacilities(),
      trainingProgram: null,
      trainingUsedThisStage: false,
      trainingLog: [],
      activeShopOffer: null,
      coach: null,
      sponsor: null,
      budget: STARTING_BUDGET_M,
      rating: calculateTeamRating({}),
      draftRound: 1,
      rerollsLeft: room.settings.rerollsPerPlayer,
      currentDraftOffer: null,
      preSpringTransfer: defaultPreSpringState(),
      preSummerTransfer: defaultPreSummerState(),
      activeDilemma: null,
      dilemmaHistory: [],
      mvpPoints: {},
      titles: [],
      dynastyTitles: defaultDynastyTitles(),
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
      gameMode?: GameMode;
      difficulty?: DifficultyLevel;
      homeLeague?: HomeLeague;
      rerollsPerPlayer?: number;
    }
  ): RoomState {
    const room = this.requireRoom(code);
    this.requireHost(room, playerId);
    if (room.phase !== 'LOBBY') {
      throw new Error('Room settings can only be changed in the lobby.');
    }

    if (updates.gameMode !== undefined) {
      if (
        updates.gameMode !== 'HALL_OF_FAME' &&
        updates.gameMode !== 'FRANCHISE_MANAGER'
      ) {
        throw new Error('Invalid game mode.');
      }
      room.settings.gameMode = updates.gameMode;
    }

    if (updates.difficulty !== undefined) {
      if (
        updates.difficulty !== 'STANDARD' &&
        updates.difficulty !== 'PRO' &&
        updates.difficulty !== 'NIGHTMARE'
      ) {
        throw new Error('Invalid difficulty level.');
      }
      room.settings.difficulty = updates.difficulty;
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

  public setTeamPlaystyle(
    code: string,
    playerId: string,
    playstyle: TeamPlaystyle
  ): RoomState {
    const room = this.requireRoom(code);
    const team = this.requireHumanTeam(room, playerId);
    if (!ALL_PLAYSTYLES.includes(playstyle)) {
      throw new Error('Invalid team playstyle.');
    }
    team.playstyle = playstyle;
    const meta = TEAM_PLAYSTYLES[playstyle];
    this.addSystemMessage(
      room,
      `${meta.emoji} ${team.name} shifted their gameplan to ${meta.label} (${meta.shortLabel}).`
    );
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
      team.bench = [];
      team.benchScoutOffer = null;
      team.academyScoutOffer = null;
      team.facilities = defaultFacilities();
      team.trainingProgram = null;
      team.trainingUsedThisStage = false;
      team.trainingLog = [];
      team.activeShopOffer = null;
      team.coach = null;
      team.sponsor = null;
      const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
      const diff = room.settings.difficulty ?? 'PRO';
      team.leagueTier = isFranchise ? 3 : 1;
      team.budget = isFranchise
        ? diff === 'NIGHTMARE'
          ? 8.0
          : diff === 'PRO'
            ? 10.0
            : 12.0
        : STARTING_BUDGET_M;
      team.activeDilemma = null;
      team.dilemmaHistory = [];
      team.offseason = undefined;
      team.dynastyTitles = defaultDynastyTitles();
      this.resetDynamicTeamState(team);
      this.recalcTeamRating(team);
      team.draftRound = 1;
      team.rerollsLeft = room.settings.rerollsPerPlayer;
      team.scoutReportsLeft = 5;
      team.currentDraftOffer = null;
      team.preSpringTransfer = defaultPreSpringState();
      team.preSummerTransfer = defaultPreSummerState();
      team.mvpPoints = {};
      team.titles = [];
      cleanTeams[id] = team;
    }

    room.teams = cleanTeams;
    room.homeLeagueTeamIds = [...room.humanTeamIds];
    room.seasonYear = 1;
    room.spring = null;
    room.msi = null;
    room.summer = null;
    room.worlds = null;
    room.auction = null;
    room.activeMatchId = null;
    room.activeMatchRevealStep = 0;
    room.h2hRecords = [];
    room.dynastyHistory = [];
    room.hallOfFame = [];
    room.activeMeta = null;
    room.newsFeed = [];
    room.allProHistory = [];
    room.powerRankings = null;
    room.offerSheets = [];
    room.tradeOffers = [];
    this.auctionBidYearsByRoom.delete(room.code);
    room.seasonAwards = undefined;
    room.phase = 'DRAFT';

    this.addSystemMessage(
      room,
      `Worlds Draft has begun! Spin 3 historic rosters per round to build your ${room.settings.homeLeague} superteam.`
    );

    return room;
  }

  private getStageKey(room: RoomState): string {
    return `${room.seasonYear}:${room.phase}`;
  }

  private buildAvailableBounties(team: CompetitorTeam): FlashBountyState[] {
    const tier = team.leagueTier ?? 1;
    const mult = tier === 3 ? 0.65 : tier === 2 ? 1.0 : 1.5;
    const r = (base: number) => Math.round(base * mult * 10) / 10;
    return [
      {
        id: uid('bty-win'),
        type: 'WIN_2_OF_3',
        title: 'Hot Start Sponsor Sprint',
        description: 'Win 2 of your next 3 matches to cash a flash sponsor bonus.',
        gamesTotal: 3,
        gamesPlayed: 0,
        progress: 0,
        target: 2,
        rewardM: r(1.2),
        status: 'AVAILABLE',
      },
      {
        id: uid('bty-mvp'),
        type: 'CARRY_MVP',
        title: 'Carry Spotlight Deal',
        description: 'Have your Mid or Bot laner win Match MVP in the next 3 matches.',
        gamesTotal: 3,
        gamesPlayed: 0,
        progress: 0,
        target: 1,
        rewardM: r(1.5),
        status: 'AVAILABLE',
      },
      {
        id: uid('bty-upset'),
        type: 'GIANT_KILLER',
        title: 'Underdog Upset Bounty',
        description: 'Defeat a higher-OVR opponent within your next 4 matches.',
        gamesTotal: 4,
        gamesPlayed: 0,
        progress: 0,
        target: 1,
        rewardM: r(2.0),
        status: 'AVAILABLE',
      },
    ];
  }

  private resetStageTraining(room: RoomState): void {
    const isNewSplitStart =
      room.phase === 'SPRING_REGULAR' || room.phase === 'SUMMER_REGULAR';
    for (const hid of room.humanTeamIds) {
      const t = room.teams[hid];
      if (t) {
        t.trainingUsedThisStage = false;
        t.trainingUsesThisStage = 0;
        t.benchScoutUsedThisStage = false;
        t.benchScoutsThisStage = 0;
        t.academyScoutUsedThisStage = false;
        t.academyScoutsThisStage = 0;
        t.aiSalesThisStage = 0;
        if (isNewSplitStart) {
          t.propBetsUsedThisSplit = 0;
          t.activePropBet = null;
          t.activeBounty = null;
          t.availableBounties = this.buildAvailableBounties(t);
          t.pressConference = {
            usedThisSplit: false,
            pendingTrashTalk: null,
            lastQuoteSummary: null,
          };
        }
      }
    }
  }

  private countOtherStarterImports(
    room: RoomState,
    team: CompetitorTeam,
    excludeRole: Role
  ): number {
    const home = room.settings.homeLeague;
    let count = 0;
    for (const r of ROLES) {
      if (r === excludeRole) continue;
      const p = team.roster[r];
      if (p && p.region !== home) {
        count++;
      }
    }
    return count;
  }

  private assertImportLimit(
    room: RoomState,
    team: CompetitorTeam,
    incoming: ProPlayer,
    targetRole: Role
  ): void {
    if (room.settings.gameMode !== 'FRANCHISE_MANAGER') return;
    const home = room.settings.homeLeague;
    if (incoming.region === home) return;
    if (this.countOtherStarterImports(room, team, targetRole) >= 2) {
      throw new Error(
        `Import limit reached (max 2 non-${home} starters in Franchise Manager).`
      );
    }
  }

  private getTakenIgns(
    room: RoomState,
    excludeTeamId?: string,
    includeAi = false
  ): Set<string> {
    const taken = new Set<string>();
    const teamIds = includeAi ? Object.keys(room.teams) : room.humanTeamIds;
    for (const tid of teamIds) {
      if (excludeTeamId && tid === excludeTeamId) continue;
      const t = room.teams[tid];
      if (!t) continue;
      for (const p of Object.values(t.roster)) {
        if (p) taken.add(p.ign.toLowerCase());
      }
      for (const b of t.bench ?? []) {
        if (b) taken.add(b.ign.toLowerCase());
      }
    }
    return taken;
  }

  private pickValidHistoricalTeamsForDraft(
    room: RoomState,
    team: CompetitorTeam,
    count: number,
    excludeTeamIds: Set<string>
  ): HistoricalTeam[] {
    const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
    const homeLeague = room.settings.homeLeague;
    const unfilledRoles = ROLES.filter((r) => !team.roster[r]);
    const ownIgns = new Set([
      ...Object.values(team.roster)
        .filter((p): p is ProPlayer => Boolean(p))
        .map((p) => p.ign.toLowerCase()),
      ...(team.bench ?? []).map((b) => b.ign.toLowerCase()),
    ]);

    const otherHumanPlayerIds = new Set<string>();
    const otherHumanIgns = isFranchise
      ? this.getTakenIgns(room, team.id, false)
      : new Set<string>();
    for (const hid of room.humanTeamIds) {
      if (hid === team.id) continue;
      const other = room.teams[hid];
      if (!other) continue;
      for (const p of Object.values(other.roster)) {
        if (p) otherHumanPlayerIds.add(p.id);
      }
    }

    // In Franchise Manager Tier 3 (Amateur) or Tier 2 (Academy), draft strictly from raw regional prospects!
    const currentTier = team.leagueTier ?? (isFranchise ? 3 : 1);
    if (isFranchise && (currentTier === 3 || currentTier === 2)) {
      const usedIgns = new Set<string>([...ownIgns, ...otherHumanIgns]);
      const prospectRosters: HistoricalTeam[] = [];
      for (let i = 0; i < count; i++) {
        const regenRoster = generateRegionalRegenRoster({
          region: homeLeague,
          year: 2025 + room.seasonYear,
          academyLevel: 1,
          usedIgns,
          minOvr: currentTier === 3 ? 38 : 50,
          maxOvr: currentTier === 3 ? 52 : 64,
        });
        for (const r of ROLES) {
          usedIgns.add(regenRoster.players[r].ign.toLowerCase());
        }
        prospectRosters.push(regenRoster);
      }
      return prospectRosters;
    }

    const basePool = isFranchise
      ? getModernFranchiseTeams(homeLeague, room.seasonYear, false)
      : HISTORICAL_TEAMS;
    const sourcePool = basePool.length > 0 ? basePool : HISTORICAL_TEAMS;

    const isValidTeam = (ht: HistoricalTeam): boolean =>
      unfilledRoles.some((role) => {
        const ign = ht.players[role].ign.toLowerCase();
        return !ownIgns.has(ign) && (!isFranchise || !otherHumanIgns.has(ign));
      });

    const hasUnclaimedOption = (ht: HistoricalTeam): boolean =>
      unfilledRoles.some((role) => {
        const ign = ht.players[role].ign.toLowerCase();
        return (
          !ownIgns.has(ign) &&
          !otherHumanPlayerIds.has(ht.players[role].id) &&
          (!isFranchise || !otherHumanIgns.has(ign))
        );
      });

    // In Franchise Manager, mix Current Pro Teams (up to 2) + Fresh Academy Prospect Teams (1-2)
    const targetHistoricalCount =
      isFranchise && count >= 3
        ? Math.min(count - 1, basePool.length >= 4 ? 2 : 1)
        : count;

    const preferred = shuffle(
      sourcePool.filter(
        (ht) =>
          !excludeTeamIds.has(ht.id) &&
          isValidTeam(ht) &&
          hasUnclaimedOption(ht)
      )
    );

    const picked: HistoricalTeam[] = [];
    const pickedIds = new Set<string>();

    for (const ht of preferred) {
      if (picked.length >= targetHistoricalCount) break;
      picked.push(ht);
      pickedIds.add(ht.id);
    }

    if (picked.length < targetHistoricalCount) {
      const secondary = shuffle(
        sourcePool.filter(
          (ht) => !excludeTeamIds.has(ht.id) && !pickedIds.has(ht.id) && isValidTeam(ht)
        )
      );
      for (const ht of secondary) {
        if (picked.length >= targetHistoricalCount) break;
        picked.push(ht);
        pickedIds.add(ht.id);
      }
    }

    if (picked.length < targetHistoricalCount) {
      const fallback = shuffle(
        sourcePool.filter((ht) => !pickedIds.has(ht.id) && isValidTeam(ht))
      );
      for (const ht of fallback) {
        if (picked.length >= targetHistoricalCount) break;
        picked.push(ht);
        pickedIds.add(ht.id);
      }
    }

    if (isFranchise) {
      const enrichedPicked = picked.map((ht) => {
        const players = {} as Record<Role, ProPlayer>;
        for (const r of ROLES) {
          players[r] = enrichFranchisePlayer(ht.players[r], false);
        }
        return {
          ...ht,
          players,
        };
      });

      const usedIgns = new Set<string>([...ownIgns, ...otherHumanIgns]);
      for (const ht of enrichedPicked) {
        for (const r of ROLES) {
          usedIgns.add(ht.players[r].ign.toLowerCase());
        }
      }

      while (enrichedPicked.length < count) {
        const regenRoster = generateRegionalRegenRoster({
          region: homeLeague,
          year: 2025 + room.seasonYear,
          academyLevel: 2,
          usedIgns,
        });
        for (const r of ROLES) {
          usedIgns.add(regenRoster.players[r].ign.toLowerCase());
        }
        enrichedPicked.push(regenRoster);
      }

      return enrichedPicked;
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
    const minHumanRound = Math.min(
      ...room.humanTeamIds.map((hid) => room.teams[hid]?.draftRound ?? 1)
    );
    if (team.draftRound > minHumanRound) {
      throw new Error(
        `Waiting for other managers to finish Round ${minHumanRound} before Round ${team.draftRound} opens.`
      );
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

  public scoutDraftOfferTeam(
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
    const reportsLeft = team.scoutReportsLeft ?? 0;
    if (reportsLeft <= 0) {
      throw new Error('No Scout Reports remaining for this draft.');
    }
    const target = team.currentDraftOffer.teams.find(
      (t) => t.id === historicalTeamId
    );
    if (!target) {
      throw new Error('Team not found in your current draft offer.');
    }
    const alreadyScouted = ROLES.every((r) => Boolean(target.players[r].scouted));
    if (alreadyScouted) {
      return room;
    }
    for (const r of ROLES) {
      const enriched = enrichFranchisePlayer(target.players[r], true);
      enriched.scouted = true;
      target.players[r] = enriched;
    }
    team.scoutReportsLeft = reportsLeft - 1;
    return room;
  }

  private applyDraftContract(
    team: CompetitorTeam,
    player: ProPlayer,
    role: Role,
    contractYears: 1 | 2 | 3 = 1
  ): void {
    const years: 1 | 2 | 3 = contractYears === 3 ? 3 : contractYears === 2 ? 2 : 1;
    const rawCost = getContractCost(player.rating, years);
    const cost =
      years >= 2 && hasCoachPerk(team.coach, 'CONTRACT_NEGOTIATOR')
        ? Math.round(rawCost * 0.85 * 10) / 10
        : rawCost;
    const remainingOpenAfter = ROLES.filter(
      (r) => !team.roster[r] && r !== role
    ).length;
    const minReserve = Math.round(remainingOpenAfter * 0.8 * 10) / 10;

    let actualCost = cost;
    if (team.budget - cost < minReserve - 0.001) {
      if (years === 1 && team.budget < 0.8 + minReserve && player.rating < 80) {
        actualCost = Math.max(
          0,
          Math.round((team.budget - minReserve) * 10) / 10
        );
      } else {
        throw new Error(
          `Not enough budget for a ${years}-year deal ($${cost.toFixed(1)}M). You have $${team.budget.toFixed(1)}M (need $${minReserve.toFixed(1)}M reserved for open slots).`
        );
      }
    }

    team.budget = Math.max(0, Math.round((team.budget - actualCost) * 10) / 10);
    player.contractYearsLeft = years;
    player.annualSalary = getPlayerAnnualSalary(player.rating);
  }

  public pickDraftPlayer(
    code: string,
    playerId: string,
    role: Role,
    contractYears: 1 | 2 | 3 = 1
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

    const player = clonePlayer(selectedTeam.players[role]);
    const duplicateIgn = Object.values(team.roster).some(
      (p) => p && p.ign.toLowerCase() === player.ign.toLowerCase()
    );
    if (duplicateIgn) {
      throw new Error(`${player.ign} is already on your roster!`);
    }
    if (
      room.settings.gameMode === 'FRANCHISE_MANAGER' &&
      this.getTakenIgns(room, team.id, false).has(player.ign.toLowerCase())
    ) {
      throw new Error(`${player.ign} has already been drafted by another manager!`);
    }

    this.applyDraftContract(team, player, role, contractYears);
    player.scouted = true;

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
      for (const b of team.bench ?? []) {
        if (b) used.add(b.id);
      }
    }
    return used;
  }

  private generateAiRoster(
    usedPlayerIds: Set<string>,
    targetOvr: number,
    preferredRegion?: Region,
    franchiseOpts?: {
      homeLeague: HomeLeague;
      seasonYear: number;
      excludedIgns?: Set<string>;
    }
  ): Partial<Record<Role, ProPlayer>> {
    const roster: Partial<Record<Role, ProPlayer>> = {};
    const teamIgns = new Set<string>();
    const excludedIgns = franchiseOpts?.excludedIgns;

    for (const role of ROLES) {
      if (franchiseOpts && Math.random() < 0.35) {
        const regenUsedIgns = new Set<string>([
          ...teamIgns,
          ...(excludedIgns ?? []),
        ]);
        const regen = generateRegionalRegen({
          region: franchiseOpts.homeLeague,
          role,
          year: 2025 + franchiseOpts.seasonYear,
          academyLevel: 2,
          usedIgns: regenUsedIgns,
          minOvr: Math.max(70, Math.round(targetOvr - 3)),
          maxOvr: Math.min(91, Math.round(targetOvr + 1)),
        });
        roster[role] = regen;
        teamIgns.add(regen.ign.toLowerCase());
        excludedIgns?.add(regen.ign.toLowerCase());
        usedPlayerIds.add(regen.id);
        continue;
      }

      const roleSource = franchiseOpts
        ? getModernFranchisePlayers().filter((p) => p.role === role)
        : PLAYERS_BY_ROLE[role];
      const pool = roleSource.filter(
        (p) =>
          !usedPlayerIds.has(p.id) &&
          !teamIgns.has(p.ign.toLowerCase()) &&
          (!excludedIgns || !excludedIgns.has(p.ign.toLowerCase()))
      );
      const effectivePool =
        pool.length > 0
          ? pool
          : roleSource.filter(
              (p) =>
                !teamIgns.has(p.ign.toLowerCase()) &&
                (!excludedIgns || !excludedIgns.has(p.ign.toLowerCase()))
            );
      const safePool =
        effectivePool.length > 0
          ? effectivePool
          : roleSource.filter((p) => !teamIgns.has(p.ign.toLowerCase()));

      // In Franchise Manager, AI Home League teams strongly prefer homeLeague players
      const regionScopedPool = franchiseOpts
        ? safePool.filter((p) => p.region === franchiseOpts.homeLeague)
        : [];
      const activePool =
        franchiseOpts && regionScopedPool.length > 0 && Math.random() < 0.85
          ? regionScopedPool
          : safePool;

      // Score candidates by closeness to targetOvr with jitter so rosters feel authentic
      const bandCandidates = activePool.filter(
        (p) => Math.abs(p.rating - targetOvr) <= 5
      );
      const wideCandidates =
        bandCandidates.length >= 4
          ? bandCandidates
          : activePool.filter((p) => Math.abs(p.rating - targetOvr) <= 9);
      const candidates =
        wideCandidates.length > 0 ? wideCandidates : activePool;

      // Slight preference for regional flavor (35% chance to pick matching region if available)
      let chosen: ProPlayer;
      if (preferredRegion && !franchiseOpts && Math.random() < 0.35) {
        const regMatches = candidates.filter((p) => p.region === preferredRegion);
        chosen =
          regMatches.length > 0
            ? regMatches[Math.floor(Math.random() * regMatches.length)]
            : candidates[Math.floor(Math.random() * candidates.length)];
      } else {
        chosen = candidates[Math.floor(Math.random() * candidates.length)];
      }

      roster[role] = franchiseOpts
        ? enrichFranchisePlayer(chosen)
        : clonePlayer(chosen);
      teamIgns.add(chosen.ign.toLowerCase());
      excludedIgns?.add(chosen.ign.toLowerCase());
      usedPlayerIds.add(chosen.id);
    }

    return roster;
  }

  private createAiTeam(
    org: LeagueOrgTemplate,
    usedPlayerIds: Set<string>,
    targetOvr: number,
    idPrefix: string,
    franchiseOpts?: {
      homeLeague: HomeLeague;
      seasonYear: number;
      excludedIgns?: Set<string>;
    }
  ): CompetitorTeam {
    const roster = this.generateAiRoster(
      usedPlayerIds,
      targetOvr,
      org.region,
      franchiseOpts
    );
    const aiTeam: CompetitorTeam = {
      id: `${idPrefix}-${org.tag.toLowerCase()}-${Math.random().toString(36).slice(2, 6)}`,
      name: org.name,
      tag: org.tag,
      logo: { ...org.logo },
      region: org.region,
      playstyle: getDefaultPlaystyleForRegion(
        org.region,
        Math.floor(Math.random() * 100)
      ),
      isHuman: false,
      roster,
      bench: [],
      academyScoutOffer: null,
      facilities: defaultFacilities(),
      trainingProgram: null,
      trainingUsedThisStage: false,
      trainingLog: [],
      activeShopOffer: null,
      coach: null,
      sponsor: null,
      budget: 10.0,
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
      activeDilemma: null,
      dilemmaHistory: [],
      mvpPoints: {},
      titles: [],
      dynastyTitles: defaultDynastyTitles(),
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

    // Calibrate AI roster so top AI rivals & international bosses hit their intended OVR
    if (aiTeam.rating.totalOvr < targetOvr - 1.0) {
      const capPerPlayer = Math.min(97, Math.round(targetOvr + 2));
      for (let pass = 0; pass < 8 && aiTeam.rating.totalOvr < targetOvr - 0.6; pass++) {
        let bumped = false;
        for (const r of ROLES) {
          const p = aiTeam.roster[r];
          if (p && p.rating < capPerPlayer) {
            p.rating += 1;
            p.baseRating = p.rating;
            p.potential = Math.max(p.potential ?? p.rating + 3, p.rating + 2);
            bumped = true;
          }
        }
        if (!bumped) break;
        this.recalcTeamRating(aiTeam);
      }
    }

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

    // Anchor AI team strength bands around average human OVR so Season 1 is competitive
    const humanOvrs = room.humanTeamIds
      .map((id) => room.teams[id]?.rating.totalOvr ?? 85)
      .filter((n) => n > 0);
    const avgHumanOvr =
      humanOvrs.length > 0
        ? humanOvrs.reduce((a, b) => a + b, 0) / humanOvrs.length
        : 86;
    const diffCfg = this.getDifficultyConfig(room);
    const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
    const franchiseExcludedIgns = isFranchise
      ? this.getTakenIgns(room, undefined, false)
      : undefined;
    const franchiseOpts = isFranchise
      ? {
          homeLeague,
          seasonYear: room.seasonYear,
          excludedIgns: franchiseExcludedIgns,
        }
      : undefined;

    if (isFranchise) {
      // TIER 1 MAIN LEAGUE (10 AI orgs: 74-89 OVR, top 4 coached)
      const tier1Orgs = REGIONAL_ORGS[homeLeague].slice(0, room.settings.leagueSize);
      const tier1Bands = shuffle(
        [89, 87, 85, 84, 82, 80, 78, 76, 75, 73].map((v) =>
          Math.min(93, Math.round(v + diffCfg.aiOvrBoost))
        )
      );
      const aiCoachPool = shuffle([...LEGENDARY_COACHES]);
      const tier1Ids: string[] = [];
      for (let i = 0; i < tier1Orgs.length; i++) {
        const target = tier1Bands[i] ?? 80;
        const aiTeam = this.createAiTeam(
          tier1Orgs[i],
          usedPlayerIds,
          target,
          'ai',
          franchiseOpts
        );
        aiTeam.leagueTier = 1;
        if (target >= 84 && aiCoachPool.length > 0) {
          aiTeam.coach = { ...aiCoachPool.pop()! };
          aiTeam.cohesionBonus = diffCfg.aiOvrBoost >= 2 ? 0.6 : 0.4;
          aiTeam.cohesionNotes = [`Tier 1 Org Infrastructure (+${aiTeam.cohesionBonus.toFixed(1)})`];
          this.recalcTeamRating(aiTeam);
        }
        room.teams[aiTeam.id] = aiTeam;
        tier1Ids.push(aiTeam.id);
      }
      room.homeLeagueTeamIds = tier1Ids;

      // TIER 2 ACADEMY LEAGUE (all human teams + AI Academy orgs to reach 10 teams: 52-66 OVR)
      const acadOrgPool = ACADEMY_ORGS[homeLeague];
      const nonCollidingAcad = acadOrgPool.filter(
        (org) =>
          !humanNames.has(org.name.toLowerCase()) &&
          !humanTags.has(org.tag.toLowerCase())
      );
      const fallbackAcad = acadOrgPool.filter((org) => !nonCollidingAcad.includes(org));
      // Tier 2 Academy League: 10 AI Academy orgs (54-68 OVR)
      const chosenAcadOrgs = [...nonCollidingAcad, ...fallbackAcad].slice(0, 10);
      const acadBands = shuffle(
        [67, 65, 63, 61, 60, 58, 57, 56, 54, 53].map((v) =>
          Math.min(72, Math.round(v + diffCfg.aiOvrBoost))
        )
      );

      const acadAiIds: string[] = [];
      for (let i = 0; i < chosenAcadOrgs.length; i++) {
        const target = acadBands[i] ?? 58;
        const org = chosenAcadOrgs[i];
        const roster: Partial<Record<Role, ProPlayer>> = {};
        const teamIgns = new Set<string>();
        for (const role of ROLES) {
          const regen = generateRegionalRegen({
            region: homeLeague,
            role,
            year: 2025 + room.seasonYear,
            academyLevel: 1,
            usedIgns: new Set<string>([...teamIgns, ...(franchiseExcludedIgns ?? [])]),
            minOvr: Math.max(48, target - 3),
            maxOvr: Math.min(70, target + 3),
            orgOverride: {
              name: org.name,
              short: org.tag,
              color: org.logo.primaryColor,
              accent: org.logo.accentColor,
            },
          });
          roster[role] = regen;
          teamIgns.add(regen.ign.toLowerCase());
          franchiseExcludedIgns?.add(regen.ign.toLowerCase());
          usedPlayerIds.add(regen.id);
        }
        const acadTeam: CompetitorTeam = {
          id: `acad-${org.tag.toLowerCase()}-${Math.random().toString(36).slice(2, 6)}`,
          name: org.name,
          tag: org.tag,
          logo: { ...org.logo },
          region: org.region,
          leagueTier: 2,
          playstyle: getDefaultPlaystyleForRegion(
            org.region,
            Math.floor(Math.random() * 100)
          ),
          isHuman: false,
          roster,
          bench: [],
          academyScoutOffer: null,
          facilities: defaultFacilities(),
          trainingProgram: null,
          trainingUsedThisStage: false,
          trainingLog: [],
          activeShopOffer: null,
          coach: null,
          sponsor: null,
          budget: 6.0,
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
          activeDilemma: null,
          dilemmaHistory: [],
          mvpPoints: {},
          titles: [],
          dynastyTitles: defaultDynastyTitles(),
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
        this.recalcTeamRating(acadTeam);
        room.teams[acadTeam.id] = acadTeam;
        acadAiIds.push(acadTeam.id);
      }
      room.academyLeagueTeamIds = acadAiIds;

      // Tier 3 Amateur Open Circuit: human managers start here + AI Amateur orgs (38-52 OVR!)
      const amatOrgPool = shuffle(AMATEUR_ORGS[homeLeague]);
      const nonCollidingAmat = amatOrgPool.filter(
        (org) =>
          !humanNames.has(org.name.toLowerCase()) &&
          !humanTags.has(org.tag.toLowerCase())
      );
      const fallbackAmat = amatOrgPool.filter((org) => !nonCollidingAmat.includes(org));
      const chosenAmatOrgs = [...nonCollidingAmat, ...fallbackAmat].slice(0, neededAi);
      const amatBands = shuffle(
        [51, 49, 48, 46, 45, 44, 42, 41, 39].map((v) =>
          Math.min(54, Math.round(v + diffCfg.aiOvrBoost))
        )
      );

      const amatAiIds: string[] = [];
      for (let i = 0; i < chosenAmatOrgs.length; i++) {
        const target = amatBands[i] ?? 45;
        const org = chosenAmatOrgs[i];
        const roster: Partial<Record<Role, ProPlayer>> = {};
        const teamIgns = new Set<string>();
        for (const role of ROLES) {
          const regen = generateRegionalRegen({
            region: homeLeague,
            role,
            year: 2025 + room.seasonYear,
            academyLevel: 1,
            usedIgns: new Set<string>([...teamIgns, ...(franchiseExcludedIgns ?? [])]),
            minOvr: Math.max(35, target - 3),
            maxOvr: Math.min(55, target + 3),
            orgOverride: {
              name: org.name,
              short: org.tag,
              color: org.logo.primaryColor,
              accent: org.logo.accentColor,
            },
          });
          roster[role] = regen;
          teamIgns.add(regen.ign.toLowerCase());
          franchiseExcludedIgns?.add(regen.ign.toLowerCase());
          usedPlayerIds.add(regen.id);
        }
        const amatTeam: CompetitorTeam = {
          id: `amat-${org.tag.toLowerCase()}-${Math.random().toString(36).slice(2, 6)}`,
          name: org.name,
          tag: org.tag,
          logo: { ...org.logo },
          region: org.region,
          leagueTier: 3,
          playstyle: getDefaultPlaystyleForRegion(
            org.region,
            Math.floor(Math.random() * 100)
          ),
          isHuman: false,
          roster,
          bench: [],
          academyScoutOffer: null,
          facilities: defaultFacilities(),
          trainingProgram: null,
          trainingUsedThisStage: false,
          trainingLog: [],
          activeShopOffer: null,
          coach: null,
          sponsor: null,
          budget: 3.0,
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
          activeDilemma: null,
          dilemmaHistory: [],
          mvpPoints: {},
          titles: [],
          dynastyTitles: defaultDynastyTitles(),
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
        this.recalcTeamRating(amatTeam);
        room.teams[amatTeam.id] = amatTeam;
        amatAiIds.push(amatTeam.id);
      }

      for (const hid of room.humanTeamIds) {
        if (room.teams[hid]) room.teams[hid].leagueTier = 3;
      }
      room.amateurLeagueTeamIds = [...room.humanTeamIds, ...amatAiIds];
    } else {
      const rawBands = [90, 88, 86, 84, 82, 80, 78, 76, 74].map((v) =>
        Math.min(94, Math.round(v + diffCfg.aiOvrBoost))
      );
      const targetBands = shuffle(rawBands).slice(0, chosenOrgs.length);

      const aiCoachPool = shuffle([...LEGENDARY_COACHES]);
      const aiTeamIds: string[] = [];
      for (let i = 0; i < chosenOrgs.length; i++) {
        const target = targetBands[i] ?? 85;
        const aiTeam = this.createAiTeam(
          chosenOrgs[i],
          usedPlayerIds,
          target,
          'ai',
          franchiseOpts
        );
        aiTeam.leagueTier = 1;
        if (target >= avgHumanOvr - 0.5 && aiCoachPool.length > 0) {
          aiTeam.coach = { ...aiCoachPool.pop()! };
          aiTeam.cohesionBonus = diffCfg.aiOvrBoost >= 2 ? 0.6 : 0.4;
          aiTeam.cohesionNotes = [`AI Org Infrastructure (+${aiTeam.cohesionBonus.toFixed(1)})`];
          this.recalcTeamRating(aiTeam);
        }
        room.teams[aiTeam.id] = aiTeam;
        aiTeamIds.push(aiTeam.id);
      }

      room.homeLeagueTeamIds = [...room.humanTeamIds, ...aiTeamIds];
      room.academyLeagueTeamIds = [];
      room.amateurLeagueTeamIds = [];
    }

    for (const hid of room.humanTeamIds) {
      const human = room.teams[hid];
      if (human) {
        human.preSpringTransfer = defaultPreSpringState();
        if (human.bench.length === 0) {
          const ownIgns = new Set(
            Object.values(human.roster)
              .filter((p): p is ProPlayer => Boolean(p))
              .map((p) => p.ign.toLowerCase())
          );
          if (isFranchise) {
            const randomRole = ROLES[Math.floor(Math.random() * ROLES.length)];
            const picked = generateRegionalRegen({
              region: homeLeague,
              role: randomRole,
              year: 2025 + room.seasonYear,
              academyLevel: 1,
              usedIgns: ownIgns,
              minOvr: 50,
              maxOvr: 62,
            });
            human.bench.push(picked);
            usedPlayerIds.add(picked.id);
            this.recalcTeamRating(human);
          } else {
            const benchPool = ALL_PLAYERS.filter(
              (p) =>
                p.rating >= 82 &&
                p.rating <= 85 &&
                !usedPlayerIds.has(p.id) &&
                !ownIgns.has(p.ign.toLowerCase())
            );
            const fallbackPool = ALL_PLAYERS.filter(
              (p) => !usedPlayerIds.has(p.id) && !ownIgns.has(p.ign.toLowerCase())
            );
            const pool = benchPool.length > 0 ? benchPool : fallbackPool;
            if (pool.length > 0) {
              const picked = clonePlayer(
                pool[Math.floor(Math.random() * pool.length)]
              );
              picked.isProspect = true;
              picked.benchTrait = 'PRODIGY';
              picked.contractYearsLeft = 3;
              picked.annualSalary = 2.0;
              human.bench.push(picked);
              usedPlayerIds.add(picked.id);
              this.recalcTeamRating(human);
            }
          }
        }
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

    // Pull from the human team's current league tier (Tier 3 Amateur, Tier 2 Academy, or Tier 1 Pro)
    const sourceLeagueIds =
      humanTeam.leagueTier === 3 &&
      room.amateurLeagueTeamIds &&
      room.amateurLeagueTeamIds.length > 0
        ? room.amateurLeagueTeamIds
        : humanTeam.leagueTier === 2 &&
            room.academyLeagueTeamIds &&
            room.academyLeagueTeamIds.length > 0
          ? room.academyLeagueTeamIds
          : room.homeLeagueTeamIds;
    const aiTeams = shuffle(
      sourceLeagueIds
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

    // Fill remaining slots up to 5 from tier-appropriate Free Agents
    if (options.length < 5) {
      const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
      const teamBaseAvg = Math.round(humanTeam.rating.baseAvg || 60);
      const capOvr = Math.min(97, teamBaseAvg + 5);

      if (isFranchise && (humanTeam.leagueTier === 2 || humanTeam.leagueTier === 3)) {
        while (options.length < 5) {
          const regen = generateRegionalRegen({
            region: room.settings.homeLeague,
            role,
            year: 2025 + room.seasonYear,
            academyLevel: humanTeam.facilities?.academy ?? 1,
            usedIgns: otherRoleIgns,
            minOvr: Math.max(35, Math.min(capOvr - 2, teamBaseAvg - 2)),
            maxOvr: capOvr,
          });
          otherRoleIgns.add(regen.ign.toLowerCase());
          options.push({
            player: regen,
            sourceTeamId: null,
            sourceTeamName:
              humanTeam.leagueTier === 3
                ? `${room.settings.homeLeague} Amateur FA`
                : `${room.settings.homeLeague} Academy FA`,
          });
        }
      } else {
        const usedIds = this.getUsedPlayerIds(room);
        const faSource = isFranchise
          ? getModernFranchisePlayers().filter(
              (p) => p.role === role && p.rating <= capOvr
            )
          : PLAYERS_BY_ROLE[role];
        const freeAgents = shuffle(
          faSource.filter(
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
      const swappedIn = option.sourceTeamId
        ? option.player
        : room.settings.gameMode === 'FRANCHISE_MANAGER'
          ? enrichFranchisePlayer(option.player)
          : clonePlayer(option.player);
      this.assertImportLimit(room, team, swappedIn, targetRole);
      swappedIn.contractYearsLeft = 1;
      swappedIn.annualSalary = getPlayerAnnualSalary(swappedIn.rating);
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
      } else {
        this.addToBenchIfRoom(team, swappedOut);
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
      const academyOpts =
        room.academyLeagueTeamIds && room.academyLeagueTeamIds.length >= 4
          ? {
              teamIds: room.academyLeagueTeamIds,
              leagueName: ACADEMY_LEAGUE_NAMES[room.settings.homeLeague],
            }
          : undefined;
      const amateurOpts =
        room.amateurLeagueTeamIds && room.amateurLeagueTeamIds.length >= 4
          ? {
              teamIds: room.amateurLeagueTeamIds,
              leagueName: AMATEUR_LEAGUE_NAMES[room.settings.homeLeague],
            }
          : undefined;
      room.spring = createSplitState(
        'SPRING',
        room.homeLeagueTeamIds,
        room.teams,
        academyOpts,
        amateurOpts
      );
      room.phase = 'SPRING_REGULAR';
      this.resetStageTraining(room);
      this.rollActiveMeta(room, `${room.settings.homeLeague} Spring Split`);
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

      const academyOpts =
        room.academyLeagueTeamIds && room.academyLeagueTeamIds.length >= 4
          ? {
              teamIds: room.academyLeagueTeamIds,
              leagueName: ACADEMY_LEAGUE_NAMES[room.settings.homeLeague],
            }
          : undefined;
      const amateurOpts =
        room.amateurLeagueTeamIds && room.amateurLeagueTeamIds.length >= 4
          ? {
              teamIds: room.amateurLeagueTeamIds,
              leagueName: AMATEUR_LEAGUE_NAMES[room.settings.homeLeague],
            }
          : undefined;
      room.summer = createSplitState(
        'SUMMER',
        room.homeLeagueTeamIds,
        room.teams,
        academyOpts,
        amateurOpts
      );
      room.phase = 'SUMMER_REGULAR';
      this.resetStageTraining(room);
      this.rollActiveMeta(room, `${room.settings.homeLeague} Summer Split`);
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
      const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
      let valid: HistoricalTeam[] = [];

      if (isFranchise) {
        const teamBaseAvg = Math.round(team.rating.baseAvg || 60);
        const maxOvr = Math.min(96, teamBaseAvg + 6);
        const minOvr = Math.max(35, Math.min(maxOvr - 3, teamBaseAvg - 2));
        const usedIgns = new Set<string>([
          ...this.getTakenIgns(room, team.id, false),
          ...ROLES.map((r) => team.roster[r]?.ign.toLowerCase()).filter(
            (x): x is string => Boolean(x)
          ),
        ]);

        if (team.leagueTier === 2 || team.leagueTier === 3) {
          // Amateur / Academy teams ONLY spin 5 Regional rosters (capped to team OVR + 6, zero Tier 1 superstars!)
          for (let i = 0; i < 5; i++) {
            const regenRoster = generateRegionalRegenRoster({
              region: room.settings.homeLeague,
              year: 2025 + room.seasonYear,
              academyLevel: team.facilities?.academy ?? 1,
              usedIgns,
              minOvr,
              maxOvr,
            });
            for (const r of ROLES) {
              usedIgns.add(regenRoster.players[r].ign.toLowerCase());
            }
            valid.push(regenRoster);
          }
        } else {
          // Tier 1 teams spin 5 peer/regional rosters with every player strictly capped to team OVR + 6 (no 97 Faker for a 78 OVR squad!)
          const homeAiTeams = shuffle(
            room.homeLeagueTeamIds
              .map((id) => room.teams[id])
              .filter((t): t is CompetitorTeam => Boolean(t && !t.isHuman))
          ).slice(0, 5);
          const modernPool = shuffle(
            getModernFranchisePlayers().filter(
              (p) => p.rating <= maxOvr && !usedIgns.has(p.ign.toLowerCase())
            )
          );

          for (const ai of homeAiTeams) {
            const rosterPlayers = {} as Record<Role, ProPlayer>;
            for (const role of ROLES) {
              const aiP = ai.roster[role];
              if (aiP && aiP.rating <= maxOvr && !usedIgns.has(aiP.ign.toLowerCase())) {
                rosterPlayers[role] = enrichFranchisePlayer(aiP, false);
                usedIgns.add(aiP.ign.toLowerCase());
              } else {
                const peerIdx = modernPool.findIndex(
                  (p) =>
                    p.role === role &&
                    p.rating >= minOvr &&
                    p.rating <= maxOvr &&
                    !usedIgns.has(p.ign.toLowerCase())
                );
                if (peerIdx !== -1) {
                  const picked = modernPool.splice(peerIdx, 1)[0];
                  rosterPlayers[role] = enrichFranchisePlayer(picked, false);
                  usedIgns.add(picked.ign.toLowerCase());
                } else {
                  const regen = generateRegionalRegen({
                    region: room.settings.homeLeague,
                    role,
                    year: 2025 + room.seasonYear,
                    academyLevel: team.facilities?.academy ?? 2,
                    usedIgns,
                    minOvr,
                    maxOvr,
                  });
                  rosterPlayers[role] = regen;
                  usedIgns.add(regen.ign.toLowerCase());
                }
              }
            }
            valid.push({
              id: `league-spin-${ai.id}`,
              teamName: ai.name,
              shortName: ai.tag,
              year: 2025 + room.seasonYear,
              region: ai.region,
              primaryColor: ai.logo.primaryColor,
              accentColor: ai.logo.accentColor,
              worldsResult: `${ai.region} Contender`,
              players: rosterPlayers,
            });
          }
        }
      } else {
        // Hall of Fame mode: Spin 5 distinct random HistoricalTeams (5 options instead of 3!)
        valid = shuffle(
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
      }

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

    const incoming =
      room.settings.gameMode === 'FRANCHISE_MANAGER'
        ? enrichFranchisePlayer(selectedTeam.players[role])
        : clonePlayer(selectedTeam.players[role]);
    this.assertImportLimit(room, team, incoming, role);
    incoming.contractYearsLeft = 1;
    incoming.annualSalary = getPlayerAnnualSalary(incoming.rating);
    const duplicateInOtherRole = ROLES.filter((r) => r !== role).some(
      (r) => team.roster[r]?.ign.toLowerCase() === incoming.ign.toLowerCase()
    );
    if (duplicateInOtherRole) {
      throw new Error(`${incoming.ign} is already playing another role on your roster!`);
    }
    if (
      room.settings.gameMode === 'FRANCHISE_MANAGER' &&
      this.getTakenIgns(room, team.id, false).has(incoming.ign.toLowerCase())
    ) {
      throw new Error(`${incoming.ign} is already signed by another manager!`);
    }

    const swappedOut = team.roster[role];
    team.roster[role] = incoming;
    this.addToBenchIfRoom(team, swappedOut);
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
      const swappedIn = option.sourceTeamId
        ? option.player
        : room.settings.gameMode === 'FRANCHISE_MANAGER'
          ? enrichFranchisePlayer(option.player)
          : clonePlayer(option.player);
      this.assertImportLimit(room, team, swappedIn, targetRole);
      swappedIn.contractYearsLeft = 1;
      swappedIn.annualSalary = getPlayerAnnualSalary(swappedIn.rating);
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
      } else {
        this.addToBenchIfRoom(team, swappedOut);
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

    this.updateMediaAndBetsAfterMatch(room, match);

    // Coach WIN_BONUS perk (+$0.3M extra budget on every match win)
    if (match.winnerId) {
      const winnerTeam = room.teams[match.winnerId];
      const loserId =
        match.winnerId === match.teamAId ? match.teamBId : match.teamAId;
      const loserTeam = room.teams[loserId];

      if (winnerTeam?.isHuman && hasCoachPerk(winnerTeam.coach, 'WIN_BONUS')) {
        this.awardBudget(winnerTeam, 0.15);
      }

      // Breaking News for major upsets (underdog < 35% win probability wins)
      if (winnerTeam && loserTeam) {
        const aWon = match.winnerId === match.teamAId;
        const winnerProb = aWon ? match.teamAWinProb : 1 - match.teamAWinProb;
        if (winnerProb < 0.35) {
          this.pushNews(
            room,
            'UPSET',
            `[UPSET] ${winnerTeam.name} (${Math.round(winnerProb * 100)}% odds) shocks ${loserTeam.name} (${match.scoreA}-${match.scoreB}) in ${match.label}!`
          );
        }
      }
    }

    // Clear one-series freshSubBoost on starters who just played and rest fatigued bench players
    for (const tid of [match.teamAId, match.teamBId]) {
      const t = room.teams[tid];
      if (!t) continue;
      for (const r of ROLES) {
        const sp = t.roster[r];
        if (sp && sp.freshSubBoost) {
          sp.freshSubBoost = false;
        }
      }
      for (const bp of t.bench ?? []) {
        if (bp.fatigued) {
          bp.fatigued = false;
        }
      }
    }
  }

  private updateMediaAndBetsAfterMatch(room: RoomState, match: MatchSeries): void {
    if (!match.winnerId) return;
    const participants = [
      { id: match.teamAId, myOvr: match.teamAOvr, oppOvr: match.teamBOvr },
      { id: match.teamBId, myOvr: match.teamBOvr, oppOvr: match.teamAOvr },
    ];

    for (const part of participants) {
      const team = room.teams[part.id];
      if (!team || !team.isHuman) continue;
      const won = match.winnerId === team.id;

      // 1. Track Active 5-Game Prop Bet
      if (team.activePropBet && team.activePropBet.status === 'ACTIVE') {
        const bet = team.activePropBet;
        bet.gamesPlayed += 1;
        if (won) bet.winsSoFar += 1;
        const gamesLeft = bet.gamesTotal - bet.gamesPlayed;
        if (bet.winsSoFar >= bet.targetWins) {
          bet.status = 'WON';
          this.awardBudget(team, bet.payoutM);
          this.addSystemMessage(
            room,
            `🎰 PROP BET CASHED! ${team.name} hit ${bet.winsSoFar}/${bet.gamesTotal} wins and won +$${bet.payoutM.toFixed(1)}M (${bet.multiplier}x)!`
          );
          this.pushNews(
            room,
            'AWARD',
            `[CALLED SHOT] ${team.name} nailed their ${bet.targetWins}-win stretch bet for +$${bet.payoutM.toFixed(1)}M!`
          );
        } else if (bet.winsSoFar + gamesLeft < bet.targetWins) {
          bet.status = 'LOST';
          this.addSystemMessage(
            room,
            `🎰 Prop Bet Missed: ${team.name} finished ${bet.winsSoFar}/${bet.gamesPlayed} (needed ${bet.targetWins}) and lost their $${bet.stakeM.toFixed(1)}M stake.`
          );
        }
      }

      // 2. Track Active Flash Sponsor Bounty
      if (team.activeBounty && team.activeBounty.status === 'ACTIVE') {
        const b = team.activeBounty;
        b.gamesPlayed += 1;
        if (b.type === 'WIN_2_OF_3' && won) {
          b.progress += 1;
        } else if (
          b.type === 'CARRY_MVP' &&
          match.mvpPlayer &&
          match.mvpPlayer.teamId === team.id
        ) {
          const isMidOrAdc =
            team.roster.MID?.id === match.mvpPlayer.id ||
            team.roster.ADC?.id === match.mvpPlayer.id;
          if (isMidOrAdc) b.progress += 1;
        } else if (b.type === 'GIANT_KILLER' && won && part.oppOvr > part.myOvr + 0.2) {
          b.progress += 1;
        }

        if (b.progress >= b.target) {
          b.status = 'COMPLETED';
          this.awardBudget(team, b.rewardM);
          team.availableBounties = this.buildAvailableBounties(team);
          this.addSystemMessage(
            room,
            `🤝 BOUNTY COMPLETED! ${team.name} cleared "${b.title}" for +$${b.rewardM.toFixed(1)}M!`
          );
        } else if (b.gamesPlayed >= b.gamesTotal) {
          b.status = 'FAILED';
          team.availableBounties = this.buildAvailableBounties(team);
          this.addSystemMessage(
            room,
            `🤝 Flash Bounty expired: ${team.name} missed "${b.title}".`
          );
        }
      }

      // 3. Resolve Pending Trash-Talk Press Conference Quote
      if (
        team.pressConference?.pendingTrashTalk &&
        !team.pressConference.pendingTrashTalk.resolved
      ) {
        const tt = team.pressConference.pendingTrashTalk;
        tt.resolved = true;
        if (won) {
          this.awardBudget(team, tt.bonusM);
          team.formBonus = Math.min(0.6, Math.round(((team.formBonus ?? 0) + 0.4) * 10) / 10);
          team.formNotes = [...(team.formNotes ?? []), '🎙️ Backed Up Trash Talk (+0.4)'];
          this.recalcTeamRating(team);
          this.addSystemMessage(
            room,
            `🎙️ BACKED IT UP! ${team.name} won after talking trash — viral sponsor hype earns +$${tt.bonusM.toFixed(1)}M & +0.4 Form!`
          );
          this.pushNews(
            room,
            'DRAMA',
            `[VIRAL] ${team.name} backed up their spicy press conference quote with a huge win (+$${tt.bonusM.toFixed(1)}M)!`
          );
        } else {
          team.formBonus = Math.max(0, Math.round(((team.formBonus ?? 0) - 0.2) * 10) / 10);
          this.recalcTeamRating(team);
          this.addSystemMessage(
            room,
            `🎙️ MEMED ON REDDIT! ${team.name} lost right after trash-talking in press — sponsor hype fizzled.`
          );
          this.pushNews(
            room,
            'DRAMA',
            `[BACKFIRED] ${team.name}'s trash talk aged poorly after a tough loss!`
          );
        }
      }
    }
  }

  public placePropBet(
    code: string,
    playerId: string,
    targetWins: 3 | 4 | 5,
    stakeM: number
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'SPRING_REGULAR' && room.phase !== 'SUMMER_REGULAR') {
      throw new Error('Prop Bets can only be placed during the Regular Season.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (team.activePropBet && team.activePropBet.status === 'ACTIVE') {
      throw new Error('You already have an active 5-game Prop Bet running.');
    }
    const used = team.propBetsUsedThisSplit ?? 0;
    if (used >= 3) {
      throw new Error('You have used all 3 Prop Bets for this split.');
    }
    const cleanStake = Math.round(Number(stakeM) * 10) / 10;
    if (!Number.isFinite(cleanStake) || cleanStake < 0.5 || cleanStake > 3.0) {
      throw new Error('Stake must be between $0.5M and $3.0M.');
    }
    if (team.budget < cleanStake - 0.001) {
      throw new Error(`Not enough budget ($${cleanStake.toFixed(1)}M required).`);
    }
    const mult = targetWins === 5 ? 3.8 : targetWins === 4 ? 2.4 : 1.6;
    const payoutM = Math.round(cleanStake * mult * 10) / 10;

    this.awardBudget(team, -cleanStake);
    team.propBetsUsedThisSplit = used + 1;
    team.activePropBet = {
      id: uid('bet'),
      targetWins,
      gamesTotal: 5,
      gamesPlayed: 0,
      winsSoFar: 0,
      stakeM: cleanStake,
      multiplier: mult,
      payoutM,
      status: 'ACTIVE',
    };

    this.addSystemMessage(
      room,
      `🎰 ${team.name} staked $${cleanStake.toFixed(1)}M on winning ${targetWins}/5 upcoming games (potential +$${payoutM.toFixed(1)}M)!`
    );
    return room;
  }

  public acceptFlashBounty(
    code: string,
    playerId: string,
    bountyId: string
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'SPRING_REGULAR' && room.phase !== 'SUMMER_REGULAR') {
      throw new Error('Flash Sponsor Bounties are only available during Regular Season.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (team.activeBounty && team.activeBounty.status === 'ACTIVE') {
      throw new Error('Finish your current active Flash Bounty first.');
    }
    if (!team.availableBounties || team.availableBounties.length === 0) {
      team.availableBounties = this.buildAvailableBounties(team);
    }
    const chosen = team.availableBounties.find((b) => b.id === bountyId);
    if (!chosen) {
      throw new Error('Selected bounty not found.');
    }
    team.activeBounty = { ...chosen, status: 'ACTIVE', gamesPlayed: 0, progress: 0 };
    this.addSystemMessage(
      room,
      `🤝 ${team.name} accepted Flash Bounty: "${chosen.title}" (+$${chosen.rewardM.toFixed(1)}M reward)!`
    );
    return room;
  }

  public answerPressConference(
    code: string,
    playerId: string,
    stance: 'TRASH_TALK' | 'HYPE_ROOKIE' | 'HUMBLE'
  ): RoomState {
    const room = this.requireRoom(code);
    if (
      room.phase !== 'SPRING_REGULAR' &&
      room.phase !== 'SPRING_PLAYOFFS' &&
      room.phase !== 'SUMMER_REGULAR' &&
      room.phase !== 'SUMMER_PLAYOFFS'
    ) {
      throw new Error('Press Conferences are available during Spring and Summer splits.');
    }
    const team = this.requireHumanTeam(room, playerId);
    const pc = team.pressConference ?? {
      usedThisSplit: false,
      pendingTrashTalk: null,
      lastQuoteSummary: null,
    };
    if (pc.usedThisSplit) {
      throw new Error('You already held your Press Conference for this split.');
    }

    const tier = team.leagueTier ?? 1;
    const tierScale = tier === 3 ? 0.7 : tier === 2 ? 1.0 : 1.4;
    pc.usedThisSplit = true;

    if (stance === 'TRASH_TALK') {
      const bonusM = Math.round(1.4 * tierScale * 10) / 10;
      pc.pendingTrashTalk = { bonusM, resolved: false };
      pc.lastQuoteSummary = `🔥 Trash-talked the league! Win your next match for +$${bonusM.toFixed(1)}M & +0.4 Form.`;
      this.pushNews(
        room,
        'DRAMA',
        `[PRESS] ${team.name} fires shots in media day: "Nobody in this league can touch us!"`
      );
      this.addSystemMessage(
        room,
        `🎙️ ${team.name} fired shots at the press conference! Win their next match for +$${bonusM.toFixed(1)}M viral sponsor bonus.`
      );
    } else if (stance === 'HYPE_ROOKIE') {
      const cashM = Math.round(0.5 * tierScale * 10) / 10;
      this.awardBudget(team, cashM);
      const starters = ROLES.map((r) => team.roster[r]).filter(
        (p): p is ProPlayer => Boolean(p)
      );
      starters.sort((a, b) => (a.age ?? 22) - (b.age ?? 22));
      const rookie = starters[0];
      let boostedText = '';
      if (rookie && rookie.rating < Math.min(99, rookie.potential ?? 96)) {
        const gain = adjustPlayerRating(rookie, 1, false);
        if (gain > 0) {
          this.recalcTeamRating(team);
          boostedText = ` & ${rookie.ign} surged +1 OVR (${rookie.rating})!`;
        }
      }
      pc.lastQuoteSummary = `🌟 Hyped ${rookie?.ign ?? 'your rookie'}: +$${cashM.toFixed(1)}M spotlight${boostedText}`;
      this.addSystemMessage(
        room,
        `🎙️ ${team.name} hyped up ${rookie?.ign ?? 'their rookie'} to the press (+$${cashM.toFixed(1)}M${boostedText}).`
      );
    } else {
      const cashM = Math.round(0.6 * tierScale * 10) / 10;
      this.awardBudget(team, cashM);
      team.cohesionBonus = Math.min(
        1.0,
        Math.round(((team.cohesionBonus ?? 0) + 0.2) * 10) / 10
      );
      team.cohesionNotes = [...(team.cohesionNotes ?? []), '🎙️ PR Unity (+0.2)'];
      this.recalcTeamRating(team);
      pc.lastQuoteSummary = `🛡️ PR Safe quote: +$${cashM.toFixed(1)}M sponsor bonus & +0.2 Cohesion.`;
      this.addSystemMessage(
        room,
        `🎙️ ${team.name} kept it classy in press (+$${cashM.toFixed(1)}M sponsor payout & +0.2 Team Cohesion).`
      );
    }

    team.pressConference = pc;
    return room;
  }

  private applyMidSplitFatigue(room: RoomState): void {
    const diffCfg = this.getDifficultyConfig(room);
    for (const hid of room.humanTeamIds) {
      const team = room.teams[hid];
      if (!team) continue;
      const starters = ROLES.map((r) => team.roster[r]).filter(
        (p): p is ProPlayer => Boolean(p)
      );
      if (starters.length === 0) continue;

      // Fatigue check (players focused on MENTAL are resistant)
      if (Math.random() < 0.45) {
        const freshStarters = starters.filter(
          (p) => !p.fatigued && p.trainingFocus !== 'MENTAL'
        );
        if (freshStarters.length > 0) {
          const picked =
            freshStarters[Math.floor(Math.random() * freshStarters.length)];
          picked.fatigued = true;
          this.addSystemMessage(
            room,
            `😓 ${team.name}'s ${picked.ign} (${picked.role}) is fatigued (-2 OVR until rested or Recovery camp)!`
          );
        }
      }

      // Form slump check (scaled by Difficulty; MENTAL focus protects against slumps)
      if (Math.random() < diffCfg.slumpChance) {
        const slumpable = starters.filter(
          (p) => !p.slumped && p.trainingFocus !== 'MENTAL'
        );
        if (slumpable.length > 0) {
          const picked = slumpable[Math.floor(Math.random() * slumpable.length)];
          picked.slumped = true;
          this.addSystemMessage(
            room,
            `📉 ${team.name}'s ${picked.ign} (${picked.role}) hit a cold streak / form slump (-2 OVR until rested or Recovery camp)!`
          );
          this.pushNews(
            room,
            'META',
            `[SLUMP] ${picked.ign} (${team.name}) struggling on the new patch (-2 OVR slump)!`
          );
        }
      }

      this.recalcTeamRating(team);
    }
    this.refreshPendingMatchesAndStandings(room);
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
            room.teams[current.teamBId],
            room.activeMeta
          );
          sp.schedule[r][idx] = completed;
          sp.standings = applyMatchToStandings(sp.standings, completed, room.teams);
          this.recordMvpAndH2H(room, completed);
          if (completed.winnerId) {
            const winTeam = room.teams[completed.winnerId];
            if (winTeam?.isHuman) {
              this.awardBudget(winTeam, 0.15);
            }
          }
          if (r === 3 && sp.schedule[3].every((m) => m.status === 'COMPLETED')) {
            for (const hid of room.humanTeamIds) {
              const ht = room.teams[hid];
              if (ht) this.maybeTriggerDilemma(room, ht, 'SPRING_MID');
            }
          }
          if (r === 4 && sp.schedule[4].every((m) => m.status === 'COMPLETED')) {
            this.applyMidSplitFatigue(room);
          }
          this.syncSplitCurrentRound(sp);
          return { match: completed, wasAlreadyCompleted: false };
        }
      }

      const playoffRes = this.tryCompletePlayoffMatch(room, sp, matchId, 1);
      if (playoffRes) return playoffRes;

      if (sp.academy) {
        for (let r = 0; r < sp.academy.schedule.length; r++) {
          const idx = sp.academy.schedule[r].findIndex((m) => m.id === matchId);
          if (idx !== -1) {
            const current = sp.academy.schedule[r][idx];
            if (current.status === 'COMPLETED') {
              return { match: current, wasAlreadyCompleted: true };
            }
            const completed = simulateMatchSeries(
              current,
              room.teams[current.teamAId],
              room.teams[current.teamBId],
              room.activeMeta
            );
            sp.academy.schedule[r][idx] = completed;
            sp.academy.standings = applyMatchToStandings(
              sp.academy.standings,
              completed,
              room.teams
            );
            this.recordMvpAndH2H(room, completed);
            if (completed.winnerId) {
              const winTeam = room.teams[completed.winnerId];
              if (winTeam?.isHuman) {
                this.awardBudget(winTeam, 0.12);
              }
            }
            const nextPending = sp.academy.schedule.findIndex((rd) =>
              rd.some((m) => m.status !== 'COMPLETED')
            );
            sp.academy.currentRound =
              nextPending === -1 ? sp.academy.totalRounds : nextPending + 1;
            return { match: completed, wasAlreadyCompleted: false };
          }
        }
        const acadPlayoffRes = this.tryCompletePlayoffMatch(room, sp, matchId, 2);
        if (acadPlayoffRes) return acadPlayoffRes;
      }

      if (sp.amateur) {
        for (let r = 0; r < sp.amateur.schedule.length; r++) {
          const idx = sp.amateur.schedule[r].findIndex((m) => m.id === matchId);
          if (idx !== -1) {
            const current = sp.amateur.schedule[r][idx];
            if (current.status === 'COMPLETED') {
              return { match: current, wasAlreadyCompleted: true };
            }
            const completed = simulateMatchSeries(
              current,
              room.teams[current.teamAId],
              room.teams[current.teamBId],
              room.activeMeta
            );
            sp.amateur.schedule[r][idx] = completed;
            sp.amateur.standings = applyMatchToStandings(
              sp.amateur.standings,
              completed,
              room.teams
            );
            this.recordMvpAndH2H(room, completed);
            if (completed.winnerId) {
              const winTeam = room.teams[completed.winnerId];
              if (winTeam?.isHuman) {
                this.awardBudget(winTeam, 0.1);
              }
            }
            const nextPending = sp.amateur.schedule.findIndex((rd) =>
              rd.some((m) => m.status !== 'COMPLETED')
            );
            sp.amateur.currentRound =
              nextPending === -1 ? sp.amateur.totalRounds : nextPending + 1;
            return { match: completed, wasAlreadyCompleted: false };
          }
        }
        const amatPlayoffRes = this.tryCompletePlayoffMatch(room, sp, matchId, 3);
        if (amatPlayoffRes) return amatPlayoffRes;
      }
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
            room.teams[current.teamBId],
            room.activeMeta
          );
          su.schedule[r][idx] = completed;
          su.standings = applyMatchToStandings(su.standings, completed, room.teams);
          this.recordMvpAndH2H(room, completed);
          if (completed.winnerId) {
            const winTeam = room.teams[completed.winnerId];
            if (winTeam?.isHuman) {
              this.awardBudget(winTeam, 0.15);
            }
          }
          if (r === 3 && su.schedule[3].every((m) => m.status === 'COMPLETED')) {
            for (const hid of room.humanTeamIds) {
              const ht = room.teams[hid];
              if (ht) this.maybeTriggerDilemma(room, ht, 'SUMMER_MID');
            }
          }
          if (r === 4 && su.schedule[4].every((m) => m.status === 'COMPLETED')) {
            this.applyMidSplitFatigue(room);
          }
          this.syncSplitCurrentRound(su);
          return { match: completed, wasAlreadyCompleted: false };
        }
      }

      const playoffRes = this.tryCompletePlayoffMatch(room, su, matchId, 1);
      if (playoffRes) return playoffRes;

      if (su.academy) {
        for (let r = 0; r < su.academy.schedule.length; r++) {
          const idx = su.academy.schedule[r].findIndex((m) => m.id === matchId);
          if (idx !== -1) {
            const current = su.academy.schedule[r][idx];
            if (current.status === 'COMPLETED') {
              return { match: current, wasAlreadyCompleted: true };
            }
            const completed = simulateMatchSeries(
              current,
              room.teams[current.teamAId],
              room.teams[current.teamBId],
              room.activeMeta
            );
            su.academy.schedule[r][idx] = completed;
            su.academy.standings = applyMatchToStandings(
              su.academy.standings,
              completed,
              room.teams
            );
            this.recordMvpAndH2H(room, completed);
            if (completed.winnerId) {
              const winTeam = room.teams[completed.winnerId];
              if (winTeam?.isHuman) {
                this.awardBudget(winTeam, 0.12);
              }
            }
            const nextPending = su.academy.schedule.findIndex((rd) =>
              rd.some((m) => m.status !== 'COMPLETED')
            );
            su.academy.currentRound =
              nextPending === -1 ? su.academy.totalRounds : nextPending + 1;
            return { match: completed, wasAlreadyCompleted: false };
          }
        }
        const acadPlayoffRes = this.tryCompletePlayoffMatch(room, su, matchId, 2);
        if (acadPlayoffRes) return acadPlayoffRes;
      }

      if (su.amateur) {
        for (let r = 0; r < su.amateur.schedule.length; r++) {
          const idx = su.amateur.schedule[r].findIndex((m) => m.id === matchId);
          if (idx !== -1) {
            const current = su.amateur.schedule[r][idx];
            if (current.status === 'COMPLETED') {
              return { match: current, wasAlreadyCompleted: true };
            }
            const completed = simulateMatchSeries(
              current,
              room.teams[current.teamAId],
              room.teams[current.teamBId],
              room.activeMeta
            );
            su.amateur.schedule[r][idx] = completed;
            su.amateur.standings = applyMatchToStandings(
              su.amateur.standings,
              completed,
              room.teams
            );
            this.recordMvpAndH2H(room, completed);
            if (completed.winnerId) {
              const winTeam = room.teams[completed.winnerId];
              if (winTeam?.isHuman) {
                this.awardBudget(winTeam, 0.1);
              }
            }
            const nextPending = su.amateur.schedule.findIndex((rd) =>
              rd.some((m) => m.status !== 'COMPLETED')
            );
            su.amateur.currentRound =
              nextPending === -1 ? su.amateur.totalRounds : nextPending + 1;
            return { match: completed, wasAlreadyCompleted: false };
          }
        }
        const amatPlayoffRes = this.tryCompletePlayoffMatch(room, su, matchId, 3);
        if (amatPlayoffRes) return amatPlayoffRes;
      }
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
            room.teams[current.teamBId],
            room.activeMeta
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
    matchId: string,
    tier: 1 | 2 | 3 = 1
  ): { match: MatchSeries; wasAlreadyCompleted: boolean } | null {
    const p =
      tier === 3
        ? split.amateur?.playoffs
        : tier === 2
          ? split.academy?.playoffs
          : split.playoffs;
    if (!p) return null;
    const isSpring = split.name === 'SPRING';
    const stage = isSpring ? 'SPRING_PLAYOFFS' : 'SUMMER_PLAYOFFS';
    const prefix = `${isSpring ? 'spring' : 'summer'}${tier === 3 ? '-amat' : tier === 2 ? '-acad' : ''}`;

    const simBracketSlot = (
      slot:
        | 'upperQf1'
        | 'upperQf2'
        | 'semifinal1'
        | 'semifinal2'
        | 'upperFinals'
        | 'lowerRound1'
        | 'lowerRound1A'
        | 'lowerRound1B'
        | 'lowerRound2'
        | 'lowerFinals'
    ): { match: MatchSeries; wasAlreadyCompleted: boolean } | null => {
      const m = p[slot];
      if (!m || m.id !== matchId) return null;
      if (m.status === 'COMPLETED') {
        return { match: m, wasAlreadyCompleted: true };
      }
      const completed = simulateMatchSeries(
        m,
        room.teams[m.teamAId],
        room.teams[m.teamBId],
        room.activeMeta
      );
      p[slot] = completed;
      this.recordMvpAndH2H(room, completed);
      this.maybeCreateSplitFinals(room, split, stage, prefix, tier);
      return { match: completed, wasAlreadyCompleted: false };
    };

    for (const slot of [
      'upperQf1',
      'upperQf2',
      'semifinal1',
      'semifinal2',
      'upperFinals',
      'lowerRound1',
      'lowerRound1A',
      'lowerRound1B',
      'lowerRound2',
      'lowerFinals',
    ] as const) {
      const res = simBracketSlot(slot);
      if (res) return res;
    }

    if (p.finals?.id === matchId) {
      if (p.finals.status === 'COMPLETED') {
        return { match: p.finals, wasAlreadyCompleted: true };
      }
      p.finals = simulateMatchSeries(
        p.finals,
        room.teams[p.finals.teamAId],
        room.teams[p.finals.teamBId],
        room.activeMeta
      );
      this.recordMvpAndH2H(room, p.finals);

      const champId = p.finals.winnerId!;
      const runnerId =
        champId === p.finals.teamAId ? p.finals.teamBId : p.finals.teamAId;
      p.championId = champId;
      p.runnerUpId = runnerId;

      if (tier === 2 || tier === 3) {
        p.qualifiedIds = [champId, runnerId];
        const champTeam = room.teams[champId];
        const runnerTeam = room.teams[runnerId];
        const subLeagueName =
          tier === 3
            ? split.amateur?.leagueName ?? 'Amateur'
            : split.academy?.leagueName ?? 'Academy';
        const nextTierName =
          tier === 3
            ? ACADEMY_LEAGUE_NAMES[room.settings.homeLeague]
            : `Tier 1 ${room.settings.homeLeague}`;
        if (champTeam?.isHuman) this.awardBudget(champTeam, tier === 3 ? 0.6 : 1.0);
        if (runnerTeam?.isHuman) this.awardBudget(runnerTeam, tier === 3 ? 0.3 : 0.5);
        this.addSystemMessage(
          room,
          isSpring
            ? `🏆 ${champTeam?.name ?? champId} wins ${subLeagueName} Spring Playoffs (${p.finals.scoreA}-${p.finals.scoreB})!`
            : `🏆 ${champTeam?.name ?? champId} wins ${subLeagueName} Summer Playoffs (${p.finals.scoreA}-${p.finals.scoreB}) and clinches AUTOMATIC PROMOTION to ${nextTierName}!`
        );
        return { match: p.finals, wasAlreadyCompleted: false };
      }

      const title = `${room.settings.homeLeague} ${
        isSpring ? 'Spring' : 'Summer'
      } Champion`;
      const champTeam = room.teams[champId];
      const runnerTeam = room.teams[runnerId];
      if (champTeam && !champTeam.titles.includes(title)) {
        champTeam.titles.push(title);
      }
      if (champTeam) {
        if (isSpring) {
          champTeam.dynastyTitles.spring += 1;
        } else {
          champTeam.dynastyTitles.summer += 1;
        }
        if (champTeam.isHuman) {
          this.awardBudget(champTeam, 2.0);
          this.addSystemMessage(
            room,
            `💰 ${champTeam.name} earned +$2.0M for winning ${isSpring ? 'Spring' : 'Summer'} Playoffs!`
          );
        }
      }
      if (runnerTeam?.isHuman) {
        this.awardBudget(runnerTeam, 1.0);
        this.addSystemMessage(
          room,
          `💰 ${runnerTeam.name} earned +$1.0M as ${isSpring ? 'Spring' : 'Summer'} Playoffs Runner-Up.`
        );
      }
      this.applyChampionshipDynamicRatings(room, champTeam, p.finals);

      if (isSpring) {
        p.qualifiedIds = [champId, runnerId];
        if (champTeam) {
          champTeam.wonSpringSplit = true;
          this.recomputeCohesion(champTeam);
        }
        this.refreshPendingMatchesAndStandings(room);
      } else {
        // Top 4 finishers qualify for Worlds: Champion, Runner-Up, Lower Finals loser, Lower R2 loser
        const top4Worlds = new Set<string>([champId, runnerId]);
        if (p.lowerFinals?.winnerId) {
          const lfLoser =
            p.lowerFinals.winnerId === p.lowerFinals.teamAId
              ? p.lowerFinals.teamBId
              : p.lowerFinals.teamAId;
          top4Worlds.add(lfLoser);
        }
        if (p.lowerRound2?.winnerId) {
          const lr2Loser =
            p.lowerRound2.winnerId === p.lowerRound2.teamAId
              ? p.lowerRound2.teamBId
              : p.lowerRound2.teamAId;
          top4Worlds.add(lr2Loser);
        }
        if (p.semifinal1) {
          top4Worlds.add(p.semifinal1.teamAId);
          top4Worlds.add(p.semifinal1.teamBId);
        }
        if (p.semifinal2) {
          top4Worlds.add(p.semifinal2.teamAId);
          top4Worlds.add(p.semifinal2.teamBId);
        }
        p.qualifiedIds = Array.from(top4Worlds).slice(0, 4);
      }

      this.addSystemMessage(
        room,
        `${champTeam.name} wins the ${room.settings.homeLeague} ${
          isSpring ? 'Spring' : 'Summer'
        } Championship (${p.finals.scoreA}-${p.finals.scoreB})!`
      );
      this.pushNews(
        room,
        'AWARD',
        `[CHAMPION] ${champTeam.name} lifts the ${room.settings.homeLeague} ${
          isSpring ? 'Spring' : 'Summer'
        } Trophy (${p.finals.scoreA}-${p.finals.scoreB})!`
      );

      return { match: p.finals, wasAlreadyCompleted: false };
    }

    return null;
  }

  private maybeCreateSplitFinals(
    room: RoomState,
    split: SplitState,
    stage: 'SPRING_PLAYOFFS' | 'SUMMER_PLAYOFFS',
    prefix: string,
    tier: 1 | 2 | 3 = 1
  ): void {
    const p =
      tier === 3
        ? split.amateur?.playoffs
        : tier === 2
          ? split.academy?.playoffs
          : split.playoffs;
    if (!p) return;
    const is6Team = Boolean(p.upperQf1 && p.upperQf2);

    if (is6Team) {
      // Step 1: Upper QF1 (#3 vs #6) & Upper QF2 (#4 vs #5) done -> Upper Semifinals (#1 vs W(QF2), #2 vs W(QF1))
      if (
        p.upperQf1?.status === 'COMPLETED' &&
        p.upperQf2?.status === 'COMPLETED' &&
        p.upperQf1.winnerId &&
        p.upperQf2.winnerId &&
        p.byeTeamIds &&
        p.byeTeamIds.length >= 2
      ) {
        if (!p.semifinal1) {
          p.semifinal1 = createPendingMatch({
            id: `${prefix}-sf-1`,
            stage,
            label: 'Upper SF 1 (#1 Seed vs QF2 Winner)',
            roundIndex: 1,
            bestOf: 5,
            teamA: room.teams[p.byeTeamIds[0]],
            teamB: room.teams[p.upperQf2.winnerId],
          });
        }
        if (!p.semifinal2) {
          p.semifinal2 = createPendingMatch({
            id: `${prefix}-sf-2`,
            stage,
            label: 'Upper SF 2 (#2 Seed vs QF1 Winner)',
            roundIndex: 1,
            bestOf: 5,
            teamA: room.teams[p.byeTeamIds[1]],
            teamB: room.teams[p.upperQf1.winnerId],
          });
        }
      }

      // Step 2: Upper Semifinals done -> Upper Finals + Lower R1A & Lower R1B
      if (
        p.semifinal1?.status === 'COMPLETED' &&
        p.semifinal2?.status === 'COMPLETED' &&
        p.semifinal1.winnerId &&
        p.semifinal2.winnerId &&
        p.upperQf1?.winnerId &&
        p.upperQf2?.winnerId
      ) {
        const wSf1 = p.semifinal1.winnerId;
        const lSf1 =
          wSf1 === p.semifinal1.teamAId ? p.semifinal1.teamBId : p.semifinal1.teamAId;
        const wSf2 = p.semifinal2.winnerId;
        const lSf2 =
          wSf2 === p.semifinal2.teamAId ? p.semifinal2.teamBId : p.semifinal2.teamAId;
        const lQf1 =
          p.upperQf1.winnerId === p.upperQf1.teamAId ? p.upperQf1.teamBId : p.upperQf1.teamAId;
        const lQf2 =
          p.upperQf2.winnerId === p.upperQf2.teamAId ? p.upperQf2.teamBId : p.upperQf2.teamAId;

        if (!p.upperFinals) {
          p.upperFinals = createPendingMatch({
            id: `${prefix}-upper-finals`,
            stage,
            label: 'Upper Bracket Finals',
            roundIndex: 2,
            bestOf: 5,
            teamA: room.teams[wSf1],
            teamB: room.teams[wSf2],
          });
        }
        if (!p.lowerRound1A) {
          p.lowerRound1A = createPendingMatch({
            id: `${prefix}-lower-r1a`,
            stage,
            label: 'Lower Round 1A (Elimination)',
            roundIndex: 2,
            bestOf: 5,
            teamA: room.teams[lSf1],
            teamB: room.teams[lQf1],
          });
        }
        if (!p.lowerRound1B) {
          p.lowerRound1B = createPendingMatch({
            id: `${prefix}-lower-r1b`,
            stage,
            label: 'Lower Round 1B (Elimination)',
            roundIndex: 2,
            bestOf: 5,
            teamA: room.teams[lSf2],
            teamB: room.teams[lQf2],
          });
        }
      }

      // Step 3: Lower R1A & Lower R1B done -> Lower Round 2
      if (
        !p.lowerRound2 &&
        p.lowerRound1A?.status === 'COMPLETED' &&
        p.lowerRound1B?.status === 'COMPLETED' &&
        p.lowerRound1A.winnerId &&
        p.lowerRound1B.winnerId
      ) {
        p.lowerRound2 = createPendingMatch({
          id: `${prefix}-lower-r2`,
          stage,
          label: 'Lower Round 2 (Elimination)',
          roundIndex: 3,
          bestOf: 5,
          teamA: room.teams[p.lowerRound1A.winnerId],
          teamB: room.teams[p.lowerRound1B.winnerId],
        });
      }

      // Step 4: Upper Finals & Lower R2 done -> Lower Bracket Finals
      if (
        !p.lowerFinals &&
        p.upperFinals?.status === 'COMPLETED' &&
        p.lowerRound2?.status === 'COMPLETED' &&
        p.upperFinals.winnerId &&
        p.lowerRound2.winnerId
      ) {
        const upperLoser =
          p.upperFinals.winnerId === p.upperFinals.teamAId
            ? p.upperFinals.teamBId
            : p.upperFinals.teamAId;
        p.lowerFinals = createPendingMatch({
          id: `${prefix}-lower-finals`,
          stage,
          label: 'Lower Bracket Finals (Elimination)',
          roundIndex: 4,
          bestOf: 5,
          teamA: room.teams[upperLoser],
          teamB: room.teams[p.lowerRound2.winnerId],
        });
      }

      // Step 5: Upper Finals & Lower Finals done -> Grand Finals
      if (
        !p.finals &&
        p.upperFinals?.status === 'COMPLETED' &&
        p.lowerFinals?.status === 'COMPLETED' &&
        p.upperFinals.winnerId &&
        p.lowerFinals.winnerId
      ) {
        p.finals = createPendingMatch({
          id: `${prefix}-finals`,
          stage,
          label: 'Grand Finals',
          roundIndex: 5,
          bestOf: 5,
          teamA: room.teams[p.upperFinals.winnerId],
          teamB: room.teams[p.lowerFinals.winnerId],
        });
      }
      return;
    }

    // Legacy 4-team double-elim fallback
    if (
      p.semifinal1?.status === 'COMPLETED' &&
      p.semifinal2?.status === 'COMPLETED' &&
      p.semifinal1.winnerId &&
      p.semifinal2.winnerId
    ) {
      const w1 = p.semifinal1.winnerId;
      const l1 =
        w1 === p.semifinal1.teamAId ? p.semifinal1.teamBId : p.semifinal1.teamAId;
      const w2 = p.semifinal2.winnerId;
      const l2 =
        w2 === p.semifinal2.teamAId ? p.semifinal2.teamBId : p.semifinal2.teamAId;

      if (!p.upperFinals) {
        p.upperFinals = createPendingMatch({
          id: `${prefix}-upper-finals`,
          stage,
          label: 'Upper Bracket Finals',
          roundIndex: 1,
          bestOf: 5,
          teamA: room.teams[w1],
          teamB: room.teams[w2],
        });
      }
      if (!p.lowerRound1) {
        p.lowerRound1 = createPendingMatch({
          id: `${prefix}-lower-r1`,
          stage,
          label: 'Lower Bracket R1 (Elimination)',
          roundIndex: 1,
          bestOf: 5,
          teamA: room.teams[l1],
          teamB: room.teams[l2],
        });
      }
    }

    if (
      !p.lowerFinals &&
      p.upperFinals?.status === 'COMPLETED' &&
      p.lowerRound1?.status === 'COMPLETED' &&
      p.upperFinals.winnerId &&
      p.lowerRound1.winnerId
    ) {
      const upperLoser =
        p.upperFinals.winnerId === p.upperFinals.teamAId
          ? p.upperFinals.teamBId
          : p.upperFinals.teamAId;
      p.lowerFinals = createPendingMatch({
        id: `${prefix}-lower-finals`,
        stage,
        label: 'Lower Bracket Finals (Elimination)',
        roundIndex: 2,
        bestOf: 5,
        teamA: room.teams[upperLoser],
        teamB: room.teams[p.lowerRound1.winnerId],
      });
    }

    if (
      !p.finals &&
      p.upperFinals?.status === 'COMPLETED' &&
      p.lowerFinals?.status === 'COMPLETED' &&
      p.upperFinals.winnerId &&
      p.lowerFinals.winnerId
    ) {
      p.finals = createPendingMatch({
        id: `${prefix}-finals`,
        stage,
        label: 'Grand Finals',
        roundIndex: 3,
        bestOf: 5,
        teamA: room.teams[p.upperFinals.winnerId],
        teamB: room.teams[p.lowerFinals.winnerId],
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
        room.teams[current.teamBId],
        room.activeMeta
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
        for (const qf of msi.quarterfinals) {
          const wt = qf.winnerId ? room.teams[qf.winnerId] : undefined;
          if (wt?.isHuman) {
            this.awardBudget(wt, 1.0);
            this.addSystemMessage(
              room,
              `💰 ${wt.name} earned +$1.0M for reaching MSI Semifinals!`
            );
          }
        }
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
        room.teams[current.teamBId],
        room.activeMeta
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
        for (const sf of msi.semifinals) {
          const wt = sf.winnerId ? room.teams[sf.winnerId] : undefined;
          if (wt?.isHuman) {
            this.awardBudget(wt, 1.5);
            this.addSystemMessage(
              room,
              `💰 ${wt.name} earned +$1.5M for reaching MSI Grand Finals!`
            );
          }
        }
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
        room.teams[msi.finals.teamBId],
        room.activeMeta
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
        champTeam.dynastyTitles.msi += 1;
        champTeam.msiDeepRun = true;
        champTeam.wonMsi = true;
        this.recomputeCohesion(champTeam);
        if (champTeam.isHuman) {
          this.awardBudget(champTeam, 3.0);
          this.addSystemMessage(
            room,
            `💰 ${champTeam.name} earned +$3.0M for winning MSI!`
          );
        }
      }
      this.applyChampionshipDynamicRatings(room, champTeam, msi.finals);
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
      this.pushNews(
        room,
        'AWARD',
        `[CHAMPION] ${champTeam.name} conquers MSI (${msi.finals.scoreA}-${msi.finals.scoreB})!`
      );
      this.applyMidSplitFatigue(room);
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
        room.teams[current.teamBId],
        room.activeMeta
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
        for (const qf of worlds.quarterfinals) {
          const wt = qf.winnerId ? room.teams[qf.winnerId] : undefined;
          if (wt?.isHuman) {
            this.awardBudget(wt, 2.0);
            this.addSystemMessage(
              room,
              `💰 ${wt.name} earned +$2.0M for reaching Worlds Semifinals!`
            );
          }
        }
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
        room.teams[current.teamBId],
        room.activeMeta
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
        for (const sf of worlds.semifinals) {
          const wt = sf.winnerId ? room.teams[sf.winnerId] : undefined;
          if (wt?.isHuman) {
            this.awardBudget(wt, 3.0);
            this.addSystemMessage(
              room,
              `💰 ${wt.name} earned +$3.0M for reaching Worlds Grand Finals!`
            );
          }
        }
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
        room.teams[worlds.finals.teamBId],
        room.activeMeta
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
      if (champTeam) {
        champTeam.dynastyTitles.worlds += 1;
        if (champTeam.isHuman) {
          this.awardBudget(champTeam, 5.0);
          this.addSystemMessage(
            room,
            `💰 ${champTeam.name} earned +$5.0M for winning the World Championship!`
          );
          this.paySponsorIfEligible(
            room,
            champTeam,
            'DYNASTY',
            'Worlds Championship'
          );
        }
      }
      this.applyChampionshipDynamicRatings(room, champTeam, worlds.finals);

      worlds.worldsMvp = this.computeWorldsMvp(room, worlds);

      this.addSystemMessage(
        room,
        `${champTeam.name} ARE YOUR WORLD CHAMPIONS (${worlds.finals.scoreA}-${worlds.finals.scoreB})!`
      );
      this.pushNews(
        room,
        'AWARD',
        `[CHAMPION] ${champTeam.name} ARE WORLD CHAMPIONS (${worlds.finals.scoreA}-${worlds.finals.scoreB})!`
      );
      return { match: worlds.finals, wasAlreadyCompleted: false };
    }

    // Check End-of-Season Academy Promotion Gauntlet matches
    if (worlds.academyGauntlet) {
      const g = worlds.academyGauntlet;
      if (g.semifinal.id === matchId) {
        if (g.semifinal.status === 'COMPLETED') {
          return { match: g.semifinal, wasAlreadyCompleted: true };
        }
        g.semifinal = simulateMatchSeries(
          g.semifinal,
          room.teams[g.semifinal.teamAId],
          room.teams[g.semifinal.teamBId],
          room.activeMeta
        );
        this.recordMvpAndH2H(room, g.semifinal);
        if (!g.final && g.semifinal.winnerId) {
          g.final = createPendingMatch({
            id: 'acad-gauntlet-final',
            stage: 'WORLDS_KNOCKOUT',
            label: 'Promotion Gauntlet Final (#2 vs SF Winner)',
            roundIndex: 1,
            bestOf: 5,
            teamA: room.teams[g.seed2TeamId],
            teamB: room.teams[g.semifinal.winnerId],
          });
        }
        return { match: g.semifinal, wasAlreadyCompleted: false };
      }
      if (g.final?.id === matchId) {
        if (g.final.status === 'COMPLETED') {
          return { match: g.final, wasAlreadyCompleted: true };
        }
        g.final = simulateMatchSeries(
          g.final,
          room.teams[g.final.teamAId],
          room.teams[g.final.teamBId],
          room.activeMeta
        );
        this.recordMvpAndH2H(room, g.final);
        g.gauntletWinnerId = g.final.winnerId;
        const winner = g.gauntletWinnerId ? room.teams[g.gauntletWinnerId] : null;
        if (winner) {
          this.addSystemMessage(
            room,
            `🚀 ${winner.name} wins the ${g.leagueName} Promotion Gauntlet (${g.final.scoreA}-${g.final.scoreB}) and clinches PROMOTION to Tier 1 ${room.settings.homeLeague}!`
          );
          this.pushNews(
            room,
            'AWARD',
            `[PROMOTION GAUNTLET] ${winner.name} wins the ${g.leagueName} Gauntlet and earns promotion to ${room.settings.homeLeague}!`
          );
        }
        return { match: g.final, wasAlreadyCompleted: false };
      }
    }

    // Check End-of-Season Amateur -> Academy Promotion Gauntlet matches
    if (worlds.amateurGauntlet) {
      const g = worlds.amateurGauntlet;
      if (g.semifinal.id === matchId) {
        if (g.semifinal.status === 'COMPLETED') {
          return { match: g.semifinal, wasAlreadyCompleted: true };
        }
        g.semifinal = simulateMatchSeries(
          g.semifinal,
          room.teams[g.semifinal.teamAId],
          room.teams[g.semifinal.teamBId],
          room.activeMeta
        );
        this.recordMvpAndH2H(room, g.semifinal);
        if (!g.final && g.semifinal.winnerId) {
          g.final = createPendingMatch({
            id: 'amat-gauntlet-final',
            stage: 'WORLDS_KNOCKOUT',
            label: 'Amateur Promotion Gauntlet Final (#2 vs SF Winner)',
            roundIndex: 1,
            bestOf: 5,
            teamA: room.teams[g.seed2TeamId],
            teamB: room.teams[g.semifinal.winnerId],
          });
        }
        return { match: g.semifinal, wasAlreadyCompleted: false };
      }
      if (g.final?.id === matchId) {
        if (g.final.status === 'COMPLETED') {
          return { match: g.final, wasAlreadyCompleted: true };
        }
        g.final = simulateMatchSeries(
          g.final,
          room.teams[g.final.teamAId],
          room.teams[g.final.teamBId],
          room.activeMeta
        );
        this.recordMvpAndH2H(room, g.final);
        g.gauntletWinnerId = g.final.winnerId;
        const winner = g.gauntletWinnerId ? room.teams[g.gauntletWinnerId] : null;
        if (winner) {
          this.addSystemMessage(
            room,
            `🚀 ${winner.name} wins the ${g.leagueName} Promotion Gauntlet (${g.final.scoreA}-${g.final.scoreB}) and clinches PROMOTION to Tier 2 ${ACADEMY_LEAGUE_NAMES[room.settings.homeLeague]}!`
          );
          this.pushNews(
            room,
            'AWARD',
            `[AMATEUR GAUNTLET] ${winner.name} wins the ${g.leagueName} Gauntlet and earns promotion to ${ACADEMY_LEAGUE_NAMES[room.settings.homeLeague]}!`
          );
        }
        return { match: g.final, wasAlreadyCompleted: false };
      }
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

  private findMatchById(room: RoomState, matchId: string): MatchSeries | null {
    const checkSplit = (split?: SplitState | null): MatchSeries | null => {
      if (!split) return null;
      for (const round of split.schedule) {
        const hit = round.find((m) => m.id === matchId);
        if (hit) return hit;
      }
      const p = split.playoffs;
      const pMatches = [
        p.upperQf1,
        p.upperQf2,
        p.semifinal1,
        p.semifinal2,
        p.upperFinals,
        p.lowerRound1,
        p.lowerRound1A,
        p.lowerRound1B,
        p.lowerRound2,
        p.lowerFinals,
        p.finals,
      ];
      for (const m of pMatches) {
        if (m && m.id === matchId) return m;
      }
      if (split.academy) {
        for (const round of split.academy.schedule) {
          const hit = round.find((m) => m.id === matchId);
          if (hit) return hit;
        }
        const ap = split.academy.playoffs;
        const apMatches = [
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
          ap.finals,
        ];
        for (const m of apMatches) {
          if (m && m.id === matchId) return m;
        }
      }
      if (split.amateur) {
        for (const round of split.amateur.schedule) {
          const hit = round.find((m) => m.id === matchId);
          if (hit) return hit;
        }
        const amp = split.amateur.playoffs;
        const ampMatches = [
          amp.upperQf1, amp.upperQf2, amp.semifinal1, amp.semifinal2,
          amp.upperFinals, amp.lowerRound1, amp.lowerRound1A, amp.lowerRound1B,
          amp.lowerRound2, amp.lowerFinals, amp.finals,
        ];
        for (const m of ampMatches) {
          if (m && m.id === matchId) return m;
        }
      }
      return null;
    };

    const sHit = checkSplit(room.spring) ?? checkSplit(room.summer);
    if (sHit) return sHit;

    if (room.msi) {
      for (const m of [
        ...room.msi.quarterfinals,
        ...room.msi.semifinals,
        ...(room.msi.finals ? [room.msi.finals] : []),
      ]) {
        if (m.id === matchId) return m;
      }
    }

    if (room.worlds) {
      for (const g of room.worlds.groups) {
        const hit = g.matches.find((m) => m.id === matchId);
        if (hit) return hit;
      }
      for (const m of [
        ...room.worlds.quarterfinals,
        ...room.worlds.semifinals,
        ...(room.worlds.finals ? [room.worlds.finals] : []),
        ...(room.worlds.academyGauntlet
          ? [
              room.worlds.academyGauntlet.semifinal,
              ...(room.worlds.academyGauntlet.final
                ? [room.worlds.academyGauntlet.final]
                : []),
            ]
          : []),
        ...(room.worlds.amateurGauntlet
          ? [
              room.worlds.amateurGauntlet.semifinal,
              ...(room.worlds.amateurGauntlet.final
                ? [room.worlds.amateurGauntlet.final]
                : []),
            ]
          : []),
      ]) {
        if (m.id === matchId) return m;
      }
    }
    return null;
  }

  private buildSmiteDuel(
    room: RoomState,
    teamA: CompetitorTeam,
    teamB: CompetitorTeam
  ): SmiteDuelState {
    const startHp = 4600;
    const smiteThreshold = 1200;
    // Generate crisp, punchy Baron/Elder HP drop keyframes (~3.4s total, no sluggish slow-mo!)
    const keyframes: Array<{ ms: number; hp: number }> = [{ ms: 0, hp: startHp }];
    let curMs = 0;
    let curHp = startHp;
    while (curHp > 0) {
      const stepMs = randInt(140, 240);
      curMs += stepMs;
      const isBurst = Math.random() < 0.32;
      const dmg = isBurst ? randInt(420, 640) : randInt(210, 340);
      curHp = Math.max(0, curHp - dmg);
      keyframes.push({ ms: curMs, hp: curHp });
      if (curMs > 4600) {
        keyframes.push({ ms: curMs + 200, hp: 0 });
        break;
      }
    }

    // Find exact ms when HP first crosses <= smiteThreshold
    let crossMs = curMs;
    for (let i = 1; i < keyframes.length; i++) {
      const prev = keyframes[i - 1];
      const curr = keyframes[i];
      if (curr.hp <= smiteThreshold) {
        const span = Math.max(1, prev.hp - curr.hp);
        const frac = Math.max(0, Math.min(1, (prev.hp - smiteThreshold) / span));
        crossMs = Math.round(prev.ms + (curr.ms - prev.ms) * frac);
        break;
      }
    }

    const evalHpAtMs = (ms: number): number => {
      if (ms <= 0) return startHp;
      for (let i = 1; i < keyframes.length; i++) {
        const prev = keyframes[i - 1];
        const curr = keyframes[i];
        if (ms <= curr.ms) {
          const frac = (ms - prev.ms) / Math.max(1, curr.ms - prev.ms);
          return Math.round(prev.hp - (prev.hp - curr.hp) * frac);
        }
      }
      return 0;
    };

    const makeAiSmite = (aiTeam: CompetitorTeam): SmiteAttempt => {
      const jglOvr = aiTeam.roster.JGL?.rating ?? aiTeam.rating.baseAvg ?? 70;
      const diff = room.settings.difficulty ?? 'PRO';
      const diffMod = diff === 'NIGHTMARE' ? -45 : diff === 'STANDARD' ? 75 : 0;
      // Realistic AI jungler reaction window: 190ms-420ms after crossing 1200 HP (with rare 12% early panic!)
      if (Math.random() < 0.12) {
        const earlyMs = Math.max(200, crossMs - randInt(70, 220));
        return {
          hpAtClick: evalHpAtMs(earlyMs),
          ms: earlyMs,
          early: true,
          missed: false,
        };
      }
      const skillBonus = Math.round((jglOvr - 70) * 2.2);
      const reactionMs = Math.max(
        140,
        randInt(240, 420) - skillBonus + diffMod
      );
      const clickMs = crossMs + reactionMs;
      const hpAtClick = evalHpAtMs(clickMs);
      return {
        hpAtClick,
        ms: clickMs,
        early: hpAtClick > smiteThreshold,
        missed: hpAtClick <= 0,
      };
    };

    const now = Date.now();
    const isPvP = Boolean(teamA.isHuman && teamB.isHuman);
    return {
      status: isPvP ? 'READY_CHECK' : 'WAITING',
      objective: Math.random() < 0.65 ? 'BARON' : 'ELDER',
      startHp,
      smiteThreshold,
      keyframes,
      startedAt: isPvP ? now : now + 2600,
      serverNow: now,
      readySides: {
        A: !teamA.isHuman,
        B: !teamB.isHuman,
      },
      smiteAttempts: {
        A: teamA.isHuman ? null : makeAiSmite(teamA),
        B: teamB.isHuman ? null : makeAiSmite(teamB),
      },
      winnerSide: null,
    };
  }

  public playMatch(
    code: string,
    playerId: string,
    matchId: string,
    watchLive: boolean
  ): RoomState {
    const room = this.requireRoom(code);
    this.requireHumanTeam(room, playerId);

    const existing = this.findMatchById(room, matchId);
    if (watchLive && existing && existing.status === 'PENDING' && existing.bestOf === 5) {
      const teamA = room.teams[existing.teamAId];
      const teamB = room.teams[existing.teamBId];
      const hasHuman = Boolean(teamA?.isHuman || teamB?.isHuman);
      const isPvP = Boolean(teamA?.isHuman && teamB?.isHuman);
      const ovrGap = Math.abs(
        (teamA?.rating.totalOvr ?? existing.teamAOvr) -
          (teamB?.rating.totalOvr ?? existing.teamBOvr)
      );
      if (hasHuman && (isPvP || ovrGap <= 3.5)) {
        existing.status = 'LIVE';
        existing.smiteDuel = this.buildSmiteDuel(room, teamA, teamB);
        room.activeMatchId = existing.id;
        room.activeMatchRevealStep = 0;
        return room;
      }
    }

    if (
      watchLive &&
      existing &&
      existing.status === 'LIVE' &&
      existing.smiteDuel &&
      existing.smiteDuel.status !== 'RESOLVED'
    ) {
      room.activeMatchId = existing.id;
      return room;
    }

    const { match } = this.findAndApplyCompletedMatch(room, matchId);

    if (watchLive) {
      room.activeMatchId = match.id;
      room.activeMatchRevealStep = 0;
    }

    return room;
  }

  private finalizeSmiteDuel(room: RoomState, match: MatchSeries): void {
    const duel = match.smiteDuel;
    if (!duel || duel.status === 'RESOLVED') return;
    const teamA = room.teams[match.teamAId];
    const teamB = room.teams[match.teamBId];
    const attA = duel.smiteAttempts.A ?? { hpAtClick: 0, ms: 99999, early: false, missed: true };
    const attB = duel.smiteAttempts.B ?? { hpAtClick: 0, ms: 99999, early: false, missed: true };
    duel.smiteAttempts.A = attA;
    duel.smiteAttempts.B = attB;

    const cleanA = !attA.early && !attA.missed;
    const cleanB = !attB.early && !attB.missed;
    let winnerSide: 'A' | 'B' | null = null;
    if (cleanA && !cleanB) {
      winnerSide = 'A';
    } else if (cleanB && !cleanA) {
      winnerSide = 'B';
    } else if (cleanA && cleanB) {
      winnerSide = attA.ms <= attB.ms ? 'A' : 'B';
    }

    duel.status = 'RESOLVED';
    duel.winnerSide = winnerSide;
    const objLabel = duel.objective === 'ELDER' ? 'ELDER DRAGON' : 'BARON NASHOR';
    if (winnerSide) {
      const winTeam = winnerSide === 'A' ? teamA : teamB;
      const winAtt = winnerSide === 'A' ? attA : attB;
      duel.summaryText = `⚡ ${objLabel} SMITE SECURED! ${winTeam?.name ?? winnerSide} smited at ${winAtt.hpAtClick.toLocaleString()} HP (+3.0 OVR Clutch Edge!)`;
      this.addSystemMessage(room, duel.summaryText);
    } else {
      duel.summaryText = `💥 50-50 ${objLabel} SCRAMBLE! Both junglers mistimed Smite — Bo5 plays out even!`;
      this.addSystemMessage(room, duel.summaryText);
    }

    this.findAndApplyCompletedMatch(room, match.id);
    room.activeMatchId = match.id;
    room.activeMatchRevealStep = 0;
  }

  public forceResolveExpiredSmite(code: string, matchId: string): RoomState | null {
    const room = this.rooms.get(code.trim().toUpperCase());
    if (!room) return null;
    const match = this.findMatchById(room, matchId);
    if (!match || match.status === 'COMPLETED' || !match.smiteDuel || match.smiteDuel.status !== 'WAITING') {
      return null;
    }
    this.finalizeSmiteDuel(room, match);
    return room;
  }

  public submitSmiteAttempt(
    code: string,
    playerId: string,
    matchId: string,
    payload: { hpAtClick?: number; ms?: number; skip?: boolean; ready?: boolean }
  ): RoomState {
    const room = this.requireRoom(code);
    const humanTeam = this.requireHumanTeam(room, playerId);
    const match = this.findMatchById(room, matchId);
    if (!match) {
      throw new Error(`Match ${matchId} not found.`);
    }
    if (match.status === 'COMPLETED' || !match.smiteDuel || match.smiteDuel.status === 'RESOLVED') {
      return room;
    }

    const duel = match.smiteDuel;

    if (payload.skip) {
      duel.status = 'RESOLVED';
      duel.winnerSide = null;
      duel.summaryText = 'Smite Duel skipped — playing the Bo5 straight up.';
      this.findAndApplyCompletedMatch(room, matchId);
      room.activeMatchId = matchId;
      room.activeMatchRevealStep = 0;
      return room;
    }

    const side: 'A' | 'B' | null =
      match.teamAId === humanTeam.id
        ? 'A'
        : match.teamBId === humanTeam.id
          ? 'B'
          : null;
    if (!side) {
      throw new Error('Only a participating manager can Smite in this duel.');
    }

    if (payload.ready) {
      if (duel.status === 'READY_CHECK') {
        duel.readySides = duel.readySides ?? { A: false, B: false };
        duel.readySides[side] = true;
        if (duel.readySides.A && duel.readySides.B) {
          const now = Date.now();
          duel.status = 'WAITING';
          duel.serverNow = now;
          duel.startedAt = now + 2600;
        }
      }
      return room;
    }

    if (duel.status !== 'WAITING') {
      return room;
    }

    if (!duel.smiteAttempts[side]) {
      const hpAtClick = Math.max(0, Math.round(Number(payload.hpAtClick ?? 0)));
      const ms = Math.max(0, Math.round(Number(payload.ms ?? 0)));
      duel.smiteAttempts[side] = {
        hpAtClick,
        ms,
        early: hpAtClick > duel.smiteThreshold,
        missed: hpAtClick <= 0,
      };
    }

    const attA = duel.smiteAttempts.A;
    const attB = duel.smiteAttempts.B;
    const maxKfMs = duel.keyframes[duel.keyframes.length - 1]?.ms ?? 4500;
    const expired = Date.now() > duel.startedAt + maxKfMs + 1500;

    if ((attA && attB) || expired) {
      this.finalizeSmiteDuel(room, match);
    }

    return room;
  }

  private getPendingFromPlayoffs(p?: SplitState['playoffs'] | null): MatchSeries[] {
    if (!p) return [];
    const qfs = [p.upperQf1, p.upperQf2].filter(
      (m): m is MatchSeries => Boolean(m && m.status !== 'COMPLETED')
    );
    if (qfs.length > 0) return qfs;
    const r0 = [p.semifinal1, p.semifinal2].filter(
      (m): m is MatchSeries => Boolean(m && m.status !== 'COMPLETED')
    );
    if (r0.length > 0) return r0;
    const r1 = [p.upperFinals, p.lowerRound1, p.lowerRound1A, p.lowerRound1B].filter(
      (m): m is MatchSeries => Boolean(m && m.status !== 'COMPLETED')
    );
    if (r1.length > 0) return r1;
    if (p.lowerRound2 && p.lowerRound2.status !== 'COMPLETED') {
      return [p.lowerRound2];
    }
    if (p.lowerFinals && p.lowerFinals.status !== 'COMPLETED') {
      return [p.lowerFinals];
    }
    return p.finals && p.finals.status !== 'COMPLETED' ? [p.finals] : [];
  }

  private getPendingMatchesForCurrentRound(room: RoomState): MatchSeries[] {
    switch (room.phase) {
      case 'SPRING_REGULAR': {
        const sp = room.spring;
        if (!sp) return [];
        const collectReg = (sched: MatchSeries[][], curRound: number): MatchSeries[] => {
          const roundMatches = sched[curRound - 1] ?? [];
          const pending = roundMatches.filter((m) => m.status !== 'COMPLETED');
          if (pending.length > 0) return pending;
          for (const rd of sched) {
            const p = rd.filter((m) => m.status !== 'COMPLETED');
            if (p.length > 0) return p;
          }
          return [];
        };
        return [
          ...collectReg(sp.schedule, sp.currentRound),
          ...(sp.academy ? collectReg(sp.academy.schedule, sp.academy.currentRound) : []),
          ...(sp.amateur ? collectReg(sp.amateur.schedule, sp.amateur.currentRound) : []),
        ];
      }
      case 'SPRING_PLAYOFFS': {
        return [
          ...this.getPendingFromPlayoffs(room.spring?.playoffs),
          ...this.getPendingFromPlayoffs(room.spring?.academy?.playoffs),
          ...this.getPendingFromPlayoffs(room.spring?.amateur?.playoffs),
        ];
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
        const collectReg = (sched: MatchSeries[][], curRound: number): MatchSeries[] => {
          const roundMatches = sched[curRound - 1] ?? [];
          const pending = roundMatches.filter((m) => m.status !== 'COMPLETED');
          if (pending.length > 0) return pending;
          for (const rd of sched) {
            const p = rd.filter((m) => m.status !== 'COMPLETED');
            if (p.length > 0) return p;
          }
          return [];
        };
        return [
          ...collectReg(su.schedule, su.currentRound),
          ...(su.academy ? collectReg(su.academy.schedule, su.academy.currentRound) : []),
          ...(su.amateur ? collectReg(su.amateur.schedule, su.amateur.currentRound) : []),
        ];
      }
      case 'SUMMER_PLAYOFFS': {
        return [
          ...this.getPendingFromPlayoffs(room.summer?.playoffs),
          ...this.getPendingFromPlayoffs(room.summer?.academy?.playoffs),
          ...this.getPendingFromPlayoffs(room.summer?.amateur?.playoffs),
        ];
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
        const gauntletPending: MatchSeries[] = [];
        if (w.academyGauntlet) {
          if (w.academyGauntlet.semifinal.status !== 'COMPLETED') {
            gauntletPending.push(w.academyGauntlet.semifinal);
          } else if (
            w.academyGauntlet.final &&
            w.academyGauntlet.final.status !== 'COMPLETED'
          ) {
            gauntletPending.push(w.academyGauntlet.final);
          }
        }
        if (w.amateurGauntlet) {
          if (w.amateurGauntlet.semifinal.status !== 'COMPLETED') {
            gauntletPending.push(w.amateurGauntlet.semifinal);
          } else if (
            w.amateurGauntlet.final &&
            w.amateurGauntlet.final.status !== 'COMPLETED'
          ) {
            gauntletPending.push(w.amateurGauntlet.final);
          }
        }
        const qfs = w.quarterfinals.filter((m) => m.status !== 'COMPLETED');
        if (qfs.length > 0) return [...qfs, ...gauntletPending];
        const sfs = w.semifinals.filter((m) => m.status !== 'COMPLETED');
        if (sfs.length > 0) return [...sfs, ...gauntletPending];
        const fin = w.finals && w.finals.status !== 'COMPLETED' ? [w.finals] : [];
        return [...fin, ...gauntletPending];
      }
      default:
        return [];
    }
  }

  public simCurrentRound(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    this.requireHumanTeam(room, playerId);

    if (room.phase === 'WORLDS_KNOCKOUT') {
      const anyHumanInWorlds = Boolean(
        room.worlds &&
          room.humanTeamIds.some((hid) =>
            room.worlds!.participantIds.includes(hid)
          )
      );
      if (anyHumanInWorlds) {
        throw new Error(
          'Worlds Knockout matches must be played one by one so you never accidentally skip the bracket.'
        );
      }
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
      const anyHumanInWorlds = Boolean(
        room.worlds &&
          room.humanTeamIds.some((hid) =>
            room.worlds!.participantIds.includes(hid)
          )
      );
      if (anyHumanInWorlds) {
        throw new Error(
          'Worlds Knockout matches must be played one by one so you never accidentally skip the bracket.'
        );
      }
    }

    // Loop up to 30 iterations to finish all rounds/bracket layers in current stage
    for (let guard = 0; guard < 30; guard++) {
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

    // Clear previous season's international teams (preserving Tier 1, Tier 2 Academy, and Tier 3 Amateur teams!)
    const academySet = new Set(room.academyLeagueTeamIds ?? []);
    const amateurSet = new Set(room.amateurLeagueTeamIds ?? []);
    for (const tid of Object.keys(room.teams)) {
      if (
        !room.homeLeagueTeamIds.includes(tid) &&
        !academySet.has(tid) &&
        !amateurSet.has(tid) &&
        !room.teams[tid]?.isHuman
      ) {
        delete room.teams[tid];
      }
    }

    const usedPlayerIds = this.getUsedPlayerIds(room);

    // Shuffle regional org pools so MSI qualifiers vary each season
    const lckPool = shuffle(REGIONAL_ORGS.LCK);
    const lplPool = shuffle(REGIONAL_ORGS.LPL);
    const lecPool = shuffle(REGIONAL_ORGS.LEC);
    const lcsPool = shuffle(REGIONAL_ORGS.LCS);
    const minorPool = shuffle(MINOR_REGION_ORGS);

    const diffCfg = this.getDifficultyConfig(room);
    const b = diffCfg.bossOvrBoost;
    // 6 international teams: true LCK/LPL juggernaut bosses + other major + minor region
    const plan: Array<{ org: LeagueOrgTemplate; targetOvr: number; isBoss?: boolean }> = [];

    if (homeLeague === 'LEC' || homeLeague === 'LCS') {
      const otherWestPool = homeLeague === 'LEC' ? lcsPool : lecPool;
      plan.push(
        { org: lckPool[0], targetOvr: Math.min(97, 94 + b), isBoss: true },
        { org: lckPool[1], targetOvr: Math.min(96, 92 + b), isBoss: true },
        { org: lplPool[0], targetOvr: Math.min(96, 93 + b), isBoss: true },
        { org: lplPool[1], targetOvr: Math.min(95, 91 + b), isBoss: true },
        { org: otherWestPool[0], targetOvr: Math.min(92, 87 + b * 0.5) },
        { org: minorPool[0], targetOvr: 83 }
      );
    } else if (homeLeague === 'LCK') {
      plan.push(
        { org: lplPool[0], targetOvr: Math.min(97, 94 + b), isBoss: true },
        { org: lplPool[1], targetOvr: Math.min(96, 92 + b), isBoss: true },
        { org: lecPool[0], targetOvr: Math.min(92, 88 + b * 0.5) },
        { org: lecPool[1], targetOvr: Math.min(90, 86 + b * 0.5) },
        { org: lcsPool[0], targetOvr: Math.min(90, 86 + b * 0.5) },
        { org: minorPool[0], targetOvr: 83 }
      );
    } else {
      // LPL home league
      plan.push(
        { org: lckPool[0], targetOvr: Math.min(97, 94.5 + b), isBoss: true },
        { org: lckPool[1], targetOvr: Math.min(96, 92.5 + b), isBoss: true },
        { org: lecPool[0], targetOvr: Math.min(92, 88 + b * 0.5) },
        { org: lecPool[1], targetOvr: Math.min(90, 86 + b * 0.5) },
        { org: lcsPool[0], targetOvr: Math.min(90, 86 + b * 0.5) },
        { org: minorPool[0], targetOvr: 83 }
      );
    }

    const bossCoaches = shuffle(
      LEGENDARY_COACHES.filter((c) => c.region === 'LCK' || c.region === 'LPL')
    );
    const intlIds: string[] = [];
    for (const item of plan) {
      const aiTeam = this.createAiTeam(
        item.org,
        usedPlayerIds,
        item.targetOvr,
        'intl'
      );
      if (item.isBoss) {
        if (bossCoaches.length > 0) aiTeam.coach = { ...bossCoaches.pop()! };
        aiTeam.formBonus = 0.5;
        aiTeam.formNotes = ['International Boss Form (+0.5)'];
        aiTeam.cohesionBonus = 0.6;
        aiTeam.cohesionNotes = ['Championship Synergy (+0.6)'];
        this.recalcTeamRating(aiTeam);
      }
      room.teams[aiTeam.id] = aiTeam;
      intlIds.push(aiTeam.id);
    }

    return intlIds;
  }

  private buildInternationalTeamsForWorlds(room: RoomState): string[] {
    const homeLeague = room.settings.homeLeague;
    const usedPlayerIds = this.getUsedPlayerIds(room);

    // Reuse existing international teams created at MSI for season continuity!
    const academySet = new Set(room.academyLeagueTeamIds ?? []);
    const amateurSet = new Set(room.amateurLeagueTeamIds ?? []);
    const existingIntl = Object.values(room.teams).filter(
      (t) =>
        !t.isHuman &&
        !room.homeLeagueTeamIds.includes(t.id) &&
        !academySet.has(t.id) &&
        !amateurSet.has(t.id)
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
      for (const org of shuffle(orgs)) {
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

  private applyAmateurPromotionAndRelegation(
    room: RoomState,
    split: SplitState,
    promotedOverride?: string[]
  ): void {
    if (
      !split.amateur ||
      !split.academy ||
      !room.amateurLeagueTeamIds ||
      !room.academyLeagueTeamIds ||
      room.amateurLeagueTeamIds.length < 4
    ) {
      return;
    }
    const promoted = (
      promotedOverride && promotedOverride.length > 0
        ? promotedOverride
        : split.amateur.playoffs.qualifiedIds
    )
      .filter((id, idx, arr) => Boolean(id) && arr.indexOf(id) === idx)
      .slice(0, 2);
    if (promoted.length === 0) return;

    const relegated = split.academy.standings
      .slice(-promoted.length)
      .map((row) => row.teamId);

    const promotedSet = new Set(promoted);
    const relegatedSet = new Set(relegated);

    room.academyLeagueTeamIds = [
      ...room.academyLeagueTeamIds.filter((id) => !relegatedSet.has(id)),
      ...promoted,
    ];
    room.amateurLeagueTeamIds = [
      ...room.amateurLeagueTeamIds.filter((id) => !promotedSet.has(id)),
      ...relegated,
    ];

    for (const id of promoted) {
      const t = room.teams[id];
      if (!t) continue;
      t.leagueTier = 2;
      if (t.isHuman) {
        this.awardBudget(t, 3.0);
        this.addSystemMessage(
          room,
          `🚀 PROMOTION! ${t.name} earned promotion from ${split.amateur.leagueName} to Tier 2 ${split.academy.leagueName} (+$3.0M Academy Stipend)!`
        );
      }
      this.pushNews(
        room,
        'TRANSFER',
        `[PROMOTED] ${t.name} rises from ${split.amateur.leagueName} into Tier 2 ${split.academy.leagueName}!`
      );
    }

    for (const id of relegated) {
      const t = room.teams[id];
      if (!t) continue;
      t.leagueTier = 3;
      if (t.isHuman) {
        const clawback = Math.min(1.0, Math.max(0, t.budget - 2.0));
        if (clawback > 0) this.awardBudget(t, -clawback);
        this.addSystemMessage(
          room,
          `📉 RELEGATED: ${t.name} finished bottom 2 in ${split.academy.leagueName} and dropped to ${split.amateur.leagueName}.`
        );
      }
    }
  }

  private applyPromotionAndRelegation(
    room: RoomState,
    split: SplitState,
    promotedOverride?: string[]
  ): void {
    if (
      !split.academy ||
      !room.academyLeagueTeamIds ||
      room.academyLeagueTeamIds.length < 4
    ) {
      return;
    }
    const promoted = (
      promotedOverride && promotedOverride.length > 0
        ? promotedOverride
        : split.academy.playoffs.qualifiedIds
    )
      .filter((id, idx, arr) => Boolean(id) && arr.indexOf(id) === idx)
      .slice(0, 2);
    if (promoted.length === 0) return;

    const relegated = split.standings
      .slice(-promoted.length)
      .map((row) => row.teamId);

    const promotedSet = new Set(promoted);
    const relegatedSet = new Set(relegated);

    room.homeLeagueTeamIds = [
      ...room.homeLeagueTeamIds.filter((id) => !relegatedSet.has(id)),
      ...promoted,
    ];
    room.academyLeagueTeamIds = [
      ...room.academyLeagueTeamIds.filter((id) => !promotedSet.has(id)),
      ...relegated,
    ];

    for (const id of promoted) {
      const t = room.teams[id];
      if (!t) continue;
      t.leagueTier = 1;
      if (t.isHuman) {
        this.awardBudget(t, 6.0);
        this.addSystemMessage(
          room,
          `🚀 PROMOTION! ${t.name} earned promotion to Tier 1 ${room.settings.homeLeague} (+$6.0M Tier 1 Broadcast & Franchise Stipend)!`
        );
      }
      this.pushNews(
        room,
        'TRANSFER',
        `[PROMOTED] ${t.name} rises from ${split.academy.leagueName} into Tier 1 ${room.settings.homeLeague}!`
      );
    }

    for (const id of relegated) {
      const t = room.teams[id];
      if (!t) continue;
      t.leagueTier = 2;
      if (t.isHuman) {
        const clawback = Math.min(2.0, Math.max(0, t.budget - 3.0));
        if (clawback > 0) {
          this.awardBudget(t, -clawback);
        }
        this.addSystemMessage(
          room,
          `📉 RELEGATED: ${t.name} finished bottom 2 in ${room.settings.homeLeague} and dropped to ${split.academy.leagueName}${clawback > 0 ? ` (-$${clawback.toFixed(1)}M sponsor clawback)` : ''}.`
        );
      }
      this.pushNews(
        room,
        'TRANSFER',
        `[RELEGATED] ${t.name} drops down to ${split.academy.leagueName}!`
      );
    }
  }

  public advancePhase(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    this.requireHumanTeam(room, playerId);

    switch (room.phase) {
      case 'SPRING_REGULAR': {
        const sp = room.spring;
        if (!sp) throw new Error('Spring Split not initialized.');
        const allDone =
          sp.schedule.every((rd) => rd.every((m) => m.status === 'COMPLETED')) &&
          (!sp.academy ||
            sp.academy.schedule.every((rd) =>
              rd.every((m) => m.status === 'COMPLETED')
            )) &&
          (!sp.amateur ||
            sp.amateur.schedule.every((rd) =>
              rd.every((m) => m.status === 'COMPLETED')
            ));
        if (!allDone) {
          throw new Error('Finish all Spring Regular Season matches first.');
        }

        const top6 = sp.standings.slice(0, 6).map((s) => s.teamId);
        const top6Set = new Set(top6);
        const firstPlaceId = sp.standings[0]?.teamId ?? null;

        // Apply regular season hot streaks / form, dynamic player ratings, payouts & Spring cohesion milestones
        this.applyRegularSeasonDynamicRatings(room, sp);
        this.applyRegularSeasonForm(room, sp);
        this.computeAndRecordAllPro(room, sp);
        for (const teamId of room.homeLeagueTeamIds) {
          const team = room.teams[teamId];
          if (!team) continue;
          team.madeSpringPlayoffs = top6Set.has(teamId);
          team.wonSpringRegular = firstPlaceId === teamId;
          if (team.isHuman) {
            if (firstPlaceId === teamId) {
              this.awardBudget(team, 1.5);
              this.addSystemMessage(
                room,
                `💰 ${team.name} earned +$1.5M for finishing #1 in Spring Regular Season!`
              );
            }
            if (top6Set.has(teamId)) {
              this.awardBudget(team, 0.8);
              this.addSystemMessage(
                room,
                `💰 ${team.name} earned +$0.8M for qualifying for Spring Playoffs.`
              );
            }
          }
          this.recomputeCohesion(team);
        }
        this.refreshPendingMatchesAndStandings(room);

        sp.playoffs = {
          byeTeamIds: [top6[0], top6[1]],
          upperQf1: createPendingMatch({
            id: 'spring-uqf-1',
            stage: 'SPRING_PLAYOFFS',
            label: 'Upper QF 1 (#3 vs #6)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[top6[2]],
            teamB: room.teams[top6[5]],
          }),
          upperQf2: createPendingMatch({
            id: 'spring-uqf-2',
            stage: 'SPRING_PLAYOFFS',
            label: 'Upper QF 2 (#4 vs #5)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[top6[3]],
            teamB: room.teams[top6[4]],
          }),
          semifinal1: null,
          semifinal2: null,
          upperFinals: null,
          lowerRound1: null,
          lowerRound1A: null,
          lowerRound1B: null,
          lowerRound2: null,
          lowerFinals: null,
          finals: null,
          championId: null,
          runnerUpId: null,
          qualifiedIds: [],
        };

        if (sp.academy && sp.academy.standings.length >= 6) {
          const acadTop6 = sp.academy.standings.slice(0, 6).map((s) => s.teamId);
          sp.academy.playoffs = {
            byeTeamIds: [acadTop6[0], acadTop6[1]],
            upperQf1: createPendingMatch({
              id: 'spring-acad-uqf-1',
              stage: 'SPRING_PLAYOFFS',
              label: 'Academy Upper QF 1 (#3 vs #6)',
              roundIndex: 0,
              bestOf: 5,
              teamA: room.teams[acadTop6[2]],
              teamB: room.teams[acadTop6[5]],
            }),
            upperQf2: createPendingMatch({
              id: 'spring-acad-uqf-2',
              stage: 'SPRING_PLAYOFFS',
              label: 'Academy Upper QF 2 (#4 vs #5)',
              roundIndex: 0,
              bestOf: 5,
              teamA: room.teams[acadTop6[3]],
              teamB: room.teams[acadTop6[4]],
            }),
            semifinal1: null,
            semifinal2: null,
            upperFinals: null,
            lowerRound1: null,
            lowerRound1A: null,
            lowerRound1B: null,
            lowerRound2: null,
            lowerFinals: null,
            finals: null,
            championId: null,
            runnerUpId: null,
            qualifiedIds: [],
          };
        }

        if (sp.amateur && sp.amateur.standings.length >= 6) {
          const amatTop6 = sp.amateur.standings.slice(0, 6).map((s) => s.teamId);
          sp.amateur.playoffs = {
            byeTeamIds: [amatTop6[0], amatTop6[1]],
            upperQf1: createPendingMatch({
              id: 'spring-amat-uqf-1',
              stage: 'SPRING_PLAYOFFS',
              label: 'Amateur Upper QF 1 (#3 vs #6)',
              roundIndex: 0,
              bestOf: 5,
              teamA: room.teams[amatTop6[2]],
              teamB: room.teams[amatTop6[5]],
            }),
            upperQf2: createPendingMatch({
              id: 'spring-amat-uqf-2',
              stage: 'SPRING_PLAYOFFS',
              label: 'Amateur Upper QF 2 (#4 vs #5)',
              roundIndex: 0,
              bestOf: 5,
              teamA: room.teams[amatTop6[3]],
              teamB: room.teams[amatTop6[4]],
            }),
            semifinal1: null,
            semifinal2: null,
            upperFinals: null,
            lowerRound1: null,
            lowerRound1A: null,
            lowerRound1B: null,
            lowerRound2: null,
            lowerFinals: null,
            finals: null,
            championId: null,
            runnerUpId: null,
            qualifiedIds: [],
          };
        }

        room.phase = 'SPRING_PLAYOFFS';
        room.activeMatchId = null;
        this.resetStageTraining(room);
        this.addSystemMessage(
          room,
          `${room.settings.homeLeague} 6-Team Double-Elimination Spring Playoffs have begun! #1 & #2 get a Round 1 bye; Top 2 qualify for MSI.`
        );
        return room;
      }

      case 'SPRING_PLAYOFFS': {
        const sp = room.spring;
        if (
          !sp ||
          sp.playoffs.finals?.status !== 'COMPLETED' ||
          (sp.academy && sp.academy.playoffs.finals?.status !== 'COMPLETED') ||
          (sp.amateur && sp.amateur.playoffs.finals?.status !== 'COMPLETED')
        ) {
          throw new Error('Finish all Spring Playoffs Finals first.');
        }

        const homeTop2 = sp.playoffs.qualifiedIds.slice(0, 2);
        // Evaluate SAFE sponsors at the end of Spring Split
        for (const hid of room.humanTeamIds) {
          this.paySponsorIfEligible(
            room,
            room.teams[hid],
            'SAFE',
            'Spring Split completed'
          );
        }
        for (const tid of homeTop2) {
          const t = room.teams[tid];
          if (t?.isHuman) {
            this.awardBudget(t, 1.5);
            this.addSystemMessage(
              room,
              `💰 ${t.name} earned +$1.5M for qualifying for MSI!`
            );
            this.paySponsorIfEligible(room, t, 'CONTENDER', 'MSI Qualification');
          }
        }
        const intl6 = this.buildInternationalTeamsForMsi(room);

        // Spring Champion carries momentum into MSI; reset others
        const springChampId = sp.playoffs.championId;
        for (const team of Object.values(room.teams)) {
          if (team.id === springChampId) {
            team.formBonus = 0.6;
            team.formNotes = ['🔥 Spring Champion Form (+0.6)'];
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

        const anyHumanInMsi = room.humanTeamIds.some((hid) =>
          homeTop2.includes(hid)
        );
        room.phase = 'MSI';
        room.activeMatchId = null;
        this.resetStageTraining(room);
        this.computePowerRankings(room, 'MSI', room.msi.participantIds);

        if (!anyHumanInMsi) {
          // Neither human qualified for MSI -> auto-sim MSI and jump straight to Pre-Summer Auction!
          for (let guard = 0; guard < 8; guard++) {
            const pending = this.getPendingMatchesForCurrentRound(room);
            if (pending.length === 0) break;
            for (const m of pending) {
              this.findAndApplyCompletedMatch(room, m.id);
            }
          }
          const msiChamp = room.msi.championId
            ? room.teams[room.msi.championId]?.name ?? 'MSI Champion'
            : 'MSI Champion';
          const msiRunner = room.msi.runnerUpId
            ? room.teams[room.msi.runnerUpId]?.name ?? 'Finalist'
            : 'Finalist';
          this.addSystemMessage(
            room,
            `⏭️ Neither manager qualified for MSI — auto-simulated! 🏆 ${msiChamp} defeated ${msiRunner} to win Year ${room.seasonYear} MSI.`
          );
          const candidates = this.buildPreSummerAuctionCandidates(room);
          this.auctionBidYearsByRoom.delete(room.code);
          room.auction = {
            candidates,
            bidsByTeam: {},
            lockedTeamIds: [],
            resolved: false,
            results: [],
          };
          room.phase = 'PRE_SUMMER_AUCTION';
          this.addSystemMessage(
            room,
            `🔨 Pre-Summer Secret Auction is open! Bid blindly from your budget on 4 free agents.`
          );
          return room;
        }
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

        const candidates = this.buildPreSummerAuctionCandidates(room);
        this.auctionBidYearsByRoom.delete(room.code);
        room.auction = {
          candidates,
          bidsByTeam: {},
          lockedTeamIds: [],
          resolved: false,
          results: [],
        };

        room.phase = 'PRE_SUMMER_AUCTION';
        room.activeMatchId = null;
        this.addSystemMessage(
          room,
          `🔨 Pre-Summer Secret Auction is open! Bid blindly from your budget on 4 superstar free agents.`
        );
        return room;
      }

      case 'SUMMER_REGULAR': {
        const su = room.summer;
        if (!su) throw new Error('Summer Split not initialized.');
        const allDone =
          su.schedule.every((rd) => rd.every((m) => m.status === 'COMPLETED')) &&
          (!su.academy ||
            su.academy.schedule.every((rd) =>
              rd.every((m) => m.status === 'COMPLETED')
            )) &&
          (!su.amateur ||
            su.amateur.schedule.every((rd) =>
              rd.every((m) => m.status === 'COMPLETED')
            ));
        if (!allDone) {
          throw new Error('Finish all Summer Regular Season matches first.');
        }

        const top6 = su.standings.slice(0, 6).map((s) => s.teamId);
        const top6Set = new Set(top6);
        const firstPlaceId = su.standings[0]?.teamId ?? null;

        // Apply Summer regular season dynamic ratings, payouts & hot streaks / form before creating playoffs
        this.applyRegularSeasonDynamicRatings(room, su);
        this.applyRegularSeasonForm(room, su);
        this.computeAndRecordAllPro(room, su);
        for (const teamId of room.homeLeagueTeamIds) {
          const team = room.teams[teamId];
          if (!team?.isHuman) continue;
          if (firstPlaceId === teamId) {
            this.awardBudget(team, 1.5);
            this.addSystemMessage(
              room,
              `💰 ${team.name} earned +$1.5M for finishing #1 in Summer Regular Season!`
            );
          }
          if (top6Set.has(teamId)) {
            this.awardBudget(team, 0.8);
            this.addSystemMessage(
              room,
              `💰 ${team.name} earned +$0.8M for qualifying for Summer Playoffs.`
            );
          }
        }
        this.refreshPendingMatchesAndStandings(room);

        su.playoffs = {
          byeTeamIds: [top6[0], top6[1]],
          upperQf1: createPendingMatch({
            id: 'summer-uqf-1',
            stage: 'SUMMER_PLAYOFFS',
            label: 'Upper QF 1 (#3 vs #6)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[top6[2]],
            teamB: room.teams[top6[5]],
          }),
          upperQf2: createPendingMatch({
            id: 'summer-uqf-2',
            stage: 'SUMMER_PLAYOFFS',
            label: 'Upper QF 2 (#4 vs #5)',
            roundIndex: 0,
            bestOf: 5,
            teamA: room.teams[top6[3]],
            teamB: room.teams[top6[4]],
          }),
          semifinal1: null,
          semifinal2: null,
          upperFinals: null,
          lowerRound1: null,
          lowerRound1A: null,
          lowerRound1B: null,
          lowerRound2: null,
          lowerFinals: null,
          finals: null,
          championId: null,
          runnerUpId: null,
          qualifiedIds: [],
        };

        if (su.academy && su.academy.standings.length >= 6) {
          const acadTop6 = su.academy.standings.slice(0, 6).map((s) => s.teamId);
          su.academy.playoffs = {
            byeTeamIds: [acadTop6[0], acadTop6[1]],
            upperQf1: createPendingMatch({
              id: 'summer-acad-uqf-1',
              stage: 'SUMMER_PLAYOFFS',
              label: 'Academy Upper QF 1 (#3 vs #6)',
              roundIndex: 0,
              bestOf: 5,
              teamA: room.teams[acadTop6[2]],
              teamB: room.teams[acadTop6[5]],
            }),
            upperQf2: createPendingMatch({
              id: 'summer-acad-uqf-2',
              stage: 'SUMMER_PLAYOFFS',
              label: 'Academy Upper QF 2 (#4 vs #5)',
              roundIndex: 0,
              bestOf: 5,
              teamA: room.teams[acadTop6[3]],
              teamB: room.teams[acadTop6[4]],
            }),
            semifinal1: null,
            semifinal2: null,
            upperFinals: null,
            lowerRound1: null,
            lowerRound1A: null,
            lowerRound1B: null,
            lowerRound2: null,
            lowerFinals: null,
            finals: null,
            championId: null,
            runnerUpId: null,
            qualifiedIds: [],
          };
        }

        if (su.amateur && su.amateur.standings.length >= 6) {
          const amatTop6 = su.amateur.standings.slice(0, 6).map((s) => s.teamId);
          su.amateur.playoffs = {
            byeTeamIds: [amatTop6[0], amatTop6[1]],
            upperQf1: createPendingMatch({
              id: 'summer-amat-uqf-1',
              stage: 'SUMMER_PLAYOFFS',
              label: 'Amateur Upper QF 1 (#3 vs #6)',
              roundIndex: 0,
              bestOf: 5,
              teamA: room.teams[amatTop6[2]],
              teamB: room.teams[amatTop6[5]],
            }),
            upperQf2: createPendingMatch({
              id: 'summer-amat-uqf-2',
              stage: 'SUMMER_PLAYOFFS',
              label: 'Amateur Upper QF 2 (#4 vs #5)',
              roundIndex: 0,
              bestOf: 5,
              teamA: room.teams[amatTop6[3]],
              teamB: room.teams[amatTop6[4]],
            }),
            semifinal1: null,
            semifinal2: null,
            upperFinals: null,
            lowerRound1: null,
            lowerRound1A: null,
            lowerRound1B: null,
            lowerRound2: null,
            lowerFinals: null,
            finals: null,
            championId: null,
            runnerUpId: null,
            qualifiedIds: [],
          };
        }

        room.phase = 'SUMMER_PLAYOFFS';
        room.activeMatchId = null;
        this.resetStageTraining(room);
        this.addSystemMessage(
          room,
          `${room.settings.homeLeague} 6-Team Double-Elimination Summer Playoffs have begun! Top 4 finishers qualify for Worlds!`
        );
        return room;
      }

      case 'SUMMER_PLAYOFFS': {
        const su = room.summer;
        if (
          !su ||
          su.playoffs.finals?.status !== 'COMPLETED' ||
          (su.academy && su.academy.playoffs.finals?.status !== 'COMPLETED') ||
          (su.amateur && su.amateur.playoffs.finals?.status !== 'COMPLETED')
        ) {
          throw new Error('Finish all Summer Playoffs Finals first.');
        }

        const homeTop4 = su.playoffs.qualifiedIds.slice(0, 4);
        for (const tid of homeTop4) {
          const t = room.teams[tid];
          if (t?.isHuman) {
            this.awardBudget(t, 2.0);
            this.addSystemMessage(
              room,
              `💰 ${t.name} earned +$2.0M for qualifying for Worlds!`
            );
          }
        }
        const intl12 = this.buildInternationalTeamsForWorlds(room);

        // Summer Champion enters Worlds Groups in form; reset others
        const summerChampId = su.playoffs.championId;
        for (const team of Object.values(room.teams)) {
          if (team.id === summerChampId) {
            team.formBonus = 0.6;
            team.formNotes = ['🔥 Summer Champion Form (+0.6)'];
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

        let academyGauntlet: WorldsState['academyGauntlet'] = null;
        if (su.academy && su.academy.playoffs.championId) {
          const ap = su.academy.playoffs;
          const autoPromotedTeamId = ap.championId!;
          const candidatesOrdered: string[] = [];
          const pushUniq = (id?: string | null) => {
            if (id && id !== autoPromotedTeamId && !candidatesOrdered.includes(id)) {
              candidatesOrdered.push(id);
            }
          };
          pushUniq(ap.runnerUpId);
          if (ap.lowerFinals?.winnerId) {
            pushUniq(
              ap.lowerFinals.winnerId === ap.lowerFinals.teamAId
                ? ap.lowerFinals.teamBId
                : ap.lowerFinals.teamAId
            );
          }
          if (ap.lowerRound2?.winnerId) {
            pushUniq(
              ap.lowerRound2.winnerId === ap.lowerRound2.teamAId
                ? ap.lowerRound2.teamBId
                : ap.lowerRound2.teamAId
            );
          }
          for (const row of su.academy.standings) {
            pushUniq(row.teamId);
          }
          if (candidatesOrdered.length >= 3) {
            const [seed2, seed3, seed4] = candidatesOrdered;
            academyGauntlet = {
              leagueName: su.academy.leagueName,
              autoPromotedTeamId,
              seed2TeamId: seed2,
              seed3TeamId: seed3,
              seed4TeamId: seed4,
              semifinal: createPendingMatch({
                id: 'acad-gauntlet-sf',
                stage: 'WORLDS_KNOCKOUT',
                label: 'Promotion Gauntlet SF (#3 vs #4)',
                roundIndex: 0,
                bestOf: 5,
                teamA: room.teams[seed3],
                teamB: room.teams[seed4],
              }),
              final: null,
              gauntletWinnerId: null,
            };
          }
        }

        let amateurGauntlet: WorldsState['amateurGauntlet'] = null;
        if (su.amateur && su.amateur.playoffs.championId) {
          const amp = su.amateur.playoffs;
          const autoPromotedTeamId = amp.championId!;
          const candidatesOrdered: string[] = [];
          const pushUniq = (id?: string | null) => {
            if (id && id !== autoPromotedTeamId && !candidatesOrdered.includes(id)) {
              candidatesOrdered.push(id);
            }
          };
          pushUniq(amp.runnerUpId);
          if (amp.lowerFinals?.winnerId) {
            pushUniq(
              amp.lowerFinals.winnerId === amp.lowerFinals.teamAId
                ? amp.lowerFinals.teamBId
                : amp.lowerFinals.teamAId
            );
          }
          if (amp.lowerRound2?.winnerId) {
            pushUniq(
              amp.lowerRound2.winnerId === amp.lowerRound2.teamAId
                ? amp.lowerRound2.teamBId
                : amp.lowerRound2.teamAId
            );
          }
          for (const row of su.amateur.standings) {
            pushUniq(row.teamId);
          }
          if (candidatesOrdered.length >= 3) {
            const [seed2, seed3, seed4] = candidatesOrdered;
            amateurGauntlet = {
              leagueName: su.amateur.leagueName,
              autoPromotedTeamId,
              seed2TeamId: seed2,
              seed3TeamId: seed3,
              seed4TeamId: seed4,
              semifinal: createPendingMatch({
                id: 'amat-gauntlet-sf',
                stage: 'WORLDS_KNOCKOUT',
                label: 'Amateur Promotion Gauntlet SF (#3 vs #4)',
                roundIndex: 0,
                bestOf: 5,
                teamA: room.teams[seed3],
                teamB: room.teams[seed4],
              }),
              final: null,
              gauntletWinnerId: null,
            };
          }
        }

        room.worlds = {
          participantIds: [...homeTop4, ...intl12],
          groups,
          currentGroupRound: 1,
          quarterfinals: [],
          semifinals: [],
          finals: null,
          championId: null,
          runnerUpId: null,
          academyGauntlet,
          amateurGauntlet,
        };

        room.phase = 'WORLDS_GROUPS';
        room.activeMatchId = null;
        this.resetStageTraining(room);
        this.rollActiveMeta(room, 'Worlds Championship');
        this.computePowerRankings(
          room,
          'WORLDS',
          room.worlds.participantIds,
          room.worlds.groups
        );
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
          for (const advId of g.advancingIds) {
            const t = room.teams[advId];
            if (t?.isHuman) {
              this.awardBudget(t, 2.5);
              this.addSystemMessage(
                room,
                `💰 ${t.name} earned +$2.5M for reaching Worlds Knockouts!`
              );
              this.paySponsorIfEligible(
                room,
                t,
                'CONTENDER',
                'Worlds Knockout Stage'
              );
            }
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
            team.formBonus = 0.6;
            team.formNotes = ['🔥 3-0 Groups Hot Streak (+0.6)'];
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
        this.resetStageTraining(room);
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
        if (w.academyGauntlet && !w.academyGauntlet.gauntletWinnerId) {
          throw new Error('Finish the Academy Promotion Gauntlet Final first.');
        }
        if (w.amateurGauntlet && !w.amateurGauntlet.gauntletWinnerId) {
          throw new Error('Finish the Amateur Promotion Gauntlet Final first.');
        }

        // Apply end-of-season Promotion & Relegation across ALL 3 tiers!
        if (room.summer && w.academyGauntlet?.gauntletWinnerId) {
          this.applyPromotionAndRelegation(room, room.summer, [
            w.academyGauntlet.autoPromotedTeamId,
            w.academyGauntlet.gauntletWinnerId,
          ]);
        }
        if (room.summer && w.amateurGauntlet?.gauntletWinnerId) {
          this.applyAmateurPromotionAndRelegation(room, room.summer, [
            w.amateurGauntlet.autoPromotedTeamId,
            w.amateurGauntlet.gauntletWinnerId,
          ]);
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

        if (goldenRoadTeamId && room.teams[goldenRoadTeamId]) {
          room.teams[goldenRoadTeamId].dynastyTitles.goldenRoads += 1;
          this.pushNews(
            room,
            'AWARD',
            `[DYNASTY] HISTORIC GOLDEN ROAD! ${room.teams[goldenRoadTeamId].name} sweeps Spring, MSI, Summer & Worlds!`
          );
        }

        // Mark any unpaid active sponsor contracts as FAILED at Season Summary
        for (const hid of room.humanTeamIds) {
          const t = room.teams[hid];
          if (t?.sponsor && t.sponsor.status === 'ACTIVE') {
            t.sponsor.status = 'FAILED';
          }
        }

        if (!room.dynastyHistory.some((r) => r.seasonYear === room.seasonYear)) {
          room.dynastyHistory.push({
            seasonYear: room.seasonYear,
            homeLeague: room.settings.homeLeague,
            springChampId,
            springChampName: springChampId
              ? room.teams[springChampId]?.name ?? null
              : null,
            msiChampId,
            msiChampName: msiChampId ? room.teams[msiChampId]?.name ?? null : null,
            summerChampId,
            summerChampName: summerChampId
              ? room.teams[summerChampId]?.name ?? null
              : null,
            worldsChampId,
            worldsChampName: worldsChampId
              ? room.teams[worldsChampId]?.name ?? null
              : null,
            goldenRoadTeamId,
            seasonMvpIgn: seasonMvp?.player.ign,
            worldsMvpIgn: w.worldsMvp?.player.ign,
          });
        }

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
        bench: [],
        benchScoutOffer: null,
        academyScoutOffer: null,
        facilities: defaultFacilities(),
        trainingProgram: null,
        trainingUsedThisStage: false,
        trainingLog: [],
        activeShopOffer: null,
        coach: null,
        sponsor: null,
        budget: STARTING_BUDGET_M,
        rating: calculateTeamRating({}),
        draftRound: 1,
        rerollsLeft: room.settings.rerollsPerPlayer,
        currentDraftOffer: null,
        preSpringTransfer: defaultPreSpringState(),
        preSummerTransfer: defaultPreSummerState(),
        activeDilemma: null,
        dilemmaHistory: [],
        offseason: undefined,
        mvpPoints: {},
        titles: [],
        dynastyTitles: defaultDynastyTitles(),
      };
      this.resetDynamicTeamState(resetTeam);
      this.recalcTeamRating(resetTeam);
      preservedHumans[hid] = resetTeam;
    }

    room.teams = preservedHumans;
    room.homeLeagueTeamIds = [...room.humanTeamIds];
    room.seasonYear = 1;
    room.spring = null;
    room.msi = null;
    room.summer = null;
    room.worlds = null;
    room.auction = null;
    room.activeMatchId = null;
    room.activeMatchRevealStep = 0;
    room.h2hRecords = [];
    room.dynastyHistory = [];
    room.hallOfFame = [];
    room.activeMeta = null;
    room.newsFeed = [];
    room.allProHistory = [];
    room.powerRankings = null;
    room.offerSheets = [];
    room.tradeOffers = [];
    this.auctionBidYearsByRoom.delete(room.code);
    room.seasonAwards = undefined;
    room.phase = 'LOBBY';

    this.addSystemMessage(
      room,
      'New season lobby opened! Customize teams or start the next Worlds Draft.'
    );

    return room;
  }

  // ==================== 2-PLAYER BENCH & SWITCHING ====================

  public swapBenchStarter(
    code: string,
    playerId: string,
    benchPlayerId: string
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase === 'LOBBY' || room.phase === 'DRAFT') {
      throw new Error('Cannot swap bench players during Lobby or Draft.');
    }
    if (room.activeMatchId !== null) {
      throw new Error('Cannot swap bench players while a live match is playing.');
    }
    const team = this.requireHumanTeam(room, playerId);
    const benchIdx = team.bench.findIndex((p) => p.id === benchPlayerId);
    if (benchIdx === -1) {
      throw new Error('Player not found on your bench.');
    }

    const benchPlayer = team.bench[benchIdx];
    this.assertImportLimit(room, team, benchPlayer, benchPlayer.role);
    const dupInOtherRole = ROLES.filter((r) => r !== benchPlayer.role).some(
      (r) => team.roster[r]?.ign.toLowerCase() === benchPlayer.ign.toLowerCase()
    );
    if (dupInOtherRole) {
      throw new Error(
        `${benchPlayer.ign} is already starting in another role!`
      );
    }

    const oldStarter = team.roster[benchPlayer.role];
    benchPlayer.freshSubBoost = true;
    benchPlayer.fatigued = false;
    team.roster[benchPlayer.role] = benchPlayer;
    if (oldStarter) {
      oldStarter.fatigued = false;
      oldStarter.freshSubBoost = false;
      team.bench[benchIdx] = oldStarter;
    } else {
      team.bench.splice(benchIdx, 1);
    }

    this.recalcTeamRating(team);
    this.refreshPendingMatchesAndStandings(room);
    this.addSystemMessage(
      room,
      `🔄 ${team.name} subbed in ${benchPlayer.ign} (${benchPlayer.role}, ${benchPlayer.rating} OVR, ⚡ Fresh Sub +2)${
        oldStarter ? ` for ${oldStarter.ign} (resting on bench)` : ''
      }.`
    );

    return room;
  }

  public releaseBenchPlayer(
    code: string,
    playerId: string,
    benchPlayerId: string
  ): RoomState {
    const room = this.requireRoom(code);
    const team = this.requireHumanTeam(room, playerId);
    const benchIdx = team.bench.findIndex((p) => p.id === benchPlayerId);
    if (benchIdx === -1) {
      throw new Error('Player not found on your bench.');
    }

    const [removed] = team.bench.splice(benchIdx, 1);
    this.recalcTeamRating(team);
    this.refreshPendingMatchesAndStandings(room);
    this.addSystemMessage(
      room,
      `${team.name} released ${removed.ign} from the bench.`
    );
    return room;
  }

  public scoutBenchPlayers(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    if (room.phase === 'LOBBY' || room.phase === 'DRAFT') {
      throw new Error('Cannot scout bench players during Lobby or Draft.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (team.bench.length >= 2) {
      throw new Error('Your bench is already full (2/2). Release a player first.');
    }
    const benchScoutsUsed =
      team.benchScoutsThisStage ?? (team.benchScoutUsedThisStage ? 3 : 0);
    if (benchScoutsUsed >= 3) {
      throw new Error(
        'You have used all 3 bench scouting rounds this stage. Next scouting rounds unlock in the next stage.'
      );
    }

    const usedIds = this.getUsedPlayerIds(room);
    const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
    const ownIgns = new Set<string>([
      ...Object.values(team.roster)
        .filter((p): p is ProPlayer => Boolean(p))
        .map((p) => p.ign.toLowerCase()),
      ...team.bench.map((b) => b.ign.toLowerCase()),
      ...(isFranchise ? this.getTakenIgns(room, team.id, false) : []),
    ]);

    const offer: ProPlayer[] = [];
    const offerIgns = new Set<string>();
    const offerIds = new Set<string>();

    const teamBaseAvg = Math.round(team.rating.baseAvg || 60);
    const maxOfferOvr = isFranchise
      ? Math.min(95, teamBaseAvg + 5)
      : 99;

    if (isFranchise && (team.leagueTier === 2 || team.leagueTier === 3)) {
      // Tier 2/3 Bench Scouting: 3 Regional Prospects capped at team OVR + 5 (no ON/Busio/Zika!)
      const featuredRoles = room.activeMeta?.featuredRoles ?? [];
      const rolesPick = shuffle(ROLES).slice(0, 3);
      const isTier3 = team.leagueTier === 3;
      const specs: Array<{
        role: Role;
        trait: 'CLUTCH_SUB' | 'PRODIGY' | 'META_SPECIALIST';
        years: 2 | 3;
        fee: number;
      }> = [
        { role: rolesPick[0], trait: 'CLUTCH_SUB', years: 2, fee: isTier3 ? 0.7 : 1.2 },
        { role: rolesPick[1], trait: 'PRODIGY', years: 3, fee: isTier3 ? 0.5 : 0.8 },
        {
          role: featuredRoles[0] ?? rolesPick[2],
          trait: 'META_SPECIALIST',
          years: 2,
          fee: isTier3 ? 0.6 : 1.0,
        },
      ];
      const combinedUsed = new Set<string>([...ownIgns]);
      for (const spec of specs) {
        const regen = generateRegionalRegen({
          region: room.settings.homeLeague,
          role: spec.role,
          year: 2025 + room.seasonYear,
          academyLevel: team.facilities?.academy ?? 1,
          usedIgns: combinedUsed,
          minOvr: Math.max(35, Math.min(maxOfferOvr - 2, teamBaseAvg - 2)),
          maxOvr: maxOfferOvr,
        });
        regen.benchTrait = spec.trait;
        regen.contractYearsLeft = spec.years;
        regen.annualSalary = spec.fee;
        regen.scouted = true;
        combinedUsed.add(regen.ign.toLowerCase());
        offer.push(regen);
      }

      team.benchScoutOffer = offer;
      team.benchScoutsThisStage = benchScoutsUsed + 1;
      team.benchScoutUsedThisStage = team.benchScoutsThisStage >= 3;
      this.addSystemMessage(
        room,
        `🔍 ${team.name} scouted 3 ${room.settings.homeLeague} Academy bench prospects (round ${team.benchScoutsThisStage}/3, max ${maxOfferOvr} OVR)!`
      );
      return room;
    }

    const benchSource = isFranchise
      ? getModernFranchisePlayers().filter((p) => p.rating <= maxOfferOvr)
      : ALL_PLAYERS;
    const pickUnused = (
      predicate: (p: ProPlayer) => boolean
    ): ProPlayer | null => {
      const pool = shuffle(
        benchSource.filter(
          (p) =>
            !usedIds.has(p.id) &&
            !ownIgns.has(p.ign.toLowerCase()) &&
            !offerIds.has(p.id) &&
            !offerIgns.has(p.ign.toLowerCase()) &&
            predicate(p)
        )
      );
      if (pool.length === 0) return null;
      return pool[0];
    };

    const makeFallbackRegen = (role: Role): ProPlayer =>
      generateRegionalRegen({
        region: room.settings.homeLeague,
        role,
        year: 2025 + room.seasonYear,
        academyLevel: team.facilities?.academy ?? 2,
        usedIgns: new Set<string>([...ownIgns, ...offerIgns]),
        minOvr: Math.max(60, Math.min(maxOfferOvr - 2, teamBaseAvg - 2)),
        maxOvr: maxOfferOvr,
      });

    // 1. 6th-Man Clutch Sub (capped at teamAvg + 5 in Franchise)
    const clutchPick =
      pickUnused((p) => p.rating >= Math.min(87, maxOfferOvr - 3) && p.rating <= maxOfferOvr) ??
      pickUnused((p) => p.rating <= maxOfferOvr) ??
      (isFranchise ? makeFallbackRegen(ROLES[Math.floor(Math.random() * ROLES.length)]) : null);
    if (clutchPick) {
      const cloned = clonePlayer(clutchPick);
      cloned.benchTrait = 'CLUTCH_SUB';
      cloned.contractYearsLeft = 2;
      cloned.annualSalary = Math.min(2.5, getPlayerAnnualSalary(cloned.rating));
      offer.push(cloned);
      offerIds.add(cloned.id);
      offerIgns.add(cloned.ign.toLowerCase());
    }

    // 2. Wonderkid Prodigy (capped at teamAvg + 5 in Franchise)
    const prodigyPick =
      pickUnused((p) => p.rating >= Math.min(82, maxOfferOvr - 4) && p.rating <= Math.min(86, maxOfferOvr)) ??
      pickUnused((p) => p.rating <= maxOfferOvr) ??
      (isFranchise ? makeFallbackRegen(ROLES[Math.floor(Math.random() * ROLES.length)]) : null);
    if (prodigyPick) {
      const cloned = clonePlayer(prodigyPick);
      cloned.isProspect = true;
      cloned.benchTrait = 'PRODIGY';
      cloned.contractYearsLeft = 3;
      cloned.annualSalary = Math.min(2.0, getPlayerAnnualSalary(cloned.rating));
      offer.push(cloned);
      offerIds.add(cloned.id);
      offerIgns.add(cloned.ign.toLowerCase());
    }

    // 3. Meta Specialist (prefer featuredRoles in activeMeta, capped at teamAvg + 5 in Franchise)
    const featuredRoles = room.activeMeta?.featuredRoles ?? [];
    const metaPick =
      (featuredRoles.length > 0
        ? pickUnused(
            (p) =>
              p.rating >= Math.min(85, maxOfferOvr - 4) &&
              p.rating <= maxOfferOvr &&
              featuredRoles.includes(p.role)
          )
        : null) ??
      pickUnused((p) => p.rating >= Math.min(84, maxOfferOvr - 4) && p.rating <= maxOfferOvr) ??
      pickUnused((p) => p.rating <= maxOfferOvr) ??
      (isFranchise ? makeFallbackRegen(featuredRoles[0] ?? ROLES[Math.floor(Math.random() * ROLES.length)]) : null);
    if (metaPick) {
      const cloned = clonePlayer(metaPick);
      cloned.benchTrait = 'META_SPECIALIST';
      cloned.contractYearsLeft = 2;
      cloned.annualSalary = Math.min(2.0, getPlayerAnnualSalary(cloned.rating));
      offer.push(cloned);
      offerIds.add(cloned.id);
      offerIgns.add(cloned.ign.toLowerCase());
    }

    if (offer.length === 0) {
      throw new Error('No free agents available to scout right now.');
    }

    team.benchScoutOffer = offer;
    team.benchScoutsThisStage = benchScoutsUsed + 1;
    team.benchScoutUsedThisStage = team.benchScoutsThisStage >= 3;
    return room;
  }

  public signBenchPlayer(
    code: string,
    playerId: string,
    chosenPlayerId: string
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase === 'LOBBY' || room.phase === 'DRAFT') {
      throw new Error('Cannot sign bench players during Lobby or Draft.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (team.bench.length >= 2) {
      throw new Error('Your bench is already full (2/2). Release a player first.');
    }
    const benchScoutsUsed =
      team.benchScoutsThisStage ?? (team.benchScoutUsedThisStage ? 3 : 0);
    if (benchScoutsUsed >= 3) {
      throw new Error(
        'You have used all 3 bench scouting rounds this stage. Next scouting rounds unlock in the next stage.'
      );
    }
    if (!team.benchScoutOffer || team.benchScoutOffer.length === 0) {
      throw new Error('Scout bench free agents first.');
    }

    const chosen = team.benchScoutOffer.find((p) => p.id === chosenPlayerId);
    if (!chosen) {
      throw new Error('Chosen player is not in your current bench scout offer.');
    }

    const fee = Math.round((chosen.annualSalary ?? 2.0) * 10) / 10;
    if (team.budget < fee - 0.001) {
      throw new Error(
        `Not enough budget to sign ${chosen.ign} ($${fee.toFixed(1)}M required, you have $${team.budget.toFixed(1)}M).`
      );
    }

    this.awardBudget(team, -fee);
    const signed = clonePlayer(chosen);
    signed.benchTrait = chosen.benchTrait;
    signed.isProspect = chosen.isProspect;
    signed.contractYearsLeft = chosen.contractYearsLeft ?? 2;
    signed.annualSalary = fee;
    signed.acquiredStageKey = this.getStageKey(room);
    signed.purchasePriceM = fee;
    signed.scouted = true;
    team.bench.push(signed);
    team.benchScoutOffer = null;

    this.recalcTeamRating(team);
    this.refreshPendingMatchesAndStandings(room);

    this.addSystemMessage(
      room,
      `📋 ${team.name} signed ${signed.ign} (${signed.role}, ${signed.rating} OVR${
        signed.benchTrait ? `, ${signed.benchTrait}` : ''
      }, ${signed.contractYearsLeft}Y) to the Bench for $${fee.toFixed(1)}M!`
    );
    return room;
  }

  // ==================== PRE-SUMMER SECRET BIDDING WAR ====================

  private buildPreSummerAuctionCandidates(room: RoomState): ProPlayer[] {
    const humanPlayerIds = new Set<string>();
    const humanIgns = new Set<string>();
    for (const hid of room.humanTeamIds) {
      const t = room.teams[hid];
      if (!t) continue;
      for (const p of Object.values(t.roster)) {
        if (p) {
          humanPlayerIds.add(p.id);
          humanIgns.add(p.ign.toLowerCase());
        }
      }
      for (const b of t.bench) {
        humanPlayerIds.add(b.id);
        humanIgns.add(b.ign.toLowerCase());
      }
    }

    const chosenRoles = shuffle(ROLES).slice(0, 4);
    const candidates: ProPlayer[] = [];
    const usedCandidateIgns = new Set<string>();

    const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
    const homeLeague = room.settings.homeLeague;
    const auctionSource = isFranchise ? getModernFranchisePlayers() : ALL_PLAYERS;

    if (isFranchise) {
      const allUsedIgns = new Set<string>([...humanIgns, ...usedCandidateIgns]);
      const anyHumanTier1 = room.humanTeamIds.some(
        (hid) => (room.teams[hid]?.leagueTier ?? 1) === 1
      );
      const maxHumanAvg = Math.round(
        Math.max(
          ...room.humanTeamIds.map((hid) => room.teams[hid]?.rating.baseAvg ?? 60),
          55
        )
      );
      const capOvr = Math.min(97, maxHumanAvg + 5);
      const minOvr = Math.max(36, Math.min(capOvr - 2, maxHumanAvg - 1));

      if (!anyHumanTier1) {
        // All human managers are in Tier 2 Academy -> ONLY Regional Academy Free Agents (no Viper/Labrov/Yagao!)
        const labels = [
          `${homeLeague} ERL Standout (No Import Slot)`,
          `${homeLeague} Academy Prodigy (High Upside)`,
          `${homeLeague} Regional Free Agent`,
          `${homeLeague} Rising Carry Prospect`,
        ];
        for (let i = 0; i < 4; i++) {
          const regen = generateRegionalRegen({
            region: homeLeague,
            role: chosenRoles[i],
            year: 2025 + room.seasonYear,
            academyLevel: i === 1 ? 3 : 2,
            usedIgns: allUsedIgns,
            minOvr,
            maxOvr: capOvr,
          });
          if (i === 1) {
            regen.age = randInt(17, 19);
            regen.potential = Math.max(regen.rating + 15, randInt(91, 96));
            regen.scoutGrade = getScoutGrade(regen.potential);
          }
          regen.scouted = true;
          regen.accolade = labels[i];
          candidates.push(regen);
          allUsedIgns.add(regen.ign.toLowerCase());
        }
        return candidates;
      }

      // At least one human is in Tier 1 -> strictly cap every candidate at maxHumanAvg + 5 OVR!
      const cappedAuctionSource = auctionSource.filter((p) => p.rating <= capOvr);

      // Slot 1: Top Domestic Home-League Star (<= capOvr, NO import slot)
      const role1 = chosenRoles[0];
      const domPool = cappedAuctionSource
        .filter(
          (p) =>
            p.region === homeLeague &&
            !humanPlayerIds.has(p.id) &&
            !allUsedIgns.has(p.ign.toLowerCase())
        )
        .sort((a, b) => b.rating - a.rating);
      const domRolePool = domPool.filter((p) => p.role === role1);
      const domPickSource = domRolePool.length > 0 ? domRolePool : domPool;
      if (domPickSource.length > 0) {
        const chosen = domPickSource[Math.floor(Math.random() * Math.min(4, domPickSource.length))];
        const enriched = enrichFranchisePlayer(chosen, true);
        enriched.accolade = `${homeLeague} Domestic Star (No Import Slot)`;
        candidates.push(enriched);
        allUsedIgns.add(enriched.ign.toLowerCase());
      } else {
        const fallback = generateRegionalRegen({
          region: homeLeague,
          role: role1,
          year: 2025 + room.seasonYear,
          academyLevel: 2,
          usedIgns: allUsedIgns,
          minOvr,
          maxOvr: capOvr,
        });
        fallback.scouted = true;
        fallback.accolade = `${homeLeague} Domestic Free Agent`;
        candidates.push(fallback);
        allUsedIgns.add(fallback.ign.toLowerCase());
      }

      // Slot 2: Generational Domestic Wonderkid (capped at capOvr, NO import slot!)
      const role2 = chosenRoles[1];
      const wkMax = Math.min(86, capOvr);
      const wkMin = Math.max(58, Math.min(wkMax - 2, maxHumanAvg - 2));
      const wonderkid = generateRegionalRegen({
        region: homeLeague,
        role: role2,
        year: 2025 + room.seasonYear,
        academyLevel: 3,
        usedIgns: allUsedIgns,
        minOvr: wkMin,
        maxOvr: wkMax,
      });
      wonderkid.age = randInt(17, 19);
      wonderkid.potential = Math.max(wonderkid.rating + 10, randInt(93, 98));
      wonderkid.scoutGrade = getScoutGrade(wonderkid.potential);
      wonderkid.scouted = true;
      wonderkid.accolade = `${homeLeague} Generational Prodigy (${wonderkid.potential} POT · Domestic)`;
      candidates.push(wonderkid);
      allUsedIgns.add(wonderkid.ign.toLowerCase());

      // Slot 3: Naturalized Residency Veteran (<= capOvr, NO import slot!)
      const role3 = chosenRoles[2];
      const resPool = cappedAuctionSource.filter(
        (p) =>
          p.role === role3 &&
          p.rating >= minOvr &&
          !humanPlayerIds.has(p.id) &&
          !allUsedIgns.has(p.ign.toLowerCase())
      );
      const resFallback = cappedAuctionSource.filter(
        (p) =>
          p.rating >= minOvr &&
          !humanPlayerIds.has(p.id) &&
          !allUsedIgns.has(p.ign.toLowerCase())
      );
      const resSource = resPool.length > 0 ? resPool : resFallback;
      if (resSource.length > 0) {
        const chosen = resSource[Math.floor(Math.random() * resSource.length)];
        const naturalized = enrichFranchisePlayer(chosen, true);
        naturalized.region = homeLeague;
        naturalized.accolade = `${homeLeague} Resident (No Import Slot!)`;
        candidates.push(naturalized);
        allUsedIgns.add(naturalized.ign.toLowerCase());
      } else {
        const fallback = generateRegionalRegen({
          region: homeLeague,
          role: role3,
          year: 2025 + room.seasonYear,
          academyLevel: 2,
          usedIgns: allUsedIgns,
          minOvr,
          maxOvr: capOvr,
        });
        fallback.scouted = true;
        fallback.accolade = `${homeLeague} Resident Free Agent`;
        candidates.push(fallback);
        allUsedIgns.add(fallback.ign.toLowerCase());
      }

      // Slot 4: International Import (<= capOvr — Viper/elite imports only appear once your team is Tier 1 & high enough OVR!)
      const role4 = chosenRoles[3];
      const impPool = cappedAuctionSource.filter(
        (p) =>
          p.role === role4 &&
          p.rating >= minOvr &&
          !humanPlayerIds.has(p.id) &&
          !allUsedIgns.has(p.ign.toLowerCase())
      );
      const impFallback = cappedAuctionSource.filter(
        (p) =>
          p.rating >= minOvr &&
          !humanPlayerIds.has(p.id) &&
          !allUsedIgns.has(p.ign.toLowerCase())
      );
      const impSource = impPool.length > 0 ? impPool : impFallback;
      if (impSource.length > 0) {
        const chosen = impSource[Math.floor(Math.random() * impSource.length)];
        const enriched = enrichFranchisePlayer(chosen, true);
        candidates.push(enriched);
        allUsedIgns.add(enriched.ign.toLowerCase());
      } else {
        const fallback = generateRegionalRegen({
          region: homeLeague,
          role: role4,
          year: 2025 + room.seasonYear,
          academyLevel: 2,
          usedIgns: allUsedIgns,
          minOvr,
          maxOvr: capOvr,
        });
        fallback.scouted = true;
        candidates.push(fallback);
        allUsedIgns.add(fallback.ign.toLowerCase());
      }

      return candidates;
    }

    for (const role of chosenRoles) {
      const starPool = auctionSource.filter(
        (p) =>
          p.role === role &&
          p.rating >= 85 &&
          p.rating <= 97 &&
          !humanPlayerIds.has(p.id) &&
          !humanIgns.has(p.ign.toLowerCase()) &&
          !usedCandidateIgns.has(p.ign.toLowerCase())
      );
      const fallbackPool = auctionSource.filter(
        (p) =>
          p.role === role &&
          !humanPlayerIds.has(p.id) &&
          !usedCandidateIgns.has(p.ign.toLowerCase())
      );
      const pool = starPool.length > 0 ? starPool : fallbackPool;
      if (pool.length === 0) continue;

      const pick = clonePlayer(pool[Math.floor(Math.random() * pool.length)]);
      candidates.push(pick);
      usedCandidateIgns.add(pick.ign.toLowerCase());
    }

    return candidates;
  }

  public submitAuctionBids(
    code: string,
    playerId: string,
    bids: Record<string, number>,
    bidYears?: Record<string, 1 | 2 | 3>
  ): RoomState {
    const room = this.requireRoom(code);
    if (
      (room.phase !== 'PRE_SUMMER_AUCTION' &&
        room.phase !== 'OFFSEASON_AUCTION') ||
      !room.auction
    ) {
      throw new Error('Not currently in an Auction phase.');
    }
    if (room.auction.resolved) {
      throw new Error('This auction has already been resolved.');
    }
    const team = this.requireHumanTeam(room, playerId);
    const auction = room.auction;

    const sanitized: Record<string, number> = {};
    const sanitizedYears: Record<string, 1 | 2 | 3> = {};
    let totalBid = 0;
    for (const cand of auction.candidates) {
      const raw = Number(bids?.[cand.id] ?? 0);
      if (!Number.isFinite(raw) || raw < 0) {
        throw new Error('All auction bids must be non-negative numbers.');
      }
      const clean = Math.round(raw * 10) / 10;
      sanitized[cand.id] = clean;
      const rawYear = Number(bidYears?.[cand.id] ?? 1);
      sanitizedYears[cand.id] = rawYear === 3 ? 3 : rawYear === 2 ? 2 : 1;
      totalBid += clean;
    }
    totalBid = Math.round(totalBid * 10) / 10;

    if (totalBid > team.budget + 0.001) {
      throw new Error(
        `Total bids ($${totalBid.toFixed(1)}M) exceed your budget ($${team.budget.toFixed(1)}M).`
      );
    }

    auction.bidsByTeam[team.id] = sanitized;
    const roomBidYears = this.auctionBidYearsByRoom.get(room.code) ?? {};
    roomBidYears[team.id] = sanitizedYears;
    this.auctionBidYearsByRoom.set(room.code, roomBidYears);
    if (!auction.lockedTeamIds.includes(team.id)) {
      auction.lockedTeamIds.push(team.id);
    }

    const allLocked = room.humanTeamIds.every((hid) =>
      auction.lockedTeamIds.includes(hid)
    );

    if (allLocked) {
      const results: AuctionResultItem[] = [];

      for (const cand of auction.candidates) {
        const detailedBids: Array<{
          teamId: string;
          teamName: string;
          amount: number;
          years: 1 | 2 | 3;
          isAi?: boolean;
        }> = [];
        for (const hid of room.humanTeamIds) {
          const amt = auction.bidsByTeam[hid]?.[cand.id] ?? 0;
          if (amt > 0) {
            const yr = roomBidYears[hid]?.[cand.id] ?? 1;
            detailedBids.push({
              teamId: hid,
              teamName: room.teams[hid]?.name ?? hid,
              amount: amt,
              years: yr,
            });
          }
        }

        // Only AI orgs in the SAME league tier bid against you (Amateur vs Amateur, Academy vs Academy, Tier 1 vs Tier 1!)
        const diffCfg = this.getDifficultyConfig(room);
        const anyHumanTier1 = room.humanTeamIds.some(
          (hid) => (room.teams[hid]?.leagueTier ?? 1) === 1
        );
        const anyHumanTier2 = room.humanTeamIds.some(
          (hid) => (room.teams[hid]?.leagueTier ?? 1) === 2
        );
        const bidderLeagueIds =
          !anyHumanTier1 && !anyHumanTier2 &&
          room.amateurLeagueTeamIds &&
          room.amateurLeagueTeamIds.length > 0
            ? room.amateurLeagueTeamIds
            : !anyHumanTier1 &&
                room.academyLeagueTeamIds &&
                room.academyLeagueTeamIds.length > 0
              ? room.academyLeagueTeamIds
              : room.homeLeagueTeamIds;
        const aiPeerOrgs = bidderLeagueIds
          .map((id) => room.teams[id])
          .filter((t): t is CompetitorTeam => Boolean(t && !t.isHuman));
        if (aiPeerOrgs.length > 0) {
          const bidderAi = aiPeerOrgs[Math.floor(Math.random() * aiPeerOrgs.length)];
          const effVal = anyHumanTier1
            ? Math.max(cand.rating, (cand.potential ?? cand.rating) - 4)
            : cand.rating;
          const baseAiBid =
            !anyHumanTier1 && !anyHumanTier2
              ? 0.4 + Math.random() * 1.1 // Realistic Amateur AI bids ($0.5M - $1.5M)
              : !anyHumanTier1
                ? 0.8 + Math.random() * 1.6 // Realistic Academy AI bids ($1.0M - $2.5M)
                : effVal >= 94
                  ? 6.5 + Math.random() * 3.5
                  : effVal >= 90
                    ? 4.0 + Math.random() * 2.5
                    : effVal >= 86
                      ? 2.2 + Math.random() * 1.8
                      : 1.2 + Math.random() * 1.0;
          const aiBidM = Math.max(
            0.5,
            Math.round(baseAiBid * diffCfg.aiAuctionMult * 2) / 2
          );
          detailedBids.push({
            teamId: bidderAi.id,
            teamName: bidderAi.name,
            amount: aiBidM,
            years: 2,
            isAi: true,
          });
        }

        detailedBids.sort((a, b) => {
          if (Math.abs(b.amount - a.amount) >= 0.001) {
            return b.amount - a.amount;
          }
          return b.years - a.years;
        });

        const allBids = detailedBids.map(({ teamId, teamName, amount }) => ({
          teamId,
          teamName,
          amount,
        }));

        if (detailedBids.length === 0) {
          results.push({
            player: cand,
            winnerTeamId: null,
            winningBid: 0,
            allBids: [],
          });
          continue;
        }

        const topAmount = detailedBids[0].amount;
        const tiedAmount = detailedBids.filter(
          (b) => Math.abs(b.amount - topAmount) < 0.001
        );
        const maxYears = Math.max(...tiedAmount.map((b) => b.years));
        const tiedTop = tiedAmount.filter((b) => b.years === maxYears);
        const winningBidEntry =
          tiedTop[Math.floor(Math.random() * tiedTop.length)];
        const winnerTeam = room.teams[winningBidEntry.teamId];

        if (winnerTeam) {
          this.awardBudget(winnerTeam, -winningBidEntry.amount);
          const wonPlayer =
            room.settings.gameMode === 'FRANCHISE_MANAGER'
              ? enrichFranchisePlayer(cand)
              : clonePlayer(cand);
          const annualSal = getPlayerAnnualSalary(wonPlayer.rating);
          wonPlayer.annualSalary = annualSal;
          wonPlayer.contractYearsLeft = winningBidEntry.years;
          const currentStarter = winnerTeam.roster[wonPlayer.role];
          const dupInOtherRole = ROLES.filter((r) => r !== wonPlayer.role).some(
            (r) =>
              winnerTeam.roster[r]?.ign.toLowerCase() ===
              wonPlayer.ign.toLowerCase()
          );
          const importBlocked =
            room.settings.gameMode === 'FRANCHISE_MANAGER' &&
            wonPlayer.region !== room.settings.homeLeague &&
            this.countOtherStarterImports(room, winnerTeam, wonPlayer.role) >= 2;

          if (importBlocked) {
            if (winnerTeam.bench.length < 2) {
              winnerTeam.bench.push(wonPlayer);
            } else {
              let lowestIdx = 0;
              for (let i = 1; i < winnerTeam.bench.length; i++) {
                if (winnerTeam.bench[i].rating < winnerTeam.bench[lowestIdx].rating) {
                  lowestIdx = i;
                }
              }
              winnerTeam.bench[lowestIdx] = wonPlayer;
            }
          } else if (!dupInOtherRole && !currentStarter) {
            winnerTeam.roster[wonPlayer.role] = wonPlayer;
          } else if (
            !dupInOtherRole &&
            currentStarter &&
            wonPlayer.rating > currentStarter.rating
          ) {
            winnerTeam.roster[wonPlayer.role] = wonPlayer;
            this.addToBenchIfRoom(winnerTeam, currentStarter);
          } else if (winnerTeam.bench.length < 2) {
            this.addToBenchIfRoom(winnerTeam, wonPlayer);
          } else if (!dupInOtherRole) {
            winnerTeam.roster[wonPlayer.role] = wonPlayer;
          }

          this.recalcTeamRating(winnerTeam);
          results.push({
            player: wonPlayer,
            winnerTeamId: winnerTeam.id,
            winnerTeamName: winnerTeam.name,
            winningBid: winningBidEntry.amount,
            allBids,
          });
          this.addSystemMessage(
            room,
            `🔨 ${winnerTeam.name} won ${wonPlayer.ign} (${wonPlayer.role}, ${wonPlayer.rating} OVR, ${wonPlayer.contractYearsLeft}yr) for $${winningBidEntry.amount.toFixed(1)}M!`
          );
          const originStr = auction.candidateOrigins?.[cand.id] ?? '';
          const expiringFrom = originStr.startsWith('Expiring from ')
            ? originStr.slice('Expiring from '.length)
            : null;
          const runnerUpBid = allBids.find((b) => b.teamId !== winnerTeam.id);
          if (expiringFrom && expiringFrom !== winnerTeam.name) {
            this.pushNews(
              room,
              'TRANSFER',
              `[SOURCES] ${winnerTeam.name} STEALS ${wonPlayer.ign} '${String(wonPlayer.year).slice(-2)} from ${expiringFrom} for $${winningBidEntry.amount.toFixed(1)}M!`
            );
          } else if (runnerUpBid) {
            this.pushNews(
              room,
              'TRANSFER',
              `[SOURCES] ${winnerTeam.name} outbids ${runnerUpBid.teamName} to sign ${wonPlayer.ign} '${String(wonPlayer.year).slice(-2)} for $${winningBidEntry.amount.toFixed(1)}M!`
            );
          } else {
            this.pushNews(
              room,
              'TRANSFER',
              `[SOURCES] ${winnerTeam.name} signs free agent ${wonPlayer.ign} '${String(wonPlayer.year).slice(-2)} for $${winningBidEntry.amount.toFixed(1)}M!`
            );
          }
        }
      }

      auction.results = results;
      auction.resolved = true;
      this.auctionBidYearsByRoom.delete(room.code);
      this.refreshPendingMatchesAndStandings(room);
    }

    return room;
  }

  public continueFromAuction(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    this.requireHumanTeam(room, playerId);
    if (
      (room.phase !== 'PRE_SUMMER_AUCTION' &&
        room.phase !== 'OFFSEASON_AUCTION') ||
      !room.auction?.resolved
    ) {
      throw new Error('Wait until the Auction is resolved.');
    }

    if (room.phase === 'OFFSEASON_AUCTION') {
      room.auction = null;
      room.activeMatchId = null;

      for (const hid of room.humanTeamIds) {
        const team = room.teams[hid];
        if (!team) continue;
        if (!team.offseason) {
          team.offseason = {
            status: 'REDRAFT',
            maxKeepers: 3,
            keptPlayerIds: [],
            retiredPlayers: [],
            progressionNotes: [],
            currentOffer: null,
            rerollsLeft: 2 + (hasCoachPerk(team.coach, 'EXTRA_REROLL') ? 1 : 0),
          };
        }
        const allFilled = ROLES.every((r) => Boolean(team.roster[r]));
        team.offseason.status = allFilled ? 'DONE' : 'REDRAFT';
      }

      const allTeamsDone = room.humanTeamIds.every(
        (hid) => room.teams[hid]?.offseason?.status === 'DONE'
      );
      if (allTeamsDone) {
        this.checkOffseasonAllDone(room);
      } else {
        room.phase = 'OFFSEASON';
        this.addSystemMessage(
          room,
          `📅 Year ${room.seasonYear} Offseason Redraft is open! Spin Worlds teams to fill open starter slots.`
        );
      }
      return room;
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

  // ==================== INTERACTIVE GM DILEMMAS ====================

  public resolveDilemma(
    code: string,
    playerId: string,
    choice: 'A' | 'B'
  ): RoomState {
    const room = this.requireRoom(code);
    const team = this.requireHumanTeam(room, playerId);
    const dilemma = team.activeDilemma;
    if (!dilemma) {
      throw new Error('You have no active GM dilemma to resolve.');
    }
    if (choice !== 'A' && choice !== 'B') {
      throw new Error('Choice must be "A" or "B".');
    }

    let outcomeText = '';

    switch (dilemma.type) {
      case 'TRADE_REQUEST': {
        const targetId = dilemma.playerId;
        let starterRole: Role | null = null;
        let benchIdx = -1;
        for (const r of ROLES) {
          if (team.roster[r]?.id === targetId) {
            starterRole = r;
            break;
          }
        }
        if (!starterRole) {
          benchIdx = team.bench.findIndex((p) => p.id === targetId);
        }

        if (choice === 'A') {
          const incoming = dilemma.tradeOfferPlayer
            ? clonePlayer(dilemma.tradeOfferPlayer)
            : null;
          if (incoming) {
            if (starterRole) {
              team.roster[starterRole] = incoming;
            } else if (benchIdx !== -1) {
              team.bench.splice(benchIdx, 1);
              const existingStarter = team.roster[incoming.role];
              if (!existingStarter || incoming.rating > existingStarter.rating) {
                team.roster[incoming.role] = incoming;
                this.addToBenchIfRoom(team, existingStarter);
              } else {
                this.addToBenchIfRoom(team, incoming);
              }
            } else {
              const existingStarter = team.roster[incoming.role];
              team.roster[incoming.role] = incoming;
              this.addToBenchIfRoom(team, existingStarter);
            }
          }
          this.awardBudget(team, 2.0);
          outcomeText = `Honored trade: sent ${dilemma.playerIgn ?? 'star'} away for ${
            incoming ? `${incoming.ign} (${incoming.rating} OVR)` : 'assets'
          } + $2.0M.`;
        } else {
          const player = starterRole
            ? team.roster[starterRole]
            : benchIdx !== -1
            ? team.bench[benchIdx]
            : undefined;
          if (team.budget >= 1.5) {
            this.awardBudget(team, -1.5);
            if (player) player.wantsTrade = false;
            outcomeText = `Paid $1.5M loyalty bonus — ${
              dilemma.playerIgn ?? 'star'
            } committed to ${team.name}.`;
          } else {
            if (player) {
              adjustPlayerRating(player, -2);
              player.wantsTrade = false;
            }
            outcomeText = `Could not afford $1.5M bonus — ${
              dilemma.playerIgn ?? 'star'
            } suffered -2 OVR morale drop.`;
          }
        }
        break;
      }

      case 'BOOTCAMP': {
        if (choice === 'A') {
          if (team.budget < 2.0) {
            throw new Error(
              'Insufficient budget ($2.0M required) to fund Korea Bootcamp.'
            );
          }
          this.awardBudget(team, -2.0);
          team.formBonus = Math.max(team.formBonus ?? 0, 0.6);
          const notes = new Set(team.formNotes ?? []);
          notes.add('🔥 Korea Bootcamp (+0.6)');
          team.formNotes = Array.from(notes);

          const starters = ROLES.map((r) => team.roster[r]).filter(
            (p): p is ProPlayer => Boolean(p)
          );
          const target =
            starters.find((p) => p.id === dilemma.playerId) ??
            [...starters].sort((a, b) => a.rating - b.rating)[0];
          if (target) {
            adjustPlayerRating(target, 1);
          }
          outcomeText = `Funded Korea Bootcamp (-$2.0M): 🔥 In Form (+0.6)${
            target ? ` & ${target.ign} +1 OVR` : ''
          }!`;
        } else {
          team.cohesionBonus = Math.min(
            1.0,
            Math.round(((team.cohesionBonus ?? 0) + 0.3) * 10) / 10
          );
          team.cohesionNotes = [
            ...(team.cohesionNotes ?? []),
            '🏠 Home Preparation (+0.3)',
          ];
          outcomeText = `Stayed home to save $2.0M (+0.3 Cohesion).`;
        }
        break;
      }

      case 'ACADEMY_PROSPECT': {
        if (choice === 'A') {
          if (!dilemma.prospectPlayer) {
            throw new Error('Prospect data missing.');
          }
          const prospect = clonePlayer(dilemma.prospectPlayer);
          prospect.isProspect = true;
          if (team.bench.length < 2) {
            team.bench.push(prospect);
            outcomeText = `Promoted wonderkid ${prospect.ign} (${prospect.role}, ${prospect.rating} OVR) to the Bench!`;
          } else {
            let lowestIdx = 0;
            for (let i = 1; i < team.bench.length; i++) {
              if (team.bench[i].rating < team.bench[lowestIdx].rating) {
                lowestIdx = i;
              }
            }
            const dropped = team.bench[lowestIdx];
            team.bench[lowestIdx] = prospect;
            outcomeText = `Promoted wonderkid ${prospect.ign} (${prospect.role}, ${prospect.rating} OVR) to the Bench (released ${dropped.ign}).`;
          }
        } else {
          this.awardBudget(team, 2.5);
          outcomeText = `Sold ${
            dilemma.prospectPlayer?.ign ?? 'prospect'
          }'s contract for +$2.5M!`;
        }
        break;
      }

      case 'EGO_CLASH': {
        if (choice === 'A') {
          const starters = ROLES.map((r) => team.roster[r]).filter(
            (p): p is ProPlayer => Boolean(p)
          );
          const sorted = [...starters].sort((a, b) => b.rating - a.rating);
          const highest = sorted[0];
          const lowest = sorted[sorted.length - 1];
          if (highest) adjustPlayerRating(highest, 1);
          if (lowest && lowest.id !== highest?.id) adjustPlayerRating(lowest, -1);
          outcomeText = `Backed primary carry: ${highest?.ign ?? 'Carry'} +1 OVR${
            lowest && lowest.id !== highest?.id ? `, ${lowest.ign} -1 OVR` : ''
          }.`;
        } else {
          if (team.budget < 1.0) {
            throw new Error(
              'Insufficient budget ($1.0M required) for Team Mediation.'
            );
          }
          this.awardBudget(team, -1.0);
          team.cohesionBonus = Math.min(
            1.0,
            Math.round(((team.cohesionBonus ?? 0) + 0.3) * 10) / 10
          );
          team.cohesionNotes = [
            ...(team.cohesionNotes ?? []),
            '🤝 Team Mediation (+0.3)',
          ];
          outcomeText = `Hosted Team Mediation (-$1.0M): +0.3 Cohesion.`;
        }
        break;
      }

      case 'TIER1_BUYOUT': {
        const targetId = dilemma.playerId;
        let starterRole: Role | null = null;
        for (const r of ROLES) {
          if (team.roster[r]?.id === targetId) {
            starterRole = r;
            break;
          }
        }
        const buyoutM = dilemma.buyoutOfferM ?? 5.0;
        const buyerName = dilemma.buyerTeamName ?? `Tier 1 ${room.settings.homeLeague}`;

        if (choice === 'A') {
          this.awardBudget(team, buyoutM);
          let replacementIgn = 'Academy Call-Up';
          if (starterRole) {
            const benchIdx = team.bench.findIndex((p) => p.role === starterRole);
            if (benchIdx !== -1) {
              const promotedSub = team.bench.splice(benchIdx, 1)[0];
              team.roster[starterRole] = promotedSub;
              replacementIgn = `${promotedSub.ign} (${promotedSub.rating} OVR)`;
            } else {
              const allUsedIgns = new Set<string>();
              for (const t of Object.values(room.teams)) {
                for (const r of ROLES) {
                  const pl = t.roster[r];
                  if (pl) allUsedIgns.add(pl.ign.toLowerCase());
                }
                for (const b of t.bench) allUsedIgns.add(b.ign.toLowerCase());
              }
              const regen = generateRegionalRegen({
                region: room.settings.homeLeague,
                role: starterRole,
                year: 2025 + room.seasonYear,
                academyLevel: team.facilities?.academy ?? 1,
                usedIgns: allUsedIgns,
                minOvr: 54,
                maxOvr: 62,
              });
              team.roster[starterRole] = regen;
              replacementIgn = `${regen.ign} (${regen.rating} OVR)`;
            }
          }
          this.pushNews(
            room,
            'TRANSFER',
            `[TIER 1 BUYOUT] ${buyerName} bought out ${dilemma.playerIgn ?? 'Academy star'} from ${team.name} for $${buyoutM.toFixed(1)}M!`
          );
          outcomeText = `Accepted $${buyoutM.toFixed(1)}M buyout from ${buyerName}! ${replacementIgn} steps up into the starting lineup.`;
        } else {
          team.cohesionBonus = Math.min(
            1.0,
            Math.round(((team.cohesionBonus ?? 0) + 0.2) * 10) / 10
          );
          team.cohesionNotes = [
            ...(team.cohesionNotes ?? []),
            '🔒 Rejected Tier 1 Buyout (+0.2)',
          ];
          outcomeText = `Rejected ${buyerName}'s $${buyoutM.toFixed(1)}M buyout! ${dilemma.playerIgn ?? 'Star'} stays locked in for the Promotion Gauntlet (+0.2 Cohesion).`;
        }
        break;
      }
    }

    team.activeDilemma = null;
    team.dilemmaHistory.push(outcomeText);
    this.recalcTeamRating(team);
    this.refreshPendingMatchesAndStandings(room);
    this.addSystemMessage(room, `📋 ${team.name}: ${outcomeText}`);

    return room;
  }

  // ==================== MULTI-YEAR DYNASTY & OFFSEASON ====================

  public startOffseason(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    this.requireHost(room, playerId);
    if (room.phase !== 'SEASON_SUMMARY') {
      throw new Error('Offseason can only be started from the Season Summary.');
    }

    const worldsParticipants = new Set(room.worlds?.participantIds ?? []);
    const expiringPool: Array<{ player: ProPlayer; origin: string }> = [];

    for (const hid of room.humanTeamIds) {
      const team = room.teams[hid];
      if (!team) continue;

      const retiredPlayers: HallOfFameEntry[] = [];
      const progressionNotes: string[] = [];
      const missedWorlds = !worldsParticipants.has(team.id);

      const processPlayer = (
        p: ProPlayer,
        removeFromTeam: () => void,
        isBench = false
      ): boolean => {
        p.seasonGrowthApplied = 0;
        p.seasonsPlayed = (p.seasonsPlayed ?? 0) + 1;
        p.age = (p.age ?? 21) + 1;

        const hasProspectDev = hasCoachPerk(team.coach, 'PROSPECT_DEV');
        const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
        const capPot = Math.min(99, p.potential ?? 96);

        if (isFranchise && p.age <= 22 && p.rating < capPot) {
          const rawGain =
            p.isProspect || p.isRegen || hasProspectDev
              ? 2
              : randInt(1, 2);
          const nextRating = Math.min(capPot, p.rating + rawGain);
          const actual = nextRating - p.rating;
          if (actual > 0) {
            p.baseRating = p.baseRating ?? p.rating;
            p.rating = nextRating;
            p.dynamicDelta = p.rating - p.baseRating;
            progressionNotes.push(
              `📈 ${p.ign} (${p.age}y) developed +${actual} OVR → ${p.rating} OVR (POT ${capPot})!`
            );
          }
        } else if (p.isProspect || p.benchTrait === 'PRODIGY') {
          const growth = hasProspectDev ? 4 : Math.random() < 0.5 ? 3 : 4;
          const actual = adjustPlayerRating(p, growth, true);
          if (actual > 0) {
            progressionNotes.push(
              `🌟 ${p.ign} (Prodigy${hasProspectDev ? ` · ${team.coach!.name}` : ''}) exploded +${actual} OVR → ${p.rating} OVR!`
            );
          }
        } else if (
          p.seasonsPlayed >= 3 ||
          (p.year <= 2016 && p.seasonsPlayed >= 2)
        ) {
          if (Math.random() < 0.35) {
            const hofEntry: HallOfFameEntry = {
              id: uid('hof'),
              playerId: p.id,
              ign: p.ign,
              year: p.year,
              role: p.role,
              teamShort: p.teamShort,
              teamName: p.teamName,
              peakOvr: Math.max(p.rating, p.baseRating ?? p.rating),
              seasonsPlayed: p.seasonsPlayed,
              titles: p.careerTitles ?? 0,
              mvps: p.careerMvps ?? 0,
              retiredInYear: room.seasonYear,
              orgName: team.name,
            };
            room.hallOfFame.push(hofEntry);
            retiredPlayers.push(hofEntry);
            removeFromTeam();
            progressionNotes.push(
              `🏛️ ${p.ign} '${String(p.year).slice(-2)} retired into the Hall of Fame!`
            );
            return false;
          } else {
            const dip = Math.random() < 0.5 ? -1 : -2;
            const actual = adjustPlayerRating(p, dip, true);
            p.retiringSoon = true;
            if (actual < 0) {
              progressionNotes.push(
                `⏳ ${p.ign} aged ${actual} OVR → ${p.rating} OVR (🕯️ Final Dance / Retirement Watch).`
              );
            } else {
              progressionNotes.push(
                `🕯️ ${p.ign} enters Retirement Watch (Final Dance season).`
              );
            }
          }
        } else if ((team.mvpPoints[p.id] ?? 0) >= 4) {
          const actual = adjustPlayerRating(p, 1, true);
          if (actual > 0) {
            progressionNotes.push(
              `🔥 ${p.ign} breakout season +${actual} OVR → ${p.rating} OVR!`
            );
          }
        } else if (isBench && hasProspectDev) {
          const actual = adjustPlayerRating(p, 1, true);
          if (actual > 0) {
            progressionNotes.push(
              `🧠 ${p.ign} (Bench Dev · ${team.coach!.name}) grew +${actual} OVR → ${p.rating} OVR!`
            );
          }
        }

        if (missedWorlds && p.rating >= 90 && Math.random() < 0.3) {
          p.wantsTrade = true;
          progressionNotes.push(
            `⚠️ ${p.ign} is frustrated after missing Worlds and wants a trade.`
          );
        }

        // Contract expiration check
        p.contractYearsLeft = Math.max(0, (p.contractYearsLeft ?? 1) - 1);
        p.annualSalary = getPlayerAnnualSalary(p.rating);
        if (p.contractYearsLeft === 0) {
          removeFromTeam();
          expiringPool.push({
            player: clonePlayer(p),
            origin: `Expiring from ${team.name}`,
          });
          progressionNotes.push(
            `📄 ${p.ign}'s contract expired — enters Offseason Free Agency Auction!`
          );
          return false;
        }

        progressionNotes.push(
          `🔒 ${p.ign} locked (${p.contractYearsLeft} yr${p.contractYearsLeft === 1 ? '' : 's'} left).`
        );
        return true;
      };

      for (const role of ROLES) {
        const starter = team.roster[role];
        if (!starter) continue;
        processPlayer(starter, () => {
          delete team.roster[role];
        });
      }

      for (let i = team.bench.length - 1; i >= 0; i--) {
        const bp = team.bench[i];
        processPlayer(
          bp,
          () => {
            team.bench.splice(i, 1);
          },
          true
        );
      }

      team.formBonus = 0;
      team.formNotes = [];
      team.activeDilemma = null;
      team.benchScoutOffer = null;
      team.academyScoutOffer = null;
      team.trainingProgram = null;
      team.trainingUsedThisStage = false;
      team.activeShopOffer = null;
      this.recalcTeamRating(team);

      team.offseason = {
        status: 'REDRAFT',
        maxKeepers: 3,
        keptPlayerIds: [],
        retiredPlayers,
        progressionNotes,
        currentOffer: null,
        rerollsLeft: 2 + (hasCoachPerk(team.coach, 'EXTRA_REROLL') ? 1 : 0),
        scoutReportsLeft: 4 + (hasCoachPerk(team.coach, 'EXTRA_REROLL') ? 2 : 0),
      };
    }

    // Build Offseason Free Agency Steal Auction
    expiringPool.sort((a, b) => b.player.rating - a.player.rating);
    const candidates: ProPlayer[] = [];
    const candidateOrigins: Record<string, string> = {};
    const seenCandidateIds = new Set<string>();
    const seenCandidateIgns = new Set<string>();

    for (const entry of expiringPool) {
      if (candidates.length >= 6) break;
      if (
        seenCandidateIds.has(entry.player.id) ||
        seenCandidateIgns.has(entry.player.ign.toLowerCase())
      ) {
        continue;
      }
      candidates.push(entry.player);
      candidateOrigins[entry.player.id] = entry.origin;
      seenCandidateIds.add(entry.player.id);
      seenCandidateIgns.add(entry.player.ign.toLowerCase());
    }

    if (candidates.length < 4) {
      const usedIds = this.getUsedPlayerIds(room);
      const lockedHumanIgns = new Set<string>();
      for (const hid of room.humanTeamIds) {
        const t = room.teams[hid];
        if (!t) continue;
        for (const p of Object.values(t.roster)) {
          if (p) lockedHumanIgns.add(p.ign.toLowerCase());
        }
        for (const b of t.bench) {
          lockedHumanIgns.add(b.ign.toLowerCase());
        }
      }

      const isFranchise = room.settings.gameMode === 'FRANCHISE_MANAGER';
      const anyHumanTier1 = room.humanTeamIds.some(
        (hid) => (room.teams[hid]?.leagueTier ?? 1) === 1
      );
      const maxHumanAvg = Math.round(
        Math.max(
          ...room.humanTeamIds.map((hid) => room.teams[hid]?.rating.baseAvg ?? 60),
          55
        )
      );
      const capOvr = isFranchise
        ? Math.min(96, maxHumanAvg + 5)
        : 95;

      if (isFranchise && !anyHumanTier1) {
        const rolesTopUp = shuffle(ROLES);
        let idx = 0;
        while (candidates.length < 4) {
          const regen = generateRegionalRegen({
            region: room.settings.homeLeague,
            role: rolesTopUp[idx % rolesTopUp.length],
            year: 2025 + room.seasonYear,
            academyLevel: 2,
            usedIgns: new Set<string>([...seenCandidateIgns, ...lockedHumanIgns]),
            minOvr: Math.max(36, Math.min(capOvr - 2, maxHumanAvg - 1)),
            maxOvr: capOvr,
          });
          regen.scouted = true;
          candidates.push(regen);
          candidateOrigins[regen.id] = `${room.settings.homeLeague} Regional FA`;
          seenCandidateIds.add(regen.id);
          seenCandidateIgns.add(regen.ign.toLowerCase());
          idx++;
        }
      } else {
        const topUpSource = isFranchise ? getModernFranchisePlayers() : ALL_PLAYERS;
        const minTopUp = isFranchise ? Math.max(58, maxHumanAvg - 2) : 85;
        const topUpPool = shuffle(
          topUpSource.filter(
            (p) =>
              p.rating >= minTopUp &&
              p.rating <= capOvr &&
              !usedIds.has(p.id) &&
              !seenCandidateIds.has(p.id) &&
              !seenCandidateIgns.has(p.ign.toLowerCase()) &&
              !lockedHumanIgns.has(p.ign.toLowerCase())
          )
        );
        for (const fa of topUpPool) {
          if (candidates.length >= 4) break;
          const cloned = isFranchise
            ? enrichFranchisePlayer(fa, true)
            : clonePlayer(fa);
          candidates.push(cloned);
          candidateOrigins[cloned.id] = 'Free Agent';
          seenCandidateIds.add(cloned.id);
          seenCandidateIgns.add(cloned.ign.toLowerCase());
        }
      }
    }

    room.seasonYear += 1;
    room.spring = null;
    room.msi = null;
    room.summer = null;
    room.worlds = null;
    room.seasonAwards = undefined;
    room.activeMatchId = null;
    room.activeMatchRevealStep = 0;
    this.auctionBidYearsByRoom.delete(room.code);
    room.auction = {
      isOffseason: true,
      candidates,
      candidateOrigins,
      bidsByTeam: {},
      lockedTeamIds: [],
      resolved: false,
      results: [],
    };
    room.phase = 'OFFSEASON_AUCTION';

    this.addSystemMessage(
      room,
      `🔨 Year ${room.seasonYear} Offseason Free Agency Auction is live! Bid to re-sign or STEAL expiring stars!`
    );
    return room;
  }

  public offseasonConfirmKeepers(
    code: string,
    playerId: string,
    keptPlayerIds: string[]
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'OFFSEASON') {
      throw new Error('Not currently in the Offseason phase.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (!team.offseason || team.offseason.status !== 'KEEPERS') {
      throw new Error('Keepers have already been confirmed.');
    }

    const uniqueIds = Array.from(new Set(keptPlayerIds ?? []));
    if (uniqueIds.length > team.offseason.maxKeepers) {
      throw new Error(
        `You can keep at most ${team.offseason.maxKeepers} players.`
      );
    }

    const validIds = new Set<string>();
    for (const r of ROLES) {
      if (team.roster[r]) validIds.add(team.roster[r]!.id);
    }
    for (const b of team.bench) {
      validIds.add(b.id);
    }

    for (const id of uniqueIds) {
      if (!validIds.has(id)) {
        throw new Error('Selected keeper is not on your roster or bench.');
      }
    }

    const keptSet = new Set(uniqueIds);
    const newRoster: Partial<Record<Role, ProPlayer>> = {};
    const newBench: ProPlayer[] = [];

    for (const r of ROLES) {
      const starter = team.roster[r];
      if (starter && keptSet.has(starter.id)) {
        newRoster[r] = starter;
      }
    }
    for (const b of team.bench) {
      if (keptSet.has(b.id)) {
        if (newBench.length < 2) {
          newBench.push(b);
        } else if (!newRoster[b.role]) {
          newRoster[b.role] = b;
        }
      }
    }

    team.roster = newRoster;
    team.bench = newBench;
    team.offseason.keptPlayerIds = uniqueIds;
    this.recalcTeamRating(team);

    const hasEmptyStarter = ROLES.some((r) => !team.roster[r]);
    team.offseason.status = hasEmptyStarter ? 'REDRAFT' : 'DONE';

    this.addSystemMessage(
      room,
      `${team.name} locked in ${uniqueIds.length} keeper(s) for Year ${room.seasonYear}.`
    );

    this.checkOffseasonAllDone(room);
    return room;
  }

  private ensureOffseasonRedraftReady(room: RoomState, team: CompetitorTeam): void {
    const hasOpenSlot = ROLES.some((r) => !team.roster[r]);
    if (!team.offseason) {
      team.offseason = {
        status: hasOpenSlot ? 'REDRAFT' : 'DONE',
        maxKeepers: 3,
        keptPlayerIds: ROLES.map((r) => team.roster[r]?.id).filter(
          (id): id is string => Boolean(id)
        ),
        retiredPlayers: [],
        progressionNotes: [],
        currentOffer: null,
        rerollsLeft: room.settings.rerollsPerPlayer,
        scoutReportsLeft: room.settings.gameMode === 'FRANCHISE_MANAGER' ? 5 : 0,
      };
    } else if (team.offseason.status !== 'REDRAFT' && hasOpenSlot) {
      team.offseason.status = 'REDRAFT';
    }
  }

  public offseasonSpin(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'OFFSEASON') {
      throw new Error('Not currently in the Offseason phase.');
    }
    const team = this.requireHumanTeam(room, playerId);
    this.ensureOffseasonRedraftReady(room, team);
    if (!team.offseason || team.offseason.status !== 'REDRAFT') {
      throw new Error('Not in the Offseason Redraft step.');
    }
    if (team.offseason.currentOffer !== null) {
      throw new Error('You already have an active redraft offer.');
    }

    const unfilledRoles = ROLES.filter((r) => !team.roster[r]);
    if (unfilledRoles.length === 0) {
      team.offseason.status = 'DONE';
      this.checkOffseasonAllDone(room);
      return room;
    }

    const teams = this.pickValidHistoricalTeamsForDraft(room, team, 3, new Set());
    team.offseason.currentOffer = {
      round: 5 - unfilledRoles.length + 1,
      teams,
      selectedTeamId: null,
    };
    return room;
  }

  public offseasonReroll(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'OFFSEASON') {
      throw new Error('Not currently in the Offseason phase.');
    }
    const team = this.requireHumanTeam(room, playerId);
    this.ensureOffseasonRedraftReady(room, team);
    if (!team.offseason || team.offseason.status !== 'REDRAFT') {
      throw new Error('Not in the Offseason Redraft step.');
    }
    if (!team.offseason.currentOffer) {
      throw new Error('Spin an offer before rerolling.');
    }
    if (team.offseason.rerollsLeft <= 0) {
      throw new Error('No offseason rerolls remaining.');
    }

    const prevIds = new Set(
      team.offseason.currentOffer.teams.map((t) => t.id)
    );
    team.offseason.rerollsLeft -= 1;
    const teams = this.pickValidHistoricalTeamsForDraft(room, team, 3, prevIds);
    team.offseason.currentOffer = {
      round: team.offseason.currentOffer.round,
      teams,
      selectedTeamId: null,
    };
    return room;
  }

  public offseasonSelectTeam(
    code: string,
    playerId: string,
    historicalTeamId: string
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'OFFSEASON') {
      throw new Error('Not currently in the Offseason phase.');
    }
    const team = this.requireHumanTeam(room, playerId);
    this.ensureOffseasonRedraftReady(room, team);
    if (!team.offseason || team.offseason.status !== 'REDRAFT') {
      throw new Error('Not in the Offseason Redraft step.');
    }
    if (!team.offseason.currentOffer) {
      throw new Error('No active redraft offer.');
    }
    const found = team.offseason.currentOffer.teams.find(
      (t) => t.id === historicalTeamId
    );
    if (!found) {
      throw new Error('Selected team is not in your current offer.');
    }

    team.offseason.currentOffer.selectedTeamId = historicalTeamId;
    return room;
  }

  public offseasonScoutOfferTeam(
    code: string,
    playerId: string,
    historicalTeamId: string
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'OFFSEASON') {
      throw new Error('Not currently in the Offseason phase.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (!team.offseason || !team.offseason.currentOffer) {
      throw new Error('No active offseason redraft offer.');
    }
    const reportsLeft = team.offseason.scoutReportsLeft ?? 0;
    if (reportsLeft <= 0) {
      throw new Error('No Scout Reports remaining for this offseason.');
    }
    const target = team.offseason.currentOffer.teams.find(
      (t) => t.id === historicalTeamId
    );
    if (!target) {
      throw new Error('Team not found in your current offer.');
    }
    const alreadyScouted = ROLES.every((r) => Boolean(target.players[r].scouted));
    if (alreadyScouted) {
      return room;
    }
    for (const r of ROLES) {
      const enriched = enrichFranchisePlayer(target.players[r], true);
      enriched.scouted = true;
      target.players[r] = enriched;
    }
    team.offseason.scoutReportsLeft = reportsLeft - 1;
    return room;
  }

  public offseasonPickPlayer(
    code: string,
    playerId: string,
    role: Role,
    contractYears: 1 | 2 | 3 = 1
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase !== 'OFFSEASON') {
      throw new Error('Not currently in the Offseason phase.');
    }
    const team = this.requireHumanTeam(room, playerId);
    this.ensureOffseasonRedraftReady(room, team);
    if (!team.offseason || team.offseason.status !== 'REDRAFT') {
      throw new Error('Not in the Offseason Redraft step.');
    }
    if (
      !team.offseason.currentOffer ||
      !team.offseason.currentOffer.selectedTeamId
    ) {
      throw new Error('Select a historical team first.');
    }
    if (!ROLES.includes(role)) {
      throw new Error('Invalid role.');
    }
    if (team.roster[role]) {
      throw new Error(`Your ${role} slot is already filled.`);
    }

    const selectedTeam = team.offseason.currentOffer.teams.find(
      (t) => t.id === team.offseason?.currentOffer?.selectedTeamId
    );
    if (!selectedTeam) {
      throw new Error('Selected team not found in current offer.');
    }

    const player = clonePlayer(selectedTeam.players[role]);
    const duplicateIgn = Object.values(team.roster).some(
      (p) => p && p.ign.toLowerCase() === player.ign.toLowerCase()
    );
    if (duplicateIgn) {
      throw new Error(`${player.ign} is already on your roster!`);
    }
    if (
      room.settings.gameMode === 'FRANCHISE_MANAGER' &&
      this.getTakenIgns(room, team.id, false).has(player.ign.toLowerCase())
    ) {
      throw new Error(`${player.ign} has already been signed by another manager!`);
    }

    this.applyDraftContract(team, player, role, contractYears);
    player.scouted = true;

    team.roster[role] = player;
    team.offseason.currentOffer = null;
    this.recalcTeamRating(team);

    const allFilled = ROLES.every((r) => Boolean(team.roster[r]));
    if (allFilled) {
      team.offseason.status = 'DONE';
      this.addSystemMessage(
        room,
        `${team.name} completed their Year ${room.seasonYear} roster (${team.rating.totalOvr} OVR)!`
      );
    }

    this.checkOffseasonAllDone(room);
    return room;
  }

  private checkOffseasonAllDone(room: RoomState): void {
    const allDone = room.humanTeamIds.every(
      (hid) => room.teams[hid]?.offseason?.status === 'DONE'
    );
    if (!allDone) return;

    // Retain only home-league teams so fresh international opponents are built in Year N
    const nextTeams: Record<string, CompetitorTeam> = {};
    for (const tid of room.homeLeagueTeamIds) {
      const t = room.teams[tid];
      if (t) nextTeams[tid] = t;
    }
    room.teams = nextTeams;

    // Refresh 1-2 random roles on each AI home-league team so the league evolves year-to-year
    const usedIds = this.getUsedPlayerIds(room);
    for (const tid of room.homeLeagueTeamIds) {
      const team = room.teams[tid];
      if (!team || team.isHuman) continue;

      const swapCount = Math.random() < 0.5 ? 1 : 2;
      const rolesToRefresh = shuffle(ROLES).slice(0, swapCount);
      const teamIgns = new Set(
        ROLES.map((r) => team.roster[r]?.ign.toLowerCase()).filter(
          (x): x is string => Boolean(x)
        )
      );

      for (const role of rolesToRefresh) {
        const current = team.roster[role];
        const targetOvr = current?.rating ?? 84;
        const pool = PLAYERS_BY_ROLE[role].filter(
          (p) =>
            !usedIds.has(p.id) &&
            !teamIgns.has(p.ign.toLowerCase()) &&
            Math.abs(p.rating - targetOvr) <= 6
        );
        const fallback = PLAYERS_BY_ROLE[role].filter(
          (p) => !teamIgns.has(p.ign.toLowerCase()) && p.id !== current?.id
        );
        const candidates = pool.length > 0 ? pool : fallback;
        if (candidates.length === 0) continue;

        const chosen = clonePlayer(
          candidates[Math.floor(Math.random() * candidates.length)]
        );
        if (current) teamIgns.delete(current.ign.toLowerCase());
        team.roster[role] = chosen;
        teamIgns.add(chosen.ign.toLowerCase());
        usedIds.add(chosen.id);
      }
    }

    // Reset seasonal split state while preserving dynasty continuity (budget, bench, dynastyTitles, h2h, history, HoF)
    for (const tid of room.homeLeagueTeamIds) {
      const team = room.teams[tid];
      if (!team) continue;
      team.preSpringTransfer = defaultPreSpringState();
      team.preSummerTransfer = defaultPreSummerState();
      team.mvpPoints = {};
      team.activeDilemma = null;
      team.benchScoutOffer = null;
      team.activeShopOffer = null;
      team.sponsor = null;
      team.offseason = undefined;
      for (const r of ROLES) {
        const sp = team.roster[r];
        if (sp) {
          sp.seasonGrowthApplied = 0;
          sp.trainingGrowthThisSeason = 0;
          sp.fatigued = false;
          sp.slumped = false;
          // Veteran aging curve: 25+ players face real decline risk each season
          if (team.isHuman && (sp.age ?? 22) >= 25) {
            const age = sp.age ?? 25;
            const declineChance = age >= 27 ? 0.75 : 0.45;
            if (Math.random() < declineChance) {
              const drop = age >= 27 ? 2 : 1;
              adjustPlayerRating(sp, -drop);
              this.addSystemMessage(
                room,
                `⏳ ${sp.ign} (${age}y, ${team.name}) declined -${drop} OVR with age (${sp.rating} OVR).`
              );
            }
          }
          // AI orgs actively develop their rosters & upgrade each year so league stays competitive
          if (!team.isHuman) {
            const diffCfg = this.getDifficultyConfig(room);
            const cap = Math.min(96, sp.potential ?? 94);
            if (sp.rating < cap) {
              const bump =
                diffCfg.aiOvrBoost >= 2 ? 2 : Math.random() < 0.7 ? 2 : 1;
              sp.rating = Math.min(cap, sp.rating + bump);
            }
          }
        }
      }
      for (const bp of team.bench) {
        bp.seasonGrowthApplied = 0;
        bp.trainingGrowthThisSeason = 0;
      }
      // Annual payroll upkeep for human teams (30% of active roster salaries) to keep economy realistic
      if (team.isHuman && room.seasonYear >= 2) {
        const payroll = ROLES.reduce(
          (sum, r) => sum + (team.roster[r]?.annualSalary ?? getPlayerAnnualSalary(team.roster[r]?.rating ?? 80)),
          0
        );
        const upkeep = Math.min(team.budget, Math.round(payroll * 0.3 * 10) / 10);
        if (upkeep > 0) {
          this.awardBudget(team, -upkeep);
          this.addSystemMessage(
            room,
            `💼 ${team.name} paid $${upkeep.toFixed(1)}M in Year ${room.seasonYear} roster payroll upkeep.`
          );
        }
      }
      this.resetDynamicTeamState(team);
      this.recomputeCohesion(team);
    }

    const academyOpts =
      room.academyLeagueTeamIds && room.academyLeagueTeamIds.length >= 4
        ? {
            teamIds: room.academyLeagueTeamIds,
            leagueName: ACADEMY_LEAGUE_NAMES[room.settings.homeLeague],
          }
        : undefined;
    const amateurOpts =
      room.amateurLeagueTeamIds && room.amateurLeagueTeamIds.length >= 4
        ? {
            teamIds: room.amateurLeagueTeamIds,
            leagueName: AMATEUR_LEAGUE_NAMES[room.settings.homeLeague],
          }
        : undefined;
    room.spring = createSplitState(
      'SPRING',
      room.homeLeagueTeamIds,
      room.teams,
      academyOpts,
      amateurOpts
    );
    room.phase = 'SPRING_REGULAR';
    this.resetStageTraining(room);
    room.activeMatchId = null;
    room.activeMatchRevealStep = 0;
    this.rollActiveMeta(room, `Year ${room.seasonYear} ${room.settings.homeLeague} Spring Split`);

    this.addSystemMessage(
      room,
      `🚀 Year ${room.seasonYear} ${room.settings.homeLeague} Spring Split is live!`
    );
  }

  // ==================== GM EXPANSION: COACHES, SPONSORS, CONTRACTS, OFFER SHEETS, SAVE/LOAD ====================

  public signCoach(code: string, playerId: string, coachId: string): RoomState {
    const room = this.requireRoom(code);
    const team = this.requireHumanTeam(room, playerId);

    const coach = getCoachById(coachId);
    if (!coach) {
      throw new Error(`Head coach "${coachId}" not found.`);
    }

    if (team.coach?.id === coach.id) {
      throw new Error(`${coach.name} is already your head coach.`);
    }

    const takenByOther = room.humanTeamIds.some((hid) => {
      if (hid === team.id) return false;
      return room.teams[hid]?.coach?.id === coach.id;
    });
    if (takenByOther) {
      throw new Error(`${coach.name} has already been signed by another team.`);
    }

    if (team.budget < coach.cost - 0.001) {
      throw new Error(
        `Not enough budget to sign ${coach.name} ($${coach.cost.toFixed(1)}M required, you have $${team.budget.toFixed(1)}M).`
      );
    }

    this.awardBudget(team, -coach.cost);
    team.coach = { ...coach };

    if (hasCoachPerk(team.coach, 'EXTRA_REROLL')) {
      team.rerollsLeft += 1;
      team.scoutReportsLeft = (team.scoutReportsLeft ?? 0) + 2;
      if (team.offseason) {
        team.offseason.rerollsLeft += 1;
        team.offseason.scoutReportsLeft =
          (team.offseason.scoutReportsLeft ?? 0) + 2;
      }
    }

    this.recomputeCohesion(team);
    this.refreshPendingMatchesAndStandings(room);

    this.pushNews(
      room,
      'TRANSFER',
      `[SOURCES] ${team.name} signs legendary coach ${coach.name}!`
    );
    this.addSystemMessage(
      room,
      `🧠 ${team.name} signed Head Coach ${coach.name} (-$${coach.cost.toFixed(1)}M): ${coach.perkLabel}!`
    );
    return room;
  }

  public selectSponsor(
    code: string,
    playerId: string,
    sponsorId: string
  ): RoomState {
    const room = this.requireRoom(code);
    const team = this.requireHumanTeam(room, playerId);

    if (team.sponsor) {
      throw new Error(
        `You already have an active sponsor (${team.sponsor.name}) for Year ${room.seasonYear}.`
      );
    }

    const tpl = SPONSOR_TEMPLATES.find((s) => s.id === sponsorId);
    if (!tpl) {
      throw new Error(`Sponsor "${sponsorId}" not found.`);
    }

    team.sponsor = { ...tpl, status: 'ACTIVE' };
    this.pushNews(
      room,
      'TRANSFER',
      `[SOURCES] ${team.name} signs ${tpl.name} sponsorship deal ($${tpl.payoutM.toFixed(1)}M — ${tpl.goalLabel}).`
    );
    this.addSystemMessage(
      room,
      `💼 ${team.name} signed ${tpl.name} sponsor ($${tpl.payoutM.toFixed(1)}M): ${tpl.goalLabel}.`
    );
    return room;
  }

  public extendContract(
    code: string,
    playerId: string,
    targetPlayerId: string,
    extraYears: 1 | 2
  ): RoomState {
    const room = this.requireRoom(code);
    const team = this.requireHumanTeam(room, playerId);

    if (extraYears !== 1 && extraYears !== 2) {
      throw new Error('Contract extension must be 1 or 2 extra years.');
    }

    let target: ProPlayer | undefined;
    for (const r of ROLES) {
      if (team.roster[r]?.id === targetPlayerId) {
        target = team.roster[r];
        break;
      }
    }
    if (!target) {
      target = team.bench.find((b) => b.id === targetPlayerId);
    }
    if (!target) {
      throw new Error('Player not found on your roster or bench.');
    }

    const currentYears = target.contractYearsLeft ?? 1;
    if (currentYears >= 3) {
      throw new Error(`${target.ign} is already locked on a maximum 3-year contract.`);
    }

    const effectiveExtra = Math.min(extraYears, 3 - currentYears);
    const coachMult = hasCoachPerk(team.coach, 'CONTRACT_NEGOTIATOR') ? 0.85 : 1.0;
    const cost =
      Math.round(
        getPlayerAnnualSalary(target.rating) * 0.9 * effectiveExtra * coachMult * 10
      ) / 10;

    if (team.budget < cost - 0.001) {
      throw new Error(
        `Not enough budget to extend ${target.ign} ($${cost.toFixed(1)}M required, you have $${team.budget.toFixed(1)}M).`
      );
    }

    this.awardBudget(team, -cost);
    target.contractYearsLeft = Math.min(3, currentYears + effectiveExtra);
    target.annualSalary = getPlayerAnnualSalary(target.rating);
    target.wantsTrade = false;

    this.pushNews(
      room,
      'TRANSFER',
      `[SOURCES] ${team.name} extends ${target.ign} for +${effectiveExtra}Y ($${cost.toFixed(1)}M) — now locked for ${target.contractYearsLeft}Y!`
    );
    this.addSystemMessage(
      room,
      `✍️ ${team.name} extended ${target.ign} (+${effectiveExtra}Y → ${target.contractYearsLeft}Y total) for $${cost.toFixed(1)}M.`
    );
    return room;
  }

  public sendOfferSheet(
    code: string,
    playerId: string,
    targetTeamId: string,
    targetPlayerId: string,
    offerAmountM: number,
    contractYears: 2 | 3
  ): RoomState {
    const room = this.requireRoom(code);
    const allowedPhases = new Set([
      'SUMMER_REGULAR',
      'SUMMER_PLAYOFFS',
      'WORLDS_GROUPS',
      'WORLDS_KNOCKOUT',
      'SEASON_SUMMARY',
      'OFFSEASON_AUCTION',
    ]);
    if (!allowedPhases.has(room.phase)) {
      throw new Error(
        'Offer sheets can only be sent from Summer Split through the Offseason Auction.'
      );
    }

    if (contractYears !== 2 && contractYears !== 3) {
      throw new Error('Offer sheet contract length must be 2 or 3 years.');
    }

    const myTeam = this.requireHumanTeam(room, playerId);
    if (targetTeamId === myTeam.id) {
      throw new Error('You cannot send an offer sheet to your own team.');
    }
    if (!room.humanTeamIds.includes(targetTeamId)) {
      throw new Error('Offer sheets can only target rival human teams.');
    }

    const targetTeam = room.teams[targetTeamId];
    if (!targetTeam) {
      throw new Error('Target rival team not found.');
    }

    let targetPlayer: ProPlayer | undefined;
    for (const r of ROLES) {
      if (targetTeam.roster[r]?.id === targetPlayerId) {
        targetPlayer = targetTeam.roster[r];
        break;
      }
    }
    if (!targetPlayer) {
      targetPlayer = targetTeam.bench.find((b) => b.id === targetPlayerId);
    }
    if (!targetPlayer) {
      throw new Error('Target player not found on rival team.');
    }

    if ((targetPlayer.contractYearsLeft ?? 1) > 1) {
      throw new Error(
        `${targetPlayer.ign} still has ${targetPlayer.contractYearsLeft} years left — only expiring (1Y) players can receive offer sheets.`
      );
    }

    room.offerSheets = room.offerSheets ?? [];
    const hasPending = room.offerSheets.some(
      (s) => s.status === 'PENDING' && s.player.id === targetPlayer!.id
    );
    if (hasPending) {
      throw new Error(
        `There is already a pending offer sheet for ${targetPlayer.ign}.`
      );
    }

    const cleanOffer = Math.round(Number(offerAmountM) * 10) / 10;
    const minOffer =
      Math.round(getPlayerAnnualSalary(targetPlayer.rating) * 1.3 * 10) / 10;
    if (!Number.isFinite(cleanOffer) || cleanOffer < minOffer - 0.001) {
      throw new Error(
        `Offer sheet must be at least $${minOffer.toFixed(1)}M (1.3x annual salary).`
      );
    }

    if (myTeam.budget < cleanOffer - 0.001) {
      throw new Error(
        `Not enough budget for this offer sheet ($${cleanOffer.toFixed(1)}M required, you have $${myTeam.budget.toFixed(1)}M).`
      );
    }

    const sheet: OfferSheet = {
      id: uid('os'),
      fromTeamId: myTeam.id,
      fromTeamName: myTeam.name,
      targetTeamId: targetTeam.id,
      targetTeamName: targetTeam.name,
      player: clonePlayer(targetPlayer),
      offerAmountM: cleanOffer,
      contractYears,
      status: 'PENDING',
    };
    room.offerSheets.unshift(sheet);

    this.pushNews(
      room,
      'OFFER_SHEET',
      `[SOURCES] POISON-PILL OFFER SHEET! ${myTeam.name} tenders $${cleanOffer.toFixed(1)}M (${contractYears}Y) for ${targetTeam.name}'s ${targetPlayer.ign}!`
    );
    this.addSystemMessage(
      room,
      `💣 ${myTeam.name} sent a $${cleanOffer.toFixed(1)}M (${contractYears}Y) poison-pill offer sheet for ${targetTeam.name}'s ${targetPlayer.ign}!`
    );
    return room;
  }

  public respondOfferSheet(
    code: string,
    playerId: string,
    offerSheetId: string,
    decision: 'MATCH' | 'LET_WALK'
  ): RoomState {
    const room = this.requireRoom(code);
    const targetTeam = this.requireHumanTeam(room, playerId);

    if (decision !== 'MATCH' && decision !== 'LET_WALK') {
      throw new Error('Decision must be "MATCH" or "LET_WALK".');
    }

    room.offerSheets = room.offerSheets ?? [];
    const sheet = room.offerSheets.find((s) => s.id === offerSheetId);
    if (!sheet || sheet.status !== 'PENDING') {
      throw new Error('Pending offer sheet not found.');
    }
    if (sheet.targetTeamId !== targetTeam.id) {
      throw new Error('Only the targeted team owner can respond to this offer sheet.');
    }

    let starterRole: Role | null = null;
    let benchIdx = -1;
    let player: ProPlayer | undefined;
    for (const r of ROLES) {
      if (targetTeam.roster[r]?.id === sheet.player.id) {
        starterRole = r;
        player = targetTeam.roster[r];
        break;
      }
    }
    if (!player) {
      benchIdx = targetTeam.bench.findIndex((b) => b.id === sheet.player.id);
      if (benchIdx !== -1) {
        player = targetTeam.bench[benchIdx];
      }
    }

    if (!player) {
      sheet.status = 'EXPIRED';
      throw new Error(`${sheet.player.ign} is no longer on your roster.`);
    }

    if (decision === 'MATCH') {
      if (targetTeam.budget < sheet.offerAmountM - 0.001) {
        throw new Error(
          `Not enough budget to match ($${sheet.offerAmountM.toFixed(1)}M required, you have $${targetTeam.budget.toFixed(1)}M).`
        );
      }
      this.awardBudget(targetTeam, -sheet.offerAmountM);
      player.contractYearsLeft = sheet.contractYears;
      player.annualSalary = getPlayerAnnualSalary(player.rating);
      player.wantsTrade = false;
      sheet.status = 'MATCHED';

      this.pushNews(
        room,
        'OFFER_SHEET',
        `[SOURCES] ${targetTeam.name} MATCHES ${sheet.fromTeamName}'s $${sheet.offerAmountM.toFixed(1)}M offer sheet to retain ${player.ign} (${sheet.contractYears}Y)!`
      );
      this.addSystemMessage(
        room,
        `🛡️ ${targetTeam.name} matched ${sheet.fromTeamName}'s $${sheet.offerAmountM.toFixed(1)}M offer sheet — ${player.ign} stays (${sheet.contractYears}Y)!`
      );
      return room;
    }

    // LET_WALK -> poach completes
    const fromTeam = room.teams[sheet.fromTeamId];
    if (!fromTeam) {
      sheet.status = 'EXPIRED';
      throw new Error('Offering team no longer exists.');
    }

    this.awardBudget(fromTeam, -sheet.offerAmountM);

    // Remove player from targetTeam & promote a bench replacement if available
    if (starterRole) {
      delete targetTeam.roster[starterRole];
      let bestBenchIdx = -1;
      for (let i = 0; i < targetTeam.bench.length; i++) {
        if (targetTeam.bench[i].role === starterRole) {
          if (
            bestBenchIdx === -1 ||
            targetTeam.bench[i].rating > targetTeam.bench[bestBenchIdx].rating
          ) {
            bestBenchIdx = i;
          }
        }
      }
      if (bestBenchIdx !== -1) {
        const [replacement] = targetTeam.bench.splice(bestBenchIdx, 1);
        targetTeam.roster[starterRole] = replacement;
      }
    } else if (benchIdx !== -1) {
      targetTeam.bench.splice(benchIdx, 1);
    }

    // Move poached player to fromTeam with new multi-year contract
    player.contractYearsLeft = sheet.contractYears;
    player.annualSalary = getPlayerAnnualSalary(player.rating);
    player.wantsTrade = false;

    const existingStarter = fromTeam.roster[player.role];
    const dupInOtherRole = ROLES.filter((r) => r !== player!.role).some(
      (r) => fromTeam.roster[r]?.ign.toLowerCase() === player!.ign.toLowerCase()
    );

    if (!dupInOtherRole && !existingStarter) {
      fromTeam.roster[player.role] = player;
    } else if (
      !dupInOtherRole &&
      existingStarter &&
      player.rating > existingStarter.rating
    ) {
      fromTeam.roster[player.role] = player;
      this.addToBenchIfRoom(fromTeam, existingStarter);
    } else if (fromTeam.bench.length < 2) {
      this.addToBenchIfRoom(fromTeam, player);
    } else if (!dupInOtherRole) {
      fromTeam.roster[player.role] = player;
    }

    sheet.status = 'POACHED';
    this.recalcTeamRating(targetTeam);
    this.recalcTeamRating(fromTeam);
    this.refreshPendingMatchesAndStandings(room);

    this.pushNews(
      room,
      'OFFER_SHEET',
      `[BREAKING] OFFER SHEET UNMATCHED — STEAL COMPLETE! ${fromTeam.name} poaches ${player.ign} from ${targetTeam.name} for $${sheet.offerAmountM.toFixed(1)}M!`
    );
    this.addSystemMessage(
      room,
      `💥 ${fromTeam.name} poached ${player.ign} from ${targetTeam.name} on an unmatched $${sheet.offerAmountM.toFixed(1)}M (${sheet.contractYears}Y) offer sheet!`
    );
    return room;
  }

  // ==================== TRADE BLOCK (AI UNLOAD/SWAP & FRIEND-TO-FRIEND) ====================

  private createAcademyCallup(team: CompetitorTeam, role: Role): ProPlayer {
    const otherRatings = ROLES.filter((r) => r !== role)
      .map((r) => team.roster[r]?.rating)
      .filter((v): v is number => typeof v === 'number');
    const teamAvg =
      otherRatings.length > 0
        ? Math.round(otherRatings.reduce((a, b) => a + b, 0) / otherRatings.length)
        : Math.round(team.rating.baseAvg || 56);
    const emergencyOvr = Math.max(45, teamAvg - 6);
    return {
      id: uid(`acad-${role.toLowerCase()}`),
      ign: `${team.tag} Emergency ${role}`,
      role,
      year: 2025,
      teamId: `${team.id}-acad`,
      teamName: `${team.name} Sub`,
      teamShort: team.tag,
      region: team.region,
      rating: emergencyOvr,
      baseRating: emergencyOvr,
      potential: Math.min(95, emergencyOvr + 6),
      dynamicDelta: 0,
      seasonsPlayed: 0,
      isProspect: false,
      careerTitles: 0,
      careerMvps: 0,
      contractYearsLeft: 1,
      annualSalary: getPlayerAnnualSalary(emergencyOvr),
      seasonGrowthApplied: 0,
      primaryColor: team.logo.primaryColor,
      accentColor: team.logo.accentColor,
    };
  }

  private findTeamPlayer(
    team: CompetitorTeam,
    targetPlayerId: string
  ):
    | { player: ProPlayer; location: 'STARTER'; role: Role }
    | { player: ProPlayer; location: 'BENCH'; benchIdx: number }
    | null {
    for (const r of ROLES) {
      const sp = team.roster[r];
      if (sp && sp.id === targetPlayerId) {
        return { player: sp, location: 'STARTER', role: r };
      }
    }
    const benchIdx = team.bench.findIndex((b) => b.id === targetPlayerId);
    if (benchIdx !== -1) {
      return { player: team.bench[benchIdx], location: 'BENCH', benchIdx };
    }
    return null;
  }

  private promoteBenchOrAcademy(team: CompetitorTeam, role: Role): ProPlayer {
    let bestBenchIdx = -1;
    for (let i = 0; i < team.bench.length; i++) {
      if (team.bench[i].role === role) {
        if (
          bestBenchIdx === -1 ||
          team.bench[i].rating > team.bench[bestBenchIdx].rating
        ) {
          bestBenchIdx = i;
        }
      }
    }
    if (bestBenchIdx !== -1) {
      const [promoted] = team.bench.splice(bestBenchIdx, 1);
      team.roster[role] = promoted;
      return promoted;
    }
    const callup = this.createAcademyCallup(team, role);
    team.roster[role] = callup;
    return callup;
  }

  private placeIncomingPlayer(team: CompetitorTeam, incoming: ProPlayer): void {
    const existingStarter = team.roster[incoming.role];
    const dupInOtherRole = ROLES.filter((r) => r !== incoming.role).some(
      (r) => team.roster[r]?.ign.toLowerCase() === incoming.ign.toLowerCase()
    );

    if (!dupInOtherRole && !existingStarter) {
      team.roster[incoming.role] = incoming;
    } else if (
      !dupInOtherRole &&
      existingStarter &&
      incoming.rating > existingStarter.rating
    ) {
      team.roster[incoming.role] = incoming;
      this.addToBenchIfRoom(team, existingStarter);
    } else if (team.bench.length < 2) {
      this.addToBenchIfRoom(team, incoming);
    } else if (!dupInOtherRole) {
      // Bench full (2/2): either place as starter if existing starter is moved or replace lowest bench
      if (!existingStarter) {
        team.roster[incoming.role] = incoming;
      } else {
        let lowestIdx = 0;
        for (let i = 1; i < team.bench.length; i++) {
          if (team.bench[i].rating < team.bench[lowestIdx].rating) {
            lowestIdx = i;
          }
        }
        team.bench[lowestIdx] = incoming;
      }
    }
  }

  public shopPlayer(
    code: string,
    playerId: string,
    targetPlayerId: string
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase === 'LOBBY' || room.phase === 'DRAFT') {
      throw new Error('Cannot shop players during Lobby or Draft.');
    }
    const team = this.requireHumanTeam(room, playerId);
    const found = this.findTeamPlayer(team, targetPlayerId);
    if (!found) {
      throw new Error('Player not found on your roster or bench.');
    }

    const target = found.player;
    if (target.acquiredStageKey === this.getStageKey(room)) {
      throw new Error(
        `${target.ign} was just signed this stage and cannot be traded until the next stage.`
      );
    }
    const marketValue =
      getPlayerAnnualSalary(target.rating) *
      ((target.contractYearsLeft ?? 1) >= 2 ? 1.15 : 0.85);
    const buyoutFactor = 0.65 + Math.random() * 0.2; // 65% - 85%
    let cashBuyoutM = Math.max(
      0.8,
      Math.round(marketValue * buyoutFactor * 10) / 10
    );
    // Prevent buy-and-flip arbitrage: undeveloped bench/academy signings sell below signing cost
    if (
      target.purchasePriceM !== undefined &&
      (target.dynamicDelta ?? 0) <= 0
    ) {
      const flipCap = Math.max(
        0.5,
        Math.round(target.purchasePriceM * 0.75 * 10) / 10
      );
      cashBuyoutM = Math.min(cashBuyoutM, flipCap);
    }
    // Coach Kim perk: +$1.0M bonus when selling a player you developed (+2 OVR or more)
    if (
      hasCoachPerk(team.coach, 'WIN_BONUS') &&
      (target.dynamicDelta ?? 0) >= 2
    ) {
      cashBuyoutM = Math.round((cashBuyoutM + 1.0) * 10) / 10;
    }

    const ownOtherIgns = new Set<string>([
      ...Object.values(team.roster)
        .filter((p): p is ProPlayer => Boolean(p && p.id !== target.id))
        .map((p) => p.ign.toLowerCase()),
      ...team.bench
        .filter((b) => b.id !== target.id)
        .map((b) => b.ign.toLowerCase()),
    ]);

    const shopLeagueIds =
      team.leagueTier === 3 &&
      room.amateurLeagueTeamIds &&
      room.amateurLeagueTeamIds.length > 0
        ? room.amateurLeagueTeamIds
        : team.leagueTier === 2 &&
            room.academyLeagueTeamIds &&
            room.academyLeagueTeamIds.length > 0
          ? room.academyLeagueTeamIds
          : room.homeLeagueTeamIds;
    const aiHomeTeams = shuffle(
      shopLeagueIds
        .map((id) => room.teams[id])
        .filter((t): t is CompetitorTeam => Boolean(t && !t.isHuman))
    );
    const maxSwapOvr = Math.round((team.rating.baseAvg || 60) + 5);

    const swapCandidates: Array<{
      aiTeam: CompetitorTeam;
      aiPlayer: ProPlayer;
    }> = [];

    for (const aiTeam of aiHomeTeams) {
      const aiOtherHasTargetIgn = ROLES.filter((r) => r !== target.role).some(
        (r) => aiTeam.roster[r]?.ign.toLowerCase() === target.ign.toLowerCase()
      );
      if (aiOtherHasTargetIgn) continue;

      for (const r of ROLES) {
        const aiPlayer = aiTeam.roster[r];
        if (!aiPlayer) continue;
        if (aiPlayer.id === target.id) continue;
        if (Math.abs(aiPlayer.rating - target.rating) > 6) continue;
        if (aiPlayer.rating > maxSwapOvr) continue;
        if (ownOtherIgns.has(aiPlayer.ign.toLowerCase())) continue;
        swapCandidates.push({ aiTeam, aiPlayer });
      }
    }

    let swapOffer: AiShopOffer['swapOffer'] | undefined;
    if (swapCandidates.length > 0) {
      const diffRole = swapCandidates.filter(
        (c) => c.aiPlayer.role !== target.role
      );
      const pool = diffRole.length > 0 ? diffRole : swapCandidates;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      const incomingPlayer = clonePlayer(picked.aiPlayer);
      incomingPlayer.contractYearsLeft = incomingPlayer.contractYearsLeft ?? 1;
      incomingPlayer.annualSalary = getPlayerAnnualSalary(incomingPlayer.rating);
      const ratingDiff = target.rating - incomingPlayer.rating;
      const cashBonusM =
        ratingDiff > 0
          ? Math.round(Math.min(3.0, Math.max(0.4, ratingDiff * 0.4)) * 10) / 10
          : 0;
      swapOffer = {
        aiTeamId: picked.aiTeam.id,
        aiTeamName: picked.aiTeam.name,
        incomingPlayer,
        cashBonusM,
      };
    }

    team.activeShopOffer = {
      playerId: target.id,
      cashBuyoutM,
      ...(swapOffer ? { swapOffer } : {}),
    };

    return room;
  }

  public acceptAiBuyout(
    code: string,
    playerId: string,
    targetPlayerId?: string
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.activeMatchId !== null) {
      throw new Error('Cannot complete trades while a live match is playing.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if ((team.aiSalesThisStage ?? 0) >= 3) {
      throw new Error('You can complete up to 3 AI transfers per stage.');
    }
    const resolvedTargetId = targetPlayerId || team.activeShopOffer?.playerId;
    if (!team.activeShopOffer || !resolvedTargetId || team.activeShopOffer.playerId !== resolvedTargetId) {
      throw new Error('No active buyout offer for this player. Shop them first.');
    }

    const found = this.findTeamPlayer(team, resolvedTargetId);
    if (!found) {
      team.activeShopOffer = null;
      throw new Error('Player is no longer on your roster or bench.');
    }

    const { cashBuyoutM } = team.activeShopOffer;
    const unloaded = found.player;

    if (found.location === 'BENCH') {
      team.bench.splice(found.benchIdx, 1);
    } else {
      delete team.roster[found.role];
      this.promoteBenchOrAcademy(team, found.role);
    }

    this.awardBudget(team, cashBuyoutM);
    team.aiSalesThisStage = (team.aiSalesThisStage ?? 0) + 1;
    team.activeShopOffer = null;
    this.recalcTeamRating(team);
    this.refreshPendingMatchesAndStandings(room);

    this.pushNews(
      room,
      'TRANSFER',
      `[SOURCES] ${team.name} unloads ${unloaded.ign} for $${cashBuyoutM.toFixed(1)}M cash!`
    );
    this.addSystemMessage(
      room,
      `💸 ${team.name} sold ${unloaded.ign} (${unloaded.role}, ${unloaded.rating} OVR) for $${cashBuyoutM.toFixed(1)}M cash!`
    );
    return room;
  }

  public acceptAiSwap(
    code: string,
    playerId: string,
    targetPlayerId?: string
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.activeMatchId !== null) {
      throw new Error('Cannot complete trades while a live match is playing.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if ((team.aiSalesThisStage ?? 0) >= 3) {
      throw new Error('You can complete up to 3 AI transfers per stage.');
    }
    const resolvedTargetId = targetPlayerId || team.activeShopOffer?.playerId;
    if (
      !team.activeShopOffer ||
      !resolvedTargetId ||
      team.activeShopOffer.playerId !== resolvedTargetId ||
      !team.activeShopOffer.swapOffer
    ) {
      throw new Error('No active AI swap offer for this player.');
    }

    const found = this.findTeamPlayer(team, resolvedTargetId);
    if (!found) {
      team.activeShopOffer = null;
      throw new Error('Player is no longer on your roster or bench.');
    }

    const swap = team.activeShopOffer.swapOffer;
    const outgoing = found.player;
    const incoming = clonePlayer(swap.incomingPlayer);
    incoming.contractYearsLeft = incoming.contractYearsLeft ?? 1;
    incoming.annualSalary = getPlayerAnnualSalary(incoming.rating);
    incoming.wantsTrade = false;
    incoming.fatigued = false;
    incoming.acquiredStageKey = this.getStageKey(room);

    if (found.location === 'BENCH') {
      team.bench[found.benchIdx] = incoming;
    } else if (incoming.role === found.role) {
      team.roster[found.role] = incoming;
    } else {
      delete team.roster[found.role];
      this.promoteBenchOrAcademy(team, found.role);
      if (team.bench.length < 2) {
        team.bench.push(incoming);
      } else {
        let lowestIdx = 0;
        for (let i = 1; i < team.bench.length; i++) {
          if (team.bench[i].rating < team.bench[lowestIdx].rating) {
            lowestIdx = i;
          }
        }
        team.bench[lowestIdx] = incoming;
      }
    }

    if (swap.cashBonusM > 0) {
      this.awardBudget(team, swap.cashBonusM);
    }
    team.aiSalesThisStage = (team.aiSalesThisStage ?? 0) + 1;

    // Update AI team roster & rating
    const aiTeam = room.teams[swap.aiTeamId];
    if (aiTeam) {
      const movedOut = clonePlayer(outgoing);
      movedOut.fatigued = false;
      movedOut.freshSubBoost = false;
      aiTeam.roster[movedOut.role] = movedOut;

      if (
        incoming.role !== movedOut.role &&
        aiTeam.roster[incoming.role]?.id === incoming.id
      ) {
        const usedIds = this.getUsedPlayerIds(room);
        const aiIgns = new Set(
          ROLES.filter((r) => r !== incoming.role)
            .map((r) => aiTeam.roster[r]?.ign.toLowerCase())
            .filter((x): x is string => Boolean(x))
        );
        const replacementPool = PLAYERS_BY_ROLE[incoming.role].filter(
          (p) =>
            !usedIds.has(p.id) &&
            !aiIgns.has(p.ign.toLowerCase()) &&
            Math.abs(p.rating - incoming.rating) <= 6
        );
        const fallbackPool = PLAYERS_BY_ROLE[incoming.role].filter(
          (p) => !aiIgns.has(p.ign.toLowerCase())
        );
        const pool = replacementPool.length > 0 ? replacementPool : fallbackPool;
        aiTeam.roster[incoming.role] =
          pool.length > 0
            ? clonePlayer(pool[Math.floor(Math.random() * pool.length)])
            : this.createAcademyCallup(aiTeam, incoming.role);
      }
      this.recalcTeamRating(aiTeam);
    }

    team.activeShopOffer = null;
    this.recalcTeamRating(team);
    this.refreshPendingMatchesAndStandings(room);

    this.pushNews(
      room,
      'TRANSFER',
      `[SOURCES] TRADE! ${team.name} deals ${outgoing.ign} to ${swap.aiTeamName} for ${incoming.ign} (${incoming.rating} OVR)${
        swap.cashBonusM > 0 ? ` + $${swap.cashBonusM.toFixed(1)}M` : ''
      }!`
    );
    this.addSystemMessage(
      room,
      `🔁 ${team.name} swapped ${outgoing.ign} to ${swap.aiTeamName} for ${incoming.ign} (${incoming.role}, ${incoming.rating} OVR)${
        swap.cashBonusM > 0 ? ` + $${swap.cashBonusM.toFixed(1)}M` : ''
      }!`
    );
    return room;
  }

  public proposeTrade(
    code: string,
    playerId: string,
    toTeamId: string,
    offeredPlayerId: string,
    requestedPlayerId: string | null,
    requestedCashM: number
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.phase === 'LOBBY' || room.phase === 'DRAFT') {
      throw new Error('Cannot propose trades during Lobby or Draft.');
    }

    const myTeam = this.requireHumanTeam(room, playerId);
    if (toTeamId === myTeam.id) {
      throw new Error('You cannot propose a trade with your own team.');
    }
    if (!room.humanTeamIds.includes(toTeamId)) {
      throw new Error('Direct trade offers can only be sent to other human teams.');
    }
    const toTeam = room.teams[toTeamId];
    if (!toTeam) {
      throw new Error('Target team not found.');
    }

    const offeredFound = this.findTeamPlayer(myTeam, offeredPlayerId);
    if (!offeredFound) {
      throw new Error('Offered player not found on your roster or bench.');
    }

    let requestedPlayer: ProPlayer | null = null;
    if (requestedPlayerId) {
      const reqFound = this.findTeamPlayer(toTeam, requestedPlayerId);
      if (!reqFound) {
        throw new Error('Requested player not found on target team.');
      }
      requestedPlayer = reqFound.player;
    }

    const cleanCash = Math.round(Number(requestedCashM ?? 0) * 10) / 10;
    if (!Number.isFinite(cleanCash) || cleanCash < 0) {
      throw new Error('Requested cash must be $0.0M or greater.');
    }

    const offer: TradeOffer = {
      id: uid('trd'),
      fromTeamId: myTeam.id,
      fromTeamName: myTeam.name,
      toTeamId: toTeam.id,
      toTeamName: toTeam.name,
      offeredPlayer: clonePlayer(offeredFound.player),
      requestedPlayerId: requestedPlayer ? requestedPlayer.id : null,
      requestedPlayer: requestedPlayer ? clonePlayer(requestedPlayer) : null,
      requestedCashM: cleanCash,
      status: 'PENDING',
    };

    room.tradeOffers = room.tradeOffers ?? [];
    room.tradeOffers.unshift(offer);

    const askSummary = [
      requestedPlayer ? `${requestedPlayer.ign} (${requestedPlayer.rating})` : null,
      cleanCash > 0 ? `$${cleanCash.toFixed(1)}M` : null,
    ]
      .filter(Boolean)
      .join(' + ');

    this.pushNews(
      room,
      'TRANSFER',
      `[RUMOR] ${myTeam.name} offers ${offeredFound.player.ign} (${offeredFound.player.rating} OVR) to ${toTeam.name}${
        askSummary ? ` for ${askSummary}` : ''
      }!`
    );
    this.addSystemMessage(
      room,
      `🤝 ${myTeam.name} proposed a trade to ${toTeam.name}: ${offeredFound.player.ign} for ${
        askSummary || 'future considerations'
      }.`
    );
    return room;
  }

  public respondTrade(
    code: string,
    playerId: string,
    tradeOfferId: string,
    decision: 'ACCEPT' | 'DECLINE'
  ): RoomState {
    const room = this.requireRoom(code);
    const toTeam = this.requireHumanTeam(room, playerId);

    if (decision !== 'ACCEPT' && decision !== 'DECLINE') {
      throw new Error('Decision must be "ACCEPT" or "DECLINE".');
    }

    room.tradeOffers = room.tradeOffers ?? [];
    const offer = room.tradeOffers.find((o) => o.id === tradeOfferId);
    if (!offer || offer.status !== 'PENDING') {
      throw new Error('Pending trade offer not found.');
    }
    if (offer.toTeamId !== toTeam.id) {
      throw new Error('Only the receiving team owner can respond to this trade.');
    }

    if (decision === 'DECLINE') {
      offer.status = 'DECLINED';
      this.addSystemMessage(
        room,
        `❌ ${toTeam.name} declined ${offer.fromTeamName}'s trade offer for ${offer.offeredPlayer.ign}.`
      );
      return room;
    }

    if (room.activeMatchId !== null) {
      throw new Error('Cannot accept a trade while a live match is playing.');
    }

    const fromTeam = room.teams[offer.fromTeamId];
    if (!fromTeam) {
      offer.status = 'DECLINED';
      throw new Error('Offering team no longer exists.');
    }

    if (toTeam.budget < offer.requestedCashM - 0.001) {
      throw new Error(
        `Not enough budget to accept this trade ($${offer.requestedCashM.toFixed(1)}M required, you have $${toTeam.budget.toFixed(1)}M).`
      );
    }

    const offeredFound = this.findTeamPlayer(fromTeam, offer.offeredPlayer.id);
    if (!offeredFound) {
      offer.status = 'DECLINED';
      throw new Error(
        `${offer.offeredPlayer.ign} is no longer on ${fromTeam.name}'s roster.`
      );
    }

    let requestedFound:
      | { player: ProPlayer; location: 'STARTER'; role: Role }
      | { player: ProPlayer; location: 'BENCH'; benchIdx: number }
      | null = null;
    if (offer.requestedPlayerId) {
      requestedFound = this.findTeamPlayer(toTeam, offer.requestedPlayerId);
      if (!requestedFound) {
        offer.status = 'DECLINED';
        throw new Error(
          `${offer.requestedPlayer?.ign ?? 'Requested player'} is no longer on your roster.`
        );
      }
    }

    // Transfer cash (toTeam -> fromTeam)
    if (offer.requestedCashM > 0) {
      this.awardBudget(toTeam, -offer.requestedCashM);
      this.awardBudget(fromTeam, offer.requestedCashM);
    }

    // Remove offeredPlayer from fromTeam
    const movedOffered = offeredFound.player;
    movedOffered.wantsTrade = false;
    if (offeredFound.location === 'BENCH') {
      fromTeam.bench.splice(offeredFound.benchIdx, 1);
    } else {
      delete fromTeam.roster[offeredFound.role];
    }

    // Remove requestedPlayer (if any) from toTeam
    let movedRequested: ProPlayer | null = null;
    if (requestedFound) {
      movedRequested = requestedFound.player;
      movedRequested.wantsTrade = false;
      if (requestedFound.location === 'BENCH') {
        toTeam.bench.splice(requestedFound.benchIdx, 1);
      } else {
        delete toTeam.roster[requestedFound.role];
      }
    }

    // Place moved players onto their new teams
    this.placeIncomingPlayer(toTeam, movedOffered);
    if (movedRequested) {
      this.placeIncomingPlayer(fromTeam, movedRequested);
    }

    // Ensure all 5 starter slots remain filled on both teams (bench promotion or 76-OVR academy call-up)
    for (const t of [fromTeam, toTeam]) {
      for (const r of ROLES) {
        if (!t.roster[r]) {
          this.promoteBenchOrAcademy(t, r);
        }
      }
    }

    // Clear stale shop offers if they targeted traded players
    if (
      fromTeam.activeShopOffer?.playerId === movedOffered.id ||
      (movedRequested && fromTeam.activeShopOffer?.playerId === movedRequested.id)
    ) {
      fromTeam.activeShopOffer = null;
    }
    if (
      toTeam.activeShopOffer?.playerId === movedOffered.id ||
      (movedRequested && toTeam.activeShopOffer?.playerId === movedRequested.id)
    ) {
      toTeam.activeShopOffer = null;
    }

    offer.status = 'ACCEPTED';

    // Decline any other pending offers involving the moved player IDs
    const tradedIds = new Set<string>([movedOffered.id]);
    if (movedRequested) tradedIds.add(movedRequested.id);
    for (const other of room.tradeOffers) {
      if (other.id !== offer.id && other.status === 'PENDING') {
        if (
          tradedIds.has(other.offeredPlayer.id) ||
          (other.requestedPlayerId && tradedIds.has(other.requestedPlayerId))
        ) {
          other.status = 'DECLINED';
        }
      }
    }

    this.recalcTeamRating(fromTeam);
    this.recalcTeamRating(toTeam);
    this.refreshPendingMatchesAndStandings(room);

    const returnSummary = [
      movedRequested ? `${movedRequested.ign} (${movedRequested.rating})` : null,
      offer.requestedCashM > 0 ? `$${offer.requestedCashM.toFixed(1)}M` : null,
    ]
      .filter(Boolean)
      .join(' + ');

    this.pushNews(
      room,
      'TRANSFER',
      `[BREAKING] BLOCKBUSTER TRADE! ${fromTeam.name} sends ${movedOffered.ign} (${movedOffered.rating} OVR) to ${toTeam.name}${
        returnSummary ? ` for ${returnSummary}` : ''
      }!`
    );
    this.addSystemMessage(
      room,
      `✅ TRADE COMPLETE: ${toTeam.name} acquired ${movedOffered.ign} from ${fromTeam.name}${
        returnSummary ? ` for ${returnSummary}` : ''
      }!`
    );
    return room;
  }

  // ==================== FRANCHISE MANAGER: TRAINING, FACILITIES & YOUTH ACADEMY ====================

  public runTrainingProgram(
    code: string,
    playerId: string,
    program: TrainingProgramId
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.settings.gameMode !== 'FRANCHISE_MANAGER') {
      throw new Error('Training programs are only available in Franchise Manager mode.');
    }
    if (room.phase === 'LOBBY' || room.phase === 'DRAFT') {
      throw new Error('Training programs are not available during Lobby or Draft.');
    }
    const validPrograms: TrainingProgramId[] = [
      'MECHANICS_GRIND',
      'MACRO_LAB',
      'KOREA_BOOTCAMP',
      'RECOVERY',
    ];
    if (!validPrograms.includes(program)) {
      throw new Error('Invalid training program.');
    }

    const team = this.requireHumanTeam(room, playerId);
    const maxTrainingPerStage =
      room.phase === 'SPRING_REGULAR' || room.phase === 'SUMMER_REGULAR' ? 2 : 1;
    const usesSoFar =
      team.trainingUsesThisStage ?? (team.trainingUsedThisStage ? 1 : 0);
    if (usesSoFar >= maxTrainingPerStage) {
      throw new Error(
        `You have used all ${maxTrainingPerStage} training camp${maxTrainingPerStage === 1 ? '' : 's'} for this stage.`
      );
    }

    const fac = team.facilities ?? defaultFacilities();
    team.facilities = fac;
    team.trainingLog = team.trainingLog ?? [];

    const starters = ROLES.map((r) => team.roster[r]).filter(
      (p): p is ProPlayer => Boolean(p)
    );
    const allPlayers: ProPlayer[] = [...starters, ...(team.bench ?? [])];

    const hasProspectCoach = hasCoachPerk(team.coach, 'PROSPECT_DEV');
    const trainPlayer = (p: ProPlayer, gain: number): number => {
      if (gain <= 0) return 0;
      const cap = Math.min(99, p.potential ?? 96);
      if (p.rating >= cap) return 0;
      const isYoung = (p.age ?? 22) <= 22 || p.isProspect || p.isRegen;
      const maxSeasonTrain = isYoung ? (hasProspectCoach ? 4 : 3) : 2;
      const usedSeasonTrain = p.trainingGrowthThisSeason ?? 0;
      const remainingSeasonTrain = Math.max(0, maxSeasonTrain - usedSeasonTrain);
      if (remainingSeasonTrain <= 0) return 0;

      const allowedGain = Math.min(gain, remainingSeasonTrain);
      p.baseRating = p.baseRating ?? p.rating;
      const nextRating = Math.min(cap, p.rating + allowedGain);
      const actual = nextRating - p.rating;
      if (actual > 0) {
        p.rating = nextRating;
        p.dynamicDelta = p.rating - p.baseRating;
        p.trainingGrowthThisSeason = usedSeasonTrain + actual;
      }
      return actual;
    };

    const logEntries: string[] = [];

    if (program === 'MECHANICS_GRIND') {
      const hasUnderdogCoach = hasCoachPerk(team.coach, 'UNDERDOG_SPIRIT');
      const hasNoFatigueCoach = hasCoachPerk(team.coach, 'META_ADAPTATION');
      const upgraded: string[] = [];

      // Targeted growth: 2 players at Lv1, 3 at Lv2, 4 at Lv3 (prioritizing young players below season cap)
      const maxTargets = fac.training >= 3 ? 4 : fac.training >= 2 ? 3 : 2;
      const eligible = allPlayers.filter((p) => {
        const cap = Math.min(99, p.potential ?? 96);
        const isYoung = (p.age ?? 22) <= 22 || p.isProspect || p.isRegen;
        const maxSeasonTrain = isYoung ? (hasProspectCoach ? 4 : 3) : 2;
        return p.rating < cap && (p.trainingGrowthThisSeason ?? 0) < maxSeasonTrain;
      });
      const youngEligible = shuffle(
        eligible.filter((p) => (p.age ?? 22) <= 22 || p.isProspect || p.isRegen)
      );
      const vetEligible = shuffle(
        eligible.filter((p) => !((p.age ?? 22) <= 22 || p.isProspect || p.isRegen))
      );
      const targets = [...youngEligible, ...vetEligible].slice(0, maxTargets);

      const hasMentor = starters.some((s) => s.trait === 'MENTOR');
      for (const p of targets) {
        const isYoung =
          (p.age ?? 22) <= (p.trait === 'LATE_BLOOMER' ? 25 : 22) ||
          p.isProspect ||
          p.isRegen;
        let gain = 1;
        if (isYoung && fac.training >= 3 && Math.random() < 0.35) {
          gain = 2;
        }
        if (isYoung && hasProspectCoach && Math.random() < 0.5) {
          gain += 1;
        }
        if (p.trait === 'SCRIM_GOD' && Math.random() < 0.35) {
          gain += 1;
        }
        if (hasMentor && (p.age ?? 22) <= 20 && Math.random() < 0.3) {
          gain += 1;
        }
        const actual = trainPlayer(p, gain);
        if (actual > 0) {
          upgraded.push(`${p.ign} +${actual} (${p.rating})`);
        }
      }

      if (hasUnderdogCoach) {
        const bonusPool = starters.filter(
          (p) => p.rating < Math.min(99, p.potential ?? 96)
        );
        if (bonusPool.length > 0) {
          const chosen = bonusPool[Math.floor(Math.random() * bonusPool.length)];
          const extra = trainPlayer(chosen, 1);
          if (extra > 0) {
            upgraded.push(`${chosen.ign} +1 cvMax (${chosen.rating})`);
          }
        }
      }

      const fatigueChance = hasNoFatigueCoach
        ? 0
        : fac.analytics >= 2
          ? 0.1
          : 0.25;
      let fatiguedIgn: string | null = null;
      const fatiguableStarters = starters.filter((s) => s.trait !== 'IRONMAN');
      if (fatiguableStarters.length > 0 && Math.random() < fatigueChance) {
        const unlucky =
          fatiguableStarters[Math.floor(Math.random() * fatiguableStarters.length)];
        unlucky.fatigued = true;
        fatiguedIgn = unlucky.ign;
      }

      logEntries.push(
        `⚡ Mechanics Grind: ${
          upgraded.length > 0
            ? upgraded.join(', ')
            : 'All players reached season training cap or potential'
        }${fatiguedIgn ? ` · ⚠️ ${fatiguedIgn} fatigued` : ''}.`
      );
    } else if (program === 'MACRO_LAB') {
      const prevCohesion = team.cohesionBonus ?? 0;
      const cohesionGain = hasCoachPerk(team.coach, 'SYNERGY_MASTER') ? 0.4 : 0.3;
      team.cohesionBonus = Math.min(
        1.2,
        Math.round((prevCohesion + cohesionGain) * 10) / 10
      );
      team.cohesionNotes = [
        ...(team.cohesionNotes ?? []),
        `📊 Macro Lab Cohesion (+${cohesionGain.toFixed(1)})`,
      ];

      const eligibleStarters = starters.filter(
        (p) => p.rating < Math.min(99, p.potential ?? 96)
      );
      const macroFocused = shuffle(
        eligibleStarters.filter((p) => p.trainingFocus === 'MACRO')
      );
      const others = shuffle(
        eligibleStarters.filter((p) => p.trainingFocus !== 'MACRO')
      );
      const targets = [...macroFocused, ...others].slice(0, 1);
      const upgraded: string[] = [];
      for (const p of targets) {
        const actual = trainPlayer(p, 1);
        if (actual > 0) {
          upgraded.push(`${p.ign} +${actual} (${p.rating})`);
        }
      }

      logEntries.push(
        `📊 Macro Lab: Cohesion → +${team.cohesionBonus.toFixed(1)}${
          upgraded.length > 0 ? ` · ${upgraded.join(', ')}` : ''
        }.`
      );
    } else if (program === 'KOREA_BOOTCAMP') {
      const cost = hasCoachPerk(team.coach, 'GAME5_CLUTCH') ? 2.2 : 3.5;
      if (team.budget < cost - 0.001) {
        throw new Error(
          `Not enough budget for Korea/China Bootcamp ($${cost.toFixed(1)}M required, you have $${team.budget.toFixed(1)}M).`
        );
      }
      this.awardBudget(team, -cost);
      team.formBonus = 0.5;
      team.formNotes = ['Korea/China Bootcamp (+0.5)'];

      const upgraded: string[] = [];
      const bootcampTargets = shuffle(
        starters.filter((p) => p.rating < Math.min(99, p.potential ?? 96))
      ).slice(0, 3);
      for (const p of bootcampTargets) {
        const actual = trainPlayer(p, 1);
        if (actual > 0) {
          upgraded.push(`${p.ign} +${actual} (${p.rating})`);
        }
      }

      logEntries.push(
        `✈️ Korea/China Bootcamp (-$${cost.toFixed(1)}M): Form +0.5${
          upgraded.length > 0 ? ` · ${upgraded.join(', ')}` : ''
        }.`
      );
    } else if (program === 'RECOVERY') {
      let clearedCount = 0;
      for (const p of allPlayers) {
        if (p.fatigued || p.slumped || p.wantsTrade) clearedCount++;
        p.fatigued = false;
        p.slumped = false;
        p.wantsTrade = false;
      }
      let boostedIgn: string | null = null;
      if (starters.length > 0) {
        const lucky = starters[Math.floor(Math.random() * starters.length)];
        lucky.freshSubBoost = true;
        boostedIgn = lucky.ign;
      }
      let edgarNote = '';
      if (hasCoachPerk(team.coach, 'COHESION_BOOST')) {
        const lowest = [...starters]
          .filter((p) => p.rating < Math.min(99, p.potential ?? 96))
          .sort((a, b) => a.rating - b.rating)[0];
        if (lowest) {
          const actual = trainPlayer(lowest, 1);
          if (actual > 0) {
            edgarNote = ` · Edgar +1 OVR to ${lowest.ign} (${lowest.rating})`;
          }
        }
      }
      logEntries.push(
        `🧘 Recovery Camp: Cleared fatigue/unrest (${clearedCount} player${
          clearedCount === 1 ? '' : 's'
        })${boostedIgn ? ` · ⚡ ${boostedIgn} energized (+2 Fresh Boost)` : ''}${edgarNote}.`
      );
    }

    team.trainingUsesThisStage = usesSoFar + 1;
    team.trainingUsedThisStage =
      team.trainingUsesThisStage >= maxTrainingPerStage;
    team.trainingProgram = program;
    team.trainingLog.push(...logEntries);
    if (team.trainingLog.length > 15) {
      team.trainingLog = team.trainingLog.slice(-15);
    }

    this.recalcTeamRating(team);
    this.refreshPendingMatchesAndStandings(room);
    this.addSystemMessage(room, `🏋️ ${team.name} — ${logEntries[0]}`);
    return room;
  }

  public setPlayerTrainingFocus(
    code: string,
    playerId: string,
    targetPlayerId: string,
    focus: PlayerTrainingFocus
  ): RoomState {
    const room = this.requireRoom(code);
    const validFocuses: PlayerTrainingFocus[] = [
      'MECHANICS',
      'MACRO',
      'TEAMFIGHT',
      'MENTAL',
    ];
    if (!validFocuses.includes(focus)) {
      throw new Error('Invalid training focus.');
    }

    const team = this.requireHumanTeam(room, playerId);
    let target: ProPlayer | undefined;
    for (const r of ROLES) {
      const p = team.roster[r];
      if (p && p.id === targetPlayerId) {
        target = p;
        break;
      }
    }
    if (!target) {
      target = team.bench.find((b) => b.id === targetPlayerId);
    }
    if (!target) {
      throw new Error('Player not found on your roster or bench.');
    }

    target.trainingFocus = focus;
    return room;
  }

  public upgradeFacility(
    code: string,
    playerId: string,
    facility: 'training' | 'academy' | 'analytics'
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.settings.gameMode !== 'FRANCHISE_MANAGER') {
      throw new Error('Facility upgrades are only available in Franchise Manager mode.');
    }
    if (
      facility !== 'training' &&
      facility !== 'academy' &&
      facility !== 'analytics'
    ) {
      throw new Error('Invalid facility type.');
    }

    const team = this.requireHumanTeam(room, playerId);
    team.facilities = team.facilities ?? defaultFacilities();
    const lv = team.facilities[facility];
    if (lv >= 3) {
      throw new Error('Already max level (Lv 3).');
    }

    const baseCost = lv === 1 ? 5.0 : 9.0;
    const cost = hasCoachPerk(team.coach, 'CONTRACT_NEGOTIATOR')
      ? Math.round(baseCost * 0.8 * 10) / 10
      : baseCost;
    if (team.budget < cost - 0.001) {
      throw new Error(
        `Not enough budget to upgrade ${facility} to Lv ${lv + 1} ($${cost.toFixed(1)}M required, you have $${team.budget.toFixed(1)}M).`
      );
    }

    this.awardBudget(team, -cost);
    const nextLv = (lv + 1) as 1 | 2 | 3;
    team.facilities[facility] = nextLv;

    const labelMap: Record<'training' | 'academy' | 'analytics', string> = {
      training: 'Training Center',
      academy: 'Youth Academy',
      analytics: 'Analytics Lab',
    };
    const label = labelMap[facility];

    this.pushNews(
      room,
      'META',
      `[FACILITIES] ${team.name} invests $${cost.toFixed(1)}M to upgrade their ${label} to Lv ${nextLv}!`
    );
    this.addSystemMessage(
      room,
      `🏗️ ${team.name} upgraded ${label} to Lv ${nextLv} (-$${cost.toFixed(1)}M).`
    );
    return room;
  }

  public scoutAcademyRegens(code: string, playerId: string): RoomState {
    const room = this.requireRoom(code);
    if (room.settings.gameMode !== 'FRANCHISE_MANAGER') {
      throw new Error('Youth Academy scouting is only available in Franchise Manager mode.');
    }
    if (room.phase === 'LOBBY' || room.phase === 'DRAFT') {
      throw new Error('Cannot scout academy regens during Lobby or Draft.');
    }

    const team = this.requireHumanTeam(room, playerId);
    const academyScoutsUsed =
      team.academyScoutsThisStage ?? (team.academyScoutUsedThisStage ? 3 : 0);
    if (academyScoutsUsed >= 3) {
      throw new Error(
        'You have used all 3 Youth Academy scouting rounds this stage. Next scouting rounds unlock in the next stage.'
      );
    }
    const academyLevel = team.facilities?.academy ?? 1;

    const usedIgns = new Set<string>();
    for (const t of Object.values(room.teams)) {
      for (const p of Object.values(t.roster)) {
        if (p) usedIgns.add(p.ign.toLowerCase());
      }
      for (const b of t.bench ?? []) {
        if (b) usedIgns.add(b.ign.toLowerCase());
      }
    }

    const teamAvg = Math.round(team.rating.baseAvg || 50);
    const scoutMax = Math.min(96, teamAvg + 5);
    const scoutMin = Math.max(35, Math.min(scoutMax - 3, teamAvg - 3));
    const roles = shuffle(ROLES).slice(0, 3);
    const offer: ProPlayer[] = [];
    for (const role of roles) {
      const regen = generateRegionalRegen({
        region: room.settings.homeLeague,
        role,
        year: 2025 + room.seasonYear,
        academyLevel,
        usedIgns,
        minOvr: scoutMin,
        maxOvr: scoutMax,
      });
      usedIgns.add(regen.ign.toLowerCase());
      offer.push(regen);
    }

    team.academyScoutOffer = offer;
    team.academyScoutsThisStage = academyScoutsUsed + 1;
    team.academyScoutUsedThisStage = team.academyScoutsThisStage >= 3;
    return room;
  }

  public signAcademyRegen(
    code: string,
    playerId: string,
    regenId: string,
    replaceTarget?: string
  ): RoomState {
    const room = this.requireRoom(code);
    if (room.settings.gameMode !== 'FRANCHISE_MANAGER') {
      throw new Error('Youth Academy signings are only available in Franchise Manager mode.');
    }
    const team = this.requireHumanTeam(room, playerId);
    if (!team.academyScoutOffer || team.academyScoutOffer.length === 0) {
      throw new Error('Scout Youth Academy regens first.');
    }

    const chosen = team.academyScoutOffer.find((p) => p.id === regenId);
    if (!chosen) {
      throw new Error('Chosen academy prospect is not in your current scout report.');
    }

    const cost = hasCoachPerk(team.coach, 'PLAYOFF_PREP') ? 0.7 : 1.2;
    if (team.budget < cost - 0.001) {
      throw new Error(
        `Not enough budget to sign ${chosen.ign} ($${cost.toFixed(1)}M required, you have $${team.budget.toFixed(1)}M).`
      );
    }

    const signed = clonePlayer(chosen);
    signed.acquiredStageKey = this.getStageKey(room);
    signed.purchasePriceM = cost;
    signed.scouted = true;

    let replacedDesc: string | null = null;

    if (replaceTarget === 'STARTER') {
      const oldStarter = team.roster[signed.role];
      this.assertImportLimit(room, team, signed, signed.role);
      team.roster[signed.role] = signed;
      replacedDesc = oldStarter
        ? `directly into starting ${signed.role} (released ${oldStarter.ign})`
        : `directly into starting ${signed.role}`;
    } else if (team.bench.length < 2 && !replaceTarget) {
      team.bench.push(signed);
    } else {
      if (!replaceTarget) {
        throw new Error(
          'Your bench is full (2/2). Choose which bench player or starter to replace.'
        );
      }
      const benchIdx = team.bench.findIndex((b) => b.id === replaceTarget);
      if (benchIdx === -1) {
        throw new Error('Selected bench player to replace was not found.');
      }
      const oldBench = team.bench[benchIdx];
      team.bench[benchIdx] = signed;
      replacedDesc = `replaced ${oldBench.ign} on bench`;
    }

    this.awardBudget(team, -cost);
    team.academyScoutOffer = null;
    this.recalcTeamRating(team);
    this.refreshPendingMatchesAndStandings(room);

    this.addSystemMessage(
      room,
      `🎓 ${team.name} promoted ${signed.ign} (${signed.role}, ${signed.age ?? 18}y, ${signed.rating} OVR / ${signed.potential ?? 92} POT) from the ${room.settings.homeLeague} Youth Academy for $${cost.toFixed(1)}M${
        replacedDesc ? ` (${replacedDesc})` : ''
      }!`
    );
    return room;
  }

  public loadDynastySnapshot(
    playerId: string,
    playerName: string,
    snapshot: RoomState
  ): RoomState {
    if (
      !snapshot ||
      typeof snapshot !== 'object' ||
      !snapshot.teams ||
      typeof snapshot.teams !== 'object' ||
      !Array.isArray(snapshot.humanTeamIds) ||
      snapshot.humanTeamIds.length < 1
    ) {
      throw new Error('Invalid dynasty save snapshot.');
    }

    const cloned = JSON.parse(JSON.stringify(snapshot)) as RoomState;
    const code = this.generateRoomCode();
    const cleanPlayer = playerName.trim().slice(0, 20) || 'Player 1';

    cloned.code = code;
    cloned.hostPlayerId = playerId;
    this.hydrateRoomState(cloned);

    const firstHumanId = cloned.humanTeamIds[0];
    const firstTeam = cloned.teams[firstHumanId];
    if (!firstTeam) {
      throw new Error('Dynasty save snapshot is missing its primary human team.');
    }

    firstTeam.ownerPlayerId = playerId;
    firstTeam.ownerName = cleanPlayer;
    firstTeam.connected = true;

    for (let i = 1; i < cloned.humanTeamIds.length; i++) {
      const other = cloned.teams[cloned.humanTeamIds[i]];
      if (other) {
        other.connected = false;
      }
    }

    this.rooms.set(code, cloned);
    this.addSystemMessage(
      cloned,
      `💾 Dynasty Snapshot loaded into room ${code} by ${cleanPlayer}!`
    );
    this.schedulePersist();
    return cloned;
  }
}
