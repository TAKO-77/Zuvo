// Backgrounds the user can choose. Everything is drawn here and in backgrounds.css, so there are no image files.
export const BACKGROUNDS = ['plain', 'rose', 'violet', 'ocean', 'forest', 'sunset', 'cafe']

export const cleanBackground = id => BACKGROUNDS.includes(id) ? id : 'plain'

const INK = '#2a1c1a'

const EARS = {
  pointed: c => `<path d="M38 40 C34 22 36 10 42 6 C52 10 60 18 63 28Z M84 26 C86 14 92 6 98 5 C103 12 104 26 100 38Z" fill="${c.coat}"/><path d="M43 31 C41 22 42 16 44 14 C50 17 54 21 56 26Z M89 25 C91 18 94 14 96 13 C98 18 98 25 97 31Z" fill="#f2b3a8"/>`,
  floppy: c => `<path class="ear" d="M44 27 C28 24 20 42 24 62 C28 76 42 72 44 56Z" fill="${c.dark}"/><path d="M95 28 C108 28 112 44 108 58 C104 66 98 60 98 50Z" fill="${c.dark}"/>`,
  curly: c => `<g fill="${c.dark}"><circle cx="37" cy="40" r="11"/><circle cx="32" cy="54" r="12"/><circle cx="36" cy="68" r="10"/><circle cx="103" cy="44" r="8"/><circle cx="106" cy="56" r="8.5"/></g>`,
}
const TAILS = {
  up: c => `<path d="M34 118 C18 116 12 102 16 92" stroke="${c.coat}" stroke-width="10"/>`,
  curl: c => `<path d="M34 118 C14 118 10 96 24 95 C34 96 31 108 22 106" stroke="${c.coat}" stroke-width="9"/>`,
  stub: c => `<circle cx="29" cy="118" r="9" fill="${c.light}"/>`,
  pom: c => `<path d="M34 118 L22 106" stroke="${c.coat}" stroke-width="6"/><circle cx="19" cy="102" r="10" fill="${c.dark}"/>`,
}
/** What the near paw carries. The arm is bent towards the viewer. */
const HOLDS = {
  cup: '<path d="M83 91 h20 l-3 25 h-14Z" fill="#fff"/><path d="M84.5 99 h17 l-1.2 10 h-14.6Z" fill="#b9784d"/><rect x="81" y="87" width="24" height="6" rx="3" fill="#6b4636"/><path class="steam" d="M90 82 q-4 -6 0 -11 M97 82 q4 -6 0 -11"/>',
  book: '<path d="M80 92 L106 88 L108 114 L82 118Z" fill="#5a78d1"/><path d="M85 96 L102 93.5 L102.5 98 L85.5 100.500Z" fill="#fff" opacity=".8"/>',
  bag: '<path d="M84 104 q8 -14 16 0" fill="none" stroke="#7a4a34" stroke-width="3"/><path d="M78 104 h28 l3 25 h-34Z" fill="#d99a5b"/><path d="M88 104 v-9 q6 -6 9 0 v9Z" fill="#e8b878"/>',
  laptop: '<rect x="78" y="93" width="32" height="22" rx="3" fill="#c3c8d4"/><circle cx="94" cy="104" r="3.4" fill="#fff"/>',
}

/** Head in three quarters, looking right. */
const head = c => `${c.ear === 'pointed' ? EARS.pointed(c) : ''}
  <ellipse cx="68" cy="50" rx="36" ry="31" fill="${c.coat}"/>${c.face ?? ''}
  <path d="M50 66 C52 54 66 52 78 52 C92 52 104 56 103 66 C100 80 56 82 50 66Z" fill="${c.light}"/>
  ${c.ear === 'pointed' ? '' : EARS[c.ear](c)}
  <ellipse cx="82" cy="56" rx="7" ry="5" fill="${INK}"/><ellipse cx="80" cy="54.5" rx="2" ry="1.2" fill="#fff" opacity=".6"/>
  <path d="M82 61 v4 M72 65 q5 6 10 0 q5 6 10 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <g class="eye"><ellipse cx="65" cy="45" rx="4.4" ry="5" fill="${INK}"/><ellipse cx="95" cy="45" rx="3.8" ry="5" fill="${INK}"/><circle cx="66.5" cy="43" r="1.6" fill="#fff"/><circle cx="96.2" cy="43" r="1.4" fill="#fff"/></g>
  <path d="M59 36 q5 -4 10 -1 M91 35 q4 -3 8 1" fill="none" stroke="${c.dark}" stroke-width="2.6" stroke-linecap="round"/>
  <ellipse cx="55" cy="58" rx="6" ry="4" fill="#f58b8b" opacity=".5"/><ellipse cx="100" cy="57" rx="4" ry="3.6" fill="#f58b8b" opacity=".5"/>
  ${c.hat ?? ''}`

/** A chubby dog that walks upright like a person. `clothes` is cut to the shape of its body. */
function dog(c, n) {
  const leg = (x, step, fill) => `<g class="leg ${step}" style="transform-origin:${x}px 134px"><path d="M${x - 9} 128 h18 v20 h-18Z" fill="${fill}"/><path d="M${x - 10} 156 q0 -11 11 -11 q14 0 14 11Z" fill="${c.shoes ?? c.light}"/></g>`
  const arm = (x, step, fill) => `<g class="arm ${step}" style="transform-origin:${x}px 92px"><path d="M${x} 92 V113" stroke="${fill}" stroke-width="14" stroke-linecap="round"/><circle cx="${x}" cy="116" r="7.5" fill="${c.light}"/></g>`
  const sleeve = c.sleeve ?? c.coat
  return `<svg viewBox="0 0 126 158" width="126" height="158">
    <clipPath id="body${n}"><path d="M64 74 C88 74 101 96 101 114 C101 134 86 143 64 143 C42 143 27 134 27 114 C27 96 40 74 64 74Z"/></clipPath>
    ${leg(77, 'a', c.dark)}${leg(52, 'b', c.coat)}
    <g class="bob">
      <g class="tail" fill="none" stroke-linecap="round">${TAILS[c.tail](c)}</g>
      ${arm(92, 'a', c.sleeve ? `color-mix(in srgb, ${c.sleeve} 80%, #000)` : c.dark)}
      <g clip-path="url(#body${n})"><rect x="20" y="70" width="90" height="80" fill="${c.coat}"/><ellipse cx="74" cy="118" rx="24" ry="27" fill="${c.light}"/>${c.clothes ?? ''}</g>
      ${c.hold ? `${HOLDS[c.hold]}<path d="M46 95 Q54 116 82 108" fill="none" stroke="${sleeve}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><circle cx="84" cy="107" r="7.5" fill="${c.light}"/>` : arm(42, 'b', sleeve)}
      ${c.neck ?? ''}
      <g class="nod">${head(c)}</g>
    </g>
  </svg>`
}

const sweater = colour => `<rect x="20" y="70" width="90" height="62" fill="${colour}"/><rect x="20" y="126" width="90" height="8" fill="#000" opacity=".14"/>`
const stripes = colour => [92, 104, 116].map(y => `<path d="M20 ${y} Q64 ${y + 8} 108 ${y}" fill="none" stroke="${colour}" stroke-width="5"/>`).join('')

const SHIBA = { coat: '#e8b06a', dark: '#c98f49', light: '#fff6e6', ear: 'pointed', tail: 'curl' }

// `time` is how long a crossing takes and `at` how far into it the dog starts, so the café is never empty.
const DOGS = [
  { time: 50, at: 0.35, back: 26, size: 0.86, coat: '#e39a4c', dark: '#c27d35', light: '#fff3e0', ear: 'pointed', tail: 'stub', hold: 'cup', sleeve: '#d9486e', clothes: sweater('#d9486e'),
    face: '<path d="M74 19 C70 32 72 46 76 56 H90 C92 44 90 30 84 22Z" fill="#fff3e0"/>' }, // corgi with a coffee
  { time: 64, at: 0.74, back: 18, size: 0.9, left: true, coat: '#8a5136', dark: '#6b3a26', light: '#d59a6a', ear: 'floppy', tail: 'up', hold: 'book', sleeve: '#f4efe6', shoes: '#4b3a5c', clothes: sweater('#f4efe6') + stripes('#4f7fc4'),
    hat: '<g fill="#fff" fill-opacity=".18" stroke="#2a1c1a" stroke-width="2.6"><circle cx="65" cy="45" r="10"/><circle cx="95" cy="45" r="9"/><path d="M75 44 q5 -3 11 0 M55 44 L42 41"/></g>' }, // dachshund with a book and glasses
  { time: 56, at: 0.06, back: 10, size: 0.96, coat: '#fbf7f0', dark: '#3a3335', light: '#fff', ear: 'floppy', tail: 'up', shoes: '#e2574c',
    face: '<g fill="#3a3335"><circle cx="54" cy="29" r="4.5"/><circle cx="79" cy="26" r="3.2"/></g>',
    clothes: '<g fill="#3a3335"><circle cx="38" cy="104" r="5"/><circle cx="48" cy="124" r="4"/><circle cx="33" cy="120" r="3"/><circle cx="60" cy="136" r="4"/></g>',
    neck: '<path d="M38 78 C52 92 82 92 98 77 L99 87 C84 102 50 101 37 88Z" fill="#e2574c"/><path d="M52 90 L46 120 L61 122 L66 94Z" fill="#e2574c"/><path d="M46.5 116 L61.5 118" stroke="#fff" stroke-width="3"/>' }, // dalmatian with a scarf
  { time: 54, at: 0.3, back: 4, size: 0.94, left: true, ...SHIBA, hold: 'laptop', sleeve: '#3f9c83', clothes: sweater('#3f9c83'),
    hat: '<path d="M33 48 C30 8 102 4 104 44" fill="none" stroke="#3b3f52" stroke-width="5"/><rect x="25" y="40" width="15" height="24" rx="7" fill="#3b3f52"/><rect x="28" y="45" width="5" height="14" rx="2.5" fill="#ff8261"/>' }, // shiba with headphones
  { time: 68, at: 0.62, back: 0, size: 0.98, coat: '#f4c6cf', dark: '#e59fb0', light: '#fff1f3', ear: 'curly', tail: 'pom', hold: 'bag', shoes: '#8f6fe0',
    clothes: '<path d="M20 86 H110 V150 H20Z" fill="#8f6fe0"/><g fill="#fff" opacity=".75"><circle cx="40" cy="104" r="2.6"/><circle cx="56" cy="122" r="2.6"/><circle cx="38" cy="128" r="2.6"/><circle cx="74" cy="132" r="2.6"/><circle cx="92" cy="122" r="2.6"/></g>',
    hat: '<g fill="#e59fb0"><circle cx="54" cy="22" r="11"/><circle cx="68" cy="15" r="13"/><circle cx="84" cy="20" r="11"/></g><path d="M50 18 l-13 -9 v18Z M50 18 l13 -9 v18Z" fill="#ffd45e"/><circle cx="50" cy="18" r="4" fill="#f0b429"/>' }, // poodle with a bow and a bag
]

const walkers = () => DOGS.map(({ time, at, back, size, left, ...look }, n) =>
  `<div class="walker${left ? ' left' : ''}" style="bottom:${back}px;--time:${time}s;--from:${-time * at}s;--rest:${Math.round((left ? 1 - at : at) * 100)}vw"><div style="zoom:${size}">${dog(look, n)}</div></div>`).join('')

const cup = (x, y, colour) => `<path d="M${x} ${y} h18 v9 a7 7 0 0 1 -7 7 h-4 a7 7 0 0 1 -7 -7Z" fill="${colour}"/><path d="M${x + 18} ${y + 3} a4.5 4.5 0 0 1 0 8" fill="none" stroke="${colour}" stroke-width="2.6"/><path class="steam" d="M${x + 6} ${y - 4} q-4 -6 0 -11 M${x + 12} ${y - 4} q4 -6 0 -11"/>`

const WINDOW = `<svg class="window" viewBox="0 0 220 250"><rect width="220" height="250" rx="16" fill="var(--wood)"/><rect x="11" y="11" width="198" height="228" rx="8" fill="var(--sky)"/>
  <g fill="var(--far)"><rect x="11" y="130" width="52" height="109"/><rect x="70" y="96" width="50" height="143"/><rect x="128" y="146" width="81" height="93"/></g>
  <g fill="var(--light)"><rect x="22" y="144" width="10" height="13"/><rect x="42" y="168" width="10" height="13"/><rect x="82" y="112" width="10" height="13"/><rect x="100" y="138" width="10" height="13"/><rect x="82" y="164" width="10" height="13"/><rect x="142" y="162" width="10" height="13"/><rect x="180" y="184" width="10" height="13"/></g>
  <circle cx="168" cy="54" r="18" fill="var(--orb)"/><path d="M110 11 V239 M11 125 H209" stroke="var(--wood)" stroke-width="8"/></svg>`

const LAMP = '<svg class="lamp" viewBox="0 0 160 210"><path d="M80 0 V88" stroke="var(--dark)" stroke-width="4"/><ellipse class="glow" cx="80" cy="128" rx="78" ry="74" fill="url(#glow)"/><path d="M44 124 C44 98 62 86 80 86 C98 86 116 98 116 124Z" fill="var(--shade)"/><ellipse cx="80" cy="125" rx="16" ry="8" fill="#ffe9b0"/><defs><radialGradient id="glow"><stop stop-color="#ffd98a" stop-opacity=".5"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient></defs></svg>'

const BARISTA = `<g class="barista"><path d="M116 150 C116 112 184 112 184 150 V176 H116Z" fill="#c98d5b"/><path d="M130 128 H170 V176 H130Z" fill="#3f8f7a"/>
  <path d="M112 68 C98 70 98 104 110 110 C120 110 120 86 122 78Z M188 68 C202 70 202 104 190 110 C180 110 180 86 178 78Z" fill="#9a6238"/>
  <circle cx="150" cy="88" r="36" fill="#d79d6a"/><ellipse cx="150" cy="102" rx="20" ry="15" fill="#fff0dc"/><ellipse cx="150" cy="95" rx="6" ry="4.6" fill="${INK}"/>
  <path d="M150 99 v5 M142 105 q8 7 16 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
  <g class="eye"><circle cx="135" cy="84" r="4" fill="${INK}"/><circle cx="165" cy="84" r="4" fill="${INK}"/></g><circle cx="126" cy="97" r="5" fill="#f58b8b" opacity=".5"/><circle cx="174" cy="97" r="5" fill="#f58b8b" opacity=".5"/>
  <path d="M122 62 C118 40 136 40 140 44 C146 34 158 36 160 44 C170 38 182 46 178 62Z" fill="#fff"/><rect x="122" y="58" width="56" height="9" rx="4.5" fill="#e9e3dc"/></g>`

const COUNTER = `<svg class="counter" viewBox="0 0 330 260">${BARISTA}
  <g><rect x="22" y="104" width="78" height="64" rx="9" fill="#b9bdc7"/><rect x="22" y="104" width="78" height="17" rx="8" fill="#d9574f"/><circle cx="38" cy="132" r="5" fill="#fff"/><circle cx="54" cy="132" r="5" fill="#fff"/><path d="M66 136 h20 v7 h-7 v7 h-6 v-7 h-7Z" fill="#6b6f7a"/></g>${cup(66, 152, '#fff')}
  <g><path d="M206 168 a40 40 0 0 1 80 0Z" fill="#fff" opacity=".28"/><path d="M216 166 a14 12 0 0 1 28 0Z" fill="#d98b45"/><path d="M247 166 a14 13 0 0 1 28 0Z" fill="#f29bb2"/><circle cx="261" cy="151" r="3.4" fill="#d9486e"/><rect x="200" y="164" width="92" height="6" rx="3" fill="#f4efe8"/></g>
  <rect x="0" y="168" width="316" height="14" rx="7" fill="var(--top)"/><rect x="0" y="182" width="304" height="78" fill="var(--wood)"/>
  <path d="M20 194 h78 v54 h-78Z M113 194 h78 v54 h-78Z M206 194 h78 v54 h-78Z" fill="none" stroke="var(--dark)" stroke-width="3" opacity=".6"/>
  <g transform="translate(152 221)" fill="var(--top)"><ellipse cy="6" rx="11" ry="9"/><circle cx="-12" cy="-4" r="4.6"/><circle cx="-4.5" cy="-10" r="4.8"/><circle cx="4.5" cy="-10" r="4.8"/><circle cx="12" cy="-4" r="4.6"/></g></svg>`

const TABLE = `<svg class="table" viewBox="0 0 330 250">
  <g fill="var(--leaf)"><path d="M292 150 C262 128 262 88 276 70 C292 92 298 122 292 150Z"/><path d="M292 150 C288 108 304 78 324 70 C328 104 316 136 292 150Z"/><path d="M290 152 C262 148 246 128 244 110 C268 112 286 130 290 152Z"/></g><path d="M268 150 h50 l-7 92 h-36Z" fill="#c96f4e"/><rect x="263" y="144" width="60" height="13" rx="6" fill="#dd8562"/>
  <g fill="var(--dark)"><path d="M18 92 q0 -12 12 -12 h6 q10 0 10 12 v78 h-28Z"/><rect x="18" y="164" width="62" height="12" rx="6"/><rect x="22" y="172" width="8" height="70" rx="4"/><rect x="66" y="172" width="8" height="70" rx="4"/></g>
  <rect x="142" y="140" width="12" height="92" fill="var(--dark)"/><rect x="112" y="230" width="72" height="12" rx="6" fill="var(--dark)"/><rect x="70" y="128" width="156" height="14" rx="7" fill="var(--top)"/>
  ${cup(98, 112, '#fff')}${cup(174, 112, '#f29bb2')}<path d="M138 128 v-16 M138 112 q-9 -3 -9 -12 q9 1 9 12 q0 -12 9 -14 q1 11 -9 14" fill="var(--leaf)" stroke="var(--leaf)" stroke-width="2"/></svg>`

const CAFE = `<div class="wall"></div><div class="windows">${WINDOW}${WINDOW}</div><div class="lamps">${LAMP}${LAMP}${LAMP}</div><div class="floor"></div>${COUNTER}${TABLE}`

let timer = 0

/** Puts the background into `box`. The colours of each one live in backgrounds.css under body[data-background]. */
export function paint(box, id) {
  clearInterval(timer)
  document.body.dataset.background = id
  box.innerHTML = id === 'plain' ? '' : id === 'cafe' ? CAFE + walkers() : '<i></i><i></i><i></i><i></i>'
  // Left alone, these would redraw as often as the screen does. The app stays open all day, so they get fewer frames.
  const moving = box.getAnimations({ subtree: true }), rate = id === 'cafe' ? 20 : 8
  if (!moving.length) return
  let time = 0, last = performance.now()
  for (const animation of moving) animation.pause()
  timer = setInterval(() => {
    const now = performance.now(), passed = now - last
    last = now
    if (document.hidden) return
    time += Math.min(passed, 200)
    for (const animation of moving) animation.currentTime = time
  }, 1000 / rate)
}

/** A face for the button that chooses the café. */
export const dogFace = `<svg viewBox="26 0 84 84" aria-hidden="true">${head(SHIBA)}</svg>`
