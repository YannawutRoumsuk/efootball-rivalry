import type { Match } from "./types";

/**
 * Seasons, in Bangkok time. Up to 30 Nov 2026 a season was a calendar quarter
 * ("2026-Q4"); from 1 Dec 2026 every calendar month is a season ("2026-12").
 * The quarter that was running at the switch ends early, on 30 Nov.
 * Everything recorded before the group switched seasons on (`epoch`) is the
 * pre-season ("pre"), kept for history but separate from the new tables.
 * Nothing is ever deleted: a season is just a filter over the same matches,
 * and tables and Elo start again in each one.
 */
export type QuarterKey = `${number}-Q${1 | 2 | 3 | 4}`;
export type MonthKey = `${number}-${number}`;
export type SeasonKey = "pre" | QuarterKey | MonthKey;
export type Scope = SeasonKey | "all";

/** Midnight on 1 Dec 2026 in Bangkok: seasons are monthly from here on. */
export const MONTHLY_SEASONS_FROM = "2026-11-30T17:00:00.000Z";

export interface Season {
  key: SeasonKey;
  /** 0 for the pre-season, 1 for the first season after the cut-over, … */
  number: number;
  current: boolean;
  /** ISO bounds; `startsAt` is null for the pre-season (it has no beginning). */
  startsAt: string | null;
  endsAt: string | null;
}

const BANGKOK_OFFSET_MS = 7 * 3_600_000;
const MONTHLY_MS = Date.parse(MONTHLY_SEASONS_FROM);

/** A season period: a quarter (before the switch) or a month (after). */
interface Period {
  kind: "q" | "m";
  year: number;
  /** Quarter 1–4 or month 1–12. */
  n: number;
}

function bangkokParts(ms: number): { year: number; month: number } {
  const local = new Date(ms + BANGKOK_OFFSET_MS);
  return { year: local.getUTCFullYear(), month: local.getUTCMonth() + 1 };
}

function periodAt(ms: number): Period {
  const { year, month } = bangkokParts(ms);
  return ms >= MONTHLY_MS ? { kind: "m", year, n: month } : { kind: "q", year, n: Math.floor((month - 1) / 3) + 1 };
}

const firstMonth = (p: Period) => (p.kind === "q" ? (p.n - 1) * 3 + 1 : p.n);

/** Midnight Bangkok time at the start of a period, in ms. */
function startMs(p: Period): number {
  return Date.UTC(p.year, firstMonth(p) - 1, 1) - BANGKOK_OFFSET_MS;
}

function nextPeriod(p: Period): Period {
  if (p.kind === "m") return p.n === 12 ? { kind: "m", year: p.year + 1, n: 1 } : { kind: "m", year: p.year, n: p.n + 1 };
  const next: Period = p.n === 4 ? { kind: "q", year: p.year + 1, n: 1 } : { kind: "q", year: p.year, n: p.n + 1 };
  // The quarter running at the switch is followed by the first monthly season.
  return startMs(next) > MONTHLY_MS ? periodAt(MONTHLY_MS) : next;
}

function keyOf(p: Period): SeasonKey {
  return p.kind === "q" ? (`${p.year}-Q${p.n}` as QuarterKey) : (`${p.year}-${String(p.n).padStart(2, "0")}` as MonthKey);
}

/** When a match happened: its match date if known, else when it was recorded. */
function matchMs(m: Match): number {
  return Date.parse(m.played_at ?? m.created_at);
}

/** The Bangkok calendar day of an instant, "YYYY-MM-DD". */
function bangkokDay(iso: string): string {
  return new Date(Date.parse(iso) + BANGKOK_OFFSET_MS).toISOString().slice(0, 10);
}

export function seasonOf(m: Match, epoch: string | null): SeasonKey {
  if (epoch) {
    // Recorded before the cut-over → pre-season.
    if (Date.parse(m.created_at) < Date.parse(epoch)) return "pre";
    // Match dates are whole days (stored at 12:00 UTC), so compare days: a match
    // dated on the cut-over day itself belongs to the new season.
    if (m.played_at && m.played_at.slice(0, 10) < bangkokDay(epoch)) return "pre";
  }
  return keyOf(periodAt(matchMs(m)));
}

/** Every season from the first one to the current one (newest first), pre-season last. */
export function listSeasons(matches: readonly Match[], epoch: string | null, now: Date = new Date()): Season[] {
  const current = periodAt(now.getTime());
  let first = periodAt(epoch ? Date.parse(epoch) : now.getTime());
  let last = current;
  let hasPre = false;
  for (const m of matches) {
    if (seasonOf(m, epoch) === "pre") {
      hasPre = true;
      continue;
    }
    const p = periodAt(matchMs(m));
    if (!epoch && startMs(p) < startMs(first)) first = p;
    // A match dated in a later period (e.g. a typo) must still be reachable.
    if (startMs(p) > startMs(last)) last = p;
  }
  if (startMs(last) < startMs(first)) last = first;

  const out: Season[] = [];
  for (let p = first, number = 1; startMs(p) <= startMs(last); p = nextPeriod(p), number += 1) {
    const isFirst = number === 1;
    out.push({
      key: keyOf(p),
      number,
      current: keyOf(p) === keyOf(current),
      startsAt: isFirst && epoch ? new Date(epoch).toISOString() : new Date(startMs(p)).toISOString(),
      endsAt: new Date(startMs(nextPeriod(p))).toISOString(),
    });
  }
  out.reverse();
  if (hasPre) out.push({ key: "pre", number: 0, current: false, startsAt: null, endsAt: epoch });
  return out;
}

/** `?season=` → a valid scope; anything unknown falls back to the current season. */
export function parseScope(param: string | undefined, seasons: readonly Season[]): Scope {
  if (param === "all") return "all";
  if (param && seasons.some((s) => s.key === param)) return param as SeasonKey;
  return (seasons.find((s) => s.current) ?? seasons[0])?.key ?? "all";
}

export function matchesInScope<T extends Match>(matches: readonly T[], scope: Scope, epoch: string | null): T[] {
  return scope === "all" ? [...matches] : matches.filter((m) => seasonOf(m, epoch) === scope);
}
