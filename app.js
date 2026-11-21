(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  // Copy the install command
  const cc = $('#copycmd')
  cc.addEventListener('click', async () => {
    const code = $('code', cc), l = $('.copy-label', cc)
    try { await navigator.clipboard.writeText(code.textContent); l.textContent = 'Copied' }
    catch { const r = document.createRange(); r.selectNodeContents(code); getSelection().removeAllRanges(); getSelection().addRange(r); l.textContent = 'Press ⌘C' }
    setTimeout(() => (l.textContent = 'Copy'), 1800)
  })

  // Nav hides on scroll down, returns on scroll up
  const nav = $('#nav'); let lastY = 0
  addEventListener('scroll', () => { const y = scrollY; nav.classList.toggle('hide', y > 120 && y > lastY); lastY = y }, { passive: true })

  // Seabeds: islands drawn with the app's coral/mound code, sized to each stage (responsive via viewBox)
  const BEDS = {
    'hero-bed': { w: 1400, h: 800, pad: 10, islands: [
      { cx: 1030, ha: 120, ci: 0, kind: 'castle', commits: 220, lines: 38500, dirs: [['src', 18200], ['assets', 9400], ['levels', 6100], ['shaders', 2300], ['tests', 1800]], hot: 'src', lit: true },
      { cx: 760, ha: 66, ci: 1, kind: 'temple', commits: 25, lines: 12000, dirs: [['packages', 7000], ['api', 3000], ['docs', 1200]] },
      { cx: 1300, ha: 80, ci: 2, kind: 'lighthouse', commits: 40, lines: 7820, dirs: [['app', 4200], ['components', 2600], ['content', 900], ['public', 120]] },
      { cx: 160, ha: 70, ci: 7, kind: 'workshop', commits: 60, lines: 14000, dirs: [['menubar', 8000], ['video', 4000], ['docs', 1000]] },
    ] },
    'mac-bed': { w: 900, h: 420, islands: [
      { cx: 180, ha: 80, ci: 2, kind: 'lighthouse', commits: 40, lines: 7820, dirs: [['app', 4200], ['components', 2600], ['content', 900]] },
      { cx: 560, ha: 110, ci: 0, kind: 'castle', commits: 120, lines: 30000, dirs: [['src', 16000], ['lib', 8000], ['tests', 4000], ['docs', 2000]], hot: 'src' },
    ] },
    'foot-bed': { w: 1400, h: 260, pad: 0, islands: [
      { cx: 120, ha: 50, ci: 4, kind: 'temple', commits: 10, lines: 3000, dirs: [['src', 2000], ['docs', 800]] },
      { cx: 1290, ha: 60, ci: 2, kind: 'lighthouse', commits: 20, lines: 5000, dirs: [['app', 3000], ['content', 1200], ['public', 400]] },
    ] },
    'isl-bed': { w: 1400, h: 460, pad: 30, islands: [
      { cx: 350, ha: 150, ci: 0, kind: 'castle', commits: 220, lines: 38500, label: 'web-app', dirs: [['src', 18200], ['assets', 9400], ['levels', 6100], ['shaders', 2300], ['tests', 1800]], hot: 'src', lit: true },
      { cx: 700, ha: 110, ci: 7, kind: 'workshop', commits: 90, lines: 30000, label: 'api', dirs: [['menubar', 16000], ['video', 7000], ['plugin', 5000], ['docs', 1000]], hot: 'menubar' },
      { cx: 1050, ha: 86, ci: 1, kind: 'temple', commits: 25, lines: 11000, label: 'docs', dirs: [['packages', 6000], ['api', 3000], ['docs', 1500]] },
    ] },
  }
  for (const [id, b] of Object.entries(BEDS)) {
    const el = document.getElementById(id); if (!el) continue
    b.id = id
    el.setAttribute('viewBox', `0 0 ${b.w} ${b.h}`)
    const hz = b.h * (b.id === 'foot-bed' ? 0.2 : 0.56)
    el.innerHTML = `<defs><linearGradient id="${id}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f2224" stop-opacity="0"/><stop offset=".25" stop-color="#14292b"/><stop offset="1" stop-color="#1f3b3c"/></linearGradient></defs>` +
      `<path d="M0 ${hz}H${b.w}V${b.h}H0Z" fill="url(#${id}-g)"/>` +
      Array.from({ length: 14 }, (_, i) => { const x = (i * 97) % b.w, y = hz + 20 + ((i * 53) % (b.h - hz - 60)), len = 50 + (i * 17) % 60; return `<path d="M${x - len / 2} ${y}q${len / 4} -2.2 ${len / 2} 0t${len / 2} 0" stroke="#4f8580" stroke-opacity=".1" stroke-width="1.2" fill="none"/>` }).join('') +
      b.islands.map(s => Pofy.island({ ...s, y: b.h - (b.pad ?? 26), scale: 1 })).join('') +
      b.islands.filter(s => s.label).map(s => { const t = `${s.label}`, c = `${s.commits} commits`, w = t.length * 7.2 + c.length * 5.6 + 30, y = b.h - (b.pad ?? 26) + 4
        return `<g font-family="-apple-system,'SF Pro Text',Inter,sans-serif"><rect x="${s.cx - w / 2}" y="${y - 11}" width="${w}" height="20" rx="10" fill="#0f2226" fill-opacity=".92" stroke="#75adb64d"/><text x="${s.cx - w / 2 + 11}" y="${y + 3.5}" font-size="11.5" font-weight="600" fill="#f4fbfc">${t}</text><text x="${s.cx + w / 2 - 11}" y="${y + 3.5}" font-size="10" fill="#8fb0b6" text-anchor="end">${c}</text></g>` }).join('')
  }

  // Depth: the sea darkens as you scroll; far Pofys move slower than the page; bubbles rise
  const far = $('#far'), bub = $('#bubbles'), docEl = document.documentElement
  for (let i = 0; i < 14; i++) { const b = document.createElement('i'); b.style.cssText = `--x:${(i * 71) % 100}%;--s:${3 + (i * 7) % 6}px;--t:${14 + (i * 5) % 12}s;--d:-${(i * 3.7) % 16}s;--dx:${((i % 3) - 1) * 24}px`; bub.appendChild(b) }
  function depth() {
    const max = docEl.scrollHeight - innerHeight, d = max > 0 ? scrollY / max : 0
    docEl.style.setProperty('--depth', d.toFixed(3))
    far.style.transform = `translateY(${(-scrollY * 0.25).toFixed(1)}px)`
  }
  addEventListener('scroll', depth, { passive: true }); addEventListener('resize', depth); depth()

  // Reveal on view
  const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target) } }), { threshold: .3 })
  $$('.reveal').forEach(el => rio.observe(el))

  // Pofy's screen: lines appear one by one
  const feed = $$('#feed li')
  new IntersectionObserver((es, o) => { if (!es[0].isIntersecting) return; o.disconnect(); feed.forEach((li, i) => setTimeout(() => li.classList.add('in'), reduced ? 0 : 500 + i * 650)) }, { threshold: .4 }).observe($('#feed'))

  // Your day: count-up + sparkline
  const spark = $('#spark')
  ;[3, 5, 2, 7, 8, 4, 6, 9, 5, 7, 3, 6].forEach((v, i) => { const b = document.createElement('i'); b.style.setProperty('--h', `${v * 1.7}px`); if (i === 7) b.style.setProperty('--bad', '30%'); spark.appendChild(b) })
  const stats = $$('.day-stat b')
  new IntersectionObserver((es, o) => {
    if (!es[0].isIntersecting) return; o.disconnect()
    stats.forEach(b => {
      const n = +b.dataset.n, s = b.dataset.s, dec = b.dataset.n.includes('.') ? 1 : 0, t0 = performance.now()
      const step = t => {
        const p = reduced ? 1 : Math.min(1, (t - t0) / 1300), e = 1 - Math.pow(1 - p, 3), v = n * e
        b.textContent = (dec ? v.toFixed(1) : Math.round(v).toLocaleString('en-US')) + s
        if (p < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    })
  }, { threshold: .4 }).observe($('.day-stats'))

  // The moment: continuous scroll progress → stage variables + four beats
  const sec = $('#moment'), stage = $('#stage'), steps = $$('#steps li'), mac = $('.mac'), mstate = $('#mstate')
  const push = $('#push'), tap = $('#tap'), done = $('#done'), dots = $$('#dots i')
  const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t))
  const ramp = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)))
  let beat = -1, target = 0, shown = -1, raf = 0
  function setBeat(i) {
    if (i === beat) return
    const prev = beat; beat = i
    steps.forEach((s, k) => s.classList.toggle('on', k === i))
    dots.forEach((d, k) => d.classList.toggle('on', k <= i))
    push.classList.toggle('show', i === 1)
    push.classList.toggle('buzz', i === 1 && prev < 1)
    if (i === 2 && prev < 2) { tap.classList.remove('go'); void tap.offsetWidth; tap.classList.add('go') }
    done.classList.toggle('show', i === 3)
    mac.classList.toggle('done', i === 3)
    mstate.textContent = i === 3 ? 'Working · applying the fix' : 'Waiting for your OK · 0:12'
  }
  function apply(p) {
    sec.style.setProperty('--p', p.toFixed(4))
    stage.style.setProperty('--ph-in', ramp(p, .18, .32).toFixed(3))
    stage.style.setProperty('--mac-back', (ramp(p, .22, .34) * (1 - ramp(p, .74, .86))).toFixed(3))
    stage.style.setProperty('--go', (ramp(p, .02, .14) * (1 - ramp(p, .78, .9))).toFixed(3))
    stage.style.setProperty('--sh', (1 - ramp(p, .8, .9)).toFixed(3))
    setBeat(p < .2 ? 0 : p < .5 ? 1 : p < .76 ? 2 : 3)
  }
  function measure() {
    const r = sec.getBoundingClientRect(), total = r.height - innerHeight
    target = Math.min(.9999, Math.max(0, -r.top / total))
    if (!raf) raf = requestAnimationFrame(tick)
  }
  function tick() {
    raf = 0
    const next = reduced ? target : lerp(shown < 0 ? target : shown, target, .18)
    if (Math.abs(next - target) > .0005) raf = requestAnimationFrame(tick)
    shown = next; apply(next)
  }
  addEventListener('scroll', measure, { passive: true }); addEventListener('resize', measure); measure()
  $('#approve').addEventListener('click', () => scrollTo({ top: sec.offsetTop + (sec.offsetHeight - innerHeight) * .82 }))
})()
