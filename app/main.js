import { Timer, LIMITS } from './timer.js'
import { Mixer, SOUNDS } from './sounds.js'
import { BACKGROUNDS, cleanBackground, dogFace, paint } from './backgrounds.js'
import { LANGUAGES, HTML_LANG, cleanLanguage, translate } from './i18n.js'

const $ = id => document.getElementById(id)

function load(key) {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
const tellHost = message => window.chrome?.webview?.postMessage(message)
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value))

let language = cleanLanguage(load('zuvo-language'))
const t = (key, ...values) => translate(language, key, ...values)

const timer = new Timer(load('zuvo-settings'))
const mixer = new Mixer()
const stored = load('zuvo-volumes') ?? {}
const volumes = Object.fromEntries(SOUNDS.map(({ id }) => {
  const v = stored[id]
  return [id, typeof v === 'number' && v >= 0 && v <= 100 ? v : 60]
}))

// ---- Dial: one mark per minute, or per 15 or 5 seconds when the phase is short ----

const markLength = total => total < 3 * 60000 ? 5000 : total < 15 * 60000 ? 15000 : 60000

let drawn = 0
function drawTicks(count) {
  if (count === drawn) return
  drawn = count
  const width = Math.min(7, 640 / count)
  $('ticks').innerHTML = Array.from({ length: count }, (_, i) =>
    `<line x1="200" y1="10" x2="200" y2="34" stroke-width="${width}" transform="rotate(${((i + 0.5) / count) * 360} 200 200)"/>`).join('')
}

function set(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text
}

function render() {
  const left = timer.remaining(Date.now()), seconds = Math.ceil(left / 1000)
  const text = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const { cycles } = timer.settings, name = t(timer.phase)
  document.body.dataset.phase = timer.phase
  const mark = markLength(timer.total)
  drawTicks(Math.round(timer.total / mark))
  const elapsed = Math.floor((timer.total - left) / mark)
  $('ticks').childNodes.forEach((line, i) => line.classList.toggle('left', i >= elapsed))
  set('phase', name)
  set('time', text)
  $('time').classList.toggle('long', text.length > 5)
  set('cycle', timer.phase === 'focus' ? t('cycle', Math.min(timer.done + 1, cycles), cycles) : t(timer.phase === 'long' ? 'cycleDone' : 'nextFocus'))
  set('toggle', t(timer.running ? 'pause' : left < timer.total ? 'resume' : 'start'))
  const title = timer.running || left < timer.total ? `${text} · ${name}` : 'Zuvo'
  if (document.title !== title) document.title = title
  const muted = timer.settings.muteBreaks && timer.phase !== 'focus'
  mixer.mute(muted)
  $('sounds').classList.toggle('muted', muted)
}

function advance() {
  const ended = timer.tick(Date.now())
  if (ended) {
    $('note').hidden = true
    mixer.chime(ended !== 'focus')
    $('status').textContent = t('ended', t(ended), t(timer.phase).toLowerCase())
    tellHost('zuvo:attention')
  }
  mixer.pump()
  render()
}

$('toggle').onclick = () => {
  mixer.open() // the end signal can only play if audio was unlocked by a click
  if (timer.running) timer.pause(Date.now())
  else timer.start(Date.now())
  render()
}
$('reset').onclick = () => { timer.reset(); $('note').hidden = true; render() }
$('skip').onclick = () => { timer.skip(); $('note').hidden = true; render() }

document.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.repeat || event.target.closest('button, input')) return
  event.preventDefault()
  $('toggle').click()
})

// ---- Sounds ----

for (const { id } of SOUNDS) {
  const row = document.createElement('li')
  row.innerHTML = `<button type="button" aria-pressed="false"><span class="bars" aria-hidden="true"><i></i><i></i><i></i></span><span data-t="${id}"></span></button>
    <input type="range" min="0" max="100" value="${volumes[id]}" data-t-label="volume" data-t-value="${id}">`
  const [button, slider] = row.children
  button.onclick = () => {
    const on = !mixer.playing.has(id)
    if (on) mixer.play(id, volumes[id])
    else mixer.stop(id)
    button.setAttribute('aria-pressed', on)
    row.classList.toggle('on', on)
  }
  slider.oninput = () => { volumes[id] = Number(slider.value); mixer.volume(id, volumes[id]) }
  slider.onchange = () => save('zuvo-volumes', volumes)
  $('sounds').append(row)
}

// ---- Times ----

function configure(change) {
  const underWay = timer.running || timer.left < timer.total
  timer.configure({ ...timer.settings, ...change })
  save('zuvo-settings', timer.settings)
  $('note').hidden = !(underWay && timer.phase in change && timer.settings[timer.phase] * 60000 !== timer.total)
  render()
}

for (const key of ['focus', 'short', 'long', 'cycles']) {
  const row = document.createElement('div'), [min, max] = LIMITS[key]
  row.className = 'time-row'
  row.innerHTML = `<label for="t-${key}" data-t="${key}"></label><div class="stepper">
    <button type="button" data-t-label="less" data-t-value="${key}">−</button>
    <input id="t-${key}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${timer.settings[key]}">
    <button type="button" data-t-label="more" data-t-value="${key}">+</button><span ${key === 'cycles' ? '' : 'data-t="minutes"'}></span></div>`
  const input = row.querySelector('input'), [less, more] = row.querySelectorAll('button')
  const apply = value => {
    configure({ [key]: value === '' ? timer.settings[key] : value })
    input.value = timer.settings[key]
  }
  input.onchange = () => apply(input.value)
  less.onclick = () => apply(timer.settings[key] - 1)
  more.onclick = () => apply(timer.settings[key] + 1)
  $('autoStart').parentElement.before(row)
}
for (const key of ['autoStart', 'muteBreaks']) {
  $(key).checked = timer.settings[key]
  $(key).onchange = () => configure({ [key]: $(key).checked })
}

// ---- Background ----

const background = cleanBackground(load('zuvo-background'))
for (const id of BACKGROUNDS) {
  const option = document.createElement('label')
  option.innerHTML = `<input type="radio" name="background" value="${id}"><i data-background="${id}">${id === 'cafe' ? dogFace : ''}</i><span data-t="${id}"></span>`
  option.firstChild.checked = id === background
  $('background').append(option)
}
$('background').onchange = event => {
  save('zuvo-background', event.target.value)
  paint($('backdrop'), event.target.value)
}
paint($('backdrop'), background)

// ---- Settings, language and mini window ----

function label(button, text) {
  button.title = text
  button.setAttribute('aria-label', text)
}

function showSettings(open) {
  $('settings').hidden = !open
  $('gear').setAttribute('aria-expanded', open)
  label($('gear'), t(open ? 'closeSettings' : 'settings'))
}

$('gear').onclick = () => {
  const open = $('settings').hidden
  save('zuvo-open', open)
  document.startViewTransition(() => showSettings(open))
}

const collapsed = load('zuvo-hidden') ?? {}
for (const key of ['sounds', 'times', 'background']) {
  const button = $(`panel-${key}`).querySelector('h2 button')
  const show = () => {
    $(key).hidden = collapsed[key] === true
    button.setAttribute('aria-expanded', !$(key).hidden)
  }
  button.onclick = () => {
    collapsed[key] = collapsed[key] !== true
    save('zuvo-hidden', collapsed)
    show()
  }
  show()
}

function labelMini() {
  label($('mini'), t(document.body.classList.contains('mini') ? 'leaveMini' : 'mini'))
}

$('mini').onclick = () => {
  const mini = document.body.classList.toggle('mini')
  labelMini()
  paint($('backdrop'), document.body.dataset.background) // hidden parts lose their animations
  tellHost(mini ? 'zuvo:mini:on' : 'zuvo:mini:off')
  $('mini').blur() // so that Space starts and pauses the timer instead of switching back
}

// ---- Updates: Program.cs finds and installs them, the page only shows them ----

let update = { update: 'idle' }, dismissed = false
const UPDATE_TEXTS = { checking: 'updateChecking', latest: 'updateLatest', available: 'updateAvailable', downloading: 'updateDownloading', failed: 'updateFailed', checkFailed: 'updateCheckFailed' }

function renderUpdate() {
  const { update: state, version, installed, percent } = update, offer = ['available', 'downloading', 'failed'].includes(state)
  const text = UPDATE_TEXTS[state] ? t(UPDATE_TEXTS[state], state === 'downloading' ? percent : version) : ''
  set('installed', `Zuvo ${installed ?? ''}`)
  set('check', t(offer ? 'updateNow' : 'checkUpdates'))
  set('update-status', text)
  $('update-status').hidden = !text
  $('check').disabled = $('update-now').disabled = state === 'checking' || state === 'downloading'
  set('update-title', offer ? t('updateAvailable', version) : '')
  set('update-text', state === 'available' ? t('updateRestart') : text)
  set('update-now', t('updateNow'))
  $('update-later').hidden = state === 'downloading'
  $('update').hidden = !offer || dismissed
}

const installUpdate = () => tellHost(`zuvo:update:install:${language}`)
$('update-now').onclick = installUpdate
$('check').onclick = () => ['available', 'failed'].includes(update.update) ? installUpdate() : tellHost('zuvo:update:check')
$('update-later').onclick = () => { dismissed = true; renderUpdate() }
$('releases').onclick = () => tellHost('zuvo:releases')
window.chrome?.webview?.addEventListener('message', event => {
  if (!event.data?.update) return
  update = event.data
  $('panel-updates').hidden = false
  renderUpdate()
})

function applyLanguage() {
  document.documentElement.lang = HTML_LANG[language]
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t)
  for (const el of document.querySelectorAll('[data-t-label]')) {
    el.setAttribute('aria-label', t(el.dataset.tLabel, el.dataset.tValue && t(el.dataset.tValue)))
  }
  showSettings(!$('settings').hidden)
  labelMini()
  $('status').textContent = ''
  renderUpdate()
  render()
}

for (const [code, name] of Object.entries(LANGUAGES)) {
  const option = document.createElement('label')
  option.innerHTML = `<input type="radio" name="language" value="${code}"><span lang="${HTML_LANG[code]}">${name}</span>`
  option.firstChild.checked = code === language
  $('language').append(option)
}
$('language').onchange = event => {
  language = cleanLanguage(event.target.value)
  save('zuvo-language', language)
  applyLanguage()
}

showSettings(load('zuvo-open') === true)
applyLanguage()
tellHost('zuvo:update:start')
new Worker('tick.js').onmessage = advance
