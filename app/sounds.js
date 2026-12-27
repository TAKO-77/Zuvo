// The sounds are recordings in audio/, all public domain or CC0. The README lists their authors.
// When a recording repeats, its start plays over its last `overlap` seconds, so there is no gap.
// Most are cross-faded there. With `rings`, the last notes die away by themselves and the first ones keep their attack.
export const SOUNDS = [
  { id: 'rain', overlap: 5 },
  { id: 'waves', overlap: 5 },
  { id: 'fire', overlap: 2 },
  { id: 'piano', overlap: 3.5, rings: true },
  { id: 'jazz', overlap: 2.56, rings: true }, // one beat after the last chord
  { id: 'lofi', overlap: 6.976 }, // starts again on bar 48, over the part without drums
  { id: 'ambient', overlap: 8.6 },
]

const hz = midi => 440 * 2 ** ((midi - 69) / 12)

function gain(ctx, value, out) {
  const node = ctx.createGain()
  node.gain.value = value
  node.connect(out)
  return node
}

function tone(ctx, out, { frequency, at, length, level }) {
  const osc = ctx.createOscillator(), env = ctx.createGain()
  osc.frequency.value = frequency
  env.gain.setValueAtTime(0, at)
  env.gain.linearRampToValueAtTime(level, at + 0.01)
  env.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(env).connect(out)
  osc.start(at)
  osc.stop(at + length + 0.05)
}

const RISE = Float32Array.from({ length: 65 }, (_, i) => Math.sin(i / 64 * Math.PI / 2))
const FALL = RISE.slice().reverse()

/** Streams a recording for ever, taking turns between two players. Decoding it whole would take over 100 MB. */
function recording(ctx, out, { id, overlap, rings }) {
  const players = [0, 1].map(() => {
    const audio = new Audio(`audio/${id}.ogg`), level = gain(ctx, 1, out)
    ctx.createMediaElementSource(audio).connect(level)
    return { audio, level: level.gain }
  })
  let current = 0, due = 0
  const start = () => players[current].audio.play().catch(() => {}) // rejects when stopped before it has loaded
  const ramp = (level, shape, seconds) => {
    level.cancelScheduledValues(ctx.currentTime)
    level.setValueCurveAtTime(shape, ctx.currentTime, seconds)
  }
  const swap = (left, late) => {
    const old = players[current]
    current = 1 - current
    const next = players[current]
    // Being called a little late would shift the beat, so a faded start skips that much.
    next.audio.currentTime = rings ? 0 : late
    if (!rings && left > 0.05) {
      ramp(old.level, FALL, left)
      ramp(next.level, RISE, left)
    } else {
      next.level.cancelScheduledValues(ctx.currentTime)
      next.level.value = 1
    }
    start()
  }
  players.forEach((player, i) => { player.audio.onended = () => { if (i === current) swap(0, 0) } })
  return {
    start,
    pause: () => players.forEach(({ audio }) => audio.pause()),
    pump: () => {
      const { audio } = players[current], left = () => audio.duration - audio.currentTime
      if (audio.paused || due || !(left() <= overlap + 0.3)) return
      // Calls are too far apart to land on the beat, so the last stretch is timed.
      due = setTimeout(() => {
        due = 0
        if (!audio.paused && audio === players[current].audio) swap(left(), Math.max(0, overlap - left()))
      }, (left() - overlap) * 1000)
    },
  }
}

export class Mixer {
  constructor() {
    this.ctx = null
    this.built = new Map()
    this.playing = new Map()
    this.muted = false
  }

  open() {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      const limiter = this.ctx.createDynamicsCompressor()
      limiter.threshold.value = -8
      limiter.ratio.value = 12
      limiter.connect(this.ctx.destination)
      this.limiter = limiter
      this.bus = gain(this.ctx, this.muted ? 0 : 1, limiter)
    }
    if (this.ctx.state === 'suspended') this.ctx.resume()
    return this.ctx
  }

  /** Each sound is built once and then started or paused, so switching it often leaks nothing. */
  play(id, volume) {
    if (this.playing.has(id)) return
    const ctx = this.open()
    let sound = this.built.get(id)
    if (!sound) {
      const level = ctx.createGain()
      level.gain.value = 0
      sound = { level, track: recording(ctx, level, SOUNDS.find(s => s.id === id)) }
      this.built.set(id, sound)
    }
    clearTimeout(sound.release)
    sound.level.connect(this.bus)
    sound.level.gain.setTargetAtTime(curve(volume), ctx.currentTime, 0.25)
    sound.track.start()
    this.playing.set(id, sound)
  }

  stop(id) {
    const sound = this.playing.get(id)
    if (!sound) return
    this.playing.delete(id)
    sound.level.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12)
    sound.release = setTimeout(() => {
      sound.track.pause()
      sound.level.disconnect()
    }, 900)
  }

  volume(id, value) {
    const sound = this.playing.get(id)
    if (sound) sound.level.gain.setTargetAtTime(curve(value), this.ctx.currentTime, 0.04)
  }

  mute(muted) {
    if (muted === this.muted) return
    this.muted = muted
    if (this.ctx) this.bus.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.4)
  }

  /** Called a few times a second to overlap recordings that are about to end. */
  pump() {
    for (const { track } of this.playing.values()) track.pump()
  }

  /** End-of-phase signal. It bypasses mute, because it has to be heard. */
  chime(rising) {
    const ctx = this.open(), notes = rising ? [67, 72, 76] : [76, 72, 67]
    notes.forEach((midi, i) => {
      const at = ctx.currentTime + 0.05 + i * 0.22
      tone(ctx, this.limiter, { frequency: hz(midi), at, length: 1.6, level: 0.25 })
      tone(ctx, this.limiter, { frequency: hz(midi) * 2, at, length: 0.8, level: 0.07 })
    })
  }
}

/** Loudness is heard roughly as the square of the slider. */
const curve = volume => (volume / 100) ** 2 * 1.4
