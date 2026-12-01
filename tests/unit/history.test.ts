import { describe, expect, it } from "vitest";
import { parseHistoryQuery, queryHistory } from "@/lib/domain/history";
import type { RosterPlayer } from "@/lib/domain/league";
import { match, PAIR } from "./fixtures";

const roster: RosterPlayer[] = [
  { ...PAIR.a, seat: 1 },
  { ...PAIR.b, seat: 2 },
  { id: "00000000-0000-4000-8000-00000000000c", display_name: "Third", avatar_url: null, seat: 3 },
];
const games = [match(1, 2, 1), match(2, 0, 0), match(3, 1, 3)];

describe("history: who played whom", () => {
  it("reads ?pair= as two different seats, ignoring anything else", () => {
    expect(parseHistoryQuery({ pair: "1-2" }).pair).toEqual([1, 2]);
    expect(parseHistoryQuery({ pair: "2-2" }).pair).toBeNull();
    expect(parseHistoryQuery({ pair: "x" }).pair).toBeNull();
    expect(parseHistoryQuery({}).pair).toBeNull();
  });

  it("shows only matches between the two chosen players", () => {
    expect(queryHistory(games, roster, parseHistoryQuery({ pair: "2-1" })).total).toBe(3);
    expect(queryHistory(games, roster, parseHistoryQuery({ pair: "1-3" })).total).toBe(0);
    // Unknown seats match nothing rather than everything.
    expect(queryHistory(games, roster, parseHistoryQuery({ pair: "1-9" })).total).toBe(0);
  });
});
