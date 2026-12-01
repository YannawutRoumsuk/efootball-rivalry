import { CalendarRange, Check, Crown, History, Medal, X } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { seatColor } from "@/components/player/seat-scope";
import { FormulaHint } from "@/components/ui/formula-hint";
import { CHAMPION_RULES, type Eligibility } from "@/lib/domain/champion";
import type { RosterPlayer, StandingRow } from "@/lib/domain/league";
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

/** The three champion conditions as small pass/fail chips. */
function QualifyChips({ e, running, t }: { e: Eligibility; running: boolean; t: Translate }) {
  const r = CHAMPION_RULES;
  const items = [
    { ok: e.checks.games, text: t("champ.chip.games", { n: e.games, min: r.minGames }) },
    { ok: e.checks.opponents, text: t("champ.chip.opponents", { n: e.fewestVsOpponent, min: r.minPerOpponent }) },
    {
      ok: e.checks.final,
      // Before the final week the condition can't be met yet: say so instead of showing a fail.
      pending: running && !e.finalWindowOpen,
      text: running && !e.finalWindowOpen ? t("champ.chip.finalLater", { days: r.finalDays }) : t("champ.chip.final", { n: e.finalGames, min: r.minFinalGames, days: r.finalDays }),
    },
  ];
  return (
    <span className="flex flex-wrap gap-1">
      {items.map((it) => (
        <span
          key={it.text}
          className={cn(
            "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[0.65rem] font-medium",
            it.ok ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "pending" in it && it.pending ? "bg-muted text-muted-foreground" : "bg-red-500/10 text-red-600 dark:text-red-400",
          )}
        >
          {it.ok ? <Check className="size-3" aria-hidden /> : !("pending" in it && it.pending) && <X className="size-3" aria-hidden />}
          {it.text}
        </span>
      ))}
    </span>
  );
}

interface Line {
  row: StandingRow;
  elo: number | undefined;
  eligibility: Eligibility | null;
}

/** One season: its champion, final table (points and Elo) and who was best at what. */
export function SeasonCard({ summary, roster, t, locale }: Props) {
  const { season, standings, championId, awards, rule, ranking } = summary;
  const player = (id: string) => roster.find((p) => p.id === id);
  const champ = championId ? player(championId) : undefined;
  const running = season.current;
  const byElo = rule === "elo";
  const scope = encodeURIComponent(season.key);
  const lines: Line[] = byElo
    ? ranking.map((r) => ({ row: r.row, elo: r.elo, eligibility: r.eligibility }))
    : standings.map((row) => ({ row, elo: summary.elo[row.player.id], eligibility: null }));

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
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {seasonPeriod(season, t, locale)} · {t("seasons.games", { n: summary.games })} · {byElo ? t("champ.byElo") : t("champ.byPoints")}
            {byElo && <FormulaHint id="champion" />}
          </p>
        </div>
        {champ ? (
          <p className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold" style={{ background: seatColor(champ.seat), color: "var(--on-seat)" }}>
            <Crown className="size-4" aria-hidden />
            {running ? t("seasons.leader") : t("seasons.champion")}: {champ.display_name}
          </p>
        ) : (
          !running && summary.games > 0 && <p className="ml-auto text-sm font-semibold text-muted-foreground">{t("champ.none")}</p>
        )}
      </header>

      {standings.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground sm:px-5">{t("seasons.empty")}</p>
      ) : (
        <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="overflow-x-auto">
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{running ? t("seasons.tableNow") : t("seasons.table")}</p>
            <table className="w-full min-w-[19rem] text-sm tabular">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="py-1.5 text-left font-medium">#</th>
                  <th className="py-1.5 text-left font-medium">{t("seasons.col.player")}</th>
                  {byElo && <th className="py-1.5 text-right font-medium">{t("seasons.col.elo")}</th>}
                  <th className="py-1.5 text-right font-medium">{t("seasons.col.record")}</th>
                  <th className="py-1.5 text-right font-medium">{t("seasons.col.gd")}</th>
                  {!byElo && <th className="py-1.5 text-right font-medium">{t("seasons.col.elo")}</th>}
                  <th className="py-1.5 text-right font-medium">{t("seasons.col.pts")}</th>
                </tr>
              </thead>
              <tbody>
                {lines.map(({ row: r, elo, eligibility }, i) => {
                  const top = r.player.id === championId;
                  return (
                    <tr key={r.player.id} className={cn("border-b align-top last:border-0", top && "leader-row")} style={top ? ({ "--glow": seatColor(r.player.seat) } as CSSProperties) : undefined}>
                      <td className="py-2 text-muted-foreground">{i + 1}</td>
                      <td className="py-2">
                        <span className="inline-flex items-center gap-1 font-semibold" style={{ color: seatColor(r.player.seat) }}>
                          {top && <Crown className="size-3.5" aria-hidden />}
                          {r.player.display_name}
                        </span>
                        {eligibility && (
                          <span className="mt-1 block">
                            <QualifyChips e={eligibility} running={running} t={t} />
                          </span>
                        )}
                      </td>
                      {byElo && <td className="py-2 text-right text-base font-bold">{elo ?? "—"}</td>}
                      <td className="py-2 text-right text-muted-foreground">
                        {r.wins}–{r.draws}–{r.losses}
                      </td>
                      <td className="py-2 text-right text-muted-foreground">{signed(r.goalDiff)}</td>
                      {!byElo && <td className="py-2 text-right text-muted-foreground">{elo ?? "—"}</td>}
                      <td className={cn("py-2 text-right", byElo ? "text-muted-foreground" : "text-base font-bold")}>{r.points}</td>
                    </tr>
                  );
                })}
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
