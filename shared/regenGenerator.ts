import { HomeLeague, ProPlayer, Region, Role, ROLES } from './types.js';
import { getPlayerAnnualSalary } from './rating.js';
import { assignPlayerTrait } from './realism.js';

const REGIONAL_NAMES: Record<HomeLeague, { igns: string[]; countries: string[]; orgs: Array<{ name: string; short: string; color: string; accent: string }> }> = {
  LEC: {
    igns: [
      'Kaelen', 'Vexor', 'Dravenix', 'Soren', 'LukaZ', 'Miroslav', 'Zyrak', 'Nyxen',
      'Tarik', 'Oskar', 'Rivenko', 'Balkan', 'Freyr', 'Caelum', 'Valen', 'Kovak',
      'Jorik', 'Stryker', 'Valko', 'Aurelius', 'Marek', 'Dante', 'Krystian', 'Zoran',
      'Théo', 'Matteo', 'Henrik', 'Vitor', 'Lukas', 'Nikola', 'Bastian', 'Emil',
      'Rasmus', 'Szymon', 'Filip', 'Aleks', 'Kilian', 'Hugo', 'Sander', 'Mikkel',
    ],
    countries: ['DE', 'FR', 'PL', 'SE', 'DK', 'ES', 'HR', 'RS', 'CZ', 'NL', 'GB', 'TR', 'BE', 'SI'],
    orgs: [
      { name: 'Karmine Blue', short: 'KCB', color: '#1e3a8a', accent: '#38bdf8' },
      { name: 'BDS Academy', short: 'BDSA', color: '#9d174d', accent: '#f472b6' },
      { name: 'Heretics Academy', short: 'TH', color: '#18181b', accent: '#facc15' },
      { name: 'Vitality Bee', short: 'VITB', color: '#18181b', accent: '#fbbf24' },
      { name: 'SK Prime', short: 'SKP', color: '#0f172a', accent: '#e2e8f0' },
      { name: 'Eintracht Spandau', short: 'EINS', color: '#991b1b', accent: '#f87171' },
      { name: 'Los Ratones', short: 'LR', color: '#1e293b', accent: '#38bdf8' },
      { name: 'Movistar Academy', short: 'MKIA', color: '#581c87', accent: '#c084fc' },
    ],
  },
  LCK: {
    igns: [
      'Haneul', 'Jiwon', 'Seojun', 'Minho', 'Taewoo', 'Doyun', 'Siwoo', 'Yejun',
      'Hyunjin', 'Gunwoo', 'Kyung', 'Sion', 'Ryuji', 'Jinwoo', 'Sungho', 'Daehyun',
      'Chaewon', 'Wooseok', 'Bumsoo', 'Jaewoo', 'Hyeon', 'Kyeong', 'Seung', 'Junho',
      'Yongjin', 'Dongha', 'Kwan', 'Myung', 'Sangwoo', 'Taeyang', 'Haru', 'Kuroi',
    ],
    countries: ['KR'],
    orgs: [
      { name: 'T1 Challengers', short: 'T1C', color: '#991b1b', accent: '#f87171' },
      { name: 'Gen.G Global', short: 'GENG', color: '#18181b', accent: '#facc15' },
      { name: 'KT Challengers', short: 'KTC', color: '#7f1d1d', accent: '#e2e8f0' },
      { name: 'DK Challengers', short: 'DKC', color: '#0e7490', accent: '#38bdf8' },
      { name: 'HLE Challengers', short: 'HLEC', color: '#c2410c', accent: '#fb923c' },
      { name: 'DRX Challengers', short: 'DRXC', color: '#1d4ed8', accent: '#60a5fa' },
    ],
  },
  LPL: {
    igns: [
      'Chenxi', 'Zhaoyang', 'Haoran', 'Yuxuan', 'Wenbo', 'Jiahao', 'Zixuan', 'Mingze',
      'Longfei', 'Shun', 'Xing', 'Feiyan', 'Kairui', 'Yichen', 'Bowen', 'Tianyu',
      'Ruize', 'Jianing', 'Qing', 'Shuo', 'Xuan', 'Zhe', 'Yue', 'Feng',
      'Linyi', 'Weiqi', 'Hao', 'Zhen', 'Cheng', 'Siyu', 'Junxi', 'Baek',
    ],
    countries: ['CN', 'TW'],
    orgs: [
      { name: 'BLG Junior', short: 'BLGJ', color: '#0284c7', accent: '#f472b6' },
      { name: 'EDG Youth', short: 'EDGY', color: '#18181b', accent: '#cbd5e1' },
      { name: 'JDG Joy', short: 'JDGJ', color: '#991b1b', accent: '#e2e8f0' },
      { name: 'TES Challenger', short: 'TESC', color: '#991b1b', accent: '#f87171' },
      { name: 'RNG Academy', short: 'RNGA', color: '#78350f', accent: '#fbbf24' },
      { name: 'IG Young', short: 'IGY', color: '#111827', accent: '#e2e8f0' },
    ],
  },
  LCS: {
    igns: [
      'Kade', 'Jaxon', 'Braxton', 'Caleb', 'Milo', 'Tanner', 'Gavin', 'Cole',
      'Zane', 'Ryder', 'Devon', 'Kieran', 'Chase', 'Hunter', 'Nolan', 'Asher',
      'Declan', 'Bryce', 'Toby', 'Landon', 'Vance', 'Jett', 'Koby', 'Ronan',
      'SniperX', 'Valkyr', 'Cinder', 'Aero', 'Strafe', 'Pulse', 'Kestrel', 'Blaze',
    ],
    countries: ['US', 'CA', 'AU'],
    orgs: [
      { name: 'FlyQuest NACL', short: 'FLYC', color: '#065f46', accent: '#34d399' },
      { name: 'TL Challengers', short: 'TLC', color: '#1e3a8a', accent: '#e2e8f0' },
      { name: 'C9 Academy', short: 'C9A', color: '#0284c7', accent: '#38bdf8' },
      { name: '100T Next', short: '100N', color: '#991b1b', accent: '#e2e8f0' },
      { name: 'Maryville', short: 'MU', color: '#7f1d1d', accent: '#fca5a5' },
      { name: 'Disguised', short: 'DSG', color: '#18181b', accent: '#facc15' },
    ],
  },
};

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export type ScoutGrade = 'S+' | 'S' | 'A+' | 'A' | 'B+' | 'B';

export function getScoutGrade(potential: number): ScoutGrade {
  if (potential >= 94) return 'S+';
  if (potential >= 91) return 'S';
  if (potential >= 88) return 'A+';
  if (potential >= 85) return 'A';
  if (potential >= 82) return 'B+';
  return 'B';
}

export function generateRegionalRegen(params: {
  region: HomeLeague;
  role: Role;
  year: number;
  academyLevel?: number; // 1..3
  usedIgns?: Set<string>;
  minOvr?: number;
  maxOvr?: number;
  orgOverride?: { name: string; short: string; color: string; accent: string };
}): ProPlayer {
  const pool = REGIONAL_NAMES[params.region];
  const academyLv = Math.max(1, Math.min(3, params.academyLevel ?? 1));

  let ign = pick(pool.igns);
  for (let i = 0; i < 30; i++) {
    const candidate = pick(pool.igns);
    if (!params.usedIgns || !params.usedIgns.has(candidate.toLowerCase())) {
      ign = candidate;
      break;
    }
  }
  if (params.usedIgns?.has(ign.toLowerCase())) {
    ign = `${ign}${randInt(2, 99)}`;
  }

  const org = params.orgOverride ?? pick(pool.orgs);
  const country = pick(pool.countries);
  const age = randInt(17, 21);

  const baseMin = params.minOvr ?? (73 + academyLv * 2);
  const baseMax = params.maxOvr ?? (80 + academyLv * 2);
  const rating = Math.min(89, Math.max(35, randInt(baseMin, baseMax)));

  // High-upside potential so well-managed LEC/LCS squads can genuinely rival LCK/LPL!
  // Academy Lv1 can uncover up to 96 POT, Lv2 up to 97 POT, and maxed Lv3 up to 99 POT!
  const potFloor = Math.min(92, Math.max(72, rating + 14 + academyLv * 2));
  const potCeil = academyLv === 1 ? 96 : academyLv === 2 ? 97 : 99;
  const generationalChance = academyLv === 1 ? 0.16 : academyLv === 2 ? 0.24 : 0.34;
  const rawPot =
    Math.random() < generationalChance
      ? randInt(92, potCeil)
      : randInt(potFloor, potCeil);
  const potential = Math.max(rating + 8, Math.min(99, rawPot));

  const uid = Math.random().toString(36).slice(2, 7);
  return {
    id: `regen-${ign.toLowerCase().replace(/[^a-z0-9]/g, '')}-${params.year}-${uid}`,
    ign,
    role: params.role,
    year: params.year,
    teamId: `academy-${org.short.toLowerCase()}-${params.year}`,
    teamName: org.name,
    teamShort: org.short,
    region: params.region as Region,
    rating,
    baseRating: rating,
    dynamicDelta: 0,
    seasonsPlayed: 0,
    isProspect: true,
    isRegen: true,
    age,
    potential,
    scouted: false,
    scoutGrade: getScoutGrade(potential),
    nationality: country,
    trainingFocus: 'MECHANICS',
    trait: assignPlayerTrait({ ign, role: params.role, age, rating, isRegen: true }),
    benchTrait: 'PRODIGY',
    contractYearsLeft: 3,
    annualSalary: getPlayerAnnualSalary(rating),
    primaryColor: org.color,
    accentColor: org.accent,
    accolade: `${params.region} Prospect`,
  };
}

export function generateRegionalRegenRoster(params: {
  region: HomeLeague;
  year: number;
  academyLevel?: number;
  usedIgns?: Set<string>;
  minOvr?: number;
  maxOvr?: number;
  orgOverride?: { name: string; short: string; color: string; accent: string };
}): {
  id: string;
  teamName: string;
  shortName: string;
  year: number;
  region: Region;
  primaryColor: string;
  accentColor: string;
  worldsResult: string;
  players: Record<Role, ProPlayer>;
} {
  const pool = REGIONAL_NAMES[params.region];
  const org = params.orgOverride ?? pick(pool.orgs);
  const used = new Set(params.usedIgns ?? []);
  const players = {} as Record<Role, ProPlayer>;
  for (const role of ROLES) {
    const p = generateRegionalRegen({
      region: params.region,
      role,
      year: params.year,
      academyLevel: params.academyLevel ?? 2,
      usedIgns: used,
      minOvr: params.minOvr ?? 74,
      maxOvr: params.maxOvr ?? 84,
      orgOverride: org,
    });
    used.add(p.ign.toLowerCase());
    players[role] = p;
  }
  const uid = Math.random().toString(36).slice(2, 6);
  return {
    id: `regen-team-${org.short.toLowerCase()}-${params.year}-${uid}`,
    teamName: org.name,
    shortName: org.short,
    year: params.year,
    region: params.region as Region,
    primaryColor: org.color,
    accentColor: org.accent,
    worldsResult: `${params.region} Academy`,
    players,
  };
}
