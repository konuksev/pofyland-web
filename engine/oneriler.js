// Öneriler kartı (UX planı Faz 2): ajan katmanının bütün önerileri tek kart biçiminde. Veri sunucudan tek biçimde gelir
// (GET /oneriler, aqua_oneriler.py: {id, source, kind, observed, proposal, actions: always | once | skip, …}); yanıt POST /oneriler
// {id, act}. Bugün'de sıkı liste: her öneri tek satır sade başlık (title) + ›; aynı kaynaktan (group: Notion planı, İzinler) gelenler
// başlıklı tek kutuda. Satıra dokununca (bir seferde biri) açılır: gerekçe (observed), önerinin tamamı, Evet'in ne yapacağı (effect)
// ve haplar "Evet, hep yap" (teal, birincil) / "Bu sefer" / "Geç". Kaynağın "hep" karşılığı yoksa o hap yok ve tek evet "Evet" yazar.
// Yerleri: Bugün kartının başı (roadmap.js: window.pofyOneriler.mount()), denizde yalnız sayı (sol alttaki Bugün hapının içinde
// "Öneriler N"; açılır pencere yok), Güven defterinde kuralın satırı (card(id)). Pofyland'in kendi koduna dokunmaz.
;(() => {
  const t = window.pofyT || (s => s)
  const native = msg => window.webkit?.messageHandlers?.pofy?.postMessage(msg)
  const inApp = () => !!window.webkit?.messageHandlers?.pofy
  const base = location.protocol === 'file:' ? 'http://127.0.0.1:7433' : ''
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
  const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pofy': '1' }, body: JSON.stringify(body) })
  // Bugün'de ilk bakışta en çok bu kadar satır (satırlar tek satır, beşi bir kartın yerini tutar); gerisi "Hepsini göster".
  const SHOW = 5

  const css = mk('style')
  css.textContent = `
  .on-wrap[hidden] { display: none; }
  .on-wrap { margin: 2px 0 6px; }
  .on-wrap .day-label { display: flex; align-items: baseline; gap: 6px; }
  .on-wrap .day-label em { font-style: normal; color: var(--ink); font-variant-numeric: tabular-nums; }
  .on-card { margin: 6px 0 8px; padding: 10px 10px 9px; border-radius: 12px; background: #f4fbfc0a; box-shadow: inset 0 0 0 1px #75adb62e; animation: on-in .2s var(--ease); }
  .on-card.warn { background: #ffd66b12; box-shadow: inset 0 0 0 1px #ffd66b33; }
  .on-obs { margin: 0; font-size: 11px; line-height: 1.45; color: var(--ink-body); }
  .on-prop { margin: 3px 0 0; font-size: 12.5px; font-weight: 500; line-height: 1.4; color: var(--ink); letter-spacing: -.005em; }
  .on-acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
  .on-b { appearance: none; min-height: 32px; padding: 0 13px; border: 0; border-radius: 999px; font: inherit; font-size: 12px; font-weight: 500;
    color: var(--ink); background: #f4fbfc0f; box-shadow: inset 0 0 0 1px #9fdde62e; cursor: pointer; transition: background .15s; }
  .on-b:hover { background: #f4fbfc1a; }
  .on-b.pri { font-weight: 600; color: #111b1e; background: #9fdde6; box-shadow: none; }
  .on-b.pri:hover { background: #b4e6ed; }
  .on-b.quiet { color: var(--ink-body); }
  .on-b.quiet:hover { color: var(--ink); }
  .on-b:focus-visible, .on-more:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .on-b:disabled { opacity: .5; cursor: default; }
  .on-st { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 11px; color: var(--eyebrow); }
  .on-st i { width: 6px; height: 6px; border-radius: 50%; background: var(--eyebrow); animation: on-pulse 1.6s ease-in-out infinite; }
  .on-err { margin-top: 6px; font-size: 11px; color: #ffb4ab; }
  .on-done { margin: 0; font-size: 12px; font-weight: 500; color: var(--eyebrow); }
  .on-more { appearance: none; min-height: 32px; padding: 0 12px; border: 0; border-radius: 999px; font: inherit; font-size: 11.5px; font-weight: 500;
    color: var(--ink-body); background: none; box-shadow: inset 0 0 0 1px #9fdde62e; cursor: pointer; }
  .on-more:hover { color: var(--ink); }
  #roadb .on-n { display: inline-flex; align-items: center; gap: 4px; color: var(--eyebrow); font-variant-numeric: tabular-nums; }
  #roadb .on-n[hidden] { display: none; }
  #roadb .on-n::before { content: '·'; color: var(--ink-body); margin-right: 1px; }
  .tr-row .on-card { margin: 8px 0 2px; }
  .on-box { margin: 6px 0 8px; border-radius: 12px; background: #f4fbfc0a; box-shadow: inset 0 0 0 1px #75adb62e; overflow: hidden; }
  .on-grp { display: flex; gap: 6px; padding: 8px 12px 2px; font-size: 10.5px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--eyebrow); }
  .on-grp em { font-style: normal; color: var(--ink-body); font-variant-numeric: tabular-nums; }
  .on-row + .on-row { box-shadow: inset 0 1px 0 #75adb61f; }
  .on-hd { appearance: none; display: flex; align-items: center; gap: 8px; width: 100%; min-height: 40px; padding: 0 12px; border: 0; background: none;
    font: inherit; font-size: 12.5px; font-weight: 500; color: var(--ink); text-align: left; cursor: pointer; }
  .on-hd:hover { background: #f4fbfc08; }
  .on-hd:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
  .on-hd span { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .on-hd b { font-weight: 400; color: var(--ink-body); transition: transform .15s var(--ease); }
  .on-row.open .on-hd b { transform: rotate(90deg); }
  .on-row.warn .on-hd::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: #ffd66b; flex: none; }
  .on-row.run .on-hd::after { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--eyebrow); flex: none; animation: on-pulse 1.6s ease-in-out infinite; }
  .on-bd { padding: 0 12px 11px; animation: on-in .18s var(--ease); }
  .on-bd .on-obs::before { content: attr(data-k); color: var(--eyebrow); font-weight: 500; margin-right: 4px; }
  .on-eff { margin: 6px 0 0; font-size: 11px; line-height: 1.45; color: var(--eyebrow); }
  .on-row .on-done { padding: 12px; }
  .on-mt { appearance: none; display: inline-flex; align-items: center; gap: 4px; margin-top: 8px; min-height: 28px; padding: 0; border: 0; background: none;
    font: inherit; font-size: 11.5px; font-weight: 500; color: var(--eyebrow); cursor: pointer; }
  .on-mt::after { content: '›'; transition: transform .15s var(--ease); }
  .on-mt[aria-expanded="true"]::after { transform: rotate(90deg); }
  .on-mt:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .on-more-l { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px; margin: 4px 0 2px; padding: 8px 10px; border-radius: 10px; background: #0b1416; animation: on-in .18s var(--ease); }
  .on-more-l dt { margin-top: 6px; font-size: 10px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--eyebrow); }
  .on-more-l dt:first-child { margin-top: 0; }
  .on-more-l dd { margin: 0; white-space: pre-line; max-height: 40vh; overflow: auto; font-size: 11.5px; line-height: 1.45; color: var(--ink-body); overflow-wrap: anywhere; }
  .on-url { color: var(--eyebrow); }
  @keyframes on-in { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: none } }
  @keyframes on-pulse { 0%, 100% { opacity: .45 } 50% { opacity: 1 } }
  @media (pointer: coarse) {
    .on-obs, .on-eff { font-size: 12.5px; } .on-prop { font-size: 14px; }
    .on-mt { min-height: 40px; font-size: 13px; } .on-more-l dd { font-size: 13px; } .on-more-l dt { font-size: 11px; }
    .on-hd { min-height: 48px; font-size: 14.5px; padding: 0 14px; } .on-bd { padding: 0 14px 13px; } .on-grp { font-size: 11.5px; padding: 10px 14px 2px; }
    .on-b, .on-more { min-height: 44px; padding: 0 16px; font-size: 13.5px; }
    .on-acts { gap: 8px; }
  }
  @media (prefers-reduced-motion: reduce) { .on-card { animation: none; } .on-st i { animation: none; } }`
  document.head.append(css)

  let items = [], loadAt = 0, loadT = 0, expanded = false, openId = ''
  const moreOpen = new Set() // Ayrıntıları açık öneriler
  const done = new Map() // id → {text, until}: yanıt verilen kart kısa süre tek satır teyit olarak kalır
  const subs = new Set() // card(id) ile açılan yerinde kartlar (Güven defteri)

  const label = (o, a) => o.labels?.[a] || (a === 'always' ? t('Evet, hep yap') : a === 'once' ? (o.actions.includes('always') ? t('Bu sefer') : t('Evet')) : t('Geç'))
  const ack = (o, a) => a === 'skip' ? (o.tone === 'warn' ? t('Tamam') : t('Geçildi · bir daha önermem'))
    : a === 'always' ? t('✓ Öğrendim: bundan sonra kendim yaparım')
      : o.kind === 'notion' ? t('Notion’a yazılıyor…') : o.kind === 'studio' ? t('✓ Pofy başlatıldı') : t('✓ Bu sefer yapıldı')

  const act = async (o, a, card) => {
    for (const b of card.querySelectorAll('button')) b.disabled = true
    if (a === 'once' && o.start?.folder) { // stüdyo adımı: Pofy'yi istemci açar (uygulamada doğrudan, tarayıcıda sunucu)
      const req = { folder: o.start.folder, prompt: o.start.prompt, mode: 'terminal', agent: 'claude' }
      if (inApp()) native({ newSession: req }); else post('/new', req).catch(() => {})
    }
    let ok = false
    try { ok = (await post('/oneriler', { id: o.id, act: a })).ok } catch (_e) { /* sunucu yok */ }
    if (!ok) {
      for (const b of card.querySelectorAll('button')) b.disabled = false
      let e = card.querySelector('.on-err')
      if (!e) { e = mk('div', 'on-err'); card.append(e) }
      e.textContent = t('Olmadı; biraz sonra yeniden dene.')
      return
    }
    done.set(o.id, { text: ack(o, a), until: Date.now() + 2600 })
    dispatchEvent(new CustomEvent('pofy-oneriler-act', { detail: { id: o.id, act: a, source: o.source } }))
    draw()
    setTimeout(() => load(true), 2700)
  }

  // Önerinin içi: gerekçe, öneri, Evet'in etkisi, durum, haplar (c: düğmelerin kilitlendiği kap).
  const body = (o, c, wide) => {
    const obs = mk('p', 'on-obs', o.observed)
    if (!wide) obs.dataset.k = t('Neden:')
    c.append(obs)
    if (wide || (o.proposal && o.proposal !== o.title)) c.append(mk('p', 'on-prop', o.proposal))
    if (o.effect && o.actions.some(a => a !== 'skip')) c.append(mk('p', 'on-eff', o.effect))
    if (o.detail) c.title = o.detail
    // İstenince ayrıntı (sunucunun more satırları: gözlemin ham verisi, ilgili plan maddeleri, kural, her düğmenin ne yapacağı).
    // Telefonda üstüne gelme yok: bunlar eskiden yalnızca ipucundaydı ya da hiç görünmüyordu.
    if (o.more?.length) {
      const on = moreOpen.has(o.id)
      const tg = mk('button', 'on-mt', on ? t('Ayrıntıları gizle') : t('Ayrıntılar'))
      tg.type = 'button'
      tg.setAttribute('aria-expanded', String(on))
      tg.addEventListener('click', e => { e.stopPropagation(); if (!moreOpen.delete(o.id)) moreOpen.add(o.id); draw() })
      c.append(tg)
      if (on) {
        const dl = mk('dl', 'on-more-l')
        for (const [k, v] of o.more) dl.append(mk('dt', '', k), mk('dd', '', v))
        if (o.url) { const a = mk('a', 'on-url', t('Bağlantıyı aç ↗')); a.href = o.url; a.target = '_blank'; a.rel = 'noopener'; a.addEventListener('click', e => e.stopPropagation()); const dd = mk('dd'); dd.append(a); dl.append(mk('dt', '', t('Bağlantı')), dd) }
        c.append(dl)
      }
    }
    if (o.st === 'run') {
      const s = mk('div', 'on-st'); s.append(mk('i'), document.createTextNode(t('Notion’a yazılıyor…'))); c.append(s)
    }
    if (o.st === 'fail' && o.msg) c.append(mk('div', 'on-err', o.msg))
    if (o.actions.length) {
      const row = mk('div', 'on-acts')
      const pri = o.actions.find(a => a !== 'skip')
      for (const a of o.actions) {
        const b = mk('button', `on-b${a === pri ? ' pri' : a === 'skip' && o.tone !== 'warn' ? ' quiet' : ''}`, label(o, a))
        b.type = 'button'
        if (o.hint?.[a]) b.title = o.hint[a]
        b.addEventListener('click', e => { e.stopPropagation(); act(o, a, c) })
        row.append(b)
      }
      c.append(row)
    }
    return c
  }
  const card = o => {
    const c = mk('article', `on-card${o.tone === 'warn' ? ' warn' : ''}`)
    c.dataset.id = o.id
    const d = done.get(o.id)
    if (d && d.until > Date.now()) { c.append(mk('p', 'on-done', d.text)); return c }
    return body(o, c, true)
  }
  // Sıkı listenin satırı: başlık + ›; açıkken altında body.
  const row = o => {
    const r = mk('div', `on-row${o.tone === 'warn' ? ' warn' : ''}${o.st === 'run' ? ' run' : ''}${openId === o.id ? ' open' : ''}`)
    r.dataset.id = o.id
    const d = done.get(o.id)
    if (d && d.until > Date.now()) { r.append(mk('p', 'on-done', d.text)); return r }
    const hd = mk('button', 'on-hd')
    hd.type = 'button'
    hd.setAttribute('aria-expanded', String(openId === o.id))
    hd.append(mk('span', '', o.title || o.proposal), mk('b', '', '›'))
    hd.addEventListener('click', e => { e.stopPropagation(); openId = openId === o.id ? '' : o.id; draw() })
    r.append(hd)
    if (openId === o.id) r.append(body(o, mk('div', 'on-bd'), false))
    return r
  }

  // Bugün kartının başındaki bölüm: tek kalıcı öğe (Bugün yeniden çizilince aynı öğe yeniden eklenir, hal kaybolmaz).
  const wrap = mk('section', 'on-wrap rd-today')
  wrap.setAttribute('aria-label', t('Öneriler'))
  wrap.hidden = true
  const live = () => items.filter(o => !done.has(o.id) || done.get(o.id).until > Date.now())
  const draw = () => {
    const list = live()
    wrap.hidden = !list.length
    const head = mk('div', 'day-label')
    const n = items.filter(o => !done.has(o.id)).length
    head.append(mk('span', '', t('Öneriler')))
    if (n) head.append(mk('em', '', String(n)))
    const kids = [head]
    // Tek başına gelenler başta tek kutuda; aynı gruptakiler (Notion planı, İzinler) başlıklı kendi kutularında.
    const shown = expanded ? list : list.slice(0, SHOW), boxes = new Map()
    for (const o of shown) {
      const g = o.group && list.filter(x => x.group === o.group).length > 1 ? o.group : ''
      if (!boxes.has(g)) boxes.set(g, [])
      boxes.get(g).push(o)
    }
    for (const [g, os] of [...boxes].sort((a, b) => (a[0] ? 1 : 0) - (b[0] ? 1 : 0))) {
      const box = mk('div', 'on-box')
      if (g) { const h = mk('div', 'on-grp'); h.append(mk('span', '', g), mk('em', '', String(list.filter(x => x.group === g).length))); box.append(h) }
      for (const o of os) box.append(row(o))
      kids.push(box)
    }
    if (list.length > SHOW) {
      const m = mk('button', 'on-more', expanded ? t('Daha az göster') : t('Hepsini göster · {n}', { n: list.length }))
      m.type = 'button'
      m.addEventListener('click', e => { e.stopPropagation(); expanded = !expanded; draw() })
      kids.push(m)
    }
    wrap.replaceChildren(...kids)
    for (const s of subs) {
      if (!s.isConnected) { subs.delete(s); continue }
      const o = list.find(x => x.id === s.dataset.for)
      s.replaceChildren(...(o ? [card(o)] : []))
    }
    chip()
  }

  // Denizde yalnız sayı: sol alttaki Bugün hapının içinde "· Öneriler N" (hap Bugün'ü açar, öneriler orada en üstte).
  let chipEl = null
  const chip = () => {
    const host = document.getElementById('roadb')
    if (!host) return
    if (!chipEl || !host.contains(chipEl)) { chipEl = mk('span', 'on-n'); host.append(chipEl) }
    const n = items.filter(o => !done.has(o.id)).length
    chipEl.hidden = !n
    chipEl.textContent = t('Öneriler {n}', { n })
    chipEl.title = t('Pofyland’ın önerileri: Bugün’ün başında')
  }

  const load = async (force = false) => {
    clearTimeout(loadT)
    if (force || Date.now() - loadAt > 12000) {
      loadAt = Date.now()
      try {
        const j = await (await fetch(`${base}/oneriler`, { cache: 'no-store' })).json()
        if (Array.isArray(j?.items)) items = j.items
      } catch (_e) { /* sunucu yoksa eldeki kalır */ }
      for (const [id, d] of done) if (d.until < Date.now()) done.delete(id)
      draw()
    }
    loadT = setTimeout(load, wrap.isConnected ? 15000 : 60000)
  }

  window.pofyOneriler = {
    // Bugün kartının başına: bölümün öğesi (öneri yoksa gizli); her çağrı veri eskiyse tazeler.
    mount: () => { load(); return wrap },
    // Belli bir önerinin kartı (ör. Güven defterinde kuralın satırında); öneri yoksa boş kalır, yanıtlanınca kendiliğinden söner.
    card: id => { const s = mk('div', 'on-slot'); s.dataset.for = id; subs.add(s); const o = live().find(x => x.id === id); if (o) s.append(card(o)); return s },
    count: () => items.length,
    // Açık öneriler (yanıtlanmamış): aqua-waitlist.ts "Seni bekleyenler" listesinin altı.
    items: () => items.filter(o => !done.has(o.id)),
    refresh: () => load(true),
  }
  setTimeout(() => load(true), 2500)
  addEventListener('pofy-oneriler', () => load(true))
})()
