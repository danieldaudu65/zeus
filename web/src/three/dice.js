/*
 * The sound of dice rolling on a wooden table, for when somebody spins the circle.
 * The sound is made here in code, so there is no file to download.
 */
let audio = null, clacks = null, master = null
let on = true
try { on = localStorage.getItem('zeus-sound') !== 'off' } catch { /* private mode */ }

// One die hitting wood: a tiny crack, the hard ring of the die, and a low knock from the table
export function makeClack(rate, random = Math.random) {
  const size = Math.floor(rate * 0.11), data = new Float32Array(size)
  const ring = 1500 + random() * 900, ring2 = ring * (1.62 + random() * 0.2), wood = 210 + random() * 90
  let low = 0, top = 0
  for (let i = 0; i < size; i++) {
    const t = i / rate, noise = random() * 2 - 1
    low += (noise - low) * 0.55
    data[i] = low * 0.75 * Math.exp(-t / 0.0045)
      + Math.sin(6.2832 * ring * t) * 0.34 * Math.exp(-t / 0.011)
      + Math.sin(6.2832 * ring2 * t) * 0.2 * Math.exp(-t / 0.007)
      + Math.sin(6.2832 * wood * t) * 0.5 * Math.exp(-t / 0.022)
    data[i] *= Math.min(1, t / 0.0004)
    top = Math.max(top, Math.abs(data[i]))
  }
  for (let i = 0; i < size; i++) data[i] *= 0.9 / top
  return data
}

// Phones only allow sound after a tap, so get ready on every one. iPhones also stop the sound
// when the app is left or a call comes in, and sometimes never bring it back. Then a new one is made.
let stale = false, asked = 0
function build() {
  audio?.close?.()?.catch?.(() => {})
  audio = new (window.AudioContext || window.webkitAudioContext)()
  master = audio.createDynamicsCompressor()
  const volume = audio.createGain(); volume.gain.value = 1.6
  volume.connect(master).connect(audio.destination); master = volume
  clacks = Array.from({ length: 8 }, () => { const b = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.11), audio.sampleRate); b.getChannelData(0).set(makeClack(audio.sampleRate)); return b })
  stale = false; asked = 0
}
function wake(e) {
  if (!on) return
  try {
    const lifted = e?.type !== 'pointerdown' // iPhones count lifting the finger as the tap, not touching down
    if (!audio || audio.state === 'closed' || (lifted && (stale || asked >= 2))) build()
    if (audio.state === 'running') { asked = 0; return }
    if (lifted) asked++
    audio.resume()?.catch?.(() => {})
    const quiet = audio.createBufferSource() // a silent moment, which unlocks sound on iPhones
    quiet.buffer = audio.createBuffer(1, 1, audio.sampleRate); quiet.connect(audio.destination); quiet.start()
  } catch { audio = null }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) stale = true })

function clack(power, after = 0, pitch = 1) {
  if (!on || audio?.state !== 'running') return
  const s = audio.createBufferSource(), g = audio.createGain()
  s.buffer = clacks[Math.floor(Math.random() * clacks.length)]
  s.playbackRate.value = pitch * (0.86 + Math.random() * 0.3)
  g.gain.value = power * (0.7 + Math.random() * 0.3)
  s.connect(g).connect(master); s.start(audio.currentTime + after)
}

// Call roll(angle turned, seconds) every frame. play and now can be swapped for testing.
export function createRoll(play = clack) {
  let live = false, travel = 0, gap = 0.1, wait = 0, top = 0
  return {
    start() { if (!live) top = 0; live = true },
    roll(turned, dt, held) {
      if (!live || dt <= 0) return
      const speed = Math.abs(turned) / dt
      top = Math.max(top, speed); wait -= dt; travel += Math.abs(turned)
      if (travel > gap && wait <= 0) {
        const power = Math.min(0.8, 0.16 + speed * 0.075)
        play(power, 0, 1)
        if (Math.random() < 0.4) play(power * 0.55, 0.022 + Math.random() * 0.035, 1.12) // two dice knocking
        travel = 0; gap = 0.1 + Math.random() * 0.17; wait = 0.032
      }
      if (!held && speed < 0.22) { // the dice come to rest
        if (top > 2) { play(0.42, 0.03, 0.84); play(0.26, 0.15 + Math.random() * 0.05, 0.9); play(0.13, 0.27, 0.95) }
        live = false
      }
    },
  }
}

const WAVES = '<path d="M16 9a4.5 4.5 0 0 1 0 6M18.7 6.3a8.5 8.5 0 0 1 0 11.4"/>', CROSS = '<path d="m16.5 9.5 5 5m0-5-5 5"/>'

// The dice sound for one circle, with its own small on and off button
export function createDice(box) {
  const dice = createRoll()
  const button = document.createElement('button')
  button.type = 'button'
  button.style.cssText = 'position:absolute;right:12px;bottom:8px;width:46px;height:46px;display:grid;place-items:center;border:0;padding:0;border-radius:15px;background:rgba(4,38,15,.55);color:#cdeed8;cursor:pointer;z-index:2'
  const paint = () => {
    button.setAttribute('aria-label', 'Rolling sound'); button.setAttribute('aria-pressed', String(on))
    button.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>${on ? WAVES : CROSS}</svg>`
  }
  button.addEventListener('click', (e) => {
    e.stopPropagation()
    on = !on
    try { localStorage.setItem('zeus-sound', on ? 'on' : 'off') } catch { /* private mode */ }
    paint()
    if (on) { wake(e); setTimeout(() => { clack(0.8); clack(0.5, 0.09); clack(0.3, 0.2) }, 150) }
  })
  paint(); box.append(button)
  const taps = ['pointerdown', 'touchend', 'click', 'keydown']
  for (const t of taps) window.addEventListener(t, wake, { capture: true, passive: true })
  return {
    start: dice.start, roll: dice.roll,
    show: (yes) => { button.style.display = yes ? 'grid' : 'none' },
    destroy() { for (const t of taps) window.removeEventListener(t, wake, { capture: true }); button.remove() },
  }
}
