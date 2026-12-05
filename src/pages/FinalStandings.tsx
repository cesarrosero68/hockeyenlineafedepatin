import Seo from "@/components/Seo";
import PageHero from "@/components/PageHero";
import TeamShield from "@/components/home/TeamShield";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ListOrdered, Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTournament } from "@/contexts/TournamentContext";

const MEDAL_BG = ["bg-yellow-500", "bg-slate-400", "bg-amber-700"];
const ROW_STYLE = [
  "border-yellow-400/70 bg-gradient-to-r from-yellow-100/80 via-yellow-50/40 to-transparent dark:from-yellow-500/15 dark:via-yellow-500/5",
  "border-slate-300 bg-gradient-to-r from-slate-100/90 via-slate-50/40 to-transparent dark:from-slate-400/15 dark:via-slate-400/5",
  "border-amber-600/40 bg-gradient-to-r from-amber-100/70 via-amber-50/30 to-transparent dark:from-amber-600/15 dark:via-amber-600/5",
];
function RankBadge({ n }: { n: number | null }) {
  if (n == null)
    return <span className="inline-grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-lg text-muted-foreground">–</span>;
  return n <= 3 ? (
    <span className={`inline-grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-lg font-bold text-white shadow ${MEDAL_BG[n - 1]}`}>{n}</span>
  ) : (
    <span className="inline-grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted font-display text-lg font-bold text-muted-foreground">{n}</span>
  );
}

type Row = { rank: number | null; id: string; name: string; logo: string | null; how: string };

const PHASE_LABEL: Record<string, string> = {
  final: "Final",
  third_place: "3er puesto",
  semifinal: "Semifinal",
  ranking: "Clasificación",
  playoff: "Playoff",
};

/** Quién ganó un partido: el marcado como ganador; si nadie, el de mayor marcador. Empate sin marcar = sin ganador. */
function resolveWinner(m: any): { win?: any; lose?: any } {
  const mts: any[] = m?.match_teams ?? [];
  if (mts.length !== 2) return {};
  const flagged = mts.find((x: any) => x.is_winner);
  if (flagged) return { win: flagged, lose: mts.find((x: any) => x !== flagged) };
  const [a, b] = mts;
  const ar = a.score_regular ?? 0, ae = a.score_extra ?? 0, br = b.score_regular ?? 0, be = b.score_extra ?? 0;
  if (ar !== br) return ar > br ? { win: a, lose: b } : { win: b, lose: a };
  if (ae !== be) return ae > be ? { win: a, lose: b } : { win: b, lose: a };
  return {};
}

export default function FinalStandings() {
  const { viewedTournamentId } = useTournament();

  const { data: divisions = [] } = useQuery({
    queryKey: ["divisions", viewedTournamentId],
    queryFn: async () => {
      let q: any = supabase.from("divisions").select("id, name");
      if (viewedTournamentId) q = q.eq("tournament_id", viewedTournamentId);
      const { data } = await q;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["categories", viewedTournamentId],
    queryFn: async () => {
      let q: any = supabase.from("categories").select("id, name, division_id").order("sort_order");
      if (viewedTournamentId) q = q.eq("tournament_id", viewedTournamentId);
      const { data } = await q;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });

  const { data: teams = [] } = useQuery({
    queryKey: ["final-standings-teams", viewedTournamentId],
    queryFn: async () => {
      let q: any = supabase.from("teams").select("id, name, logo_url, category_id, clubs(logo_url)");
      if (viewedTournamentId) q = q.eq("tournament_id", viewedTournamentId);
      const { data } = await q;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });

  // Tabla de la fase regular: solo se usa para equipos que no jugaron fases finales.
  const { data: standings = [] } = useQuery({
    queryKey: ["final-standings-regular", viewedTournamentId],
    queryFn: async () => {
      let q: any = supabase.from("standings_aggregate").select("category_id, team_id, rank");
      if (viewedTournamentId) q = q.eq("tournament_id", viewedTournamentId);
      const { data } = await q;
      return data ?? [];
    },
    staleTime: 60_000,
  });

  // Todos los partidos (cualquier fase y estado), sin marcadores individuales: solo para saber quién llegó a dónde.
  const { data: matches = [], isLoading } = useQuery({
    queryKey: ["final-standings-matches", viewedTournamentId],
    queryFn: async () => {
      const rows: any[] = [];
      const PAGE = 1000;
      for (let from = 0; ; from += PAGE) {
        let q: any = supabase
          .from("matches")
          .select("id, phase, category_id, status, match_date, match_teams(team_id, is_winner, score_regular, score_extra)")
          .range(from, from + PAGE - 1);
        if (viewedTournamentId) q = q.eq("tournament_id", viewedTournamentId);
        const { data } = await q;
        rows.push(...(data ?? []));
        if (!data || data.length < PAGE) break;
      }
      return rows;
    },
    refetchInterval: 60_000,
  });

  const teamById = (id: string) => (teams as any[]).find((t: any) => t.id === id);
  const mkRow = (id: string, rank: number | null, how: string): Row => {
    const t: any = teamById(id);
    return { rank, id, name: t?.name ?? "—", logo: t?.logo_url ?? t?.clubs?.logo_url ?? null, how };
  };

  const buildCategory = (categoryId: string): Row[] => {
    const ms: any[] = (matches as any[]).filter((m: any) => m.category_id === categoryId);
    const ko = ms.filter((m: any) => m.phase !== "regular");
    const closedKo = ko.filter((m: any) => ["closed", "locked"].includes(m.status));
    const participants = new Set<string>();
    ms.forEach((m: any) => (m.match_teams ?? []).forEach((mt: any) => participants.add(mt.team_id)));

    const placed: Row[] = [];
    const used = new Set<string>();
    const put = (id: string | undefined, rank: number, how: string) => {
      if (!id || used.has(id)) return;
      used.add(id);
      placed.push(mkRow(id, rank, how));
    };

    const fin = closedKo.find((m: any) => m.phase === "final");
    if (fin) {
      const { win, lose } = resolveWinner(fin);
      put(win?.team_id, 1, "Final");
      put(lose?.team_id, 2, "Final");
    }
    const third = closedKo.find((m: any) => m.phase === "third_place");
    if (third) {
      const { win, lose } = resolveWinner(third);
      put(win?.team_id, 3, "3er puesto");
      put(lose?.team_id, 4, "3er puesto");
    }

    // Del 5° en adelante: según el último partido que jugó cada equipo (clasificación / playoff).
    let next = ko.length === 0 ? 1 : 5;
    const lastByTeam = new Map<string, any>();
    [...closedKo]
      .sort((a: any, b: any) => +new Date(a.match_date) - +new Date(b.match_date))
      .forEach((m: any) => (m.match_teams ?? []).forEach((mt: any) => lastByTeam.set(mt.team_id, m)));
    const candidateMatches = new Map<string, any>();
    lastByTeam.forEach((m: any, teamId: string) => {
      if (used.has(teamId)) return;
      if (m.phase === "ranking" || m.phase === "playoff") candidateMatches.set(m.id, m);
    });
    [...candidateMatches.values()]
      .sort((a: any, b: any) => +new Date(b.match_date) - +new Date(a.match_date))
      .forEach((m: any) => {
        const { win, lose } = resolveWinner(m);
        [win, lose].forEach((x: any) => {
          if (!x || used.has(x.team_id) || lastByTeam.get(x.team_id)?.id !== m.id) return;
          put(x.team_id, next++, PHASE_LABEL[m.phase] ?? "Clasificación");
        });
      });

    // Equipos que no jugaron ninguna fase final: según la tabla de la fase regular.
    const inKo = new Set<string>();
    ko.forEach((m: any) => (m.match_teams ?? []).forEach((mt: any) => inKo.add(mt.team_id)));
    (standings as any[])
      .filter((r: any) => r.category_id === categoryId && participants.has(r.team_id) && !inKo.has(r.team_id) && !used.has(r.team_id))
      .sort((a: any, b: any) => a.rank - b.rank)
      .forEach((r: any) => put(r.team_id, next++, "Fase regular"));

    // Equipos que aún no tienen puesto: siguen en disputa.
    const pending: Row[] = [];
    participants.forEach((id) => {
      if (used.has(id)) return;
      const nextMatch = ko
        .filter((m: any) => !["closed", "locked"].includes(m.status) && (m.match_teams ?? []).some((mt: any) => mt.team_id === id))
        .sort((a: any, b: any) => +new Date(a.match_date) - +new Date(b.match_date))[0];
      pending.push(mkRow(id, null, nextMatch ? `En disputa · ${PHASE_LABEL[nextMatch.phase] ?? "Por jugar"}` : "Por definir"));
    });
    pending.sort((a, b) => a.name.localeCompare(b.name));

    return [...pending, ...placed.sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))];
  };

  if (isLoading) {
    return (
      <div className="container py-8 flex justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  const defaultTab = divisions[0]?.id ?? "";

  return (
    <div className="pb-10">
      <Seo
        title="Posiciones finales | Fedepatin"
        description="Posiciones finales por división y categoría, calculadas con los resultados de la fase final."
        path="/final-standings"
      />
      <PageHero icon={ListOrdered} title="Posiciones Finales" subtitle="Puestos finales por división y categoría" />
      <div className="container py-6 space-y-6">
        <Tabs defaultValue={defaultTab} key={defaultTab}>
          <TabsList className="flex-wrap h-auto gap-1">
            {divisions.map((d: any) => (
              <TabsTrigger key={d.id} value={d.id} className="text-xs sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow">{d.name}</TabsTrigger>
            ))}
          </TabsList>

          {divisions.map((div: any) => {
            const divCategories = categories.filter((c: any) => c.division_id === div.id);
            return (
              <TabsContent key={div.id} value={div.id} className="space-y-6">
                {divCategories.map((cat: any) => {
                  const rows = buildCategory(cat.id);
                  if (rows.length === 0) return null;
                  return (
                    <Card key={cat.id} className="rounded-2xl shadow-sm overflow-hidden">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base font-display uppercase">{cat.name}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2">
                          {rows.map((r) => {
                            const top = r.rank != null && r.rank <= 3;
                            const tag =
                              r.rank == null ? r.how
                              : r.rank === 1 && r.how === "Final" ? "Campeón"
                              : r.rank === 2 && r.how === "Final" ? "Subcampeón"
                              : r.rank === 3 ? "Tercer lugar"
                              : null;
                            return (
                              <li
                                key={r.id}
                                className={cn(
                                  "flex items-center gap-3 sm:gap-4 rounded-xl border px-3 py-2.5 sm:px-4 sm:py-3",
                                  top ? ROW_STYLE[(r.rank as number) - 1] : "bg-card/60"
                                )}
                              >
                                <RankBadge n={r.rank} />
                                <TeamShield
                                  name={r.name}
                                  logo={r.logo}
                                  className={top ? "h-20 w-20 sm:h-24 sm:w-24 text-2xl" : "h-16 w-16 sm:h-20 sm:w-20 text-xl"}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className={cn("font-display font-bold uppercase leading-tight tracking-tight", top ? "text-lg sm:text-2xl" : "text-base sm:text-xl")}>
                                    {r.name}
                                  </div>
                                  {tag && (
                                    <div className={cn("mt-0.5 flex items-center gap-1 text-xs sm:text-sm font-medium", r.rank === 1 ? "text-yellow-700 dark:text-yellow-400" : "text-muted-foreground")}>
                                      {r.rank === 1 && <Crown className="h-4 w-4" />}
                                      {tag}
                                    </div>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </CardContent>
                    </Card>
                  );
                })}
              </TabsContent>
            );
          })}
        </Tabs>
        <p className="text-xs text-muted-foreground">Las posiciones se actualizan a medida que terminan los partidos de la fase final.</p>
      </div>
    </div>
  );
}
