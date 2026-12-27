import { Timer, LIMITS } from './timer.js'
import { Mixer, SOUNDS } from './sounds.js'

const $ = id => document.getElementById(id)
const PHASES = { focus: 'Foco', short: 'Pausa', long: 'Pausa longa' }
const TIMES = [['focus', 'Foco', 'min'], ['short', 'Pausa', 'min'], ['long', 'Pausa longa', 'min'], ['cycles', 'Focos até à pausa longa', '']]

function load(key) {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
const tellHost = message => window.chrome?.webview?.postMessage(message)
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value))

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
  const { cycles } = timer.settings, name = PHASES[timer.phase]
  document.body.dataset.phase = timer.phase
  const mark = markLength(timer.total)
  drawTicks(Math.round(timer.total / mark))
  const elapsed = Math.floor((timer.total - left) / mark)
  $('ticks').childNodes.forEach((line, i) => line.classList.toggle('left', i >= elapsed))
  set('phase', name)
  set('time', text)
  $('time').classList.toggle('long', text.length > 5)
  set('cycle', timer.phase === 'focus' ? `${Math.min(timer.done + 1, cycles)} de ${cycles}` : timer.phase === 'long' ? 'Ciclo completo' : 'A seguir: foco')
  set('toggle', timer.running ? 'Pausar' : left < timer.total ? 'Continuar' : 'Começar')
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
    $('status').textContent = `${PHASES[ended]}: terminou. A seguir: ${PHASES[timer.phase].toLowerCase()}.`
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

for (const { id, name } of SOUNDS) {
  const row = document.createElement('li')
  row.innerHTML = `<button type="button" aria-pressed="false"><span class="bars" aria-hidden="true"><i></i><i></i><i></i></span>${name}</button>
    <input type="range" min="0" max="100" value="${volumes[id]}" aria-label="Volume: ${name}">`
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

for (const [key, label, unit] of TIMES) {
  const row = document.createElement('div'), [min, max] = LIMITS[key]
  row.className = 'time-row'
  row.innerHTML = `<label for="t-${key}">${label}</label><div class="stepper">
    <button type="button" aria-label="${label}: menos">−</button>
    <input id="t-${key}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${timer.settings[key]}">
    <button type="button" aria-label="${label}: mais">+</button><span>${unit}</span></div>`
  const input = row.querySelector('input'), [less, more] = row.querySelectorAll('button')
  const apply = value => {
    configure({ [key]: value === '' ? timer.settings[key] : value })
    input.value = timer.settings[key]
  }
  input.onchange = () => apply(input.value)
  less.onclick = () => apply(timer.settings[key] - 1)
  more.onclick = () => apply(timer.settings[key] + 1)
  $('times').append(row)
}
for (const key of ['autoStart', 'muteBreaks']) {
  $(key).checked = timer.settings[key]
  $(key).onchange = () => configure({ [key]: $(key).checked })
}

// ---- Panels and mini window ----

const panels = { sounds: 'os áudios', times: 'os tempos' }
const hiddenPanels = load('zuvo-hidden') ?? {}

function label(button, text) {
  button.title = text
  button.setAttribute('aria-label', text)
}

function showPanels() {
  for (const [key, name] of Object.entries(panels)) {
    const open = hiddenPanels[key] !== true, button = $(`show-${key}`)
    $(`panel-${key}`).hidden = !open
    button.setAttribute('aria-expanded', open)
    label(button, `${open ? 'Esconder' : 'Mostrar'} ${name}`)
  }
}

for (const key of Object.keys(panels)) {
  $(`show-${key}`).onclick = () => {
    hiddenPanels[key] = hiddenPanels[key] !== true
    save('zuvo-hidden', hiddenPanels)
    document.startViewTransition(showPanels)
  }
}

$('mini').onclick = () => {
  const mini = document.body.classList.toggle('mini')
  label($('mini'), mini ? 'Voltar à janela normal' : 'Mini janela')
  tellHost(mini ? 'zuvo:mini:on' : 'zuvo:mini:off')
  $('mini').blur() // so that Space starts and pauses the timer instead of switching back
}
label($('mini'), 'Mini janela')
showPanels()

new Worker('tick.js').onmessage = advance
render()
