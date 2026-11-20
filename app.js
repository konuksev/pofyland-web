(() => {
  // copy install command
  const cc = document.getElementById('copycmd');
  cc.addEventListener('click', async () => {
    const t = cc.querySelector('code').textContent;
    const l = cc.querySelector('.copy-label');
    try { await navigator.clipboard.writeText(t); l.textContent = 'Copied'; }
    catch { const r = document.createRange(); r.selectNodeContents(cc.querySelector('code')); getSelection().removeAllRanges(); getSelection().addRange(r); l.textContent = 'Press ⌘C'; }
    setTimeout(() => l.textContent = 'Copy', 1800);
  });

  // reveal on view
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .3 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));

  // feed lines appear one by one
  const feed = document.querySelectorAll('#feed li');
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { feed.forEach((li, i) => setTimeout(() => li.classList.add('in'), i * 700)); o.disconnect(); } }, { threshold: .4 }).observe(document.getElementById('feed'));

  // stat count-up
  const stats = document.querySelectorAll('.stat b');
  new IntersectionObserver((es, o) => { if (!es[0].isIntersecting) return; o.disconnect();
    stats.forEach(b => { const n = +b.dataset.n, s = b.dataset.s, dec = String(b.dataset.n).includes('.') ? 1 : 0, t0 = performance.now();
      const step = t => { const p = Math.min(1, (t - t0) / 1200), e = 1 - Math.pow(1 - p, 3), v = n * e;
        b.textContent = (dec ? v.toFixed(1) : Math.round(v).toLocaleString('en-US')) + s; if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step); });
  }, { threshold: .4 }).observe(document.querySelector('.stats'));

  // scroll-driven moment
  const sec = document.getElementById('moment');
  const steps = [...document.querySelectorAll('.steps li')];
  const el = id => document.getElementById(id);
  const mfish = el('mfish'), mstate = el('mstate'), mcard = el('mcard'), phone = el('phone'), push = el('push'), pcard = el('pcard'), pdone = el('pdone');
  let cur = -1;
  function setStep(i) {
    if (i === cur) return; cur = i;
    steps.forEach((s, k) => s.classList.toggle('on', k === i));
    mfish.className = 'mfish ' + (i <= 2 ? 'wait' : 'work');
    mstate.textContent = i <= 2 ? 'Waiting for you' : 'Working';
    mcard.classList.toggle('show', i <= 2);
    phone.classList.toggle('on', i >= 1);
    push.classList.toggle('show', i === 1);
    push.classList.toggle('buzz', i === 1);
    pcard.classList.toggle('show', i === 2);
    pdone.classList.toggle('show', i === 3);
  }
  function onScroll() {
    const r = sec.getBoundingClientRect(), total = r.height - innerHeight;
    const p = Math.min(.999, Math.max(0, -r.top / total));
    setStep(Math.floor(p * 4));
  }
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();
  // also let the Approve button be clickable by jumping to the next step
  el('approve').addEventListener('click', () => { const t = sec.offsetTop + (sec.offsetHeight - innerHeight) * .8; scrollTo({ top: t }); });
})();
