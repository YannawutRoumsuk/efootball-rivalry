import { describe, expect, it } from "vitest";
import type { RosterPlayer } from "@/lib/domain/league";
import { seasonRecords, summarizeSeasons } from "@/lib/domain/season-summary";
import { listSeasons } from "@/lib/domain/seasons";
import { match, PAIR } from "./fixtures";

const roster: RosterPlayer[] = [
  { ...PAIR.a, seat: 1 },
  { ...PAIR.b, seat: 2 },
];
const A = PAIR.a.id;
const B = PAIR.b.id;
const NOW = new Date("2026-12-10T05:00:00Z");

// November (the last quarterly season, 2026-Q4): A wins twice. December (first monthly season): B wins.
const games = [
  match(1, 3, 1, { playedAt: "2026-11-10T12:00:00Z", a: { shots: 10, shots_on_target: 6 }, b: { shots: 5, shots_on_target: 2 } }),
  match(2, 2, 0, { playedAt: "2026-11-20T12:00:00Z", a: { shots: 8, shots_on_target: 4 }, b: { shots: 6, shots_on_target: 1 } }),
  match(3, 0, 2, { playedAt: "2026-12-05T12:00:00Z" }),
  match(4, 5, 5, { playedAt: "2026-12-06T12:00:00Z", status: "void" }),
];

describe("season summaries", () => {
  const seasons = listSeasons(games, null, NOW);
  const summaries = summarizeSeasons(games, roster, seasons, null);

  it("keeps every season's final table and champion, newest first; the new season restarts from zero", () => {
    expect(summaries.map((s) => s.season.key)).toEqual(["2026-12", "2026-Q4"]);
    const [dec, q4] = summaries;
    expect(q4.championId).toBe(A);
    expect(q4.standings.map((r) => [r.player.id, r.points])).toEqual([[A, 6], [B, 0]]);
    expect(dec.games).toBe(1); // the void match doesn't count
    expect(dec.championId).toBe(B);
    expect(dec.standings.map((r) => [r.player.id, r.points])).toEqual([[B, 3], [A, 0]]);
    // Elo restarts each season.
    expect(dec.elo[B]).toBeGreaterThan(1000);
    expect(q4.elo[A]).toBeGreaterThan(dec.elo[A]);
  });

  it("names who was best at what in each season", () => {
    const q4 = summaries[1];
    const award = (id: string) => q4.awards.find((a) => a.id === id);
    expect(award("goalsFor")).toMatchObject({ playerIds: [A], value: 2.5 });
    expect(award("goalsAgainst")).toMatchObject({ playerIds: [A], value: 0.5 });
    expect(award("shotAccuracy")?.playerIds).toEqual([A]);
    expect(award("cleanSheets")).toMatchObject({ playerIds: [A], value: 50 });
    // Nobody recorded passes, so there is no pass-completion award.
    expect(award("passCompletion")).toBeUndefined();
  });

  it("lists the running season even before anyone has played in it", () => {
    const early = summarizeSeasons(games.slice(0, 2), roster, listSeasons(games.slice(0, 2), null, NOW), null);
    expect(early[0]).toMatchObject({ games: 0, championId: null, standings: [] });
    expect(early[0].season.current).toBe(true);
  });

  it("tallies titles from finished seasons only, and points from all of them", () => {
    const records = seasonRecords(summaries, roster);
    expect(records[0]).toMatchObject({ playerId: A, titles: 1, points: 6, seasons: 2 });
    expect(records[1]).toMatchObject({ playerId: B, titles: 0, points: 3, seasons: 2 });
  });
});
