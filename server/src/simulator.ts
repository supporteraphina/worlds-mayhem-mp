import {
  CompetitorTeam,
  MatchSeries,
  NarrativeEvent,
  PatchMeta,
  ProPlayer,
  ROLES,
  Role,
  SimulatedGame,
} from '../../shared/types.js';
import {
  calculateSeriesWinProb,
  calculateSingleGameWinProb,
} from '../../shared/rating.js';
import { hasCoachPerk } from '../../shared/coaches.js';
import { getTacticalEdge } from '../../shared/realism.js';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getRosterList(team: CompetitorTeam): ProPlayer[] {
  return ROLES.map((r) => team.roster[r]).filter(
    (p): p is ProPlayer => p !== undefined && p !== null
  );
}

function getPlayer(team: CompetitorTeam, role: Role): ProPlayer {
  const exact = team.roster[role];
  if (exact) return exact;
  const fallback = getRosterList(team)[0];
  if (fallback) return fallback;
  return {
    id: `${team.id}-${role.toLowerCase()}`,
    ign: `${team.tag} ${role}`,
    role,
    year: 2024,
    teamId: team.id,
    teamName: team.name,
    teamShort: team.tag,
    region: team.region,
    rating: 75,
    primaryColor: team.logo.primaryColor,
    accentColor: team.logo.accentColor,
  };
}

function fmtPlayer(p: ProPlayer): string {
  return `${p.ign} '${String(p.year).slice(-2)} (${p.rating})`;
}

function pickWeightedPlayer(
  players: ProPlayer[],
  highlightBoosts: Map<string, number>
): ProPlayer {
  const weights = players.map((p) => {
    const base = Math.max(1, Math.pow(Math.max(10, p.rating - 55), 2));
    const boost = 1 + (highlightBoosts.get(p.ign) ?? 0) * 0.45;
    return base * boost;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < players.length; i++) {
    r -= weights[i];
    if (r <= 0) return players[i];
  }
  return players[players.length - 1];
}

function buildEarlyEvent(
  minute: number,
  favoredSide: 'A' | 'B',
  favTeam: CompetitorTeam,
  oppTeam: CompetitorTeam
): NarrativeEvent {
  const scenarios: Array<() => { text: string; highlight: string }> = [
    () => {
      const mid = getPlayer(favTeam, 'MID');
      const oppMid = getPlayer(oppTeam, 'MID');
      return {
        text: `${fmtPlayer(mid)} scores a clean solo kill onto ${oppMid.ign} in mid lane to draw First Blood for ${favTeam.tag}.`,
        highlight: mid.ign,
      };
    },
    () => {
      const top = getPlayer(favTeam, 'TOP');
      const oppTop = getPlayer(oppTeam, 'TOP');
      return {
        text: `${fmtPlayer(top)} outplays ${oppTop.ign} on a stacked wave top and claims two early turret plates.`,
        highlight: top.ign,
      };
    },
    () => {
      const jgl = getPlayer(favTeam, 'JGL');
      const bot = getPlayer(favTeam, 'ADC');
      return {
        text: `${fmtPlayer(jgl)} reads the early pathing perfectly, ganking bot to hand ${bot.ign} a double kill and first Drake.`,
        highlight: jgl.ign,
      };
    },
    () => {
      const adc = getPlayer(favTeam, 'ADC');
      const sup = getPlayer(favTeam, 'SUP');
      const oppAdc = getPlayer(oppTeam, 'ADC');
      return {
        text: `${fmtPlayer(sup)} lands a flash engage in the 2v2, letting ${adc.ign} obliterate ${oppAdc.ign} and seize bot priority.`,
        highlight: sup.ign,
      };
    },
    () => {
      const jgl = getPlayer(favTeam, 'JGL');
      const mid = getPlayer(favTeam, 'MID');
      return {
        text: `${fmtPlayer(jgl)} and ${mid.ign} dominate the Voidgrub skirmish, securing a 2-0 trade and early map control.`,
        highlight: jgl.ign,
      };
    },
  ];

  const chosen = pickRandom(scenarios)();
  return {
    minute,
    phase: 'EARLY',
    favoredSide,
    text: chosen.text,
    highlightPlayer: chosen.highlight,
  };
}

function buildMidEvent(
  minute: number,
  favoredSide: 'A' | 'B',
  favTeam: CompetitorTeam,
  oppTeam: CompetitorTeam
): NarrativeEvent {
  const scenarios: Array<() => { text: string; highlight: string }> = [
    () => {
      const jgl = getPlayer(favTeam, 'JGL');
      const oppJgl = getPlayer(oppTeam, 'JGL');
      return {
        text: `Clutch smite! ${fmtPlayer(jgl)} steals the third Drake away from ${oppJgl.ign} and sparks a 3-for-1 fight for ${favTeam.tag}.`,
        highlight: jgl.ign,
      };
    },
    () => {
      const mid = getPlayer(favTeam, 'MID');
      const sup = getPlayer(favTeam, 'SUP');
      return {
        text: `${fmtPlayer(mid)} finds a devastating flank off ${sup.ign}'s vision setup, cracking open mid Tier-2 tower.`,
        highlight: mid.ign,
      };
    },
    () => {
      const top = getPlayer(favTeam, 'TOP');
      const adc = getPlayer(favTeam, 'ADC');
      return {
        text: `Huge Teleport flank by ${fmtPlayer(top)} collapses ${oppTeam.tag}'s backline while ${adc.ign} cleans up three kills.`,
        highlight: top.ign,
      };
    },
    () => {
      const adc = getPlayer(favTeam, 'ADC');
      const sup = getPlayer(favTeam, 'SUP');
      return {
        text: `${fmtPlayer(adc)} kites on a razor's edge with ${sup.ign} peeling at Rift Herald, turning a 4v5 into a 4k gold swing.`,
        highlight: adc.ign,
      };
    },
    () => {
      const sup = getPlayer(favTeam, 'SUP');
      const mid = getPlayer(favTeam, 'MID');
      return {
        text: `${fmtPlayer(sup)} catches ${oppTeam.tag}'s carry out of position in river, allowing ${mid.ign} and ${favTeam.tag} to take an uncontested Baron setup.`,
        highlight: sup.ign,
      };
    },
  ];

  const chosen = pickRandom(scenarios)();
  return {
    minute,
    phase: 'MID',
    favoredSide,
    text: chosen.text,
    highlightPlayer: chosen.highlight,
  };
}

function buildLateEvent(
  minute: number,
  favoredSide: 'A' | 'B',
  favTeam: CompetitorTeam,
  oppTeam: CompetitorTeam
): NarrativeEvent {
  const scenarios: Array<() => { text: string; highlight: string }> = [
    () => {
      const adc = getPlayer(favTeam, 'ADC');
      return {
        text: `MONSTER TEAMFIGHT! ${fmtPlayer(adc)} delivers a quadrakill at Baron pit to ace ${oppTeam.tag} and march straight through mid for the Nexus!`,
        highlight: adc.ign,
      };
    },
    () => {
      const mid = getPlayer(favTeam, 'MID');
      return {
        text: `${fmtPlayer(mid)} pulls off a jaw-dropping Elder Dragon fight carry performance—${oppTeam.tag} collapses as ${favTeam.tag} closes the game!`,
        highlight: mid.ign,
      };
    },
    () => {
      const top = getPlayer(favTeam, 'TOP');
      const jgl = getPlayer(favTeam, 'JGL');
      return {
        text: `${fmtPlayer(top)} obliterates ${oppTeam.tag}'s frontline while ${jgl.ign} locks down Baron; ${favTeam.tag} smashes the Nexus towers cleanly.`,
        highlight: top.ign,
      };
    },
    () => {
      const sup = getPlayer(favTeam, 'SUP');
      const adc = getPlayer(favTeam, 'ADC');
      return {
        text: `Game-winning 4-man engage by ${fmtPlayer(sup)} at Soul point! ${adc.ign} melts ${oppTeam.tag} in seconds to seal the victory.`,
        highlight: sup.ign,
      };
    },
    () => {
      const mid = getPlayer(favTeam, 'MID');
      const top = getPlayer(favTeam, 'TOP');
      return {
        text: `Ice-cold macro from ${favTeam.tag}: ${fmtPlayer(mid)} and ${top.ign} crush the final base defense and shatter ${oppTeam.tag}'s Nexus!`,
        highlight: mid.ign,
      };
    },
  ];

  const chosen = pickRandom(scenarios)();
  return {
    minute,
    phase: 'LATE',
    favoredSide,
    text: chosen.text,
    highlightPlayer: chosen.highlight,
  };
}

function computeMetaEdge(
  team: CompetitorTeam,
  activeMeta?: PatchMeta | null
): number {
  if (!activeMeta || !activeMeta.featuredRoles.length) return 0;
  const featuredRatings = activeMeta.featuredRoles
    .map((r) => team.roster[r]?.rating)
    .filter((v): v is number => typeof v === 'number');
  if (featuredRatings.length === 0) return 0;
  const featuredAvg =
    featuredRatings.reduce((a, b) => a + b, 0) / featuredRatings.length;
  const baseAvg = team.rating.baseAvg || featuredAvg;
  const scale = hasCoachPerk(team.coach, 'META_ADAPTATION') ? 0.24 : 0.12;
  const raw = (featuredAvg - baseAvg) * scale;
  // Extra tactical penalty if team's featured meta roles are weak (< 82 avg)
  const mismatchPenalty = featuredAvg < 82 ? -0.4 : 0;
  return Math.max(-0.9, Math.min(0.8, raw + mismatchPenalty));
}

function computePlayerMatchModifiers(
  team: CompetitorTeam,
  isPlayoffOrKnockout: boolean,
  bestOf: 1 | 3 | 5,
  activeMeta?: PatchMeta | null
): number {
  let mod = 0;
  let hasShotcaller = false;
  const featuredRoles = activeMeta?.featuredRoles ?? [];
  const inForm = (team.formBonus ?? 0) > 0;
  for (const p of getRosterList(team)) {
    if (p.fatigued && p.trait !== 'IRONMAN') {
      mod -= 0.4;
    }
    if (p.slumped) {
      mod -= 0.4;
    }
    if (p.freshSubBoost) {
      mod += 0.4;
    }
    if (p.benchTrait === 'CLUTCH_SUB' && isPlayoffOrKnockout) {
      mod += 0.5;
    }
    if (p.benchTrait === 'META_SPECIALIST' && featuredRoles.includes(p.role)) {
      mod += 0.6;
    }
    // Authentic LoL player personality/playstyle traits
    if (p.trait === 'CLUTCH' && isPlayoffOrKnockout) {
      mod += 0.35;
    }
    if (p.trait === 'SHOTCALLER' && !hasShotcaller) {
      hasShotcaller = true;
      mod += 0.5;
    }
    if (p.trait === 'LANE_BULLY' && bestOf === 1) {
      mod += 0.25;
    }
    if (p.trait === 'TILT_PRONE') {
      mod += inForm ? 0.35 : p.slumped ? -0.35 : 0;
    }
  }
  return Math.round(mod * 100) / 100;
}

export function simulateMatchSeries(
  series: MatchSeries,
  teamA: CompetitorTeam,
  teamB: CompetitorTeam,
  activeMeta?: PatchMeta | null
): MatchSeries {
  const teamAOvr = teamA.rating.totalOvr;
  const teamBOvr = teamB.rating.totalOvr;

  const isPlayoffOrKnockout =
    series.stage === 'SPRING_PLAYOFFS' ||
    series.stage === 'SUMMER_PLAYOFFS' ||
    series.stage === 'MSI' ||
    series.stage === 'WORLDS_KNOCKOUT';

  const metaEdgeA = computeMetaEdge(teamA, activeMeta);
  const metaEdgeB = computeMetaEdge(teamB, activeMeta);

  const playerModA = computePlayerMatchModifiers(
    teamA,
    isPlayoffOrKnockout,
    series.bestOf,
    activeMeta
  );
  const playerModB = computePlayerMatchModifiers(
    teamB,
    isPlayoffOrKnockout,
    series.bestOf,
    activeMeta
  );

  const tactical = getTacticalEdge(teamA.playstyle, teamB.playstyle);

  const playoffBonusA =
    isPlayoffOrKnockout && hasCoachPerk(teamA.coach, 'PLAYOFF_PREP') ? 0.5 : 0;
  const playoffBonusB =
    isPlayoffOrKnockout && hasCoachPerk(teamB.coach, 'PLAYOFF_PREP') ? 0.5 : 0;

  const underdogBonusA =
    teamAOvr < teamBOvr && hasCoachPerk(teamA.coach, 'UNDERDOG_SPIRIT') ? 0.7 : 0;
  const underdogBonusB =
    teamBOvr < teamAOvr && hasCoachPerk(teamB.coach, 'UNDERDOG_SPIRIT') ? 0.7 : 0;

  const analyticsLvA = teamA.facilities?.analytics ?? 1;
  const analyticsLvB = teamB.facilities?.analytics ?? 1;
  const analyticsBonusA =
    series.bestOf >= 3
      ? analyticsLvA >= 3
        ? 0.6
        : analyticsLvA >= 2
          ? 0.3
          : 0
      : 0;
  const analyticsBonusB =
    series.bestOf >= 3
      ? analyticsLvB >= 3
        ? 0.6
        : analyticsLvB >= 2
          ? 0.3
          : 0
      : 0;

  const smiteBonusA = series.smiteDuel?.winnerSide === 'A' ? 3.0 : 0;
  const smiteBonusB = series.smiteDuel?.winnerSide === 'B' ? 3.0 : 0;

  const effectiveAOvr =
    teamAOvr +
    metaEdgeA +
    playerModA +
    playoffBonusA +
    underdogBonusA +
    analyticsBonusA +
    tactical.edgeA +
    smiteBonusA;
  const effectiveBOvr =
    teamBOvr +
    metaEdgeB +
    playerModB +
    playoffBonusB +
    underdogBonusB +
    analyticsBonusB +
    tactical.edgeB +
    smiteBonusB;

  const gameProbA = calculateSingleGameWinProb(
    effectiveAOvr,
    effectiveBOvr,
    series.bestOf
  );
  const teamAWinProb = calculateSeriesWinProb(
    effectiveAOvr,
    effectiveBOvr,
    series.bestOf
  );

  const winsNeeded = Math.ceil(series.bestOf / 2);
  let scoreA = 0;
  let scoreB = 0;
  const games: SimulatedGame[] = [];

  const rosterA = getRosterList(teamA);
  const rosterB = getRosterList(teamB);

  const maxLaneNudge = series.bestOf === 5 ? 0.015 : series.bestOf === 3 ? 0.02 : 0.03;
  const laneNudgeScale = series.bestOf === 5 ? 0.0015 : series.bestOf === 3 ? 0.002 : 0.003;
  const minGameProb = series.bestOf === 5 ? 0.015 : series.bestOf === 3 ? 0.02 : 0.04;

  let gameNumber = 1;
  while (scoreA < winsNeeded && scoreB < winsNeeded) {
    // Game 5 Clutch coach perk (+0.8 effective OVR in Game 5 of a Bo5)
    let currentGameProbA = gameProbA;
    if (series.bestOf === 5 && scoreA === 2 && scoreB === 2) {
      const clutchTraitA = rosterA.some((p) => p.trait === 'CLUTCH') ? 0.4 : 0;
      const clutchTraitB = rosterB.some((p) => p.trait === 'CLUTCH') ? 0.4 : 0;
      const clutchA = (hasCoachPerk(teamA.coach, 'GAME5_CLUTCH') ? 0.8 : 0) + clutchTraitA;
      const clutchB = (hasCoachPerk(teamB.coach, 'GAME5_CLUTCH') ? 0.8 : 0) + clutchTraitB;
      if (clutchA !== 0 || clutchB !== 0) {
        currentGameProbA = calculateSingleGameWinProb(
          effectiveAOvr + clutchA,
          effectiveBOvr + clutchB,
          series.bestOf
        );
      }
    }

    // Add subtle lane-matchup momentum flavor grounded in real player ratings
    // Kept tight in Bo5 (+/- 0.015 max) and subtle in Bo1 (+/- 0.03 max)
    const spotlightRole = pickRandom(ROLES);
    const pA = getPlayer(teamA, spotlightRole);
    const pB = getPlayer(teamB, spotlightRole);
    const laneDiff = pA.rating - pB.rating;
    const laneNudge = Math.max(
      -maxLaneNudge,
      Math.min(maxLaneNudge, laneDiff * laneNudgeScale)
    );
    const effectiveProbA = Math.max(
      minGameProb,
      Math.min(1 - minGameProb, currentGameProbA + laneNudge)
    );

    const aWins = Math.random() < effectiveProbA;
    const winnerSide: 'A' | 'B' = aWins ? 'A' : 'B';
    const loserSide: 'A' | 'B' = aWins ? 'B' : 'A';
    const winnerTeam = aWins ? teamA : teamB;
    const loserTeam = aWins ? teamB : teamA;

    if (aWins) {
      scoreA++;
    } else {
      scoreB++;
    }

    // Decide whether the game is a clean 3-0 event stomp or a 2-1 contested battle
    const ovrAdvantage = aWins ? teamAOvr - teamBOvr : teamBOvr - teamAOvr;
    const cleanSweepChance = Math.max(0.25, Math.min(0.75, 0.42 + ovrAdvantage * 0.025));
    const isStomp = Math.random() < cleanSweepChance;

    let earlySide: 'A' | 'B' = winnerSide;
    let midSide: 'A' | 'B' = winnerSide;
    if (!isStomp) {
      if (Math.random() < 0.55) {
        earlySide = loserSide;
        midSide = winnerSide;
      } else {
        earlySide = winnerSide;
        midSide = loserSide;
      }
    }
    const lateSide: 'A' | 'B' = winnerSide;

    const earlyMin = randInt(6, 12);
    const midMin = randInt(16, 24);
    const lateMin = isStomp ? randInt(24, 30) : randInt(29, 38);
    const durationMins = Math.max(24, Math.min(42, lateMin + randInt(1, 4)));

    const earlyEvent = buildEarlyEvent(
      earlyMin,
      earlySide,
      earlySide === 'A' ? teamA : teamB,
      earlySide === 'A' ? teamB : teamA
    );
    const midEvent = buildMidEvent(
      midMin,
      midSide,
      midSide === 'A' ? teamA : teamB,
      midSide === 'A' ? teamB : teamA
    );
    const lateEvent = buildLateEvent(
      lateMin,
      lateSide,
      lateSide === 'A' ? teamA : teamB,
      lateSide === 'A' ? teamB : teamA
    );

    const events: NarrativeEvent[] = [earlyEvent, midEvent, lateEvent];

    // Kill score aligned with stomp vs close game
    const winnerKills = isStomp ? randInt(15, 25) : randInt(13, 23);
    const loserKills = isStomp
      ? randInt(4, Math.max(5, winnerKills - 7))
      : randInt(Math.max(7, winnerKills - 7), winnerKills - 1);

    const killsA = aWins ? winnerKills : loserKills;
    const killsB = aWins ? loserKills : winnerKills;

    // Pick Game MVP from winning team weighted by rating + event highlights
    const highlightBoosts = new Map<string, number>();
    for (const ev of events) {
      if (ev.favoredSide === winnerSide && ev.highlightPlayer) {
        highlightBoosts.set(
          ev.highlightPlayer,
          (highlightBoosts.get(ev.highlightPlayer) ?? 0) + 1
        );
      }
    }

    const winnerRoster = aWins ? rosterA : rosterB;
    const mvpPlayerObj =
      winnerRoster.length > 0
        ? pickWeightedPlayer(winnerRoster, highlightBoosts)
        : getPlayer(winnerTeam, 'MID');

    games.push({
      gameNumber,
      winnerId: winnerTeam.id,
      loserId: loserTeam.id,
      durationMins,
      killsA,
      killsB,
      events,
      mvpPlayerId: mvpPlayerObj.id,
      mvpIgn: mvpPlayerObj.ign,
      mvpTeamId: winnerTeam.id,
    });

    gameNumber++;
  }

  const seriesWinnerId = scoreA > scoreB ? teamA.id : teamB.id;
  const seriesWinnerTeam = scoreA > scoreB ? teamA : teamB;
  const seriesWinnerRoster = scoreA > scoreB ? rosterA : rosterB;

  // Pick Series MVP from winning team (most game MVPs, tie-broken by rating)
  const mvpCounts = new Map<string, number>();
  for (const g of games) {
    if (g.mvpTeamId === seriesWinnerId) {
      mvpCounts.set(g.mvpPlayerId, (mvpCounts.get(g.mvpPlayerId) ?? 0) + 1);
    }
  }

  let seriesMvpPlayer: ProPlayer | undefined;
  let bestCount = -1;
  let bestRating = -1;

  for (const p of seriesWinnerRoster) {
    const count = mvpCounts.get(p.id) ?? 0;
    if (count > bestCount || (count === bestCount && p.rating > bestRating)) {
      bestCount = count;
      bestRating = p.rating;
      seriesMvpPlayer = p;
    }
  }

  const finalMvp = seriesMvpPlayer ?? getPlayer(seriesWinnerTeam, 'MID');

  return {
    ...series,
    teamAOvr,
    teamBOvr,
    teamAWinProb,
    scoreA,
    scoreB,
    winnerId: seriesWinnerId,
    status: 'COMPLETED',
    games,
    tacticalNote: tactical.note,
    smiteDuel: series.smiteDuel
      ? { ...series.smiteDuel, status: 'RESOLVED' }
      : series.smiteDuel,
    mvpPlayer: {
      id: finalMvp.id,
      ign: finalMvp.ign,
      year: finalMvp.year,
      rating: finalMvp.rating,
      teamId: seriesWinnerId,
    },
  };
}
