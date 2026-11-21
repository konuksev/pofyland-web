// Bugün kartı (Pofyland, sol alt köşe; eskiden "Yol haritası"): şu an çalışan bütün Pofy'ler (seni bekleyenler önde; ne
// yaptığı, nerede, ne zamandır), Sen yokken olanlar ve son bitenler (günün kartının verisinden, day.js window.pofyToday).
// Pofy satırına basınca o Pofy'nin kartı açılır (pofyReplay); denizde değilse oturumu.
// Notion'daki yapılacaklar listesi artık burada görünmez ve kurulumla dağıtılmaz: veri yalnızca bu Mac'te kalır
// (~/Library/Application Support/PofyAqua/roadmap-data.json; sunucu /roadmap yine verir). Kart yalnızca istenince açılır,
// Pofyland'in kendi koduna (pofy-aqua.ts) dokunmaz: düğmesini, kartını ve CSS'ini kendisi ekler. Esc, dışarı tıklama ya da düğme kapatır.
;(() => {
  const t = window.pofyT, tn = window.pofyTn
  const native = msg => window.webkit?.messageHandlers?.pofy?.postMessage(msg)
  const inApp = () => !!window.webkit?.messageHandlers?.pofy
  const base = location.protocol === 'file:' ? 'http://127.0.0.1:7433' : ''
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
  const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pofy': '1' }, body: JSON.stringify(body) })
  // Oturum bağlantısı: uygulamada doğrudan, tarayıcıda (telefon dahil) sunucu Mac'te açar (/open).
  const openSession = link => { if (inApp()) native({ open: link }); else post('/open', { link }).catch(() => {}) }
  const VERB = { think: 'Düşünüyor', write: 'Yazıyor', read: 'Okuyor', edit: 'Düzenliyor', bash: 'Komut çalıştırıyor', web: 'Web’de',
    agent: 'Alt ajanla çalışıyor', image: 'Görselle çalışıyor', busy: 'Çalışıyor', ask: 'Yanıtını bekliyor', perm: 'İznini bekliyor' }
  const waiting = k => k === 'ask' || k === 'perm'
  const dur = ms => { const m = Math.floor(ms / 60000); return m < 1 ? t('az önce') : m < 60 ? t('{n} dk', { n: m }) : m % 60 ? t('{h} sa {m} dk', { h: Math.floor(m / 60), m: m % 60 }) : t('{n} sa', { n: m / 60 }) }
  // İsteğin okunur hali: baştaki Pofyland işaretleri ("[Yol haritası A1]" gibi) ve eklenen dosya listesi düşer.
  const job = (ask, sid) => (window.pofyJob && window.pofyJob(ask, sid)) || String(ask || '').replace(/^\s*(\[[^\]]{1,40}\]\s*)+/, '').replace(/\s*(Ekli dosyalar|Pofyland’dan gönderilen dosyalar)\b[\s\S]*$/, '').replace(/\s+/g, ' ').trim()

  const css = mk('style')
  css.textContent = `
  #roadb { position: absolute; left: 12px; bottom: 7px; z-index: 80; display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border: 0; margin: 0; border-radius: 999px;
    font: inherit; font-size: 10.5px; font-weight: 500; color: var(--ink-body); background: var(--frost); cursor: pointer; transition: background .15s, color .15s; }
  #roadb svg { width: 10px; height: 10px; }
  #roadb .rd-run { display: inline-flex; align-items: center; gap: 4px; color: var(--ink); }
  #roadb .rd-run[hidden] { display: none; }
  #roadb .rd-run i { width: 6px; height: 6px; border-radius: 50%; background: var(--eyebrow); animation: rd-pulse 1.6s ease-in-out infinite; }
  #roadb .rd-run.wait i { background: #ffd66b; animation: none; }
  #roadb:hover, #roadb[aria-expanded="true"] { color: var(--ink); background: rgb(239 250 250 / .16); }
  #roadb:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  body.strip #roadb, body.strip #roadp { display: none; }
  body:has(.ans.sheet:not([hidden]):not(.mini)) #roadb, body.tipsheet #roadb { visibility: hidden; }
  /* Kule kartı (z 96) masaüstünde ada solda olunca sol alta iner: açıkken düğme ve kart çekilir, üstüne binmez. */
  body:has(#towercard:not([hidden])) :is(#roadb, #roadp) { visibility: hidden; }
  #roadp { position: absolute; left: 10px; bottom: 34px; z-index: 97; box-sizing: border-box; width: min(370px, calc(100vw - 20px)); max-height: min(72vh, 560px);
    display: flex; flex-direction: column; padding: 6px; border-radius: 14px; background: #111b1ef5; -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px);
    box-shadow: 0 0 0 1px #75adb66b, 0 18px 44px #00000080; animation: tip-pop .16s var(--ease); color: var(--ink); }
  #roadp[hidden] { display: none; }
  .rd-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgb(159 221 230 / .3) transparent; padding: 2px 6px 6px; }
  .rd-lead { margin: 4px 2px 10px; font-size: 12px; line-height: 1.45; color: var(--ink-body); }
  .rd-pofy { appearance: none; display: grid; grid-template-columns: 12px minmax(0, 1fr); gap: 1px 8px; width: 100%; padding: 6px 4px; border: 0; border-radius: 10px;
    font: inherit; text-align: left; color: inherit; background: none; cursor: pointer; }
  .rd-pofy:hover { background: #ffffff0a; }
  .rd-pofy:focus-visible { outline: 2px solid var(--focus); outline-offset: 1px; }
  .rd-dot { width: 6px; height: 6px; margin: 5px 0 0 3px; border-radius: 50%; background: var(--eyebrow); animation: rd-pulse 1.6s ease-in-out infinite; }
  .rd-pofy.wait .rd-dot { background: #ffd66b; animation: none; }
  .rd-pofy.done .rd-dot { background: #9fdde6; animation: none; opacity: .6; }
  .rd-pofy.done .rd-st b { color: var(--eyebrow); }
  .rd-t { min-width: 0; font-size: 12px; font-weight: 500; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rd-t small { margin-left: 6px; font-size: 10.5px; font-weight: 400; color: var(--ink-body); }
  .rd-st { grid-column: 2; display: flex; gap: 6px; font-size: 10.5px; line-height: 1.35; color: var(--ink-body); }
  .rd-st b { flex: none; font-weight: 500; color: var(--ink); } .rd-pofy.wait .rd-st b { color: #ffd66b; }
  .rd-d { grid-column: 2; min-width: 0; font-size: 11px; line-height: 1.4; color: var(--ink-body); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .rd-crew .day-label { margin-top: 6px; }
  .rd-wrap { padding: 0; }
  .rd-files { grid-column: 2; min-width: 0; font-size: 10.5px; color: var(--ink-body); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rd-clash { grid-column: 2; font-size: 10.5px; font-weight: 500; color: #ffb547; }
  .rd-chips { display: flex; flex-wrap: wrap; gap: 4px; padding: 0 4px 6px 24px; }
  .rd-chip { appearance: none; display: inline-flex; align-items: center; gap: 4px; max-width: 100%; padding: 3px 4px 3px 9px; border: 0; border-radius: 999px; font: inherit; font-size: 10.5px;
    color: var(--ink); background: #9fdde614; box-shadow: inset 0 0 0 1px #9fdde633; cursor: pointer; }
  .rd-chip > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rd-chip:hover { background: #9fdde626; }
  .rd-chip i { font-style: normal; padding: 0 5px; border-radius: 999px; color: var(--ink-body); }
  .rd-chip i:hover { color: var(--ink); background: #ffffff14; }
  .rd-chip.sent { color: var(--eyebrow); box-shadow: inset 0 0 0 1px var(--eyebrow); }
  .rd-sug { margin: 2px 0 8px; padding: 9px 10px; border-radius: 12px; background: #f4fbfc0a; box-shadow: inset 0 0 0 1px #75adb62e; font-size: 12px; line-height: 1.45; }
  .rd-sug small { display: block; margin-top: 2px; font-size: 10.5px; color: var(--ink-body); }
  .rd-sug-b { display: flex; gap: 6px; margin-top: 7px; }
  .rd-sug.rd-warn { box-shadow: inset 0 0 0 1px #ffb54766; background: #ffb54712; }
  .rd-yes { appearance: none; padding: 4px 12px; border: 0; border-radius: 999px; font: inherit; font-size: 11.5px; font-weight: 600; color: #111b1e; background: #9fdde6; cursor: pointer; }
  .rd-no { appearance: none; padding: 4px 10px; border: 0; border-radius: 999px; font: inherit; font-size: 11.5px; font-weight: 500; color: var(--ink-body); background: #f4fbfc0f; box-shadow: inset 0 0 0 1px #9fdde62e; cursor: pointer; }
  .rd-no:hover { color: var(--ink); }
  .rd-learn { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 2px 8px; padding: 5px 4px; font-size: 11.5px; }
  .rd-learn small { grid-column: 1; font-size: 10.5px; color: var(--ink-body); }
  .rd-learn .rd-no { grid-row: 1 / span 2; grid-column: 2; padding: 2px 9px; font-size: 10.5px; }
  .rd-studio { padding: 6px 4px; }
  .rd-studio-t { font-size: 12px; font-weight: 500; } .rd-studio-t small { margin-left: 6px; font-weight: 400; font-size: 10.5px; color: var(--ink-body); }
  .rd-steps { display: flex; gap: 3px; margin: 5px 0 4px; }
  .rd-steps span { flex: 1; padding: 2px 0; border-radius: 6px; font-size: 9.5px; text-align: center; color: var(--ink-body); background: #ffffff0a; }
  .rd-steps span.ok { color: #111b1e; background: var(--eyebrow); }
  .rd-steps span.next { color: var(--ink); box-shadow: inset 0 0 0 1px var(--eyebrow); }
  #roadb .ag-dot { width: 6px; height: 6px; margin-left: 2px; border-radius: 50%; background: #ffd66b; }
  .rd-proofs { display: flex; gap: 8px; overflow-x: auto; padding: 2px 4px 6px; scrollbar-width: thin; }
  .rd-proof { appearance: none; flex: none; width: 112px; padding: 0; border: 0; border-radius: 10px; font: inherit; text-align: left; color: inherit; background: none; cursor: pointer; }
  .rd-proof:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .rd-proof img { display: block; width: 112px; height: 84px; object-fit: cover; object-position: top; border-radius: 9px; background: #0b1416; box-shadow: inset 0 0 0 1px #75adb64d; }
  .rd-proof b { display: block; margin-top: 4px; font-size: 10.5px; font-weight: 500; line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rd-proof small { display: block; font-size: 10px; color: var(--ink-body); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rd-pr { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 8px; align-items: center; padding: 6px 4px; }
  .rd-pr-t { min-width: 0; font-size: 12px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rd-pr-t small { margin-left: 6px; font-weight: 400; font-size: 10.5px; color: var(--ink-body); }
  .rd-pr-s { grid-column: 1; display: flex; flex-wrap: wrap; gap: 4px; font-size: 10px; color: var(--ink-body); }
  .rd-pr-s span { padding: 1px 7px; border-radius: 999px; background: #ffffff0a; }
  .rd-pr-s span.ok { color: var(--eyebrow); } .rd-pr-s span.bad { color: #ffb4ab; } .rd-pr-s span.new { color: #ffd66b; }
  .rd-pr-b { grid-row: 1 / span 2; grid-column: 2; display: flex; gap: 4px; }
  @media (pointer: coarse) { .rd-proof { width: 132px; } .rd-proof img { width: 132px; height: 96px; } .rd-pr-s { font-size: 11px; } }
  @keyframes rd-pulse { 0%, 100% { opacity: .45 } 50% { opacity: 1 } }
  @media (pointer: coarse) {
    #roadb { left: max(12px, env(safe-area-inset-left)); bottom: calc(7px + env(safe-area-inset-bottom)); padding: 4px 10px; font-size: 11.5px; }
    #roadb::after { content: ''; position: absolute; inset: -10px -6px; }
    #roadp { bottom: calc(40px + env(safe-area-inset-bottom)); max-height: 70vh; z-index: 125; background: #111b1e; } /* alttan sayfaların (95–120) üstünde, opak */
    .rd-t, .rd-lead, .rd-sug { font-size: 13px; } .rd-d, .rd-st, .rd-files, .rd-clash { font-size: 12px; } .rd-pofy { padding: 9px 4px; } .rd-chip { padding: 6px 6px 6px 11px; font-size: 12px; } .rd-yes, .rd-no { padding: 7px 14px; font-size: 13px; }
  }
  @media (prefers-reduced-motion: reduce) { #roadp { animation: none; } .rd-dot, #roadb .rd-run i { animation: none; } }`
  document.head.append(css)

  const btn = mk('button', 'ui')
  btn.id = 'roadb'
  btn.type = 'button'
  btn.title = `${t('Bugün')} · ${t('Çalışan Pofy\'ler')}`
  btn.setAttribute('aria-haspopup', 'dialog')
  btn.setAttribute('aria-expanded', 'false')
  btn.setAttribute('aria-controls', 'sheet')
  btn.dataset.sheet = 'bugun:olanlar'
  btn.innerHTML = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="4.5"/><path d="M6 3.5V6l1.7 1.2"/></svg>'
  const runTag = mk('span', 'rd-run')
  runTag.hidden = true
  // "Bugün" yazısı yok (15 Kas 2026): saat simgesi yeter, ad ipucunda ve aria'da.
  btn.setAttribute('aria-label', btn.title)
  btn.append(runTag)

  // Kart artık Bugün durağının ilk sekmesi "Olanlar" (aqua-sheet.ts tek sayfa kabuğu, UX planı Faz 2): kendi açılır kutusu,
  // kapatma düğmesi, Esc ve dışarı tıklama işi kabuğun. Burada yalnızca içerik (body) çizilir.
  const S = window.pofySheet
  const body = mk('div', 'rd-body')
  // Öneriler kartının yeri (Öneriler dilimi buraya takar: document.getElementById('oneriler-slot')). Her çizimde aynı öğe
  // en üste yeniden konur, içine takılan şey silinmez; boşken görünmez (aqua.html #oneriler-slot:empty).
  const slot = mk('div')
  slot.id = 'oneriler-slot'

  // Çalışan Pofy'ler: sayfanın aldığı son durumdan (pofyUpdate sarmalanır, day.js / away.js gibi). Boşta olanlar sayılmaz.
  // Ajan katmanı (GET /agentic, aqua_agentic.py): öneriler (Evet / Geç), Pofy'nin projesinde öğrenilmiş istekler (çip: basınca o
  // Pofy'ye gider), kabul edilmiş zincirler ve son yürüttükleri, Poflow Studio işlerinin aşamaları.
  let peers = [], open = false, sig = '', ag = null, agT = 0
  const sentChip = new Map() // k → an: basılan çip kısa süre "gönderildi" görünür
  const active = () => peers.filter(p => p.k && p.k !== 'idle')
    .sort((a, b) => (waiting(b.k) - waiting(a.k)) || ((a.ws || a.since || 0) - (b.ws || b.since || 0)))
  const projRoot = r => String(r || '').replace(/\/\.claude\/worktrees\/[^/]+\/?$/, '').replace(/\/+$/, '')
  const base1 = f => String(f).split('/').filter(Boolean).pop() || f
  const badge = () => {
    const act = active(), w = act.filter(p => waiting(p.k)).length
    runTag.hidden = !act.length
    runTag.classList.toggle('wait', w > 0)
    runTag.replaceChildren(mk('i'), document.createTextNode(t('{n} sürüyor', { n: act.length })))
    // Sen yokken olanlar kartta bekliyor (özet penceresi açılmadıysa): kart açılınca söner.
    const dot = !!window.pofyAwayRecap?.dot()
    let d = btn.querySelector('.aw-dot')
    if (dot && !d) { d = mk('span', 'aw-dot'); d.title = t('Sen yokken olanlar burada'); btn.append(d) } else if (!dot && d) d.remove()
  }
  const agPost = (k, op) => post('/agentic', { k, op }).catch(() => {})
  const loadAg = async () => {
    clearTimeout(agT)
    try { ag = await (await fetch(`${base}/agentic`, { cache: 'no-store' })).json() } catch (_e) { /* sunucu yoksa eldeki kalır */ }
    badge()
    if (open) { sig = ''; onUpdate({ peers }) }
    agT = setTimeout(loadAg, open ? 15000 : 60000)
  }
  // Çipe basınca istek o Pofy'ye gider (çalışıyorsa sırada bekler, tur bitince okunur).
  const sendTo = (p, text) => {
    const a = { sid: p.sid, id: p.ch, d: 'other', pick: text }
    if (!p.ch) return false
    if (inApp()) native({ answer: a }); else post('/answer', a).catch(() => {})
    return true
  }
  // Hazır istekler: projede sık yazdığın istekler (ajan katmanı btns), hedef o projenin boştaki Pofy'si (yoksa çalışan: sırada bekler).
  const chipTarget = root => {
    const ps = peers.filter(p => p.ch && projRoot(p.root) === root && !String(p.sid).startsWith('antigravity-'))
    return ps.find(p => p.k === 'idle') || ps.find(p => !waiting(p.k)) || null
  }
  const readyBox = () => {
    const groups = Object.entries(ag?.btns || {}).map(([root, list]) => [root, list, chipTarget(root)]).filter(g => g[1].length && g[2])
    if (!groups.length) return null
    const w = mk('div', 'rd-today')
    w.append(mk('div', 'day-label', t('Hazır istekler')))
    for (const [root, list, p] of groups) {
      const r = mk('div', 'rd-studio')
      const tl = mk('div', 'rd-studio-t', p.project || base1(root))
      tl.append(mk('small', '', `${window.pofyName?.(p.sid) || 'Pofy'} · ${p.k === 'idle' ? t('boşta') : t('çalışıyor, sırayla alır')}`))
      const chips = mk('div', 'rd-chips')
      chips.style.padding = '4px 0 0'
      for (const b of list.slice(0, 3)) {
        const sent = Date.now() - (sentChip.get(b.k) || 0) < 8000
        const c = mk('button', `rd-chip${sent ? ' sent' : ''}`)
        c.type = 'button'
        c.title = t('Sık yazdığın istek ({n} kez). Basınca bu Pofy’ye gider.', { n: b.n })
        const x = mk('i', '', '×')
        x.title = t('Bu öneriyi bir daha gösterme')
        c.append(mk('span', '', sent ? `✓ ${t('Gönderildi')}` : `↻ ${b.t}`), x)
        c.addEventListener('click', e => {
          e.stopPropagation()
          if (e.target === x) { ag.btns[root] = list.filter(q => q.k !== b.k); agPost(b.k, 'skip'); sig = ''; draw(); return }
          if (sendTo(p, b.t)) { sentChip.set(b.k, Date.now()); agPost(b.k, 'use'); sig = ''; draw(); setTimeout(() => { sig = ''; draw() }, 8100) }
        })
        chips.append(c)
      }
      r.append(tl, chips)
      w.append(r)
    }
    return w
  }
  const pofyRow = (p, now) => {
    const wrap = mk('div', 'rd-wrap')
    const r = mk('button', `rd-pofy${waiting(p.k) ? ' wait' : ''}`)
    r.type = 'button'
    r.title = t('Oturumuna git')
    // Satırın başı işin adı ("Notion güncellik kontrolü"); hangi Pofy ve proje yanında küçük ("Pofy 18 · Pofy" satır başında
    // tekrar ediyor, asıl bilgi soluk üçüncü satırda kalıyordu). İş adı yoksa eskisi gibi Pofy'nin adı.
    const name = window.pofyName?.(p.sid) || 'Pofy'
    const where = p.project || String(p.root || '').split('/').filter(Boolean).pop()
    const j = job(p.ask, p.sid)
    const title = mk('div', 'rd-t', j || name)
    const meta = [j ? name : '', where].filter(Boolean).join(' · ')
    if (meta) title.append(mk('small', '', meta))
    const st = mk('div', 'rd-st')
    const verb = t(VERB[p.k] || 'Çalışıyor')
    st.append(mk('b', '', p.ag > 0 && !waiting(p.k) ? `${verb} · ${tn('{n} alt ajan', p.ag)}` : verb), mk('span', '', dur(now - (p.ws || p.since || now))))
    r.append(mk('i', 'rd-dot'), title, st)
    // Son satır (16 Kas 2026, OpenBot'un ajan satırlarından): görev listesi varsa "3/7 · süren adım", yoksa son hamlesi
    // ("Bash · npm test"). Bekleyende kartın sorusu zaten kartta; burada yalnız durum ve süre.
    const pl = Array.isArray(p.pl) && p.pl.length ? p.pl : null
    const cur = pl && (pl.find(x => x[1] === 1) || pl.find(x => x[1] === 0))
    const line = waiting(p.k) ? '' : pl ? `${pl.filter(x => x[1] === 2).length}/${pl.length} · ${cur ? cur[0] : t('Bütün adımlar bitti')}` : (p.step || p.lbl || '')
    if (line && !(p.fw || []).some(f => base1(f) === line)) r.append(mk('div', 'rd-d', line)) // dosya adı zaten ✎ satırında
    // Trafik: düzenlediği dosyalar; başka bir Pofy aynı dosyayı şu an düzenliyorsa uyarı (eklentinin clash alanı).
    const fw = (p.fw || []).slice(0, 3).map(base1)
    if (fw.length) r.append(mk('div', 'rd-files', `✎ ${fw.join(', ')}${(p.fw || []).length > 3 ? ` +${p.fw.length - 3}` : ''}`))
    for (const c of (p.clash || []).slice(0, 2)) r.append(mk('div', 'rd-clash', t('⚠ {name} ile aynı dosyada: {file} · Pofy’ler eşgüdümde', { name: window.pofyName?.(c.sid) || 'Pofy', file: base1(c.f) })))
    r.addEventListener('click', e => {
      e.stopPropagation()
      setOpen(false)
      if (!window.pofyReplay?.(p.sid) && p.link) openSession(p.link)
    })
    wrap.append(r)
    return wrap
  }
  // Son bitenler (16 Kas 2026): son 30 dakikada sorunsuz biten işler, "Bitti" ve ne yaptığının ilk satırıyla. Yarım kalanlar
  // (done.ok false) burada değil, aşağıda "Yarım kalanlar"da Sürdür düğmesiyle (her şey tek yerde). Dokununca son turun ekranı.
  const DONE_MS = 30 * 60000
  const finished = now => peers.filter(p => p.k === 'idle' && p.done && p.done.ok !== false && now - (p.done.at || 0) < DONE_MS)
    .sort((a, b) => b.done.at - a.done.at).slice(0, 5)
  const doneBox = now => {
    const rows = finished(now)
    if (!rows.length) return null
    const w = mk('div', 'rd-today rd-crew')
    w.append(mk('div', 'day-label', t('Son bitenler')))
    for (const p of rows) {
      const r = mk('button', 'rd-pofy done')
      r.type = 'button'
      r.title = t('Dokun: son turun ekranı')
      const name = window.pofyName?.(p.sid) || 'Pofy'
      const where = p.project || base1(projRoot(p.root))
      const j = job(p.ask, p.sid)
      const title = mk('div', 'rd-t', j || name)
      const meta = [j ? name : '', where].filter(Boolean).join(' · ')
      if (meta) title.append(mk('small', '', meta))
      const st = mk('div', 'rd-st')
      st.append(mk('b', '', t('Bitti')), mk('span', '', now - p.done.at < 60000 ? t('az önce') : t('{t} önce', { t: dur(now - p.done.at) })))
      r.append(mk('i', 'rd-dot'), title, st)
      const txt = String(p.done.text || '').replace(/\s+/g, ' ').trim()
      if (txt) r.append(mk('div', 'rd-d', txt))
      r.addEventListener('click', e => { e.stopPropagation(); setOpen(false); if (!window.pofyReplay?.(p.sid) && p.link) openSession(p.link) })
      w.append(r)
    }
    return w
  }
  // Kanıtlar (aqua_proof): iş bitince çekilen önizleme görüntüleri; dokununca tam boy açılır (telefon karesi; masaüstünde masaüstü karesi).
  const proofBox = now => {
    const list = ag?.proofs || []
    if (!list.length) return null
    const w = mk('div', 'rd-today')
    w.append(mk('div', 'day-label', t('Kanıtlar')))
    const row = mk('div', 'rd-proofs')
    const desk = !matchMedia('(pointer: coarse)').matches
    for (const r of list.slice(0, 8)) {
      const b = mk('button', 'rd-proof')
      b.type = 'button'
      const img = mk('img')
      img.loading = 'lazy'
      img.alt = t('{proj} önizlemesi, iş bitince', { proj: r.proj })
      img.src = `${base}/proof?id=${encodeURIComponent(r.m)}`
      b.append(img, mk('b', '', job(r.ask, r.sid) || r.proj), mk('small', '', `${window.pofyName?.(r.sid) || 'Pofy'} · ${r.proj} · ${dur(now - r.at)}`))
      b.title = t('İş bitince önizleme (:{port}) böyle görünüyordu. Dokun: tam boy.', { port: r.port })
      b.addEventListener('click', e => { e.stopPropagation(); window.open(`${base}/proof?id=${encodeURIComponent(desk && r.d ? r.d : r.m)}`, '_blank', 'noopener') })
      row.append(b)
    }
    w.append(row)
    return w
  }
  // PR'lar (aqua_pr): açık PR'ların inceleme / CI / yeni yorum durumu; "Pofy'ye ilet" yorumları projenin Pofy'sine verir.
  const REVIEW = { APPROVED: ['ok', 'Onaylandı'], CHANGES_REQUESTED: ['bad', 'Değişiklik istendi'], REVIEW_REQUIRED: ['', 'İnceleme bekliyor'] }
  const CI = { ok: ['ok', 'CI ✓'], fail: ['bad', 'CI kaldı'], run: ['', 'CI sürüyor'] }
  const prBox = () => {
    const list = ag?.prs || []
    if (!list.length) return null
    const w = mk('div', 'rd-today')
    w.append(mk('div', 'day-label', t('PR’lar')))
    for (const p of list.slice(0, 5)) {
      const r = mk('div', 'rd-pr')
      const tl = mk('div', 'rd-pr-t', `#${p.n} ${p.title}`)
      tl.append(mk('small', '', `${p.proj} · ${p.branch}${p.draft ? ` · ${t('taslak')}` : ''}`))
      const st = mk('div', 'rd-pr-s')
      const rv = REVIEW[p.review]
      if (rv) st.append(mk('span', rv[0], t(rv[1])))
      const ci = CI[p.ci]
      if (ci) st.append(mk('span', ci[0], t(ci[1])))
      if (p.new?.length) st.append(mk('span', 'new', tn('{n} yeni yorum', p.new.length)))
      else if (p.comments) st.append(mk('span', '', tn('{n} yorum', p.comments)))
      if (p.relayed) st.append(mk('span', '', t('Pofy’ye iletildi')))
      const bs = mk('div', 'rd-pr-b')
      if (p.new?.length || p.ci === 'fail') {
        const go = mk('button', 'rd-no', t('Pofy’ye ilet'))
        go.type = 'button'
        go.title = t('Yorumları ve kalan CI’ı bu projenin Pofy’sine ver; düzeltip aynı dala push eder')
        go.addEventListener('click', async e => {
          e.stopPropagation(); go.disabled = true
          let ok = false
          try { ok = (await post('/oneriler', { id: `pr:${p.key}:${p.last || p.ci}`, act: 'once' })).ok } catch (_e) { /* sunucu yok */ }
          go.textContent = ok ? `✓ ${t('Gönderildi')}` : t('Olmadı'); if (!ok) go.disabled = false
          setTimeout(loadAg, 1500)
        })
        bs.append(go)
      }
      const open = mk('button', 'rd-no', t('Aç'))
      open.type = 'button'
      open.title = p.url
      open.addEventListener('click', e => { e.stopPropagation(); window.open(p.url, '_blank', 'noopener') })
      bs.append(open)
      r.append(tl, st, bs)
      w.append(r)
    }
    return w
  }
  const learned = now => {
    const w = mk('div', 'rd-today')
    const rows = []
    for (const c of ag?.chains || []) rows.push([c.k.startsWith('after:') ? t('{proj}: iş bitince commit', c) : t('{proj}: “{a}” → “{b}”', c), c.k])
    if (ag?.route?.on) rows.push([t('Claude limitinde %{left} kalınca yeni Pofy Codex’te', { left: 100 - ag.route.at }), 'route'])
    if (ag?.summary) rows.push([t('Akşam ve sabah özeti telefonda'), 'summary'])
    if (ag?.auto?.proof) rows.push([t('İş bitince önizlemenin ekran görüntüsü (kanıt)'), 'proof'])
    if (ag?.auto?.pr) rows.push([t('PR’a yorum ya da kalan CI gelince Pofy’ye iletilir'), 'pr'])
    if (ag?.auto?.propen) rows.push([t('Gönderilmiş PR’sız dala PR açılır'), 'propen'])
    if (ag?.auto?.handoff) rows.push([t('Plan kipinde biten plan Codex’te uygulanır'), 'handoff'])
    if (ag?.auto?.review) rows.push([t('İş bitince değişiklik hata ve güvenlik için denetlenir'), 'review'])
    if (!rows.length && !(ag?.fired || []).length) return null
    w.append(mk('div', 'day-label', t('Öğrendiklerim')))
    for (const [txt, k] of rows) {
      const r = mk('div', 'rd-learn')
      r.append(mk('span', '', txt))
      const off = mk('button', 'rd-no', t('Kapat'))
      off.type = 'button'
      off.addEventListener('click', e => { e.stopPropagation(); agPost(k, 'off').then(loadAg) })
      r.append(off)
      w.append(r)
    }
    const firedLine = f => {
      const name = window.pofyName?.(f.sid) || 'Pofy', ago = dur(now - f.at)
      if (f.kind === 'pr') return t('↳ PR #{n} ({proj}) {name}’ye iletildi · {ago}', { n: f.n, proj: f.proj, name: f.sid ? name : t('yeni Pofy'), ago })
      if (f.kind === 'propen') return t('↳ {repo} · {branch} için PR açıldı · {ago}', { repo: f.repo, branch: f.branch, ago })
      if (f.kind === 'worktree') return t('↳ {name} ayrı klasöre geçti ({proj} · {branch}) · {ago}', { name, proj: f.proj, branch: f.branch, ago })
      if (f.kind === 'handoff') return t('↳ {name}’nin planı ({proj}) Codex’e devredildi · {ago}', { name, proj: f.proj, ago })
      return t('↳ {name}: “{a}” bitti, “{b}” gönderildi · {ago}', { name, a: f.a, b: f.b, ago })
    }
    for (const f of (ag?.fired || []).slice(-3).reverse()) w.append(mk('div', 'rd-learn', firedLine(f)))
    const rt = ag?.route?.routed
    if (rt && now - rt.at < 6 * 3600000) w.append(mk('div', 'rd-learn', t('↳ Yeni Pofy Codex’te açıldı (Claude limitinde %{left} kalmıştı) · {ago}', { left: Math.round(rt.left ?? 0), ago: dur(now - rt.at) })))
    return w
  }
  const studioBox = () => {
    const list = ag?.studio || []
    if (!list.length) return null
    const w = mk('div', 'rd-today')
    w.append(mk('div', 'day-label', t('Stüdyo')))
    for (const s of list.slice(0, 4)) {
      const r = mk('div', 'rd-studio')
      const tl = mk('div', 'rd-studio-t', s.name)
      tl.append(mk('small', '', s.client))
      const steps = mk('div', 'rd-steps')
      for (const x of s.stages) steps.append(mk('span', x.ok ? 'ok' : s.next?.k === x.k ? 'next' : '', t(x.t)))
      r.append(tl, steps)
      w.append(r)
    }
    return w
  }
  // Yarım kalanlar: boştaki Pofy'lerden işi hatayla / yarıda biten ya da commit edilmemiş değişikliği olanlar. Tek dokunuşla
  // o Pofy'ye "sürdür" ya da "commit et" gider (sabah bildirimi kartı buraya açar).
  const CONTINUE = 'Kaldığın yerden devam et ve işi bitir. Takıldığın bir şey varsa önce onu kısaca söyle.'
  const COMMIT = '[Pofyland › Commit et] Bu oturumda senin yaptığın değişiklikleri commit et. Yalnızca kendi değiştirdiğin dosyalar (aynı depoda başka oturumlar da çalışıyor olabilir: git status’a bak, başkasının dosyasına dokunma), anlamlı bir Türkçe commit mesajı, push etme. Tek cümlelik rapor ver.'
  const leftBox = () => {
    const seen = new Set()
    const rows = peers.filter(p => p.k === 'idle' && p.ch && !String(p.sid).startsWith('antigravity-')).filter(p => {
      const half = p.done && p.done.ok === false, dirty = (p.gt?.d || 0) > 0 && !seen.has(projRoot(p.root))
      if (dirty && !half) seen.add(projRoot(p.root)) // aynı depoda tek "commit et" yeter
      return half || dirty
    }).slice(0, 4)
    if (!rows.length) return null
    const w = mk('div', 'rd-today')
    w.append(mk('div', 'day-label', t('Yarım kalanlar')))
    for (const p of rows) {
      const half = p.done && p.done.ok === false
      const r = mk('div', 'rd-learn')
      const where = p.project || base1(projRoot(p.root))
      r.append(mk('span', '', `${window.pofyName?.(p.sid) || 'Pofy'} · ${where}`))
      r.append(mk('small', '', half ? t('Yarım kaldı: {job}', { job: job(p.ask, p.sid).slice(0, 80) }) : tn('{n} dosya commit edilmemiş', p.gt.d)))
      const go = mk('button', 'rd-no', half ? t('Sürdür') : t('Commit et'))
      go.type = 'button'
      go.addEventListener('click', e => { e.stopPropagation(); if (sendTo(p, half ? CONTINUE : COMMIT)) { go.textContent = `✓ ${t('Gönderildi')}`; go.disabled = true } })
      r.append(go)
      w.append(r)
    }
    return w
  }
  const draw = () => {
    const sel = getSelection()
    if (sel && !sel.isCollapsed && body.contains(sel.anchorNode)) return // metin seçiliyken yeniden kurulmaz
    const sc = body.closest('.sh-body') || body // kaydıran kabuğun gövdesi
    const y = sc.scrollTop, now = Date.now(), act = active()
    body.replaceChildren(slot)
    const on = window.pofyOneriler?.mount() // Öneriler kartı (oneriler.js): bütün öneriler tek biçimde, en üstteki yuvada
    if (on) { if (on.parentNode !== slot) slot.replaceChildren(on) } else slot.replaceChildren()
    const crew = mk('div', 'rd-today rd-crew')
    crew.append(mk('div', 'day-label', t('Çalışan Pofy\'ler')))
    if (act.length) for (const p of act) crew.append(pofyRow(p, now))
    else crew.append(mk('p', 'rd-lead', t('Şu an çalışan Pofy yok')))
    body.append(crew)
    const fb = doneBox(now)
    if (fb) body.append(fb)
    const rb = readyBox()
    if (rb) body.append(rb)
    const lb = leftBox()
    if (lb) body.append(lb)
    const pb = prBox()
    if (pb) body.append(pb)
    const kb = proofBox(now)
    if (kb) body.append(kb)
    const lr = learned(now)
    if (lr) body.append(lr)
    const sb = studioBox()
    if (sb) body.append(sb)
    const w = mk('div', 'rd-today'), { away, done } = window.pofyToday?.(() => setOpen(false)) || {}
    if (away) { w.append(away); window.pofyAwayRecap?.viewed(); badge() }
    if (done) w.append(done)
    if (!w.firstChild) w.append(mk('p', 'rd-lead', t('Bugün henüz biten iş yok')))
    body.append(w)
    sc.scrollTop = y
  }
  const onUpdate = u => {
    peers = (Array.isArray(u?.peers) ? u.peers : []).filter(p => p && p.sid)
    badge()
    if (!open) return
    // Yalnızca görünen şey değişince (ya da dakika dönünce, süre için) yeniden çizilir.
    const s = JSON.stringify([active().map(p => [p.sid, p.k, p.ag, p.ask?.slice(0, 120), p.ws || p.since, p.fw, p.clash, p.pl, p.step || p.lbl]), peers.filter(p => p.k === 'idle').map(p => [p.sid, p.done?.ok, p.done?.at, p.gt?.d]), Math.floor(Date.now() / 60000)])
    if (s !== sig) { sig = s; draw() }
  }
  const hook = () => {
    const orig = window.pofyUpdate
    if (typeof orig !== 'function') return false
    window.pofyUpdate = u => { orig(u); try { onUpdate(u) } catch (_e) { /* kart çizilemezse Pofyland etkilenmesin */ } }
    return true
  }
  if (!hook()) addEventListener('load', hook, { once: true })
  addEventListener('pofy-today', () => { badge(); if (open) draw() })
  addEventListener('pofy-titles', () => { sig = ''; if (open) draw() })

  // Açık / kapalı kabuktan gelir: Olanlar sekmesi görününce çizilir, öneriler sık sorulur.
  const setOpen = on => { if (on) S?.open('bugun', 'olanlar'); else if (S?.isOn('bugun')) S.close() }
  if (S) {
    S.define('bugun', { title: t('Bugün') })
    S.addTab('bugun', { k: 'olanlar', label: t('Olanlar'), el: body, order: 1 })
    S.on(() => {
      const on = S.isOn('bugun', 'olanlar')
      if (on === open) return
      open = on
      if (on) { if (window.pofyUx) window.pofyUx('today'); sig = ''; draw(); loadAg() }
    })
  }
  btn.addEventListener('click', e => { e.stopPropagation(); S?.toggle('bugun', 'olanlar') })
  // Fare düğmenin üstündeyken tıklama pencereyi sürüklemesin (PofyBar.swift AquaWebView.hot).
  btn.addEventListener('pointerenter', () => native({ hot: true }))
  btn.addEventListener('pointerleave', () => native({ hot: false }))
  btn.addEventListener('dblclick', e => e.stopPropagation())
  const tank = document.getElementById('tank') || document.body
  tank.append(btn)
  setTimeout(loadAg, 2500) // öneri noktası için; kart kapalıyken dakikada bir
  // Telefondaki akşam / sabah bildirimi kartı açar (/#bugun).
  if (location.hash === '#bugun') setTimeout(() => setOpen(true), 1200)
})()
