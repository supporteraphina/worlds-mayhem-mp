import { CoachPerkId, HeadCoach, PatchMeta, Role, SponsorContract } from './types.js';

export const LEGENDARY_COACHES: HeadCoach[] = [
  {
    id: 'coach-kkoma',
    name: 'kkOma',
    region: 'LCK',
    cost: 3.5,
    perkId: 'GAME5_CLUTCH',
    perkLabel: '+0.8 OVR in Bo5s · Korea Bootcamp 40% off ($1.5M)',
    accentColor: '#f87171',
  },
  {
    id: 'coach-homme',
    name: 'Homme',
    region: 'LPL',
    cost: 3.0,
    perkId: 'SYNERGY_MASTER',
    perkLabel: '+0.5 Synergy OVR · Macro Lab gives +0.6 Cohesion',
    accentColor: '#fbbf24',
  },
  {
    id: 'coach-grabbz',
    name: 'GrabbZ',
    region: 'LEC',
    cost: 2.5,
    perkId: 'CONTRACT_NEGOTIATOR',
    perkLabel: '15% cheaper 2Y/3Y Contracts & 20% off Facilities',
    accentColor: '#ef4444',
  },
  {
    id: 'coach-dylan',
    name: 'Dylan Falco',
    region: 'LEC',
    cost: 2.5,
    perkId: 'META_ADAPTATION',
    perkLabel: '2x Patch Meta Bonus · Training never causes Fatigue',
    accentColor: '#38bdf8',
  },
  {
    id: 'coach-reapered',
    name: 'Reapered',
    region: 'LCS',
    cost: 2.0,
    perkId: 'PROSPECT_DEV',
    perkLabel: 'Young Stars (≤22y) & Prospects +1 extra Training & yearly OVR',
    accentColor: '#60a5fa',
  },
  {
    id: 'coach-daeny',
    name: 'Daeny',
    region: 'LCK',
    cost: 3.0,
    perkId: 'PLAYOFF_PREP',
    perkLabel: '+0.5 OVR in Playoffs · Academy Signings 40% off ($0.7M)',
    accentColor: '#38bdf8',
  },
  {
    id: 'coach-tabe',
    name: 'Tabe',
    region: 'LPL',
    cost: 2.5,
    perkId: 'EXTRA_REROLL',
    perkLabel: '+1 Extra Reroll & +2 Scout Reports in Drafts & Offseasons',
    accentColor: '#f472b6',
  },
  {
    id: 'coach-cvmax',
    name: 'cvMax',
    region: 'LCK',
    cost: 2.0,
    perkId: 'UNDERDOG_SPIRIT',
    perkLabel: '+0.7 OVR vs higher-OVR rivals · Mechanics Grind boosts +1 extra',
    accentColor: '#c084fc',
  },
  {
    id: 'coach-kim',
    name: 'Kim',
    region: 'LCK',
    cost: 3.0,
    perkId: 'WIN_BONUS',
    perkLabel: '+$0.3M per match win · +$1.0M bonus selling developed players',
    accentColor: '#facc15',
  },
  {
    id: 'coach-edgar',
    name: 'Edgar',
    region: 'LCK',
    cost: 2.5,
    perkId: 'COHESION_BOOST',
    perkLabel: '+0.4 Permanent Cohesion · Recovery gives +1 OVR to lowest starter',
    accentColor: '#34d399',
  },
];

export const PATCH_METAS: PatchMeta[] = [
  {
    id: 'bot-carry',
    patch: 'Patch 14.18',
    name: 'Bot Carry / Ardent Meta',
    featuredRoles: ['ADC', 'SUP'] as Role[],
    description: 'Hypercarry ADCs & enchanters dictate late-game teamfights (+0.4 role weight for Bot & Support).',
  },
  {
    id: 'mid-jgl',
    patch: 'Patch 14.21',
    name: 'Mid-Jungle Skirmish Meta',
    featuredRoles: ['MID', 'JGL'] as Role[],
    description: 'Early river skirmishes & roaming mids snowball the map (+0.4 role weight for Mid & Jungle).',
  },
  {
    id: 'carry-top',
    patch: 'Patch 15.04',
    name: 'Carry Top / Split-Push Meta',
    featuredRoles: ['TOP', 'JGL'] as Role[],
    description: 'Side-lane bruisers & topside dives dominate Rift Herald (+0.4 role weight for Top & Jungle).',
  },
  {
    id: 'teamfight',
    patch: 'Patch 15.11',
    name: 'Scaling Teamfight Meta',
    featuredRoles: ['MID', 'ADC'] as Role[],
    description: 'Front-to-back Baron & Elder teamfights decide every series (+0.4 role weight for Mid & Bot).',
  },
  {
    id: 'roam-playmaker',
    patch: 'Patch 15.16',
    name: 'Playmaker Roam Meta',
    featuredRoles: ['SUP', 'TOP'] as Role[],
    description: 'Creative support roams & TP flanks crack open sidelanes (+0.4 role weight for Support & Top).',
  },
];

export const SPONSOR_TEMPLATES: Array<Omit<SponsorContract, 'status'>> = [
  {
    id: 'sponsor-safe',
    tier: 'SAFE',
    name: 'Red Bull Esports',
    goalLabel: 'Complete the season (Guaranteed)',
    payoutM: 3.0,
    description: 'Safe guaranteed funding paid out right after Spring Split.',
  },
  {
    id: 'sponsor-contender',
    tier: 'CONTENDER',
    name: 'Mercedes-Benz Pro',
    goalLabel: 'Qualify for MSI or Worlds Knockouts',
    payoutM: 6.0,
    description: 'High-value contender deal. Pays $6.0M if you reach MSI or Worlds Top 8.',
  },
  {
    id: 'sponsor-dynasty',
    tier: 'DYNASTY',
    name: 'Mastercard Championship',
    goalLabel: 'Win Worlds Championship',
    payoutM: 10.0,
    description: 'All-or-nothing dynasty contract. Pays a massive $10.0M only if you lift the Summoner\'s Cup.',
  },
];

export function getCoachById(id: string | null | undefined): HeadCoach | null {
  if (!id) return null;
  return LEGENDARY_COACHES.find((c) => c.id === id) ?? null;
}

export function hasCoachPerk(coach: HeadCoach | null | undefined, perk: CoachPerkId): boolean {
  return Boolean(coach && coach.perkId === perk);
}
