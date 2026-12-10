import { ProPlayer, Role, TeamRatingBreakdown } from './types.js';

export function calculateTeamRating(
  roster: Partial<Record<Role, ProPlayer>>
): TeamRatingBreakdown {
  const players = Object.values(roster).filter(
    (p): p is ProPlayer => p !== undefined && p !== null
  );

  if (players.length === 0) {
    return {
      baseAvg: 0,
      synergyBonus: 0,
      totalOvr: 0,
      synergyNotes: [],
    };
  }

  const sum = players.reduce((acc, p) => acc + p.rating, 0);
  const baseAvg = Math.round((sum / players.length) * 10) / 10;

  if (players.length < 2) {
    return {
      baseAvg,
      synergyBonus: 0,
      totalOvr: baseAvg,
      synergyNotes: [],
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
      const bonus = group.length === 2 ? 1.2 : 2.0;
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
        rawSynergy += 0.6;
        synergyNotes.push(`${group.length}x ${teamShort} Legacy (+0.6)`);
      }
    }
  }

  // 3. Same region synergy (3+ = +0.5, all 5 = +1.0)
  const byRegion = new Map<string, number>();
  for (const p of players) {
    byRegion.set(p.region, (byRegion.get(p.region) ?? 0) + 1);
  }

  for (const [region, count] of byRegion.entries()) {
    if (count >= 5) {
      rawSynergy += 1.0;
      synergyNotes.push(`5x ${region} Full Roster (+1.0)`);
    } else if (count >= 3) {
      rawSynergy += 0.5;
      synergyNotes.push(`${count}x ${region} Synergy (+0.5)`);
    }
  }

  const synergyBonus = Math.min(3.0, Math.round(rawSynergy * 10) / 10);
  const totalOvr = Math.round((baseAvg + synergyBonus) * 10) / 10;

  return {
    baseAvg,
    synergyBonus,
    totalOvr,
    synergyNotes,
  };
}

export function calculateSingleGameWinProb(ovrA: number, ovrB: number): number {
  const raw = 1 / (1 + Math.pow(10, -(ovrA - ovrB) / 9.5));
  return Math.max(0.03, Math.min(0.97, raw));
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
