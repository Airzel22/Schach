// Öffentliche Schnittstelle des Ratings-Moduls (für Multiplayer & Co.)
export * from './elo'
export * from './glicko2'
export * from './categories'
export type * from './types'
export { recordGameResult, ensureUserProfile, getUserProfile, type RecordResult } from './ratingService'
