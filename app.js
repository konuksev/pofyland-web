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

  // Lazy engines: load the app only when its frame is near the viewport
  const lazy = $$('iframe.lazy')
  const lio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.src = e.target.dataset.src; lio.unobserve(e.target) } }), { rootMargin: '600px 0px' })
  lazy.forEach(f => lio.observe(f))

  // Phone frame: run the PWA at a real phone width (390) and scale it into the mockup
  const pscreen = $('.phone-screen'), pframe = $('.phone .engine')
  function fitPhone() {
    const k = pscreen.clientWidth / 390
    pframe.style.width = '390px'; pframe.style.height = `${pscreen.clientHeight / k}px`
    pframe.style.transform = `scale(${k})`; pframe.style.transformOrigin = '0 0'
  }
  addEventListener('resize', fitPhone); fitPhone()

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
  const sec = $('#moment'), stage = $('#stage'), steps = $$('#steps li')
  const push = $('#push'), tap = $('#tap'), done = $('#done')
  const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t))
  const ramp = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)))
  let beat = -1, target = 0, shown = -1, raf = 0
  function setBeat(i) {
    if (i === beat) return
    const prev = beat; beat = i
    steps.forEach((s, k) => s.classList.toggle('on', k === i))
    push.classList.toggle('show', i === 1)
    push.classList.toggle('buzz', i === 1 && prev < 1)
    if (i === 2 && prev < 2) { tap.classList.remove('go'); void tap.offsetWidth; tap.classList.add('go') }
    done.classList.toggle('show', i === 3)
  }
  function apply(p) {
    sec.style.setProperty('--p', p.toFixed(4))
    stage.style.setProperty('--ph-in', ramp(p, .18, .32).toFixed(3))
    stage.style.setProperty('--mac-back', (ramp(p, .22, .34) * (1 - ramp(p, .74, .86))).toFixed(3))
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
})()
