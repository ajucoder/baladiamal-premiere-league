import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { HomePage } from './pages/HomePage';
import { LiveScoresPage } from './pages/LiveScoresPage';
import { MatchesPage } from './pages/MatchesPage';
import { MatchCentrePage } from './pages/MatchCentrePage';
import { TeamsPage } from './pages/TeamsPage';
import { TeamDetailsPage } from './pages/TeamDetailsPage';
import { PlayersPage } from './pages/PlayersPage';
import { PlayerProfilePage } from './pages/PlayerProfilePage';
import { PointsTablePage } from './pages/PointsTablePage';
import { StatsPage } from './pages/StatsPage';
import { RecordsPage } from './pages/RecordsPage';
import { TournamentPage } from './pages/TournamentPage';
import { NewsPage } from './pages/NewsPage';
import { NewsDetailsPage } from './pages/NewsDetailsPage';
import { GalleryPage } from './pages/GalleryPage';
import { HighlightsPage } from './pages/HighlightsPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ScorerDashboardPage } from './pages/ScorerDashboardPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          {/* All 24 Required Pages */}
          <Route path="/" element={<HomePage />} />
          <Route path="/live" element={<LiveScoresPage />} />
          <Route path="/matches" element={<MatchesPage />} />
          <Route
            path="/matches/upcoming"
            element={
              <MatchesPage
                defaultFilter="UPCOMING"
                title="Upcoming Fixtures"
                subtitle="Scheduled clashes across Baladiamal International Arena and partner venues."
              />
            }
          />
          <Route
            path="/matches/results"
            element={
              <MatchesPage
                defaultFilter="COMPLETED"
                title="Recent Results"
                subtitle="Official outcomes and links to complete ball-by-ball scorecards."
              />
            }
          />
          <Route path="/matches/:id" element={<MatchCentrePage />} />
          <Route path="/teams" element={<TeamsPage />} />
          <Route path="/teams/:id" element={<TeamDetailsPage />} />
          <Route path="/players" element={<PlayersPage />} />
          <Route path="/players/:id" element={<PlayerProfilePage />} />
          <Route path="/points-table" element={<PointsTablePage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/records" element={<RecordsPage />} />
          <Route path="/tournament" element={<TournamentPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/news/:id" element={<NewsDetailsPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/highlights" element={<HighlightsPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/scorer" element={<ScorerDashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
