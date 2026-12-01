import { championRule, eloChampion, eloRanking, type ChampionRule, type RankedPlayer } from "./champion";
import { computeElo } from "./elo";
import { computeStandings, type Roster, type StandingRow } from "./league";
import { officialMatches } from "./match";
import { leaders, playerBoard, type PlayerBoardRow } from "./player-stats";
import { matchesInScope, type Season } from "./seasons";
import type { Match } from "./types";

/** The "best at" categories shown for every season. */
export const SEASON_AWARDS = [
  "elo",
  "winRate",
  "goalsFor",
  "goalsAgainst",
  "shotAccuracy",
  "conversion",
  "passCompletion",
  "possession",
  "cleanSheets",
  "tackles",
  "interceptions",
] as const;
export type SeasonAwardId = (typeof SEASON_AWARDS)[number];

interface AwardRule {
  value: (r: PlayerBoardRow, elo: number | null) => number | null;
  lowerIsBetter?: boolean;
  /** Decimals shown; ties are judged at this precision. */
  digits: number;
  percent?: boolean;
}

export const AWARD_RULES: Record<SeasonAwardId, AwardRule> = {
  elo: { value: (_, elo) => elo, digits: 0 },
  winRate: { value: (r) => r.winRate, digits: 0, percent: true },
  goalsFor: { value: (r) => r.goalsFor.average, digits: 1 },
  goalsAgainst: { value: (r) => r.goalsAgainst.average, digits: 1, lowerIsBetter: true },
  shotAccuracy: { value: (r) => r.shotAccuracy, digits: 0, percent: true },
  conversion: { value: (r) => r.conversion, digits: 0, percent: true },
  passCompletion: { value: (r) => r.passCompletion, digits: 0, percent: true },
  possession: { value: (r) => r.stats.possession_pct.average, digits: 0, percent: true },
  cleanSheets: { value: (r) => (r.games ? (r.cleanSheets / r.games) * 100 : null), digits: 0, percent: true },
  tackles: { value: (r) => r.stats.tackles.average, digits: 1 },
  interceptions: { value: (r) => r.stats.interceptions.average, digits: 1 },
};

export interface SeasonAward {
  id: SeasonAwardId;
  /** Usually one player; several when they tie at the precision shown. */
  playerIds: string[];
  value: number;
}

export interface SeasonSummary {
  season: Season;
  /** Confirmed matches in the season. */
  games: number;
  /** Final (or, for the running season, current) table; only players who played. */
  standings: StandingRow[];
  /** How this season's champion is decided: Elo (monthly seasons) or league points (earlier ones). */
  rule: ChampionRule;
  /** Elo seasons: the champion race with each player's qualification. Empty for points seasons. */
  ranking: RankedPlayer[];
  /**
   * The champion. For the running season, the leader so far. An Elo season
   * that ended with nobody qualified has none.
   */
  championId: string | null;
  /** Elo at the end of the season (ratings restart every season). */
  elo: Record<string, number>;
  awards: SeasonAward[];
}

/**
 * Who led each category in a season. Players need at least half as many games
 * as the busiest player to qualify, so one lucky match can't top a rate.
 */
function seasonAwards(board: readonly PlayerBoardRow[], elo: Record<string, number>): SeasonAward[] {
  const played = board.filter((r) => r.games > 0);
  const minGames = Math.ceil(Math.max(0, ...played.map((r) => r.games)) / 2);
  const eligible = played.filter((r) => r.games >= minGames);
  const out: SeasonAward[] = [];
  for (const id of SEASON_AWARDS) {
    const rule = AWARD_RULES[id];
    const values = eligible.map((r) => rule.value(r, elo[r.player.id] ?? null));
    const best = leaders(values, rule.lowerIsBetter, rule.digits);
    if (best.length === 0 || best.length === eligible.length) continue;
    out.push({ id, playerIds: best.map((i) => eligible[i].player.id), value: values[best[0]]! });
  }
  return out;
}

/** One summary per season that has confirmed matches, plus the running season; newest first. */
export function summarizeSeasons(
  matches: readonly Match[],
  roster: Roster,
  seasons: readonly Season[],
  epoch: string | null,
  now: Date = new Date(),
): SeasonSummary[] {
  const out: SeasonSummary[] = [];
  for (const season of seasons) {
    const inSeason = officialMatches(matchesInScope(matches, season.key, epoch));
    if (inSeason.length === 0 && !season.current) continue;
    const standings = computeStandings(inSeason, roster).filter((r) => r.played > 0);
    const ratings = computeElo(inSeason, roster.map((p) => p.id)).players;
    const elo = Object.fromEntries(standings.map((r) => [r.player.id, Math.round(ratings.get(r.player.id)?.rating ?? 0)]));
    const rule = championRule(season);
    const ranking = rule === "elo" ? eloRanking(inSeason, standings, elo, season, now) : [];
    out.push({
      season,
      games: inSeason.length,
      standings,
      rule,
      ranking,
      championId: rule === "elo" ? eloChampion(ranking, season.current) : (standings[0]?.player.id ?? null),
      elo,
      awards: seasonAwards(playerBoard(inSeason, roster), elo),
    });
  }
  return out;
}

export interface SeasonRecord {
  playerId: string;
  /** Finished seasons won. */
  titles: number;
  /** League points summed over every season. */
  points: number;
  seasons: number;
  /** "Best at" categories led, over finished seasons. */
  awards: number;
}

/** All-time tally across seasons: titles only count once a season is over. */
export function seasonRecords(summaries: readonly SeasonSummary[], roster: Roster): SeasonRecord[] {
  return roster
    .map((p) => {
      const finished = summaries.filter((s) => !s.season.current);
      return {
        playerId: p.id,
        titles: finished.filter((s) => s.championId === p.id).length,
        points: summaries.reduce((n, s) => n + (s.standings.find((r) => r.player.id === p.id)?.points ?? 0), 0),
        seasons: summaries.filter((s) => s.standings.some((r) => r.player.id === p.id)).length,
        awards: finished.reduce((n, s) => n + s.awards.filter((a) => a.playerIds.includes(p.id)).length, 0),
      };
    })
    .sort((a, b) => b.titles - a.titles || b.points - a.points || b.awards - a.awards);
}
