"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { seatColor } from "@/components/player/seat-scope";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { HistoryFilter } from "@/lib/domain/history";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/core";
import { cn } from "@/lib/utils";

interface FilterPlayer {
  seat: number;
  name: string;
}

interface HistoryFiltersProps {
  players: FilterPlayer[];
  /** Every pairing ("1-2" …) for the who-vs-who chips; empty with only two players. */
  pairs: Array<{ key: string; a: FilterPlayer; b: FilterPlayer }>;
  /** Season chips, newest first; history shows every season unless one is picked. */
  seasons: Array<{ key: string; name: string; sub: string }>;
}

const OPTIONS: Array<{ id: HistoryFilter; label: MessageKey }> = [
  { id: "all", label: "filter.all" },
  { id: "last5", label: "filter.last5" },
  { id: "last10", label: "filter.last10" },
  { id: "draws", label: "filter.draws" },
  { id: "high_scoring", label: "filter.high_scoring" },
];

const chip = "h-9 shrink-0 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors";

/** Filters live in the URL so they survive refresh and can be shared. */
export function HistoryFilters({ players, pairs, seasons }: HistoryFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const t = useT();

  const current = (params.get("filter") ?? "all") as HistoryFilter;
  const player = params.get("player");
  const winsOnly = params.get("wins") === "1";
  const pair = params.get("pair");
  const season = params.get("season");

  function update(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    next.delete("page");
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  return (
    <div className={cn("space-y-3 transition-opacity", pending && "opacity-60")}>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="toolbar" aria-label={t("filter.label")}>
        {OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={current === o.id}
            onClick={() => update({ filter: o.id === "all" ? null : o.id })}
            className={cn(chip, current === o.id ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
          >
            {t(o.label)}
          </button>
        ))}
      </div>

      {pairs.length > 0 && (
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="toolbar" aria-label={t("filter.byPair")}>
          <button
            type="button"
            aria-pressed={!pair}
            onClick={() => update({ pair: null })}
            className={cn(chip, !pair ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
          >
            {t("filter.allPairs")}
          </button>
          {pairs.map((p) => {
            const active = pair === p.key;
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={active}
                onClick={() => update({ pair: active ? null : p.key })}
                className={cn(chip, "inline-flex items-center gap-1.5", active ? "border-foreground/60 bg-accent" : "text-muted-foreground hover:border-foreground/30")}
              >
                <span className="font-semibold" style={{ color: seatColor(p.a.seat) }}>
                  {p.a.name}
                </span>
                <span className="text-xs text-muted-foreground">{t("filter.vs")}</span>
                <span className="font-semibold" style={{ color: seatColor(p.b.seat) }}>
                  {p.b.name}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="toolbar" aria-label={t("filter.byPlayer")}>
        <button
          type="button"
          aria-pressed={!player}
          onClick={() => update({ player: null, wins: null })}
          className={cn(chip, !player ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
        >
          {t("filter.everyone")}
        </button>
        {players.map((p) => {
          const active = player === String(p.seat);
          return (
            <button
              key={p.seat}
              type="button"
              aria-pressed={active}
              onClick={() => update({ player: active ? null : String(p.seat), wins: active ? null : params.get("wins") })}
              style={{ borderColor: active ? seatColor(p.seat) : undefined, color: seatColor(p.seat), background: active ? `color-mix(in oklch, ${seatColor(p.seat)} 15%, transparent)` : undefined }}
              className={cn(chip, !active && "opacity-80 hover:opacity-100")}
            >
              {p.name}
            </button>
          );
        })}
        {player && (
          <label className="flex h-9 shrink-0 items-center gap-2 pl-1 text-sm text-muted-foreground">
            <input type="checkbox" className="size-4" checked={winsOnly} onChange={(e) => update({ wins: e.target.checked ? "1" : null })} />
            {t("filter.winsOnly")}
          </label>
        )}
      </div>

      {seasons.length > 1 && (
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="toolbar" aria-label={t("season.label")}>
          <button
            type="button"
            aria-pressed={!season}
            onClick={() => update({ season: null })}
            className={cn(chip, !season ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
          >
            {t("season.all")}
          </button>
          {seasons.map((s) => {
            const active = season === s.key;
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={active}
                title={s.sub}
                onClick={() => update({ season: active ? null : s.key })}
                className={cn(chip, active ? "border-foreground/60 bg-accent" : "text-muted-foreground hover:text-foreground")}
              >
                {s.name}
                {s.sub && <span className="ml-1.5 text-xs text-muted-foreground">{s.sub}</span>}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="from" className="text-xs text-muted-foreground">{t("filter.from")}</Label>
          <Input id="from" type="date" className="h-10 w-40" defaultValue={params.get("from") ?? ""} onChange={(e) => update({ from: e.target.value || null })} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="to" className="text-xs text-muted-foreground">{t("filter.to")}</Label>
          <Input id="to" type="date" className="h-10 w-40" defaultValue={params.get("to") ?? ""} onChange={(e) => update({ to: e.target.value || null })} />
        </div>
        <label className="flex h-10 items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" className="size-4" checked={params.get("void") === "1"} onChange={(e) => update({ void: e.target.checked ? "1" : null })} />
          {t("filter.showVoid")}
        </label>
      </div>
    </div>
  );
}
