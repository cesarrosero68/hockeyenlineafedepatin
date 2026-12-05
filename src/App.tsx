import { lazy, Suspense } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { TournamentProvider } from "@/contexts/TournamentContext";
import { useRealtimeUpdates } from "@/hooks/use-realtime";
import PublicLayout from "@/components/PublicLayout";

// Lazy-loaded pages for code splitting
const Index = lazy(() => import("./pages/Index"));
const Teams = lazy(() => import("./pages/Teams"));
const Schedule = lazy(() => import("./pages/Schedule"));
const Standings = lazy(() => import("./pages/Standings"));
const Stats = lazy(() => import("./pages/Stats"));
const FairPlay = lazy(() => import("./pages/FairPlay"));
const MatchDetail = lazy(() => import("./pages/MatchDetail"));
const Podium = lazy(() => import("./pages/Podium"));
const FinalStandings = lazy(() => import("./pages/FinalStandings"));
const Editions = lazy(() => import("./pages/Editions"));
const Login = lazy(() => import("./pages/Login"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminHome = lazy(() => import("./pages/admin/AdminHome"));
const AdminMatches = lazy(() => import("./pages/admin/AdminMatches"));
const AdminDivisions = lazy(() => import("./pages/admin/AdminDivisions"));
const AdminClubs = lazy(() => import("./pages/admin/AdminClubs"));
const AdminTeams = lazy(() => import("./pages/admin/AdminTeams"));
const AdminPlayers = lazy(() => import("./pages/admin/AdminPlayers"));
const AdminAudit = lazy(() => import("./pages/admin/AdminAudit"));
const AdminUpload = lazy(() => import("./pages/admin/AdminUpload"));
const AdminAppearance = lazy(() => import("./pages/admin/AdminAppearance"));
const AdminExport = lazy(() => import("./pages/admin/AdminExport"));
const AdminTournaments = lazy(() => import("./pages/admin/AdminTournaments"));
const AdminAwards = lazy(() => import("./pages/admin/AdminAwards"));
const AdminSponsors = lazy(() => import("./pages/admin/AdminSponsors"));
const AdminProtocols = lazy(() => import("./pages/admin/AdminProtocols"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      retry: 2,
    },
  },
});

function PageLoader() {
  return (
    <div className="flex justify-center items-center py-20">
      <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
    </div>
  );
}

function RealtimeProvider({ children }: { children: React.ReactNode }) {
  useRealtimeUpdates();
  return <>{children}</>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <TournamentProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <RealtimeProvider>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Public Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<Index />} />
                  <Route path="/teams" element={<Teams />} />
                  <Route path="/schedule" element={<Schedule />} />
                  <Route path="/standings" element={<Standings />} />
                  <Route path="/stats" element={<Stats />} />
                  <Route path="/fair-play" element={<FairPlay />} />
                  <Route path="/podium" element={<Podium />} />
                  <Route path="/final-standings" element={<FinalStandings />} />
                  <Route path="/editions" element={<Editions />} />
                  <Route path="/match/:id" element={<MatchDetail />} />

                  {/* Admin Routes */}
                  <Route path="/admin" element={<AdminDashboard />}>
                    <Route index element={<AdminHome />} />
                    <Route path="matches" element={<AdminMatches />} />
                    <Route path="divisions" element={<AdminDivisions />} />
                    <Route path="clubs" element={<AdminClubs />} />
                    <Route path="teams" element={<AdminTeams />} />
                    <Route path="players" element={<AdminPlayers />} />
                    <Route path="audit" element={<AdminAudit />} />
                    <Route path="upload" element={<AdminUpload />} />
                    <Route path="appearance" element={<AdminAppearance />} />
                    <Route path="export" element={<AdminExport />} />
                    <Route path="tournaments" element={<AdminTournaments />} />
                    <Route path="awards" element={<AdminAwards />} />
                    <Route path="sponsors" element={<AdminSponsors />} />
                    <Route path="protocols" element={<AdminProtocols />} />
                  </Route>
                </Route>

                <Route path="/login" element={<Login />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            </RealtimeProvider>
          </BrowserRouter>
        </TournamentProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
import { lazy, Suspense } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { TournamentProvider } from "@/contexts/TournamentContext";
import { useRealtimeUpdates } from "@/hooks/use-realtime";
import PublicLayout from "@/components/PublicLayout";

// Lazy-loaded pages for code splitting
const Index = lazy(() => import("./pages/Index"));
const Teams = lazy(() => import("./pages/Teams"));
const Schedule = lazy(() => import("./pages/Schedule"));
const Standings = lazy(() => import("./pages/Standings"));
const Stats = lazy(() => import("./pages/Stats"));
const FairPlay = lazy(() => import("./pages/FairPlay"));
const MatchDetail = lazy(() => import("./pages/MatchDetail"));
const Podium = lazy(() => import("./pages/Podium"));
const Editions = lazy(() => import("./pages/Editions"));
const Login = lazy(() => import("./pages/Login"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminHome = lazy(() => import("./pages/admin/AdminHome"));
const AdminMatches = lazy(() => import("./pages/admin/AdminMatches"));
const AdminDivisions = lazy(() => import("./pages/admin/AdminDivisions"));
const AdminClubs = lazy(() => import("./pages/admin/AdminClubs"));
const AdminTeams = lazy(() => import("./pages/admin/AdminTeams"));
const AdminPlayers = lazy(() => import("./pages/admin/AdminPlayers"));
const AdminAudit = lazy(() => import("./pages/admin/AdminAudit"));
const AdminUpload = lazy(() => import("./pages/admin/AdminUpload"));
const AdminAppearance = lazy(() => import("./pages/admin/AdminAppearance"));
const AdminExport = lazy(() => import("./pages/admin/AdminExport"));
const AdminTournaments = lazy(() => import("./pages/admin/AdminTournaments"));
const AdminAwards = lazy(() => import("./pages/admin/AdminAwards"));
const AdminSponsors = lazy(() => import("./pages/admin/AdminSponsors"));
const AdminProtocols = lazy(() => import("./pages/admin/AdminProtocols"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      retry: 2,
    },
  },
});

function PageLoader() {
  return (
    <div className="flex justify-center items-center py-20">
      <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
    </div>
  );
}

function RealtimeProvider({ children }: { children: React.ReactNode }) {
  useRealtimeUpdates();
  return <>{children}</>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <TournamentProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <RealtimeProvider>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Public Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<Index />} />
                  <Route path="/teams" element={<Teams />} />
                  <Route path="/schedule" element={<Schedule />} />
                  <Route path="/standings" element={<Standings />} />
                  <Route path="/stats" element={<Stats />} />
                  <Route path="/fair-play" element={<FairPlay />} />
                  <Route path="/podium" element={<Podium />} />
                  <Route path="/editions" element={<Editions />} />
                  <Route path="/match/:id" element={<MatchDetail />} />

                  {/* Admin Routes */}
                  <Route path="/admin" element={<AdminDashboard />}>
                    <Route index element={<AdminHome />} />
                    <Route path="matches" element={<AdminMatches />} />
                    <Route path="divisions" element={<AdminDivisions />} />
                    <Route path="clubs" element={<AdminClubs />} />
                    <Route path="teams" element={<AdminTeams />} />
                    <Route path="players" element={<AdminPlayers />} />
                    <Route path="audit" element={<AdminAudit />} />
                    <Route path="upload" element={<AdminUpload />} />
                    <Route path="appearance" element={<AdminAppearance />} />
                    <Route path="export" element={<AdminExport />} />
                    <Route path="tournaments" element={<AdminTournaments />} />
                    <Route path="awards" element={<AdminAwards />} />
                    <Route path="sponsors" element={<AdminSponsors />} />
                    <Route path="protocols" element={<AdminProtocols />} />
                  </Route>
                </Route>

                <Route path="/login" element={<Login />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            </RealtimeProvider>
          </BrowserRouter>
        </TournamentProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
