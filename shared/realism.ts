import { PlayerTraitId, ProPlayer, Region, TeamPlaystyle } from './types.js';

export interface PlayerTraitMeta {
  id: PlayerTraitId;
  label: string;
  shortLabel: string;
  emoji: string;
  color: string;
  bg: string;
  description: string;
}

export const PLAYER_TRAITS: Record<PlayerTraitId, PlayerTraitMeta> = {
  CLUTCH: {
    id: 'CLUTCH',
    label: 'Clutch Gene',
    shortLabel: 'Clutch',
    emoji: '❄️',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.14)',
    description: '+0.8 OVR in Playoffs, Knockouts & Game 5s',
  },
  SCRIM_GOD: {
    id: 'SCRIM_GOD',
    label: 'Scrim God',
    shortLabel: 'Scrim God',
    emoji: '⚡',
    color: '#facc15',
    bg: 'rgba(250, 204, 21, 0.14)',
    description: 'Trains faster (+35% bonus OVR growth chance)',
  },
  SHOTCALLER: {
    id: 'SHOTCALLER',
    label: 'Shotcaller',
    shortLabel: 'IGL',
    emoji: '🎙️',
    color: '#34d399',
    bg: 'rgba(52, 211, 153, 0.14)',
    description: '+0.5 team macro & cohesion edge in matches',
  },
  LANE_BULLY: {
    id: 'LANE_BULLY',
    label: 'Lane Bully',
    shortLabel: 'Lane Bully',
    emoji: '⚔️',
    color: '#fb7185',
    bg: 'rgba(251, 113, 133, 0.14)',
    description: '+0.5 OVR in Bo1 Regular Season & Group games',
  },
  MENTOR: {
    id: 'MENTOR',
    label: 'Veteran Mentor',
    shortLabel: 'Mentor',
    emoji: '🧠',
    color: '#c084fc',
    bg: 'rgba(192, 132, 252, 0.14)',
    description: 'Boosts training growth for teammates age ≤ 20',
  },
  TILT_PRONE: {
    id: 'TILT_PRONE',
    label: 'Volatile',
    shortLabel: 'Volatile',
    emoji: '🔥',
    color: '#fb923c',
    bg: 'rgba(251, 146, 60, 0.14)',
    description: '+0.7 OVR on win streaks, -0.7 OVR on loss streaks',
  },
  IRONMAN: {
    id: 'IRONMAN',
    label: 'Ironman',
    shortLabel: 'Ironman',
    emoji: '🛡️',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.16)',
    description: 'Immune to fatigue penalties all season',
  },
  LATE_BLOOMER: {
    id: 'LATE_BLOOMER',
    label: 'Late Bloomer',
    shortLabel: 'Late Bloom',
    emoji: '🌱',
    color: '#4ade80',
    bg: 'rgba(74, 222, 128, 0.14)',
    description: 'Continues growing toward potential up to age 25',
  },
};

export interface TeamPlaystyleMeta {
  id: TeamPlaystyle;
  label: string;
  shortLabel: string;
  emoji: string;
  color: string;
  beats: TeamPlaystyle;
  losesTo: TeamPlaystyle;
  description: string;
}

export const TEAM_PLAYSTYLES: Record<TeamPlaystyle, TeamPlaystyleMeta> = {
  EARLY_AGGRESSION: {
    id: 'EARLY_AGGRESSION',
    label: 'Early Aggression',
    shortLabel: 'Early Aggro',
    emoji: '⚔️',
    color: '#f87171',
    beats: 'SCALING_TEAMFIGHT',
    losesTo: 'OBJECTIVE_CONTROL',
    description: 'Skirmish & snowball early. Counters Scaling Teamfight (+0.9 OVR).',
  },
  SCALING_TEAMFIGHT: {
    id: 'SCALING_TEAMFIGHT',
    label: 'Scaling Teamfight',
    shortLabel: 'Scaling 5v5',
    emoji: '🛡️',
    color: '#60a5fa',
    beats: 'SPLIT_PUSH',
    losesTo: 'EARLY_AGGRESSION',
    description: 'Play for late-game 5v5s. Counters Split-Push (+0.9 OVR).',
  },
  SPLIT_PUSH: {
    id: 'SPLIT_PUSH',
    label: 'Split-Push 1-3-1',
    shortLabel: 'Split-Push',
    emoji: '🏹',
    color: '#c084fc',
    beats: 'OBJECTIVE_CONTROL',
    losesTo: 'SCALING_TEAMFIGHT',
    description: 'Side-lane map pressure. Counters Objective Control (+0.9 OVR).',
  },
  OBJECTIVE_CONTROL: {
    id: 'OBJECTIVE_CONTROL',
    label: 'Objective Control',
    shortLabel: 'Macro Control',
    emoji: '🐉',
    color: '#34d399',
    beats: 'EARLY_AGGRESSION',
    losesTo: 'SPLIT_PUSH',
    description: 'Vision, Drakes & Baron setups. Counters Early Aggression (+0.9 OVR).',
  },
};

export const ALL_PLAYSTYLES: TeamPlaystyle[] = [
  'EARLY_AGGRESSION',
  'SCALING_TEAMFIGHT',
  'SPLIT_PUSH',
  'OBJECTIVE_CONTROL',
];

export function getTacticalEdge(
  styleA?: TeamPlaystyle | null,
  styleB?: TeamPlaystyle | null
): { edgeA: number; edgeB: number; note?: string } {
  const a = styleA ?? 'OBJECTIVE_CONTROL';
  const b = styleB ?? 'OBJECTIVE_CONTROL';
  if (a === b) return { edgeA: 0, edgeB: 0 };
  const metaA = TEAM_PLAYSTYLES[a];
  const metaB = TEAM_PLAYSTYLES[b];
  if (metaA.beats === b) {
    return {
      edgeA: 0.9,
      edgeB: 0,
      note: `${metaA.emoji} ${metaA.label} countered ${metaB.label} (+0.9 OVR)`,
    };
  }
  if (metaB.beats === a) {
    return {
      edgeA: 0,
      edgeB: 0.9,
      note: `${metaB.emoji} ${metaB.label} countered ${metaA.label} (+0.9 OVR)`,
    };
  }
  return { edgeA: 0, edgeB: 0 };
}

export function getDefaultPlaystyleForRegion(region: Region, seed = 0): TeamPlaystyle {
  const roll = Math.abs(seed) % 10;
  if (region === 'LPL') {
    return roll < 5 ? 'EARLY_AGGRESSION' : roll < 8 ? 'SCALING_TEAMFIGHT' : 'SPLIT_PUSH';
  }
  if (region === 'LCK') {
    return roll < 5 ? 'OBJECTIVE_CONTROL' : roll < 8 ? 'SCALING_TEAMFIGHT' : 'SPLIT_PUSH';
  }
  if (region === 'LEC') {
    return roll < 4 ? 'SPLIT_PUSH' : roll < 7 ? 'EARLY_AGGRESSION' : 'OBJECTIVE_CONTROL';
  }
  return ALL_PLAYSTYLES[Math.abs(seed) % ALL_PLAYSTYLES.length];
}

export function assignPlayerTrait(player: Pick<ProPlayer, 'ign' | 'role' | 'age' | 'rating' | 'isRegen'>): PlayerTraitId {
  // Deterministic hash so historical/real pros keep consistent authentic traits
  let hash = 0;
  for (let i = 0; i < player.ign.length; i++) {
    hash = (hash * 31 + player.ign.charCodeAt(i)) >>> 0;
  }
  const age = player.age ?? 21;

  // Veterans are more likely to be Mentors or Shotcallers
  if (age >= 24 && hash % 4 === 0) return 'MENTOR';
  if ((player.role === 'SUP' || player.role === 'JGL') && hash % 4 === 1) return 'SHOTCALLER';
  if ((player.role === 'TOP' || player.role === 'MID') && hash % 5 === 2) return 'LANE_BULLY';
  if (player.isRegen && hash % 5 === 0) return 'SCRIM_GOD';
  if (player.isRegen && hash % 6 === 3) return 'LATE_BLOOMER';

  const pool: PlayerTraitId[] = [
    'CLUTCH',
    'SCRIM_GOD',
    'SHOTCALLER',
    'LANE_BULLY',
    'TILT_PRONE',
    'IRONMAN',
    'LATE_BLOOMER',
    'MENTOR',
  ];
  return pool[hash % pool.length];
}
