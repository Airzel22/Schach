import { Route, Routes } from 'react-router-dom'
import Basics from './Basics'
import Drill from './Drill'
import NotationHome from './NotationHome'
import '../play-bot/play-bot.css'
import '../openings/openings.css'
import './notation.css'

/** Notationstrainer unter /learn/notation: Grundlagen + vier Übungsspiele. */
export default function NotationPage() {
  return (
    <Routes>
      <Route index element={<NotationHome />} />
      <Route path="basics" element={<Basics />} />
      <Route path="find" element={<Drill key="find" mode="find" />} />
      <Route path="name" element={<Drill key="name" mode="name" />} />
      <Route path="read" element={<Drill key="read" mode="read" />} />
      <Route path="play" element={<Drill key="play" mode="play" />} />
    </Routes>
  )
}
