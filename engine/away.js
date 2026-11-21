// "Ben yokken" özeti (yol haritası C4): Pofyland (Mac'te pencere, telefonda sayfa) uzun süre görünmediyse dönüşte tek ekran,
// yalnızca büyük olayda (big: en az 3 karar seni bekliyor ya da en az 2 iş sorunla bitti). Bitenler tek başına açmaz: her
// açılışta pencereyle karşılanmak istenmiyor (2026-10-28), biten iş denizde zaten görünür. İçeriği:
// seni bekleyen kararlar (önem sırasıyla: izin, plan, soru, yanıt; aynı türde en uzun bekleyen önce), sorun çıkanlar
// (hatayla biten, yarım kalan, testi kırık) ve bitenler. Her satır o Pofy'nin kartını açar: bekleyenin kararı öne gelir,
// biten / sorunlu Pofy'nin kartı son turun ekranıyla (Pofy'nin ekranı: hamleler, gerekçeler, son pencere) açılır
// (pofyReplay); Pofy artık denizde yoksa oturumun bağlantısı açılır. Veri sayfanın zaten aldığı durumdan (pofyUpdate:
// peers, done = biten işlerin geçmişi); sunucuya ek uç yok. Son görülme bu cihazda (localStorage) tutulur: her cihaz kendi
// yokluğunu sayar. Görünmezlik: sekme gizli (visibilitychange) ya da Mac penceresi kapalı / altta (pofyPause).
// /demo#away ve #away: son 3 saati özetler (görünümü denemek için). Pofyland'in kendi koduna yalnızca iki kancayla bağlı
// (pofyReplay, pofyName); düğmesini, kartını ve CSS'ini kendisi ekler.
// Özet kapanınca kaybolmaz: günün kartında (day.js, "Son bitenler"in üstünde) "Sen yokken" kutusu olarak kalır (pofyAwayRecap).
// Pencere açılmayan küçük dönüşler de oraya yazılır (açılışta pencere yok, özet yine elde); kapsülde küçük nokta, kart
// açılınca söner. Kutu yokluk aralığını (from–to) tutar: bekleyenler canlı (o arada beklemeye başlayıp hâlâ bekleyen),
// biten / sorunlu o aralıkta bitenler. × ile gizlenir, sonraki dönüş yenisini yazar, 12 saat sonra kendiliğinden düşer.
;(() => {
  const AWAY_MS = 20 * 60_000 // bu kadar görünmeyince dönüşte özet çıkar
  const SEEN_KEY = 'pofyAwaySeen'
  const RECAP_KEY = 'pofyAwayRecap', RECAP_MS = 12 * 3600_000 // günün kartındaki "Sen yokken" kutusu bu kadar kalır
  const t = window.pofyT, tn = window.pofyTn
  const native = msg => window.webkit?.messageHandlers?.pofy?.postMessage(msg)
  const inApp = () => !!window.webkit?.messageHandlers?.pofy
  const base = location.protocol === 'file:' ? 'http://127.0.0.1:7433' : ''
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
  const openSession = link => {
    if (inApp()) native({ open: link })
    else fetch(base + '/open', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pofy': '1' }, body: JSON.stringify({ link }) }).catch(() => {})
  }
  const dur = ms => {
    const m = Math.max(1, Math.round(ms / 60000))
    if (m < 60) return t('{m} dk', { m })
    const h = Math.floor(m / 60), r = m % 60
    return h < 24 ? (r ? t('{h} sa {r} dk', { h, r }) : t('{h} sa', { h })) : t('{d} gün', { d: Math.round(h / 24) })
  }
  const clean = t => (t || '').replace(/<(system-reminder|task-notification|local-command-stdout|local-command-stderr|command-name|command-message|command-args)>[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, '').replace(/^\[Yol haritası [A-Z]\d{1,2}\]\s*/, '').replace(/\s+/g, ' ').trim()
  const clip = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t)
  // İş adı (job-title.ts): varsa ham istek yerine.
  const jobOf = p => (window.pofyJob && window.pofyJob(p.ask, p.sid)) || ''
  const agentOf = p => (p.agent === 'codex' || p.sid?.startsWith('codex-') ? 'codex' : p.agent === 'antigravity' || p.sid?.startsWith('antigravity-') ? 'antigravity'
    : p.agent === 'mail' || p.sid?.startsWith('mail-') ? 'mail' : 'claude')
  const nameOf = sid => { try { return window.pofyName?.(sid) || 'Pofy' } catch (_e) { return 'Pofy' } }

  // İzin satırı düz dille: ham komut ya da araç adı yazılmaz, ne yapmak istediği ve (varsa) dosyanın adı.
  const permText = (tool, what) => {
    const file = (what || '').split('/').pop()
    return /^Bash$/.test(tool) ? t('Bir komut çalıştırmak istiyor') : /^(Edit|Write|MultiEdit|NotebookEdit)$/.test(tool) ? (file ? t('{file} dosyasını düzenlemek istiyor', { file }) : t('Bir dosyayı düzenlemek istiyor'))
      : /^Web(Fetch|Search)$/.test(tool) ? t('Web’e bakmak istiyor') : /^mcp__/.test(tool) ? t('Bağlı bir uygulamayı kullanmak istiyor') : t('İzin istiyor')
  }
  // Bekleyişin türü ve önemi (küçük = önce). İzin işi durdurur, plan bütün turu belirler, soru ve yanıt sonra.
  const waitKind = p => {
    const d = p.pend
    if (agentOf(p) === 'mail') return [3, '✉', 'Ulak', t('Yanıt taslağı hazır')]
    if (!d) return p.k === 'perm' ? [0, '✋', t('İzin'), permText(p.tool || '', '')] : [2, '❓', t('Soru'), jobOf(p) || p.ask || t('Yanıt bekliyor')]
    if (d.plan) return [1, '🗺️', t('Plan onayı'), d.q || t('Planı onaylamanı bekliyor')]
    if (d.reply) return [3, '💬', t('Yanıt'), d.q || t('Yanıtını bekliyor')]
    if (d.qs?.length || d.opts?.length || d.q) return [2, '❓', t('Soru'), d.q || d.qs?.[0]?.q || d.what || t('Bir şey soruyor')]
    // İzinde hangi iş için istediği (oturumun son isteği) de yazılır: "Bir komut çalıştırmak istiyor · arayüzü toparla".
    return [0, '✋', t('İzin'), [permText(d.tool || '', d.what), jobOf(p) || clip(clean(p.ask), 70)].filter(Boolean).join(' · ')]
  }
  const PROBLEM = { oops: 'Hatayla bitti', droop: 'Yarım kaldı' }

  // Özet: from'dan bu yana (to verilirse to'ya dek) bitenler / sorun çıkanlar (oturum başına tek satır, son turu belirler) ve
  // şu an bekleyenler (to verilirse o ana dek beklemeye başlamış olanlar). Bekleyen Pofy'nin biten işleri onun satırında
  // sayılır (iki kez görünmez).
  function summary(u, from, to) {
    const peers = u.peers || [], live = new Map(peers.map(p => [p.sid, p]))
    const waiting = peers.filter(p => p.k === 'ask' || p.k === 'perm').map(p => {
      const [rank, ic, kind, what] = waitKind(p)
      return { p, rank, ic, kind, what: clean(what), since: p.since || u.now }
    }).filter(w => !to || w.since <= to).sort((a, b) => a.rank - b.rank || a.since - b.since)
    const waitSids = new Set(waiting.map(w => w.p.sid))
    const by = new Map()
    for (const d of u.done || []) {
      if (!d || !(d.end > from) || (to && d.end > to) || !d.sid) continue
      const g = by.get(d.sid) || { sid: d.sid, items: [] }
      g.items.push(d); by.set(d.sid, g)
    }
    const done = [], problems = []
    for (const g of by.values()) {
      g.items.sort((a, b) => b.end - a.end)
      const d = g.items[0], tags = d.tags || []
      const row = { d, n: g.items.length, live: live.get(g.sid), ms: g.items.reduce((a, x) => a + (x.start && x.end > x.start ? x.end - x.start : 0), 0) }
      if (waitSids.has(g.sid)) { const w = waiting.find(x => x.p.sid === g.sid); w.doneN = g.items.length; continue }
      if (PROBLEM[d.result] || tags.includes('tfail')) problems.push({ ...row, why: PROBLEM[d.result] ? t(PROBLEM[d.result]) : t('Testler kırık') })
      else done.push(row)
    }
    done.sort((a, b) => b.d.end - a.d.end); problems.sort((a, b) => b.d.end - a.d.end)
    return { waiting, problems, done, turns: [...by.values()].reduce((a, g) => a + g.items.length, 0) }
  }
  window.pofyAwaySummary = summary // deneme için (konsoldan)
  // Özet kendiliğinden yalnızca büyük olayda açılır: birikmiş kararlar ya da birden çok sorun.
  const big = s => s.waiting.length >= 3 || s.problems.length >= 2
  window.pofyAwayBig = big
  const any = s => s.waiting.length || s.problems.length || s.done.length
  // Başlık cümlesi: "4 iş bitti, 2 sorun ve 3 karar seni bekliyor" (pencere ve günün kartındaki kutu aynısını yazar).
  const headline = s => {
    const bits = [s.done.length && tn('{n} iş bitti', s.done.length), s.problems.length && tn('{n} sorun', s.problems.length), s.waiting.length && tn('{n} karar seni bekliyor', s.waiting.length)].filter(Boolean)
    return bits.length ? bits.join(', ').replace(/, ([^,]*)$/, t(' ve $1')) : t('Sen yokken bir şey olmadı')
  }

  const css = mk('style')
  css.textContent = `
  #awayp { position: absolute; inset: 0; z-index: 99; display: grid; place-items: center; padding: 16px; box-sizing: border-box; background: #0d1a1db3; animation: aw-fade .2s var(--ease); }
  #awayp[hidden] { display: none; }
  .aw-card { box-sizing: border-box; width: min(400px, 100%); max-height: min(86vh, 640px); display: flex; flex-direction: column; border-radius: 14px; background: #111b1e;
    box-shadow: 0 0 0 1px #75adb66b, 0 18px 44px #00000080; color: var(--ink); animation: aw-pop .22s var(--ease); }
  .aw-head { padding: 14px 16px 10px; }
  .aw-eye { font-size: 10.5px; font-weight: 500; color: var(--eyebrow); font-variant-numeric: tabular-nums; }
  .aw-title { margin-top: 3px; font-size: 15px; font-weight: 600; letter-spacing: -.02em; line-height: 1.3; }
  .aw-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgb(159 221 230 / .3) transparent; padding: 0 10px 6px; }
  .aw-h { display: flex; align-items: baseline; gap: 6px; margin: 8px 6px 5px; font-size: 11px; font-weight: 500; color: var(--ink-body); }
  .aw-h b { font-weight: 500; font-variant-numeric: tabular-nums; color: var(--ink); }
  .aw-h.wait b { color: #ffd66b; }
  .aw-row { appearance: none; display: grid; grid-template-columns: 28px 1fr auto; align-items: center; gap: 9px; width: 100%; box-sizing: border-box; margin: 0 0 4px;
    padding: 8px 10px 8px 8px; border: 0; border-radius: 12px; font: inherit; text-align: left; color: var(--ink); background: #f4fbfc0a; box-shadow: inset 0 0 0 1px #75adb62e; cursor: pointer;
    transition: background .15s; }
  .aw-row:hover { background: #f4fbfc12; }
  .aw-row:active { background: #ffffff14; }
  .aw-row:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .aw-row.wait { background: #ffd66b12; box-shadow: inset 0 0 0 1px #ffd66b33; }
  .aw-ic { position: relative; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; font-size: 13px; background: #9fdde61a; }
  .aw-ic img { width: 18px; height: 18px; border-radius: 28%; }
  .aw-ic i { position: absolute; right: -3px; bottom: -3px; min-width: 14px; height: 14px; border-radius: 999px; display: grid; place-items: center; font: 700 9px/1 -apple-system, system-ui, sans-serif;
    font-style: normal; color: #111b1e; background: #9fdde6; box-shadow: 0 0 0 2px #111b1e; }
  .aw-row.bad .aw-ic i { background: #ff8a80; }
  .aw-row.wait .aw-ic { background: #ffd66b1f; }
  .aw-tx { min-width: 0; }
  .aw-what { font-size: 12px; font-weight: 500; line-height: 1.35; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
  .aw-meta { margin-top: 2px; font-size: 10.5px; color: var(--ink-body); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
  .aw-meta em { font-style: normal; color: #ffd66b; }
  .aw-meta .bad { color: #ff8a80; }
  .aw-meta .ok { color: var(--eyebrow); }
  .aw-go { font-size: 10.5px; font-weight: 500; color: var(--ink-body); white-space: nowrap; }
  .aw-row.wait .aw-go { color: #ffd66b; }
  .aw-more { appearance: none; display: block; margin: 0 auto 4px; padding: 5px 10px; border: 0; border-radius: 999px; font: inherit; font-size: 11px; color: var(--ink-body); background: none; cursor: pointer; }
  .aw-more:hover { background: #ffffff0d; }
  .aw-more:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .aw-foot { display: flex; gap: 8px; justify-content: flex-end; padding: 10px 14px 14px; }
  .aw-btn { appearance: none; min-height: 34px; padding: 0 16px; border: 0; border-radius: 999px; font: inherit; font-size: 12px; font-weight: 500; cursor: pointer;
    color: var(--ink-body); background: #f4fbfc0f; box-shadow: inset 0 0 0 1px #9fdde62e; }
  .aw-btn.primary { color: #111b1e; font-weight: 600; background: #9fdde6; box-shadow: none; }
  .aw-btn:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  body.strip #awayp { display: none; }
  @media (pointer: coarse) {
    #awayp { align-items: end; padding: 0; }
    .aw-card { width: 100%; max-height: 88vh; border-radius: 18px 18px 0 0; padding-bottom: env(safe-area-inset-bottom); }
    .aw-title { font-size: 17px; }
    .aw-what { font-size: 13px; }
    .aw-row { min-height: 52px; }
    .aw-btn { min-height: 44px; font-size: 14px; flex: 1; }
  }
  /* Günün kartındaki "Sen yokken" kutusu (pofyAwayRecap): bekleyen varsa sarı, yoksa teal cam; tamamına dokununca özet açılır. */
  :is(#day, .rd-today) .aw-rc .day-label-row { align-items: center; }
  :is(#day, .rd-today) .aw-rc-x { appearance: none; width: 18px; height: 18px; margin: 0 0 0 4px; padding: 0; border: 0; border-radius: 50%; font: inherit; font-size: 13px; line-height: 1; letter-spacing: 0;
    color: var(--ink-body); background: none; cursor: pointer; }
  :is(#day, .rd-today) .aw-rc-x:hover { color: var(--ink); background: #f4fbfc14; }
  :is(#day, .rd-today) .aw-rc-box { padding: 10px 11px 9px; border-radius: 12px; background: rgb(159 221 230 / .07); box-shadow: inset 0 0 0 1px rgb(159 221 230 / .2); cursor: pointer; transition: background .15s; }
  :is(#day, .rd-today) .aw-rc-box:hover { background: rgb(159 221 230 / .11); }
  :is(#day, .rd-today) .aw-rc.wait .aw-rc-box { background: #ffd66b12; box-shadow: inset 0 0 0 1px #ffd66b38; }
  :is(#day, .rd-today) .aw-rc.wait .aw-rc-box:hover { background: #ffd66b1c; }
  :is(#day, .rd-today) .aw-rc-t { font-size: 12px; font-weight: 500; line-height: 1.35; color: var(--ink); }
  :is(#day, .rd-today) .aw-rc-row { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 8px; }
  :is(#day, .rd-today) .aw-rc-c { display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 8px; border-radius: 999px; font-size: 10.5px; font-weight: 500; font-variant-numeric: tabular-nums;
    color: var(--eyebrow); background: #9fdde61a; }
  :is(#day, .rd-today) .aw-rc-c.wait { color: #ffd66b; background: #ffd66b1f; }
  :is(#day, .rd-today) .aw-rc-c.bad { color: #ff8a80; background: #ff8a801c; }
  :is(#day, .rd-today) .aw-rc-go { appearance: none; margin-left: auto; padding: 3px 6px; border: 0; border-radius: 7px; font: inherit; font-size: 10.5px; font-weight: 600; color: var(--eyebrow); background: none; cursor: pointer; white-space: nowrap; }
  :is(#day, .rd-today) .aw-rc.wait .aw-rc-go { color: #ffd66b; }
  :is(#day, .rd-today) .aw-rc-go:focus-visible, :is(#day, .rd-today) .aw-rc-x:focus-visible { outline: 2px solid var(--focus); outline-offset: 1px; }
  :is(#day, .rd-today) .day-item.yok { box-shadow: inset 2px 0 0 rgb(159 221 230 / .55); border-radius: 2px 9px 9px 2px; }
  .aw-dot { display: inline-block; margin-left: 5px; flex: none; width: 6px; height: 6px; border-radius: 50%; background: #9fdde6; box-shadow: 0 0 0 2px rgb(159 221 230 / .22); }
  @media (pointer: coarse) {
    :is(#day, .rd-today) .aw-rc-t { font-size: 13px; }
    :is(#day, .rd-today) .aw-rc-go { min-height: 32px; font-size: 12px; }
    :is(#day, .rd-today) .aw-rc-x { width: 30px; height: 30px; font-size: 16px; }
  }
  @keyframes aw-fade { from { opacity: 0; } }
  @keyframes aw-pop { from { opacity: 0; transform: translateY(8px) scale(.97); } }
  @media (prefers-reduced-motion: reduce) { #awayp, .aw-card { animation: none; } }
  `
  document.head.append(css)

  const panel = mk('div', 'ui')
  panel.id = 'awayp'
  panel.hidden = true
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.setAttribute('aria-labelledby', 'aw-title')
  const card = mk('div', 'aw-card')
  panel.append(card)

  let shown = null // { from, to?, more: Set<section> } açıkken
  let last = null
  // Günün kartındaki kutunun aralığı: { from, to, viewed } (viewed: kutu ya da pencere görüldü, kapsüldeki nokta söner).
  let recap = null
  try { const r = JSON.parse(localStorage.getItem(RECAP_KEY) || 'null'); if (r && r.from && r.to) recap = r } catch (_e) { recap = null }
  const saveRecap = r => { recap = r; try { if (r) localStorage.setItem(RECAP_KEY, JSON.stringify(r)); else localStorage.removeItem(RECAP_KEY) } catch (_e) { /* yalnızca bu oturum */ } }
  const recapNow = () => {
    if (!recap || !last || Date.now() - recap.to > RECAP_MS) return null
    const s = summary(last, recap.from, recap.to)
    return any(s) ? s : null
  }
  const close = () => {
    if (!shown) return
    shown = null; panel.hidden = true
    seen()
    if (recap && !recap.viewed) saveRecap({ ...recap, viewed: true })
  }
  // Satırın eylemi: bekleyenin kararı öne, ötekinin kartı son turun ekranıyla; denizde yoksa oturumun bağlantısı.
  const go = (sid, link) => {
    close()
    let ok = false
    try { ok = !!window.pofyReplay?.(sid) } catch (_e) { ok = false }
    if (!ok && link) openSession(link)
  }
  const draw = () => {
    if (!shown || !last) return
    const s = summary(last, shown.from, shown.to), now = last.now || Date.now()
    // Durum saniyede bir gelir: yalnızca satırlar (ya da dakika) değişince yeniden kurulur, odak ve kaydırma kaybolmasın.
    const sig = JSON.stringify([[...shown.more], Math.floor(now / 60000), s.waiting.map(w => [w.p.sid, w.rank, w.what, w.doneN]), s.problems.map(r => [r.d.id, r.n, !!r.live]), s.done.map(r => [r.d.id, r.n, !!r.live])])
    if (sig === shown.sig) return
    const firstDraw = !shown.sig, keep = card.querySelector('.aw-body')?.scrollTop ?? 0
    shown.sig = sig
    card.replaceChildren()
    const head = mk('div', 'aw-head')
    head.append(mk('div', 'aw-eye', t('Sen yokken · {d}', { d: dur((shown.to || now) - shown.from) })))
    const title = mk('div', 'aw-title', headline(s))
    title.id = 'aw-title'
    head.append(title)
    const body = mk('div', 'aw-body')
    const section = (key, label, cls, rows, max, fill) => {
      if (!rows.length) return
      const h = mk('div', `aw-h ${cls}`)
      h.append(mk('span', '', label), mk('b', '', String(rows.length)))
      body.append(h)
      const all = shown.more.has(key)
      for (const r of all ? rows : rows.slice(0, max)) body.append(fill(r))
      if (rows.length > max) {
        const m = mk('button', 'aw-more', all ? t('Daha az göster') : t('{n} tane daha', { n: rows.length - max }))
        m.type = 'button'
        m.onclick = e => { e.stopPropagation(); if (!shown.more.delete(key)) shown.more.add(key); draw() } // more imzada
        body.append(m)
      }
    }
    const row = (cls, icon, badge, what, meta, goText, onGo, title) => {
      const b = mk('button', `aw-row ${cls}`)
      b.type = 'button'
      const ic = mk('span', 'aw-ic')
      if (icon instanceof Node) ic.append(icon); else ic.textContent = icon
      if (badge) ic.append(mk('i', '', badge))
      const tx = mk('span', 'aw-tx')
      tx.append(mk('div', 'aw-what', what))
      const m = mk('div', 'aw-meta'); m.innerHTML = meta
      tx.append(m)
      b.append(ic, tx, mk('span', 'aw-go', goText))
      b.title = title
      b.onclick = e => { e.stopPropagation(); onGo() }
      return b
    }
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
    const who = (sid, project) => [project, nameOf(sid)].filter(Boolean).map(esc).join(' · ')
    const img = d => { const i = mk('img'); i.src = `agent-${agentOf(d)}.png`; i.alt = ''; return i }
    section('wait', t('Seni bekliyor'), 'wait', s.waiting, 4, w => row('wait', w.ic, '', clip(w.what, 140),
      `<em>${esc(w.kind)}</em> · ${who(w.p.sid, w.p.project)} · ${dur(now - w.since)}${w.doneN ? ` · ${tn('{n} iş bitirdi', w.doneN)}` : ''}`,
      t('Karar ver ›'), () => go(w.p.sid, w.p.link), t('{kind}: kartı öne getir', { kind: w.kind })))
    const turnRow = (r, cls, label) => {
      const d = r.d, ask = clip(clean(d.ask) || label, 140)
      const back = !!r.live
      const extra = [r.n > 1 ? tn('{n} tur', r.n) : '', r.ms ? t('{d} çalıştı', { d: dur(r.ms) }) : '', t('{d} önce', { d: dur(now - d.end) })].filter(Boolean).join(' · ')
      const tag = cls === 'bad' ? `<span class="bad">${esc(label)}</span> · ` : (d.tags || []).includes('push') ? `<span class="ok">${t('Gönderildi')}</span> · ` : (d.tags || []).includes('commit') ? `<span class="ok">${t('Kaydedildi')}</span> · ` : ''
      return row(cls, img(d), cls === 'bad' ? '!' : '✓', ask, `${tag}${who(d.sid, d.project)} · ${extra}`,
        back ? t('Ekranı ›') : d.link ? t('Oturum ↗') : '', () => go(d.sid, d.link),
        back ? t('Pofy\'nin kartını son turun ekranıyla aç') : d.link ? t('Oturumu aç (Pofy denizde değil)') : '')
    }
    section('bad', t('Sorun çıkanlar'), 'bad', s.problems, 3, r => turnRow(r, 'bad', r.why))
    section('done', t('Bitenler'), 'done', s.done, 5, r => turnRow(r, '', t('Bitti')))
    const foot = mk('div', 'aw-foot')
    const first = s.waiting[0]
    const later = mk('button', 'aw-btn', first ? t('Sonra') : t('Kapat'))
    later.type = 'button'
    later.onclick = e => { e.stopPropagation(); close() }
    foot.append(later)
    if (first) {
      const p = mk('button', 'aw-btn primary', s.waiting.length > 1 ? t('İlk karara geç') : t('Karara geç'))
      p.type = 'button'
      p.onclick = e => { e.stopPropagation(); go(first.p.sid, first.p.link) }
      foot.append(p)
    } else later.classList.add('primary')
    card.append(head, body, foot)
    body.scrollTop = keep
    if (firstDraw) (first ? foot.lastChild : later).focus({ preventScroll: true })
  }
  // again: günün kartındaki kutudan yeniden açılış (büyük olmasa da açılır, aralık o dönüşte sabit).
  const show = (from, to, again) => {
    if (!last) return
    const s = summary(last, from, to)
    if (!again && !force && !big(s)) return
    shown = { from, to, more: new Set(), sig: '' }
    panel.hidden = false
    draw()
  }
  panel.addEventListener('click', e => { if (e.target === panel) close() })
  addEventListener('keydown', e => { if (e.key === 'Escape' && shown) { e.preventDefault(); e.stopImmediatePropagation(); close() } }, true)
  panel.addEventListener('pointerenter', () => native({ hot: true }))
  panel.addEventListener('pointerleave', () => native({ hot: false }))
  panel.addEventListener('dblclick', e => e.stopPropagation())
  ;(document.getElementById('tank') || document.body).append(panel)

  // Yol haritası kartının Bugün olanlar sekmesi için (roadmap.js, day.js): kutunun imzası (değişince sekme yeniden çizilir), aralığı (o arada biten satırlar işaretlenir),
  // kutunun kendisi ve düğmedeki nokta. onOpen: özet açılmadan önce kartı kapatır (pencere modal).
  window.pofyAwayRecap = {
    sig: () => { const s = recapNow(); return s ? [recap.from, !!recap.viewed, s.waiting.length, s.problems.length, s.done.length, s.turns] : null },
    range: () => (recapNow() ? { from: recap.from, to: recap.to } : null),
    dot: () => !!(recapNow() && !recap.viewed),
    viewed: () => { if (recap && !recap.viewed && recapNow()) saveRecap({ ...recap, viewed: true }) },
    node: onOpen => {
      const s = recapNow()
      if (!s) return null
      const { from, to } = recap
      const w = mk('div', `aw-rc${s.waiting.length ? ' wait' : ''}`)
      const clock = ms => new Date(ms).toLocaleTimeString(window.pofyLocale?.(), { hour: '2-digit', minute: '2-digit' })
      const lab = mk('div', 'day-label day-label-row')
      lab.append(mk('span', '', t('Sen yokken · {d}', { d: dur(to - from) })))
      const right = mk('em', '', `${clock(from)}–${clock(to)}`)
      const x = mk('button', 'aw-rc-x', '×')
      x.type = 'button'
      x.title = t('Bu özeti gizle')
      x.setAttribute('aria-label', t('Bu özeti gizle'))
      x.onclick = e => { e.stopPropagation(); saveRecap(null); w.remove() }
      right.append(x)
      lab.append(right)
      const open = e => { e.stopPropagation(); onOpen?.(); show(from, to, true) }
      const box = mk('div', 'aw-rc-box')
      box.title = t('Sen yokken olanların özetini aç')
      box.onclick = open
      box.append(mk('div', 'aw-rc-t', headline(s)))
      const row = mk('div', 'aw-rc-row')
      const chip = (cls, ic, text) => { const c = mk('span', `aw-rc-c ${cls}`); c.append(mk('span', '', ic), mk('span', '', text)); row.append(c) }
      if (s.waiting.length) chip('wait', '✋', tn('{n} bekliyor', s.waiting.length))
      if (s.problems.length) chip('bad', '!', tn('{n} sorun', s.problems.length))
      if (s.done.length) chip('ok', '✓', tn('{n} bitti', s.done.length))
      const go = mk('button', 'aw-rc-go', s.waiting.length ? t('Karara geç ›') : t('Özeti aç ›'))
      go.type = 'button'
      go.onclick = s.waiting.length ? e => { e.stopPropagation(); onOpen?.(); const f = s.waiting[0]; go(f.p.sid, f.p.link) } : open
      row.append(go)
      box.append(row)
      w.append(lab, box)
      return w
    },
  }

  // Görünürlük ve son görülme. Görünürken 15 sn'de bir yazılır; görünmez olunca son kez.
  let paused = false, pendingFrom = 0
  const visible = () => !document.hidden && !paused
  const readSeen = () => { try { return Number(localStorage.getItem(SEEN_KEY)) || 0 } catch (_e) { return 0 } }
  let seenAt = readSeen()
  const seen = () => { seenAt = Date.now(); try { localStorage.setItem(SEEN_KEY, String(seenAt)) } catch (_e) { /* yalnızca bu oturum */ } }
  const back = () => {
    if (!visible()) return
    if (seenAt && Date.now() - seenAt >= AWAY_MS) pendingFrom = seenAt
    seen()
  }
  const force = /(^|[#&])away\b/.test(location.hash)
  if (force) pendingFrom = Date.now() - 3 * 3600_000
  else if (visible()) back()
  setInterval(() => { if (visible() && !shown) seen() }, 15_000)
  addEventListener('visibilitychange', () => { if (document.hidden) { if (!paused) seen() } else back() })
  const pause = window.pofyPause
  if (typeof pause === 'function') {
    window.pofyPause = on => { if (on && !paused) seen(); paused = !!on; pause(on); if (!on) back() }
  }
  // Veri: dönüşten sonraki ilk güncellemede özet hesaplanır (dönmeden önceki durum eskidir).
  const upd = window.pofyUpdate
  if (typeof upd === 'function') {
    window.pofyUpdate = u => {
      upd(u)
      last = u
      if (shown) { draw(); return }
      if (pendingFrom && visible() && (force || (u.now || 0) > seenAt - 5000)) {
        const from = pendingFrom
        pendingFrom = 0
        // Günün kartındaki kutu: olan bir şey varsa her dönüşte yazılır (pencere açılsa da açılmasa da).
        const to = Date.now()
        if (any(summary(u, from, to))) saveRecap({ from, to, viewed: false })
        // İlk açılışta Pofy'ler yerine otursun diye biraz beklenir.
        setTimeout(() => show(from), 900)
      }
    }
  }
})()
