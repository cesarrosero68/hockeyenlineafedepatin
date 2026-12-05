import Seo from "@/components/Seo";
import PageHero from "@/components/PageHero";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Star, Target, Crosshair, Shield } from "lucide-react";
import { useTournament } from "@/contexts/TournamentContext";
import TeamShield from "@/components/home/TeamShield";

// Partidos que NO cuentan para las estadisticas generales (goles, asistencias, puntos y
// valla menos vencida). Regla: en una categoria donde no todos los equipos juegan la misma
// cantidad de partidos, el partido extra no se cuenta. El partido se sigue mostrando en
// Programacion y en Posiciones; solo se excluye de esta pagina.
//  - Copa 2026-II, Sub-8: playoff 4° vs 5° (Rabbits Azul vs AVS-Rabbits, 22-nov-2026)
const EXCLUDED_MATCH_IDS = new Set<string>(["88f2dd0d-1847-4d5c-a773-f710e8965dff"]);

export default function Stats() {
  const { viewedTournamentId } = useTournament();
  const [selectedDivision, setSelectedDivision] = useState<string>("");

  // Fetch divisions
  const { data: divisions = [] } = useQuery({
    queryKey: ["divisions", viewedTournamentId],
    queryFn: async () => {
      let q: any = supabase.from("divisions").select("id, name").order("name");
      if (viewedTournamentId) q = q.eq("tournament_id", viewedTournamentId);
      const { data } = await q;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });

  // Auto-select first division
  const activeDivisionId = selectedDivision || divisions[0]?.id || "";

  // Fetch categories for selected division
  const { data: categories = [] } = useQuery({
    queryKey: ["categories", activeDivisionId, viewedTournamentId],
    queryFn: async () => {
      let q: any = supabase
        .from("categories")
        .select("id, name, sort_order")
        .eq("division_id", activeDivisionId)
        .order("sort_order");
      if (viewedTournamentId) q = q.eq("tournament_id", viewedTournamentId);
      const { data } = await q;
      return data ?? [];
    },
    enabled: !!activeDivisionId,
    staleTime: 5 * 60_000,
  });

  // Fetch all goal_events with match category info for the active division AND active tournament
  const { data: goalEvents = [], isLoading } = useQuery({
    queryKey: ["goal-events-stats", activeDivisionId, viewedTournamentId],
    queryFn: async () => {
      const categoryIds = categories.map((c) => c.id);
      if (categoryIds.length === 0) return [];

      let q: any = supabase
        .from("goal_events")
        .select("scorer_player_id, assist_player_id, team_id, match_id, matches!inner(category_id, status, tournament_id)")
        .in("matches.category_id", categoryIds);
      if (viewedTournamentId) q = q.eq("matches.tournament_id", viewedTournamentId);
      const { data } = await q;
      return (data ?? []).filter((e: any) => !EXCLUDED_MATCH_IDS.has(e.match_id));
    },
    enabled: categories.length > 0,
    staleTime: 2 * 60_000,
  });

  // Fetch match_teams for closed/locked matches in active division AND active tournament to compute goals against
  const { data: matchTeamsData = [] } = useQuery({
    queryKey: ["valla-match-teams", activeDivisionId, viewedTournamentId],
    queryFn: async () => {
      const categoryIds = categories.map((c) => c.id);
      if (categoryIds.length === 0) return [];
      let q: any = supabase
        .from("match_teams")
        .select("match_id, team_id, matches!inner(category_id, status, tournament_id)")
        .in("matches.category_id", categoryIds)
        .in("matches.status", ["closed", "locked"]);
      if (viewedTournamentId) q = q.eq("matches.tournament_id", viewedTournamentId);
      const { data } = await q;
      return (data ?? []).filter((mt: any) => !EXCLUDED_MATCH_IDS.has(mt.match_id));
    },
    enabled: categories.length > 0,
    staleTime: 2 * 60_000,
  });

  // Fetch teams (with club) for the active division's categories AND active tournament
  const { data: divisionTeams = [] } = useQuery({
    queryKey: ["valla-teams", activeDivisionId, viewedTournamentId],
    queryFn: async () => {
      const categoryIds = categories.map((c) => c.id);
      if (categoryIds.length === 0) return [];
      let q: any = supabase
        .from("teams")
        .select("id, name, category_id, logo_url, clubs(name, logo_url)")
        .in("category_id", categoryIds);
      if (viewedTournamentId) q = q.eq("tournament_id", viewedTournamentId);
      const { data } = await q;
      return data ?? [];
    },
    enabled: categories.length > 0,
    staleTime: 5 * 60_000,
  });

  // Fetch ARQUERO rosters for these teams (no embed — players FK isn't declared)
  const divisionTeamIds = useMemo(() => divisionTeams.map((t: any) => t.id), [divisionTeams]);
  const { data: gkRosters = [] } = useQuery({
    queryKey: ["valla-gk-rosters", divisionTeamIds],
    queryFn: async () => {
      if (divisionTeamIds.length === 0) return [];
      const { data } = await supabase
        .from("rosters")
        .select("team_id, jersey_number, player_id")
        .in("team_id", divisionTeamIds)
        .eq("position", "ARQUERO");
      return data ?? [];
    },
    enabled: divisionTeamIds.length > 0,
    staleTime: 5 * 60_000,
  });

  // Fetch goalkeeper player profiles from players_public
  const gkPlayerIds = useMemo(
    () => Array.from(new Set(gkRosters.map((r: any) => r.player_id).filter(Boolean))),
    [gkRosters],
  );
  const { data: gkPlayers = [] } = useQuery({
    queryKey: ["valla-gk-players", gkPlayerIds],
    queryFn: async () => {
      if (gkPlayerIds.length === 0) return [];
      const { data } = await supabase
        .from("players_public")
        .select("id, first_name, last_name, jersey_number")
        .in("id", gkPlayerIds);
      return data ?? [];
    },
    enabled: gkPlayerIds.length > 0,
    staleTime: 5 * 60_000,
  });
  const gkPlayersMap = useMemo(() => {
    const m: Record<string, any> = {};
    gkPlayers.forEach((p: any) => (m[p.id] = p));
    return m;
  }, [gkPlayers]);

  // Collect unique player IDs
  const playerIds = useMemo(() => {
    const ids = new Set<string>();
    goalEvents.forEach((e: any) => {
      if (e.scorer_player_id) ids.add(e.scorer_player_id);
      if (e.assist_player_id) ids.add(e.assist_player_id);
    });
    return Array.from(ids);
  }, [goalEvents]);

  // Fetch player names from players_public
  const { data: players = [] } = useQuery({
    queryKey: ["stat-players", playerIds],
    queryFn: async () => {
      if (playerIds.length === 0) return [];
      const { data } = await supabase
        .from("players_public")
        .select("id, first_name, last_name, jersey_number")
        .in("id", playerIds);
      return data ?? [];
    },
    enabled: playerIds.length > 0,
    staleTime: 5 * 60_000,
  });

  const playersMap = useMemo(() => {
    const map: Record<string, { first_name: string; last_name: string; jersey_number: number | null }> = {};
    players.forEach((p: any) => {
      if (p.id) map[p.id] = p;
    });
    return map;
  }, [players]);

  // Collect unique team IDs from goal events
  const teamIds = useMemo(() => {
    const ids = new Set<string>();
    goalEvents.forEach((e: any) => {
      if (e.team_id) ids.add(e.team_id);
    });
    return Array.from(ids);
  }, [goalEvents]);

  // Fetch team names with club info
  const { data: teams = [] } = useQuery({
    queryKey: ["stat-teams", teamIds],
    queryFn: async () => {
      if (teamIds.length === 0) return [];
      const { data } = await supabase
        .from("teams")
        .select("id, name, club_id, logo_url, clubs(name, logo_url)")
        .in("id", teamIds);
      return data ?? [];
    },
    enabled: teamIds.length > 0,
    staleTime: 5 * 60_000,
  });

  const teamsMap = useMemo(() => {
    const map: Record<string, { teamName: string; clubName: string; logo: string | null }> = {};
    teams.forEach((t: any) => {
      map[t.id] = { teamName: t.name, clubName: t.clubs?.name ?? "", logo: t.logo_url ?? t.clubs?.logo_url ?? null };
    });
    return map;
  }, [teams]);

  // Compute stats per category + track player→team mapping
  const statsByCategory = useMemo(() => {
    const result: Record<string, { goals: Record<string, number>; assists: Record<string, number>; playerTeam: Record<string, string> }> = {};

    categories.forEach((c) => {
      result[c.id] = { goals: {}, assists: {}, playerTeam: {} };
    });

    goalEvents.forEach((e: any) => {
      const catId = e.matches?.category_id;
      if (!catId || !result[catId]) return;

      if (e.scorer_player_id) {
        result[catId].goals[e.scorer_player_id] = (result[catId].goals[e.scorer_player_id] || 0) + 1;
        if (e.team_id) result[catId].playerTeam[e.scorer_player_id] = e.team_id;
      }
      if (e.assist_player_id) {
        result[catId].assists[e.assist_player_id] = (result[catId].assists[e.assist_player_id] || 0) + 1;
        if (e.team_id) result[catId].playerTeam[e.assist_player_id] = e.team_id;
      }
    });

    return result;
  }, [goalEvents, categories]);

  // Build leaderboard for a category
  const buildLeaderboard = (categoryId: string) => {
    const catStats = statsByCategory[categoryId];
    if (!catStats) return [];

    const allPlayers = new Set([...Object.keys(catStats.goals), ...Object.keys(catStats.assists)]);
    const rows = Array.from(allPlayers).map((pid) => {
      const p = playersMap[pid];
      const goals = catStats.goals[pid] || 0;
      const assists = catStats.assists[pid] || 0;
      const teamId = catStats.playerTeam[pid];
      const team = teamId ? teamsMap[teamId] : undefined;
      return {
        playerId: pid,
        jersey: p?.jersey_number ?? 0,
        name: p ? `${p.first_name} ${p.last_name}` : "Jugador",
        clubName: team?.clubName || team?.teamName || "",
        teamName: team?.teamName || "",
        logo: team?.logo ?? null,
        goals,
        assists,
        points: goals + assists,
      };
    });

    return rows.sort((a, b) => b.points - a.points || b.goals - a.goals);
  };

  // Build "Valla Menos Vencida" ranking per category
  const buildVallaRanking = (categoryId: string) => {
    const teamsInCat = divisionTeams.filter((t: any) => t.category_id === categoryId);
    if (teamsInCat.length === 0) return [];

    const teamIdSet = new Set<string>(teamsInCat.map((t: any) => t.id));

    // match_id -> array of team_ids that participated (for closed/locked matches)
    const matchTeamsByMatch: Record<string, string[]> = {};
    matchTeamsData.forEach((mt: any) => {
      const cat = Array.isArray(mt.matches) ? mt.matches[0]?.category_id : mt.matches?.category_id;
      if (cat !== categoryId) return;
      if (!matchTeamsByMatch[mt.match_id]) matchTeamsByMatch[mt.match_id] = [];
      matchTeamsByMatch[mt.match_id].push(mt.team_id);
    });

    // Count goals against each team
    const goalsAgainst: Record<string, number> = {};
    teamsInCat.forEach((t: any) => (goalsAgainst[t.id] = 0));

    goalEvents.forEach((e: any) => {
      const teamsInMatch = matchTeamsByMatch[e.match_id];
      if (!teamsInMatch || teamsInMatch.length < 2) return;
      // Receiving team(s) = teams in this match other than the scoring team
      teamsInMatch.forEach((tid) => {
        if (tid !== e.team_id && teamIdSet.has(tid)) {
          goalsAgainst[tid] = (goalsAgainst[tid] ?? 0) + 1;
        }
      });
    });

    // Build goalkeeper map by team using players_public lookup
    const gkByTeam: Record<string, { jersey: number; name: string }[]> = {};
    gkRosters.forEach((r: any) => {
      const p = gkPlayersMap[r.player_id];
      if (!p) return;
      const jersey = r.jersey_number ?? p.jersey_number ?? 0;
      const name = `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim();
      if (!gkByTeam[r.team_id]) gkByTeam[r.team_id] = [];
      gkByTeam[r.team_id].push({ jersey, name });
    });
    Object.values(gkByTeam).forEach((arr) => arr.sort((a, b) => a.jersey - b.jersey));

    // Solo equipos que participaron (al menos 1 partido cerrado). Evita mostrar equipos
    // inscritos que no jugaron (ej. Stunder, Graco) con 0 goles en contra.
    const playedTeamIds = new Set<string>();
    Object.values(matchTeamsByMatch).forEach((ids) => ids.forEach((id) => playedTeamIds.add(id)));

    return teamsInCat
      .filter((t: any) => playedTeamIds.has(t.id))
      .map((t: any) => ({
        teamId: t.id,
        teamName: t.name,
        clubName: t.clubs?.name ?? "",
        logo: t.logo_url ?? t.clubs?.logo_url ?? null,
        goalsAgainst: goalsAgainst[t.id] ?? 0,
        goalkeepers: gkByTeam[t.id] ?? [],
      }))
      .sort((a, b) => a.goalsAgainst - b.goalsAgainst || a.teamName.localeCompare(b.teamName));
  };

  if (isLoading) {
    return (
      <div className="container py-8 flex justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="pb-10">
      <Seo
        title="Estadísticas del torneo | Fedepatin"
        description="Líderes en puntos, goles, asistencias y valla menos vencida del torneo de hockey en línea."
        path="/stats"
      />
      <PageHero icon={Star} title="Estadísticas" subtitle="Líderes del torneo" />
      <div className="container py-6 space-y-6">

      {/* Division selector */}
      <div className="max-w-xs">
        <Select value={activeDivisionId} onValueChange={setSelectedDivision}>
          <SelectTrigger>
            <SelectValue placeholder="Seleccionar División" />
          </SelectTrigger>
          <SelectContent>
            {divisions.map((d: any) => (
              <SelectItem key={d.id} value={d.id}>
                {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Category sections */}
      {categories.map((cat: any) => {
        const leaderboard = buildLeaderboard(cat.id);
        const hasData = leaderboard.length > 0;

        return (
          <div key={cat.id} className="space-y-3">
            <h2 className="text-xl font-display font-bold uppercase">{cat.name}</h2>

            {!hasData ? (
              <Card>
                <CardContent className="py-6 text-center text-muted-foreground text-sm">
                  Sin estadísticas registradas aún
                </CardContent>
              </Card>
            ) : (
              <Tabs defaultValue="points">
                <TabsList>
                  <TabsTrigger value="points" className="flex items-center gap-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow">
                    <Star className="h-4 w-4" /> Puntos
                  </TabsTrigger>
                  <TabsTrigger value="goals" className="flex items-center gap-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow">
                    <Target className="h-4 w-4" /> Goles
                  </TabsTrigger>
                  <TabsTrigger value="assists" className="flex items-center gap-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow">
                    <Crosshair className="h-4 w-4" /> Asistencias
                  </TabsTrigger>
                  <TabsTrigger value="valla" className="flex items-center gap-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow">
                    <Shield className="h-4 w-4" /> Valla Menos Vencida
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="points">
                  <StatsTable
                    title="Líderes de Puntos"
                    data={leaderboard.map((s, i) => ({ ...s, rank: i + 1 }))}
                    sortBy="points"
                  />
                </TabsContent>

                <TabsContent value="goals">
                  <StatsTable
                    title="Líderes de Goles"
                    data={[...leaderboard]
                      .sort((a, b) => b.goals - a.goals || b.points - a.points)
                      .map((s, i) => ({ ...s, rank: i + 1 }))}
                    sortBy="goals"
                  />
                </TabsContent>

                <TabsContent value="assists">
                  <StatsTable
                    title="Líderes de Asistencias"
                    data={[...leaderboard]
                      .sort((a, b) => b.assists - a.assists || b.points - a.points)
                      .map((s, i) => ({ ...s, rank: i + 1 }))}
                    sortBy="assists"
                  />
                </TabsContent>

                <TabsContent value="valla">
                  <VallaTable data={buildVallaRanking(cat.id)} />
                </TabsContent>
              </Tabs>
            )}
          </div>
        );
      })}
      </div>
    </div>
  );
}

function StatsTable({ title, data, sortBy }: { title: string; data: any[]; sortBy: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-display uppercase">{title}</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground text-xs">
              <th className="text-left py-2 px-1">#</th>
              <th className="text-left py-2 px-1">Jugador</th>
              <th className={`text-center py-2 px-1 ${sortBy === "goals" ? "font-bold" : ""}`}>G</th>
              <th className={`text-center py-2 px-1 ${sortBy === "assists" ? "font-bold" : ""}`}>A</th>
              <th className={`text-center py-2 px-1 ${sortBy === "points" ? "font-bold" : ""}`}>Pts</th>
            </tr>
          </thead>
          <tbody>
            {data.slice(0, 20).map((s: any, i: number) => (
              <tr key={i} className="border-b last:border-0">
                <td className="py-2 px-1 text-muted-foreground">{s.rank}</td>
                <td className="py-2 px-1">
                  <div className="flex items-center gap-2">
                    <TeamShield name={s.teamName || s.clubName} logo={s.logo} />
                    <div className="min-w-0">
                      <div className="font-medium">
                        {s.jersey ? `#${s.jersey} ` : ""}
                        {s.name}
                      </div>
                      {s.clubName && (
                        <div className="text-xs text-muted-foreground">{s.clubName}</div>
                      )}
                    </div>
                  </div>
                </td>
                <td className={`text-center py-2 px-1 ${sortBy === "goals" ? "font-bold" : ""}`}>{s.goals}</td>
                <td className={`text-center py-2 px-1 ${sortBy === "assists" ? "font-bold" : ""}`}>{s.assists}</td>
                <td className={`text-center py-2 px-1 ${sortBy === "points" ? "font-bold" : ""}`}>{s.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function VallaTable({ data }: { data: any[] }) {
  if (data.length === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-center text-muted-foreground text-sm">
          Sin datos registrados aún
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-display uppercase">Valla Menos Vencida</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground text-xs">
              <th className="text-left py-2 px-1 w-10">#</th>
              <th className="text-left py-2 px-1">Equipo</th>
              <th className="text-center py-2 px-1 font-bold w-16">GC</th>
            </tr>
          </thead>
          <tbody>
            {data.map((t: any, i: number) => (
              <tr key={t.teamId} className="border-b last:border-0 align-top">
                <td className="py-2 px-1 text-muted-foreground">{i + 1}</td>
                <td className="py-2 px-1">
                  <div className="flex items-start gap-2">
                  <TeamShield name={t.teamName} logo={t.logo} />
                  <div className="min-w-0">
                  <div className="font-medium">{t.teamName}</div>
                  {t.clubName && t.clubName !== t.teamName && (
                    <div className="text-xs text-muted-foreground">{t.clubName}</div>
                  )}
                  {t.goalkeepers.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5">
                      {t.goalkeepers.map((gk: any, idx: number) => (
                        <span key={idx} className="text-xs text-muted-foreground">
                          {gk.jersey ? `#${gk.jersey} ` : ""}
                          {gk.name}
                        </span>
                      ))}
                    </div>
                  )}
                  </div>
                  </div>
                </td>
                <td className="text-center py-2 px-1 font-bold">{t.goalsAgainst}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
