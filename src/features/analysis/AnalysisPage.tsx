import { Route, Routes, useParams } from 'react-router-dom'
import AnalysisView from './AnalysisView'
import GamesList from './GamesList'
import '../play-bot/play-bot.css'
import './analysis.css'

/** Partieanalyse: Übersicht unter /analysis, einzelne Partie unter /analysis/:id (optional ?ply=N). */
export default function AnalysisPage() {
  return (
    <Routes>
      <Route index element={<GamesList />} />
      <Route path=":id" element={<KeyedView />} />
    </Routes>
  )
}

/** Neue Partie = frischer Zustand (Cursor, Variante, Weiterspielen). */
function KeyedView() {
  const { id } = useParams()
  return <AnalysisView key={id} />
}
