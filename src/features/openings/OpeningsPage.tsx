import { Route, Routes } from 'react-router-dom'
import OpeningDetail from './OpeningDetail'
import OpeningsList from './OpeningsList'
import ReviewSession from './ReviewSession'
import '../play-bot/play-bot.css'
import './openings.css'

/** Eröffnungstrainer: Übersicht unter /learn/openings, Detail unter /learn/openings/:id */
export default function OpeningsPage() {
  return (
    <Routes>
      <Route index element={<OpeningsList />} />
      <Route path="wiederholen" element={<ReviewSession />} />
      <Route path=":id" element={<OpeningDetail />} />
    </Routes>
  )
}
