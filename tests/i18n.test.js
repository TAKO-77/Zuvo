import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TEXTS, cleanLanguage, translate } from '../app/i18n.js'
import { SOUNDS } from '../app/sounds.js'

test('every language has the same texts and placeholders', () => {
  const slots = text => (text.match(/\{\d\}/g) ?? []).sort()
  for (const texts of Object.values(TEXTS)) {
    assert.deepEqual(Object.keys(texts).sort(), Object.keys(TEXTS.en).sort())
    for (const key of Object.keys(texts)) assert.deepEqual(slots(texts[key]), slots(TEXTS.en[key]), key)
  }
})

test('the page and the sounds only use texts that exist', () => {
  const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8')
  const used = [...html.matchAll(/data-t(?:-label)?="(\w+)"/g)].map(m => m[1]).concat(SOUNDS.map(s => s.id))
  for (const key of used) assert.ok(TEXTS.en[key], key)
})

test('English is the default', () => {
  assert.equal(cleanLanguage(null), 'en')
  assert.equal(cleanLanguage('xx'), 'en')
  assert.equal(cleanLanguage('pt'), 'pt')
  assert.equal(translate('en', 'cycle', 1, 4), '1 of 4')
})
