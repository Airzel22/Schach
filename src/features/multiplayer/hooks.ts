import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth, type UserProfile } from '../auth'
import { DEFAULT_RATING } from '../ratings/elo'
import * as api from './api'
import { tcCategory, tcKey } from './timeControls'
import type { Friendship, OnlineGame, QueueEntry, TimeControl } from './types'
import { syncServerTime } from './serverTime'

/** Angemeldeter Spieler in der Form, die die API braucht. */
export function useMe(): api.Me | null {
  const { user, profile } = useAuth()
  return useMemo(
    () => (user ? { uid: user.uid, name: profile?.displayName ?? user.displayName ?? 'Spieler' } : null),
    [user, profile?.displayName],
  )
}

/** Serverzeit einmal pro Sitzung abgleichen, sobald jemand angemeldet ist. */
export function useServerTimeSync() {
  const { user } = useAuth()
  useEffect(() => {
    if (user) syncServerTime(user.uid)
  }, [user])
}

/**
 * Rating für die Partiesuche. Liest `profile.ratings[Kategorie]` (Zahl oder { rating }),
 * sobald das Ratings-Modul es schreibt; sonst Startwert.
 */
export function ratingFor(profile: UserProfile | null, tc: TimeControl): number {
  const ratings = profile?.ratings as Record<string, unknown> | undefined
  const r = ratings?.[tcCategory(tc).toLowerCase()] ?? ratings?.[tcCategory(tc)]
  if (typeof r === 'number') return r
  if (r && typeof r === 'object' && typeof (r as { rating?: unknown }).rating === 'number') return (r as { rating: number }).rating
  return DEFAULT_RATING
}

export function useFriendships() {
  const { user } = useAuth()
  const [list, setList] = useState<Friendship[]>([])
  useEffect(() => {
    if (!user) return
    return api.watchFriendships(user.uid, setList)
  }, [user])
  const uid = user?.uid
  return useMemo(() => {
    const other = (f: Friendship) => (f.users[0] === uid ? f.users[1] : f.users[0])
    const entry = (f: Friendship) => ({ id: f.id, uid: other(f), name: f.names?.[other(f)] ?? 'Unbekannt', since: f.createdAt })
    return {
      friends: list.filter((f) => f.status === 'accepted').map(entry),
      incoming: list.filter((f) => f.status === 'pending' && f.to === uid).map(entry),
      outgoing: list.filter((f) => f.status === 'pending' && f.from === uid).map(entry),
    }
  }, [list, uid])
}

export function useIncomingChallenges() {
  const { user } = useAuth()
  const [games, setGames] = useState<OnlineGame[]>([])
  useEffect(() => {
    if (!user) return
    return api.watchIncomingChallenges(user.uid, setGames)
  }, [user])
  return games
}

export function useMyGames() {
  const { user } = useAuth()
  const [games, setGames] = useState<OnlineGame[]>([])
  useEffect(() => {
    if (!user) return
    return api.watchMyGames(user.uid, setGames)
  }, [user])
  return games
}

/**
 * Partiesuche: Eintrag in der Warteschlange, Herzschlag, regelmäßige Paarungsversuche.
 * `onMatched` wird mit der neuen gameId aufgerufen.
 */
export function useMatchmaking(onMatched: (gameId: string) => void) {
  const me = useMe()
  const [searching, setSearching] = useState<{ tc: TimeControl; rated: boolean; since: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { profile } = useAuth()
  const matchedRef = useRef(onMatched)
  useEffect(() => {
    matchedRef.current = onMatched
  })

  useEffect(() => {
    if (!searching || !me) return
    let stopped = false
    let entry: QueueEntry | null = null
    const rating = ratingFor(profile, searching.tc)
    const unsubs: (() => void)[] = []

    const attempt = async () => {
      if (stopped || !entry || entry.gameId) return
      const id = await api.tryMatch(me, entry)
      if (id && !stopped) finish(id)
    }
    const finish = (id: string) => {
      if (stopped) return
      stopped = true
      api.leaveQueue(me.uid).catch(() => {})
      setSearching(null)
      matchedRef.current(id)
    }

    api
      .enterQueue(me, searching.tc, searching.rated, rating)
      .then(() => {
        if (stopped) return
        unsubs.push(
          api.watchQueueEntry(me.uid, (e) => {
            entry = e
            if (e?.gameId) finish(e.gameId)
          }),
        )
        // Etwas zufälliger Takt, damit zwei Suchende nicht gleichzeitig paaren wollen
        const t = setInterval(() => {
          attempt()
        }, 2500 + Math.random() * 1000)
        const hb = setInterval(() => {
          api.heartbeat(me.uid).catch(() => {})
        }, api.HEARTBEAT_INTERVAL)
        unsubs.push(() => clearInterval(t), () => clearInterval(hb))
        setTimeout(() => {
          attempt()
        }, 300)
      })
      .catch((e) => {
        setError(String(e?.message ?? e))
        setSearching(null)
      })

    const onUnload = () => {
      api.leaveQueue(me.uid)
    }
    window.addEventListener('beforeunload', onUnload)

    return () => {
      window.removeEventListener('beforeunload', onUnload)
      unsubs.forEach((u) => u())
      if (!stopped) {
        stopped = true
        api.leaveQueue(me.uid).catch(() => {})
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching, me?.uid])

  return {
    searching,
    error,
    start: (tc: TimeControl, rated: boolean) => {
      setError(null)
      setSearching({ tc, rated, since: Date.now() })
    },
    cancel: () => setSearching(null),
    key: searching ? tcKey(searching.tc) : null,
  }
}

/** Sekundentakt für Uhren und Wartezeiten. */
export function useTicker(active: boolean, ms = 100) {
  const [, setN] = useState(0)
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setN((n) => n + 1), ms)
    return () => clearInterval(t)
  }, [active, ms])
}
