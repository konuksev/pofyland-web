// Pofy'nin tuttuğu görseli büyütme (Pofyland): karta tıklanınca (pofy-sim.ts) açılır. Görsel kartın yerinden ekranın
// ortasına uçar, kapanınca kartın o anki yerine geri döner (kart yoksa küçülerek söner). Önce elde olan küçük hali
// gösterilir, büyük kopya (eklenti: /tmp/pofy-zoom) PofyBar.swift'ten gelince yerine geçer; boyut baştan
// hesaplandığı için yer değiştirmez. Tıklama ya da Esc kapatır; geçiş yarıdayken de kesilip geri döner.
;(() => {
  const native = msg => window.webkit?.messageHandlers?.pofy?.postMessage(msg)
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const OPEN = { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' }
  const CLOSE = { duration: 280, easing: 'cubic-bezier(.4,0,.2,1)' }
  let el = null, img = null, want = '', open = false, card = null, from = null, anim = null, hotAt = 0

  // Kartın ekrandaki yeri: kart her 4px'te yeniden kurulur, o yüzden aynı kimlikli olanların en yakını aranır.
  const cardRect = () => {
    if (!card) return null
    let best = null, bd = Infinity
    for (const h of document.querySelectorAll('.card-hit')) {
      if (card.id !== undefined && h.dataset.card !== String(card.id)) continue
      const r = h.getBoundingClientRect()
      if (!r.width) continue
      const d = from ? Math.hypot(r.x - from.x, r.y - from.y) : 0
      if (d < bd) { bd = d; best = r }
    }
    return best
  }
  // Görseli verilen dikdörtgene oturtan dönüşüm (merkezden, oran korunur).
  const toRect = r => {
    // Dönüşümsüz yer (offset*: süren geçişten etkilenmez).
    const e = el.getBoundingClientRect()
    const t = { x: e.x + img.offsetLeft, y: e.y + img.offsetTop, width: img.offsetWidth, height: img.offsetHeight }
    if (!r || !t.width) return null
    const k = Math.min(r.width / t.width, r.height / t.height)
    const dx = r.x + r.width / 2 - (t.x + t.width / 2), dy = r.y + r.height / 2 - (t.y + t.height / 2)
    return `translate(${dx}px, ${dy}px) scale(${k})`
  }
  // Yarıda kalan geçiş o anki halinden devam eder (zıplamaz). Pencere çizilmiyorsa (zaman çizelgesi durur) süre
  // dolunca son hale geçilir: görsel kartın üstünde asılı kalmaz.
  const fly = (frames, opts, done) => {
    if (anim) {
      const cs = getComputedStyle(img)
      frames[0] = { ...frames[0], transform: cs.transform === 'none' ? 'none' : cs.transform, opacity: cs.opacity }
      anim.cancel()
    }
    if (calm.matches) frames = frames.map(f => ({ ...f, transform: 'none' }))
    const ms = calm.matches ? 160 : opts.duration
    const a = anim = img.animate(frames, { ...opts, duration: ms, fill: 'both' })
    const end = () => { if (anim !== a) return; anim = null; done?.(); a.cancel() }
    a.onfinish = end
    setTimeout(end, ms + 120)
  }
  // Ekrana sığan boyut: büyük kopya uzun kenarda 1600px; yoksa küçük hali en çok 2,5 kat büyütülür.
  const fit = () => {
    if (!card || !card.w || !card.h) { img.style.width = img.style.height = ''; return }
    const box = el.getBoundingClientRect()
    const k = card.big ? 1600 / Math.max(card.w, card.h) : 2.5
    let w = Math.min(box.width - 56, card.w * k), h = w * card.h / card.w
    if (h > box.height - 56) { h = box.height - 56; w = h * card.w / card.h }
    img.style.width = `${Math.max(1, Math.round(w))}px`
    img.style.height = `${Math.max(1, Math.round(h))}px`
  }
  // Açıkken fare bu katmanın üstünde: tıklama pencereyi sürüklemesin (PofyBar.swift AquaWebView.hot). Alttaki
  // Pofy'nin pointerleave'i hot'u kapatabildiği için hareket ettikçe yeniden bildirilir.
  const hot = () => { const t = Date.now(); if (open && t - hotAt > 200) { hotAt = t; native({ hot: true }) } }

  const close = () => {
    if (!el || !open) return
    open = false
    want = ''
    hotAt = 0
    native({ hot: false })
    el.classList.remove('on')
    const back = toRect(cardRect())
    const hide = () => { if (!open) { el.classList.remove('vis'); card = null } }
    if (back) fly([{}, { transform: back, opacity: 1, offset: .82 }, { transform: back, opacity: 0 }], CLOSE, hide)
    else fly([{}, { transform: 'scale(.92)', opacity: 0 }], CLOSE, hide)
  }
  const build = () => {
    el = document.createElement('div')
    el.id = 'zoom'
    img = document.createElement('img')
    img.alt = window.pofyT('Pofy\'nin tuttuğu görsel')
    img.decoding = 'async'
    el.appendChild(img)
    el.addEventListener('click', e => { e.stopPropagation(); close() })
    el.addEventListener('dblclick', e => e.stopPropagation())
    el.addEventListener('pointerdown', e => e.stopPropagation())
    el.addEventListener('pointerenter', hot)
    el.addEventListener('pointermove', hot)
    ;(document.getElementById('tank') || document.body).appendChild(el)
    addEventListener('resize', () => { if (open) fit() })
  }
  window.pofyZoom = c => {
    if (!c || !c.b64) return
    if (!el) build()
    const again = open || !!anim
    card = c
    from = c.rect || null
    img.src = `data:image/jpeg;base64,${c.b64}`
    want = c.big || ''
    if (want) native({ zoom: want })
    open = true
    hotAt = 0
    native({ hot: true })
    el.classList.add('vis')
    fit()
    // Önce kapalı hal çizilsin; rAF'e bağlı değil (gizli pencerede de çalışır).
    void el.offsetWidth
    el.classList.add('on')
    const start = again ? null : toRect(from)
    fly([start ? { transform: start, opacity: .6 } : { transform: 'scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], OPEN)
  }
  // PofyBar.swift: büyük kopya hazır (yol hâlâ istenen buysa göster).
  window.pofyZoomData = (path, dataUrl) => { if (el && path === want && dataUrl) img.src = dataUrl }
  addEventListener('keydown', e => { if (e.key === 'Escape' && open) { e.stopImmediatePropagation(); close() } }, true)
})()
