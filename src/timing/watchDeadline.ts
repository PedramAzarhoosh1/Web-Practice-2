import type { CardDeadline } from '../domain/timing'
import { secondsRemaining } from '../domain/timing'

/** Polls wall time, so throttled callbacks never extend the deadline. */
export function watchDeadline(
  deadline: CardDeadline,
  onTick: (seconds: number) => void,
  onExpire: () => void,
  now: () => number = Date.now,
) {
  let stopped = false
  let expired = false
  function check() {
    if (stopped || expired) return
    const time = now()
    onTick(secondsRemaining(deadline, time))
    if (time >= deadline.expiresAt) {
      expired = true
      onExpire()
    }
  }
  const interval = setInterval(check, 100)
  check()
  return {
    check,
    stop: () => { stopped = true; clearInterval(interval) },
  }
}
