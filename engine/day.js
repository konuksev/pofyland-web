// Günün özeti (Pofyland, üst çubuğun sol kapsülünde, durumun yanında): PofyBar.swift Store.loadDay'in `day` alanı. Bugün biten işler (geçmişten),
// eklentinin gün sayıları (commit, test, push, dosya, oturum) ve işlerin süreleri.
// Kapalıyken başlıkta tek satır ("BUGÜN 12 ✓ 1 ✗ 3 sa 20 dk" ve son 8 saatin mini çubukları); tıklayınca kart aşağı açılır: sayılar, saatlere göre iş şeridi,
// projelere harcanan süre ve son biten işler (tıklayınca oturumu açılır). Esc ya da hap kapatır; seçim hatırlanır.
// Pofyland’ın kendi koduna (pofy-aqua.ts) dokunmaz: güncellemeyi sarar, yalnızca kendi öğesini çizer.
;(() => {
  const t = window.pofyT, tn = window.pofyTn, loc = window.pofyLocale()
  const native = msg => window.webkit?.messageHandlers?.pofy?.postMessage(msg)
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
  const dur = secs => {
    const s = Math.max(0, Math.round(secs))
    if (s < 60) return t('{s} sn', { s })
    const m = Math.round(s / 60)
    if (m < 60) return t('{m} dk', { m })
    const h = Math.floor(m / 60), r = m % 60
    return r ? t('{h} sa {r} dk', { h, r }) : t('{h} sa', { h })
  }
  const clock = ms => new Date(ms).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
  // Eski kayıtlarda kalan oturumlar arası ileti / sistem bildirimi senin isteğin değildir (eklenti artık yazmıyor).
  const NOT_YOURS = /^\s*(\[(Cross-session|SYSTEM NOTIFICATION|MESSAGE FROM NON-USER)|<~?cross-session-message)/i
  const clean = t => NOT_YOURS.test(t || '') ? '' : (t || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  const TAG = { tpass: 'testler geçti', tfail: 'test kırıldı', commit: 'kaydedildi (commit)', push: 'gönderildi (push)' } // kartla aynı sözler (pofy-aqua.ts TAG)

  // Üç durak (UX planı Faz 2, 14 Kas 2026): Günün özeti ve plan limitleri artık başlıktan aşağı açılan kart değil, Bugün
  // durağının sekmeleri (aqua-sheet.ts tek sayfa kabuğu: Mac'te sağ panel, telefonda alttan sayfa). Başlıktaki haplar yalnızca
  // o sekmeyi açar; kapatma, geri ve Esc kabuğun. Pofyland sessiz açılır: son açık durum hatırlanıp kendiliğinden açılmaz.
  const S = window.pofySheet
  let sig = ''
  let open = false // Günün özeti sekmesi şu an görünüyor mu (kabuktan)
  const el = mk('div')
  el.id = 'day'
  el.hidden = true
  const line = mk('button', 'day-line')
  line.type = 'button'
  line.dataset.sheet = 'bugun:ozet'
  const card = mk('div', 'day-card')
  card.id = 'dayc'
  el.append(line)
  // Bugün'ün en altındaki tek satır: Koleksiyon (her sekmede aynı; kabuğun `foot` yeri).
  const foot = mk('div', 'sh-coll')
  // Fare özetin üstündeyken tıklama pencereyi sürüklemesin (PofyBar.swift AquaWebView.hot).
  el.addEventListener('pointerenter', () => native({ hot: true }))
  el.addEventListener('pointerleave', () => native({ hot: false }))
  el.addEventListener('dblclick', e => e.stopPropagation())
  const syncOpen = () => {
    el.classList.toggle('open', open)
    line.title = open ? t('Günün özetini kapat') : t('Günün özeti')
  }
  line.addEventListener('click', e => { e.stopPropagation(); S?.toggle('bugun', 'ozet') })
  // Esc yalnızca kutlamayı kapatır; açık pencereden geri dönmek ve kapatmak kabuğun (yakalama evresinde: tam ekrandan da çıkmasın).
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && celEl) { e.stopPropagation(); celQ.length = 0; celShow() }
  }, true)

  // Proje hafızası (sunucu /memory: Claude Code'un ~/.claude/projects/…/memory'si): Pofyland’da açık oturumların projeleri.
  // Her projede açılan oturum bu notlarla başlar. Dizin kök başına 60 sn önbellekte, açılan notun metni bir kez; gelince özet
  // yeniden çizilir. Dokununca not başlıkları, başlığa dokununca notun kendisi.
  const memBase = location.protocol === 'file:' ? 'http://127.0.0.1:7433' : ''
  const projectRoot = r => r.replace(/\/\.claude\/worktrees\/[^/]+\/?$/, '').replace(/\/+$/, '')
  const memList = new Map()
  let memVer = 0, lastDay = null, roots = []
  const memDone = () => { memVer++; if (lastDay) render(lastDay) }
  const memOf = root => {
    const m = memList.get(root)
    if (m === undefined || (typeof m === 'object' && Date.now() - m.got > 60000)) {
      if (m === undefined) memList.set(root, 'loading')
      fetch(`${memBase}/memory?root=${encodeURIComponent(root)}`, { cache: 'no-store' }).then(r => r.json())
        .then(j => { memList.set(root, j.ok ? { notes: j.notes || [], got: Date.now() } : 'fail') })
        .catch(() => { if (memList.get(root) === 'loading') memList.set(root, 'fail') }).finally(memDone)
      if (typeof m === 'object') m.got = Date.now() // yenilenirken eskisi görünür; üst üste istek gitmesin
    }
    return memList.get(root)
  }
  // Açık oturumların proje kökleri, en kalabalık proje önce.
  const rootsOf = peers => {
    const n = new Map()
    for (const p of peers || []) if (p && typeof p.root === 'string' && p.root.startsWith('/')) { const r = projectRoot(p.root); n.set(r, (n.get(r) || 0) + 1) }
    return [...n].sort((a, b) => b[1] - a[1]).map(x => x[0])
  }

  // Plan limitleri (sunucu /limits): her ajanın planında kalan pay. Claude'unki eklentinin durum kaydından (hesap ortak),
  // Codex'inki kendi olay kaydından, Antigravity'ninki masaüstü uygulamasının dil sunucusundan (açıkken). Dakikada bir tazelenir.
  const AGENTS = { claude: 'Claude', codex: 'Codex', antigravity: 'Antigravity' }
  let limits = null, limitsAt = 0
  const limitsOf = () => {
    if (Date.now() - limitsAt > 60000) {
      limitsAt = Date.now()
      fetch(`${memBase}/limits`, { cache: 'no-store' }).then(r => r.json())
        .then(j => { if (Array.isArray(j.agents)) { limits = j.agents; renderLims() } }).catch(() => {})
    }
    return limits
  }
  // Bugünün aktif süresi, token ve değişen satır (sunucu /usage: oturum kayıtları ve git). 30 sn'de bir tazelenir.
  let usage = null, usageAt = 0
  const usageOf = () => {
    if (Date.now() - usageAt > 30000) {
      usageAt = Date.now()
      fetch(`${memBase}/usage`, { cache: 'no-store' }).then(r => r.json())
        .then(j => { if (j && typeof j.tokens === 'number') { usage = j; memDone() } }).catch(() => {})
    }
    return usage && usage.day === new Date().toLocaleDateString('sv-SE') ? usage : null
  }
  // Hafta / Ay / 6 ay sekmesi (sunucu /stats: son 190 günün sayıları, geçmiş oturum kayıtlarından ve git'ten). Sekme seçimi hatırlanır.
  let range = 'day'
  try { range = localStorage.getItem('pofyDayRange') || 'day' } catch (_e) { /* depolama yoksa bugün */ }
  let stats = null, statsAt = 0, statsVer = 0
  const statsOf = () => {
    if (Date.now() - statsAt > (stats && stats.ready ? 60000 : 4000)) {
      statsAt = Date.now()
      fetch(`${memBase}/stats`, { cache: 'no-store' }).then(r => r.json())
        .then(j => { if (j && Array.isArray(j.days)) { stats = j; statsVer++; memDone() } }).catch(() => {})
    }
    return stats
  }
  const num = n => (n >= 1e6 ? t('{n} milyon', { n: (n / 1e6).toLocaleString(loc, { maximumFractionDigits: 1 }) }) : n >= 1e4 ? t('{n} bin', { n: Math.round(n / 1e3) }) : n.toLocaleString(loc))
  const until = ms => { const s = (ms - Date.now()) / 1000; return s >= 86400 ? t('{d} gün', { d: Math.round(s / 86400) }) : dur(s) }

  const stat = (value, label, tone, sub, tip) => {
    const s = mk('div', `day-stat${tone ? ` ${tone}` : ''}`)
    s.append(mk('b', '', value), mk('span', '', label))
    if (sub) s.append(mk('small', '', sub))
    if (tip) s.title = tip
    return s
  }

  // Oyun: günlük görevler üç yıldızlı, rozetler gün içinde açılır. Hepsi günün gerçek sayılarından hesaplanır (sunucuda ayrı kayıt
  // yok); soyut puan ya da unvan yok. Yalnızca "yeni açıldı" parıltısı için görülenler hatırlanır.
  const QUESTS = [
    { k: 'done', t: 'İş bitir', tiers: [5, 25, 100] },
    { k: 'commits', t: 'Commit at', tiers: [3, 10, 25] },
    { k: 'pushes', t: 'Push gönder', tiers: [1, 5, 15] },
    { k: 'tests', t: 'Test koş', tiers: [5, 25, 75] },
    { k: 'hours', t: 'Odak saati', tiers: [1, 4, 8] },
    { k: 'fast', t: 'Hızlı cevap', tiers: [3, 10, 25], tip: 'Pofy seni beklediğinde 1 dakika içinde cevapladığın izin ve sorular', today: true },
    { k: 'calls', t: 'Karar ver', tiers: [3, 10, 25], tip: 'Geri dönmediğin kabuller, ilk sunuşta onayladığın planlar ve boşalttığın kuyruklar', today: true },
  ]
  // En kalabalık 60 dakika: kaç iş art arda bitti.
  const comboOf = items => {
    const t = items.filter(i => i.result !== 'oops').map(i => i.end).sort((a, b) => a - b)
    let best = 0
    for (let a = 0, b = 0; b < t.length; b++) { while (t[b] - t[a] > 3600000) a++; best = Math.max(best, b - a + 1) }
    return best
  }
  const BADGES = [
    { id: 'warm', i: '🌱', t: 'Isınma', d: 'Günün ilk işi bitti', ok: g => g.done >= 1 },
    { id: 'clean', i: '💎', t: 'Kusursuz', d: '10+ iş, hiç sorun yok', ok: g => g.done >= 10 && !g.fail },
    { id: 'combo', i: '⚡', t: 'Kombo', d: 'Bir saatte 5+ iş', ok: g => g.combo >= 5 },
    { id: 'marathon', i: '🏊', t: 'Maraton', d: '30 dakikayı aşan bir iş', ok: g => g.longest >= 1800 },
    { id: 'early', i: '🌅', t: 'Erkenci', d: 'Sabah 05–08 arası iş bitirdin', ok: g => g.early },
    { id: 'octo', i: '🐙', t: 'Sekiz kol', d: '4+ projede iş', ok: g => g.projects >= 4 },
    { id: 'ship', i: '🚀', t: 'Gönderici', d: '10+ push', ok: g => g.pushes >= 10 },
    { id: 'lab', i: '🧪', t: 'Laboratuvar', d: '50+ test koşusu', ok: g => g.tests >= 50 },
    { id: 'hundred', i: '💯', t: 'Yüzlük', d: '100+ iş bitti', ok: g => g.done >= 100 },
    { id: 'nowait', i: '⏱️', t: 'Bekletmeyen', d: '5+ izin / soru, hiçbiri 1 dakikadan uzun beklemedi', ok: g => g.waits >= 5 && g.fast >= g.waits },
    { id: 'kept', i: '🤝', t: 'Arkasında dur', d: '5+ kabul, hiçbirinden geri dönülmedi', ok: g => g.kept >= 5 && !g.reverted },
    { id: 'plan1', i: '🎯', t: 'İlk seferde', d: '3+ plan, hepsi ilk sunuşta onaylandı', ok: g => g.plans >= 3 && g.planFirst >= g.plans },
    { id: 'clear', i: '🫧', t: 'Boş kuyruk', d: '3 kez birden çok bekleyen kartın hepsini cevapladın', ok: g => g.clears >= 3 },
  ]
  // Bugün görülen seviye ve rozetler: yenisi gelince bir kez parlar.
  const todayKey = () => new Date().toDateString()
  let seen = { day: '', level: 0, badges: [] }
  try { seen = { ...seen, ...JSON.parse(localStorage.getItem('pofyDayGame') || '{}') } } catch (_e) { /* ilk kez */ }
  const saveSeen = () => { try { localStorage.setItem('pofyDayGame', JSON.stringify(seen)) } catch (_e) { /* yalnızca bu oturum */ } }
  // Hafta / Ay / 6 ay: önce dönemin gerçek sayıları (süre, token, satır), serin (alevli hafta şeridi ya da ay takvimi), dönem
  // görevleri; sonra kendi ligin (bu dönem ↔ geçmiş dönemler, çalışma süresiyle), adalar (zaman nereye gitti) ve rekorlar.
  // Tüm sayı kutuları, yüzdeler ve günlük süre grafiği Ayrıntılar penceresinde. Hafta pazartesi
  // başlar; karşılaştırma geçen dönemin aynı uzunluğuyla. 6 ay: bu ay ve önceki 5 ay; geçen 6 ayın kaydı sunucuda yok.
  const ymd = d => d.toLocaleDateString('sv-SE')
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
  const today0 = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()) }
  const monday = d => addDays(d, -((d.getDay() + 6) % 7))
  const SUM = ['secs', 'tokens', 'claude', 'codex', 'antigravity', 'done', 'fail', 'commits', 'pushes', 'tests', 'files', 'sessions', 'add', 'rm']
  const total = rows => {
    const t = {}
    for (const k of SUM) t[k] = rows.reduce((n, r) => n + (r[k] || 0), 0)
    // Birkaç gün süren oturum her günün sayısında var; dönemde tekil kimliklerle bir kez (sunucu ss vermediyse günlerin toplamı).
    if (rows.length && rows.every(r => Array.isArray(r.ss))) t.sessions = new Set(rows.flatMap(r => r.ss)).size
    return t
  }
  const WD = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
  const NAMES = { week: ['Haftanın', 'hafta', 'Haftalık görevler'], month: ['Ayın', 'ay', 'Aylık görevler'], half: ['6 ayın', '6 ay', '6 aylık görevler'] }
  const delta = (a, b) => {
    if (!b) return null
    const p = Math.round(((a - b) / b) * 100)
    return p === 0 ? null : p
  }

  const lsGet = k => { try { return localStorage.getItem(k) } catch (_e) { return null } }
  const lsSet = (k, v) => { try { localStorage.setItem(k, v) } catch (_e) { /* yalnızca bu oturum */ } }

  // Görevler: üç eşik (yıldız); dönemde eşikler günlüğün katı (hafta 5, ay 20, 6 ay 120). Üç yıldızda sandık açılır.
  const UNIT = { done: 'iş', commits: 'commit', pushes: 'push', tests: 'test', hours: 'saat', fast: 'cevap', calls: 'karar' }
  const QI = { done: '✅', commits: '🦪', pushes: '🚀', tests: '⚔️', hours: '⏱️', fast: '⚡', calls: '🧭' }
  const QHOW = {
    done: 'Pofy oturumlarında biten iş turları.',
    commits: 'Çalışılan depoların git geçmişindeki commit\'ler (committer tarihi, tüm dallar). Her commit bir inci.',
    pushes: 'Uzak dalı ilerleten push\'lar (git reflog); boşa giden push sayılmaz.',
    tests: 'Terminalde çalıştırılan test komutları.',
    hours: 'Oturum kayıtlarından aktif süre; aynı anda çalışan oturumlar bir kez sayılır.',
    fast: 'Pofy seni beklediğinde 1 dakika içinde cevapladığın izin ve sorular.',
    calls: 'Geri dönmediğin kabuller, ilk sunuşta onayladığın planlar ve boşalttığın kuyruklar.',
  }
  const ORD = ['ilk', 'ikinci', 'üçüncü']
  // Sayı ve birimi: "3 iş" / "3 tasks" (saat ondalıklı).
  const unitN = (k, v) => tn(`{n} ${UNIT[k]}`, Number(v) === 1 ? 1 : 2, { n: fmtQ(k, v) })
  const fmtQ = (k, v) => (k === 'hours' ? (Math.round(v * 10) / 10).toLocaleString(loc) : Math.round(v).toLocaleString(loc))
  const questsOf = (g, mul, today) => QUESTS.filter(q => today || !q.today).map(q => {
    const tiers = q.tiers.map(x => x * mul)
    const v = q.k === 'hours' ? Math.floor((g.hours || 0) * 10) / 10 : (g[q.k] || 0)
    const stars = tiers.filter(x => v >= x).length
    return { ...q, tiers, v, stars, nextT: tiers[Math.min(2, stars)], prevT: stars ? tiers[stars - 1] : 0 }
  })
  const qFrac = q => (q.stars === 3 ? 1 : Math.max(0, Math.min(1, (q.v - q.prevT) / (q.nextT - q.prevT))))
  // Mercan kalkanı: haftalık görevlerde 5 yıldız toplanan her hafta bir kalkan (en çok 2); iş yapılmayan bir günü seriden düşürmez.
  // Kalkanlar 26 Ekim 2026 haftasında geldi: daha eski boşluklar seriyi eskisi gibi koparır (geriye dönük hediye yok).
  // Dinlenme: her hafta (pazartesi başlar) iş yapılmayan ilk gün seriyi bozmaz, kalkan harcamaz; seri ara vermeyi cezalandırmasın.
  const SHIELD_STARS = 5, SHIELD_FROM = '2026-10-26', REST_FROM = '2026-10-26'
  const weekStars = t => questsOf({ ...t, hours: t.secs / 3600 }, 5, false).reduce((n, q) => n + q.stars, 0)
  const ACTIVE = r => !!r && (r.secs >= 600 || r.done > 0)
  // Seri, kalkanlarla: geçmişin başından bugüne gün gün. Bugün henüz iş yoksa seri kopmaz (gün bitmedi).
  const streakOf = (st, todayOn) => {
    const mark = new Map(), out = { streak: 0, best: 0, shields: 0, mark, weekStars: 0 }
    const dates = st.days.map(d => d.date).sort()
    if (!dates.length) return out
    const by = new Map(st.days.map(d => [d.date, d])), t0 = today0()
    let run = 0, shields = 0, week = [], rested = false
    for (let d = new Date(`${dates[0]}T00:00`); d <= t0; d = addDays(d, 1)) {
      const k = ymd(d), r = by.get(k), isToday = +d === +t0
      if (d.getDay() === 1) rested = false
      if (ACTIVE(r) || (isToday && todayOn)) { run++; mark.set(k, 'f') }
      else if (!isToday) { if (run && !rested && k >= REST_FROM) { rested = true; mark.set(k, 'r') } else if (run && shields && k >= SHIELD_FROM) { shields--; mark.set(k, 's') } else run = 0 }
      out.best = Math.max(out.best, run)
      if (r) week.push(r)
      if (d.getDay() === 0 && !isToday) { if (k >= ymd(addDays(new Date(`${SHIELD_FROM}T00:00`), -1)) && weekStars(total(week)) >= SHIELD_STARS) shields = Math.min(2, shields + 1); week = [] }
    }
    return Object.assign(out, { streak: run, shields, weekStars: weekStars(total(week)) })
  }
  const MILES = [7, 14, 30, 50, 100, 150, 200, 365]
  const MILE_NAMES = { 7: 'Isınma', 14: 'Akıntı', 30: 'Gelgit', 50: 'Dalga', 100: 'Okyanus', 150: 'Derinlik', 200: 'Abis', 365: 'Efsane' }
  // Ayın meydan okuması: ayda 20 aktif gün; kazanılan ayın rozeti vitrinde kalır.
  const MONTH_GOAL = 20
  const MONTH_I = ['❄️', '💌', '🌱', '🌧️', '🌸', '☀️', '🏖️', '🐚', '🍂', '🎃', '🍁', '🎄']
  // Kariyer rozetleri (vitrin): geçmiş günlerin sayılarından, üç kademe (I · II · III).
  const CAREER = [
    { i: '🌱', t: 'Isınma', d: 'aktif gün', tiers: [1, 10, 50], v: s => s.days.filter(ACTIVE).length },
    { i: '🔥', t: 'Seri', d: 'günlük en uzun seri', tiers: [7, 30, 100], v: (s, info) => (info ? info.best : 0) },
    { i: '💎', t: 'Kusursuz', d: 'gün: 10+ iş, hiç sorunsuz', tiers: [1, 5, 25], v: s => s.days.filter(r => r.done >= 10 && !r.fail).length },
    { i: '🦪', t: 'İnci avcısı', d: 'commit', tiers: [25, 250, 1000], v: s => s.days.reduce((n, r) => n + (r.commits || 0), 0) },
    { i: '🚀', t: 'Gönderici', d: 'push', tiers: [10, 50, 200], v: s => s.days.reduce((n, r) => n + (r.pushes || 0), 0) },
    { i: '🧪', t: 'Laboratuvar', d: 'test koşusu', tiers: [50, 500, 2000], v: s => s.days.reduce((n, r) => n + (r.tests || 0), 0) },
    { i: '🐙', t: 'Sekiz kol', d: 'gün: 4+ adada çalışıldı', tiers: [1, 5, 25], v: s => s.days.filter(r => Object.keys(r.p || {}).filter(n => n !== '?').length >= 4).length },
    { i: '💯', t: 'Yüzlük', d: 'gün: 100+ iş bitti', tiers: [1, 5, 20], v: s => s.days.filter(r => r.done >= 100).length },
  ]
  const ROMAN = ['', 'I', 'II', 'III']
  const careerOf = (st, info) => CAREER.map(b => { const v = b.v(st, info); return { ...b, val: v, tier: b.tiers.filter(x => v >= x).length } })

  // Pofy maskotu (kutlama ekranı). Gövde Pofyland'deki gibi teal kubbe ve dokunaçlar.
  const pofySvg = (size, mood) => `<svg class="day-pofy${mood === 'yay' ? ' yay' : ''}" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">` +
    '<path d="M18 58c0-22 14-38 32-38s32 16 32 38c0 4-3 6-6 6H24c-3 0-6-2-6-6z" fill="#9fdde6"/>' +
    '<path d="M28 64c0 10-4 14-2 22M42 64c0 9 3 13 0 22M58 64c0 9-3 13 0 22M72 64c0 10 4 14 2 22" stroke="#9fdde6" stroke-width="4.5" fill="none" stroke-linecap="round" opacity=".75"/>' +
    (mood === 'yay'
      ? '<path d="M35 47q5-6 10 0M55 47q5-6 10 0" stroke="#111b1e" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M42 53q8 10 16 0z" fill="#111b1e"/>'
      : '<circle cx="40" cy="46" r="4.5" fill="#111b1e"/><circle cx="60" cy="46" r="4.5" fill="#111b1e"/><path d="M44 54q6 5 12 0" stroke="#111b1e" stroke-width="3" fill="none" stroke-linecap="round"/>') +
    '</svg>'
  // Pencereler (sayfanın içinde açılır, ‹ ile geri): görev, seri, ayrıntılar, adalar, ada, rozet vitrini.
  let view = null, ctx = null, dayMore = false
  const goView = v => { view = v; sig = ''; card.scrollTop = 0; if (v && v.t === 'album' && window.pofyUx) window.pofyUx('album'); if (lastDay) render(lastDay) }
  const opener = v => e => { e.stopPropagation(); goView(v) }
  const labelRow = (t, right) => { const l = mk('div', 'day-label day-label-row'); l.append(mk('span', '', t)); if (right) l.append(mk('em', '', right)); return l }
  const rowBtn = (cls, v, ...kids) => { const b = mk('button', cls); b.type = 'button'; b.append(...kids); if (v) b.addEventListener('click', opener(v)); return b }

  // Üst kart: iki ana sayı (süre, biten iş) büyük, token ve satır altında tek satır; Bugün'de üstünde tarih, altında seri hapları.
  const heroOf = (label, secs, done, fail, tokens, add, rm, extra) => {
    const hero = mk('div', 'day-hero')
    if (label) hero.append(mk('div', 'day-hero-k', label))
    const main = mk('div', 'day-hero-main')
    const big = (v, l, tip) => { const b = mk('div', 'day-big'); b.append(mk('b', '', v), mk('span', '', l)); if (tip) b.title = tip; return b }
    main.append(
      big(secs >= 60 ? dur(secs) : '—', t('aktif çalışma'), t('Oturum kayıtlarında art arda iki olay arası 5 dk’yı geçmeyen dakikalar; aynı anda çalışan oturumlar bir kez sayılır')),
      big((done || 0).toLocaleString(loc), fail ? `${t('iş bitti')} · ${tn('{n} sorunlu', fail)}` : t('iş bitti')),
    )
    const lines = add && rm ? t('+{a} / −{r} satır', { a: num(add), r: num(rm) }) : add ? t('+{n} satır', { n: num(add) }) : rm ? t('−{n} satır', { n: num(rm) }) : ''
    const sub = [tokens ? t('{n} token', { n: num(tokens) }) : '', lines].filter(Boolean).join(' · ')
    hero.append(main)
    if (sub) hero.append(mk('div', 'day-hero-sub', sub))
    if (extra) hero.append(extra)
    return hero
  }
  // Ay takvimi: alevli gün iş yapılan, mercanlı gün kalkanın koruduğu, halka bugün, taç dönemin en iyi günü.
  const calOf = (y, m, info, t0, crown) => {
    const g = mk('span', 'day-cal')
    for (const w of ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz']) g.append(mk('span', 'h', t(w)))
    const first = new Date(y, m, 1), n = new Date(y, m + 1, 0).getDate()
    for (let i = 0; i < (first.getDay() + 6) % 7; i++) g.append(mk('span', ''))
    for (let d = 1; d <= n; d++) {
      const dt = new Date(y, m, d), k = ymd(dt), f = info && info.mark.get(k)
      g.append(mk('span', [f === 'f' ? 'f' : f === 's' || f === 'r' ? 's' : '', +dt === +t0 ? 't' : '', dt > t0 ? 'fut' : '', k === crown ? 'crown' : ''].filter(Boolean).join(' '), String(d)))
    }
    return g
  }
  const stripOf = (kind, slots, info, t0, streak, todayOn, daySecs) => {
    const box = rowBtn('day-strip', { t: 'streak', m: 0 })
    box.title = t('Seri penceresi')
    const h = mk('span', 'day-strip-h')
    h.append(mk('b', streak ? 'fire' : '', streak ? t('🔥 {n} günlük seri', { n: streak }) : t('Seri başlat')), mk('span', '', todayOn ? t('Bugün seriyi uzattın ✓') : t('Bugün bir iş bitir, seri sürsün')))
    if (info && info.shields) { const s = mk('span', 'day-shield', `🪸×${info.shields}`); s.title = t('Mercan kalkanı: iş yapmadığın bir günü seriden düşürmez'); h.append(s) }
    box.append(h)
    const best = Math.max(1, ...slots.map(s => daySecs(s.row)))
    const bestI = slots.findIndex(s => daySecs(s.row) === best && best > 1)
    if (kind === 'week') {
      // Hafta: günlerin çalışma süresi çubukla (7 aynı alev bilgi vermiyordu); kalkanın / dinlenmenin koruduğu gün 🪸 / 🌙.
      const g = mk('span', 'day-wk bars')
      slots.forEach((s, i) => {
        const f = info && info.mark.get(ymd(s.d)), v = daySecs(s.row)
        const c = mk('span', 'day-wd')
        const bar = mk('span', ['day-wbar', f === 'f' ? 'lit' : '', s.future ? 'fut' : '', +s.d === +t0 ? 'today' : '', i === bestI ? 'best' : ''].filter(Boolean).join(' '))
        if (v && !s.future) { const fill = mk('i'); fill.style.setProperty('--h', `${Math.max(6, Math.round((v / best) * 100))}%`); bar.append(fill) }
        if (f === 's' || f === 'r') bar.append(mk('em', '', f === 's' ? '🪸' : '🌙'))
        c.append(mk('small', '', v && !s.future ? (v >= 3600 ? t('{h} sa', { h: Math.floor(v / 3600) }) : dur(v)) : ''), bar, mk('span', '', t(WD[i])))
        c.title = `${s.d.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })}${v ? ` · ${dur(v)} · ${tn('{n} iş', s.row.done)}` : ''}`
        g.append(c)
      })
      box.append(g)
    } else box.append(calOf(slots[0].d.getFullYear(), slots[0].d.getMonth(), info, t0, bestI >= 0 ? ymd(slots[bestI].d) : ''))
    return box
  }
  // Sıradaki yıldız ayrı kutu değil, listenin ilk satırı: en yakın görev teal zeminde, sağında ne kaldığı. Üç yıldızı biten görevler
  // satır kaplamaz, listenin altında küçük haplar (dokununca görev penceresi).
  const questRow = (q, next) => {
    const top = mk('span', 'day-qr-t')
    // Yıldız yok (anlamı okunmuyordu); her satır sıradaki hedefe ne kaldığını söyler, sayının kendisi üstteki özette.
    top.append(mk('b', '', t(q.t)), mk('em', '', t('{x} kaldı', { x: unitN(q.k, q.nextT - q.v) })))
    const bar = mk('span', 'day-qbar')
    bar.style.setProperty('--w', `${Math.round(qFrac(q) * 100)}%`)
    const body = mk('span', 'day-qr-b')
    body.append(top, bar)
    const row = rowBtn(`day-qr${next ? ' next' : ''}`, { t: 'quest', k: q.k }, mk('span', 'day-qi', QI[q.k]), body)
    row.title = t(q.tip || QHOW[q.k])
    return row
  }
  // Açık görevler hedefe en yakın önce; üçten fazlaysa gerisi "+N görev daha" altında (Gün'de yedi satır uzun bir liste oluyordu).
  let questAll = false
  const QUEST_SHOW = 3
  const questList = (qs, title, left) => {
    const w = mk('div', 'day-quests'), todo = qs.filter(q => q.stars < 3).sort((a, b) => qFrac(b) - qFrac(a)), done = qs.filter(q => q.stars === 3)
    const next = todo[0]
    const shown = questAll ? todo : todo.slice(0, QUEST_SHOW)
    w.append(labelRow(title, left), ...shown.map(q => questRow(q, q === next)))
    if (todo.length > QUEST_SHOW) {
      const m = mk('button', 'day-qmore', questAll ? t('Daha az göster') : tn('+{n} görev daha', todo.length - QUEST_SHOW))
      m.type = 'button'
      m.addEventListener('click', e => { e.stopPropagation(); questAll = !questAll; sig = ''; if (lastDay) render(lastDay) })
      w.append(m)
    }
    if (done.length) {
      const pills = mk('div', 'day-qdone')
      for (const q of done) { const p = rowBtn('day-qpill', { t: 'quest', k: q.k }, mk('i', '', QI[q.k]), t(q.t), mk('b', '', '✓')); p.title = `${t(q.tip || QHOW[q.k])} · ${unitN(q.k, q.v)}`; pills.append(p) }
      w.append(pills)
    }
    return w
  }
  // Adalar: projelerin payı tek şeritte (en çok 5 parça), altında ilk üçü; dönemde adaya dokununca kendi penceresi.
  const islesOf = (projects, clickable) => {
    const w = mk('div', 'day-isles')
    const all = projects.reduce((n, r) => n + (r.secs || 0), 0)
    w.append(labelRow(t('Adalar'), t('zaman nereye gitti')))
    const strip = mk('div', 'day-isl')
    projects.slice(0, 5).forEach((r, i) => { const s = mk('i', `a${i}`); s.style.flex = String(Math.max(r.secs || 0, all * 0.02)); strip.append(s) })
    w.append(strip)
    const shown = clickable ? projects.slice(0, 3) : projects.slice(0, 6)
    shown.forEach((r, i) => {
      const kids = [mk('s', `a${i}`), mk('span', '', r.project), mk('em', '', r.secs >= 60 ? dur(r.secs) : `${r.done} ✓`)]
      const row = clickable ? rowBtn('day-isl-r', { t: 'island', name: r.project }, ...kids) : mk('div', 'day-isl-r')
      if (!clickable) row.append(...kids)
      row.title = [r.secs >= 60 ? dur(r.secs) : '', r.done ? tn('{n} iş', r.done) : '', r.commits ? tn('{n} commit', r.commits) : ''].filter(Boolean).join(' · ')
      w.append(row)
    })
    if (clickable && projects.length > 3) w.append(rowBtn('day-isl-r more', { t: 'isles' }, mk('s', ''), mk('span', '', tn('+{n} ada daha', projects.length - 3)), mk('em', '', '›')))
    return w
  }
  const projectsOf = rows => {
    const pj = new Map()
    for (const r of rows) for (const [n, [secs, done, commits]] of Object.entries(r.p || {})) {
      if (n === '?') continue
      const a = pj.get(n) || { project: n, secs: 0, done: 0, commits: 0 }
      a.secs += secs; a.done += done; a.commits += commits
      pj.set(n, a)
    }
    return [...pj.values()].filter(r => r.secs >= 300 || r.done).sort((a, b) => b.secs - a.secs || b.done - a.done)
  }

  const rangeView = (kind, day, info, streak, todayOn) => {
    const st = statsOf()
    if (!st || !st.ready) return [mk('div', 'day-wait', t('⏳ Geçmiş günler hesaplanıyor… (ilk sefer birkaç saniye)'))]
    const byDate = new Map(st.days.map(d => [d.date, d]))
    const t0 = today0()
    const start = kind === 'week' ? monday(t0) : new Date(t0.getFullYear(), t0.getMonth() - (kind === 'half' ? 5 : 0), 1)
    const span = kind === 'week' ? 7 : Math.round((new Date(t0.getFullYear(), t0.getMonth() + 1, 1) - start) / 86400000)
    const elapsed = Math.round((t0 - start) / 86400000) + 1
    const slots = Array.from({ length: span }, (_, i) => { const d = addDays(start, i); return { d, row: byDate.get(ymd(d)), future: d > t0 } })
    const rows = slots.filter(s => s.row && !s.future).map(s => s.row)
    // Geçen dönem: aynı uzunlukta (bu haftanın ilk 3 günü ↔ geçen haftanın ilk 3 günü).
    const pStart = kind === 'week' ? addDays(start, -7) : new Date(start.getFullYear(), start.getMonth() - 1, 1)
    const pLen = kind === 'week' ? elapsed : Math.min(elapsed, new Date(start.getFullYear(), start.getMonth(), 0).getDate())
    const prevRows = Array.from({ length: pLen }, (_, i) => byDate.get(ymd(addDays(pStart, i)))).filter(Boolean)
    const T = total(rows), P = kind !== 'half' && prevRows.length === pLen ? total(prevRows) : null
    const daySecs = r => (r ? r.secs || 0 : 0)
    const activeDays = rows.filter(ACTIVE).length
    const questT = NAMES[kind][2]
    const end = addDays(start, span - 1)
    const out = [mk('div', 'day-sub', kind === 'week'
      ? `${start.toLocaleDateString(loc, { day: 'numeric', month: 'long' })} – ${end.toLocaleDateString(loc, { day: 'numeric', month: 'long' })}`
      : kind === 'half'
        ? `${start.toLocaleDateString(loc, { month: 'long', ...(start.getFullYear() !== t0.getFullYear() ? { year: 'numeric' } : {}) })} – ${t0.toLocaleDateString(loc, { month: 'long', year: 'numeric' })}`
        : start.toLocaleDateString(loc, { month: 'long', year: 'numeric' }))]
    out.push(heroOf('', T.secs, T.done, T.fail, T.tokens, T.add, T.rm))
    // 6 ay: aylara göre çalışma süresi (her ayın kendi toplamı); hafta ve ayda seri şeridi / takvimi.
    const months = kind !== 'half' ? [] : Array.from({ length: 6 }, (_, i) => {
      const m0 = new Date(start.getFullYear(), start.getMonth() + i, 1)
      const mr = slots.filter(s => s.row && !s.future && s.d.getMonth() === m0.getMonth() && s.d.getFullYear() === m0.getFullYear()).map(s => s.row)
      const t = total(mr)
      return { d: m0, t, active: mr.filter(ACTIVE).length, now: m0.getMonth() === t0.getMonth() && m0.getFullYear() === t0.getFullYear() }
    })
    if (kind === 'half') {
      const bestM = Math.max(1, ...months.map(m => m.t.secs))
      const bestMi = months.findIndex(m => m.t.secs === bestM && bestM > 1)
      const chartM = mk('div', 'day-hours')
      const barsM = mk('div', 'day-bars hy')
      const axisM = mk('div', 'day-axis hy')
      months.forEach((m, i) => {
        const col = mk('div', 'day-bar')
        col.title = `${m.d.toLocaleDateString(loc, { month: 'long', year: 'numeric' })} · ${dur(m.t.secs)} · ${tn('{n} iş', m.t.done)}${m.t.commits ? ` · ${tn('{n} commit', m.t.commits)}` : ''}`
        col.style.setProperty('--h', `${Math.round((m.t.secs / bestM) * 100)}%`)
        col.style.setProperty('--bad', '0%')
        if (!m.t.secs) col.classList.add('empty')
        if (i === bestMi) { col.classList.add('peak'); col.append(mk('i', '', '👑')) }
        if (m.now) col.classList.add('now')
        barsM.append(col)
        axisM.append(mk('span', '', m.d.toLocaleDateString(loc, { month: 'short' })))
      })
      chartM.append(mk('div', 'day-label', bestMi >= 0 ? t('Aylara göre çalışma · en iyi {m}', { m: months[bestMi].d.toLocaleDateString(loc, { month: 'long' }) }) : t('Aylara göre çalışma')), barsM, axisM)
      out.push(chartM)
    } else out.push(stripOf(kind, slots, info, t0, streak, todayOn, daySecs))
    // Ayın meydan okuması: 20 aktif günde ayın rozeti.
    if (kind === 'month') {
      const mc = mk('div', `day-mc${activeDays >= MONTH_GOAL ? ' on' : ''}`)
      const b = mk('span', 'day-mc-b')
      b.append(mk('b', '', t('{m} meydan okuması', { m: t0.toLocaleDateString(loc, { month: 'long' }) })),
        mk('span', '', activeDays >= MONTH_GOAL ? t('Ayın rozeti kazanıldı, vitrinde') : tn('{goal} aktif günde ayın rozeti · {n} gün kaldı', span - elapsed, { goal: MONTH_GOAL })))
      const bar = mk('span', `day-qbar${activeDays / MONTH_GOAL >= 0.55 ? ' hi' : ''}${activeDays >= MONTH_GOAL ? ' gold' : ''}`)
      bar.style.setProperty('--w', `${Math.min(100, Math.round((activeDays / MONTH_GOAL) * 100))}%`)
      bar.append(mk('em', '', `${activeDays} / ${MONTH_GOAL}`))
      b.append(bar)
      mc.append(mk('span', 'day-mc-i', MONTH_I[t0.getMonth()]), b)
      mc.title = t('Aktif gün: en az 10 dk çalıştığın ya da iş bitirdiğin gün')
      out.push(mc)
    }
    // Dönem görevleri ve sıradaki yıldız.
    const mul = { week: 5, month: 20, half: 120 }[kind]
    const qs = questsOf({ ...T, hours: T.secs / 3600 }, mul, false)
    const stars = qs.reduce((n, q) => n + q.stars, 0)
    const left = span - elapsed ? tn('{n} gün kaldı', span - elapsed) : t('bugün bitiyor')
    out.push(questList(qs, t(questT), kind === 'week' && stars < SHIELD_STARS ? `${left} · ${tn('kalkana {n} yıldız', SHIELD_STARS - stars)}` : left))
    // Kendi ligin: bu dönem, önceki dönemlerin tamamıyla (en çok 4) aynı tabloda.
    if (kind !== 'half') {
      const first = st.days.map(d => d.date).sort()[0]
      const items = [{ me: true, label: kind === 'week' ? t('Bu hafta') : t('Bu ay'), secs: T.secs }]
      for (let i = 1; i <= 4; i++) {
        const a = kind === 'week' ? addDays(start, -7 * i) : new Date(start.getFullYear(), start.getMonth() - i, 1)
        const b = kind === 'week' ? addDays(a, 6) : new Date(a.getFullYear(), a.getMonth() + 1, 0)
        if (!first || ymd(b) < first) break
        const n = Math.round((b - a) / 86400000) + 1
        const ps = total(Array.from({ length: n }, (_, k) => byDate.get(ymd(addDays(a, k)))).filter(Boolean)).secs
        const label = kind === 'month' ? a.toLocaleDateString(loc, { month: 'long' })
          : a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${b.toLocaleDateString(loc, { month: 'short' })}`
            : `${a.toLocaleDateString(loc, { day: 'numeric', month: 'short' })} – ${b.toLocaleDateString(loc, { day: 'numeric', month: 'short' })}`
        items.push({ label, secs: ps })
      }
      // Tek satır: geçen dönemin aynı uzunluğuyla karşılaştırma (süren hafta biten haftalarla yarıştırılmaz); bu dönem şimdiden
      // biten dönemlerin hepsini geçtiyse rekor notu.
      if (P) {
        const d = T.secs - P.secs, unit = kind === 'week' ? t('Geçen haftanın aynı günlerine') : t('Geçen ayın aynı günlerine')
        const cmp = mk('div', `day-cmp${d >= 60 ? ' up' : d <= -60 ? ' down' : ''}`)
        cmp.append(mk('span', '', d >= 60 ? t('{u} göre {d} fazla', { u: unit, d: dur(d) }) : d <= -60 ? t('{u} göre {d} az', { u: unit, d: dur(-d) }) : t('{u} göre aynı', { u: unit })),
          mk('b', '', d >= 60 ? '↑' : d <= -60 ? '↓' : '='))
        const rec = items.length > 1 && items.slice(1).every(x => T.secs > x.secs)
        if (rec) cmp.append(mk('em', '', kind === 'week' ? tn('son {n} haftanın en iyisi', items.length) : tn('son {n} ayın en iyisi', items.length)))
        out.push(cmp)
      }
    }
    // Adalar.
    const projects = projectsOf(rows)
    if (projects.length) out.push(islesOf(projects, true))
    // Rekorlar: dönemin en iyi günleri; hepsi aynı günse tek satır.
    const lived = slots.filter(s => s.row && !s.future)
    const top1 = f => lived.reduce((m, s) => (f(s.row) > (m ? f(m.row) : 0) ? s : m), null)
    const dname = s => s.d.toLocaleDateString(loc, { weekday: kind === 'half' ? 'short' : 'long', day: 'numeric', month: 'short' })
    const recs = [
      [top1(r => r.done), '🏆', t('En çok iş'), s => tn('{n} iş', s.row.done)],
      [top1(r => r.secs), '⏱️', t('En uzun mesai'), s => dur(s.row.secs)],
      [top1(r => r.commits), '🦪', t('En çok inci'), s => tn('{n} commit', s.row.commits)],
      [top1(r => r.add), '✍️', t('En çok yazılan'), s => t('+{n} satır', { n: num(s.row.add) })],
    ].filter(([s]) => s)
    if (recs.length) {
      const rec = mk('div', 'day-recs')
      rec.append(mk('div', 'day-label', t('Rekorlar')))
      const days = new Set(recs.map(([s]) => ymd(s.d)))
      if (days.size === 1 && recs.length > 1) {
        const row = mk('div', 'day-rec one')
        row.append(mk('i', '', '👑'), mk('b', '', t('{d} rekor günüydü', { d: dname(recs[0][0]) })))
        rec.append(row, mk('div', 'day-rec-v', recs.map(([s, , , v]) => v(s)).join(' · ')))
      } else for (const [s, ic, lb, v] of recs) {
        const row = mk('div', 'day-rec')
        row.append(mk('i', '', ic), mk('b', '', lb), mk('span', '', `${dname(s)} · ${v(s)}`))
        rec.append(row)
      }
      out.push(rec)
    }
    // Ayrıntılar ve vitrin: tek satır, dokununca pencere.
    const det = mk('span', '')
    det.append(mk('b', '', t('Ayrıntılar')), ` · ${t('bütün sayılar ve grafikler')}`) // sayılar üstteki özette; burada tekrar etmez
    out.push(rowBtn('day-row', { t: 'more' }, det, mk('em', '', '›')))
    const car = careerOf(st, info), tiers = car.reduce((n, b) => n + b.tier, 0)
    const vit = mk('span', '')
    vit.append(mk('b', '', t('🏅 Rozet vitrini')), ` · ${t('{a}/{b} kademe', { a: tiers, b: CAREER.length * 3 })}`)
    out.push(rowBtn('day-row', { t: 'badges' }, vit, mk('em', '', '›')))
    // Test için: kullanım sayıları panoya, oradan kullanıcı paylaşır (veri kendiliğinden gitmez; sunucu /weekly).
    if (kind === 'week') {
      const rep = mk('b', '', t('Haftalık raporu kopyala'))
      const copy = rowBtn('day-row', null, rep)
      copy.title = t('Açık kalma süresi ve onay sayıları (yalnızca sayılar) panoya kopyalanır')
      copy.addEventListener('click', async () => {
        let msg = t('Kopyalanamadı')
        try {
          const j = await (await fetch(`${memBase}/weekly`, { cache: 'no-store' })).json()
          if (j.ok) { await navigator.clipboard.writeText(String(j.text)); msg = t('Panoya kopyalandı ✓') }
        } catch (_e) { /* mesaj kalır */ }
        rep.textContent = msg
        setTimeout(() => { rep.textContent = t('Haftalık raporu kopyala') }, 1600)
      })
      out.push(copy)
    }
    ctx = { kind, slots, rows, T, P, qs, stars, projects, months, start, span, elapsed, t0, daySecs }
    return out
  }

  // Pencerelerin içi. Görev, ayrıntılar, adalar ve ada son çizilen dönemi (ctx) okur.
  const METRIC = { done: r => r.done || 0, commits: r => r.commits || 0, pushes: r => r.pushes || 0, tests: r => r.tests || 0, hours: r => (r.secs || 0) / 3600 }
  const PIDX = { hours: 0, done: 1, commits: 2 }
  const barsOf = (vals, labels, fmt) => {
    const w = mk('div', 'day-hours')
    const best = Math.max(0.0001, ...vals)
    const cls = vals.length === 7 ? ' wk' : vals.length <= 6 ? ' hy' : ' mo'
    const bars = mk('div', `day-bars${cls}`)
    vals.forEach((v, i) => {
      const col = mk('div', `day-bar${v ? '' : ' empty'}`)
      col.style.setProperty('--h', `${Math.round((v / best) * 100)}%`)
      col.style.setProperty('--bad', '0%')
      col.title = `${labels[i]} · ${fmt(v)}`
      bars.append(col)
    })
    const axis = mk('div', `day-axis${cls === ' mo' ? '' : cls}`)
    if (vals.length <= 7) for (const l of labels) axis.append(mk('span', '', l))
    else for (const n of [1, 8, 15, 22, vals.length]) axis.append(mk('span', '', String(n)))
    w.append(bars, axis)
    return w
  }
  const listOf = rows => { const w = mk('div', 'day-kv'); for (const [k, v] of rows) { const r = mk('div', ''); r.append(mk('span', '', k), mk('em', '', v)); w.append(r) } return w }
  const questSheet = (k, day) => {
    const c = ctx, q = c && c.qs.find(x => x.k === k)
    if (!q) return [mk('div', 'day-wait', t('Görev bulunamadı'))]
    const out = []
    const top = mk('div', 'day-sh-top')
    const tb = mk('div', '')
    tb.append(mk('b', '', t(q.t)), mk('span', '', `${t(QHOW[q.k])}${c.kind === 'day' ? '' : ` ${c.span - c.elapsed ? tn('{n} gün kaldı.', c.span - c.elapsed) : t('Bugün bitiyor.')}`}`))
    top.append(mk('span', 'day-qi big', QI[q.k]), tb)
    out.push(top)
    // Eşik patikası: üç yıldız, dolan çizgi.
    const max = q.tiers[2], tr = mk('div', 'day-track')
    const fl = mk('i', 'fl')
    fl.style.width = `${Math.min(1, q.v / max) * 90}%`
    tr.append(mk('i', 'ln'), fl)
    q.tiers.forEach((t, i) => {
      const m = mk('span', `m${q.v >= t ? ' got' : i === q.stars ? ' nx' : ''}`)
      m.style.left = `${5 + (90 * t) / max}%`
      m.append(mk('b', '', '★'), mk('span', '', fmtQ(q.k, t)))
      tr.append(m)
    })
    out.push(tr)
    const nb = mk('div', 'day-next static')
    const nt = mk('span', 'day-next-b')
    nt.append(mk('b', '', q.stars === 3 ? t('Üç yıldız da senin, sandık açıldı 🎁') : t('{x} sonra {ord} yıldız', { x: unitN(q.k, q.nextT - q.v), ord: t(ORD[q.stars]) })),
      mk('span', '', c.kind === 'week' ? `${tn('Bu hafta {n} yıldız', c.stars)} · ${c.stars >= SHIELD_STARS ? t('mercan kalkanı kazanıldı 🪸') : tn('kalkana {n} yıldız', SHIELD_STARS - c.stars)}` : t('Şu an {x}', { x: unitN(q.k, q.v) })))
    nb.append(nt)
    out.push(nb)
    // Nereden geldi: günlere (6 ayda aylara) ve adalara göre.
    if (c.kind === 'day') {
      const pi = PIDX[k]
      const pr = pi === undefined ? [] : (day.byProject || []).map(r => [r.project, pi === 0 ? (r.secs || 0) / 3600 : pi === 1 ? r.done || 0 : r.commits || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])
      if (pr.length) out.push(mk('div', 'day-label', t('Hangi adada')), listOf(pr.slice(0, 6).map(([n, v]) => [n, fmtQ(k, v)])))
    } else if (METRIC[k]) {
      if (c.kind === 'half') out.push(mk('div', 'day-label', t('Aylara göre')), barsOf(c.months.map(m => METRIC[k](m.t)), c.months.map(m => m.d.toLocaleDateString(loc, { month: 'short' })), v => fmtQ(k, v)))
      else {
        const vals = c.slots.map(s => (s.row && !s.future ? METRIC[k](s.row) : 0))
        out.push(mk('div', 'day-label', t('Günlere göre')), barsOf(vals, c.kind === 'week' ? WD.map(w => t(w)) : c.slots.map(s => s.d.toLocaleDateString(loc, { day: 'numeric', month: 'short' })), v => unitN(k, v)))
      }
      const pi = PIDX[k]
      if (pi !== undefined) {
        const pj = new Map()
        for (const r of c.rows) for (const [n, a] of Object.entries(r.p || {})) if (n !== '?') pj.set(n, (pj.get(n) || 0) + (pi === 0 ? a[0] / 3600 : a[pi]))
        const pr = [...pj].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])
        if (pr.length) out.push(mk('div', 'day-label', t('Hangi adada')), listOf(pr.slice(0, 6).map(([n, v]) => [n, fmtQ(k, v)])))
      }
    }
    const list = q.tiers.map(x => fmtQ(q.k, x)).join(' · ')
    out.push(mk('div', 'day-note', c.kind === 'day' ? t('Eşikler: {list}. Üç yıldızda sandık açılır.', { list }) : t('Eşikler: {list} (günlük görevin {n} katı). Üç yıldızda sandık açılır.', { list, n: { week: 5, month: 20, half: 120 }[c.kind] })))
    return out
  }
  const streakSheet = (v, info, streak) => {
    if (!info) return [mk('div', 'day-wait', t('⏳ Geçmiş günler hesaplanıyor…'))]
    const t0 = today0(), out = []
    const big = mk('div', 'day-sh-big')
    const bb = mk('div', '')
    bb.append(mk('b', 'fire', tn('{n} gün', streak)), mk('span', '', info.best > streak ? tn('En uzun serin: {n} gün', info.best) : streak ? t('En uzun serin bu. Her gün yeni rekor.') : t('Bugün bir iş bitir, seri başlasın.')))
    big.append(mk('span', 'day-flame', '🔥'), bb)
    out.push(big)
    const m = v.m || 0, base = new Date(t0.getFullYear(), t0.getMonth() + m, 1)
    const first = [...info.mark.keys()].sort()[0] || ymd(t0)
    const nav = mk('div', 'day-cal-nav')
    const prev = rowBtn('day-back', { ...v, m: m - 1 }, '‹'), nextB = rowBtn('day-back', { ...v, m: m + 1 }, '›')
    prev.disabled = ymd(new Date(base.getFullYear(), base.getMonth(), 0)) < first.slice(0, 7) + '-01'
    nextB.disabled = m >= 0
    const key = ymd(base).slice(0, 7), act = [...info.mark].filter(([k, f]) => f === 'f' && k.startsWith(key)).length
    nav.append(prev, mk('span', '', `${base.toLocaleDateString(loc, { month: 'long', year: 'numeric' })} · ${tn('{n} aktif gün', act)}`), nextB)
    out.push(nav, calOf(base.getFullYear(), base.getMonth(), info, t0, ''), mk('div', 'day-legend', t('🔥 iş yapılan gün · 🪸 kalkanın koruduğu gün')))
    const sh = mk('div', 'day-shield-box')
    const st = mk('span', '')
    st.append(mk('b', '', t('Mercan kalkanı ×{n}', { n: info.shields })), mk('span', '', t('İş yapmadığın bir günü seriden düşürmez. Haftalık görevlerde {goal} yıldız toplanan her hafta bir kalkan (en çok 2). Bu hafta {a}/{goal} yıldız.', { goal: SHIELD_STARS, a: info.weekStars })), mk('span', '', t('Her hafta iş yapmadığın ilk gün dinlenme günüdür: seriyi bozmaz, kalkan harcamaz.')))
    sh.append(mk('span', 'day-mc-i', '🪸'), st)
    out.push(sh)
    // Seri durakları: sıradaki durak üçüncü sırada.
    const ni = Math.max(0, MILES.findIndex(x => x > streak))
    const win = MILES.slice(Math.max(0, Math.min(ni - 2, MILES.length - 4)), Math.max(0, Math.min(ni - 2, MILES.length - 4)) + 4)
    const path = mk('div', 'day-path')
    for (const x of win) { const d = mk('span', streak >= x ? 'got' : x === MILES[ni] ? 'nx' : ''); d.append(mk('b', '', String(x)), mk('span', '', t(MILE_NAMES[x]))); path.append(d) }
    out.push(mk('div', 'day-label', t('Seri durakları')), path)
    const nm = MILES.find(x => x > streak)
    if (nm) out.push(mk('div', 'day-lg-sub', tn('{name} durağına {n} gün.', nm - streak, { name: t(MILE_NAMES[nm]) })))
    return out
  }
  const moreSheet = () => {
    const c = ctx
    if (!c) return []
    const { T, P } = c
    const out = []
    // Değişim yalnızca anlamlı bir tabanda: küçük sayılarda yüzde gürültüdür.
    const FLOOR = { secs: 3600, tokens: 1e5, add: 500 }
    const sts = mk('div', 'day-stats')
    const tile = (value, label, k, tip) => {
      const s = stat(value, label, '', '', tip)
      const p = P && (P[k] || 0) >= (FLOOR[k] || 10) ? delta(T[k], P[k]) : null
      if (p !== null) s.append(mk('small', `day-delta ${p > 0 ? 'up' : 'down'}`, `${p > 0 ? '▲' : '▼'} ${t('%{p}', { p: Math.abs(p) })}`))
      return s
    }
    sts.append(
      tile(T.secs >= 60 ? dur(T.secs) : '—', t('aktif çalışma'), 'secs', t('Oturum kayıtlarından; aynı anda çalışan oturumlar bir kez sayılır')),
      tile(num(T.tokens), t('token'), 'tokens', `Claude ${num(T.claude)} · Codex ${num(T.codex)} · Antigravity ${num(T.antigravity)}`),
      tile(String(T.done), t('iş bitti'), 'done'),
      tile(String(T.commits), t('commit'), 'commits', t('Çalışılan depoların git geçmişinden (committer tarihi, tüm dallar)')),
      tile(String(T.pushes), t('push'), 'pushes', t('Uzak dalı ilerleten push\'lar (git reflog); boşa giden push sayılmaz')),
      tile(T.add ? `+${num(T.add)}` : '0', t('satır'), 'add', T.rm ? t('−{n} satır silindi', { n: num(T.rm) }) : ''),
    )
    const sw = mk('div', 'day-stats-w')
    const rest = [T.tests ? tn('{n} test koşusu', T.tests) : '', T.sessions ? tn('{n} oturum', T.sessions) : '', T.fail ? tn('{n} sorunlu iş', T.fail) : '', t('günde ort. {d}', { d: dur(T.secs / Math.max(1, c.elapsed)) })].filter(Boolean)
    sw.append(sts, mk('div', 'day-stats-rest', rest.join(' · ')))
    out.push(sw)
    if (P) out.push(mk('div', 'day-foot', c.kind === 'week' ? t('Değişim: geçen haftanın aynı uzunluğuna göre; küçük sayılarda gösterilmez.') : t('Değişim: geçen ayın aynı uzunluğuna göre; küçük sayılarda gösterilmez.')))
    if (c.kind === 'half') {
      out.push(mk('div', 'day-label', t('Aylar')), listOf([...c.months].reverse().map(m => [m.d.toLocaleDateString(loc, { month: 'long' }),
        [m.t.secs >= 60 ? dur(m.t.secs) : '', m.t.done ? tn('{n} iş', m.t.done, { n: m.t.done.toLocaleString(loc) }) : ''].filter(Boolean).join(' · ')])))
      // Kaynakların ne kadar geriye gittiği: oturum kayıtları Claude Code'un sakladığı kadar, push git reflog'unda 90 gün.
      const first = c.rows.find(r => r.secs || r.tokens)
      const since = first ? new Date(`${first.date}T00:00`) : null
      out.push(mk('div', 'day-foot', [
        since && since > c.start ? t('En eski oturum kaydı {d}; öncesini Claude Code silmiş (süre, token, iş o günlerde yok).', { d: since.toLocaleDateString(loc, { day: 'numeric', month: 'long' }) }) : '',
        t('Commit\'ler git geçmişinden (merge hariç); push\'lar git reflog\'undan, 90 günden eskisi silinmiş olabilir.'),
      ].filter(Boolean).join(' ')))
    } else {
      const vals = c.slots.map(s => (s.future ? 0 : c.daySecs(s.row)))
      out.push(mk('div', 'day-label', t('Günlere göre çalışma')), barsOf(vals, c.kind === 'week' ? WD.map(w => t(w)) : c.slots.map(s => s.d.toLocaleDateString(loc, { day: 'numeric', month: 'short' })), v => dur(v)))
    }
    if (c.rows.some(r => r.est)) out.push(mk('div', 'day-foot', t('Pofy Bar kaydı olmayan günlerde iş sayısı oturum kayıtlarındaki isteklerinden hesaplandı.')))
    return out
  }
  const islesSheet = () => {
    const c = ctx
    if (!c) return []
    const all = Math.max(1, c.projects.reduce((n, r) => n + r.secs, 0)), top = Math.max(1, c.projects[0] ? c.projects[0].secs : 1)
    // En büyük 40 ada; geri kalanı tek satır (6 ayda yüzü aşan küçük klasör olabiliyor).
    const rest = c.projects.slice(40), restSecs = rest.reduce((n, r) => n + r.secs, 0)
    return [...c.projects.slice(0, 40).map(r => {
      const row = rowBtn('day-proj day-isle', { t: 'island', name: r.project, back: { t: 'isles' } })
      const tp = mk('div', 'day-proj-top')
      tp.append(mk('b', '', r.project), mk('span', '', [r.done ? `${r.done} ✓` : '', r.commits ? tn('{n} commit', r.commits) : ''].filter(Boolean).join(' · ')), mk('em', '', `${dur(r.secs)} · ${t('%{p}', { p: Math.round((r.secs / all) * 100) })}`))
      const bar = mk('div', 'day-proj-bar')
      bar.style.setProperty('--w', `${Math.max(3, Math.round((r.secs / top) * 100))}%`)
      row.append(tp, bar)
      return row
    }), ...(rest.length ? [mk('div', 'day-foot', tn('ve {n} küçük ada daha · toplam {d}', rest.length, { d: dur(restSecs) }))] : [])]
  }
  const islandSheet = name => {
    const c = ctx
    const r = c && c.projects.find(x => x.project === name)
    if (!r) return [mk('div', 'day-wait', t('Bu dönemde bu adada iş yok'))]
    const all = Math.max(1, c.projects.reduce((n, x) => n + x.secs, 0))
    const out = [mk('div', 'day-sub', t(`Bu ${NAMES[c.kind][1]} ada payı: %{p}`, { p: Math.round((r.secs / all) * 100) }))]
    const sts = mk('div', 'day-stats')
    sts.append(stat(dur(r.secs), t('süre')), stat(String(r.done), t('iş bitti')), stat(String(r.commits), t('commit')))
    out.push(sts)
    const at = rw => ((rw && rw.p && rw.p[name]) || [0, 0, 0])
    if (c.kind === 'half') out.push(mk('div', 'day-label', t('Aylara göre süre')), barsOf(c.months.map(m => c.slots.filter(s => s.row && s.d.getMonth() === m.d.getMonth() && s.d.getFullYear() === m.d.getFullYear()).reduce((n, s) => n + at(s.row)[0], 0) / 3600), c.months.map(m => m.d.toLocaleDateString(loc, { month: 'short' })), v => unitN('hours', v)))
    else out.push(mk('div', 'day-label', t('Günlere göre süre')), barsOf(c.slots.map(s => (s.future ? 0 : at(s.row)[0] / 3600)), c.kind === 'week' ? WD.map(w => t(w)) : c.slots.map(s => s.d.toLocaleDateString(loc, { day: 'numeric', month: 'short' })), v => unitN('hours', v)))
    return out
  }
  const badgesSheet = info => {
    const st = statsOf()
    if (!st || !st.ready) return [mk('div', 'day-wait', t('⏳ Geçmiş günler hesaplanıyor…'))]
    const out = [mk('div', 'day-sub', t('Geçmiş günlerin sayılarından; her rozetin üç kademesi var.'))]
    const grid = mk('div', 'day-vit')
    for (const b of careerOf(st, info)) {
      const e = mk('div', `day-vb${b.tier ? ' on' : ''}`)
      const nx = b.tiers[b.tier]
      const bar = mk('span', 'day-vb-bar')
      bar.style.setProperty('--w', `${nx ? Math.round(((b.val - (b.tier ? b.tiers[b.tier - 1] : 0)) / (nx - (b.tier ? b.tiers[b.tier - 1] : 0))) * 100) : 100}%`)
      const hd = mk('span', 'day-vb-h')
      hd.append(mk('i', '', b.i), mk('b', '', t(b.t)), mk('em', '', ROMAN[b.tier] || '—'))
      e.append(hd, bar, mk('span', 'day-vb-d', nx ? `${b.val.toLocaleString(loc)} / ${nx.toLocaleString(loc)} ${t(b.d)}` : `${b.val.toLocaleString(loc)} ${t(b.d)} · ${t('tamam')}`))
      grid.append(e)
    }
    out.push(grid)
    // Ay rozetleri: kayıtlı ilk aydan bu aya.
    const dates = st.days.map(d => d.date).sort(), t0 = today0()
    if (dates.length) {
      const f = new Date(`${dates[0]}T00:00`), mrow = mk('div', 'day-months')
      for (let d = new Date(f.getFullYear(), f.getMonth(), 1); d <= t0; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
        const key = ymd(d).slice(0, 7), n = st.days.filter(r => r.date.startsWith(key) && ACTIVE(r)).length
        const now = d.getMonth() === t0.getMonth() && d.getFullYear() === t0.getFullYear()
        const e = mk('span', `day-mb${n >= MONTH_GOAL ? ' on' : now ? ' now' : ''}`)
        e.title = `${d.toLocaleDateString(loc, { month: 'long', year: 'numeric' })}: ${tn('{n} aktif gün', n)}${n >= MONTH_GOAL ? ` · ${t('rozet kazanıldı')}` : now ? ` · ${t('sürüyor')}` : ''}`
        e.append(mk('i', '', MONTH_I[d.getMonth()]), mk('span', '', d.toLocaleDateString(loc, { month: 'short' })), mk('small', '', n >= MONTH_GOAL ? '✓' : `${n}/${MONTH_GOAL}`))
        mrow.append(e)
      }
      out.push(mk('div', 'day-label', t('Ay rozetleri · {n} aktif gün', { n: MONTH_GOAL })), mrow)
    }
    return out
  }
  // Koleksiyon pencereleri aqua-album.ts / aqua-decor.ts'te (window.pofyPlay); yoksa (eski paket) boş.
  const playSheet = k => { try { return (window.pofyPlay && window.pofyPlay[k]) ? window.pofyPlay[k]() : [] } catch (_e) { return [] } }
  // Koleksiyon: Bugün durağının en altındaki tek satır (UX planı Faz 2), her sekmede aynı. Haplar yazılı ve sayılı; basınca
  // pencere kabuğun ikinci seviyesinde açılır (Günün özeti sekmesinde, ‹ ile Bugün'e döner). İnci sayısı albümün içinde.
  const collection = () => {
    const P = window.pofyPlay
    if (!P || !P.ready()) return []
    const c = P.counts(), fr = P.fresh()
    const go = v => e => { e.stopPropagation(); S?.open('bugun', 'ozet'); goView(v) }
    const pill = (label, n, v, tip) => {
      const b = mk('button', '')
      b.type = 'button'
      b.append(document.createTextNode(label))
      if (n) b.append(mk('small', '', n))
      if (tip) b.title = tip
      if (v) b.addEventListener('click', go(v))
      return b
    }
    const out = [mk('b', '', t('Koleksiyon')), pill(t('Albüm'), t('{a}/{b}', { a: c.album, b: c.albumOf }), { t: 'album' }, t('{a}/{b} kılık', { a: c.album, b: c.albumOf }))]
    if (P.seaSheet) {
      const se = pill(t('Denizin'), c.own ? t('{a}/{b}', { a: c.own, b: c.ownOf }) : '', { t: 'sea' }, c.own ? t('{a}/{b} süs, {p} dipte', { a: c.own, b: c.ownOf, p: c.placed }) : t('süs kazanınca buraya gelir'))
      if (fr) { const d = mk('i', 'day-dot', ''); d.title = t('Yeni süs'); se.append(d) }
      out.push(se)
    }
    // Güven defteri (aqua-trust.ts): izin kararların proje × iş türüne göre.
    if (P.trustSheet) out.push(pill(t('Güven defteri'), P.trustN() ? String(P.trustN()) : '', { t: 'trust' }, P.trustN() ? t('{n} iş türü', { n: P.trustN() }) : t('izin kararların')))
    // Hafıza (aqua-memory.ts): Pofy'lerin projelerde hatırladıkları (Claude hafıza notları), unut / düzelt.
    if (P.memorySheet) out.push(pill(t('Hafıza'), P.memoryN() ? String(P.memoryN()) : '', { t: 'memory' }, P.memoryN() ? t('{n} not', { n: P.memoryN() }) : t('Pofy’lerin hatırladıkları')))
    // Geçmiş (aqua-search.ts): bütün konuşmalarda arama.
    if (P.searchSheet) out.push(pill(t('Geçmiş'), '', { t: 'search' }, t('bütün konuşmalarda ara')))
    // Ses (aqua-juice.ts): karar anında yumuşak nota; cihaz başına, kapalı başlar. Hap durumu yazar.
    if (P.setSound) {
      const snd = pill(t('Ses'), P.sound() ? t('açık') : t('kapalı'), null, P.sound() ? t('Kararlarda yumuşak nota · kapat') : t('Kararlarda yumuşak nota · aç'))
      snd.setAttribute('aria-pressed', String(!!P.sound()))
      snd.addEventListener('click', e => { e.stopPropagation(); P.setSound(!P.sound()); sig = ''; render(lastDay) })
      out.push(snd)
    }
    return out
  }
  const SHEET_T = { quest: v => t((QUESTS.find(q => q.k === v.k) || {}).t || 'Görev'), streak: () => t('Seri'), more: () => t('Ayrıntılar'), isles: () => t('Adalar'), island: v => v.name, badges: () => t('Rozet vitrini'), album: () => t('Albüm'), sea: () => t('Denizin'), trust: () => t('Güven defteri'), memory: () => t('Hafıza'), search: () => t('Geçmiş') }
  const sheetOf = (v, day, info, streak) => v.t === 'quest' ? questSheet(v.k, day) : v.t === 'streak' ? streakSheet(v, info, streak) : v.t === 'more' ? moreSheet()
    : v.t === 'isles' ? islesSheet() : v.t === 'island' ? islandSheet(v.name) : v.t === 'badges' ? badgesSheet(info) : v.t === 'album' ? playSheet('albumSheet') : v.t === 'sea' ? playSheet('seaSheet') : v.t === 'trust' ? playSheet('trustSheet') : v.t === 'memory' ? playSheet('memorySheet') : v.t === 'search' ? playSheet('searchSheet') : []

  // Kutlamalar (Duolingo'nun ders sonu ekranı gibi, Pofyland'in üstünde tam ekran, sırayla): hafta kapandı,
  // seri durağı. Her biri bir kez; görülenler hatırlanır. Kart açıkken denetlenir (Pofyland'i kendiliğinden kapatmaz).
  const celQ = []
  let celEl = null
  const countUp = (b, n, fmt) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { b.textContent = fmt(n); return }
    const s0 = performance.now()
    const step = t => { const k = Math.min(1, (t - s0) / 900); b.textContent = fmt(Math.round(n * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step) }
    requestAnimationFrame(step)
  }
  const celShow = () => {
    const c = celQ.shift()
    if (!c) { if (celEl) celEl.remove(); celEl = null; return }
    if (!celEl) {
      celEl = mk('div')
      celEl.id = 'daycel'
      celEl.setAttribute('role', 'dialog')
      celEl.setAttribute('aria-modal', 'true')
      celEl.addEventListener('pointerenter', () => native({ hot: true }))
      celEl.addEventListener('pointerleave', () => native({ hot: false }))
      document.body.append(celEl)
    }
    const box = mk('div', 'cel-box')
    const pic = mk('div', 'cel-pofy')
    pic.innerHTML = c.flame ? '<span class="cel-flame">🔥</span>' : pofySvg(132, 'yay')
    box.append(pic, mk('div', 'cel-k', c.eyebrow), mk('h2', '', c.title))
    if (c.text) box.append(mk('p', '', c.text))
    if (c.tri) {
      const tri = mk('div', 'cel-tri')
      for (const [l, n, fmt, tone] of c.tri) { const d = mk('div', `cel-t ${tone}`), b = mk('b', '', fmt(0)); d.append(mk('small', '', l), b); tri.append(d); countUp(b, n, fmt) }
      box.append(tri)
    }
    if (c.bar) { const r = mk('div', 'cel-rank'), x = mk('div', 'cel-bar'); r.append(mk('span', '', c.bar.label)); x.style.setProperty('--w', c.bar.w); r.append(x); box.append(r) }
    if (c.loot) { const l = mk('div', `cel-loot${c.loot.on ? ' on' : ''}`); l.append(mk('span', 'cel-chest', c.loot.on ? '🪸' : '🎁'), mk('span', '', c.loot.text)); box.append(l) }
    const go = mk('button', 'cel-go', celQ.length ? t('Devam') : t('Tamam'))
    go.type = 'button'
    go.addEventListener('click', e => { e.stopPropagation(); celShow() })
    box.append(go)
    celEl.replaceChildren(box)
    go.focus({ preventScroll: true })
  }
  const celebrate = c => { celQ.push(c); if (!celEl) celShow(); else { const go = celEl.querySelector('.cel-go'); if (go) go.textContent = t('Devam') } }
  const celCheck = (st, streak) => {
    if (!open || !st) return
    const by = new Map(st.days.map(d => [d.date, d]))
    const weekT = a => total(Array.from({ length: 7 }, (_, i) => by.get(ymd(addDays(a, i)))).filter(Boolean))
    const ws = monday(today0()), lw = addDays(ws, -7), first = st.days.map(d => d.date).sort()[0] || ''
    // Hafta kapandı: geçen haftanın sonuç ekranı, yeni haftanın ilk açılışında.
    if (lsGet('pofyWeekSeen') !== ymd(lw)) {
      lsSet('pofyWeekSeen', ymd(lw))
      const T = weekT(lw), secs = T.secs
      if (secs > 0 || T.done > 0) {
        const past = Array.from({ length: 7 }, (_, i) => addDays(lw, -7 * (i + 1))).filter(a => ymd(addDays(a, 6)) >= first).map(a => weekT(a).secs)
        const rec = past.some(p => p > 0) && past.every(p => secs > p), prev = past[0] || 0
        const stars = weekStars(T)
        celebrate({
          eyebrow: `${lw.toLocaleDateString(loc, { day: 'numeric', month: 'short' })} – ${addDays(lw, 6).toLocaleDateString(loc, { day: 'numeric', month: 'short' })}`,
          title: rec ? t('Rekor hafta!') : t('Hafta kapandı'),
          text: prev ? (secs >= prev ? t('Önceki haftanın {x} katı.', { x: (secs / prev).toLocaleString(loc, { maximumFractionDigits: 1 }) }) : t('Önceki hafta {d} çalıştın. Bu hafta yeni bir şans.', { d: dur(prev) })) : '',
          tri: [[t('İŞ'), T.done, v => v.toLocaleString(loc), 'gold'], [t('ODAK'), T.secs, v => (v >= 3600 ? t('{h} sa', { h: Math.floor(v / 3600) }) : dur(v)), 'teal'],
            [t('KUSURSUZ'), T.done + T.fail ? Math.round((T.done / (T.done + T.fail)) * 100) : 0, v => (T.done + T.fail ? t('%{p}', { p: v }) : '—'), 'green']],
          loot: stars >= SHIELD_STARS ? { on: true, text: tn('{n} yıldız · Mercan kalkanı kazandın', stars) } : { on: false, text: tn('{n} yıldız · kalkan için {goal} gerekiyordu', stars, { goal: SHIELD_STARS }) },
        })
      }
    }
    // Seri durağı: 7, 14, 30… güne ilk varışta. İlk açılışta bugüne kadarkiler sessizce görülmüş sayılır.
    const ms = MILES.filter(x => streak >= x).pop() || 0, sm = lsGet('pofyStreakMile')
    if (sm === null || ms < Number(sm)) lsSet('pofyStreakMile', String(ms))
    else if (ms > Number(sm)) {
      lsSet('pofyStreakMile', String(ms))
      const nm = MILES.find(x => x > ms)
      celebrate({ flame: true, eyebrow: t('{name} durağı', { name: t(MILE_NAMES[ms]) }), title: t('{n} günlük seri!', { n: ms }), text: nm ? tn('Sıradaki durak {name}: {n} gün.', nm - streak, { name: t(MILE_NAMES[nm]) }) : t('Bir yıl. Efsane.') })
    }
  }

  // Plan limitleri başlıkta günün özetinden ayrı bir hap: ajan başına en dar penceresinde kalan pay; tıklayınca kendi kartı
  // (her pencerenin çubuğu ve ne zaman yenileneceği). Günün özetiyle aynı cam ve davranış (Esc, dışına tıklama kapatır).
  // Kart artık Bugün durağının "Limitler" sekmesi (kabuk); hap yalnızca o sekmeyi açar / kapatır.
  let limSig = '', limOpen = false
  const limEl = mk('div')
  limEl.id = 'lims'
  limEl.hidden = true
  const limLine = mk('button', 'day-line')
  limLine.type = 'button'
  limLine.dataset.sheet = 'bugun:limitler'
  const limCard = mk('div', 'day-card')
  limCard.id = 'limc'
  limCard.append(mk('p', 'day-wait', t('Plan limitleri bir oturum açılınca görünür.')))
  limEl.append(limLine)
  limEl.addEventListener('pointerenter', () => native({ hot: true }))
  limEl.addEventListener('pointerleave', () => native({ hot: false }))
  limEl.addEventListener('dblclick', e => e.stopPropagation())
  const setLimOpen = on => {
    limEl.classList.toggle('open', on)
    limLine.title = on ? t('Plan limitlerini kapat') : t('Plan limitleri')
  }
  limLine.addEventListener('click', e => { e.stopPropagation(); S?.toggle('bugun', 'limitler') })
  const renderLims = () => {
    const lims = limitsOf() || []
    const next = JSON.stringify([lims, Math.floor(Date.now() / 60000)])
    if (next === limSig) return
    limSig = next
    limEl.hidden = !lims.length
    if (limEl.hidden) return
    // Kapalı hap küçük (13 Kas 2026: limit kalsın ama minimize) ama her ajan hep görünür (14 Kas 2026, kullanıcı: Codex ve
    // Claude limitini her zaman görmeliyim, Antigravity de): ajan başına simge + en dar penceresinde kalan yüzde, "LİMİT"
    // yazısı ve ok yok; renk yalnızca ≤40'ta. Verisi henüz olmayan ajan (Antigravity kapalıyken) soluk simge ve "–".
    limLine.replaceChildren()
    const said = []
    for (const a of lims) {
      const low = (a.limits || []).reduce((m, l) => (m && m.left <= l.left ? m : l), null)
      const chip = mk('span', `lim-a${!low ? ' none' : low.left <= 20 ? ' bad' : low.left <= 40 ? ' warn' : ''}`)
      const ic = mk('img')
      ic.src = `agent-${a.agent}.png`
      ic.alt = ''
      chip.append(ic, mk('b', '', low ? t('%{p}', { p: low.left }) : '–'))
      limLine.append(chip)
      said.push(low ? `${AGENTS[a.agent] || a.agent} ${t('%{p}', { p: low.left })} (${low.label})` : `${AGENTS[a.agent] || a.agent} –`)
    }
    limLine.setAttribute('aria-label', t('Plan limitleri: {list}', { list: said.join(', ') }))

    // Kapatma kabuğun başlığında (✕); burada yalnızca bölüm adı.
    const head = mk('div', 'day-label', t('Plan limitleri · kalan pay'))
    // Ajan başına bir satır; her pencere (5 saat, 7 gün) kalan payın çubuğu ve ne zaman yenileneceği.
    const lim = mk('div', 'day-lims')
    for (const a of lims) {
      const row = mk('div', `day-lim${a.limits ? '' : ' none'}`)
      const who = mk('div', 'day-lim-who')
      const ic = mk('img')
      ic.src = `agent-${a.agent}.png`
      ic.alt = ''
      who.append(ic, mk('b', '', AGENTS[a.agent] || a.agent))
      row.append(who)
      if (!a.limits) row.append(mk('span', 'day-lim-no', a.agent === 'antigravity' ? t('uygulaması açılınca görünür') : t('oturum açılınca görünür')))
      else {
        const ws = mk('div', 'day-lim-ws')
        for (const l of a.limits) {
          const w = mk('div', `day-lim-w${l.left <= 20 ? ' bad' : l.left <= 40 ? ' warn' : ''}`)
          w.title = l.reset ? t('{w} penceresi {at}\'de yenilenir', { w: l.label, at: `${clock(l.reset)}${l.reset - Date.now() > 86400000 ? ` (${new Date(l.reset).toLocaleDateString(loc, { weekday: 'short' })})` : ''}` }) : l.label
          const top = mk('div', 'day-lim-top')
          top.append(mk('span', '', l.label), mk('b', '', t('%{p}', { p: l.left })))
          const bar = mk('div', 'day-lim-bar')
          bar.style.setProperty('--w', `${l.left}%`)
          w.append(top, bar, mk('div', 'day-lim-r', l.reset ? t('{d} sonra yenilenir', { d: until(l.reset) }) : ''))
          ws.append(w)
        }
        row.append(ws)
      }
      lim.append(row)
    }

    limCard.replaceChildren(head, lim)
    setLimOpen(limOpen)
  }

  // Dil ayarı (özet kartının başlığında küçük küre): Otomatik (sistem) / Türkçe / English. Tercih sunucuda (/lang);
  // seçince pofySetLang kaydedip sayfayı yeniden yükler. Stili aqua.html'de değil burada (birkaç satır).
  const LANGS = [['auto', 'Otomatik (sistem)'], ['tr', 'Türkçe'], ['en', 'English']]
  let langPref = null, langOn = false
  fetch(`${memBase}/lang`, { cache: 'no-store' }).then(r => r.json()).then(j => { langPref = j.pref || 'auto' }).catch(() => {})
  const langCss = mk('style')
  langCss.textContent = `
  #dayc .day-lang { position: relative; flex: none; }
  #dayc .day-lang-b { width: 20px; height: 20px; border: 0; padding: 0; border-radius: 50%; display: grid; place-items: center; color: var(--ink-body); background: none; cursor: pointer; }
  #dayc .day-lang-b:hover, #dayc .day-lang.on .day-lang-b { color: var(--ink); background: var(--frost); }
  #dayc .day-lang-m { position: absolute; right: 0; top: calc(100% + 6px); z-index: 5; min-width: 150px; padding: 4px; border-radius: 12px; background: #111b1e; box-shadow: 0 0 0 1px #75adb66b, 0 10px 28px #00000080; }
  #dayc .day-lang:not(.on) .day-lang-m { display: none; }
  #dayc .day-lang-m button { display: flex; justify-content: space-between; gap: 10px; width: 100%; padding: 6px 9px; border: 0; border-radius: 8px; font: inherit; font-size: 12px; text-align: left; color: var(--ink-body); background: none; cursor: pointer; }
  #dayc .day-lang-m button:hover { color: var(--ink); background: #f4fbfc12; }
  #dayc .day-lang-m button[aria-checked="true"] { color: var(--ink); }
  #dayc .day-lang-m button[aria-checked="true"]::after { content: '✓'; color: var(--eyebrow); }
  #dayc :is(.day-lang-b, .day-lang-m button):focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  /* Dönem seçici ince metin sekmesi: üstteki Olanlar / Günün özeti / Limitler hapıyla üst üste iki hap çubuğu olmasın. */
  :is(#day, #dayc) .day-tabs .day-tab { flex: none; padding: 0 2px; border-radius: 0; background: none; color: var(--ink-body); box-shadow: inset 0 -2px 0 transparent; }
  :is(#day, #dayc) .day-tabs .day-tab.on { font-weight: 600; color: var(--ink); background: none; box-shadow: inset 0 -2px 0 var(--eyebrow); }
  :is(#day, #dayc) .day-tabs { gap: 18px; padding: 0; background: none; border-radius: 0; }
  #dayc .day-lang-b { width: auto; min-width: 28px; height: 22px; padding: 0 6px; border-radius: 999px; font: inherit; font-size: 10.5px; font-weight: 600; letter-spacing: .06em; box-shadow: inset 0 0 0 1px #9fdde62e; }
  /* Hafta şeridi: günlük süre çubukları. */
  :is(#day, #dayc) .day-wk.bars { align-items: end; }
  :is(#day, #dayc) .day-wk.bars .day-wd small { min-height: 11px; }
  :is(#day, #dayc) .day-wbar { position: relative; display: flex; align-items: flex-end; width: 100%; max-width: 28px; height: 46px; border-radius: 6px; background: rgb(239 250 250 / .05); overflow: hidden; }
  :is(#day, #dayc) .day-wbar i { display: block; width: 100%; height: var(--h); border-radius: 6px; background: rgb(159 221 230 / .4); }
  :is(#day, #dayc) .day-wbar.lit i { background: rgb(159 221 230 / .62); }
  :is(#day, #dayc) .day-wbar.best i { background: var(--eyebrow); }
  :is(#day, #dayc) .day-wbar.today { box-shadow: inset 0 0 0 1.5px var(--eyebrow); }
  :is(#day, #dayc) .day-wbar.fut { background: none; box-shadow: inset 0 0 0 1px rgb(117 173 182 / .18); }
  :is(#day, #dayc) .day-wbar em { position: absolute; inset: auto 0 4px; font-style: normal; font-size: 11px; text-align: center; }
  :is(#day, #dayc) .day-qmore { appearance: none; display: block; margin: 4px 0 0 36px; min-height: 32px; text-align: left; padding: 0 2px; border: 0; background: none; font: inherit; font-size: 11.5px; font-weight: 500; color: var(--eyebrow); cursor: pointer; }
  :is(#day, #dayc) .day-qmore:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  @media (pointer: coarse) { :is(#day, #dayc) .day-qmore { min-height: 44px; font-size: 13px; } }
  /* Geçen döneme göre tek satır (eski lig tablosunun yerine). */
  :is(#day, #dayc) .day-cmp { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; margin-top: 14px; font-size: 12px; color: var(--ink-body); }
  :is(#day, #dayc) .day-cmp b { font-weight: 600; color: var(--ink-body); }
  :is(#day, #dayc) .day-cmp.up b { color: #7fe0a8; } :is(#day, #dayc) .day-cmp.down b { color: #ffb4ab; }
  :is(#day, #dayc) .day-cmp em { font-style: normal; font-size: 11px; color: var(--gold); }
  @media (pointer: coarse) { :is(#day, #dayc) .day-wbar { height: 56px; } :is(#day, #dayc) .day-cmp { font-size: 13.5px; } #dayc .day-lang-b { height: 36px; min-width: 40px; font-size: 12px; } }
  @media (pointer: coarse) { #dayc .day-lang-b { min-width: 40px; height: 40px; } #dayc .day-lang-m button { min-height: 40px; font-size: 14px; } }`
  document.head.append(langCss)
  addEventListener('click', e => { if (langOn && !(e.target.closest && e.target.closest('.day-lang'))) { langOn = false; for (const w of document.querySelectorAll('#dayc .day-lang')) w.classList.remove('on') } }, true)
  const langBtn = () => {
    const w = mk('div', `day-lang${langOn ? ' on' : ''}`), cur = langPref || 'auto'
    const b = mk('button', 'day-lang-b')
    b.type = 'button'
    b.title = `${t('Dil')}: ${t((LANGS.find(x => x[0] === cur) || LANGS[0])[1])}`
    b.setAttribute('aria-haspopup', 'menu')
    b.setAttribute('aria-expanded', String(langOn))
    b.textContent = (cur !== 'auto' ? cur : loc.slice(0, 2)).toUpperCase() // yazılı: TR / EN (yalnız küre ne olduğunu söylemiyordu)
    b.addEventListener('click', e => { e.stopPropagation(); langOn = !langOn; w.classList.toggle('on', langOn); b.setAttribute('aria-expanded', String(langOn)) })
    const m = mk('div', 'day-lang-m')
    m.setAttribute('role', 'menu')
    for (const [k, l] of LANGS) {
      const o = mk('button', '', t(l))
      o.type = 'button'
      o.setAttribute('role', 'menuitemradio')
      o.setAttribute('aria-checked', String(k === cur))
      o.addEventListener('click', e => { e.stopPropagation(); langOn = false; w.classList.remove('on'); if (k !== cur || !langPref) window.pofySetLang?.(k) })
      m.append(o)
    }
    w.append(b, m)
    return w
  }

  // Bugün olanlar (Sen yokken, son bitenler): yol haritası kartı çizer (roadmap.js, window.pofyToday). Kart hangi sekmede olursa
  // olsun günün son verisinden kurulur; veri değişince 'pofy-today' olayı gider.
  const doneList = day => {
    const items = Array.isArray(day.items) ? day.items : []
    const awR = window.pofyAwayRecap?.range()
    // Son biten işler (en çok 20): ne, nerede, ne kadar sürdü; tıklayınca oturumu. Sen yokken bitenler solda ince çizgiyle.
    const list = mk('div', 'day-list')
    if (items.length) list.append(mk('div', 'day-label', t('Son bitenler')))
    for (const i of items.slice(0, 20)) {
      const yok = awR && i.end > awR.from && i.end <= awR.to
      const row = mk(i.link ? 'button' : 'div', `day-item${i.result === 'oops' ? ' bad' : i.result === 'yay' ? ' ok' : ''}${yok ? ' yok' : ''}`)
      if (yok) row.title = t('Sen yokken bitti')
      if (i.link) { row.type = 'button'; row.title = yok ? `${t('Sen yokken bitti')} · ${t('Oturumuna git')}` : t('Oturumuna git'); row.addEventListener('click', e => { e.stopPropagation(); native({ open: i.link }) }) }
      const icon = mk('span', 'day-ico', i.result === 'yay' ? '✓' : i.result === 'oops' ? '✗' : '■')
      const body = mk('div', 'day-item-body')
      const ask = clean(i.ask)
      body.append(mk('div', 'day-ask', ask ? `“${ask.length > 140 ? `${ask.slice(0, 139)}…` : ask}”` : t('İş turu')))
      const meta = [i.project, i.start && i.end > i.start ? dur((i.end - i.start) / 1000) : '', clock(i.end), ...(i.tags || []).map(x => TAG[x] && t(TAG[x])).filter(Boolean)].filter(Boolean)
      body.append(mk('div', 'day-meta', meta.join(' · ')))
      row.append(icon, body)
      list.append(row)
    }
    return items.length ? list : null
  }
  window.pofyToday = close => ({ away: window.pofyAwayRecap?.node(close) || null, done: lastDay ? doneList(lastDay) : null })
  // Günün ölçüleri (saatler, adalar, en uzun iş): Hafta ve Ay'daki gibi bu kartta; Bugün'de Ayrıntılar'ın altında.
  const dayMeasures = day => {
    const items = Array.isArray(day.items) ? day.items : []
    // Saatlere göre biten işler: gece yarısından şimdiye, her saat bir çubuk (sorunlular kırmızı).
    const startMs = day.start || new Date().setHours(0, 0, 0, 0)
    const nowH = Math.max(1, Math.min(24, Math.ceil((Date.now() - startMs) / 3600000)))
    const from = Math.max(0, Math.min(nowH - 8, Math.min(...items.map(i => Math.floor((i.end - startMs) / 3600000)), nowH - 1)))
    const bins = Array.from({ length: nowH - from }, () => ({ ok: 0, bad: 0 }))
    for (const i of items) {
      const h = Math.floor((i.end - startMs) / 3600000) - from
      if (h >= 0 && h < bins.length) bins[h][i.result === 'oops' ? 'bad' : 'ok']++
    }
    const peak = Math.max(1, ...bins.map(b => b.ok + b.bad))
    const peakK = bins.findIndex(b => b.ok + b.bad === peak && peak > 1)
    const hours = mk('div', 'day-hours')
    const bars = mk('div', 'day-bars')
    bins.forEach((b, k) => {
      const col = mk('div', 'day-bar')
      const n = b.ok + b.bad
      col.title = `${String(from + k).padStart(2, '0')}:00 · ${tn('{n} iş', n)}`
      col.style.setProperty('--h', `${Math.round((n / peak) * 100)}%`)
      col.style.setProperty('--bad', `${n ? Math.round((b.bad / n) * 100) : 0}%`)
      if (!n) col.classList.add('empty')
      if (k === peakK) { col.classList.add('peak'); col.append(mk('i', '', '👑')) }
      if (k === bins.length - 1) col.classList.add('now')
      bars.append(col)
    })
    const axis = mk('div', 'day-axis')
    for (const h of [from, Math.round((from + nowH) / 2), nowH]) axis.append(mk('span', '', `${String(Math.min(24, h)).padStart(2, '0')}:00`))
    hours.append(mk('div', 'day-label', peakK >= 0 ? tn('Saatlere göre · en verimli {h}:00 ({n} iş)', peak, { h: String(from + peakK).padStart(2, '0') }) : t('Saatlere göre')), bars, axis)

    // Adalar: bugün zamanın nereye gittiği (projeler birbirine rakip değil).
    const projects = (day.byProject || []).filter(r => r.done || r.fail || r.commits || r.tests || r.secs)
      .sort((a, b) => (b.secs || 0) - (a.secs || 0) || (b.done || 0) - (a.done || 0)).map(r => ({ ...r, secs: r.secs || 0 }))
    const proj = projects.length ? islesOf(projects, false) : null

    // En uzun iş: günün en büyüğü.
    const longest = items.filter(i => i.start && i.end > i.start).sort((a, b) => (b.end - b.start) - (a.end - a.start))[0]
    const foot = longest && (longest.end - longest.start) >= 120000
      ? mk('div', 'day-foot', t('En uzun iş: {d} · {p}', { d: dur((longest.end - longest.start) / 1000), p: longest.project }))
      : null

    return [...(items.length ? [hours] : []), ...(proj ? [proj] : []), ...(foot ? [foot] : [])]
  }
  const render = day => {
    if (!day) return
    lastDay = day
    const items = Array.isArray(day.items) ? day.items : []
    const use = usageOf()
    const mems = roots.map(r => [r, memOf(r)]).filter(([, m]) => m && typeof m === 'object' && m.notes.length)
    // Seri ve kalkanlar geçmiş günlerden: kart açıkken ya da henüz hiç gelmediyse istenir.
    if (range !== 'day' || open || !stats) statsOf()
    const aw = window.pofyAwayRecap // "Sen yokken" kutusu (away.js)
    const next = JSON.stringify([range, view, aw?.sig(), statsVer, memVer, use, roots, day.done, day.fail, day.commits, day.tests, day.pushes, day.files, day.sessions, day.secs, day.streak, open, (day.byProject || []).length, items.map(i => i.id), Math.floor(Date.now() / 60000), window.pofyPlay ? [window.pofyPlay.counts(), window.pofyPlay.fresh()] : 0])
    if (next === sig) return
    sig = next
    dispatchEvent(new Event('pofy-today'))
    const any = day.done || day.fail || day.commits || day.tests || day.pushes || items.length || day.sessions || mems.length || aw?.sig()
    el.hidden = !any
    if (!any) return
    // Çalışma: oturum kayıtlarından aktif süre (aynı anda çalışan oturumlar çift sayılmaz); yoksa biten işlerin süreleri.
    const secs = use ? use.activeSecs : day.secs || 0
    const st = stats && stats.ready ? stats : null
    const todayOn = !!(day.done || secs >= 600)
    const info = st ? streakOf(st, todayOn) : null
    const streak = Math.max(day.streak || 0, info ? info.streak : 0)
    const said = [t('Bugün'), day.done ? tn('{n} iş bitti', day.done, { n: `${day.done}${day.capped ? '+' : ''}` }) : '', day.fail ? tn('{n} sorunlu', day.fail) : '', secs >= 60 ? t('{d} çalışma', { d: dur(secs) }) : ''].filter(Boolean).join(', ')
    line.setAttribute('aria-label', said)
    // Oyun durumu: görevler, rozetler.
    const projects0 = (day.byProject || []).filter(r => r.done || r.fail || r.commits || r.tests || r.secs)
    const startMs0 = day.start || new Date().setHours(0, 0, 0, 0)
    const hourOf = ms => new Date(ms).getHours()
    const human = (use && use.calls) || {} // insanın kararları: /usage (Mac penceresinin günü Pofy Bar'dan gelir, bu sayılar orada yok)
    const g = {
      ...day, ...human, hours: secs / 3600, combo: comboOf(items), projects: projects0.length,
      calls: (human.kept || 0) + (human.planFirst || 0) + (human.clears || 0),
      longest: Math.max(0, ...items.filter(i => i.start && i.end > i.start).map(i => (i.end - i.start) / 1000)),
      early: items.some(i => i.end >= startMs0 && i.result !== 'oops' && hourOf(i.end) >= 5 && hourOf(i.end) < 8),
    }
    const earned = BADGES.filter(b => b.ok(g))
    // Oyun katmanı (aqua-play.ts): bugünün rozetleri ve seri dip süslerini kazandırır (bir kez kazanılan kalır).
    try { window.pofyPlay?.earn(earned.map(b => b.id), streak) } catch (_e) { /* oyun katmanı özeti durdurmasın */ }
    if (seen.day !== todayKey()) seen = { day: todayKey(), badges: earned.map(b => b.id) } // gün açılışı: kutlama yok
    const fresh = new Set(earned.map(b => b.id).filter(id => !seen.badges.includes(id)))
    // Kapalı hap yazılıdır (13 Kas 2026, UX planı Faz 1): "Bugün · 178 iş · 1 sorun". Seri, süre ve saatlik grafik kartın
    // içinde; simge-sayı dizisi ("172 ✓ 1 ✗ 🔥34 ▁▃") yeni gelen için okunmuyordu. Telefonda da aynı.
    line.replaceChildren(mk('span', 'day-k', t('Bugün')))
    line.append(mk('span', 'day-n ok', day.done ? tn('{n} iş', day.done).replace(String(day.done), `${day.done}${day.capped ? '+' : ''}`) : t('henüz iş yok')))
    if (day.fail) line.append(mk('span', 'day-n bad', tn('{n} sorun', day.fail)))
    line.insertAdjacentHTML('beforeend', '<svg class="day-chev" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4 5 6.5 7.5 4"/></svg>')

    // Başlık: gün ve kısa bir cümle.
    const head = mk('div', 'day-head')
    const tabs = mk('div', 'day-tabs')
    tabs.setAttribute('role', 'tablist')
    for (const [k, lb] of [['day', 'Gün'], ['week', 'Hafta'], ['month', 'Ay'], ['half', '6 ay']]) {
      const tb = mk('button', `day-tab${range === k ? ' on' : ''}`, t(lb))
      tb.type = 'button'
      tb.setAttribute('role', 'tab')
      tb.setAttribute('aria-selected', String(range === k))
      tb.addEventListener('click', e => {
        e.stopPropagation()
        range = k
        view = null
        try { localStorage.setItem('pofyDayRange', k) } catch (_e) { /* yalnızca bu oturum */ }
        sig = ''
        render(lastDay)
      })
      tabs.append(tb)
    }
    foot.replaceChildren(...collection())
    const sub = mk('div', 'day-sub')
    // Açık pencere kabuğun ikinci seviyesidir: başlıkta ‹ ve pencerenin adı (kabuk çizer), kapatma ✕ kabukta.
    // Dönem seçici (Gün · Hafta · Ay · 6 ay) ve dil yalnızca birinci seviyede.
    const VIEW_ANY = ['streak', 'badges', 'album', 'sea', 'trust']
    if (open) S?.sub(view ? (SHEET_T[view.t] ? SHEET_T[view.t](view) : t('Günün özeti')) : null, () => goView(view && view.back || null))
    if (!view) head.append(tabs, langBtn())
    if (range !== 'day') {
      const content = rangeView(range, day, info, streak, todayOn)
      card.replaceChildren(...(view && (ctx && ctx.kind === range || VIEW_ANY.includes(view.t)) ? sheetOf(view, day, info, streak) : [head, sub, ...content]))
      syncOpen()
      celCheck(st, streak)
      return
    }

    // Üst kart: tarih, süre, token, satır; altında seri (dokununca Seri penceresi), bir saatte biten en çok iş, kalkan.
    const chips = mk('div', 'day-chips')
    const chipOf = (ic, v, l, cls, tip, to) => { const c = mk(to ? 'button' : 'span', `day-chip${cls ? ` ${cls}` : ''}`); c.append(mk('i', '', ic), mk('b', '', v), mk('span', '', l)); if (tip) c.title = tip; if (to) { c.type = 'button'; c.addEventListener('click', opener(to)) } return c }
    chips.append(
      chipOf('🔥', String(streak), t('gün seri'), streak >= 2 ? 'hot' : '', todayOn ? t('Ara vermeden çalıştığın gün sayısı · Seri penceresi') : t('Bugün bir iş bitir, seri sürsün'), { t: 'streak', m: 0 }),
      chipOf('⚡', String(g.combo), t('iş, en yoğun saat'), g.combo >= 5 ? 'hot' : '', t('Bir saat içinde biten en çok iş')),
    )
    if (info && info.shields) chips.append(chipOf('🪸', String(info.shields), t('kalkan'), '', t('Mercan kalkanı: iş yapmadığın bir günü seriden düşürmez'), { t: 'streak', m: 0 }))
    const ln = use && use.lines, cl = use ? use.claude : null, cx = use ? use.codex.total : 0, ag = use && use.antigravity ? use.antigravity.total : 0
    const hero = heroOf(new Date().toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' }), secs, day.done, day.fail, use ? use.tokens : 0, ln ? ln.add : 0, ln ? ln.rm : 0, chips)
    // Yanıt yolu (UX ölçütü, aqua-ux.ts → /usage ux): bekleyen kart ekranda göründükten sonra yanıta kadar geçen süre ve dokunuş;
    // bildirimden karta süre yalnızca kart hâlâ açıkken ölçülebildiyse. Yalnızca bugün kart yanıtlandıysa.
    const ux = use && use.ux
    if (ux && ux.n) {
      const s = ms => dur(Math.max(1, Math.round(ms / 1000)))
      const k = String(ux.taps).replace('.', ',')
      // Gündelik dille tek bilgi: Pofy'ler seni ne kadar bekledi. Bildirimden karta süre ve dokunuş sayısı yalnızca üstüne gelince.
      const line = mk('div', 'day-hero-sub day-ux', t('Bekleyen Pofy’ler bugün seni ortalama {b} bekledi', { b: s(ux.actMs) }))
      line.title = [ux.reactMs != null ? t('Bildirimden karta {a}', { a: s(ux.reactMs) }) : '', t('karttan yanıta {b}', { b: s(ux.actMs) }), t('{k} dokunuş', { k }), tn('{n} bekleyen kart', ux.n)].filter(Boolean).join(' · ')
      hero.append(line)
    }

    // Günlük görevler: sıradaki yıldız öne, her görevin üç yıldızı ve sandığı; dokununca görev penceresi.
    const qs = questsOf(g, 1, true)
    const midnight = new Date(); midnight.setHours(24, 0, 0, 0)
    const quests = questList(qs, t('Günlük görevler'), t('gün bitimine {d}', { d: dur((midnight - Date.now()) / 1000) }))
    ctx = { kind: 'day', qs }

    // Rozetler: açılanlar renkli, kilitliler soluk; bugün yeni açılan bir kez parlar. Vitrin: geçmişin kademeli rozetleri.
    const badges = mk('div', 'day-badges-w')
    const bl = labelRow(t('Rozetler · {a}/{b}', { a: earned.length, b: BADGES.length }))
    const vit = rowBtn('day-vit-go', { t: 'badges' }, t('Vitrin ›'))
    bl.append(vit)
    badges.append(bl)
    // Tek sıra simge: açılanlar önde; dokununca altında adı ve ne için verildiği.
    const bgrid = mk('div', 'day-badges'), bcap = mk('div', 'day-bcap')
    bcap.hidden = true
    for (const b of [...BADGES].sort((x, y) => earned.includes(y) - earned.includes(x))) {
      const on = earned.includes(b), e = mk('button', `day-badge${on ? ' on' : ''}${fresh.has(b.id) ? ' new' : ''}`, b.i)
      const say = `${t(b.t)}: ${t(b.d)}${on ? '' : ` (${t('kilitli')})`}`
      e.type = 'button'; e.title = say; e.setAttribute('aria-label', say)
      e.addEventListener('click', ev => {
        ev.stopPropagation()
        const same = !bcap.hidden && bcap.textContent === say
        bcap.hidden = same; bcap.textContent = say
        for (const x of bgrid.children) x.classList.toggle('sel', !same && x === e)
      })
      bgrid.append(e)
    }
    badges.append(bgrid, bcap)
    // Parıltı kart açıkken görüldüyse bir daha çıkmaz.
    if (open) seen.badges = earned.map(b => b.id)
    saveSeen()

    // Ayrıntılar: görevlerde ve üst kartta yazmayan sayılar, saatler, adalar, ajanlara göre token ve proje hafızası; kart kısa kalsın diye kapalı başlar (dayMore).
    // İnsanın payı: Pofy'lerin seni beklediği izin / sorular ve ortalama cevap süren.
    const answered = day.waits ? tn('{n} cevap · ort. {d}', day.waits, { d: dur(Math.max(1, Math.round(day.waitMs / day.waits / 1000))) }) : ''
    const rest = [day.files ? tn('{n} dosya', day.files) : '', day.sessions ? tn('{n} oturum', day.sessions) : '', answered].filter(Boolean)
    // Token kaynağı yalnızca birden çok ajan varsa.
    const byAgent = use && (cx || ag) ? mk('div', 'day-stats-rest', [`Claude ${num(cl.total)}`, cx ? `Codex ${num(cx)}` : '', ag ? `Antigravity ${num(ag)}` : ''].filter(Boolean).join(' · ')) : null

    // Proje hafızası: açık projelerin not sayısı tek satır; notların kendisi tek yerde, Koleksiyon › Hafıza (aqua-memory.ts).
    // Satıra dokununca o sayfa açılır (15 Kas 2026: açılır liste oradan okunur, unut / düzelt de orada).
    const mem = mk('div', 'day-mems')
    if (mems.length) mem.append(mk('div', 'day-label', t('Proje hafızası')))
    for (const [root, m] of mems) {
      const top = mk('button', 'day-mem-h')
      top.type = 'button'
      top.title = t('Bu projede açılan her oturum bu notlarla başlar')
      const newest = Math.max(...m.notes.map(x => x.at || 0))
      top.append(mk('b', '', root.split('/').pop() || root), mk('span', '', [tn('{n} not', m.notes.length), newest ? t('{d} önce', { d: dur((Date.now() - newest) / 1000) }) : '', `${t('Hafıza')} ›`].filter(Boolean).join(' · ')))
      top.addEventListener('click', e => { e.stopPropagation(); if (window.pofyPlay?.memorySheet) goView({ t: 'memory' }) })
      mem.append(top)
    }

    // Ayrıntılar: açılacak bir şey varsa satır, yoksa düz sayı satırı.
    const moreKids = [...dayMeasures(day), ...(byAgent ? [byAgent] : []), ...(mems.length ? [mem] : [])]
    const det = mk('span', '')
    det.append(mk('b', '', t('Ayrıntılar')), rest.length ? ` · ${rest.join(' · ')}` : '')
    const moreBtn = rowBtn(`day-row day-more${dayMore ? ' on' : ''}`, null, det, mk('em', '', '›'))
    moreBtn.setAttribute('aria-expanded', String(dayMore))
    moreBtn.addEventListener('click', e => { e.stopPropagation(); dayMore = !dayMore; sig = ''; render(lastDay) })
    const more = moreKids.length ? [moreBtn, ...(dayMore ? moreKids : [])] : rest.length ? [mk('div', 'day-stats-rest', rest.join(' · '))] : []
    card.replaceChildren(...(view ? sheetOf(view, day, info, streak)
      : [head, hero, quests, badges, ...more]))
    syncOpen()
    celCheck(st, streak)
  }

  // Bugün durağı (aqua-sheet.ts): sekmeler Olanlar (roadmap.js) · Günün özeti · Limitler; en altta Koleksiyon satırı.
  // Kabuk kapanınca ya da sekme değişince açık pencere (ikinci seviye) bırakılır: yeniden açılış birinci seviyeden başlar.
  if (S) {
    S.define('bugun', { title: t('Bugün'), foot })
    S.addTab('bugun', { k: 'ozet', label: t('Günün özeti'), el: card, order: 2 })
    S.addTab('bugun', { k: 'limitler', label: t('Limitler'), el: limCard, order: 3 })
    let was = ''
    S.on((id, tab) => {
      const now = id ? `${id}:${tab}` : ''
      if (now === was) return
      was = now
      const on = now === 'bugun:ozet'
      if (!on && view) view = null
      if (on && !open && window.pofyUx) window.pofyUx('day')
      if (now === 'bugun:limitler' && window.pofyUx) window.pofyUx('limits')
      open = on
      limOpen = now === 'bugun:limitler'
      setLimOpen(limOpen)
      syncOpen()
      sig = ''
      if (lastDay) render(lastDay)
    })
  }

  // Oyun katmanı değişince (yeni kılık, süs, yerleşim) özet yeniden çizilir.
  const playHook = () => { if (!window.pofyPlay) return false; window.pofyPlay.on(() => { if (lastDay) render(lastDay) }); return true }
  if (!playHook()) addEventListener('load', playHook, { once: true })
  const hook = () => {
    const orig = window.pofyUpdate
    if (typeof orig !== 'function') return false
    window.pofyUpdate = u => { orig(u); try { renderLims(); roots = rootsOf(u && u.peers); render(u && u.day) } catch (_e) { /* özet çizilemezse Pofyland etkilenmesin */ } }
    return true
  }
  // Sarmalayıcı hemen bağlanır (ilk güncelleme kaçmasın); öğe sayfa hazır olunca eklenir.
  if (!hook()) addEventListener('load', hook, { once: true })
  // Başlığın sol kapsülüne (durumun yanına); yoksa (eski sayfa) Pofyland’a.
  const start = () => { (document.getElementById('hud-left') || document.getElementById('tank') || document.body).append(el, limEl) }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start, { once: true })
  else start()
})()
