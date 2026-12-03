import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { TerminalPage } from './pages/TerminalPage';
import { ScreenerPage } from './pages/ScreenerPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { NewsPage } from './pages/NewsPage';
import { CalendarPage } from './pages/CalendarPage';
import { AlertsPage } from './pages/AlertsPage';
import { SettingsPage } from './pages/SettingsPage';
import { useAuthStore } from './stores/authStore';
import { applyTheme, useUiStore } from './stores/uiStore';
import { useAlertsEngine, useMarketFeed, usePaperSync } from './hooks/appHooks';

function AppBootstrap() {
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const user = useAuthStore((state) => state.user);
  const preferences = useUiStore((state) => state.preferences);
  const hydrateServerPreferences = useUiStore((state) => state.hydrateServerPreferences);

  useMarketFeed();
  useAlertsEngine();
  usePaperSync();

  useEffect(() => {
    applyTheme(preferences);
  }, [preferences]);

  useEffect(() => {
    void bootstrap();
    // Run once on application boot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (user?.preferences) hydrateServerPreferences(user.preferences);
  }, [user, hydrateServerPreferences]);

  return null;
}

export default function App() {
  return (
    <>
      <AppBootstrap />
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<TerminalPage />} />
          <Route path="screener" element={<ScreenerPage />} />
          <Route path="portfolio" element={<PortfolioPage />} />
          <Route path="news" element={<NewsPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}
