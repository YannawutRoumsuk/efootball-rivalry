import { Crown, Trophy } from "lucide-react";
import { seatColor } from "@/components/player/seat-scope";
import type { RosterPlayer } from "@/lib/domain/league";
import type { SeasonRecord, SeasonSummary } from "@/lib/domain/season-summary";
import type { Locale, Translate } from "@/lib/i18n/core";
import { seasonName, seasonPeriod } from "@/lib/i18n/seasons";
import { cn } from "@/lib/utils";

interface Props {
  summaries: SeasonSummary[];
  records: SeasonRecord[];
  roster: readonly RosterPlayer[];
  t: Translate;
  locale: Locale;
}

/** All-time titles and points, then every player's final points and place in every season, side by side. */
export function SeasonCompare({ summaries, records, roster, t, locale }: Props) {
  const player = (id: string) => roster.find((p) => p.id === id)!;
  // Oldest season on the left so the row reads like a timeline.
  const columns = [...summaries].reverse();

  return (
    <div className="space-y-4">
      <ul className="grid gap-3 sm:grid-cols-3">
        {records.map((r, i) => {
          const p = player(r.playerId);
          return (
            <li key={r.playerId} className="panel relative overflow-hidden p-4">
              <span className="absolute inset-x-0 top-0 h-1" style={{ background: seatColor(p.seat) }} aria-hidden />
              <p className="flex items-center justify-between gap-2">
                <span className="truncate text-lg font-bold" style={{ color: seatColor(p.seat) }}>
                  {p.display_name}
                </span>
                {i === 0 && r.titles > 0 && <Trophy className="size-5 text-gold" aria-hidden />}
              </p>
              <p className="mt-2 flex items-baseline gap-1.5">
                <span className="text-3xl font-black tabular">{r.titles}</span>
                <span className="text-sm text-muted-foreground">{t("seasons.titles")}</span>
              </p>
              <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground tabular">
                <span>{t("seasons.totalPoints", { n: r.points })}</span>
                <span>{t("seasons.seasonsPlayed", { n: r.seasons })}</span>
                <span>{t("seasons.awardsWon", { n: r.awards })}</span>
              </p>
            </li>
          );
        })}
      </ul>

      <div className="panel overflow-x-auto">
        <table className="w-full min-w-[24rem] text-sm tabular">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="px-4 py-2 text-left font-medium">{t("seasons.col.player")}</th>
              {columns.map((s) => (
                <th key={s.season.key} className="px-2 py-2 text-right font-medium whitespace-nowrap">
                  <span className="block text-foreground">{seasonName(s.season, t)}</span>
                  <span className="block font-normal">{seasonPeriod(s.season, t, locale)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {roster.map((p) => (
              <tr key={p.id} className="border-b last:border-0">
                <th scope="row" className="px-4 py-2.5 text-left font-semibold" style={{ color: seatColor(p.seat) }}>
                  {p.display_name}
                </th>
                {columns.map((s) => {
                  const byElo = s.rule === "elo";
                  const place = byElo ? s.ranking.findIndex((r) => r.row.player.id === p.id) : s.standings.findIndex((r) => r.player.id === p.id);
                  const row = s.standings.find((r) => r.player.id === p.id);
                  const top = s.championId === p.id;
                  return (
                    <td key={s.season.key} className="px-2 py-2.5 text-right">
                      {row ? (
                        <span className={cn("inline-flex items-center gap-1", top ? "font-bold" : "text-muted-foreground")}>
                          {top && <Crown className="size-3.5" style={{ color: seatColor(p.seat) }} aria-label={s.season.current ? t("seasons.leader") : t("seasons.champion")} />}
                          {byElo ? t("seasons.eloShort", { n: s.elo[p.id] ?? "—" }) : t("seasons.ptsShort", { n: row.points })}
                          <span className="text-xs font-normal text-muted-foreground">({place + 1})</span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
