import type { Season } from "@/lib/domain/seasons";
import { formatMatchDate } from "@/lib/format";
import { dateLocale, type Locale, type Translate } from "./core";

export function seasonName(season: Season, t: Translate): string {
  return season.key === "pre" ? t("season.pre") : t("season.n", { n: season.number });
}

/**
 * "Dec 2026" for a monthly season, "Oct–Nov 2026" for a quarter (the last
 * quarter ended early when seasons went monthly), "before 16 Oct 2026" for
 * the pre-season.
 */
export function seasonPeriod(season: Season, t: Translate, locale: Locale): string {
  if (season.key === "pre") return season.endsAt ? t("season.preHint", { date: formatMatchDate(season.endsAt, locale)! }) : "";
  if (!season.startsAt || !season.endsAt) return "";
  const zone = { timeZone: "Asia/Bangkok" } as const;
  const month = new Intl.DateTimeFormat(dateLocale(locale), { month: "short", ...zone });
  const yearFmt = new Intl.DateTimeFormat(dateLocale(locale), { year: "numeric", ...zone });
  const from = new Date(season.startsAt);
  const to = new Date(Date.parse(season.endsAt) - 1);
  // Just the number ("2569"), without the era prefix Thai adds ("พ.ศ.").
  const year = yearFmt.formatToParts(to).find((p) => p.type === "year")?.value ?? String(to.getUTCFullYear());
  const first = month.format(from);
  const last = month.format(to);
  return first === last ? `${first} ${year}` : `${first}–${last} ${year}`;
}
