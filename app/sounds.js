// Every sound is synthesised here, so the app ships no recordings and needs no licences.
// A sound is a function (ctx, out) that connects itself to `out` and may return schedule(until),
// which queues notes up to that time on the context's clock.

const rand = (min, max) => min + Math.random() * (max - min)
const pick = list => list[Math.floor(Math.random() * list.length)]
const hz = midi => 440 * 2 ** ((midi - 69) / 12)

/** Stereo loop whose end is cross-faded into its start, so the seam does not click. */
function loopBuffer(ctx, seconds, makeSource) {
  const rate = ctx.sampleRate, size = Math.floor(seconds * rate), fade = Math.floor(rate / 2)
  const buffer = ctx.createBuffer(2, size, rate)
  for (let c = 0; c < 2; c++) {
    const next = makeSource(rate), raw = new Float32Array(size + fade)
    for (let i = 0; i < raw.length; i++) raw[i] = next()
    const data = buffer.getChannelData(c)
    data.set(raw.subarray(0, size))
    for (let i = 0; i < fade; i++) {
      const a = (i / fade) * Math.PI / 2
      data[i] = raw[i] * Math.sin(a) + raw[size + i] * Math.cos(a)
    }
  }
  return buffer
}

const whiteSource = () => () => Math.random() * 2 - 1
const brownSource = () => { let v = 0; return () => (v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02) * 3.5 }

/** Drops: short decaying pings at random moments. */
const dropSource = perSecond => rate => {
  let level = 0, phase = 0, step = 0, decay = 0
  return () => {
    if (Math.random() < perSecond / rate) {
      level = rand(0.1, 1) ** 2
      step = 2 * Math.PI * rand(900, 4200) / rate
      decay = Math.exp(-1 / (rate * rand(0.002, 0.009)))
    }
    level *= decay
    phase += step
    return Math.sin(phase) * level
  }
}

const crackleSource = rate => {
  let v = 0
  return () => {
    if (Math.random() < 7 / rate) v = rand(-1, 1)
    v *= 0.86
    return v
  }
}

function gain(ctx, value, out) {
  const node = ctx.createGain()
  node.gain.value = value
  node.connect(out)
  return node
}

function filter(ctx, type, frequency, out, q = 0.7) {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = frequency
  node.Q.value = q
  node.connect(out)
  return node
}

function loop(ctx, buffer, out) {
  const node = ctx.createBufferSource()
  node.buffer = buffer
  node.loop = true
  node.connect(out)
  node.start(0, Math.random() * buffer.duration)
}

function lfo(ctx, param, frequency, depth) {
  const osc = ctx.createOscillator(), amount = ctx.createGain()
  osc.frequency.value = frequency
  amount.gain.value = depth
  osc.connect(amount).connect(param)
  osc.start()
}

function reverb(ctx, seconds, out) {
  const size = Math.floor(seconds * ctx.sampleRate), impulse = ctx.createBuffer(2, size, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const data = impulse.getChannelData(c)
    let soft = 0
    for (let i = 0; i < size; i++) {
      soft += 0.35 * (Math.random() * 2 - 1 - soft)
      data[i] = soft * (1 - i / size) ** 3
    }
  }
  const node = ctx.createConvolver()
  node.buffer = impulse
  node.connect(out)
  return node
}

function tone(ctx, out, { type = 'sine', frequency, at, attack = 0.01, length, level, detune = 0 }) {
  const osc = ctx.createOscillator(), env = ctx.createGain()
  osc.type = type
  osc.frequency.value = frequency
  osc.detune.value = detune
  env.gain.setValueAtTime(0, at)
  env.gain.linearRampToValueAtTime(level, at + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(env).connect(out)
  osc.start(at)
  osc.stop(at + length + 0.05)
  return osc
}

/** Calls play(time, index) every `step` seconds; skips ahead instead of rushing after a stall. */
function sequence(ctx, step, play) {
  let next = ctx.currentTime + 0.1, index = 0
  return until => {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.1
    for (; next < until; next += step) play(next, index++)
  }
}

function white(ctx, out) {
  loop(ctx, loopBuffer(ctx, 8, whiteSource), filter(ctx, 'lowpass', 9000, gain(ctx, 0.16, out)))
}

function brown(ctx, out) {
  loop(ctx, loopBuffer(ctx, 12, brownSource), filter(ctx, 'highpass', 30, gain(ctx, 0.75, out)))
}

function rain(ctx, out) {
  const wash = gain(ctx, 0.13, out)
  lfo(ctx, wash.gain, 0.07, 0.025)
  loop(ctx, loopBuffer(ctx, 11, whiteSource), filter(ctx, 'highpass', 500, filter(ctx, 'lowpass', 5200, wash, 0.4)))
  loop(ctx, loopBuffer(ctx, 13, brownSource), gain(ctx, 0.22, out))
  loop(ctx, loopBuffer(ctx, 17, dropSource(45)), gain(ctx, 0.16, out))
}

function nature(ctx, out) {
  const stream = filter(ctx, 'bandpass', 700, gain(ctx, 0.2, out), 0.5)
  lfo(ctx, stream.frequency, 0.13, 180)
  loop(ctx, loopBuffer(ctx, 9, whiteSource), stream)
  loop(ctx, loopBuffer(ctx, 14, brownSource), gain(ctx, 0.2, out))
  const space = reverb(ctx, 2, gain(ctx, 0.5, out)), dry = gain(ctx, 0.5, out)
  return sequence(ctx, 1.7, at => {
    if (Math.random() < 0.5) return
    const pan = ctx.createStereoPanner(), base = rand(2300, 4300), notes = Math.floor(rand(2, 6)), bend = rand(0.75, 1.3)
    pan.pan.value = rand(-0.8, 0.8)
    pan.connect(dry)
    pan.connect(space)
    const start = at + rand(0, 1.2), gap = rand(0.09, 0.2), level = rand(0.015, 0.05)
    for (let i = 0; i < notes; i++) {
      const t = start + i * gap, osc = tone(ctx, pan, { frequency: base, at: t, length: gap * 0.85, level })
      osc.frequency.setValueAtTime(base, t)
      osc.frequency.exponentialRampToValueAtTime(base * bend, t + gap * 0.7)
    }
  })
}

const PIANO_CHORDS = [[48, 55, 64, 71, 74], [45, 52, 60, 67, 71], [41, 53, 60, 64, 69], [43, 55, 59, 64, 69]]

function piano(ctx, out) {
  const bus = filter(ctx, 'lowpass', 2600, gain(ctx, 0.8, out))
  bus.connect(reverb(ctx, 3.5, gain(ctx, 0.7, out)))
  const note = (midi, at, level) => {
    // Higher partials die sooner, as on a struck string.
    const partials = [[1, 1], [2, 0.38], [3, 0.16], [4, 0.07]]
    for (const [n, amount] of partials) {
      tone(ctx, bus, { frequency: hz(midi) * n * (1 + 0.0004 * n * n), at, attack: 0.006, length: 4.5 / n, level: level * amount })
    }
  }
  return sequence(ctx, 0.62, (at, i) => {
    const chord = PIANO_CHORDS[Math.floor(i / 8) % 4], beat = i % 8
    if (beat === 0) note(chord[0], at, 0.17)
    if (beat === 4) note(chord[1], at, 0.09)
    if (beat && Math.random() < 0.62) note(pick(chord.slice(2)) + pick([0, 0, 12]), at + rand(0, 0.03), rand(0.05, 0.11))
  })
}

const LOFI_CHORDS = [[38, 53, 57, 60, 64], [43, 53, 57, 59, 64], [36, 52, 55, 59, 62], [45, 52, 55, 60, 67]]

function lofi(ctx, out) {
  const warm = filter(ctx, 'lowpass', 1900, gain(ctx, 0.85, out)), drums = filter(ctx, 'lowpass', 4500, gain(ctx, 0.7, out))
  loop(ctx, loopBuffer(ctx, 10, crackleSource), filter(ctx, 'highpass', 900, gain(ctx, 0.09, out)))
  const hiss = loopBuffer(ctx, 2, whiteSource)
  const hit = (at, length, level, cutoff) => {
    const src = ctx.createBufferSource(), env = ctx.createGain()
    src.buffer = hiss
    env.gain.setValueAtTime(level, at)
    env.gain.exponentialRampToValueAtTime(0.0001, at + length)
    src.connect(env).connect(filter(ctx, 'highpass', cutoff, drums))
    src.start(at, Math.random())
    src.stop(at + length)
  }
  const step = 60 / 74 / 2
  return sequence(ctx, step, (at, i) => {
    const beat = i % 8, chord = LOFI_CHORDS[Math.floor(i / 8) % 4]
    const t = at + (i % 2 ? step * 0.18 : 0) // swing
    if (beat === 0 || beat === 5) {
      const kick = tone(ctx, drums, { frequency: 110, at: t, attack: 0.004, length: 0.28, level: 0.5 })
      kick.frequency.setValueAtTime(110, t)
      kick.frequency.exponentialRampToValueAtTime(45, t + 0.12)
      tone(ctx, warm, { type: 'triangle', frequency: hz(chord[0]), at: t, attack: 0.02, length: 1.1, level: 0.24 })
    }
    if (beat === 2 || beat === 6) hit(t, 0.16, 0.14, 1200)
    hit(t, 0.05, i % 2 ? 0.05 : 0.08, 5000)
    if (beat === 0 || (beat === 3 && Math.random() < 0.6)) {
      for (const midi of chord.slice(1)) {
        tone(ctx, warm, { frequency: hz(midi), at: t + rand(0, 0.025), attack: 0.02, length: beat ? 1.6 : 2.6, level: 0.075, detune: rand(-7, 7) })
        tone(ctx, warm, { type: 'triangle', frequency: hz(midi), at: t, attack: 0.02, length: 1.2, level: 0.03, detune: rand(-7, 7) })
      }
    }
    if (beat > 3 && Math.random() < 0.22) tone(ctx, warm, { frequency: hz(pick(chord.slice(2)) + 12), at: t, length: 0.9, level: 0.07 })
  })
}

const PAD_CHORDS = [[45, 52, 59, 60, 64], [41, 48, 57, 60, 67], [48, 55, 59, 62, 64], [43, 50, 57, 59, 62]]

function ambient(ctx, out) {
  const space = reverb(ctx, 4, gain(ctx, 0.8, out)), pad = filter(ctx, 'lowpass', 750, gain(ctx, 0.7, out))
  pad.connect(space)
  lfo(ctx, pad.frequency, 0.05, 300)
  const step = 0.5, bar = 16
  return sequence(ctx, step, (at, i) => {
    const chord = PAD_CHORDS[Math.floor(i / bar) % 4]
    if (i % bar === 0) {
      for (const midi of chord) for (const detune of [-6, 6]) {
        const osc = ctx.createOscillator(), env = ctx.createGain(), end = at + bar * step
        osc.type = 'sawtooth'
        osc.frequency.value = hz(midi)
        osc.detune.value = detune
        env.gain.setValueAtTime(0, at)
        env.gain.linearRampToValueAtTime(0.045, at + 3)
        env.gain.setValueAtTime(0.045, end - 0.5)
        env.gain.linearRampToValueAtTime(0, end + 3)
        osc.connect(env).connect(pad)
        osc.start(at)
        osc.stop(end + 3.1)
      }
    }
    if (Math.random() < 0.4) tone(ctx, space, { frequency: hz(pick(chord.slice(2)) + 12), at, attack: 0.02, length: 1.4, level: 0.05 })
  })
}

export const SOUNDS = [
  { id: 'white', name: 'Ruído branco', make: white },
  { id: 'brown', name: 'Ruído castanho', make: brown },
  { id: 'rain', name: 'Chuva', make: rain },
  { id: 'nature', name: 'Natureza', make: nature },
  { id: 'piano', name: 'Piano', make: piano },
  { id: 'lofi', name: 'Lo-fi', make: lofi },
  { id: 'ambient', name: 'Eletrónica calma', make: ambient },
]

// Notes are queued this far ahead, so a slowed-down timer in a minimised window leaves no gaps.
const AHEAD = 4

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

  /** Each sound is built once and then connected or disconnected, so switching it often leaks nothing. */
  play(id, volume) {
    if (this.playing.has(id)) return
    const ctx = this.open()
    let sound = this.built.get(id)
    if (!sound) {
      const level = ctx.createGain()
      level.gain.value = 0
      sound = { level, schedule: SOUNDS.find(s => s.id === id).make(ctx, level) }
      this.built.set(id, sound)
    }
    clearTimeout(sound.release)
    sound.level.connect(this.bus)
    sound.level.gain.setTargetAtTime(curve(volume), ctx.currentTime, 0.25)
    this.playing.set(id, sound)
    this.pump()
  }

  stop(id) {
    const sound = this.playing.get(id)
    if (!sound) return
    this.playing.delete(id)
    sound.level.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12)
    sound.release = setTimeout(() => sound.level.disconnect(), 900)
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

  pump() {
    if (this.ctx) for (const { schedule } of this.playing.values()) schedule?.(this.ctx.currentTime + AHEAD)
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
