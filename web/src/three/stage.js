/*
 * The live 3D part. One canvas, three sets: the ajor circle, the logo with coins, and the podium.
 * Everything is built from simple shapes here, so there are no 3D files to download.
 */
import { createDice } from './dice.js'

const TAU = Math.PI * 2
const clamp01 = (t) => Math.min(1, Math.max(0, t))
const ease = {
  out: (t) => 1 - (1 - t) ** 3,
  back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2,
  bounce(t) {
    const n = 7.5625, d = 2.75
    if (t < 1 / d) return n * t * t
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375
    return n * (t -= 2.625 / d) * t + 0.984375
  },
}

/** @param {HTMLElement} box @param {{ onTap: (slot: number) => void, touch?: string }} options */
export async function createStage(box, { onTap, touch = 'none' }) {
  const T = await import('three')
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const canvas = document.createElement('canvas')
  canvas.style.touchAction = touch
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', '3D ajor circle. The same members are listed on the My ajor screen.')
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 80)

  // Soft studio light for the reflections
  const room = new T.Scene()
  const panel = (color, power, w, h, x, y, z) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m)
  }
  room.background = new T.Color('#2f7a4b')
  panel('#ffffff', 7, 6, 4, -5, 7, 4); panel('#eafff0', 3, 4, 7, 8, 3, 2); panel('#ffffff', 4, 8, 2, 0, 6, -7)
  scene.environment = new T.PMREMGenerator(renderer).fromScene(room, 0.03).texture
  scene.environmentIntensity = 0.75
  const sun = new T.DirectionalLight('#fff8e6', 2.1)
  sun.position.set(-4, 9, 6); sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 })
  scene.add(sun)

  // ---------- materials and shapes ----------
  const mats = {}
  const mat = (color, o = {}) => (mats[color + JSON.stringify(o)] ??= new T.MeshStandardMaterial({ color, roughness: 0.36, ...o }))
  const gold = mat('#f5b92e', { metalness: 1, roughness: 0.24 })
  const mesh = (geo, m, parent, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.position.set(x, y, z); parent?.add(o); return o
  }
  const lathe = (pts, n = 48) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), n)
  const disc = (r, h, b = 0.05) => {
    const p = [[0, 0], [r - b, 0]]
    for (let i = 1; i <= 5; i++) p.push([r - b + b * Math.sin(i * TAU / 20), b - b * Math.cos(i * TAU / 20)])
    for (let i = 0; i <= 5; i++) p.push([r - b + b * Math.cos(i * TAU / 20), h - b + b * Math.sin(i * TAU / 20)])
    return lathe([...p, [0, h]], 72)
  }
  const bodyGeo = (() => {
    const p = [[0, 0], [0.36, 0], [0.4, 0.03], [0.405, 0.09]]
    for (let k = 1; k <= 14; k++) { const t = k / 14; p.push([0.405 - 0.235 * t ** 0.85 + 0.045 * Math.sin(t * Math.PI), 0.09 + 0.86 * t]) }
    return lathe([...p, [0.1, 0.99], [0, 1]], 40)
  })()
  const headGeo = new T.SphereGeometry(0.285, 36, 24)
  const coinGeo = lathe([[0, 0], [0.35, 0], [0.38, 0.03], [0.38, 0.085], [0.355, 0.11], [0.31, 0.11], [0.29, 0.088], [0, 0.088]], 40)
  const padGeo = disc(0.56, 0.1, 0.04)
  const pawn = (color) => {
    const g = new T.Group(); const m = mat(color)
    mesh(bodyGeo, m, g); mesh(headGeo, m, g, 0, 1.2, 0)
    return g
  }
  const coin = (parent, x, y, z) => mesh(coinGeo, gold, parent, x, y, z)

  function logo(size) {
    const g = new T.Group()
    const k = (x, y) => new T.Vector2((x - 100) / 100, (100 - y) / 100)
    const shape = (pts) => new T.Shape(pts.map(([x, y]) => k(x, y)))
    const s = new T.Shape(), h = 0.95, r = 0.36
    s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.absarc(h - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(h, h - r); s.absarc(h - r, h - r, r, 0, Math.PI / 2)
    s.lineTo(-h + r, h); s.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-h, -h + r); s.absarc(-h + r, -h + r, r, Math.PI, 1.5 * Math.PI)
    const solid = (sh, depth, b) => new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 4, curveSegments: 20 })
    mesh(solid(s, 0.28, 0.05), mat('#1fa64a', { roughness: 0.3 }), g, 0, 0, -0.14)
    // The Z is cut by a ring around the coin, as in the logo
    const cut = (x0, y0, x1, y1) => {
      const dx = x1 - x0, dy = y1 - y0, a = dx * dx + dy * dy, b = 2 * ((x0 - 100) * dx + (y0 - 100) * dy), c = (x0 - 100) ** 2 + (y0 - 100) ** 2 - 784, q = Math.sqrt(b * b - 4 * a * c)
      return [(-b - q) / 2 / a, (-b + q) / 2 / a].map((t) => [x0 + t * dx, y0 + t * dy])
    }
    const A = cut(156, 68, 86, 132)[0], B = cut(44, 132, 114, 68)[1]
    const at = ([x, y]) => Math.atan2(y - 100, x - 100)
    let d = at(B) - at(A); d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI
    const arc = Array.from({ length: 17 }, (_, i) => [100 + 28 * Math.cos(at(A) + d * i / 16), 100 + 28 * Math.sin(at(A) + d * i / 16)])
    const top = [[44, 44], [156, 44], [156, 68], ...arc, [114, 68], [44, 68]]
    const white = mat('#ffffff', { roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.32 })
    for (const part of [top, top.map(([x, y]) => [200 - x, 200 - y])]) mesh(solid(shape(part), 0.07, 0.018), white, g, 0, 0, 0.19)
    const dot = new T.Shape(); dot.absarc(0, 0, 0.18, 0, TAU)
    mesh(solid(dot, 0.07, 0.018), white, g, 0, 0, 0.19)
    g.scale.setScalar(size)
    return g
  }
  const label = (text, size, color) => {
    const c = document.createElement('canvas'); c.width = c.height = 128
    const x = c.getContext('2d'); x.fillStyle = color; x.font = '900 92px "Red Hat Display", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 70)
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4
    return new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
  }

  // ---------- small animation helper ----------
  const running = new Set()
  function tween(ms, step, { delay = 0, curve = ease.out } = {}) {
    return new Promise((done) => {
      if (calm.matches) { step(1); return done() }
      const t = { start: performance.now() + delay, ms, step, curve, done }
      if (delay) step(curve(0))
      running.add(t)
    })
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, calm.matches ? 0 : ms))

  // ---------- the circle ----------
  const R = 3
  const circle = new T.Group()
  mesh(disc(4.1, 0.5, 0.14), mat('#0f7a38', { roughness: 0.42 }), circle, 0, -0.5, 0)
  mesh(disc(3.75, 0.12), mat('#1fa64a', { roughness: 0.42 }), circle)
  mesh(disc(1.2, 0.22, 0.06), mat('#0b5f2b'), circle, 0, 0.12, 0)
  const heart = logo(1.12); heart.position.y = 1.45; circle.add(heart)
  const glowMat = new T.MeshStandardMaterial({ color: '#d8ff5e', emissive: '#c6f03c', emissiveIntensity: 0.7, roughness: 0.4 })
  // Ajors can have more or fewer than 10 slots. Members get smaller when the circle is full.
  let pads = []
  let small = 1
  const makePads = (count) => Array.from({ length: count }, (_, i) => {
    const a = (i * TAU) / count, x = R * Math.sin(a), z = R * Math.cos(a)
    const pad = mesh(padGeo, mat('#0b5f2b'), circle, x, 0.12, z)
    const plus = new T.Group(); plus.position.set(x, 0.235, z); plus.rotation.y = a
    mesh(new T.BoxGeometry(0.56, 0.05, 0.15), mat('#0b5f2b'), plus); mesh(new T.BoxGeometry(0.15, 0.05, 0.56), mat('#0b5f2b'), plus)
    circle.add(plus)
    const num = label(String(i + 1), 0.5, '#d9f7e2'); num.rotation.set(-Math.PI / 2, 0, a, 'YXZ'); num.position.set(3.72 * Math.sin(a), 0.128, 3.72 * Math.cos(a)); circle.add(num)
    const spot = new T.Group(); spot.position.set(x, 0.22, z); circle.add(spot)
    for (const o of [pad, plus, spot]) { o.userData.slot = i + 1; o.scale.setScalar(small) }
    num.scale.setScalar(Math.max(0.6, small))
    return { a, pad, plus, spot, num, color: '', coin: null, state: '' }
  })
  const shades = ['#ffffff', '#a9efbf', '#ffffff', '#35d46a', '#d9f7e2', '#ffffff', '#a9efbf', '#35d46a', '#ffffff', '#d9f7e2']

  // slots: [{ n, open, empty, mine, paid }]. An empty place has nobody on it, but can't be asked for.
  function setCircle(slots) {
    if (slots.length !== pads.length) {
      for (const p of pads) circle.remove(p.pad, p.plus, p.spot, p.num)
      small = Math.min(1, 10.5 / slots.length)
      pads = makePads(slots.length)
    }
    for (const s of slots) {
      const p = pads[s.n - 1]
      const color = s.mine ? '#d8ff5e' : shades[(s.n - 1) % shades.length], free = s.open || s.empty
      const state = free ? 'free' : color
      p.plus.visible = s.open; p.pad.material = s.open ? glowMat : mat('#0b5f2b')
      if (p.state !== state) {
        p.state = state; p.spot.clear(); p.coin = null
        if (!free) p.spot.add(pawn(color))
      }
      if (!free && s.paid && !p.coin) p.coin = coin(p.spot, 0.42, 0, 0.42)
      if (p.coin && !s.paid) { p.spot.remove(p.coin); p.coin = null }
      if (p.coin) p.coin.position.set(0.5 * Math.sin(p.a + 0.9), -0.08, 0.5 * Math.cos(p.a + 0.9))
    }
  }

  // ---------- logo with my coins ----------
  const purse = new T.Group()
  const mark = logo(1.2); mark.position.y = 1.22; mark.rotation.x = -0.1; purse.add(mark)
  const pile = []
  const pileSpot = (i) => [[-1.75, 0.35], [1.75, 0.2], [2.55, -0.1], [-2.55, 0]][i % 4]
  function addCoin(animated, delay = 0) {
    const i = pile.length; if (i >= 48) return
    const [x, z] = pileSpot(i), y = Math.floor(i / 4) * 0.112
    const c = coin(purse, x + 0.03 * Math.sin(i * 2.3), y, z + 0.03 * Math.cos(i * 1.7)); pile.push(c)
    if (animated) tween(620, (t) => { c.position.y = y + (1 - t) * 4.5; c.rotation.x = (1 - t) * 5 }, { delay, curve: ease.bounce })
  }
  const setPile = (n) => { while (pile.length > n) purse.remove(pile.pop()); while (pile.length < n) addCoin(false) }

  // ---------- podium ----------
  const podium = new T.Group()
  const steps = [['#1fa64a', 1.25, -1.75, '2', '#ffffff'], ['#ffffff', 1.95, 0, '1', '#06351d'], ['#a9efbf', 0.8, 1.75, '3', '#06351d']].map(([color, h, x, n, ink]) => {
    const w = 0.83, r = 0.1, s = new T.Shape()
    s.moveTo(-w + r, 0); s.lineTo(w - r, 0); s.absarc(w - r, r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, r); s.absarc(-w + r, r, r, Math.PI, 1.5 * Math.PI)
    const g = new T.Group(); g.position.x = x; podium.add(g)
    mesh(new T.ExtrudeGeometry(s, { depth: 1.35, bevelSize: 0.05, bevelThickness: 0.05, bevelOffset: -0.05, bevelSegments: 4 }), mat(color), g, 0, 0, -0.7)
    const t = label(n, Math.min(1, h * 0.85), ink); t.position.set(0, h / 2, 0.71); g.add(t)
    const top = new T.Group(); top.position.y = h; g.add(top)
    return { g, top }
  })
  let podiumColors = ['#a9efbf', '#35d46a', '#ffffff']
  function setPodium(colors) { podiumColors = colors; steps.forEach((s, i) => { s.top.clear(); s.top.add(pawn(colors[i])) }) }
  setPodium(podiumColors)
  for (let i = 0; i < 4; i++) coin(podium, 3, i * 0.112, 0.2)
  for (let i = 0; i < 2; i++) coin(podium, -3, i * 0.112, 0.2)

  // ---------- switching between them ----------
  const sets = { circle, purse, podium }
  const views = {
    circle: { set: 'circle', w: 8.7, h: 7.1, y: 0.2, tilt: 0.66 },
    close: { set: 'circle', w: 6.2, h: 4.9, y: 1.0, tilt: 0.5 },
    purse: { set: 'purse', w: 7.2, h: 2.9, y: 1.12, tilt: 0.2 },
    podium: { set: 'podium', w: 7.4, h: 4.1, y: 1.65, tilt: 0.26 },
  }
  for (const s of Object.values(sets)) { s.visible = false; scene.add(s) }
  let view = views.circle
  const cam = { ...view }
  let shownSet = ''
  function show(name) {
    view = views[name]
    if (view.set === shownSet) return
    shownSet = view.set
    dice.show(shownSet === 'circle')
    for (const [k, s] of Object.entries(sets)) s.visible = k === view.set
    Object.assign(cam, { w: view.w, h: view.h, y: view.y, tilt: view.tilt })
    const s = sets[view.set]
    tween(650, (t) => s.scale.setScalar(Math.max(0.01, t)), { curve: ease.back })
    if (view.set === 'podium') steps.forEach((p, i) => {
      const order = [1, 2, 0][i]
      tween(500, (t) => { p.g.scale.y = Math.max(0.01, t) }, { delay: 150 + order * 170, curve: ease.back })
      tween(560, (t) => { p.top.children[0].position.y = (1 - t) * 3 }, { delay: 420 + order * 170, curve: ease.bounce })
    })
  }

  // ---------- turning and tapping ----------
  const dice = createDice(box)
  let yaw = 0, yawTo = 0, spin = 0, drag = null, idle = performance.now(), swing = 0
  const face = (n) => { if (!pads[n - 1]) return; const want = -pads[n - 1].a; yawTo = want + Math.round((yaw - want) / TAU) * TAU; spin = 0; idle = performance.now() }
  const ray = new T.Raycaster()
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, last: e.clientX, moved: false }; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing' })
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return
    const dx = e.clientX - drag.last; drag.last = e.clientX
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) drag.moved = true
    if (drag.moved) { yawTo += dx * 0.011; spin = Math.max(-0.4, Math.min(0.4, dx * 0.011)); idle = performance.now(); if (shownSet === 'circle') dice.start() }
  })
  const end = (e) => {
    canvas.style.cursor = ''
    if (drag && !drag.moved && e.type === 'pointerup' && shownSet === 'circle') {
      const b = canvas.getBoundingClientRect()
      ray.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera)
      const hit = ray.intersectObject(circle, true)[0]
      let o = hit?.object
      while (o && !o.userData.slot) o = o.parent
      if (o) onTap(o.userData.slot)
      else if (hit) { // thumbs are wide: a near miss counts as the closest place
        const at = circle.worldToLocal(hit.point.clone())
        const far = pads.map((p) => Math.hypot(p.pad.position.x - at.x, p.pad.position.z - at.z)), near = Math.min(...far)
        if (near < 1.1) onTap(far.indexOf(near) + 1)
      }
    }
    drag = null
  }
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end)

  // ---------- moments ----------
  async function nod(n) { // a little jump when tapped
    if (!pads[n - 1]) return
    const s = pads[n - 1].spot
    return tween(520, (t) => { s.position.y = 0.22 + Math.sin(t * Math.PI) * 0.55; const q = 1 + Math.sin(t * TAU) * 0.08; s.scale.set(small / q, small * q, small / q) }, { curve: (t) => t })
  }
  async function dropIn(n) { // the new member lands on the open place
    if (!pads[n - 1]) return
    face(n)
    const s = pads[n - 1].spot
    if (!s.children.length) s.add(pawn('#d8ff5e'))
    s.position.y = 7
    await wait(150)
    await tween(900, (t) => { s.position.y = 0.22 + (1 - t) * 6 }, { curve: ease.bounce })
    splash(pads[n - 1], 10)
    pads.forEach((p, i) => { if (i !== n - 1) { const d = Math.min(Math.abs(i - n + 1), pads.length - Math.abs(i - n + 1)); setTimeout(() => nod(i + 1), d * 70) } })
  }
  function wave(from = 1) { // everyone hops, one after the other
    if (calm.matches) return
    pads.forEach((_, i) => setTimeout(() => nod(((from - 1 + i) % pads.length) + 1), 250 + i * Math.min(90, 900 / pads.length)))
  }
  async function payCoin(n) {
    const c = pads[n - 1]?.coin
    if (c) await tween(800, (t) => { c.position.y = -0.08 + (1 - t) * 4 }, { curve: ease.bounce })
  }
  const loose = []
  function splash(at, count, power = 1) {
    if (calm.matches) return
    for (let i = 0; i < count; i++) {
      const c = coin(circle, at.pad.position.x, 0.6, at.pad.position.z); c.scale.setScalar(0.45 + Math.random() * 0.3)
      const a = Math.random() * TAU, v = (0.6 + Math.random() * 1.8) * power
      loose.push({ c, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (3.6 + Math.random() * 3.2) * power, rx: Math.random() * 9, rz: Math.random() * 9, life: 2.4 })
    }
  }
  async function cashOut(n) { // hop around the circle, then a fountain of gold
    if (!pads[n - 1]) return
    for (let i = 1; i < n; i++) { face(i); nod(i); await wait(Math.min(230, 2100 / n)) }
    face(n); show('close'); await wait(450)
    const s = pads[n - 1].spot
    tween(900, (t) => { s.position.y = 0.22 + t * 0.7 }, { curve: ease.back })
    for (let i = 0; i < 9; i++) { splash(pads[n - 1], 7, 1.15); await wait(190) }
    await wait(500)
    tween(500, (t) => { s.position.y = 0.92 - t * 0.7 }, { curve: ease.bounce })
  }

  // ---------- every frame ----------
  function size() {
    const w = box.clientWidth, h = box.clientHeight
    if (w < 2 || h < 2) return
    renderer.setSize(w, h, false); camera.aspect = w / h; draw()
  }
  function draw() {
    const half = Math.tan((camera.fov * Math.PI) / 360)
    const d = Math.max(cam.h / 2 / half, cam.w / 2 / (half * camera.aspect))
    camera.position.set(0, cam.y + d * Math.sin(cam.tilt), d * Math.cos(cam.tilt)); camera.lookAt(0, cam.y, 0); camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  let before = performance.now(), loop = 0, seen = true
  function frame(now) {
    loop = requestAnimationFrame(frame)
    const dt = Math.min(0.1, (now - before) / 1000); before = now
    if (!seen || box.clientHeight < 2) return
    for (const t of running) {
      const k = clamp01((now - t.start) / t.ms)
      if (now >= t.start) t.step(t.curve(k))
      if (k >= 1) { running.delete(t); t.done() }
    }
    if (!drag && Math.abs(spin) > 0.0004) { // the same roll on fast and slow phones
      yawTo += spin * dt * 60; spin *= (calm.matches ? 0.9 : 0.955) ** (dt * 60); idle = now
    }
    // When nobody touches it, the circle swings gently and keeps the same place in front
    const rest = !calm.matches && !drag && now - idle > 1500 ? Math.sin((now - idle - 1500) / 1700) * 0.24 : 0
    swing += (rest - swing) * (1 - Math.exp(-4 * dt))
    const turned = (yawTo - yaw) * (calm.matches ? 1 : 1 - Math.exp(-9 * dt))
    yaw += turned
    dice.roll(turned, dt, !!drag)
    circle.rotation.y = yaw + swing
    const sway = calm.matches ? 0 : Math.sin(now / 1100)
    heart.rotation.set(-0.12, -yaw - swing - 0.2 + sway * 0.12, 0); heart.position.y = 1.45 + sway * 0.05
    mark.rotation.y = -0.3 + sway * 0.18
    podium.rotation.y = sway * 0.08
    glowMat.emissiveIntensity = 0.65 + sway * 0.3
    for (const p of pads) if (p.plus.visible) p.plus.position.y = 0.24 + (calm.matches ? 0 : Math.abs(Math.sin(now / 420)) * 0.12)
    const k = 1 - Math.exp(-6 * dt)
    for (const q of ['w', 'h', 'y', 'tilt']) cam[q] += (view[q] - cam[q]) * k
    for (let i = loose.length - 1; i >= 0; i--) {
      const o = loose[i]; o.life -= dt; o.vy -= 12 * dt
      o.c.position.x += o.vx * dt; o.c.position.z += o.vz * dt; o.c.position.y += o.vy * dt; o.c.rotation.x += o.rx * dt; o.c.rotation.z += o.rz * dt
      if (o.c.position.y < 0.14 && o.vy < 0 && Math.hypot(o.c.position.x, o.c.position.z) < 4) { o.c.position.y = 0.14; o.vy *= -0.4; o.vx *= 0.7; o.vz *= 0.7; o.rx *= 0.5; o.rz *= 0.5 }
      if (o.life < 0.4) o.c.scale.multiplyScalar(0.86)
      if (o.life < 0) { circle.remove(o.c); loose.splice(i, 1) }
    }
    draw()
  }
  box.prepend(canvas)
  const sizes = new ResizeObserver(size); sizes.observe(box); size()
  const sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting }); sight.observe(box) // rest when scrolled away
  loop = requestAnimationFrame(frame)
  function destroy() {
    cancelAnimationFrame(loop); sizes.disconnect(); sight.disconnect(); dice.destroy(); canvas.remove(); renderer.dispose(); renderer.forceContextLoss()
  }
  return {
    destroy, show, setCircle, face, nod, wave, dropIn, payCoin, cashOut, setPile, setPodium,
    rain: (n) => { for (let i = 0; i < n; i++) addCoin(true, i * 95) },
  }
}
