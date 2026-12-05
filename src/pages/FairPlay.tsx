import Seo from "@/components/Seo";
import PageHero from "@/components/PageHero";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shield } from "lucide-react";
import { useTournament } from "@/contexts/TournamentContext";
import TeamShield from "@/components/home/TeamShield";

// Partido extra de Sub-8 (4° vs 5°, 22 nov): no cuenta en estadísticas generales.
const EXCLUDED_MATCH_IDS = new Set<string>(["88f2dd0d-1847-4d5c-a773-f710e8965dff"]);

const MEDAL = ["bg-yellow-500", "bg-slate-400", "bg-amber-700"];
function Pos({ n }: { n: number }) {
  return n <= 3 ? (
    <span className={`inline-grid h-6 w-6 place-items-center rounded-full text-xs font-bold text-white ${MEDAL[n - 1]}`}>{n}</span>
  ) : (
    <span className="inline-grid h-6 w-6 place-items-center text-xs text-muted-foreground">{n}</span>
  );
}

/** Convierte minutos decimales (1.5) a "m:ss" (1:30). */
function mmss(mins: number): string {
  const total = Math.round(mins * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export default function FairPlay() {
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

  // Equipos de la edición (todos los que jugaron aparecen en el ranking, incluso con 0 sanciones).
  const { data: teamsList = [], isLoading: loadingTeams } = useQuery({
    queryKey: ["fair-play-teams", viewedTournamentId],
    queryFn: async () => {
      let q: any = supabase.from("teams").select("id, name, logo_url, category_id, clubs(logo_url)");
      if (viewedTournamentId) q = q.eq("tournament_id", viewedTournamentId);
      const { data } = await q;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });

  // Partidos que cuentan: cerrados o bloqueados, sin los partidos excluidos de las estadísticas generales.
  const { data: played } = useQuery({
    queryKey: ["fair-play-played", viewedTournamentId],
    queryFn: async () => {
      const counts: Record<string, number> = {};
      const validIds: string[] = [];
      const PAGE = 1000;
      for (let from = 0; ; from += PAGE) {
        let q: any = supabase
          .from("matches")
          .select("id, match_teams(team_id)")
          .in("status", ["closed", "locked"])
          .range(from, from + PAGE - 1);
        if (viewedTournamentId) q = q.eq("tournament_id", viewedTournamentId);
        const { data } = await q;
        (data ?? []).forEach((m: any) => {
          if (EXCLUDED_MATCH_IDS.has(m.id)) return;
          validIds.push(m.id);
          (m.match_teams ?? []).forEach((mt: any) => {
            counts[mt.team_id] = (counts[mt.team_id] ?? 0) + 1;
          });
        });
        if (!data || data.length < PAGE) break;
      }
      return { counts, validIds: new Set<string>(validIds) };
    },
    refetchInterval: 60_000,
  });
  const playedByTeam: Record<string, number> = played?.counts ?? {};
  const isLoading = loadingTeams || !played;
  const fairPlay: any[] = (teamsList as any[])
    .filter((t: any) => (playedByTeam[t.id] ?? 0) > 0)
    .map((t: any) => ({ id: t.id, team_id: t.id, category_id: t.category_id, teams: { name: t.name, logo_url: t.logo_url, clubs: t.clubs } }));

  // Sanciones reales (tabla penalties), solo de los partidos que cuentan.
  // Penalidades y minutos salen de la MISMA fuente para que siempre cuadren.
  const { data: penaltyRows = [] } = useQuery({
    queryKey: ["fair-play-penalties", viewedTournamentId],
    queryFn: async () => {
      const rows: any[] = [];
      const PAGE = 1000;
      for (let from = 0; ; from += PAGE) {
        let q: any = supabase.from("penalties").select("team_id, match_id, penalty_minutes").range(from, from + PAGE - 1);
        if (viewedTournamentId) q = q.eq("tournament_id", viewedTournamentId);
        const { data } = await q;
        rows.push(...(data ?? []));
        if (!data || data.length < PAGE) break;
      }
      return rows;
    },
    refetchInterval: 60_000,
  });
  const totalsByTeam = useMemo(() => {
    const t: Record<string, { count: number; mins: number }> = {};
    if (!played) return t;
    penaltyRows.forEach((r: any) => {
      if (!played.validIds.has(r.match_id)) return;
      const x = (t[r.team_id] ??= { count: 0, mins: 0 });
      x.count += 1;
      x.mins += Number(r.penalty_minutes ?? 0);
    });
    return t;
  }, [penaltyRows, played]);
  const minsOf = (f: any): number => totalsByTeam[f.team_id]?.mins ?? 0;
  const countOf = (f: any): number => totalsByTeam[f.team_id]?.count ?? 0;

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
        title="Ranking Fair Play | Fedepatin"
        description="Clasificación de juego limpio por equipo según las sanciones registradas en el torneo."
        path="/fair-play"
      />
      <PageHero icon={Shield} title="Fair Play" subtitle="Disciplina y juego limpio" />
      <div className="container py-6 space-y-6">

      {fairPlay.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Shield className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p>El ranking Fair Play se calcula por menos minutos de penalización.</p>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue={defaultTab}>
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
                  const catFP = fairPlay
                    .filter((f: any) => f.category_id === cat.id)
                    .sort((x: any, y: any) => minsOf(x) - minsOf(y) || countOf(x) - countOf(y) || String(x.teams?.name).localeCompare(String(y.teams?.name)));
                  if (catFP.length === 0) return null;
                  return (
                    <Card key={cat.id} className="rounded-2xl shadow-sm overflow-hidden">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base font-display uppercase">{cat.name}</CardTitle>
                      </CardHeader>
                      <CardContent className="overflow-x-auto">
                        <table className="w-full text-sm sm:text-base">
                          <thead>
                            <tr className="border-b text-muted-foreground text-xs">
                              <th className="text-left py-2 px-1">#</th>
                              <th className="text-left py-2 px-1">Equipo</th>
                              <th className="text-center py-2 px-1">PJ</th>
                              <th className="text-center py-2 px-1">Penalidades</th>
                              <th className="text-center py-2 px-1">Tiempo penalización (min:seg)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {catFP.map((f: any, i: number) => (
                              <tr key={f.id} className="border-b last:border-0">
                                <td className="py-2.5 px-1"><Pos n={i + 1} /></td>
                                <td className="py-2.5 px-1 font-semibold"><span className="flex items-center gap-2"><TeamShield name={f.teams?.name} logo={f.teams?.logo_url ?? f.teams?.clubs?.logo_url} />{f.teams?.name}</span></td>
                                <td className="text-center py-2 px-1">{playedByTeam[f.team_id] ?? 0}</td>
                                <td className="text-center py-2 px-1">{countOf(f)}</td>
                                <td className="text-center py-2 px-1 tabular-nums">{mmss(minsOf(f))}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </CardContent>
                    </Card>
                  );
                })}
              </TabsContent>
            );
          })}
        </Tabs>
      )}
      </div>
    </div>
  );
}
