/* Pofy for the web, ported from the app (eklenti/pofy-live/hooks/register.tsx + pofy-client.tsx, menubar/web/aqua-*.ts).
   Same bell shape and swim pulse, same eyes, same blink/glance loop, same tentacle spring simulation, same halo. */
;(() => {
  const PERIOD = 2.8
  const n2 = n => Math.round(n * 100) / 100
  const r2 = n2
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const swimPulse = (time, delay = 0) => {
    const c = (((time / PERIOD - delay) % 1) + 1) % 1
    if (c > 0.8) return 0
    return c < 0.18 ? (1 - Math.cos((Math.PI * c) / 0.18)) / 2 : (1 + Math.cos((Math.PI * (c - 0.18)) / 0.62)) / 2
  }
  // Bell: components/PoflowBot.tsx via register.tsx:93 — identical.
  function bellShape(time) {
    const strength = 1.4
    const rim = swimPulse(time) * strength, flank = swimPulse(time, 0.045) * strength, crown = swimPulse(time, 0.09) * strength, lip = swimPulse(time, 0.025) * strength
    return `M50 ${n2(3.4 * crown)}C${n2(22 + 2 * crown)} ${n2(3.4 * crown)} ${n2(2 + 2.5 * flank)} ${n2(29 + 1.5 * flank)} ${n2(2.5 * rim)} ${n2(58 - 2 * rim)}C${n2(2.5 * rim)} ${n2(65 - 3 * rim)} ${n2(12 + 2 * rim)} ${n2(68 - 3.4 * lip)} 25 ${n2(68 - 1.5 * lip)}Q50 ${n2(68 - 3.4 * lip)} 75 ${n2(68 - 1.5 * lip)}C${n2(88 - 2 * rim)} ${n2(68 - 3.4 * lip)} ${n2(100 - 2.5 * rim)} ${n2(65 - 3 * rim)} ${n2(100 - 2.5 * rim)} ${n2(58 - 2 * rim)}C${n2(98 - 2.5 * flank)} ${n2(29 + 1.5 * flank)} ${n2(78 - 2 * crown)} ${n2(3.4 * crown)} 50 ${n2(3.4 * crown)}Z`
  }
  const EYE_W = 12.5, EYE_H = 20.833, EYE_Y = 29.833, EYE_CY = 40.25
  const eyeShape = (cxE, happy) => {
    const x = cxE - EYE_W / 2, y = EYE_Y, w = EYE_W, h = EYE_H
    return happy
      ? `<path d="M${x} ${y + h * 0.5}A${w * 0.5} ${h * 0.5} 0 0 1 ${x + w} ${y + h * 0.5}L${x + w} ${y + h - h * 0.382}A${w * 0.382} ${h * 0.382} 0 0 1 ${x + w - w * 0.382} ${y + h}L${x + w * 0.382} ${y + h}A${w * 0.382} ${h * 0.382} 0 0 1 ${x} ${y + h - h * 0.382}Z" fill="#090a0b"/>`
      : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="#090a0b"/>`
  }

  // Tentacles: the app's spring simulation (pofy-client.tsx goalsFor / advanceStrand / strandPath / buildCycle).
  const ROOTS = [8, 16, 24], REST = [15, 18, 15]
  const goalsFor = (s, i, o) => {
    s.affectionVelocity += (((o.contact ? 1 : o.happy ? 0.55 : 0) - s.affection) * 95 - s.affectionVelocity * 13) * o.dt
    s.affection += s.affectionVelocity * o.dt
    const wave = (o.phase / PERIOD) * Math.PI * 2 - i * 0.35
    const wake = swimPulse(o.phase, 0.11 + i * 0.015)
    const goal = o.targetBend * [0.85, 1.1, 0.95][i] + o.drag + o.reach + s.affection * ((i - 1) * 4.5 + Math.sin(o.t * 0.0045 - i * 0.8) * 1.5)
      + (o.pressed ? 0 : Math.sin(wave) * 0.35 - (i - 1) * wake * 1.3) + (o.mood ? (i - 1) * 2 : 0) + (o.bias ?? 0)
    const stretch = o.targetStretch + wake * 0.1 + Math.sin(wave - 0.7) * 0.02 + s.affection * 0.16 + (o.sbias ?? 0)
    const tipGoal = s.bend * 1.3 + Math.sin(wave - 1.1) * 0.65 + s.affection * Math.sin(o.t * 0.0045 - i * 0.8 - 0.6) * 4 + (o.tbias ?? 0)
    return { goal, stretch, tipGoal }
  }
  const advanceStrand = (s, i, g, dt) => {
    s.velocity += ((g.goal - s.bend) * [65, 50, 60][i] - s.velocity * 12) * dt; s.bend += s.velocity * dt
    s.stretchVelocity += ((g.stretch - s.length) * 70 - s.stretchVelocity * 9) * dt; s.length += s.stretchVelocity * dt
    s.tipVelocity += ((g.tipGoal - s.tip) * 50 - s.tipVelocity * 8) * dt; s.tip += s.tipVelocity * dt
  }
  const strandPath = (st, i) => {
    const root = ROOTS[i], length = REST[i] * st.length, middle = root + st.bend * 0.65, tip = root + st.tip
    return [`M${root} 1C${root} ${r2(1 + length * 0.25)} ${r2(middle)} ${r2(1 + length * 0.38)} ${r2(middle)} ${r2(1 + length * 0.58)}S${r2(tip)} ${r2(1 + length * 0.86)} ${r2(tip)} ${r2(1 + length)}`, r2(2 / Math.sqrt(Math.max(1, st.length)))]
  }
  let CYCLE = null
  function buildCycle() {
    if (CYCLE) return CYCLE
    const K = 0.62, b = (100 * K) / 0.6
    const sts = [0, 1, 2].map(() => ({ bend: 0, velocity: 0, length: 1, stretchVelocity: 0, tip: 0, tipVelocity: 0, affection: 0, affectionVelocity: 0 }))
    let lift = 0, liftV = 0, ph = 0
    const dt = 1 / 120, samples = 24, rec0 = 8 * PERIOD
    const tp = [[], [], []], sw = [[], [], []], lifts = []
    let k = 0
    for (let t = 0; t <= 9 * PERIOD; t += dt, ph += dt) {
      const thrust = swimPulse(ph, 0.035)
      liftV += ((-thrust * 0.045 - lift) * 32 - liftV * 7) * dt
      lift += liftV * dt
      sts.forEach((st, i) => advanceStrand(st, i, goalsFor(st, i, { phase: ph, targetBend: 0, targetStretch: 1, drag: 0, reach: 0, contact: false, happy: false, pressed: false, mood: false, t: t * 1000, dt }), dt))
      if (k <= samples && t - rec0 >= (k * PERIOD) / samples) {
        sts.forEach((st, i) => { const [d, w] = strandPath(st, i); tp[i].push(d); sw[i].push(w) })
        lifts.push(r2(lift * b)); k++
      }
    }
    return (CYCLE = { tp, sw, lift: lifts })
  }

  // Blink (18 s loop: blink, double blink, right wink) and glance, from register.tsx idleSvg.
  const LOOP = 18
  const frames = (events, extra = [], open = 1) => {
    const pts = [[0, 1, open]]
    const all = [...events.map(([t0]) => [t0, 0.22, 'b']), ...extra.map(([t0, d]) => [t0, d, 'w'])].sort((a, b) => a[0] - b[0])
    for (const [t0, d, kind] of all) {
      if (kind === 'b') pts.push([t0, 1, open], [t0 + d * 0.24, 1.08, 0.08], [t0 + d * 0.38, 1.08, 0.08], [t0 + d * 0.74, 1, open * 0.88], [t0 + d, 1, open])
      else pts.push([t0, 1, open], [t0 + d * 0.2, 1, 0.12], [t0 + d * 0.52, 1, 0.12], [t0 + d * 0.8, 1, open * 0.92], [t0 + d, 1, open])
    }
    pts.push([LOOP, 1, open])
    return { keyTimes: pts.map(p => n2(p[0] / LOOP)).join(';'), values: pts.map(p => `${p[1]} ${p[2]}`).join(';') }
  }
  const blinks = [[3.4, 0.22], [8.8, 0.22], [9.15, 0.22], [14, 0.22]]
  const fL = frames(blinks), fR = frames(blinks, [[11.5, 0.34]])
  const glance = (() => {
    const g = [[0, 0, 0], [5.8, 0, 0], [6.05, 5, 2], [7.4, 5, 2], [7.65, 0, 0], [15.2, 0, 0], [15.45, -5, -2.5], [16.4, -5, -2.5], [16.65, 0, 0], [LOOP, 0, 0]]
    return { keyTimes: g.map(p => n2(p[0] / LOOP)).join(';'), values: g.map(p => `${p[1]} ${p[2]}`).join(';') }
  })()

  let uid = 0
  // Costume (on the bell, at the origin like the app's accSvg) and a held tool at the right tentacle's tip, swaying gently.
  const HELD = new Set(['ham', 'mag', 'tub', 'pen'])
  function wearSvg(list, bPh) {
    const W = window.PofyWear
    if (!list || !list.length || !W) return ''
    return list.map(k => {
      const body = W[k]; if (!body) return ''
      if (!HELD.has(k)) return `<g>${body}</g>`
      const g = W.GRIP[k] || [0, 0], big = W.BIG[k] || 1
      return `<g transform="translate(84 92)"><g><animateTransform attributeName="transform" type="rotate" values="-8;4;-8" dur="${PERIOD * 2}s" begin="${bPh}" repeatCount="indefinite"/>` +
        `<g transform="scale(${big * 1.15})"><g transform="translate(${-g[0]} ${-g[1]})">${body}</g></g></g></g>`
    }).join('')
  }
  /** Pofy SVG in the app's local 0..100 units. opts: fill, agent (claude|codex|antigravity|mail), phase (s), happy, img base. */
  function pofySvg(opts = {}) {
    const fill = opts.fill || '#fff', ph = opts.phase ?? Math.random() * PERIOD, rt = opts.rt ?? Math.random() * LOOP
    const cyc = buildCycle()
    const bPh = `-${n2(ph % PERIOD)}s`, bLoop = `-${n2(rt % LOOP)}s`
    const bell = []
    for (let k = 0; k <= 24; k++) bell.push(bellShape((k * PERIOD) / 24))
    const eye = (cxE, f) => `<g transform="translate(${cxE} ${EYE_CY})"><g><animateTransform attributeName="transform" type="scale" values="${f.values}" keyTimes="${f.keyTimes}" dur="${LOOP}s" begin="${bLoop}" repeatCount="indefinite"/><g transform="translate(${-cxE} ${-EYE_CY})">${eyeShape(cxE, !!opts.happy)}</g></g></g>`
    const tent = [0, 1, 2].map(i => `<path d="${cyc.tp[i][0]}" stroke-width="${cyc.sw[i][0]}"><animate attributeName="d" values="${cyc.tp[i].join(';')}" dur="${PERIOD}s" begin="${bPh}" repeatCount="indefinite"/></path>`).join('')
    const id = `pf${++uid}`
    const badge = opts.agent
      ? `<g transform="translate(50 19)"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -.8;0 0" dur="${PERIOD}s" begin="${bPh}" repeatCount="indefinite"/><g><animateTransform attributeName="transform" type="scale" values="1;1.06;1" dur="${PERIOD}s" begin="${bPh}" repeatCount="indefinite"/>` +
        `<defs><clipPath id="${id}c"><circle r="10.6"/></clipPath></defs><image href="${opts.img || 'img/'}agent-${opts.agent}.png" x="-13" y="-13" width="26" height="26" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}c)" opacity=".92"/></g></g></g>`
      : ''
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -8 112 112" overflow="visible" aria-hidden="true">` +
      `<g><animateTransform attributeName="transform" type="translate" values="${cyc.lift.map(l => `0 ${n2(l)}`).join(';')}" dur="${PERIOD}s" begin="${bPh}" repeatCount="indefinite"/>` +
      `<g transform="translate(0 39) scale(3.125)" fill="none" stroke="${fill}" stroke-linecap="round">${tent}</g>` +
      `<path fill="${fill}" d="${bell[0]}"><animate attributeName="d" values="${bell.join(';')}" dur="${PERIOD}s" begin="${bPh}" repeatCount="indefinite"/></path>${badge}` +
      `<g><animateTransform attributeName="transform" type="translate" values="${glance.values}" keyTimes="${glance.keyTimes}" dur="${LOOP}s" begin="${bLoop}" repeatCount="indefinite"/>${eye(35.417, fL)}${eye(64.583, fR)}</g>` +
      wearSvg(opts.wear, bPh) + '</g></svg>'
  }

  // Island colours (aqua-reefs.ts CORAL) and the Pofy body tint (fillOf = shade(CORAL[i][0], .18)).
  const CORAL = [['#f59ab5', '#c86b8a'], ['#6fd3b0', '#3e9c80'], ['#b9a6f2', '#8571c7'], ['#f5b36b', '#c78440'], ['#7fd6e6', '#4aa3b5'], ['#f2877e', '#c2564e'], ['#a8d86f', '#76a441'], ['#8fb0f5', '#5b7fcc']]
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), ch = v => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => ch(v).toString(16).padStart(2, '0')).join('') }
  const mix = (a, b, t) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); return '#' + [16, 8, 0].map(o => Math.round(((p >> o) & 255) * (1 - t) + ((q >> o) & 255) * t).toString(16).padStart(2, '0')).join('') }
  const n1 = v => v.toFixed(1)
  const fillOf = ci => shade(CORAL[ci][0], 0.18)

  // Surface waves (aqua-base.ts surfInit) — identical path and layers.
  function surfSvg() {
    const wave = (a, b, c, ph) => { let d = ''; for (let x = 0; x <= 2400; x += 12) { const y = 14 + a * Math.sin((2 * Math.PI * x) / 600 + ph) + b * Math.sin((2 * Math.PI * x) / 300 + ph * 2.3) + c * Math.sin((2 * Math.PI * x) / 240 + ph * 0.7); d += `${x ? 'L' : 'M'}${x} ${y.toFixed(2)}` } return d }
    const layer = (cls, a, b, c, ph, front) => { const d = wave(a, b, c, ph), id = `sg${cls}${++uid}`
      return `<svg class="wv ${cls}" viewBox="0 0 1200 28" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fdde6" stop-opacity=".3"/><stop offset="1" stop-color="#9fdde6" stop-opacity="0"/></linearGradient></defs>${front ? `<path d="${d}L2400 28L0 28Z" fill="url(#${id})"/>` : ''}<path d="${d}" fill="none" stroke="#9fdde6" stroke-opacity="${front ? 0.7 : 0.45}" stroke-width="${front ? 1.4 : 1}" vector-effect="non-scaling-stroke"/></svg>` }
    return '<i class="sky"></i>' + layer('w3', 3, 1.4, 0.8, 2.1, false) + layer('w2', 4, 1.8, 1, 4.4, false) + layer('w1', 5, 2.2, 1.2, 0, true)
  }

  // Seabed decor (aqua-seabed.ts anemone / tuft) and the project coral (aqua-reefs.ts coralAt), simplified only in inputs.
  const anemone = (x, y, s, col, op, Q) => {
    const tent = Array.from({ length: 7 }, (_, i) => { const a = -Math.PI * (0.15 + 0.7 * (i / 6)) + (Q() - 0.5) * 0.2, L = s * (1.1 + Q() * 0.5), ex = x + Math.cos(a) * L, ey = y - s * 0.4 + Math.sin(a) * L
      return `<path d="M${n1(x + Math.cos(a) * s * 0.5)} ${n1(y - s * 0.4 + Math.sin(a) * s * 0.35)}Q${n1((x + ex) / 2 + (Q() - 0.5) * s * 0.4)} ${n1((y + ey) / 2 - s * 0.3)} ${n1(ex)} ${n1(ey)}" stroke="${col}" stroke-width="${n1(Math.max(0.8, s * 0.22))}" stroke-linecap="round" fill="none"/><circle cx="${n1(ex)}" cy="${n1(ey)}" r="${n1(Math.max(0.7, s * 0.16))}" fill="${shade(col, 0.5)}"/>` }).join('')
    return `<g opacity="${op}">${tent}<ellipse cx="${n1(x)}" cy="${n1(y - s * 0.25)}" rx="${n1(s * 0.75)}" ry="${n1(s * 0.5)}" fill="${shade(col, -0.25)}"/><ellipse cx="${n1(x - s * 0.15)}" cy="${n1(y - s * 0.38)}" rx="${n1(s * 0.4)}" ry="${n1(s * 0.2)}" fill="${shade(col, 0.1)}" opacity=".6"/></g>`
  }
  const tuft = (x, y, s, op, Q) => Array.from({ length: 3 + Math.floor(Q() * 2) }, (_, i) => { const gx = x + (i - 1) * s * 0.16 + (Q() - 0.5) * s * 0.1, gh = s * (0.7 + Q() * 0.6), lean = (Q() - 0.5) * s * 0.5
    return `<path class="grass" style="transform-origin:${n1(gx)}px ${n1(y)}px;animation-delay:-${(Q() * 4).toFixed(1)}s" d="M${n1(gx)} ${n1(y)}C${n1(gx - s * 0.1)} ${n1(y - gh * 0.5)} ${n1(gx + lean)} ${n1(y - gh * 0.75)} ${n1(gx + lean * 0.8)} ${n1(y - gh)}" stroke="${i % 2 ? '#3f8f6f' : '#4c9f7a'}" stroke-width="${n1(Math.max(0.9, s * 0.1))}" stroke-linecap="round" fill="none" opacity="${op}"/>` }).join('')

  function coral(dirs, hot, kind, p, x, y, U, H, ci, lit0 = false) {
    const [c1, c2] = CORAL[ci], u = Math.min(U, H / 3.2)
    const top = dirs.filter(d => d[1] > 0).slice(0, 6), mx = top[0]?.[1] ?? 1
    const sp = kind === 'castle' ? 1.35 : kind === 'lighthouse' ? 0.8 : kind === 'workshop' ? 1.1 : 1, th = kind === 'workshop' ? 1.35 : kind === 'lighthouse' ? 0.8 : 1
    const hf = 0.3 + 0.7 * clamp(p / 5, 0, 1)
    const order = []; top.forEach((d, i) => (i % 2 ? order.unshift(d) : order.push(d)))
    const n = order.length, mid = (n - 1) / 2, spread = Math.min(0.5, 1.9 / Math.max(1, n - 1)) * sp
    const hasHot = !!hot && order.some(d => d[0] === hot)
    let q = (ci + 1) * 7919 + n * 104729 + Math.round(mx)
    const Q = () => { q = (q * 1103515245 + 12345) % 2147483648; return q / 2147483648 }
    const deep = shade(c2, -0.3), hi = shade(c1, 0.32), polyp = shade(c1, 0.6)
    const back = [], front = [], tips = []
    const limb = (bx, by, ang, L, w0, col, out, wob) => {
      const ex = bx + Math.sin(ang) * L, ey = by - Math.cos(ang) * L
      const qx = bx + Math.sin(ang * 0.45) * L * 0.55 + Math.cos(ang) * L * wob, qy = by - Math.cos(ang * 0.45) * L * 0.55 + Math.sin(ang) * L * wob
      const pt = t => [(1 - t) ** 2 * bx + 2 * (1 - t) * t * qx + t * t * ex, (1 - t) ** 2 * by + 2 * (1 - t) * t * qy + t * t * ey]
      const N = 8, left = [], right = [], hiL = []
      for (let i = 0; i <= N; i++) { const t = i / N, [px, py] = pt(t), [nx, ny] = pt(Math.min(1, t + 0.01)), dx = nx - px, dy = ny - py, dl = Math.hypot(dx, dy) || 1
        const w = (w0 * (1 - 0.62 * t)) / 2, ox = (-dy / dl) * w, oy = (dx / dl) * w
        left.push(`${n1(px + ox)} ${n1(py + oy)}`); right.unshift(`${n1(px - ox)} ${n1(py - oy)}`)
        if (i >= 1 && i <= N - 1) hiL.push(`${n1(px + ox * 0.55)} ${n1(py + oy * 0.55)}`) }
      const tipR = (w0 * 0.38) / 2, arc = `A${n1(tipR)} ${n1(tipR)} 0 0 1 ${right[0]}`
      out.push(`<path d="M${left.join('L')}${arc}L${right.slice(1).join('L')}Z" fill="${col}"/><path d="M${left.slice(1).join('L')}${arc}L${right.slice(1, -1).join('L')}" fill="none" stroke="${deep}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"/>`)
      out.push(`<path d="M${hiL.join('L')}" fill="none" stroke="${hi}" stroke-width="${n1(Math.max(0.6, w0 * 0.16))}" stroke-linecap="round" opacity=".5"/>`)
      if (w0 > 2.6) for (let i = 1; i < N; i += 2) { const t = (i + 0.5) / N, [px, py] = pt(t), [nx, ny] = pt(Math.min(1, t + 0.01)), dx = nx - px, dy = ny - py, dl = Math.hypot(dx, dy) || 1, side = (i / 2) % 2 ? 1 : -1, w = (w0 * (1 - 0.62 * t)) / 2
        out.push(`<circle cx="${n1(px + side * (-dy / dl) * w * 0.8)}" cy="${n1(py + side * (dx / dl) * w * 0.8)}" r="${n1(Math.max(0.7, w * 0.3))}" fill="${polyp}" opacity=".85"/>`) }
      return { pt, ex, ey }
    }
    const rockTop = y - u * 0.22
    order.forEach(([dn, ln], j) => {
      const f = Math.sqrt(ln / mx), a = (j - mid) * spread, L = H * 0.88 * hf * (0.38 + 0.62 * f), w0 = u * 0.22 * th * (0.55 + 0.45 * f)
      const bx = x + Math.sin(a) * u * 0.3, by = rockTop + Math.abs(a) * u * 0.08, col = j % 2 ? shade(c1, -0.07) : c1
      const lit = hasHot ? dn === hot : lit0 && j === Math.floor(n / 2)
      const sink = Math.abs(j - mid) > 1 ? back : front
      const m = limb(bx, by, a, L, w0, col, sink, (Q() - 0.5) * 0.22)
      const fk = clamp(Math.round(Math.log2(Math.max(1, ln / 400))), 0, 4)
      const ends = [[m.ex, m.ey, w0]]
      for (let k = 0; k < fk; k++) { const [fx, fy] = m.pt(0.34 + k * 0.16), side = (k + j) % 2 ? 1 : -1
        const e = limb(fx, fy, a + side * (0.5 + 0.12 * k + Q() * 0.15) * sp, L * (0.42 - 0.06 * k), w0 * 0.58, col, sink, (Q() - 0.5) * 0.3); ends.push([e.ex, e.ey, w0 * 0.58])
        if (k < 2 && Q() < 0.7) { const [gx, gy] = e.pt(0.6), g = limb(gx, gy, a + side * (0.5 + 0.12 * k) * sp + (Q() - 0.5) * 0.9, L * 0.17, w0 * 0.34, col, sink, 0); ends.push([g.ex, g.ey, w0 * 0.34]) } }
      ends.forEach(([tx, ty2, w]) => { const r = Math.max(1.1, w * 0.36)
        tips.push(`<circle${lit ? ` class="lit" style="transform-origin:${n1(tx)}px ${n1(ty2)}px"` : ''} cx="${n1(tx)}" cy="${n1(ty2)}" r="${n1(lit ? r * 1.25 : r)}" fill="${lit ? shade(c1, 0.6) : shade(c1, 0.38)}"/><circle cx="${n1(tx - r * 0.2)}" cy="${n1(ty2 - r * 0.2)}" r="${n1(r * 0.42)}" fill="${lit ? '#ffffff' : polyp}"/>`) })
    })
    const stone = mix('#9fb8b3', c1, 0.4)
    const rock = `<ellipse cx="${n1(x)}" cy="${n1(y + u * 0.03)}" rx="${n1(u * 0.98)}" ry="${n1(u * 0.3)}" fill="#0d1a1d" opacity=".35"/><ellipse cx="${n1(x - u * 0.32)}" cy="${n1(y - u * 0.04)}" rx="${n1(u * 0.5)}" ry="${n1(u * 0.25)}" fill="${shade(stone, -0.3)}"/><ellipse cx="${n1(x + u * 0.3)}" cy="${n1(y - u * 0.02)}" rx="${n1(u * 0.5)}" ry="${n1(u * 0.23)}" fill="${shade(stone, -0.22)}"/><ellipse cx="${n1(x)}" cy="${n1(y - u * 0.1)}" rx="${n1(u * 0.6)}" ry="${n1(u * 0.3)}" fill="${shade(stone, -0.08)}"/><ellipse cx="${n1(x - u * 0.12)}" cy="${n1(y - u * 0.3)}" rx="${n1(u * 0.3)}" ry="${n1(u * 0.07)}" fill="${shade(stone, 0.35)}" opacity=".55"/>` +
      [[-0.42, -0.05], [0.38, 0.02], [0.18, -0.2]].map(([a, b]) => `<circle cx="${n1(x + u * a)}" cy="${n1(y + u * b)}" r="${n1(u * 0.03)}" fill="${shade(stone, -0.45)}"/>`).join('') +
      `<path d="M${n1(x - u * 0.16)} ${n1(y + u * 0.06)}V${n1(y - u * 0.06)}A${n1(u * 0.16)} ${n1(u * 0.16)} 0 0 1 ${n1(x + u * 0.16)} ${n1(y - u * 0.06)}V${n1(y + u * 0.06)}Z" fill="#0d1a1d"/>` +
      anemone(x + u * 0.62, y - u * 0.16, u * 0.14, shade(c1, -0.05), 1, Q) + tuft(x - u * 0.7, y - u * 0.02, u * 0.36, 1, Q)
    return `<g class="build">${back.join('')}${rock}${front.join('')}${tips.join('')}</g>`
  }
  // Island mound (aqua-reefs.ts reefsStep): irregular low sand hump, shadow, light top, rubble, grass.
  function island(cx, ty, ha, dy, T, seed, pk = 1) {
    let ms = (seed ^ 0x9e37) >>> 0
    const MQ = () => { ms = (ms * 1103515245 + 12345) % 2147483648; return ms / 2147483648 }
    const N = 18, wob = Array.from({ length: N }, () => 0.9 + MQ() * 0.16)
    const blob = (rx, ry, oy, k) => { const pts = wob.map((q, i) => { const a = (i / N) * Math.PI * 2, f = 1 + (q - 1) * k; return [cx + Math.cos(a) * rx * f, ty + oy + Math.sin(a) * ry * f * (Math.sin(a) < 0 ? 0.85 : 1)] })
      const mid = i => { const p = pts[i % N], q = pts[(i + 1) % N]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] }
      let d = `M${mid(0)[0].toFixed(1)} ${mid(0)[1].toFixed(1)}`; for (let i = 1; i <= N; i++) { const p = pts[i % N], m = mid(i); d += `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}` } return d + 'Z' }
    const rubble = Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (0.08 + 0.84 * (i / 6)) + (MQ() - 0.5) * 0.25, rr = (1.6 + MQ() * 2.2) * pk, x = cx + Math.cos(a) * ha * (0.86 + MQ() * 0.12), y = ty + T * 0.4 + Math.sin(a) * dy * 0.92
      return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(rr * 1.3).toFixed(1)}" ry="${rr.toFixed(1)}" fill="#2c5556"/><ellipse cx="${(x - rr * 0.3).toFixed(1)}" cy="${(y - rr * 0.4).toFixed(1)}" rx="${(rr * 0.6).toFixed(1)}" ry="${(rr * 0.3).toFixed(1)}" fill="#4f8580" opacity=".55"/>` }).join('')
    const speck = Array.from({ length: 5 }, () => `<ellipse cx="${(cx + (MQ() - 0.5) * ha * 1.2).toFixed(1)}" cy="${(ty + (MQ() - 0.5) * dy * 0.9).toFixed(1)}" rx="${(ha * (0.08 + MQ() * 0.1)).toFixed(1)}" ry="${(dy * (0.06 + MQ() * 0.06)).toFixed(1)}" fill="#c9b48a" opacity=".13"/>`).join('')
    const grass = [[cx - ha + 6, ty], [cx + ha - 6, ty]].map(([gx, gb]) => { const gh = (12 + MQ() * 9) * pk
      return `<path class="grass" style="transform-origin:${gx.toFixed(1)}px ${gb.toFixed(1)}px;animation-delay:-${(MQ() * 4).toFixed(1)}s" d="M${gx.toFixed(1)} ${gb.toFixed(1)}C${(gx - 3).toFixed(1)} ${(gb - gh * 0.5).toFixed(1)} ${(gx + 3).toFixed(1)} ${(gb - gh * 0.7).toFixed(1)} ${gx.toFixed(1)} ${(gb - gh).toFixed(1)}" stroke="#4c9f7a" stroke-width="1.6" stroke-linecap="round" fill="none"/>` }).join('')
    return `<path d="${blob(ha * 1.06, dy * 0.95, T * 0.9, 1)}" fill="#0d1a1d" opacity=".32"/><path d="${blob(ha, dy, T * 0.45, 1)}" fill="#1f4144"/><path d="${blob(ha * 0.9, dy * 0.82, 0, 0.7)}" fill="#2a5453"/><path d="${blob(ha * 0.62, dy * 0.5, -dy * 0.14, 0.5)}" fill="#33605f" opacity=".7"/>${speck}${rubble}${grass}`
  }
  /** A whole island with its coral. spec: {cx, y, ha, ci, kind, dirs, commits, hot, label, scale} in SVG px. */
  function islandSvg(s) {
    const pk = s.scale ?? 1, dy = s.ha * 0.42 * 0.7, T = Math.min(15 * pk, s.ha * 0.3), ty = s.y - T - dy
    const p = clamp(0.3 + Math.log2(1 + (s.commits ?? 0) / 5), 0, 5)
    const tsc = Math.min(4, 0.45 * (1 + (s.lines ?? (s.commits ?? 0) * 300) / 1000) ** 0.4)
    const U = 30 * pk * tsc, H = 86 * pk * tsc
    const yb = ty - dy * 0.3
    return `<g>${island(s.cx, ty, s.ha, dy, T, s.seed ?? s.ci * 31 + 7, pk)}${coral(s.dirs, s.hot, s.kind, p, s.cx, yb, U, H, s.ci, !!s.lit)}</g>`
  }

  // Auto-mount: <i class="pofy" data-fill="#…" data-ci="2" data-agent="claude" data-phase="1.2"></i>
  function mountAll(root = document) {
    root.querySelectorAll('.pofy:not([data-ready])').forEach(el => {
      const ci = el.dataset.ci, fill = el.dataset.fill || (ci != null ? fillOf(+ci) : '#fff')
      el.innerHTML = pofySvg({ fill, agent: el.dataset.agent || null, phase: el.dataset.phase != null ? +el.dataset.phase : undefined, rt: el.dataset.rt != null ? +el.dataset.rt : undefined, happy: 'happy' in el.dataset, wear: el.dataset.wear ? el.dataset.wear.split(',') : null })
      el.dataset.ready = '1'
    })
    root.querySelectorAll('.surf:not([data-ready])').forEach(el => { el.innerHTML = surfSvg(); el.dataset.ready = '1' })
  }
  window.Pofy = { svg: pofySvg, surf: surfSvg, island: islandSvg, coral, fillOf, CORAL, shade, PERIOD, mountAll }
  if (document.readyState !== 'loading') mountAll(); else addEventListener('DOMContentLoaded', () => mountAll())
})()
