import test from 'node:test'
import assert from 'node:assert/strict'
import { Timer, cleanSettings, DEFAULTS } from '../app/timer.js'

const MIN = 60000

test('invalid settings fall back or are clamped', () => {
  assert.deepEqual(cleanSettings(null), DEFAULTS)
  const s = cleanSettings({ focus: 999, short: 0, long: 'abc', cycles: '', autoStart: 'yes' })
  assert.deepEqual([s.focus, s.short, s.long, s.cycles, s.autoStart], [180, 1, 15, 4, false])
})

test('pausing keeps the time left', () => {
  const t = new Timer({ focus: 10 })
  t.start(0)
  t.pause(4 * MIN)
  assert.equal(t.remaining(99 * MIN), 6 * MIN)
  t.start(100 * MIN)
  assert.equal(t.tick(105 * MIN), null)
  assert.equal(t.tick(106 * MIN), 'focus')
})

test('a long break comes after the chosen number of sessions', () => {
  const t = new Timer({ focus: 1, short: 1, long: 1, cycles: 2, autoStart: true })
  const seen = []
  t.start(0)
  for (let m = 1; m <= 5; m++) { t.tick(m * MIN); seen.push(t.phase) }
  assert.deepEqual(seen, ['short', 'focus', 'long', 'focus', 'short'])
  assert.equal(t.done, 1)
})

test('without autoStart the next phase waits', () => {
  const t = new Timer({ focus: 1 })
  t.start(0)
  t.tick(MIN)
  assert.equal(t.running, false)
  assert.equal(t.phase, 'short')
})

test('skipping a focus session does not count it', () => {
  const t = new Timer({})
  t.start(0)
  t.skip()
  assert.deepEqual([t.phase, t.done, t.running], ['short', 0, false])
})

test('waking from sleep ends only one phase', () => {
  const t = new Timer({ focus: 1, short: 5, autoStart: true })
  t.start(0)
  assert.equal(t.tick(600 * MIN), 'focus')
  assert.equal(t.remaining(600 * MIN), 5 * MIN)
  assert.equal(t.tick(600 * MIN), null)
})

test('new times apply at once only when the phase has not begun', () => {
  const t = new Timer({ focus: 25 })
  t.configure({ focus: 40 })
  assert.equal(t.remaining(0), 40 * MIN)
  t.start(0)
  t.configure({ focus: 10 })
  assert.equal(t.remaining(MIN), 39 * MIN)
  t.pause(MIN)
  t.reset()
  assert.equal(t.remaining(0), 10 * MIN)
})
