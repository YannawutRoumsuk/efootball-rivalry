import { isBetween, outcomeOf, POINTS, type StandingRow } from "./league";
import type { Season } from "./seasons";
import type { Match } from "./types";

/**
 * From the monthly seasons on (Dec 2026), the champion is the player with the
 * highest Elo at the end of the month among those who qualify:
 *   - at least `minGames` games in the month,
 *   - at least `minPerOpponent` games against every other player of the month,
 *   - at least `minFinalGames` games in the month's last `finalDays` days
 *     (so a leader can't just stop playing).
 * Ties on the rounded rating go to head-to-head points, then league points.
 * Earlier (quarterly) seasons keep the champion they had: most league points.
 */
export const CHAMPION_RULES = {
  minGames: 10,
  minPerOpponent: 3,
  finalDays: 7,
  minFinalGames: 2,
} as const;

const DAY_MS = 86_400_000;

export type ChampionRule = "elo" | "points";

/** Monthly seasons ("2026-12") are decided by Elo; quarters and the pre-season by points. */
export function championRule(season: Pick<Season, "key">): ChampionRule {
  return /^\d{4}-\d{2}$/.test(season.key) ? "elo" : "points";
}

export interface Eligibility {
  games: number;
  /** Fewest games against any one opponent of the month (and who that is). */
  fewestVsOpponent: number;
  /** Games in the final days of the month so far. */
  finalGames: number;
  /** Whether the final-days window has started (always true once the season is over). */
  finalWindowOpen: boolean;
  checks: { games: boolean; opponents: boolean; final: boolean };
  ok: boolean;
}

const playedAt = (m: Match) => Date.parse(m.played_at ?? m.created_at);

/** How a player stands against the champion rules, given the month's confirmed matches. */
export function eligibility(
  matches: readonly Match[],
  playerId: string,
  opponents: readonly string[],
  season: Pick<Season, "endsAt">,
  now: Date,
): Eligibility {
  const mine = matches.filter((m) => m.sides.some((s) => s.player_id === playerId));
  const vs = opponents.map((o) => mine.filter((m) => isBetween(m, playerId, o)).length);
  const end = season.endsAt ? Date.parse(season.endsAt) : Number.POSITIVE_INFINITY;
  const windowStart = end - CHAMPION_RULES.finalDays * DAY_MS;
  const finalGames = mine.filter((m) => playedAt(m) >= windowStart && playedAt(m) < end).length;
  const checks = {
    games: mine.length >= CHAMPION_RULES.minGames,
    opponents: opponents.length > 0 && vs.every((n) => n >= CHAMPION_RULES.minPerOpponent),
    final: finalGames >= CHAMPION_RULES.minFinalGames,
  };
  return {
    games: mine.length,
    fewestVsOpponent: vs.length ? Math.min(...vs) : 0,
    finalGames,
    finalWindowOpen: now.getTime() >= windowStart,
    checks,
    ok: checks.games && checks.opponents && checks.final,
  };
}

export interface RankedPlayer {
  row: StandingRow;
  elo: number;
  eligibility: Eligibility;
}

/** Points the first player took off the second in their own meetings. */
function headToHeadPoints(matches: readonly Match[], a: string, b: string): number {
  return matches
    .filter((m) => isBetween(m, a, b))
    .reduce((n, m) => {
      const o = outcomeOf(m, a);
      return n + (o === "W" ? POINTS.win : o === "D" ? POINTS.draw : POINTS.loss);
    }, 0);
}

/**
 * The Elo race: qualified players first, by rounded Elo, then head-to-head
 * points, then league points; everyone else after them in the same order.
 */
export function eloRanking(
  matches: readonly Match[],
  standings: readonly StandingRow[],
  elo: Record<string, number>,
  season: Pick<Season, "endsAt">,
  now: Date,
): RankedPlayer[] {
  const ids = standings.map((r) => r.player.id);
  const ranked = standings.map((row) => ({
    row,
    elo: elo[row.player.id] ?? 0,
    eligibility: eligibility(matches, row.player.id, ids.filter((id) => id !== row.player.id), season, now),
  }));
  return ranked.sort(
    (x, y) =>
      Number(y.eligibility.ok) - Number(x.eligibility.ok) ||
      y.elo - x.elo ||
      headToHeadPoints(matches, y.row.player.id, x.row.player.id) - headToHeadPoints(matches, x.row.player.id, y.row.player.id) ||
      y.row.points - x.row.points ||
      x.row.player.seat - y.row.player.seat,
  );
}

/**
 * Champion of a finished Elo season: the top qualified player, or nobody if no
 * one qualified. For the running season this is the current leader by Elo,
 * qualified or not (the race isn't over).
 */
export function eloChampion(ranking: readonly RankedPlayer[], running: boolean): string | null {
  if (running) return [...ranking].sort((a, b) => b.elo - a.elo)[0]?.row.player.id ?? null;
  return ranking.find((r) => r.eligibility.ok)?.row.player.id ?? null;
}
