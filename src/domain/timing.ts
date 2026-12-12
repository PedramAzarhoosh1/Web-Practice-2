export const CARD_DURATION_MS = 15_000

/** Runtime only: never store a deadline in LocalStorage. */
export interface CardDeadline {
  readonly sessionId: string
  readonly cardId: string
  readonly expiresAt: number
}

export function createDeadline(sessionId: string, cardId: string, now: number): CardDeadline {
  return { sessionId, cardId, expiresAt: now + CARD_DURATION_MS }
}

export function secondsRemaining(deadline: CardDeadline, now: number): number {
  return Math.max(0, Math.min(15, Math.ceil((deadline.expiresAt - now) / 1000)))
}
