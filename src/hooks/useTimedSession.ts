import { useEffect, useRef, useState } from 'react'
import type { StudySession } from '../domain/models'
import { createDeadline } from '../domain/timing'
import type { CardDeadline } from '../domain/timing'
import { watchDeadline } from '../timing/watchDeadline'

export function useTimedSession(session: StudySession | null, onExpire: (deadline: CardDeadline) => void) {
  const deadline = useRef<CardDeadline | null>(null)
  const expire = useRef(onExpire)
  useEffect(() => { expire.current = onExpire }, [onExpire])
  const [countdown, setCountdown] = useState<{ sessionId: string; cardId: string; seconds: number } | null>(null)
  const sessionId = session?.status === 'active' && session.mode === 'timed' ? session.id : null
  const cardId = session?.status === 'active' && session.mode === 'timed' ? session.currentCardId : null

  function deadlineFor(expectedSession: string, expectedCard: string): CardDeadline | undefined {
    const current = deadline.current
    if (current?.sessionId === expectedSession && current.cardId === expectedCard) return current
    return undefined
  }

  useEffect(() => {
    if (sessionId === null || cardId === null) {
      deadline.current = null
      return
    }
    // Keep an existing token across StrictMode effect cleanup/setup and reveal.
    const current = deadline.current
    const timer = current?.sessionId === sessionId && current.cardId === cardId
      ? current : createDeadline(sessionId, cardId, Date.now())
    deadline.current = timer
    const watcher = watchDeadline(timer,
      seconds => setCountdown(previous => previous?.sessionId === sessionId && previous.cardId === cardId && previous.seconds === seconds
        ? previous : { sessionId, cardId, seconds }),
      () => expire.current(timer))
    document.addEventListener('visibilitychange', watcher.check)
    window.addEventListener('focus', watcher.check)
    return () => {
      watcher.stop()
      document.removeEventListener('visibilitychange', watcher.check)
      window.removeEventListener('focus', watcher.check)
    }
  }, [sessionId, cardId])

  return {
    deadlineFor,
    remainingSeconds: sessionId === null ? null
      : countdown?.sessionId === sessionId && countdown.cardId === cardId ? countdown.seconds : 15,
  }
}
