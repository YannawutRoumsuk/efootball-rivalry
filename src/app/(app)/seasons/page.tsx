import { CalendarRange } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { SeasonCard } from "@/components/seasons/season-card";
import { SeasonCompare } from "@/components/seasons/season-compare";
import { seasonRecords, summarizeSeasons } from "@/lib/domain/season-summary";
import { listSeasons } from "@/lib/domain/seasons";
import { getLocale, getT } from "@/lib/i18n/server";
import { asUser, loadMatches, requirePageContext } from "@/lib/server/context";

export async function generateMetadata() {
  return { title: (await getT())("seasons.title") };
}

/** Every season side by side: champions, final tables and who was best at what. */
export default async function SeasonsPage() {
  const [ctx, t, locale] = await Promise.all([requirePageContext(), getT(), getLocale()]);
  const rivalry = ctx.rivalry!;
  const matches = await asUser(ctx.userId, (tx) => loadMatches(tx, rivalry.id));
  const seasons = listSeasons(matches, rivalry.season_epoch);
  const summaries = summarizeSeasons(matches, ctx.roster, seasons, rivalry.season_epoch);
  const played = summaries.filter((s) => s.games > 0);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t("seasons.eyebrow")} title={t("seasons.title")} description={t("seasons.sub")} />
      {played.length === 0 ? (
        <EmptyState icon={CalendarRange} title={t("seasons.noneTitle")} description={t("seasons.noneBody")} />
      ) : (
        <>
          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold">{t("seasons.compare")}</h2>
              <p className="text-xs text-muted-foreground">{t("seasons.compareSub")}</p>
            </div>
            <SeasonCompare summaries={summaries} records={seasonRecords(summaries, ctx.roster)} roster={ctx.roster} t={t} locale={locale} />
          </section>
          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold">{t("seasons.bySeason")}</h2>
              <p className="text-xs text-muted-foreground">{t("seasons.bestNote")}</p>
            </div>
            <div className="space-y-4">
              {summaries.map((s) => (
                <SeasonCard key={s.season.key} summary={s} roster={ctx.roster} t={t} locale={locale} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
