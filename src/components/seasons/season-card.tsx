import { CalendarRange, Crown, History, Medal } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { seatColor } from "@/components/player/seat-scope";
import type { RosterPlayer } from "@/lib/domain/league";
import { AWARD_RULES, type SeasonAward, type SeasonSummary } from "@/lib/domain/season-summary";
import { fmt, pct, signed } from "@/lib/format";
import type { Locale, MessageKey, Translate } from "@/lib/i18n/core";
import { seasonName, seasonPeriod } from "@/lib/i18n/seasons";
import { cn } from "@/lib/utils";

interface Props {
  summary: SeasonSummary;
  roster: readonly RosterPlayer[];
  t: Translate;
  locale: Locale;
}

export function awardValue(award: Pick<SeasonAward, "id" | "value">): string {
  const rule = AWARD_RULES[award.id];
  return rule.percent ? pct(award.value, 0) : fmt(award.value, rule.digits);
}

/** One season: its champion, final table (points and Elo) and who was best at what. */
export function SeasonCard({ summary, roster, t, locale }: Props) {
  const { season, standings, championId, awards } = summary;
  const player = (id: string) => roster.find((p) => p.id === id);
  const champ = championId ? player(championId) : undefined;
  const running = season.current;
  const scope = encodeURIComponent(season.key);

  return (
    <article className="panel overflow-hidden">
      <header
        className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-3 sm:px-5"
        style={champ ? { background: `color-mix(in oklch, ${seatColor(champ.seat)} 10%, transparent)` } : undefined}
      >
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-bold">
            {seasonName(season, t)}
            {running && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">{t("seasons.running")}</span>}
          </h3>
          <p className="text-xs text-muted-foreground">
            {seasonPeriod(season, t, locale)} · {t("seasons.games", { n: summary.games })}
          </p>
        </div>
        {champ && (
          <p className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold" style={{ background: seatColor(champ.seat), color: "var(--on-seat)" }}>
            <Crown className="size-4" aria-hidden />
            {running ? t("seasons.leader") : t("seasons.champion")}: {champ.display_name}
          </p>
        )}
      </header>

      {standings.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground sm:px-5">{t("seasons.empty")}</p>
      ) : (
        <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="overflow-x-auto">
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{running ? t("seasons.tableNow") : t("seasons.table")}</p>
            <table className="w-full min-w-[19rem] text-sm tabular">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="py-1.5 text-left font-medium">#</th>
                  <th className="py-1.5 text-left font-medium">{t("seasons.col.player")}</th>
                  <th className="py-1.5 text-right font-medium">{t("seasons.col.record")}</th>
                  <th className="py-1.5 text-right font-medium">{t("seasons.col.gd")}</th>
                  <th className="py-1.5 text-right font-medium">{t("seasons.col.elo")}</th>
                  <th className="py-1.5 text-right font-medium">{t("seasons.col.pts")}</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((r, i) => (
                  <tr key={r.player.id} className={cn("border-b last:border-0", i === 0 && "leader-row")} style={i === 0 ? ({ "--glow": seatColor(r.player.seat) } as CSSProperties) : undefined}>
                    <td className="py-2 text-muted-foreground">{i + 1}</td>
                    <td className="py-2 font-semibold" style={{ color: seatColor(r.player.seat) }}>
                      <span className="inline-flex items-center gap-1">
                        {i === 0 && <Crown className="size-3.5" aria-hidden />}
                        {r.player.display_name}
                      </span>
                    </td>
                    <td className="py-2 text-right text-muted-foreground">
                      {r.wins}–{r.draws}–{r.losses}
                    </td>
                    <td className="py-2 text-right text-muted-foreground">{signed(r.goalDiff)}</td>
                    <td className="py-2 text-right text-muted-foreground">{summary.elo[r.player.id] ?? "—"}</td>
                    <td className="py-2 text-right text-base font-bold">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Medal className="size-3.5" aria-hidden />
              {t("seasons.best")}
            </p>
            {awards.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("seasons.noAwards")}</p>
            ) : (
              <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {awards.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 rounded-md bg-surface-2 px-2.5 py-1.5 text-xs">
                    <span className="min-w-0 truncate text-muted-foreground">{t(`seasons.award.${a.id}` as MessageKey)}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {a.playerIds.map((id) => {
                        const p = player(id);
                        return p ? (
                          <span key={id} className="font-bold" style={{ color: seatColor(p.seat) }}>
                            {p.display_name}
                          </span>
                        ) : null;
                      })}
                      <span className="rounded bg-background px-1.5 py-0.5 font-semibold tabular">{awardValue(a)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t px-4 py-2.5 text-xs sm:px-5">
        <Link href={`/stats?season=${scope}`} className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground">
          <CalendarRange className="size-3.5" aria-hidden /> {t("seasons.viewStats")}
        </Link>
        <Link href={`/matches?season=${scope}`} className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground">
          <History className="size-3.5" aria-hidden /> {t("seasons.viewHistory")}
        </Link>
      </footer>
    </article>
  );
}
