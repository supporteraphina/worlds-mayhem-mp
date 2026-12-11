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

export const MINOR_REGION_ORGS: LeagueOrgTemplate[] = [
  { name: 'PSG Talon', tag: 'PSG', region: 'PCS', logo: { icon: 'raven', primaryColor: '#1e3a8a', accentColor: '#f43f5e' } },
  { name: 'CTBC Flying Oyster', tag: 'CFO', region: 'PCS', logo: { icon: 'trident', primaryColor: '#0f766e', accentColor: '#2dd4bf' } },
  { name: 'Fukuoka SHG', tag: 'SHG', region: 'PCS', logo: { icon: 'phoenix', primaryColor: '#7c2d12', accentColor: '#fb923c' } },
  { name: 'GAM Esports', tag: 'GAM', region: 'VCS', logo: { icon: 'dragon', primaryColor: '#18181b', accentColor: '#facc15' } },
  { name: 'Vikings Esports', tag: 'VKE', region: 'VCS', logo: { icon: 'titan', primaryColor: '#1e293b', accentColor: '#38bdf8' } },
  { name: 'paiN Gaming', tag: 'PNG', region: 'WILDCARD', logo: { icon: 'skull', primaryColor: '#7f1d1d', accentColor: '#e2e8f0' } },
  { name: 'LOUD', tag: 'LLL', region: 'WILDCARD', logo: { icon: 'lightning', primaryColor: '#14532d', accentColor: '#4ade80' } },
];
