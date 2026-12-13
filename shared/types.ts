export type Role = 'TOP' | 'JGL' | 'MID' | 'ADC' | 'SUP';

export const ROLES: Role[] = ['TOP', 'JGL', 'MID', 'ADC', 'SUP'];

export const ROLE_LABELS: Record<Role, string> = {
  TOP: 'Top',
  JGL: 'Jungle',
  MID: 'Mid',
  ADC: 'Bot',
  SUP: 'Support',
};

export type Region = 'LEC' | 'LCK' | 'LPL' | 'LCS' | 'PCS' | 'VCS' | 'WILDCARD';

export type HomeLeague = 'LEC' | 'LCK' | 'LPL' | 'LCS';

export const HOME_LEAGUES: HomeLeague[] = ['LEC', 'LCK', 'LPL', 'LCS'];

export type GameMode = 'HALL_OF_FAME' | 'FRANCHISE_MANAGER';
export type DifficultyLevel = 'STANDARD' | 'PRO' | 'NIGHTMARE';

export type TrainingProgramId =
  | 'MECHANICS_GRIND'
  | 'MACRO_LAB'
  | 'KOREA_BOOTCAMP'
  | 'RECOVERY';

export type PlayerTrainingFocus = 'MECHANICS' | 'MACRO' | 'TEAMFIGHT' | 'MENTAL';

export type PlayerTraitId =
  | 'CLUTCH'
  | 'SCRIM_GOD'
  | 'SHOTCALLER'
  | 'LANE_BULLY'
  | 'MENTOR'
  | 'TILT_PRONE'
  | 'IRONMAN'
  | 'LATE_BLOOMER';

export type TeamPlaystyle =
  | 'EARLY_AGGRESSION'
  | 'SCALING_TEAMFIGHT'
  | 'SPLIT_PUSH'
  | 'OBJECTIVE_CONTROL';

export interface FacilityLevels {
  training: 1 | 2 | 3; // Accelerates player OVR growth toward potential
  academy: 1 | 2 | 3; // Produces higher-potential regional regens (up to 97 POT)
  analytics: 1 | 2 | 3; // Cuts fatigue & adds Bo5 preparation edge
}

export type GamePhase =
  | 'LOBBY'
  | 'DRAFT'
  | 'PRE_SPRING_TRANSFER'
  | 'SPRING_REGULAR'
  | 'SPRING_PLAYOFFS'
  | 'MSI'
  | 'PRE_SUMMER_AUCTION'
  | 'PRE_SUMMER_TRANSFER'
  | 'SUMMER_REGULAR'
  | 'SUMMER_PLAYOFFS'
  | 'WORLDS_GROUPS'
  | 'WORLDS_KNOCKOUT'
  | 'SEASON_SUMMARY'
  | 'OFFSEASON_AUCTION'
  | 'OFFSEASON';

export type LogoIconId =
  | 'dragon'
  | 'phoenix'
  | 'crown'
  | 'wolf'
  | 'lion'
  | 'blade'
  | 'shield'
  | 'viper'
  | 'raven'
  | 'titan'
  | 'star'
  | 'lightning'
  | 'skull'
  | 'fox'
  | 'bear'
  | 'trident';

export interface TeamLogo {
  icon: LogoIconId;
  primaryColor: string;
  accentColor: string;
  customUrl?: string;
}

export interface ProPlayer {
  id: string; // e.g., "faker-2017-skt"
  ign: string;
  role: Role;
  year: number;
  teamId: string;
  teamName: string;
  teamShort: string;
  region: Region;
  rating: number; // 58 - 99, year-specific + dynamicDelta
  baseRating?: number; // original historical rating before dynamic progression
  dynamicDelta?: number; // cumulative +/- rating change from MVP runs, slumps, aging, prospects
  seasonsPlayed?: number; // seasons played in this dynasty
  isProspect?: boolean; // academy prospect that grows fast across years
  wantsTrade?: boolean; // player is unhappy and wants out
  careerTitles?: number;
  careerMvps?: number;
  contractYearsLeft?: number; // 1..3 when locked; 0 = expiring free agent
  annualSalary?: number; // tier-based salary in $M
  seasonGrowthApplied?: number; // caps dynamic change to +/-1 per season
  trainingGrowthThisSeason?: number; // caps Franchise training OVR gains per season
  benchTrait?: 'CLUTCH_SUB' | 'META_SPECIALIST' | 'PRODIGY' | 'FRESH_SUB';
  fatigued?: boolean; // -2 OVR temporary until rested on bench
  slumped?: boolean; // -2 OVR form slump until rested or Recovery camp
  freshSubBoost?: boolean; // +2 OVR temporary when subbed in off bench
  isRegen?: boolean; // procedurally generated regional player
  age?: number; // 17..28
  potential?: number; // ceiling OVR (up to 98) in Franchise Manager
  scouted?: boolean; // true once manager has scouted exact upside/potential
  scoutGrade?: 'S+' | 'S' | 'A+' | 'A' | 'B+' | 'B'; // upside ceiling grade
  acquiredStageKey?: string; // prevents same-stage buy-and-flip money exploit
  purchasePriceM?: number; // tracks signing price to prevent instant buyout arbitrage
  nationality?: string; // e.g. 'DE', 'HR', 'KR', 'CN'
  trainingFocus?: PlayerTrainingFocus;
  trait?: PlayerTraitId; // Authentic LoL esports personality/playstyle trait
  retiringSoon?: boolean; // Age 26+ "Final Dance" retirement warning
  primaryColor: string;
  accentColor: string;
  accolade?: string; // e.g. "Worlds Champion", "Worlds MVP", "Finalist"
}

export interface HistoricalTeam {
  id: string; // e.g., "skt-2017"
  teamName: string;
  shortName: string;
  year: number;
  region: Region;
  primaryColor: string;
  accentColor: string;
  worldsResult: string;
  players: Record<Role, ProPlayer>;
}

export interface TeamRatingBreakdown {
  baseAvg: number;
  synergyBonus: number;
  totalOvr: number;
  synergyNotes: string[];
  formBonus?: number;
  formNotes?: string[];
  cohesionBonus?: number;
  cohesionNotes?: string[];
}

export interface DraftRoundOffer {
  round: number; // 1..5
  teams: HistoricalTeam[];
  selectedTeamId: string | null;
}

export interface PreSpringTransferState {
  status: 'CHOOSE_ROLE' | 'CHOOSE_PLAYER' | 'DONE';
  targetRole: Role | null;
  options: Array<{
    player: ProPlayer;
    sourceTeamId: string | null; // null if free agent
    sourceTeamName: string;
  }>;
  swappedIn?: ProPlayer;
  swappedOut?: ProPlayer;
}

export interface PreSummerTransferState {
  status: 'CHOOSE_MODE' | 'SPIN_TEAMS' | 'CHOOSE_ROLE_FOR_LEAGUE' | 'CHOOSE_PLAYER' | 'DONE';
  mode: 'WORLDS_SPIN' | 'LEAGUE_POACH' | null;
  // For WORLDS_SPIN (5 historical Worlds teams instead of 3!)
  teamOptions: HistoricalTeam[];
  selectedTeamId: string | null;
  // For LEAGUE_POACH (5 players from other teams in home league)
  targetRole: Role | null;
  playerOptions: Array<{
    player: ProPlayer;
    sourceTeamId: string | null;
    sourceTeamName: string;
  }>;
  swappedIn?: ProPlayer;
  swappedOut?: ProPlayer;
}

export type GmDilemmaType =
  | 'TRADE_REQUEST'
  | 'BOOTCAMP'
  | 'ACADEMY_PROSPECT'
  | 'EGO_CLASH'
  | 'TIER1_BUYOUT';

export interface GmDilemma {
  id: string;
  type: GmDilemmaType;
  title: string;
  description: string;
  playerId?: string;
  playerIgn?: string;
  prospectPlayer?: ProPlayer;
  tradeOfferPlayer?: ProPlayer;
  buyoutOfferM?: number;
  buyerTeamName?: string;
  choiceA: {
    label: string;
    detail: string;
    cost?: number;
  };
  choiceB: {
    label: string;
    detail: string;
    cost?: number;
  };
  resolved?: boolean;
  outcomeText?: string;
}

export interface AuctionResultItem {
  player: ProPlayer;
  winnerTeamId: string | null;
  winnerTeamName?: string;
  winningBid: number;
  allBids: Array<{ teamId: string; teamName: string; amount: number }>;
}

export interface PreSummerAuctionState {
  isOffseason?: boolean;
  candidates: ProPlayer[]; // shared free agents (includes expiring human stars in offseason!)
  candidateOrigins?: Record<string, string>; // playerId -> e.g. "Expiring from Hrvatske Macole" or "Free Agent"
  bidsByTeam: Record<string, Record<string, number>>; // teamId -> { [playerId]: bidAmountM }
  lockedTeamIds: string[];
  resolved: boolean;
  results: AuctionResultItem[];
}

export interface HallOfFameEntry {
  id: string;
  playerId: string;
  ign: string;
  year: number;
  role: Role;
  teamShort: string;
  teamName: string;
  peakOvr: number;
  seasonsPlayed: number;
  titles: number;
  mvps: number;
  retiredInYear: number;
  orgName: string;
}

export interface OffseasonTeamState {
  status: 'KEEPERS' | 'REDRAFT' | 'DONE';
  maxKeepers: number; // 3 core players
  keptPlayerIds: string[];
  retiredPlayers: HallOfFameEntry[];
  progressionNotes: string[];
  currentOffer: DraftRoundOffer | null;
  rerollsLeft: number;
  scoutReportsLeft?: number;
}

export interface DynastySeasonRecord {
  seasonYear: number;
  homeLeague: HomeLeague;
  springChampId: string | null;
  springChampName: string | null;
  msiChampId: string | null;
  msiChampName: string | null;
  summerChampId: string | null;
  summerChampName: string | null;
  worldsChampId: string | null;
  worldsChampName: string | null;
  goldenRoadTeamId: string | null;
  seasonMvpIgn?: string;
  worldsMvpIgn?: string;
}

export type CoachPerkId =
  | 'GAME5_CLUTCH'
  | 'SYNERGY_MASTER'
  | 'CONTRACT_NEGOTIATOR'
  | 'META_ADAPTATION'
  | 'PROSPECT_DEV'
  | 'PLAYOFF_PREP'
  | 'EXTRA_REROLL'
  | 'UNDERDOG_SPIRIT'
  | 'WIN_BONUS'
  | 'COHESION_BOOST';

export interface HeadCoach {
  id: string;
  name: string;
  region: Region;
  cost: number; // in $M
  perkId: CoachPerkId;
  perkLabel: string;
  accentColor: string;
}

export interface PatchMeta {
  id: string;
  patch: string;
  name: string;
  featuredRoles: Role[];
  description: string;
}

export interface SponsorContract {
  id: string;
  tier: 'SAFE' | 'CONTENDER' | 'DYNASTY';
  name: string;
  goalLabel: string;
  payoutM: number;
  description: string;
  status: 'ACTIVE' | 'PAID' | 'FAILED';
}

export interface NewsItem {
  id: string;
  seasonYear: number;
  category: 'TRANSFER' | 'UPSET' | 'AWARD' | 'DRAMA' | 'META' | 'OFFER_SHEET';
  headline: string;
  timestamp: number;
}

export interface AllProAward {
  split: 'SPRING' | 'SUMMER';
  seasonYear: number;
  players: Record<Role, { player: ProPlayer; teamId: string; teamName: string; teamTag: string; mvpPoints: number }>;
}

export interface PowerRankingRow {
  rank: number;
  teamId: string;
  teamName: string;
  tag: string;
  region: Region;
  ovr: number;
  tagLabel: 'Title Favorite' | 'Contender' | 'Dark Horse' | 'Underdog';
  groupName?: 'A' | 'B' | 'C' | 'D';
}

export interface OfferSheet {
  id: string;
  fromTeamId: string;
  fromTeamName: string;
  targetTeamId: string;
  targetTeamName: string;
  player: ProPlayer;
  offerAmountM: number; // amount rival offers; target team must pay this to MATCH or lose the player!
  contractYears: 2 | 3;
  status: 'PENDING' | 'MATCHED' | 'POACHED' | 'EXPIRED';
}

export interface TradeOffer {
  id: string;
  fromTeamId: string;
  fromTeamName: string;
  toTeamId: string;
  toTeamName: string;
  offeredPlayer: ProPlayer;
  requestedPlayerId?: string | null;
  requestedPlayer?: ProPlayer | null;
  requestedCashM: number; // cash asked from recipient (positive = recipient pays sender)
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
}

export interface AiShopOffer {
  playerId: string;
  cashBuyoutM: number;
  swapOffer?: {
    aiTeamId: string;
    aiTeamName: string;
    incomingPlayer: ProPlayer;
    cashBonusM: number;
  };
}

export interface PropBetState {
  id: string;
  targetWins: 3 | 4 | 5;
  gamesTotal: 5;
  gamesPlayed: number;
  winsSoFar: number;
  stakeM: number;
  multiplier: number;
  payoutM: number;
  status: 'ACTIVE' | 'WON' | 'LOST';
}

export type FlashBountyType = 'WIN_2_OF_3' | 'CARRY_MVP' | 'GIANT_KILLER';

export interface FlashBountyState {
  id: string;
  type: FlashBountyType;
  title: string;
  description: string;
  gamesTotal: number;
  gamesPlayed: number;
  progress: number;
  target: number;
  rewardM: number;
  status: 'AVAILABLE' | 'ACTIVE' | 'COMPLETED' | 'FAILED';
}

export interface PressConferenceState {
  usedThisSplit: boolean;
  pendingTrashTalk?: {
    bonusM: number;
    resolved: boolean;
  } | null;
  lastQuoteSummary?: string | null;
}

export interface CompetitorTeam {
  id: string;
  name: string;
  tag: string;
  logo: TeamLogo;
  region: Region;
  leagueTier?: 1 | 2 | 3; // 1 = Tier 1 Pro (LEC/LCK/LPL/LCS), 2 = Tier 2 Academy, 3 = Tier 3 Amateur Open
  playstyle?: TeamPlaystyle; // Team tactical identity (Early Aggro / Scaling / Split-Push / Macro)
  isHuman: boolean;
  ownerPlayerId?: string;
  ownerName?: string;
  connected?: boolean;
  roster: Partial<Record<Role, ProPlayer>>;
  bench: ProPlayer[]; // up to 2 bench players
  benchScoutOffer?: ProPlayer[] | null; // 3 high-upside bench specialists/prodigies
  academyScoutOffer?: ProPlayer[] | null; // 3 regional youth regens (Franchise Manager)
  facilities?: FacilityLevels; // Training, Academy, Analytics (Lv 1-3)
  trainingProgram?: TrainingProgramId | null;
  trainingUsedThisStage?: boolean;
  trainingUsesThisStage?: number;
  benchScoutUsedThisStage?: boolean;
  benchScoutsThisStage?: number;
  academyScoutUsedThisStage?: boolean;
  academyScoutsThisStage?: number;
  aiSalesThisStage?: number;
  trainingLog?: string[];
  activeShopOffer?: AiShopOffer | null; // instant AI buyout & swap offers for a shopped player
  coach: HeadCoach | null;
  sponsor: SponsorContract | null;
  budget: number; // in $M (starts equal at $25.0M)
  rating: TeamRatingBreakdown;
  // Draft state (for human teams)
  draftRound: number; // 1..5, 6 when done
  rerollsLeft: number;
  scoutReportsLeft?: number;
  currentDraftOffer: DraftRoundOffer | null;
  // Transfer states
  preSpringTransfer: PreSpringTransferState;
  preSummerTransfer: PreSummerTransferState;
  // Interactive GM Dilemmas & Offseason Dynasty
  activeDilemma: GmDilemma | null;
  dilemmaHistory: string[];
  activePropBet?: PropBetState | null;
  propBetsUsedThisSplit?: number;
  activeBounty?: FlashBountyState | null;
  availableBounties?: FlashBountyState[];
  pressConference?: PressConferenceState | null;
  offseason?: OffseasonTeamState;
  // Season stats tracking
  mvpPoints: Record<string, number>; // player.id -> points
  titles: string[];
  dynastyTitles: {
    spring: number;
    msi: number;
    summer: number;
    worlds: number;
    goldenRoads: number;
  };
  // Dynamic Hot Streaks & Roster Continuity / Cohesion
  formBonus?: number;
  formNotes?: string[];
  cohesionBonus?: number;
  cohesionNotes?: string[];
  keptRosterPreSpring?: boolean;
  keptRosterPreSummer?: boolean;
  madeSpringPlayoffs?: boolean;
  wonSpringRegular?: boolean;
  wonSpringSplit?: boolean;
  msiDeepRun?: boolean;
  wonMsi?: boolean;
}

export interface NarrativeEvent {
  minute: number;
  phase: 'EARLY' | 'MID' | 'LATE';
  favoredSide: 'A' | 'B';
  text: string;
  highlightPlayer?: string;
}

export interface SimulatedGame {
  gameNumber: number;
  winnerId: string;
  loserId: string;
  durationMins: number;
  killsA: number;
  killsB: number;
  events: NarrativeEvent[];
  mvpPlayerId: string;
  mvpIgn: string;
  mvpTeamId: string;
}

export interface SmiteAttempt {
  hpAtClick: number;
  ms: number;
  early: boolean; // clicked above smiteThreshold (>1200 HP)
  missed: boolean; // didn't click before 0 HP
}

export interface SmiteDuelState {
  status: 'READY_CHECK' | 'WAITING' | 'RESOLVED';
  objective: 'BARON' | 'ELDER';
  startHp: number;
  smiteThreshold: number;
  keyframes: Array<{ ms: number; hp: number }>;
  startedAt: number; // epoch ms when HP drop begins (after 3-2-1 countdown)
  serverNow?: number; // server epoch ms when startedAt was set (eliminates client clock skew)
  readySides?: {
    A: boolean;
    B: boolean;
  };
  smiteAttempts: {
    A: SmiteAttempt | null;
    B: SmiteAttempt | null;
  };
  winnerSide: 'A' | 'B' | null;
  summaryText?: string;
}

export interface MatchSeries {
  id: string;
  stage:
    | 'SPRING_REGULAR'
    | 'SPRING_PLAYOFFS'
    | 'MSI'
    | 'SUMMER_REGULAR'
    | 'SUMMER_PLAYOFFS'
    | 'WORLDS_GROUPS'
    | 'WORLDS_KNOCKOUT';
  label: string; // e.g. "Round 3", "Semifinal 1", "Grand Finals", "Group A"
  roundIndex: number;
  bestOf: 1 | 3 | 5;
  teamAId: string;
  teamBId: string;
  teamAWinProb: number; // 0..1 pre-match probability based on Team OVR
  teamAOvr: number;
  teamBOvr: number;
  scoreA: number;
  scoreB: number;
  winnerId: string | null;
  status: 'PENDING' | 'LIVE' | 'COMPLETED';
  games: SimulatedGame[];
  tacticalNote?: string; // e.g. "Early Aggression countered Scaling Teamfight (+0.9 OVR)"
  smiteDuel?: SmiteDuelState | null; // Optional 50-50 Baron/Elder Smite Duel for close/PvP Bo5s
  mvpPlayer?: {
    id: string;
    ign: string;
    year: number;
    rating: number;
    teamId: string;
  };
}

export interface LeagueStandingRow {
  teamId: string;
  wins: number;
  losses: number;
  ovr: number;
  streak: number; // positive = W streak, negative = L streak
  headToHeadWins: Record<string, number>;
}

export interface AcademySplitState {
  leagueName: string; // e.g., "LEC Academy (ERL)", "LCK Challengers"
  currentRound: number;
  totalRounds: number;
  schedule: MatchSeries[][];
  standings: LeagueStandingRow[];
  playoffs: SplitState['playoffs'];
}

export interface SplitState {
  name: 'SPRING' | 'SUMMER';
  currentRound: number; // 1..18
  totalRounds: number;
  schedule: MatchSeries[][]; // schedule[roundIdx] = 5 matches
  standings: LeagueStandingRow[];
  playoffs: {
    byeTeamIds?: string[]; // #1 and #2 seeds with R1 bye in 6-team bracket
    upperQf1?: MatchSeries | null; // Upper QF 1 (#3 vs #6)
    upperQf2?: MatchSeries | null; // Upper QF 2 (#4 vs #5)
    semifinal1: MatchSeries | null; // Upper Bracket SF 1 (#1 vs Winner UQF2)
    semifinal2: MatchSeries | null; // Upper Bracket SF 2 (#2 vs Winner UQF1)
    upperFinals?: MatchSeries | null; // Upper Bracket Finals (Winner USF1 vs Winner USF2)
    lowerRound1?: MatchSeries | null; // Legacy 4-team Lower R1 (kept for old saves)
    lowerRound1A?: MatchSeries | null; // Lower R1A (Loser USF1 vs Loser UQF1)
    lowerRound1B?: MatchSeries | null; // Lower R1B (Loser USF2 vs Loser UQF2)
    lowerRound2?: MatchSeries | null; // Lower R2 (Winner LR1A vs Winner LR1B)
    lowerFinals?: MatchSeries | null; // Lower Bracket Finals (Loser UF vs Winner LR2)
    finals: MatchSeries | null; // Grand Finals (Winner UF vs Winner LF)
    championId: string | null;
    runnerUpId: string | null;
    qualifiedIds: string[]; // Top 2 for MSI (Spring), Top 4 for Worlds (Summer)
  };
  academy?: AcademySplitState | null; // Parallel Tier 2 Academy League in Franchise Manager
  amateur?: AcademySplitState | null; // Parallel Tier 3 Amateur Open Circuit in Franchise Manager
}

export interface MsiState {
  participantIds: string[]; // 8 teams
  quarterfinals: MatchSeries[]; // 4 Bo5s
  semifinals: MatchSeries[]; // 2 Bo5s
  finals: MatchSeries | null; // 1 Bo5
  championId: string | null;
  runnerUpId: string | null;
}

export interface WorldsGroup {
  name: 'A' | 'B' | 'C' | 'D';
  teamIds: string[];
  matches: MatchSeries[]; // 6 Bo1 matches (3 rounds x 2)
  standings: LeagueStandingRow[];
  advancingIds: string[]; // top 2
}

export interface AcademyGauntletState {
  leagueName: string;
  autoPromotedTeamId: string; // Summer Academy Champion (automatic Tier 1 spot)
  seed2TeamId: string;
  seed3TeamId: string;
  seed4TeamId: string;
  semifinal: MatchSeries; // #3 vs #4 (Bo5)
  final: MatchSeries | null; // #2 vs Winner of Semifinal (Bo5)
  gauntletWinnerId: string | null; // 2nd Promotion spot to Tier 1!
}

export interface WorldsState {
  participantIds: string[]; // 16 teams
  groups: WorldsGroup[];
  currentGroupRound: number; // 1..3
  quarterfinals: MatchSeries[]; // 4 Bo5s
  semifinals: MatchSeries[]; // 2 Bo5s
  finals: MatchSeries | null; // 1 Bo5
  championId: string | null;
  runnerUpId: string | null;
  worldsMvp?: {
    player: ProPlayer;
    teamId: string;
    teamName: string;
    points: number;
  };
  academyGauntlet?: AcademyGauntletState | null; // End-of-season Tier 2 Academy -> Tier 1 Pro Promotion Gauntlet
  amateurGauntlet?: AcademyGauntletState | null; // End-of-season Tier 3 Amateur -> Tier 2 Academy Promotion Gauntlet
}

export interface H2HRecord {
  teamAId: string;
  teamBId: string;
  seriesWinsA: number;
  seriesWinsB: number;
  gameWinsA: number;
  gameWinsB: number;
}

export interface RoomSettings {
  gameMode: GameMode;
  difficulty?: DifficultyLevel;
  homeLeague: HomeLeague;
  rerollsPerPlayer: number;
  leagueSize: number;
}

export interface RoomState {
  code: string;
  hostPlayerId: string;
  phase: GamePhase;
  seasonYear: number; // 1, 2, 3...
  settings: RoomSettings;
  teams: Record<string, CompetitorTeam>; // all active teams (human + home league AI + international AI)
  homeLeagueTeamIds: string[]; // Tier 1 Main League (10 teams)
  academyLeagueTeamIds?: string[]; // Tier 2 Academy League (10 teams in Franchise Manager)
  amateurLeagueTeamIds?: string[]; // Tier 3 Amateur Open League (10 teams in Franchise Manager)
  humanTeamIds: string[]; // 1..4 human team IDs
  spring: SplitState | null;
  msi: MsiState | null;
  summer: SplitState | null;
  worlds: WorldsState | null;
  auction: PreSummerAuctionState | null;
  activeMatchId: string | null; // Live match currently being watched by the room
  activeMatchRevealStep: number; // for synchronized replay / pacing
  h2hRecords: H2HRecord[];
  dynastyHistory: DynastySeasonRecord[];
  hallOfFame: HallOfFameEntry[];
  activeMeta: PatchMeta | null;
  newsFeed: NewsItem[];
  allProHistory: AllProAward[];
  powerRankings: {
    tournament: 'MSI' | 'WORLDS';
    rows: PowerRankingRow[];
    groupOfDeath?: 'A' | 'B' | 'C' | 'D';
  } | null;
  offerSheets: OfferSheet[];
  tradeOffers: TradeOffer[];
  seasonAwards?: {
    springChampId: string | null;
    msiChampId: string | null;
    summerChampId: string | null;
    worldsChampId: string | null;
    goldenRoadTeamId: string | null;
    seasonMvp?: {
      player: ProPlayer;
      teamId: string;
      teamName: string;
      points: number;
    };
  };
  chatLog: Array<{
    id: string;
    sender: string;
    text: string;
    timestamp: number;
    isSystem?: boolean;
  }>;
}
