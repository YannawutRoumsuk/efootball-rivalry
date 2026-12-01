import { describe, expect, it } from "vitest";
import { CHAMPION_RULES, championRule, eligibility } from "@/lib/domain/champion";
import type { RosterPlayer } from "@/lib/domain/league";
import { summarizeSeasons } from "@/lib/domain/season-summary";
import { listSeasons } from "@/lib/domain/seasons";
import type { Match } from "@/lib/domain/types";
import { side } from "./fixtures";

const M = "00000000-0000-4000-8000-00000000000a";
const BIG = "00000000-0000-4000-8000-00000000000b";
const DOM = "00000000-0000-4000-8000-00000000000c";
const roster: RosterPlayer[] = [
  { id: M, display_name: "M", avatar_url: null, seat: 1 },
  { id: BIG, display_name: "Big", avatar_url: null, seat: 2 },
  { id: DOM, display_name: "Dom", avatar_url: null, seat: 3 },
];

let no = 0;
/** A confirmed match on a December 2026 day between two players. */
function game(day: number, x: string, xGoals: number, y: string, yGoals: number): Match {
  no += 1;
  const at = `2026-12-${String(day).padStart(2, "0")}T12:00:00.000Z`;
  return {
    id: `g-${no}`,
    match_no: no,
    played_at: at,
    status: "confirmed",
    status_note: null,
    created_by: M,
    created_at: at,
    updated_at: at,
    sides: [
      { ...side("a", "left", { goals: xGoals }), player_id: x },
      { ...side("b", "right", { goals: yGoals }), player_id: y },
    ],
  };
}

const repeat = (n: number, make: (i: number) => Match) => Array.from({ length: n }, (_, i) => make(i));

/** 12 games each; M and Big both qualify, Dom never plays in the last week. */
const december = [
  ...repeat(6, (i) => game(2 + i, M, 2, DOM, 0)),
  ...repeat(6, (i) => game(2 + i, BIG, 2, DOM, 0)),
  ...repeat(3, (i) => game(26 + i, M, 1, BIG, 0)),
  ...repeat(3, (i) => game(26 + i, BIG, 1, M, 0)),
];

const END_OF_DEC = new Date("2027-01-02T00:00:00Z");

describe("champion by Elo (monthly seasons)", () => {
  it("applies to monthly seasons only; earlier seasons keep the points champion", () => {
    expect(championRule({ key: "2026-12" })).toBe("elo");
    expect(championRule({ key: "2026-Q4" })).toBe("points");
    expect(championRule({ key: "pre" })).toBe("points");
  });

  it("checks games played, games against each opponent and games in the last 7 days", () => {
    const season = { endsAt: "2026-12-31T17:00:00.000Z" };
    const m = eligibility(december, M, [BIG, DOM], season, END_OF_DEC);
    expect(m).toMatchObject({ games: 12, fewestVsOpponent: 6, finalGames: 6, ok: true });
    const dom = eligibility(december, DOM, [M, BIG], season, END_OF_DEC);
    expect(dom).toMatchObject({ games: 12, finalGames: 0, ok: false, checks: { games: true, opponents: true, final: false } });
    const few = eligibility(december.slice(0, 4), M, [BIG, DOM], season, END_OF_DEC);
    expect(few.checks).toEqual({ games: false, opponents: false, final: false });
  });

  it("crowns the highest Elo among qualified players once the month is over", () => {
    const seasons = listSeasons(december, null, END_OF_DEC);
    const dec = summarizeSeasons(december, roster, seasons, null, END_OF_DEC).find((s) => s.season.key === "2026-12")!;
    expect(dec.rule).toBe("elo");
    expect(dec.ranking.map((r) => r.eligibility.ok)).toEqual([true, true, false]);
    // M and Big split their games, so Elo decides between them; Dom can't win without games in the final week.
    const top = dec.ranking[0];
    expect(top.elo).toBeGreaterThanOrEqual(dec.ranking[1].elo);
    expect(dec.championId).toBe(top.row.player.id);
    expect(dec.championId).not.toBe(DOM);
  });

  it("has no champion when nobody qualified, but shows a leader while the month runs", () => {
    const thin = december.slice(0, 3);
    const after = summarizeSeasons(thin, roster, listSeasons(thin, null, END_OF_DEC), null, END_OF_DEC).find((s) => s.season.key === "2026-12")!;
    expect(after.championId).toBeNull();
    const during = new Date("2026-12-10T00:00:00Z");
    const running = summarizeSeasons(thin, roster, listSeasons(thin, null, during), null, during)[0];
    expect(running.season.current).toBe(true);
    expect(running.championId).toBe(M);
  });

  it("uses the documented thresholds", () => {
    expect(CHAMPION_RULES).toEqual({ minGames: 10, minPerOpponent: 3, finalDays: 7, minFinalGames: 2 });
  });
});
