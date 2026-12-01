import { BarChart3, Shield, Trophy } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { SeasonPicker } from "@/components/league/season-picker";
import { PairScope, seatColor } from "@/components/player/seat-scope";
import { StatsCharts } from "@/components/stats/charts";
import { PlayerBoardVisual } from "@/components/stats/player-board-visual";
import { PointsRace } from "@/components/stats/points-race";
import { RangeFilter } from "@/components/stats/range-filter";
import { ModePairs } from "@/components/squad/squad-explorer";
import { summarizeSquadPlayer } from "@/lib/domain/squad";
import { COMPARE_METRICS, compareModes } from "@/lib/domain/squad-compare";
import { loadSquadMatches } from "@/lib/server/squad";
import { Button } from "@/components/ui/button";
import { FormulaHint } from "@/components/ui/formula-hint";
import { computeElo } from "@/lib/domain/elo";
import { allPairs, matchesBetween, pairFor, pointsTimeline, resolvePair, type PointsPoint } from "@/lib/domain/league";
import { listSeasons, matchesInScope, parseScope, type Scope } from "@/lib/domain/seasons";
import { hrefWith } from "@/lib/url";
import { officialMatches, toPerspectives } from "@/lib/domain/match";
import { playerBoard } from "@/lib/domain/player-stats";
import { summarizeRivalry } from "@/lib/domain/stats";
import { applyRange, buildTimeline, parseRange } from "@/lib/domain/timeline";
import { pct } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { asUser, requirePageContext, loadMatches } from "@/lib/server/context";

export async function generateMetadata() {
  return { title: (await getT())("nav.stats") };
}

export default async function StatsPage({ searchParams }: PageProps<"/stats">) {
  const params = await searchParams;
  const [ctx, t] = await Promise.all([requirePageContext(), getT()]);
  const roster = ctx.roster;
  if (roster.length < 2) {
    return <EmptyState icon={BarChart3} title={t("stats.title")} description={t("stats.noPlayers")} />;
  }

  const str = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);
  const range = parseRange({ range: str("range"), from: str("from"), to: str("to") });
  const { stored, squad } = await asUser(ctx.userId, async (tx) => ({
    stored: await loadMatches(tx, ctx.rivalry!.id),
    squad: await loadSquadMatches(tx, ctx.rivalry!.id),
  }));
  const epoch = ctx.rivalry!.season_epoch;
  const seasons = listSeasons(stored, epoch);
  const scope = parseScope(str("season"), seasons);
  const everything = matchesInScope(stored, scope, epoch);
  const seasonHrefs = Object.fromEntries(
    [...seasons.map((x) => x.key), "all"].map((k) => [k, hrefWith("/stats", params, { season: k })]),
  ) as Record<Scope, string>;
  const players = roster.map((p) => ({ seat: p.seat, name: p.display_name }));
  const eloPoints: PointsPoint[] = computeElo(everything, roster.map((p) => p.id)).timeline.map((pt) => {
    const point = { matchNo: pt.matchNo, label: `#${pt.matchNo}` } as PointsPoint;
    for (const p of roster) point[`p${p.seat}`] = Math.round(pt.ratings[p.id]);
    return point;
  });
  const leagueMatches = officialMatches(everything);
  // Default for a 3-player group: everyone side by side. A pair chip switches to the head-to-head view.
  const boardView = roster.length > 2 && !str("pair");
  const [x, y] = resolvePair(str("pair"), roster, everything, ctx.me?.id ?? null)!;
  const pair = pairFor(roster, x.id, y.id);
  const all = toPerspectives(matchesBetween(everything, x.id, y.id), pair);
  const { matches, undatedExcluded } = applyRange(all, range);
  const selectedKey = boardView ? null : `${pair.seats[0]}-${pair.seats[1]}`;
  const s = summarizeRivalry(matches);
  const points = buildTimeline(matches);
  const chip = (active: boolean) =>
    `flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${active ? "border-foreground bg-accent" : "hover:border-foreground/30"}`;
  const leagueCharts = leagueMatches.length > 0 && (
    <>
      <PointsRace kind="elo" points={eloPoints} players={players} />
      {roster.length > 2 && <PointsRace points={pointsTimeline(everything, roster)} players={players} />}
    </>
  );

  // 1v1 (this scope) next to 3v3 (all 3v3 matches) for everyone who played both.
  const squadSummaries = roster.map((p) => summarizeSquadPlayer(squad, p.id));
  const bothModes = roster.filter((p) => squadSummaries.find((q) => q.playerId === p.id)!.games > 0);
  const modeComparison = compareModes(bothModes.map((p) => p.id), playerBoard(everything, roster), squadSummaries);
  const vsSection = bothModes.length > 0 && (
    <section className="panel space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          {t("squad.tab.vs1v1")}
          <FormulaHint id="modes" />
        </h2>
        <Link href="/squad" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
          <Shield className="size-3.5" aria-hidden /> {t("squad.title")} →
        </Link>
      </div>
      <p className="text-xs text-muted-foreground">{t("squad.vs.sub")}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {COMPARE_METRICS.map((m) => (
          <ModePairs key={m} metric={m} players={bothModes.map((p) => ({ id: p.id, name: p.display_name, seat: p.seat }))} comparison={modeComparison} />
        ))}
      </div>
    </section>
  );
  const profileLinks = (
    <nav aria-label={t("profile.link")} className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-xs text-muted-foreground">{t("profile.link")}:</span>
      {roster.map((p) => (
        <Link key={p.id} href={`/players/${p.id}`} className="rounded-full border px-3 py-1 font-semibold transition-colors hover:bg-accent" style={{ color: seatColor(p.seat) }}>
          {p.display_name}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="space-y-6">
      {profileLinks}
      <SeasonPicker seasons={seasons} scope={scope} hrefs={seasonHrefs} />
      <div className="-mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {scope === "all" && <p className="text-muted-foreground">{t("season.allNote")}</p>}
        <Link href="/seasons" className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground">
          <Trophy className="size-3.5" aria-hidden /> {t("season.summaryLink")} →
        </Link>
      </div>
      {leagueCharts}
      {roster.length > 2 && (
        <nav aria-label={t("stats.choosePair")} className="flex flex-wrap gap-2">
          <Link href={hrefWith("/stats", params, { pair: null })} scroll={false} aria-current={boardView ? "true" : undefined} className={chip(boardView)}>
            {t("stats.everyone")}
          </Link>
          {allPairs(roster).map(([pa, pb]) => {
            const key = `${pa.seat}-${pb.seat}`;
            const active = key === selectedKey;
            return (
              <Link key={key} href={hrefWith("/stats", params, { pair: key })} scroll={false} aria-current={active ? "true" : undefined} className={chip(active)}>
                <span style={{ color: seatColor(pa.seat) }}>{pa.display_name}</span>
                <span className="text-xs font-normal text-muted-foreground">{t("common.vs")}</span>
                <span style={{ color: seatColor(pb.seat) }}>{pb.display_name}</span>
              </Link>
            );
          })}
        </nav>
      )}
      {boardView ? (
        <>
          {leagueMatches.length === 0 ? (
            <EmptyState icon={BarChart3} title={t("stats.emptyTitle")} description={t("stats.emptyBody")} />
          ) : (
            <PlayerBoardVisual rows={playerBoard(everything, roster)} elo={computeElo(everything, roster.map((p) => p.id)).players} meId={ctx.me?.id ?? null} />
          )}
          {vsSection}
        </>
      ) : (
      <PairScope seats={pair.seats}>
      <div className="space-y-6">
      <PageHeader
        eyebrow={t("stats.eyebrow")}
        title={t("stats.title")}
        description={
          <>
            {t("stats.inRange", { n: matches.length })} ·{" "}
            <span className="text-player-a">{pair.a.display_name}</span> {s.a.wins}–{s.draws}–{s.b.wins}{" "}
            <span className="text-player-b">{pair.b.display_name}</span>
          </>
        }
      />
      <Suspense>
        <RangeFilter />
      </Suspense>
      {undatedExcluded > 0 && (
        <p className="text-xs text-muted-foreground">
          {t("stats.undated", { n: undatedExcluded })}
        </p>
      )}

      {matches.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title={t("stats.emptyTitle")}
          description={t("stats.emptyBody")}
          action={
            <Button asChild className="h-11">
              <Link href="/upload">{t("dash.empty.upload")}</Link>
            </Button>
          }
        />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: t("kpi.winRate"), a: pct(s.a.winRate), b: pct(s.b.winRate), formula: "winRate" as const },
              { label: t("cmp.accuracy"), a: pct(s.a.shotAccuracy), b: pct(s.b.shotAccuracy), formula: "shotAccuracy" as const },
              { label: t("cmp.conversion"), a: pct(s.a.conversionRate), b: pct(s.b.conversionRate), formula: "conversion" as const },
              { label: t("cmp.passCompletion"), a: pct(s.a.passCompletion), b: pct(s.b.passCompletion), formula: "passCompletion" as const },
            ].map((k) => (
              <div key={k.label} className="panel relative p-3.5">
                <FormulaHint id={k.formula} corner className="top-2 right-2" />
                <dt className="text-xs text-muted-foreground">{k.label}</dt>
                <dd className="mt-1 flex items-baseline gap-2 text-lg font-semibold tabular">
                  <span className="text-player-a">{k.a}</span>
                  <span className="text-sm text-muted-foreground">/</span>
                  <span className="text-player-b">{k.b}</span>
                </dd>
              </div>
            ))}
          </dl>
          <StatsCharts
            points={points}
            names={{ a: pair.a.display_name, b: pair.b.display_name }}
            averages={{
              shots: [s.a.shots.average, s.b.shots.average],
              onTarget: [s.a.shotsOnTarget.average, s.b.shotsOnTarget.average],
              goals: [s.a.avgGoalsFor, s.b.avgGoalsFor],
              accuracy: [s.a.shotAccuracy, s.b.shotAccuracy],
              passes: [s.a.passes.average, s.b.passes.average],
              successfulPasses: [s.a.successfulPasses.average, s.b.successfulPasses.average],
              passCompletion: [s.a.passCompletion, s.b.passCompletion],
              possession: [s.a.possession.average, s.b.possession.average],
            }}
          />
        </>
      )}
      </div>
      </PairScope>
      )}
    </div>
  );
}
