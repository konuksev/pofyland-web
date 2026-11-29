/* The chaos: the first half of the app's kaos video (Pofy/video-kaynak/kaos/kaos.html), driven by scroll instead of a clock.
   One terminal, then three, then a rain of them, each with a buried prompt; then they all flow into the sea and become Pofys.
   Terminal looks and texts are the video's (Claude Code, Codex, Antigravity CLIs). Scroll progress p → scene time t (s). */
;(() => {
  const sec = document.getElementById('chaos'); if (!sec) return
  const $ = id => document.getElementById(id)
  const desk = $('desk'), wins = $('wins'), notes = $('cnotes'), cap = $('ccap'), capBox = $('ccapbox'), bg = $('cbg'), sea = $('csea')
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k
  const ramp = (t, a, b) => clamp((t - a) / (b - a), 0, 1), ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
  const END = 12.4, FLY0 = 9.45

  // --- Terminal views (texts stay English, like the real CLIs) ---
  const esc = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const secs = (t, since) => Math.max(1, Math.round(t - since))
  const SPIN = ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢']
  let clock = 0
  const RULE = n => `<span class="d">${'─'.repeat(n)}</span>`
  const T_ = {
    hdr: (model, cwd) => [`<span class="o"> ▐▛███▜▌</span>   <span class="b">Claude Code</span> <span class="d">v2.1.306</span>`, `<span class="o">▝▜█████▛▘</span>  <span class="d">${model} · Claude Max</span>`, `<span class="o">  ▘▘ ▝▝</span>    <span class="d">${esc(cwd)}</span>`, ''],
    you: x => [`<div class="u">&gt; ${esc(x)}</div>`, ''],
    tool: (name, arg, out) => [`<span class="g">⏺</span> <span class="b">${name}</span>(${esc(arg)})`, `<span class="d">  ⎿  ${esc(out)}</span>`, ''],
    spin: (t, verb, since) => [`<span class="o">${SPIN[Math.floor(clock * 9) % SPIN.length]} ${esc(verb)}…</span> <span class="d">(${secs(t, since)}s · esc to interrupt)</span>`, ''],
    input: (typed = '', cur = true) => [RULE(66), `&gt; ${esc(typed)}${cur ? '<span class="cur"> </span>' : ''}`, RULE(66), `<span class="d">  ? for shortcuts</span>`],
    perm: cmd => [RULE(66), ' <span class="b">Bash command</span>', '', `   ${esc(cmd)}`, '', ' Do you want to proceed?', ' <span class="p">❯ 1. Yes</span>', `   2. Yes, and don't ask again`, '   3. No, and tell Claude what to do differently <span class="d">(esc)</span>'],
  }
  const shHi = cmd => cmd.split(/(\s+)/).map((w, i) => !w.trim() ? w : i === 0 ? `<span class="k1">${esc(w)}</span>` : /^--?\w/.test(w) ? `<span class="k2">${esc(w)}</span>` : /^(&&|\|)$/.test(w) ? `<span class="k5">${esc(w)}</span>` : `<span class="k4">${esc(w)}</span>`).join('')
  const CX = {
    hdr: cwd => [`  <span class="cb">&gt;_</span> <span class="b">OpenAI Codex</span> (v0.163.0)`, `     ${esc(cwd)}`, ''],
    you: x => [`<div class="cu"><span class="b">›</span> ${esc(x)}</div>`, ''],
    explored: (v, a) => ['• <span class="b">Explored</span>', `  └ <span class="cb">${v}</span> ${esc(a)}`, ''],
    ran: (cmd, out) => [`<span class="cg b">•</span> <span class="b">Ran</span> ${shHi(cmd)}`, `  └ ${esc(out)}`, ''],
    work: (t, since) => [`<span class="dm">${Math.floor(clock * 2) % 2 ? '◦' : '•'}</span> <span class="b">Working</span> <span class="dm">(${secs(t, since)}s • esc to interrupt)</span>`, ''],
    approve: cmd => [' <span class="b">Would you like to run the following command?</span>', '', `   $ ${shHi(cmd)}`, '', ' <span class="cb">› 1. Yes, proceed</span> <span class="dm">(y)</span>', "   2. Yes, and don't ask again for this command <span class=\"dm\">(a)</span>", '   3. No, and tell Codex what to do differently <span class="dm">(esc)</span>'],
    foot: (cwd, typed, cur) => [typed == null ? `<div class="cc"><span class="b">›</span> <span class="dm">Ask Codex to do anything</span></div>` : `<div class="cc"><span class="b">›</span> ${esc(typed)}${cur ? '<span class="cur"> </span>' : ''}</div>`, '', `  <span class="cm">GPT-6.1-Sol medium fast</span> <span class="dm">·</span> <span class="cp">${esc(cwd)}</span>`],
  }
  const PX = [[3, '#f2922e', '#f07236'], [2, '#9ec345', '#e2993d', '#f67a34', '#ef5442'], [2, '#7cc251', '#5ca98f', '#746fc3', '#995da8'], [2, '#61c37d', '', '#4a80ea'], [1, '#67b9f4', '#64b6f6', '', '#3883f9', '#3d85fc']]
  const pxRow = ([pad, ...cs]) => '  '.repeat(pad) + cs.map(c => c ? `<span class="px" style="background:${c}"></span>` : '  ').join('')
  const AG = {
    hdr: cwd => {
      const info = ['<span class="ab b">Antigravity CLI 1.4.4</span>', '<span class="d">Google AI Pro</span>', '<span class="d">Gemini 4 Argon (Medium)</span>', `<span class="d">${esc(cwd)}</span>`, '']
      return [...PX.map((r, i) => pxRow(r) + ' '.repeat(Math.max(1, 16 - 2 * (r.length - 1) - 2 * r[0])) + info[i]), '']
    },
    you: x => [RULE(60), `<span class="an b">&gt; ${esc(x)}</span>`, ''],
    did: (verb, what) => [`<span class="ag">●</span> <span class="ay b">${verb}</span> ${esc(what)} <span class="aw">(ctrl+o to expand)</span>`, ''],
    think: (t, since) => [`▸ Thinking... (${secs(t, since)}s)`, ''],
    approve: cmd => [' <span class="ay b">Allow command?</span>', `   ${esc(cmd)}`, '', ' <span class="ab">❯ Allow once</span>', '   Allow for this session', '   Deny'],
    foot: (typed, cur) => [RULE(66), `<span class="ab">&gt;</span> ${typed ? esc(typed) : ''}${cur ? '<span class="cur"> </span>' : ''}`, RULE(66), '<div class="afoot"><span class="d">? for shortcuts</span><span>Gemini 4 Argon · medium</span></div>'],
  }
  const SHELL = (typed, cur) => ['<span class="d">Last login: Wed Oct 28 09:38:12 on ttys001</span>', `demo@Mac-Studio ~ % ${esc(typed)}${cur ? '<span class="cur"> </span>' : ''}`]
  const typedAt = (s, t, t0, t1) => s.slice(0, Math.round(s.length * clamp((t - t0) / (t1 - t0), 0, 1)))

  const PROJ = ['DOOH Live Wall', 'Creative Automation', 'Brief Flow', 'Phygital Experience', 'Pitch Deck', 'Client Portal', 'Social Cutdowns', 'Retail Screens']
  const cwdOf = p => `~/Poflow/${p}`
  const ASK = {
    claude: ['fix the stutter on the live wall', 'render 12 banner sizes from the Q4 key visual', 'summarize the new brief into three routes', 'refactor the QR pairing flow', 'why is CI failing on main?', 'add a dark mode to the client portal', 'cut the hero film into 6s social edits', 'write tests for the scheduler'],
    codex: ['set up the mosaic wall test suite', 'migrate the API to the new auth', 'fix the flaky e2e tests', 'bump deps and fix what breaks', 'profile the render loop', 'add retries to the upload worker'],
    agy: ['make four key visual variations', 'design the pitch deck covers', 'scan award-winning phygital work', 'draft store screen layouts', 'storyboard the 15s spot', 'moodboard for the spring campaign'],
  }
  const CMD = ['npm run build && npm run deploy:staging', 'git push origin main', 'rm -rf dist && npm run export', 'npm install sharp@latest', 'npx prisma migrate deploy', 'python3 render.py --all']
  const VERB = ['Pondering', 'Cogitating', 'Rendering', 'Brewing', 'Thinking', 'Reticulating', 'Noodling']
  const READS = ['src/MosaicWall.tsx', 'brief/q4-brief.md', 'config/sizes.json', 'src/pairing.ts', 'package.json', '.github/workflows/ci.yml']
  const TTL = { claude: 'claude', codex: 'codex', agy: 'agy' }

  // --- Layout: a logical desk (landscape 1440×810 or portrait 540×960) scaled to cover the sticky viewport ---
  let W = [], NOTES = [], L = null, LAND = []
  function layout() {
    const vw = innerWidth, vh = sec.querySelector('.chaos-sticky').clientHeight || innerHeight
    const portrait = vw / vh < .9
    const D = portrait ? { w: 640, h: 1140 } : { w: 1920, h: 1080 }
    const s = Math.max(vw / D.w, vh / D.h)
    const next = { ...D, portrait, s, ox: (vw - D.w * s) / 2, oy: (vh - D.h * s) / 2, vw, vh }
    desk.style.cssText = `width:${D.w}px;height:${D.h}px;transform:translate(${next.ox}px,${next.oy}px) scale(${s})`
    const rebuild = !L || L.portrait !== portrait
    L = next
    if (rebuild) build()
  }

  function build() {
    let seed = 20261028
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
    const pick = a => a[Math.floor(rnd() * a.length)]
    const P = L.portrait
    W = []
    const add = o => (W.push(o), o)
    // The first three are typed by hand (command + ask); the rest open already running, more than half waiting for you.
    add({ app: 'claude', at: 0.75, ...(P ? { x: 40, y: 300, w: 480, h: 320 } : { x: 330, y: 300, w: 620, h: 360 }), proj: 'DOOH Live Wall', manual: { cmd: 'claude', c0: 1.0, c1: 1.35, go: 1.5, ask: ASK.claude[0], a0: 1.75, a1: 2.45, send: 2.6 } })
    add({ app: 'codex', at: 2.85, ...(P ? { x: 130, y: 560, w: 470, h: 290 } : { x: 1000, y: 380, w: 600, h: 330 }), proj: 'Creative Automation', manual: { cmd: 'codex', c0: 3.0, c1: 3.25, go: 3.35, ask: ASK.claude[1], a0: 3.45, a1: 3.9, send: 4.0 } })
    add({ app: 'agy', at: 3.55, ...(P ? { x: 30, y: 800, w: 480, h: 290 } : { x: 520, y: 620, w: 580, h: 320 }), proj: 'Brief Flow', manual: { cmd: 'agy', c0: 3.7, c1: 3.85, go: 3.95, ask: ASK.agy[0], a0: 4.05, a1: 4.4, send: 4.5 } })
    const N = P ? 10 : 18, C0 = 4.7, C1 = 9.3
    for (let i = 0; i < N; i++) {
      const q = i / (N - 1), at = C0 + (C1 - C0 - .2) * Math.pow(q, .62)
      const app = pick(['claude', 'claude', 'codex', 'agy'])
      const w = P ? lerp(470, 380, q) + rnd() * 60 : lerp(560, 400, q) + rnd() * 120
      const h = P ? lerp(320, 250, q) + rnd() * 70 : lerp(340, 250, q) + rnd() * 90
      const top = L.h * (P ? .22 : .24), x = -40 + rnd() * (L.w - w + 80), y = top + rnd() * (L.h - top - h + 30)
      const tabs = rnd() < .35 ? 2 + Math.floor(rnd() * 3) : 0
      add({ app, at, x, y, w, h, proj: pick(PROJ), ask: pick(ASK[app]), cmd: pick(CMD), read: pick(READS), verb: pick(VERB), state: rnd() < .55 ? 'wait' : 'work', tabs, rot: (rnd() - .5) * 4 * q, since: at - 20 - rnd() * 200 })
    }
    W.forEach((o, i) => { o.fish = (i * 3) % FISH.length; o.fly = FLY0 + (1 - i / (W.length - 1)) * .55 + rnd() * .25; o.html = '' })
    LAND = FISH.map((_, f) => W.filter(o => o.fish === f).reduce((m, o) => Math.max(m, o.fly + .75), 0))

    wins.innerHTML = ''
    W.forEach((o, i) => {
      const el = document.createElement('div')
      el.className = 'win term'
      el.style.cssText = `left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px;z-index:${10 + i}`
      const tabs = o.tabs ? Array.from({ length: o.tabs }, (_, k) => `<div class="tab${k === o.tabs - 1 ? ' on' : ''}">${esc(k === o.tabs - 1 ? o.proj : PROJ[(i + k) % PROJ.length])}</div>`).join('') : ''
      el.innerHTML = `<div class="ttl"><div class="tl"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></div><span></span></div><div class="tabs">${tabs}</div><div class="tbody"></div>`
      o.el = el; o.title = el.querySelector('.ttl span'); o.body = el.querySelector('.tbody')
      wins.appendChild(el)
    })

    // macOS banners: [time, app, project, text]; they come faster and faster.
    const MSG = { claude: ['needs your permission', 'is waiting for your answer', 'finished. 12 banners rendered', 'wants to run git push'], codex: ['Approval requested', 'Task complete. 14 tests passed', 'Command needs approval'], agy: ['Waiting for your input', 'Agent finished. 4 visuals ready', 'Allow command?'] }
    const APP = { claude: ['Claude Code', 'img/agent-claude.png'], codex: ['Codex', 'img/agent-codex.png'], agy: ['Antigravity', 'img/agent-antigravity.png'] }
    NOTES = [[6.4, 'claude', 'DOOH Live Wall', MSG.claude[0]], [7.0, 'codex', 'Creative Automation', MSG.codex[0]], [7.6, 'agy', 'Brief Flow', MSG.agy[0]]]
    for (let t = 7.85; t < C1 - .05; t += lerp(.42, .24, (t - 7.8) / (C1 - 7.8))) { const app = pick(['claude', 'claude', 'codex', 'agy']); NOTES.push([t, app, pick(PROJ), pick(MSG[app])]) }
    notes.innerHTML = ''
    NOTES.forEach(n => {
      const el = document.createElement('div')
      el.className = 'nt'
      el.innerHTML = `<img src="${APP[n[1]][1]}" alt=""><div><b>${esc(APP[n[1]][0])}<i>now</i></b><span>${esc(n[2])}: ${esc(n[3])}</span></div>`
      notes.appendChild(el); n.el = el
    })
    shown = -1
  }

  function linesOf(o, t) {
    const m = o.manual, cwd = cwdOf(o.proj)
    if (m) {
      if (t < m.go) return { top: true, lines: SHELL(typedAt(m.cmd, t, m.c0, m.c1), true) }
      const typed = typedAt(m.ask, t, m.a0, m.a1), sent = t >= m.send
      if (o.app === 'claude') return { lines: [...T_.hdr('Opus 5.5', cwd), ...(sent ? [...T_.you(m.ask), ...(t < m.send + 1.6 ? T_.spin(t, 'Pondering', m.send) : [...T_.tool('Read', 'src/MosaicWall.tsx', 'Read 214 lines'), ...(t < 6.4 ? T_.spin(t, 'Pondering', m.send) : T_.perm(CMD[0]))])] : []), ...(t < 6.4 || !sent ? T_.input(sent ? '' : typed) : [])], alarm: sent && t >= 6.4 }
      if (o.app === 'codex') return { lines: [...CX.hdr(cwd), ...(sent ? [...CX.you(m.ask), ...(t < m.send + 1.2 ? CX.work(t, m.send) : [...CX.explored('Read', 'templates/q4/master.json'), ...(t < 7.0 ? CX.work(t, m.send) : CX.approve('npm install sharp@latest'))])] : []), ...CX.foot(cwd, sent ? null : typed, !sent)], alarm: sent && t >= 7.0 }
      return { lines: [...AG.hdr(cwd), ...(sent ? [...AG.you(m.ask), ...(t < m.send + 1.4 ? AG.think(t, m.send) : [...AG.did('Explored', '2 files'), ...(t < 7.6 ? AG.think(t, m.send + 1.4) : AG.approve('python3 render.py --all'))])] : []), ...AG.foot(sent ? '' : typed, !sent)], alarm: sent && t >= 7.6 }
    }
    const wait = o.state === 'wait' && t > o.at + .5
    if (o.app === 'claude') return { lines: [...T_.hdr((o.ask.length + o.proj.length) % 2 ? 'Sonnet 5.5' : 'Opus 5.5', cwd), ...T_.you(o.ask), ...T_.tool('Read', o.read, 'Read 96 lines'), ...(wait ? T_.perm(o.cmd) : [...T_.spin(t, o.verb, o.since), ...T_.input()])], alarm: wait }
    if (o.app === 'codex') return { lines: [...CX.hdr(cwd), ...CX.you(o.ask), ...CX.explored('Read', o.read), ...CX.ran('npm test', '2 failed, 12 passed'), ...(wait ? CX.approve(o.cmd) : CX.work(t, o.since)), ...CX.foot(cwd)], alarm: wait }
    return { lines: [...AG.hdr(cwd), ...AG.you(o.ask), ...AG.did('Explored', '4 files'), ...(wait ? AG.approve(o.cmd) : AG.think(t, o.since)), ...AG.foot()], alarm: wait }
  }

  // The sea the windows flow into: each window shrinks toward one of these Pofys (positions in % of the viewport).
  const fishEls = [...sea.querySelectorAll('.cfish')]
  const sparks = fishEls.map(el => { const d = document.createElement('i'); d.className = 'csp'; d.style.left = el.style.getPropertyValue('--x'); d.style.top = el.style.getPropertyValue('--y'); sea.insertBefore(d, sea.firstChild); return d })
  const FISH = fishEls.map(el => [parseFloat(el.style.getPropertyValue('--x')) / 100, parseFloat(el.style.getPropertyValue('--y')) / 100])

  const CAPS = [[0.45, 2.5, 'It starts with one agent.'], [3.0, 4.6, 'Then a second. And a third.'], [5.1, 7.0, 'Then a dozen terminals.'], [7.4, 9.3, 'Which one is waiting for you?'], [9.9, END, 'There’s a calmer way.']]

  let shown = -1
  function render(t) {
    // Desktop wallpaper over the page's sea; it drains away as the windows flow into the water.
    bg.style.opacity = (lerp(.2, .72, ramp(t, 4.7, 9.3)) * ramp(t, 0, .6) * (1 - ramp(t, 9.8, 11)) ).toFixed(3)
    for (const o of W) {
      const fk = Math.pow(ramp(t, o.fly, o.fly + .75), 2)   // ease-in, like the video
      const on = t >= o.at && fk < 1
      o.el.style.visibility = on ? 'visible' : 'hidden'
      if (!on) continue
      const ok = 1 - Math.pow(1 - ramp(t, o.at, o.at + .22), 3)
      let tr = `rotate(${((o.rot || 0) * ok).toFixed(2)}deg) scale(${lerp(.86, 1, ok).toFixed(3)})`, op = Math.min(1, ok * 2.5)
      if (fk > 0) {
        const f = FISH[o.fish], fx = (f[0] * L.vw - L.ox) / L.s, fy = (f[1] * L.vh - L.oy) / L.s
        const dx = (fx - (o.x + o.w / 2)) * fk, dy = (fy - (o.y + o.h / 2)) * fk - Math.sin(fk * Math.PI) * 60
        tr = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) rotate(${((o.rot || 0) + fk * 8).toFixed(2)}deg) scale(${lerp(1, .03, fk).toFixed(3)})`
        op *= 1 - Math.pow(fk, 3)
      }
      o.el.style.transform = tr
      o.el.style.opacity = op.toFixed(3)
      const v = linesOf(o, t), html = v.lines.map(l => l.startsWith('<div') ? l : `<div>${l || ' '}</div>`).join('')
      if (html !== o.html) { o.body.innerHTML = html; o.body.classList.toggle('top', !!v.top); o.html = html }
      o.el.classList.toggle('alarm', !!v.alarm)
      const ttl = `${o.proj} — ${o.manual && t < o.manual.go ? '-zsh' : TTL[o.app]} — 92×28`
      if (o.title.textContent !== ttl) o.title.textContent = ttl
    }
    // Banners: newest on top, older ones slide down and fade; all leave with the windows.
    const live = NOTES.filter(n => t >= n[0]), gone = ramp(t, 9.3, 9.8)
    NOTES.forEach(n => {
      const i = live.length - 1 - live.indexOf(n)
      const vis = t >= n[0] && i < (L.portrait ? 3 : 5) && gone < 1
      n.el.style.visibility = vis ? 'visible' : 'hidden'
      if (!vis) return
      const a = ease(ramp(t, n[0], n[0] + .2))
      n.el.style.transform = `translate(${((1 - a) * 40).toFixed(1)}px,${(i * (L.portrait ? 52 : 70)).toFixed(1)}px) scale(${(1 - i * .03).toFixed(3)})`
      n.el.style.opacity = (a * (1 - i * .18) * (1 - gone)).toFixed(3)
    })
    // Where the windows land, a light glows; the Pofy rises out of it (the video's sparks).
    fishEls.forEach((el, i) => {
      const q = (t - LAND[i] + .5) / 1.3
      const sp = sparks[i]
      sp.style.opacity = q > 0 && q < 1 ? (Math.sin(q * Math.PI) * .9).toFixed(3) : 0
      sp.style.transform = `translate(-50%,-50%) scale(${lerp(.6, 2.4, clamp(q, 0, 1)).toFixed(3)})`
      const a = ease(ramp(q, .25, .7))
      el.style.opacity = a.toFixed(3)
      el.style.transform = `translateY(${((1 - a) * 10).toFixed(1)}px) scale(${lerp(.3, 1, a).toFixed(3)})`
    })
    sea.classList.toggle('ask', t > 11.2)
    // Caption pill
    const c = CAPS.find(x => t >= x[0] - .3 && t <= x[1] + .3)
    if (c && cap.textContent !== c[2]) cap.textContent = c[2]
    const cf = c ? Math.min(ramp(t, c[0] - .3, c[0]), 1 - ramp(t, c[1], c[1] + .3)) : 0
    capBox.style.opacity = cf.toFixed(3)
    capBox.style.transform = `translateY(${((1 - cf) * 8).toFixed(1)}px)`
    sec.classList.toggle('calm', t > 10.4)
  }

  // Scroll → time, eased like the moment section; a light clock keeps spinners turning while the scene is on screen.
  let target = 0, cur = -1, raf = 0, visible = false
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function measure() {
    const r = sec.getBoundingClientRect(), total = r.height - innerHeight
    target = clamp(-r.top / total, 0, 1) * END
    if (!raf) raf = requestAnimationFrame(tick)
  }
  function tick(now) {
    raf = 0
    clock = now / 1000
    cur = reduced || cur < 0 ? target : lerp(cur, target, window.lenis ? .4 : .16)
    render(cur)
    if (visible && (Math.abs(cur - target) > .002 || !reduced)) raf = requestAnimationFrame(tick)
  }
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) measure() }).observe(sec)
  addEventListener('scroll', measure, { passive: true })
  addEventListener('resize', () => { layout(); measure() })
  layout(); measure()
})()
