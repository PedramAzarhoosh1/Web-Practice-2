import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDeadline } from '../domain/timing'
import { watchDeadline } from './watchDeadline'

afterEach(() => { vi.useRealTimers() })

describe('deadline watcher', () => {
  it('reports real remaining time and expires once, even if repeatedly checked', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const onTick = vi.fn()
    const onExpire = vi.fn()
    const watcher = watchDeadline(createDeadline('s', 'c', 0), onTick, onExpire)
    expect(onTick).toHaveBeenLastCalledWith(15)
    vi.advanceTimersByTime(10_000)
    expect(onTick).toHaveBeenLastCalledWith(5)
    vi.advanceTimersByTime(5_000)
    watcher.check()
    vi.advanceTimersByTime(20_000)
    expect(onExpire).toHaveBeenCalledTimes(1)
    watcher.stop()
  })

  it('detects expiration immediately after a hidden-tab wall-clock jump', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const onExpire = vi.fn()
    const watcher = watchDeadline(createDeadline('s', 'c', 0), () => {}, onExpire)
    // No interval ticks occurred while suspended. Visibility/focus calls check.
    vi.setSystemTime(60_000)
    watcher.check()
    expect(onExpire).toHaveBeenCalledTimes(1)
    watcher.stop()
  })

  it('cleans up intervals and prevents callbacks after disposal, including a StrictMode-style restart', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const timer = createDeadline('s', 'c', 0)
    const onExpire = vi.fn()
    const old = watchDeadline(timer, () => {}, onExpire)
    old.stop()
    expect(vi.getTimerCount()).toBe(0)
    vi.setSystemTime(10_000)
    old.check()
    const onTick = vi.fn()
    const fresh = watchDeadline(timer, onTick, onExpire)
    expect(onTick).toHaveBeenLastCalledWith(5)
    vi.advanceTimersByTime(5_000)
    expect(onExpire).toHaveBeenCalledTimes(1)
    fresh.stop()
    expect(vi.getTimerCount()).toBe(0)
  })
})
