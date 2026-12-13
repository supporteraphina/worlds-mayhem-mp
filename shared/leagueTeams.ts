import { HomeLeague, Region, TeamLogo } from './types.js';

export interface LeagueOrgTemplate {
  name: string;
  tag: string;
  region: Region;
  logo: TeamLogo;
}

export const REGIONAL_ORGS: Record<HomeLeague, LeagueOrgTemplate[]> = {
  LEC: [
    { name: 'G2 Esports', tag: 'G2', region: 'LEC', logo: { icon: 'blade', primaryColor: '#1f2937', accentColor: '#ef4444' } },
    { name: 'Fnatic', tag: 'FNC', region: 'LEC', logo: { icon: 'phoenix', primaryColor: '#c2410c', accentColor: '#fb923c' } },
    { name: 'Karmine Corp', tag: 'KC', region: 'LEC', logo: { icon: 'shield', primaryColor: '#1e3a8a', accentColor: '#38bdf8' } },
    { name: 'Movistar KOI', tag: 'MKOI', region: 'LEC', logo: { icon: 'dragon', primaryColor: '#581c87', accentColor: '#c084fc' } },
    { name: 'Team Vitality', tag: 'VIT', region: 'LEC', logo: { icon: 'lightning', primaryColor: '#18181b', accentColor: '#facc15' } },
    { name: 'Team BDS', tag: 'BDS', region: 'LEC', logo: { icon: 'titan', primaryColor: '#9d174d', accentColor: '#f472b6' } },
    { name: 'SK Gaming', tag: 'SK', region: 'LEC', logo: { icon: 'crown', primaryColor: '#0f172a', accentColor: '#e2e8f0' } },
    { name: 'GIANTX', tag: 'GX', region: 'LEC', logo: { icon: 'wolf', primaryColor: '#0c4a6e', accentColor: '#38bdf8' } },
    { name: 'Team Heretics', tag: 'TH', region: 'LEC', logo: { icon: 'star', primaryColor: '#18181b', accentColor: '#facc15' } },
    { name: 'Rogue', tag: 'RGE', region: 'LEC', logo: { icon: 'viper', primaryColor: '#1e3a8a', accentColor: '#60a5fa' } },
  ],
  LCK: [
    { name: 'T1', tag: 'T1', region: 'LCK', logo: { icon: 'phoenix', primaryColor: '#991b1b', accentColor: '#f87171' } },
    { name: 'Gen.G', tag: 'GEN', region: 'LCK', logo: { icon: 'lion', primaryColor: '#18181b', accentColor: '#facc15' } },
    { name: 'Hanwha Life', tag: 'HLE', region: 'LCK', logo: { icon: 'star', primaryColor: '#c2410c', accentColor: '#fb923c' } },
    { name: 'Dplus KIA', tag: 'DK', region: 'LCK', logo: { icon: 'shield', primaryColor: '#0e7490', accentColor: '#38bdf8' } },
    { name: 'KT Rolster', tag: 'KT', region: 'LCK', logo: { icon: 'blade', primaryColor: '#991b1b', accentColor: '#e2e8f0' } },
    { name: 'DRX', tag: 'DRX', region: 'LCK', logo: { icon: 'dragon', primaryColor: '#1d4ed8', accentColor: '#60a5fa' } },
    { name: 'Kwangdong Freecs', tag: 'KDF', region: 'LCK', logo: { icon: 'lightning', primaryColor: '#1e3a8a', accentColor: '#fb923c' } },
    { name: 'Nongshim RedForce', tag: 'NS', region: 'LCK', logo: { icon: 'titan', primaryColor: '#7f1d1d', accentColor: '#fca5a5' } },
    { name: 'BNK FEARX', tag: 'FOX', region: 'LCK', logo: { icon: 'fox', primaryColor: '#78350f', accentColor: '#fbbf24' } },
    { name: 'OKSavingsBank BRION', tag: 'BRO', region: 'LCK', logo: { icon: 'bear', primaryColor: '#14532d', accentColor: '#4ade80' } },
  ],
  LPL: [
    { name: 'Bilibili Gaming', tag: 'BLG', region: 'LPL', logo: { icon: 'lightning', primaryColor: '#0284c7', accentColor: '#f472b6' } },
    { name: 'Top Esports', tag: 'TES', region: 'LPL', logo: { icon: 'blade', primaryColor: '#991b1b', accentColor: '#f87171' } },
    { name: 'JD Gaming', tag: 'JDG', region: 'LPL', logo: { icon: 'lion', primaryColor: '#7f1d1d', accentColor: '#e2e8f0' } },
    { name: 'Weibo Gaming', tag: 'WBG', region: 'LPL', logo: { icon: 'crown', primaryColor: '#991b1b', accentColor: '#fbbf24' } },
    { name: 'EDward Gaming', tag: 'EDG', region: 'LPL', logo: { icon: 'shield', primaryColor: '#18181b', accentColor: '#e2e8f0' } },
    { name: 'Invictus Gaming', tag: 'IG', region: 'LPL', logo: { icon: 'raven', primaryColor: '#111827', accentColor: '#cbd5e1' } },
    { name: 'LNG Esports', tag: 'LNG', region: 'LPL', logo: { icon: 'dragon', primaryColor: '#0369a1', accentColor: '#38bdf8' } },
    { name: "Anyone's Legend", tag: 'AL', region: 'LPL', logo: { icon: 'fox', primaryColor: '#991b1b', accentColor: '#facc15' } },
    { name: 'FunPlus Phoenix', tag: 'FPX', region: 'LPL', logo: { icon: 'phoenix', primaryColor: '#7f1d1d', accentColor: '#fb923c' } },
    { name: 'Ninjas in Pyjamas', tag: 'NIP', region: 'LPL', logo: { icon: 'blade', primaryColor: '#18181b', accentColor: '#a3e635' } },
  ],
  LCS: [
    { name: 'FlyQuest', tag: 'FLY', region: 'LCS', logo: { icon: 'star', primaryColor: '#065f46', accentColor: '#34d399' } },
    { name: 'Team Liquid', tag: 'TL', region: 'LCS', logo: { icon: 'trident', primaryColor: '#1e3a8a', accentColor: '#e2e8f0' } },
    { name: 'Cloud9', tag: 'C9', region: 'LCS', logo: { icon: 'lightning', primaryColor: '#0284c7', accentColor: '#7dd3fc' } },
    { name: '100 Thieves', tag: '100T', region: 'LCS', logo: { icon: 'skull', primaryColor: '#991b1b', accentColor: '#e2e8f0' } },
    { name: 'Dignitas', tag: 'DIG', region: 'LCS', logo: { icon: 'raven', primaryColor: '#18181b', accentColor: '#facc15' } },
    { name: 'Shopify Rebellion', tag: 'SR', region: 'LCS', logo: { icon: 'wolf', primaryColor: '#064e3b', accentColor: '#34d399' } },
    { name: 'NRG', tag: 'NRG', region: 'LCS', logo: { icon: 'titan', primaryColor: '#111827', accentColor: '#f43f5e' } },
    { name: 'Immortals', tag: 'IMT', region: 'LCS', logo: { icon: 'shield', primaryColor: '#0f766e', accentColor: '#5eead4' } },
    { name: 'Disguised', tag: 'DSG', region: 'LCS', logo: { icon: 'skull', primaryColor: '#18181b', accentColor: '#facc15' } },
    { name: 'Evil Geniuses', tag: 'EG', region: 'LCS', logo: { icon: 'dragon', primaryColor: '#0f172a', accentColor: '#38bdf8' } },
  ],
};

export const ACADEMY_LEAGUE_NAMES: Record<HomeLeague, string> = {
  LEC: 'LEC Academy (ERL)',
  LCK: 'LCK Challengers',
  LPL: 'LPL LDL',
  LCS: 'LCS NACL',
};

export const ACADEMY_ORGS: Record<HomeLeague, LeagueOrgTemplate[]> = {
  LEC: [
    { name: 'Karmine Corp Blue', tag: 'KCB', region: 'LEC', logo: { icon: 'shield', primaryColor: '#1e3a8a', accentColor: '#38bdf8' } },
    { name: 'BDS Academy', tag: 'BDSA', region: 'LEC', logo: { icon: 'titan', primaryColor: '#9d174d', accentColor: '#f472b6' } },
    { name: 'Los Ratones', tag: 'LR', region: 'LEC', logo: { icon: 'fox', primaryColor: '#1e293b', accentColor: '#38bdf8' } },
    { name: 'Eintracht Spandau', tag: 'EINS', region: 'LEC', logo: { icon: 'blade', primaryColor: '#991b1b', accentColor: '#f87171' } },
    { name: 'Vitality.Bee', tag: 'VITB', region: 'LEC', logo: { icon: 'lightning', primaryColor: '#18181b', accentColor: '#fbbf24' } },
    { name: 'Heretics Academy', tag: 'THA', region: 'LEC', logo: { icon: 'star', primaryColor: '#18181b', accentColor: '#facc15' } },
    { name: 'SK Prime', tag: 'SKP', region: 'LEC', logo: { icon: 'crown', primaryColor: '#0f172a', accentColor: '#e2e8f0' } },
    { name: 'Movistar Academy', tag: 'MKIA', region: 'LEC', logo: { icon: 'dragon', primaryColor: '#581c87', accentColor: '#c084fc' } },
    { name: 'Gentle Mates', tag: 'M8', region: 'LEC', logo: { icon: 'phoenix', primaryColor: '#111827', accentColor: '#34d399' } },
    { name: 'BIG Berlin', tag: 'BIG', region: 'LEC', logo: { icon: 'bear', primaryColor: '#7f1d1d', accentColor: '#fca5a5' } },
  ],
  LCK: [
    { name: 'T1 Esports Academy', tag: 'T1A', region: 'LCK', logo: { icon: 'phoenix', primaryColor: '#991b1b', accentColor: '#f87171' } },
    { name: 'Gen.G Global Academy', tag: 'GGA', region: 'LCK', logo: { icon: 'lion', primaryColor: '#18181b', accentColor: '#facc15' } },
    { name: 'KT Challengers', tag: 'KTC', region: 'LCK', logo: { icon: 'blade', primaryColor: '#7f1d1d', accentColor: '#e2e8f0' } },
    { name: 'DK Challengers', tag: 'DKC', region: 'LCK', logo: { icon: 'shield', primaryColor: '#0e7490', accentColor: '#38bdf8' } },
    { name: 'HLE Challengers', tag: 'HLEC', region: 'LCK', logo: { icon: 'star', primaryColor: '#c2410c', accentColor: '#fb923c' } },
    { name: 'DRX Challengers', tag: 'DRXC', region: 'LCK', logo: { icon: 'dragon', primaryColor: '#1d4ed8', accentColor: '#60a5fa' } },
    { name: 'KDF Challengers', tag: 'KDFC', region: 'LCK', logo: { icon: 'lightning', primaryColor: '#1e3a8a', accentColor: '#fb923c' } },
    { name: 'NS Esports Academy', tag: 'NSA', region: 'LCK', logo: { icon: 'titan', primaryColor: '#7f1d1d', accentColor: '#fca5a5' } },
    { name: 'FEARX Youth', tag: 'FOXY', region: 'LCK', logo: { icon: 'fox', primaryColor: '#78350f', accentColor: '#fbbf24' } },
    { name: 'BRION Challengers', tag: 'BROC', region: 'LCK', logo: { icon: 'bear', primaryColor: '#14532d', accentColor: '#4ade80' } },
  ],
  LPL: [
    { name: 'BLG Junior', tag: 'BLGJ', region: 'LPL', logo: { icon: 'lightning', primaryColor: '#0284c7', accentColor: '#f472b6' } },
    { name: 'EDG Youth Team', tag: 'EDGY', region: 'LPL', logo: { icon: 'shield', primaryColor: '#18181b', accentColor: '#cbd5e1' } },
    { name: 'JDG Joy', tag: 'JDGJ', region: 'LPL', logo: { icon: 'lion', primaryColor: '#7f1d1d', accentColor: '#e2e8f0' } },
    { name: 'TES Challenger', tag: 'TESC', region: 'LPL', logo: { icon: 'blade', primaryColor: '#991b1b', accentColor: '#f87171' } },
    { name: 'WBG Youth', tag: 'WBGY', region: 'LPL', logo: { icon: 'crown', primaryColor: '#991b1b', accentColor: '#fbbf24' } },
    { name: 'IG Young', tag: 'IGY', region: 'LPL', logo: { icon: 'raven', primaryColor: '#111827', accentColor: '#cbd5e1' } },
    { name: 'LNG Academy', tag: 'LNGA', region: 'LPL', logo: { icon: 'dragon', primaryColor: '#0369a1', accentColor: '#38bdf8' } },
    { name: 'FPX Blaze', tag: 'FPB', region: 'LPL', logo: { icon: 'phoenix', primaryColor: '#7f1d1d', accentColor: '#fb923c' } },
    { name: 'AL.Y', tag: 'ALY', region: 'LPL', logo: { icon: 'fox', primaryColor: '#991b1b', accentColor: '#facc15' } },
    { name: 'MAX E-Sports', tag: 'MAX', region: 'LPL', logo: { icon: 'titan', primaryColor: '#1e3a8a', accentColor: '#60a5fa' } },
  ],
  LCS: [
    { name: 'FlyQuest NACL', tag: 'FLYC', region: 'LCS', logo: { icon: 'star', primaryColor: '#065f46', accentColor: '#34d399' } },
    { name: 'TL Challengers', tag: 'TLC', region: 'LCS', logo: { icon: 'trident', primaryColor: '#1e3a8a', accentColor: '#e2e8f0' } },
    { name: 'C9 Academy', tag: 'C9A', region: 'LCS', logo: { icon: 'lightning', primaryColor: '#0284c7', accentColor: '#7dd3fc' } },
    { name: '100T Next', tag: '100N', region: 'LCS', logo: { icon: 'skull', primaryColor: '#991b1b', accentColor: '#e2e8f0' } },
    { name: 'Maryville Esports', tag: 'MU', region: 'LCS', logo: { icon: 'crown', primaryColor: '#7f1d1d', accentColor: '#fca5a5' } },
    { name: 'FearX NA', tag: 'FXNA', region: 'LCS', logo: { icon: 'fox', primaryColor: '#78350f', accentColor: '#fbbf24' } },
    { name: 'Supernova', tag: 'SNV', region: 'LCS', logo: { icon: 'phoenix', primaryColor: '#581c87', accentColor: '#c084fc' } },
    { name: 'Cincinnati Fear', tag: 'FEAR', region: 'LCS', logo: { icon: 'blade', primaryColor: '#18181b', accentColor: '#ef4444' } },
    { name: 'Wildcard Gaming', tag: 'WC', region: 'LCS', logo: { icon: 'raven', primaryColor: '#0f172a', accentColor: '#38bdf8' } },
    { name: 'Winthrop', tag: 'WU', region: 'LCS', logo: { icon: 'shield', primaryColor: '#78350f', accentColor: '#facc15' } },
  ],
};

export const AMATEUR_LEAGUE_NAMES: Record<HomeLeague, string> = {
  LEC: 'EU Open Circuit (Amateur)',
  LCK: 'LCK AS Open (Amateur)',
  LPL: 'LPL City Circuit (Amateur)',
  LCS: 'NA Amateur Circuit (NAA)',
};

export const AMATEUR_ORGS: Record<HomeLeague, LeagueOrgTemplate[]> = {
  LEC: [
    { name: 'Nordic Vikings', tag: 'NVK', region: 'LEC', logo: { icon: 'blade', primaryColor: '#0f172a', accentColor: '#38bdf8' } },
    { name: 'Balkan Wolves', tag: 'BKW', region: 'LEC', logo: { icon: 'wolf', primaryColor: '#7f1d1d', accentColor: '#fbbf24' } },
    { name: 'Iberia Five', tag: 'IBF', region: 'LEC', logo: { icon: 'phoenix', primaryColor: '#9a3412', accentColor: '#fb923c' } },
    { name: 'Alpine Gaming', tag: 'ALP', region: 'LEC', logo: { icon: 'shield', primaryColor: '#1e3a8a', accentColor: '#e2e8f0' } },
    { name: 'Rheinland Crew', tag: 'RHC', region: 'LEC', logo: { icon: 'titan', primaryColor: '#18181b', accentColor: '#facc15' } },
    { name: 'Baltic Storm', tag: 'BLS', region: 'LEC', logo: { icon: 'lightning', primaryColor: '#0e7490', accentColor: '#67e8f9' } },
    { name: 'Celtic Sparks', tag: 'CSP', region: 'LEC', logo: { icon: 'star', primaryColor: '#14532d', accentColor: '#4ade80' } },
    { name: 'Adriatic Five', tag: 'ADR', region: 'LEC', logo: { icon: 'trident', primaryColor: '#1e3a8a', accentColor: '#60a5fa' } },
    { name: 'Benelux Rising', tag: 'BNX', region: 'LEC', logo: { icon: 'lion', primaryColor: '#c2410c', accentColor: '#fde047' } },
    { name: 'Danube United', tag: 'DNU', region: 'LEC', logo: { icon: 'crown', primaryColor: '#581c87', accentColor: '#c084fc' } },
  ],
  LCK: [
    { name: 'Seoul PC Bang Five', tag: 'SPB', region: 'LCK', logo: { icon: 'lightning', primaryColor: '#1e293b', accentColor: '#38bdf8' } },
    { name: 'Busan Harbor', tag: 'BSH', region: 'LCK', logo: { icon: 'trident', primaryColor: '#0e7490', accentColor: '#67e8f9' } },
    { name: 'Incheon Wings', tag: 'ICW', region: 'LCK', logo: { icon: 'phoenix', primaryColor: '#991b1b', accentColor: '#fca5a5' } },
    { name: 'Daegu Tigers', tag: 'DGT', region: 'LCK', logo: { icon: 'lion', primaryColor: '#78350f', accentColor: '#facc15' } },
    { name: 'Gwangju Sparks', tag: 'GJS', region: 'LCK', logo: { icon: 'star', primaryColor: '#581c87', accentColor: '#c084fc' } },
    { name: 'Daejeon Lab', tag: 'DJL', region: 'LCK', logo: { icon: 'shield', primaryColor: '#1e3a8a', accentColor: '#93c5fd' } },
    { name: 'Suwon Knights', tag: 'SWK', region: 'LCK', logo: { icon: 'blade', primaryColor: '#14532d', accentColor: '#4ade80' } },
    { name: 'Jeju Wave', tag: 'JJW', region: 'LCK', logo: { icon: 'fox', primaryColor: '#c2410c', accentColor: '#fdba74' } },
    { name: 'Ulsan Iron', tag: 'ULI', region: 'LCK', logo: { icon: 'titan', primaryColor: '#334155', accentColor: '#e2e8f0' } },
    { name: 'Gangnam Five', tag: 'GNF', region: 'LCK', logo: { icon: 'crown', primaryColor: '#18181b', accentColor: '#facc15' } },
  ],
  LPL: [
    { name: 'Shanghai NetCafe', tag: 'SHN', region: 'LPL', logo: { icon: 'dragon', primaryColor: '#991b1b', accentColor: '#facc15' } },
    { name: 'Chengdu Pandas', tag: 'CDP', region: 'LPL', logo: { icon: 'bear', primaryColor: '#18181b', accentColor: '#4ade80' } },
    { name: 'Shenzhen Pulse', tag: 'SZP', region: 'LPL', logo: { icon: 'lightning', primaryColor: '#0284c7', accentColor: '#38bdf8' } },
    { name: 'Hangzhou Lotus', tag: 'HZL', region: 'LPL', logo: { icon: 'star', primaryColor: '#831843', accentColor: '#f472b6' } },
    { name: 'Wuhan Storm', tag: 'WHS', region: 'LPL', logo: { icon: 'phoenix', primaryColor: '#7f1d1d', accentColor: '#fb923c' } },
    { name: 'Nanjing Blades', tag: 'NJB', region: 'LPL', logo: { icon: 'blade', primaryColor: '#1e3a8a', accentColor: '#e2e8f0' } },
    { name: 'Chongqing Fire', tag: 'CQF', region: 'LPL', logo: { icon: 'skull', primaryColor: '#9a3412', accentColor: '#fde047' } },
    { name: 'XiAn Guardians', tag: 'XAG', region: 'LPL', logo: { icon: 'shield', primaryColor: '#78350f', accentColor: '#fbbf24' } },
    { name: 'Guangzhou Vipers', tag: 'GZV', region: 'LPL', logo: { icon: 'viper', primaryColor: '#14532d', accentColor: '#34d399' } },
    { name: 'Suzhou Crown', tag: 'SZC', region: 'LPL', logo: { icon: 'crown', primaryColor: '#581c87', accentColor: '#c084fc' } },
  ],
  LCS: [
    { name: 'SoCal SoloQ', tag: 'SCS', region: 'LCS', logo: { icon: 'star', primaryColor: '#0284c7', accentColor: '#facc15' } },
    { name: 'Midwest Grinders', tag: 'MWG', region: 'LCS', logo: { icon: 'bear', primaryColor: '#7f1d1d', accentColor: '#e2e8f0' } },
    { name: 'Toronto North', tag: 'TOR', region: 'LCS', logo: { icon: 'wolf', primaryColor: '#991b1b', accentColor: '#fca5a5' } },
    { name: 'Texas Outlaws', tag: 'TXO', region: 'LCS', logo: { icon: 'skull', primaryColor: '#78350f', accentColor: '#fb923c' } },
    { name: 'East Coast Five', tag: 'ECF', region: 'LCS', logo: { icon: 'shield', primaryColor: '#1e3a8a', accentColor: '#60a5fa' } },
    { name: 'Seattle Rain', tag: 'SEA', region: 'LCS', logo: { icon: 'trident', primaryColor: '#0f766e', accentColor: '#2dd4bf' } },
    { name: 'Bay Area Stack', tag: 'BAS', region: 'LCS', logo: { icon: 'lightning', primaryColor: '#18181b', accentColor: '#facc15' } },
    { name: 'Chicago Rift', tag: 'CHR', region: 'LCS', logo: { icon: 'blade', primaryColor: '#991b1b', accentColor: '#38bdf8' } },
    { name: 'Boston Breakers', tag: 'BSB', region: 'LCS', logo: { icon: 'lion', primaryColor: '#14532d', accentColor: '#4ade80' } },
    { name: 'Miami Heatwave', tag: 'MHW', region: 'LCS', logo: { icon: 'phoenix', primaryColor: '#831843', accentColor: '#f472b6' } },
  ],
};

export const MINOR_REGION_ORGS: LeagueOrgTemplate[] = [
  { name: 'PSG Talon', tag: 'PSG', region: 'PCS', logo: { icon: 'raven', primaryColor: '#1e3a8a', accentColor: '#f43f5e' } },
  { name: 'CTBC Flying Oyster', tag: 'CFO', region: 'PCS', logo: { icon: 'trident', primaryColor: '#0f766e', accentColor: '#2dd4bf' } },
  { name: 'Fukuoka SHG', tag: 'SHG', region: 'PCS', logo: { icon: 'phoenix', primaryColor: '#7c2d12', accentColor: '#fb923c' } },
  { name: 'GAM Esports', tag: 'GAM', region: 'VCS', logo: { icon: 'dragon', primaryColor: '#18181b', accentColor: '#facc15' } },
  { name: 'Vikings Esports', tag: 'VKE', region: 'VCS', logo: { icon: 'titan', primaryColor: '#1e293b', accentColor: '#38bdf8' } },
  { name: 'paiN Gaming', tag: 'PNG', region: 'WILDCARD', logo: { icon: 'skull', primaryColor: '#7f1d1d', accentColor: '#e2e8f0' } },
  { name: 'LOUD', tag: 'LLL', region: 'WILDCARD', logo: { icon: 'lightning', primaryColor: '#14532d', accentColor: '#4ade80' } },
];
