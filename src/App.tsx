import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './app/Layout'
import HomePage from './app/HomePage'
import { AuthProvider } from './features/auth'
import { registerOnlineRecorder } from './features/analysis/recorder'
import { AppearanceSync } from './features/settings'

// Jedes Feature wird als eigener Chunk geladen
const PlayBotPage = lazy(() => import('./features/play-bot/PlayBotPage'))
const OnlinePage = lazy(() => import('./features/multiplayer/OnlinePage'))
const OpeningsPage = lazy(() => import('./features/openings/OpeningsPage'))
const RatingsPage = lazy(() => import('./features/ratings/RatingsPage'))
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'))
const NotationPage = lazy(() => import('./features/notation/NotationPage'))
const PuzzlesPage = lazy(() => import('./features/puzzles/PuzzlesPage'))
const MatesPage = lazy(() => import('./features/puzzles/MatesPage'))

const AnalysisPage = lazy(() => import('./features/analysis/AnalysisPage'))
const StatsPage = lazy(() => import('./features/stats/StatsPage'))

// Beendete Online-Partien automatisch für Analyse und Statistik speichern
registerOnlineRecorder()

export default function App() {
  return (
    <AuthProvider>
      <AppearanceSync />
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Suspense fallback={<div className="page muted">Lädt…</div>}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="play/bot" element={<PlayBotPage />} />
              <Route path="play/online/*" element={<OnlinePage />} />
              <Route path="learn/openings/*" element={<OpeningsPage />} />
              <Route path="learn/notation/*" element={<NotationPage />} />
              <Route path="profile/*" element={<RatingsPage />} />
              <Route path="analysis/*" element={<AnalysisPage />} />
              <Route path="stats" element={<StatsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="train/puzzles/*" element={<PuzzlesPage />} />
              <Route path="train/mates/*" element={<MatesPage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  )
}
