// Pure timer logic: no DOM and no clock of its own, so every call receives the current time in ms.

export const DEFAULTS = { focus: 25, short: 5, long: 15, cycles: 4, autoStart: false, muteBreaks: false }
export const LIMITS = { focus: [1, 180], short: [1, 180], long: [1, 180], cycles: [1, 12] }

export function cleanSettings(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const out = { ...DEFAULTS }
  for (const [key, [min, max]] of Object.entries(LIMITS)) {
    const value = Math.round(Number(source[key]))
    if (source[key] !== null && source[key] !== '' && Number.isFinite(value)) out[key] = Math.min(max, Math.max(min, value))
  }
  for (const key of ['autoStart', 'muteBreaks']) if (typeof source[key] === 'boolean') out[key] = source[key]
  return out
}

export class Timer {
  constructor(settings) {
    this.settings = cleanSettings(settings)
    this.done = 0 // focus sessions finished since the last long break
    this.enter('focus')
  }

  get running() { return this.endsAt !== null }

  enter(phase) {
    this.phase = phase
    this.total = this.settings[phase] * 60000
    this.left = this.total
    this.endsAt = null
  }

  remaining(now) { return this.running ? Math.max(0, this.endsAt - now) : this.left }

  start(now) { if (!this.running) this.endsAt = now + this.left }

  pause(now) {
    this.left = this.remaining(now)
    this.endsAt = null
  }

  reset() { this.enter(this.phase) }

  /** Moves on without counting an unfinished focus session. */
  skip() { this.next() }

  next() {
    if (this.phase === 'focus') this.enter(this.done >= this.settings.cycles ? 'long' : 'short')
    else {
      if (this.phase === 'long') this.done = 0
      this.enter('focus')
    }
  }

  /** Returns the phase that has just ended, or null. */
  tick(now) {
    if (!this.running || now < this.endsAt) return null
    const ended = this.phase
    if (ended === 'focus') this.done += 1
    this.next()
    if (this.settings.autoStart) this.start(now)
    return ended
  }

  /** A phase already under way keeps its length; the new one applies from the next time. */
  configure(settings) {
    this.settings = cleanSettings(settings)
    if (!this.running && this.left === this.total) this.enter(this.phase)
  }
}
