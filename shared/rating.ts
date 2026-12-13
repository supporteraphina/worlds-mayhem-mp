import { ProPlayer, Role, TeamRatingBreakdown } from './types.js';

export const STARTING_BUDGET_M = 25.0;

export function getPlayerAnnualSalary(rating: number): number {
  if (rating >= 95) return 6.0; // Challenger
  if (rating >= 90) return 4.5; // Grandmaster
  if (rating >= 85) return 3.0; // Master
  if (rating >= 80) return 2.0; // Diamond
  if (rating >= 75) return 1.2; // Emerald
  if (rating >= 65) return 0.8; // Platinum / Gold
  if (rating >= 50) return 0.5; // Academy Rookie (50-64)
  return 0.3; // Amateur Open Rookie (35-49)
}

export function getContractCost(rating: number, years: 1 | 2 | 3): number {
  const annual = getPlayerAnnualSalary(rating);
  const mult = years === 3 ? 2.0 : years === 2 ? 1.5 : 1.0;
  return Math.round(annual * mult * 10) / 10;
}

export interface TeamRatingExtras {
  formBonus?: number;
  formNotes?: string[];
  cohesionBonus?: number;
  cohesionNotes?: string[];
}

export function calculateTeamRating(
  roster: Partial<Record<Role, ProPlayer>>,
  extras?: TeamRatingExtras
): TeamRatingBreakdown {
  const formBonus = Math.min(0.6, Math.max(0, Math.round((extras?.formBonus ?? 0) * 10) / 10));
  const formNotes = formBonus > 0 ? extras?.formNotes ?? ['🔥 In Form (+0.6)'] : [];
  const cohesionBonus = Math.min(
    1.0,
    Math.max(0, Math.round((extras?.cohesionBonus ?? 0) * 10) / 10)
  );
  const cohesionNotes = cohesionBonus > 0 ? extras?.cohesionNotes ?? [] : [];

  const players = Object.values(roster).filter(
    (p): p is ProPlayer => p !== undefined && p !== null
  );

  if (players.length === 0) {
    return {
      baseAvg: 0,
      synergyBonus: 0,
      totalOvr: 0,
      synergyNotes: [],
      formBonus,
      formNotes,
      cohesionBonus,
      cohesionNotes,
    };
  }

  const effectiveRating = (p: ProPlayer): number =>
    Math.min(
      99,
      Math.max(
        35,
        p.rating +
          (p.fatigued ? -2 : 0) +
          (p.slumped ? -2 : 0) +
          (p.freshSubBoost ? 2 : 0)
      )
    );
  const sum = players.reduce((acc, p) => acc + effectiveRating(p), 0);
  const baseAvg = Math.round((sum / players.length) * 10) / 10;

  if (players.length < 2) {
    return {
      baseAvg,
      synergyBonus: 0,
      totalOvr: Math.round((baseAvg + formBonus + cohesionBonus) * 10) / 10,
      synergyNotes: [],
      formBonus,
      formNotes,
      cohesionBonus,
      cohesionNotes,
    };
  }

  let rawSynergy = 0;
  const synergyNotes: string[] = [];

  // 1. Same exact teamId (same org + year)
  const byTeamId = new Map<string, ProPlayer[]>();
  for (const p of players) {
    const group = byTeamId.get(p.teamId) ?? [];
    group.push(p);
    byTeamId.set(p.teamId, group);
  }

  for (const group of byTeamId.values()) {
    if (group.length >= 2) {
      const bonus = group.length === 2 ? 0.5 : 0.9;
      rawSynergy += bonus;
      const sample = group[0];
      const label = group.length === 2 ? 'Duo' : 'Core';
      synergyNotes.push(
        `${group.length}x ${sample.teamShort} ${sample.year} ${label} (+${bonus.toFixed(1)})`
      );
    }
  }

  // 2. Same teamShort across different years
  const byTeamShort = new Map<string, ProPlayer[]>();
  for (const p of players) {
    const group = byTeamShort.get(p.teamShort) ?? [];
    group.push(p);
    byTeamShort.set(p.teamShort, group);
  }

  for (const [teamShort, group] of byTeamShort.entries()) {
    if (group.length >= 2) {
      const uniqueYears = new Set(group.map((p) => p.year));
      if (uniqueYears.size >= 2) {
        rawSynergy += 0.3;
        synergyNotes.push(`${group.length}x ${teamShort} Legacy (+0.3)`);
      }
    }
  }

  // 3. Same region synergy (3+ = +0.2, all 5 = +0.4)
  const byRegion = new Map<string, number>();
  for (const p of players) {
    byRegion.set(p.region, (byRegion.get(p.region) ?? 0) + 1);
  }

  for (const [region, count] of byRegion.entries()) {
    if (count >= 5) {
      rawSynergy += 0.4;
      synergyNotes.push(`5x ${region} Full Roster (+0.4)`);
    } else if (count >= 3) {
      rawSynergy += 0.2;
      synergyNotes.push(`${count}x ${region} Synergy (+0.2)`);
    }
  }

  const synergyBonus = Math.min(1.2, Math.round(rawSynergy * 10) / 10);
  const totalOvr = Math.min(
    99.0,
    Math.round((baseAvg + synergyBonus + formBonus + cohesionBonus) * 10) / 10
  );

  return {
    baseAvg,
    synergyBonus,
    totalOvr,
    synergyNotes,
    formBonus,
    formNotes,
    cohesionBonus,
    cohesionNotes,
  };
}

export function calculateSingleGameWinProb(
  ovrA: number,
  ovrB: number,
  bestOf: 1 | 3 | 5 = 1
): number {
  // Bo1 keeps real upset potential; Bo5 scales naturally through 5-game adaptation
  const divisor = bestOf === 5 ? 10.0 : bestOf === 3 ? 11.5 : 13.5;
  const minP = bestOf === 5 ? 0.03 : bestOf === 3 ? 0.04 : 0.06;
  const raw = 1 / (1 + Math.pow(10, -(ovrA - ovrB) / divisor));
  return Math.max(minP, Math.min(1 - minP, raw));
}

export function calculateSeriesWinProb(
  ovrA: number,
  ovrB: number,
  bestOf: 1 | 3 | 5 = 1
): number {
  const p = calculateSingleGameWinProb(ovrA, ovrB, bestOf);
  if (bestOf === 1) return p;
  if (bestOf === 3) {
    return p * p * (3 - 2 * p);
  }
  // Best of 5: P(3-0) + P(3-1) + P(3-2)
  const q = 1 - p;
  return p * p * p * (1 + 3 * q + 6 * q * q);
}

export function getRatingTier(rating: number): {
  label: string;
  color: string;
  bg: string;
  border: string;
} {
  if (rating >= 95) {
    return {
      label: 'Challenger',
      color: '#facc15',
      bg: 'rgba(250, 204, 21, 0.14)',
      border: 'rgba(250, 204, 21, 0.45)',
    };
  }
  if (rating >= 90) {
    return {
      label: 'Grandmaster',
      color: '#f87171',
      bg: 'rgba(248, 113, 113, 0.14)',
      border: 'rgba(248, 113, 113, 0.45)',
    };
  }
  if (rating >= 85) {
    return {
      label: 'Master',
      color: '#c084fc',
      bg: 'rgba(192, 132, 252, 0.14)',
      border: 'rgba(192, 132, 252, 0.45)',
    };
  }
  if (rating >= 80) {
    return {
      label: 'Diamond',
      color: '#38bdf8',
      bg: 'rgba(56, 189, 248, 0.14)',
      border: 'rgba(56, 189, 248, 0.45)',
    };
  }
  if (rating >= 75) {
    return {
      label: 'Emerald',
      color: '#34d399',
      bg: 'rgba(52, 211, 153, 0.14)',
      border: 'rgba(52, 211, 153, 0.45)',
    };
  }
  return {
    label: 'Platinum',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.14)',
    border: 'rgba(148, 163, 184, 0.40)',
  };
}
