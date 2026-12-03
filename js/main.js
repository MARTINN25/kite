/* KITE METAL — the card story (vanilla, works from disk)
   One sticky stage. Scroll progress drives a keyframed 3D pose of the card;
   the pose is eased every frame, so motion stays smooth even on jumpy wheels. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const instant = reduce || /[?&]instant/.test(location.search); // ?instant = no easing (used for QA screenshots)
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const scene = $('#scene'), stage = $('#stage'), card = $('#card3d'), nav = $('#nav');
  const heroType = $('#hero-type'), heroFoot = $('#hero-foot'), prog = $('#prog'), sky = $('.sky'), shade = $('.shade');
  const chaps = $$('.chap');

  /* ---------- ready ---------- */
  const ready = () => setTimeout(() => stage.classList.add('is-ready'), 40);
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(ready);
  setTimeout(ready, 1500);

  /* ---------- video ---------- */
  const v = $('#sky');
  if (!reduce && !(navigator.connection && navigator.connection.saveData)) {
    addEventListener('load', () => {
      v.src = matchMedia('(max-width: 760px)').matches ? v.dataset.srcSm : v.dataset.srcLg;
      v.addEventListener('playing', () => v.classList.add('is-on'), { once: true });
      new IntersectionObserver(([e]) => { e.isIntersecting ? v.play().catch(() => {}) : v.pause(); }).observe(stage);
    });
  }

  /* ---------- finish picker ---------- */
  const NAMES = { obsidian: 'Obsidian', ember: 'Ember', aurora: 'Aurora', bone: 'Bone' };
  const sws = $$('.swatches button'), fname = $('#finish-name');
  sws.forEach(b => b.addEventListener('click', () => {
    card.dataset.finish = b.dataset.f;
    sws.forEach(x => x.setAttribute('aria-checked', String(x === b)));
    fname.textContent = NAMES[b.dataset.f];
    kick();
    flipNudge = 1; // a small turn so the new material catches the light
  }));
  $('.swatches').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const i = sws.findIndex(b => b.getAttribute('aria-checked') === 'true');
    const n = sws[(i + (e.key === 'ArrowRight' ? 1 : -1) + sws.length) % sws.length];
    n.click(); n.focus(); e.preventDefault();
  });

  /* ---------- reserve form ---------- */
  const form = $('#reserve-form'), inp = $('#r-email'), msg = $('#r-msg');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(inp.value.trim());
    form.classList.toggle('is-bad', !ok);
    msg.classList.toggle('bad', !ok);
    if (!ok) { msg.textContent = 'Please enter a valid work email.'; inp.focus(); return; }
    msg.textContent = `Reserved in ${NAMES[card.dataset.finish]}. We'll email ${inp.value.trim()} when it ships.`;
    const b = $('button', form); b.innerHTML = 'Reserved<svg class="ico"><use href="#i-check"/></svg>'; b.disabled = true; inp.disabled = true;
  });
  inp.addEventListener('input', () => { form.classList.remove('is-bad'); msg.textContent = ''; });

  /* ---------- keyframes (p = scene progress 0..1) ---------- */
  // x/y in % of viewport width/height, rotations in degrees
  const K = [
    { p: 0.00, rx: 10, ry: -20, rz: -9, s: 1.00, x: 0, y: 0, ex: 0 },
    { p: 0.08, rx: 10, ry: -20, rz: -9, s: 1.00, x: 0, y: 0, ex: 0 },
    { p: 0.22, rx: -16, ry: 56, rz: -12, s: 1.3, x: 13, y: 0, ex: 0 },   // 01 low 3/4 view, the steel edge catches the light
    { p: 0.34, rx: -16, ry: 56, rz: -12, s: 1.3, x: 13, y: 0, ex: 0 },
    { p: 0.45, rx: -6, ry: 186, rz: 4, s: 1.06, x: -13, y: 0, ex: 0 },  // 02 back
    { p: 0.55, rx: -6, ry: 186, rz: 4, s: 1.06, x: -13, y: 0, ex: 0 },
    { p: 0.66, rx: 56, ry: 360, rz: -30, s: .86, x: 6, y: 2, ex: 1 },   // 03 exploded
    { p: 0.77, rx: 56, ry: 360, rz: -30, s: .86, x: 6, y: 2, ex: 1 },
    { p: 0.87, rx: 6, ry: 368, rz: 0, s: 1.02, x: 14, y: 0, ex: 0 },   // 04 tap
    { p: 1.00, rx: 6, ry: 368, rz: 0, s: 1.02, x: 14, y: 0, ex: 0 }
  ];
  const CH = [ // chapter windows
    { el: chaps[0], a: .17, b: .37 }, { el: chaps[1], a: .40, b: .58 },
    { el: chaps[2], a: .61, b: .80 }, { el: chaps[3], a: .83, b: 1.2 }
  ];
  const sm = t => t * t * (3 - 2 * t);
  const pose = p => {
    let i = 0; while (i < K.length - 2 && p > K[i + 1].p) i++;
    const a = K[i], b = K[i + 1], t = sm(Math.min(1, Math.max(0, (p - a.p) / (b.p - a.p))));
    const o = {}; for (const k in a) if (k !== 'p') o[k] = a[k] + (b[k] - a[k]) * t;
    return o;
  };
  const win = (p, a, b, f = .04) => Math.min(1, Math.max(0, Math.min((p - a) / f, (b - p) / f)));

  /* ---------- engine ---------- */
  const mobile = matchMedia('(max-width: 760px)');
  let progress = 0, target = 0, cur = pose(0), mx = 0, my = 0, tmx = 0, tmy = 0, flipNudge = 0, running = false, last = 0;
  const measure = () => {
    const r = scene.getBoundingClientRect();
    const span = scene.offsetHeight - innerHeight;
    target = Math.min(1, Math.max(0, -r.top / span));
  };
  const frame = now => {
    const dt = Math.min(64, now - (last || now)); last = now;
    const k = instant ? 1 : 1 - Math.pow(1 - .12, dt / 16.7);
    progress += (target - progress) * k;
    mx += (tmx - mx) * (reduce ? 1 : .08); my += (tmy - my) * (reduce ? 1 : .08);
    flipNudge *= .94;
    const p = progress, tgt = pose(p);
    for (const key in tgt) cur[key] += (tgt[key] - cur[key]) * (instant ? 1 : .2);
    const hero = 1 - Math.min(1, p / .08);
    const t = now / 1000;
    const bob = reduce ? 0 : Math.sin(t * .9) * 8 * (0.4 + .6 * hero);
    const sway = reduce ? 0 : Math.sin(t * .6) * 2.2 * hero;
    const isM = mobile.matches;
    const rx = cur.rx - my * 10 * hero + sway;
    const ry = cur.ry + mx * 16 * hero + flipNudge * 24;
    const rz = cur.rz;
    const xv = isM ? 0 : cur.x, yv = isM ? -11 * Math.min(1, Math.max(0, (p - .1) / .08)) : cur.y;
    card.style.transform = `translate3d(${xv}vw, calc(${yv}svh + ${bob}px), 0) scale(${cur.s}) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
    card.style.setProperty('--ex', cur.ex.toFixed(3));
    // light follows the turn
    const ryr = ry * Math.PI / 180;
    card.style.setProperty('--gx', (50 - Math.sin(ryr) * 45 + mx * 20).toFixed(1) + '%');
    card.style.setProperty('--gy', (22 + rx * .9 + my * 14).toFixed(1) + '%');
    card.style.setProperty('--sweep', (ry * .5).toFixed(1) + 'deg');
    card.style.setProperty('--ang', (40 + ry * .9 + mx * 40).toFixed(1) + 'deg');
    // hero layer + sky
    heroType.style.opacity = hero.toFixed(3);
    heroType.style.transform = `translateY(${(-p * 140).toFixed(1)}px) scale(${(1 + (1 - hero) * .06).toFixed(3)})`;
    heroFoot.style.opacity = hero.toFixed(3);
    heroFoot.style.transform = `translateY(${((1 - hero) * 30).toFixed(1)}px)`;
    heroFoot.style.pointerEvents = hero > .5 ? 'auto' : 'none';
    shade.style.setProperty('--dim', Math.min(.62, p * 2.4).toFixed(3));
    sky.style.setProperty('--zoom', p.toFixed(3));
    prog.style.transform = `scaleX(${p.toFixed(4)})`;
    // chapters
    CH.forEach(c => {
      const o = win(p, c.a, c.b);
      c.el.style.opacity = o.toFixed(3);
      c.el.style.transform = `translateY(calc(${isM ? '0px' : '-50%'} + ${((1 - o) * 26).toFixed(1)}px))`;
    });
    stage.classList.toggle('exploded', cur.ex > .82 && p > .6 && p < .8);
    stage.classList.toggle('tap', p > .84);
    const moving = Math.abs(target - progress) > .0004 || Math.abs(tmx - mx) > .001 || Math.abs(tmy - my) > .001 || flipNudge > .01;
    if (moving || hero > 0 || p > .84) requestAnimationFrame(frame); else running = false;
  };
  const kick = () => { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } };
  addEventListener('scroll', () => { measure(); kick(); }, { passive: true });
  addEventListener('resize', () => { measure(); kick(); });
  measure(); progress = target; kick();

  if (fine && !reduce) {
    addEventListener('pointermove', e => { tmx = e.clientX / innerWidth - .5; tmy = e.clientY / innerHeight - .5; kick(); }, { passive: true });
  }

  /* ---------- nav ---------- */
  const navLinks = $$('.nav-links a[data-ch]');
  const solid = () => {
    const r = scene.getBoundingClientRect();
    nav.classList.toggle('is-solid', r.bottom < innerHeight * .2);
    const ch = target < .17 ? 0 : target < .58 ? 1 : target < .8 ? 3 : 4;
    navLinks.forEach(a => a.classList.toggle('is-on', r.bottom > innerHeight * .2 && +a.dataset.ch === (ch === 1 && target > .38 ? 1 : ch)));
  };
  addEventListener('scroll', solid, { passive: true }); solid();
  // jump to a chapter: scroll so the scene progress lands in its window
  const AT = { 1: .28, 3: .72, 4: .92 };
  navLinks.forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const top = scene.offsetTop + (scene.offsetHeight - innerHeight) * AT[a.dataset.ch];
    scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
  }));

  /* ---------- selection guard ----------
     A drag across the pinned stage used to leave a blue selection that could not be cleared
     (every click lands on a decorative layer). Clicking anywhere outside a text field now clears it. */
  addEventListener('pointerdown', e => {
    if (e.target.closest('input, textarea, [contenteditable]')) return;
    const sel = getSelection();
    if (sel && !sel.isCollapsed) sel.removeAllRanges();
  });
  stage.addEventListener('selectstart', e => { if (!e.target.closest || !e.target.closest('input, .chap')) e.preventDefault(); });

  /* ---------- section links in the nav ---------- */
  const secLinks = $$('.nav-links a[data-sec]');
  const secs = secLinks.map(a => document.getElementById(a.dataset.sec));
  const secOn = () => {
    const y = innerHeight * .4;
    let on = null;
    secs.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.top < y && r.bottom > y) on = i; });
    secLinks.forEach((a, i) => a.classList.toggle('is-on', i === on));
  };
  addEventListener('scroll', secOn, { passive: true }); secOn();

  /* ---------- reveals ---------- */
  const rvs = $$('.rv');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    rvs.forEach(el => io.observe(el));
    // safety net: anything already scrolled past is shown
    addEventListener('scroll', () => rvs.forEach(el => { if (!el.classList.contains('in') && el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); }), { passive: true });
  } else rvs.forEach(el => el.classList.add('in'));

  /* ---------- features reel: vertical scroll → horizontal track ---------- */
  const reel = $('#features'), track = $('#reel-track'), rbar = $('#reel-bar'), panels = $$('.panel', track);
  let rp = 0, rt = 0, rRun = false, activeI = -1, fxDone = false;
  const fxs = $$('.fx-v');
  const fmt = (n, dec) => n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const countFx = () => fxs.forEach(el => {
    const to = parseFloat(el.dataset.to), dec = el.dataset.to.includes('.') ? 2 : 0, t0 = performance.now(), D = reduce ? 0 : 1300;
    const step = now => { const t = D ? Math.min(1, (now - t0) / D) : 1, e = 1 - Math.pow(1 - t, 3); el.textContent = fmt(to * e, dec); if (t < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  const setActive = i => {
    if (i === activeI) return; activeI = i;
    panels.forEach((p, j) => p.classList.toggle('on', j === i));
    if (i === 3 || (i > 3 && !fxDone)) { fxDone = true; countFx(); }
  };
  const reelMeasure = () => {
    if (mobile.matches) { rt = 0; return; }
    const r = reel.getBoundingClientRect(), span = reel.offsetHeight - innerHeight;
    rt = Math.min(1, Math.max(0, -r.top / span));
  };
  const reelFrame = () => {
    if (mobile.matches) { track.style.transform = ''; rRun = false; return; }
    rp += (rt - rp) * (instant ? 1 : .14);
    const max = Math.max(0, track.scrollWidth - track.clientWidth);
    track.style.transform = `translate3d(${(-rp * max).toFixed(1)}px,0,0)`;
    rbar.style.transform = `scaleX(${rp.toFixed(4)})`;
    // the panel nearest the viewport's centre-left is the live one
    const best = Math.min(panels.length - 1, Math.round(rp * (panels.length - 1) + .15));
    const rr = reel.getBoundingClientRect();
    if (rr.top < innerHeight * .6 && rr.bottom > innerHeight * .4) setActive(best);
    if (Math.abs(rt - rp) > .0005) requestAnimationFrame(reelFrame); else rRun = false;
  };
  const reelKick = () => { reelMeasure(); if (!rRun) { rRun = true; requestAnimationFrame(reelFrame); } };
  addEventListener('scroll', reelKick, { passive: true });
  addEventListener('resize', reelKick);
  reelKick();
  // mobile: panels are stacked, each comes alive as it scrolls in
  if ('IntersectionObserver' in window) {
    const pio = new IntersectionObserver(es => es.forEach(e => {
      if (!mobile.matches || !e.isIntersecting) return;
      const i = +e.target.dataset.i;
      e.target.classList.add('on');
      if (i === 3 && !e.target.dataset.done) { e.target.dataset.done = 1; countFx(); }
    }), { threshold: .45 });
    panels.forEach(p => pio.observe(p));
  }

  /* ---------- pricing period ---------- */
  const period = $('.period'), pBtns = $$('.period button'), prices = $$('.price b[data-m]');
  pBtns.forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.period;
    if (period.dataset.on === k || (!period.dataset.on && k === 'm')) return;
    period.dataset.on = k;
    pBtns.forEach(x => x.setAttribute('aria-checked', String(x === b)));
    prices.forEach(el => {
      el.classList.add('swap');
      setTimeout(() => { el.textContent = '€' + el.dataset[k]; el.classList.remove('swap'); }, reduce ? 0 : 220);
    });
  }));
  period.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const n = pBtns[e.key === 'ArrowRight' ? 1 : 0]; n.click(); n.focus(); e.preventDefault();
  });

  /* ---------- plan buttons carry the plan into the final form ---------- */
  const ctaPlan = $('#cta-plan');
  $$('[data-plan]').forEach(a => a.addEventListener('click', () => { ctaPlan.textContent = a.dataset.plan; }));

  /* ---------- quotes ---------- */
  const qSec = $('.quote'), qs = $$('.q'), qd = $$('.q-dots button');
  let qi = 0, qTimer = 0, qVisible = false;
  const showQ = i => {
    qi = (i + qs.length) % qs.length;
    qs.forEach((q, j) => q.classList.toggle('is-on', j === qi));
    qd.forEach((d, j) => { d.setAttribute('aria-selected', String(j === qi)); d.style.animation = 'none'; d.offsetWidth; d.style.animation = ''; });
    qd.forEach((d, j) => d.tabIndex = j === qi ? 0 : -1);
    clearTimeout(qTimer);
    if (qVisible && !reduce) qTimer = setTimeout(() => showQ(qi + 1), 6000);
  };
  qd.forEach((d, j) => d.addEventListener('click', () => showQ(j)));
  $('.q-dots').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    showQ(qi + (e.key === 'ArrowRight' ? 1 : -1)); qd[qi].focus(); e.preventDefault();
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => {
    qVisible = e.isIntersecting; qSec.classList.toggle('paused', !qVisible);
    if (qVisible) showQ(qi); else clearTimeout(qTimer);
  }).observe(qSec);
  showQ(0);

  /* ---------- FAQ ---------- */
  $$('.acc').forEach(acc => {
    const q = $('.acc-q', acc);
    q.addEventListener('click', () => {
      const open = !acc.classList.contains('is-open');
      $$('.acc.is-open').forEach(o => { if (o !== acc) { o.classList.remove('is-open'); $('.acc-q', o).setAttribute('aria-expanded', 'false'); } });
      acc.classList.toggle('is-open', open);
      q.setAttribute('aria-expanded', String(open));
    });
  });

  /* ---------- final reserve form ---------- */
  const cForm = $('#cta-form'), cInp = $('#c-email'), cMsg = $('#cta-msg');
  cForm.addEventListener('submit', e => {
    e.preventDefault();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cInp.value.trim());
    cForm.classList.toggle('is-bad', !ok); cMsg.classList.toggle('bad', !ok);
    if (!ok) { cMsg.textContent = 'Please enter a valid work email.'; cInp.focus(); return; }
    cMsg.textContent = `You're on the list for Kite ${ctaPlan.textContent} in ${NAMES[card.dataset.finish]}. Check ${cInp.value.trim()} for the next step.`;
    const b = $('button', cForm); b.innerHTML = 'Reserved<svg class="ico"><use href="#i-check"/></svg>'; b.disabled = true; cInp.disabled = true;
  });
  cInp.addEventListener('input', () => { cForm.classList.remove('is-bad'); cMsg.classList.remove('bad'); cMsg.textContent = ''; });

  /* ---------- dialogs (demo content) ---------- */
  const P = t => `<p>${t}</p>`;
  const DLG = {
    signin: { k: 'Welcome back', t: 'Sign in to <em>Kite</em>', b: P('We\u2019ll email you a one-time sign-in link. No passwords to forget.'), form: true },
    about: { k: 'Company', t: 'About <em>Kite</em>', b: P('Kite is a Berlin team of 38 designers, engineers and former CFOs building the company card we always wanted: beautiful in the hand, quiet in the books.') + P('Founded 2024. Backed by people who have run finance teams, not just funded them.') },
    careers: { k: 'Company', t: 'Join the <em>crew</em>', b: '<h4>Senior Product Designer</h4>' + P('Berlin or remote (EU) · Full-time') + '<h4>Staff Backend Engineer, Ledger</h4>' + P('Berlin · Full-time') + '<h4>Partnerships Lead, DACH</h4>' + P('Munich · Full-time') + P('Write to jobs@kite.example and tell us about something you shipped.') },
    press: { k: 'Company', t: 'Press <em>kit</em>', b: P('Logos, card renders and founder photos are available on request.') + P('Press contact: press@kite.example') },
    terms: { k: 'Legal', t: 'Terms of <em>use</em>', b: P('This is a demo website made for a design portfolio. Kite is a fictional product; no cards are issued and no payments are taken.') + P('All names, prices and figures on this page are illustrative.') },
    privacy: { k: 'Legal', t: 'Privacy', b: P('This demo stores nothing. Email addresses typed into the forms stay in your browser and are never sent anywhere.') + P('No analytics, no tracking cookies.') },
    imprint: { k: 'Legal', t: 'Imprint', b: P('Kite Cards GmbH (fictional)<br>Torstraße 101, 10119 Berlin') + P('Demo project · Design and build: Marti Studio') },
    cookies: { k: 'Legal', t: 'Cookies', b: P('This site uses no cookies at all. There is nothing to accept.') }
  };
  const dlg = $('#dlg'), dlgC = $('#dlg-c');
  let opener = null;
  const openDlg = key => {
    const d = DLG[key]; if (!d) return;
    dlgC.innerHTML = `<span class="kicker">${d.k}</span><h3 id="dlg-t">${d.t}</h3><div class="dlg-body">${d.b}</div>` +
      (d.form ? `<form class="dlg-form" id="dlg-form" novalidate><label class="sr" for="d-email">Work email</label><input id="d-email" type="email" placeholder="Work email" autocomplete="email"><button class="pill pill--ember" type="submit">Email me a link<svg class="ico"><use href="#i-arrow"/></svg></button><p class="cta-msg" id="d-msg" role="status"></p></form>` : '');
    const f = $('#dlg-form', dlgC);
    if (f) f.addEventListener('submit', e => {
      e.preventDefault();
      const i = $('#d-email', f), m = $('#d-msg', f), ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(i.value.trim());
      m.classList.toggle('bad', !ok);
      if (!ok) { m.textContent = 'Please enter a valid work email.'; i.focus(); return; }
      m.textContent = `Link sent to ${i.value.trim()}. It works for 15 minutes.`;
      const b = $('button', f); b.innerHTML = 'Sent<svg class="ico"><use href="#i-check"/></svg>'; b.disabled = true; i.disabled = true;
    });
    dlg.showModal();
    document.documentElement.style.overflow = 'hidden';
  };
  dlg.addEventListener('close', () => { document.documentElement.style.overflow = ''; if (opener) opener.focus(); });
  $('#dlg-x').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }); // backdrop
  $$('[data-dlg]').forEach(b => b.addEventListener('click', () => { opener = b; openDlg(b.dataset.dlg); }));
})();
