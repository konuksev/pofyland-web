// Örnek veri: tarayıcıda açılınca ve `--snapshot … --demo` denetiminde kullanılır (görünümü bütün durumlarla görmek için).
window.pofyDemo = () => {
  const now = Date.now()
  // Dil: arayüz İngilizceyse (?lang=en, i18n.js) örnek metinler de İngilizce; tanıtım görüntüleri buradan alınır.
  const EN_ = (() => { try { return window.pofyLang?.() === 'en' } catch (_e) { return false } })()
  const L = (tr, en) => EN_ ? en : tr
  // view: eklentinin bandda çizdiği görünüm (Pofyland Pofy'yi bununla bandla aynı çizer; panel kullanmaz).
  const view = (k, tool, cap, wear = null) => ({ a: { k, tool, kc: 0, kk: 'c', ev: '', en: 0, kb: '', kn: 0, db: '', dn: 0, tl: '', tn: 0 }, cap, wear, open: 1, swell: 1, low: false, cx: 0, hr: 14, ti: 0, look: false, card: null })
  // Adadaki mercanlar: her projenin türü, commit sayısı (aşaması) ve klasörleri farklı.
  // d: üst klasör başına kod satırı (mercanın dalları), h: son commit'in klasörü (çalışan yoksa yanan dal).
  const DEMO_PJ = { 'Pofy': { t: 'workshop', c: 90, l: 54282, d: [['menubar', 30658], ['video-kaynak', 13177], ['eklenti', 10248], ['.claude-demo', 199]], h: 'menubar' }, 'Arcade Game': { t: 'castle', c: 220, l: 38500, d: [['src', 18200], ['assets', 9400], ['levels', 6100], ['shaders', 2300], ['tests', 1800], ['…', 700]], h: 'src' }, 'Studio Website': { t: 'lighthouse', c: 40, l: 7820, d: [['app', 4200], ['components', 2600], ['content', 900], ['public', 120]] }, 'Billboard Render': { t: 'observatory', c: 12, l: 3650, d: [['notebooks', 2100], ['render', 1300], ['data', 250]], h: 'render' }, 'Automation Platform': { t: 'temple', c: 25, l: 15700, d: [['packages', 9800], ['api', 4100], ['docs', 1200], ['scripts', 600]] }, ...(window.pofyDemoOpts || {}).pj }
  // Model (boy: Haiku yavru, Opus iri) ve izin kipi; ch: kartın mesaj / ayar kanalı (Claude oturumları).
  const MDL = { a1: 'claude-opus-5-5', b2: 'claude-haiku-5-5', c3: 'claude-opus-5-5', e5: 'claude-haiku-5-5', f6: 'claude-opus-5-5', g7: 'claude-sonnet-5-5', h8: 'claude-haiku-5-5', j1: 'claude-opus-5-5', l3: 'claude-haiku-5-5', k2: 'claude-sonnet-5-5', i9: 'claude-sonnet-5-5', m4: 'claude-sonnet-5-5', n5: 'claude-haiku-5-5' }
  const PM = { j1: 'plan', k2: 'bypassPermissions', b2: 'acceptEdits', c3: 'auto' }
  const p = (sid, project, k, ago, extra = {}) => ({ v: 1, ...(MDL[sid] ? { mdl: MDL[sid], pm: PM[sid] ?? 'default', ch: `ch-${sid}` } : {}), sid, root: `/demo/${project}`, at: now, since: now - ago * 1000, k, tool: '', lbl: '', ev: '', en: 0, evAt: 0, wait: 0, ask: '', project, link: 'claude://x', pj: DEMO_PJ[project], view: view(k, extra.tool ?? '', extra.cap ?? null, k === 'idle' ? 'sai' : null), ...extra })
  // window.pofyDemoOpts: denetimde örnek veriyi değiştirmek için (ör. { aquaStrip: true }).
  const opts = window.pofyDemoOpts || {}
  window.pofyUpdate({
    now, wear: 'sai', atLogin: true, notify: true, notifyLong: false,
    done: [
      { id: 'd1', new: true, sid: 'h8', project: 'Pofy', ask: L('menü çubuğu uygulaması yapalım', 'build the menu bar app'), result: 'yay', end: now - 120000, start: now - 840000, link: 'claude://x', tags: ['tpass'] },
      { id: 'd2', new: true, sid: 'g7', project: 'Arcade Game', ask: L('skor tablosunu düzelt', 'fix the scoreboard'), result: 'yay', end: now - 1500000, start: now - 2100000, link: 'claude://x', tags: ['commit', 'push'] },
      { id: 'd3', new: false, sid: 'e5', project: 'Studio Website', ask: L('iletişim formunu bağla', 'wire up the contact form'), result: 'oops', end: now - 3600000, start: null, link: null, tags: ['tfail'] },
      { id: 'd4', new: false, sid: 'i9', project: 'Billboard Render', ask: L('render kuyruğunu durdur', 'stop the render queue'), result: 'droop', end: now - 5400000, start: now - 5520000, link: null, tags: [] },
      { id: 'd5', new: false, sid: 'f6', project: 'Studio Website', ask: L('fotoğrafları sıkıştır', 'compress the photos'), result: 'yay', end: now - 7200000, start: null, link: null, tags: [] },
    ],
    peers: [
      p('a1', 'Pofy', 'perm', opts.edit ? 900 : 95, { tool: opts.edit ? 'Edit' : 'Bash', lbl: "python3 - <<'EOF'\np='PofyBar.swift'", ask: L('UI UX açısından ciddi geliştirme yapmamız lazım', 'We need a serious UI/UX pass on the panel'), fr: ['menubar/web/pofy-aqua.ts'], cap: { text: L('İznini bekliyor · python3 - <<EOF', 'Waiting for your OK · python3 - <<EOF'), dots: true }, pend: { id: 'demo-perm', tool: opts.edit ? 'Edit' : 'Bash', what: opts.edit ? 'menubar/web/pofy-aqua.ts' : "python3 - <<'EOF'\np='PofyBar.swift'", ...(opts.edit ? { diff: '-const THROW_REACH = 0.8\n+const THROW_REACH = 1.4\n@@\n-  const m = 28\n+  const m = 56' } : {}) } }),
      // Tur soruyla bitti (wrap_up'ın düğmeleri): Pofyland’dan seçilen yanıt oturuma istek olarak gider.
      // Seçeneksiz serbest yanıt kartı: akıllı cevap önerileri (suggestReplies) burada görünür.
      p('m5', 'Arcade Game', 'ask', 30, { ask: L('Skor ekranını bağla', 'Wire up the score screen'), lbl: L('Derleme tamam, testleri çalıştırayım mı?', 'Build is clean. Run the tests?'), cap: { text: L('Derleme tamam, testleri çalıştırayım mı?', 'Build is clean. Run the tests?') }, pend: { id: 'demo-free', tool: 'reply', what: L('Skor ekranı bağlandı, derleme hatasız bitti.', 'Score screen wired up, build finished without errors.'), q: L('Derleme tamam, testleri çalıştırayım mı?', 'Build is clean. Run the tests?'), opts: [], reply: true } }),
      p('m4', 'Automation Platform', 'ask', 60, { ask: L('Fiyat tablosu incelemesi', 'Pricing sheet review'), lbl: 'Should I fix these findings now?', cap: { text: 'Should I fix these findings now?' }, pend: { id: 'demo-reply', tool: 'reply', what: '', q: 'Should I fix these findings now?', opts: ['Fix top 5', 'Fix all'], reply: true } }),
      // Zamanlanmış görevin önerisi (Gözcü): elinde kâğıtla onayını bekler; Uygula düğmesi oturuma istek olarak gider.
      p('n5', 'Pofy', 'ask', 240, { tool: 'öneri', ask: L('Pofy Gözcü — saatlik sağlık kontrolü', 'Pofy Watch — hourly health check'), lbl: L('Regex düzeltmesini uygulayayım mı?', 'Apply the regex fix?'), cap: { text: L('Önerisi onayını bekliyor', 'Suggestion awaiting approval'), dots: true }, pend: { id: 'demo-oneri', tool: 'reply', what: '', q: L('life.test.ts eskimiş regex yüzünden kırık. Regex düzeltmesini uygulayayım mı?', 'life.test.ts is broken by a stale regex. Apply the regex fix?'), opts: [L('Uygula', 'Apply'), L('Atla', 'Skip')], reply: true } }),
      p('b2', 'Arcade Game', 'bash', 12, { tool: 'Bash', lbl: 'npm run test -- --watch=false', ask: L('testleri düzelt', 'fix the tests'), workSince: now - 380000, fw: ['src/game.ts'], pl: [[L('Testleri çalıştır', 'Run the tests'), 2, 42000], [L('Kırık testi bul', 'Find the broken test'), 2, 65000], [L('Skor hesabını düzelt', 'Fix the score math'), 1, now - 30000], [L('Testleri yeniden çalıştır', 'Re-run the tests'), 0], [L('Commit at', 'Commit'), 0]], cap: { text: L('Komut çalıştırıyor · npm run test', 'Running a command · npm run test'), meta: L('12 sn', '12 s') } }),
      p('c3', 'Automation Platform', 'agent', 240, { tool: 'Agent', lbl: L('Kod tabanını tara', 'Scan the codebase'), ag: 2, ask: L('render hattını incele', 'review the render pipeline'), cap: { text: L('Alt ajanla çalışıyor · Kod tabanını tara', 'Working with a subagent · Scan the codebase') }, au: { ok: 12, hu: 1, no: 1, bl: [['git push --force origin main', L('Paylaşılan dalı zorla ezer; kullanıcı istemedi', 'Force-overwrites a shared branch; not asked for')]] } }),
      // Antigravity konuşması (antigravity_bridge.py): rozeti ve "Antigravity'de oturumuna git" balonu.
      p('d4', 'Billboard Render', 'think', 8, { ask: L('neden 9:16 çıktı bozuk?', 'why is the 9:16 export broken?'), agent: 'antigravity', link: 'antigravity://conversation/x', cap: { text: L('Görsele bakıyor', 'Looking at the image'), dots: true } }),
      p('e5', 'Studio Website', 'idle', 600),
      p('f6', 'Studio Website', 'idle', 900),
      p('g7', 'Arcade Game', 'idle', 1200),
      p('h8', 'Pofy', 'idle', 300, { bg: { lbl: L('testlerin bitmesini bekliyor', 'waiting for the tests to finish'), for: 'j1' } }),
      // Sürü: aynı projede birlikte çalışanlar (ortak dosya) ve birini bekleyen (bg.for).
      p('j1', 'Pofy', 'edit', 40, { host: 'local_demo-j1', tool: 'Edit', lbl: 'pofy-aqua.ts', ask: L('Pofyland’da sürü davranışı', 'flocking behaviour in Pofyland'), fw: ['menubar/web/pofy-aqua.ts'], cap: { text: L('Düzenleniyor · pofy-aqua.ts', 'Editing · pofy-aqua.ts'), meta: L('40 sn', '40 s') } }),
      // Yan oturum: j1'in açtığı oturum (par = açanın host kimliği); açanın yanında, ince bir iple bağlı.
      p('l3', 'Pofy', 'read', 15, { host: 'local_demo-l3', par: 'local_demo-j1', tool: 'Read', lbl: 'peers.ts', ask: L('yan oturumları Pofyland’da bağla', 'link side sessions in Pofyland'), fr: ['eklenti/pofy-live/hooks/peers.ts'], cap: { text: L('Okuyor · peers.ts', 'Reading · peers.ts'), meta: L('15 sn', '15 s') } }),
      p('k2', 'Arcade Game', 'edit', 20, { tool: 'Edit', lbl: 'game.ts', ask: L('skor animasyonu', 'score animation'), fw: ['src/game.ts'], cap: { text: L('Düzenleniyor · game.ts', 'Editing · game.ts') } }),
      p('i9', 'Billboard Render', 'idle', 2000),
    ],
    // Günün özeti (day.js): Store.loadDay biçiminde.
    day: (() => {
      const start = new Date(now).setHours(0, 0, 0, 0)
      const asks = [
        ['Pofy', L('Pofyland’da hover düzgün çalışmıyor, istediğim pofyi seçemiyorum', 'hover is flaky in Pofyland, I can’t pick the Pofy I want'), 'yay', 9, ['tpass']],
        ['Pofy', L('uyuyup uyanma animasyonu daha doğal olmalı', 'sleep / wake animation should feel more natural'), 'yay', 14, ['tpass', 'commit']],
        ['Arcade Game', L('skor tablosunu düzelt', 'fix the scoreboard'), 'oops', 22, ['tfail']],
        ['Pofy', L('menü çubuğu uygulaması yapalım', 'build the menu bar app'), 'yay', 48, ['tpass', 'commit', 'push']],
        ['Studio Website', L('iletişim formunu bağla', 'wire up the contact form'), 'yay', 17, ['commit']],
        ['Billboard Render', L('render kuyruğunu durdur', 'stop the render queue'), 'droop', 3, []],
        ['Arcade Game', L('kablolar ve joystick sphere', 'cables and the joystick sphere'), 'yay', 35, ['commit', 'push']],
        ['Pofy', L('bildirimler eklensin', 'add notifications'), 'yay', 26, ['tpass']],
      ]
      const items = asks.map(([project, ask, result, mins, tags], k) => {
        const end = Math.min(now - 60000, start + (9 + k * 1.6) * 3600000)
        return { id: `x${k}`, sid: `s${k}`, project, ask, result, end, start: end - mins * 60000, link: 'claude://x', tags, new: false }
      }).sort((a, b) => b.end - a.end)
      return {
        done: 12, fail: 1, commits: 5, tests: 9, pushes: 2, files: 24, sessions: 9, secs: 4 * 3600 + 25 * 60, start, capped: false, items,
        byProject: [
          { project: 'Pofy', done: 6, fail: 0, commits: 3, tests: 5, pushes: 1, files: 14, sessions: 4, secs: 2 * 3600 + 10 * 60 },
          { project: 'Arcade Game', done: 3, fail: 1, commits: 1, tests: 3, pushes: 1, files: 6, sessions: 2, secs: 3600 + 5 * 60 },
          { project: 'Studio Website', done: 2, fail: 0, commits: 1, tests: 1, pushes: 0, files: 3, sessions: 2, secs: 50 * 60 },
          { project: 'Billboard Render', done: 1, fail: 0, commits: 0, tests: 0, pushes: 0, files: 1, sessions: 1, secs: 20 * 60 },
        ],
      }
    })(),
    ...opts,
  })
}
