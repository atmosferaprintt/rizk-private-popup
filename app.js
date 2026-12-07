(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isAndroid = /Android/i.test(navigator.userAgent);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const body = document.body;
  const loader = $('#loader');
  const gate = $('#gate');
  const gateVideo = $('#gateVideo');
  const card = $('#card');
  const cardContent = $('#cardContent');
  const bow = $('#bow');
  const hint = $('#hint');
  const site = $('#site');
  const hero = $('#hero');
  const thread = $('#thread');
  const threadStitch = $('#threadStitch');
  const soundBtn = $('#sound');
  const music = $('#music');
  const finale = $('#finale');

  /* ---------- имя гостя: ?to=Имя ---------- */
  const params = new URLSearchParams(location.search);
  const guest = (params.get('to') || params.get('name') || '').trim().replace(/\s+/g, ' ').slice(0, 32);
  if (guest) $$('[data-name]').forEach(el => { el.textContent = guest; });

  function fitCardName() {
    const el = $('.card__name');
    el.style.fontSize = '';
    const cs = getComputedStyle(el.parentElement);
    const max = el.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    let fs = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > max && fs > 18) { fs -= 1; el.style.fontSize = fs + 'px'; }
  }

  /* ---------- слова письма для поочерёдного проявления ---------- */
  $$('[data-words]').forEach(el => {
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(t => {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.append(' '); return; }
            const s = document.createElement('span');
            s.className = 'w'; s.style.setProperty('--i', i++); s.textContent = t;
            frag.append(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
  });

  /* ---------- холст: снег и искры ---------- */
  const fx = $('#fx');
  const ctx = fx.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    fx.width = W * DPR; fx.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    fitCardName();
  }
  const flakeSprite = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(.35, 'rgba(255,255,255,.85)');
    rg.addColorStop(.7, 'rgba(225,234,246,.25)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    return c;
  })();
  const flakes = [];
  function makeFlake(top) {
    const z = Math.random();                // 0 дальний, 1 ближний
    return {
      x: Math.random() * innerWidth,
      y: top ? -20 - Math.random() * innerHeight * .2 : Math.random() * innerHeight,
      r: 1.2 + z * z * 7.5,
      vy: 14 + z * 46,
      sway: 8 + Math.random() * 22,
      ph: Math.random() * Math.PI * 2,
      a: z > .82 ? .45 : .55 + z * .4,
      z
    };
  }
  for (let i = 0, n = innerWidth > 700 ? 70 : 46; i < n; i++) flakes.push(makeFlake(false));

  const sparks = [];
  function burst(x, y) {
    const n = reduce ? 0 : 46;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 260;
      sparks.push({
        x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 60,
        life: 0, max: .8 + Math.random() * .9,
        s: 2 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        c: Math.random() < .18 ? '120,140,255' : (Math.random() < .5 ? '255,255,255' : '214,228,255')
      });
    }
  }
  function drawStar(x, y, s, a, rot, c) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.globalAlpha = a;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.6);
    g.addColorStop(0, `rgba(${c},1)`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s * 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(${c},1)`;
    ctx.beginPath();
    ctx.moveTo(0, -s * 2.4); ctx.lineTo(s * .18, -s * .18); ctx.lineTo(s * 2.4, 0); ctx.lineTo(s * .18, s * .18);
    ctx.lineTo(0, s * 2.4); ctx.lineTo(-s * .18, s * .18); ctx.lineTo(-s * 2.4, 0); ctx.lineTo(-s * .18, -s * .18);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  let snowMode = 'gate';   // 'gate' | 'finale' | 'off'
  let finaleTop = 0;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, W, H);

    let clipTop = 0, drawSnow = snowMode === 'gate';
    if (snowMode === 'finale') {
      const r = finale.getBoundingClientRect();
      finaleTop = r.top;
      drawSnow = r.top < H && r.bottom > 0;
      clipTop = Math.max(0, r.top);
    }
    if (drawSnow && !reduce) {
      ctx.save();
      if (clipTop > 0) { ctx.beginPath(); ctx.rect(0, clipTop, W, H - clipTop); ctx.clip(); }
      const t = now / 1000;
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += Math.sin(t * .6 + f.ph) * f.sway * dt + tiltX * f.z * 18 * dt;
        if (f.y > H + 20) Object.assign(f, makeFlake(true));
        if (f.x < -20) f.x = W + 20; else if (f.x > W + 20) f.x = -20;
        const s = f.r * 2;
        ctx.globalAlpha = f.a;
        ctx.drawImage(flakeSprite, f.x - s, f.y - s, s * 2, s * 2);
      }
      ctx.restore();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += dt;
      if (p.life > p.max) { sparks.splice(i, 1); continue; }
      p.vx *= (1 - 2.2 * dt); p.vy = p.vy * (1 - 2.2 * dt) + 120 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 2;
      const k = p.life / p.max;
      const a = k < .15 ? k / .15 : 1 - (k - .15) / .85;
      drawStar(p.x, p.y, p.s * (1 - k * .5), a, p.rot, p.c);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  /* ---------- наклон открытки ---------- */
  let tiltX = 0, tiltY = 0, tx = 0, ty = 0, rx = 0, ry = 0;
  let tiltOn = true;
  function onPointer(e) {
    const p = e.touches ? e.touches[0] : e;
    if (!p) return;
    tx = clamp((p.clientX / innerWidth) * 2 - 1, -1, 1);
    ty = clamp((p.clientY / innerHeight) * 2 - 1, -1, 1);
  }
  gate.addEventListener('pointermove', onPointer, { passive: true });
  gate.addEventListener('touchmove', onPointer, { passive: true });
  gate.addEventListener('pointerleave', () => { tx = ty = 0; });
  if (isAndroid) {
    addEventListener('deviceorientation', e => {
      if (e.gamma == null) return;
      tx = clamp(e.gamma / 25, -1, 1);
      ty = clamp((e.beta - 45) / 25, -1, 1);
    }, { passive: true });
  }
  const branches = $$('.gate__branch');
  function tiltLoop(now) {
    if (!tiltOn) return;
    const t = now / 1000;
    tiltX += (tx - tiltX) * .06; tiltY += (ty - tiltY) * .06;
    rx = -tiltY * 7 + Math.sin(t * .9) * 1.4;
    ry = tiltX * 9 + Math.cos(t * .7) * 1.8;
    card.style.setProperty('--rx', rx.toFixed(2) + 'deg');
    card.style.setProperty('--ry', ry.toFixed(2) + 'deg');
    branches[0].style.translate = `${(-tiltX * 14).toFixed(1)}px ${(-tiltY * 10 + Math.sin(t * .8) * 3).toFixed(1)}px`;
    branches[1].style.translate = `${(-tiltX * 18).toFixed(1)}px ${(-tiltY * 12 + Math.cos(t * .7) * 3).toFixed(1)}px`;
    requestAnimationFrame(tiltLoop);
  }

  /* ---------- музыка (Web Audio: на iOS громкость элемента не меняется) ---------- */
  let actx = null, gain = null, playing = false;
  function ensureAudio() {
    if (actx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      actx = new AC();
      const src = actx.createMediaElementSource(music);
      gain = actx.createGain(); gain.gain.value = 0;
      src.connect(gain); gain.connect(actx.destination);
    } catch (e) { actx = null; gain = null; }
  }
  function fadeTo(v, sec) {
    if (gain && actx) {
      const n = actx.currentTime;
      gain.gain.cancelScheduledValues(n);
      gain.gain.setValueAtTime(gain.gain.value, n);
      gain.gain.linearRampToValueAtTime(v, n + sec);
    } else music.volume = v;
  }
  function playMusic() {
    ensureAudio();
    if (actx && actx.state === 'suspended') actx.resume();
    if (music.preload === 'none') { music.preload = 'auto'; }
    const p = music.play();
    playing = true; soundBtn.classList.add('is-playing'); soundBtn.setAttribute('aria-pressed', 'true');
    fadeTo(.85, 2.8);
    if (p && p.catch) p.catch(() => { playing = false; soundBtn.classList.remove('is-playing'); soundBtn.setAttribute('aria-pressed', 'false'); });
  }
  function pauseMusic() {
    playing = false; soundBtn.classList.remove('is-playing'); soundBtn.setAttribute('aria-pressed', 'false');
    fadeTo(0, .6);
    setTimeout(() => { if (!playing) music.pause(); }, 650);
  }
  soundBtn.addEventListener('click', () => (playing ? pauseMusic() : playMusic()));
  let wasPlaying = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wasPlaying = playing; if (playing) { music.pause(); } }
    else if (wasPlaying) { music.play().catch(() => {}); }
  });

  /* ---------- раскрытие ---------- */
  let opened = false;
  function ringPoint() {
    const r = bow.getBoundingClientRect();
    return { x: r.left + r.width * .498, y: r.top + r.height * .37 };
  }
  async function openInvite() {
    if (opened) return;
    opened = true;
    if (navigator.vibrate) navigator.vibrate([12, 40, 18]);
    playMusic();
    const pt = ringPoint();
    burst(pt.x, pt.y);

    hint.animate([{ opacity: getComputedStyle(hint).opacity }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
    gate.classList.add('is-opening');

    // открытка выравнивается
    tiltOn = false;
    card.animate([
      { transform: `rotateX(${rx}deg) rotateY(${ry}deg)` },
      { transform: 'rotateX(0deg) rotateY(0deg)' }
    ], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });

    // бант поднимается и улетает
    const sh = 'drop-shadow(0 10px 12px rgba(10,14,22,.35)) drop-shadow(0 2px 2px rgba(10,14,22,.3))';
    bow.querySelector('.bow__halo').style.display = 'none';
    bow.animate([
      { transform: 'translateZ(30px)', filter: sh + ' blur(0px)', opacity: 1 },
      { transform: 'translateZ(60px) translateY(-10px) scale(1.06)', filter: sh + ' blur(0px)', opacity: 1, offset: .22 },
      { transform: 'translateZ(160px) translate(16vw,-46vh) rotate(26deg) scale(1.45)', filter: sh + ' blur(7px)', opacity: 0 }
    ], { duration: 1250, easing: 'cubic-bezier(.55,0,.25,1)', fill: 'forwards' });

    // лента соскальзывает за края открытки
    const ease = 'cubic-bezier(.7,0,.2,1)';
    $('.ribbon__part--top').animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }],
      { duration: 900, delay: 320, easing: ease, fill: 'forwards' });
    $('.ribbon__part--bottom').animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)' }],
      { duration: 900, delay: 320, easing: ease, fill: 'forwards' });

    // надписи на открытке гаснут
    cardContent.animate([{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(6px)' }],
      { duration: 520, delay: 980, easing: 'ease-in', fill: 'forwards' });

    await wait(1250);

    // бумага открытки разворачивается на весь экран
    const r = card.getBoundingClientRect();
    site.classList.add('is-open');
    site.style.zIndex = 35;
    const hr = hero.getBoundingClientRect();
    const SH = site.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const from = `inset(${r.top}px ${vw - r.right}px ${SH - r.bottom}px ${r.left}px round 3px)`;
    const to = `inset(0px ${vw - hr.right}px ${SH - innerHeight}px ${hr.left}px round 0px)`;
    const exp = site.animate([{ clipPath: from }, { clipPath: to }], { duration: 1300, easing: 'cubic-bezier(.76,0,.16,1)', fill: 'forwards' });
    gate.animate([{ transform: 'scale(1)', filter: 'blur(0px)' }, { transform: 'scale(1.1)', filter: 'blur(3px)' }],
      { duration: 1300, easing: 'cubic-bezier(.76,0,.16,1)', fill: 'forwards' });
    $$('.prop').forEach((p, i) => p.animate(
      [{ opacity: 0, transform: `translate(${i ? 40 : -40}px, ${i ? 40 : -40}px) scale(.9)` }, { opacity: 1, transform: 'none' }],
      { duration: 1600, delay: 700, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
    setTimeout(() => hero.classList.add('is-in'), 760);

    await exp.finished.catch(() => {});
    exp.cancel();
    site.style.clipPath = 'none';
    site.style.zIndex = '';
    gate.classList.add('is-gone');
    gateVideo.pause();
    snowMode = 'off';
    body.classList.remove('is-locked');
    thread.classList.add('is-on');
    soundBtn.classList.add('is-on');
    startScrollFx();
  }
  bow.addEventListener('pointerdown', e => e.preventDefault());
  bow.addEventListener('click', openInvite);
  card.addEventListener('click', e => { if (!bow.contains(e.target)) openInvite(); });
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- скролл: лента-закладка, параллакс, стопка карточек ---------- */
  const props = $$('[data-parallax]');
  const worlds = $$('[data-world]');
  worlds.forEach(w => { const d = document.createElement('div'); d.className = 'world__dim'; w.append(d); });
  let ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = scrollY;
      const max = document.documentElement.scrollHeight - innerHeight;
      threadStitch.style.setProperty('--p', clamp(y / max, 0, 1).toFixed(4));
      if (y < innerHeight * 1.5) props.forEach(p => { p.style.transform = `translateY(${(y * parseFloat(p.dataset.parallax)).toFixed(1)}px)`; });
      for (let i = 0; i < worlds.length; i++) {
        const w = worlds[i], next = worlds[i + 1];
        const top = w.getBoundingClientRect().top;
        // входящая карточка: скруглённые верхние углы, пока наезжает
        const rr = clamp(top / innerHeight, 0, 1) * 26;
        w.style.borderRadius = i ? `${rr.toFixed(1)}px ${rr.toFixed(1)}px 0 0` : '';
        if (!next) continue;
        const nt = next.getBoundingClientRect().top;
        const k = 1 - clamp(nt / innerHeight, 0, 1);
        w.style.transform = `scale(${(1 - k * .07).toFixed(4)})`;
        w.lastElementChild.style.opacity = (k * .55).toFixed(3);
      }
    });
  }
  function startScrollFx() {
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- появление по мере прокрутки ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('is-in');
      io.unobserve(en.target);
      if (en.target === finale) snowMode = 'finale';
    });
  }, { threshold: .18 });
  $$('[data-reveal],[data-words],[data-write],[data-world]').forEach(el => io.observe(el));
  io.observe(finale);

  /* ---------- видео: грузим и играем только рядом с экраном ---------- */
  const vio = new IntersectionObserver(entries => {
    entries.forEach(en => {
      const v = en.target;
      if (en.isIntersecting) {
        if (!v.src && v.dataset.src) { v.src = v.dataset.src; v.load(); }
        const p = v.play(); if (p && p.catch) p.catch(() => {});
      } else if (!v.paused) v.pause();
    });
  }, { rootMargin: '60% 0px' });
  $$('video[data-src]').forEach(v => vio.observe(v));

  /* ---------- отсчёт до встречи: 12.12.2026 13:00 МСК ---------- */
  const START = Date.UTC(2026, 11, 12, 10, 0, 0);
  const plural = (n, f) => { const a = n % 10, b = n % 100; return f[(a === 1 && b !== 11) ? 0 : (a >= 2 && a <= 4 && (b < 12 || b > 14)) ? 1 : 2]; };
  const cd = $('#countdown');
  function tick() {
    const ms = START - Date.now();
    if (ms <= 0) { cd.hidden = true; return; }
    cd.hidden = false;
    const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
    $('[data-cd="d"]').textContent = d; $('[data-cd-l="d"]').textContent = plural(d, ['день', 'дня', 'дней']);
    $('[data-cd="h"]').textContent = h; $('[data-cd-l="h"]').textContent = plural(h, ['час', 'часа', 'часов']);
    $('[data-cd="m"]').textContent = m; $('[data-cd-l="m"]').textContent = plural(m, ['минута', 'минуты', 'минут']);
  }
  tick(); setInterval(tick, 20000);

  /* ---------- маршрут и календарь ---------- */
  $('#routeBtn').href = 'https://yandex.ru/maps/?text=' + encodeURIComponent('RIZK, улица Расула Гамзатова, 19, Махачкала');
  if (isAndroid) {
    const q = new URLSearchParams({
      action: 'TEMPLATE',
      text: 'PRIVATE POP-UP · RIZK × LANCÉ JEWELS × KARINA EL',
      dates: '20261212T100000Z/20261212T123000Z',
      location: 'Ресторан RIZK, ул. Расула Гамзатова, 19',
      details: 'Закрытая встреча для гостей уровня Premier +'
    });
    const cal = $('#calBtn'); cal.href = 'https://calendar.google.com/calendar/render?' + q; cal.target = '_blank'; cal.rel = 'noopener';
  }

  $('#replay').addEventListener('click', () => { location.href = location.pathname + location.search; });

  /* ---------- загрузка и вход ---------- */
  const decode = src => new Promise(res => { const i = new Image(); i.onload = i.onerror = () => (i.decode ? i.decode().catch(() => {}).then(res) : res()); i.src = src; });
  const fontsReady = document.fonts
    ? Promise.all([
        document.fonts.load('60px "Great Vibes"', 'Рабия'),
        document.fonts.load('600 12px Montserrat', 'PRIVATE'),
        document.fonts.load('300 16px Montserrat', 'с'),
        document.fonts.load('500 16px Montserrat', 'P')
      ]).catch(() => {})
    : Promise.resolve();
  Promise.race([
    Promise.all([fontsReady, decode('assets/bow.webp'), decode('assets/bg-poster.webp'), decode('assets/branch-a.webp')]),
    wait(4000)
  ]).then(enter);

  function enter() {
    resize();
    addEventListener('resize', resize);
    requestAnimationFrame(frame);
    loader.classList.add('is-done');
    const p = gateVideo.play(); if (p && p.catch) p.catch(() => {});
    card.animate([
      { opacity: 0, transform: 'translateY(40px) rotateX(18deg) scale(.94)', filter: 'blur(10px)' },
      { opacity: 1, transform: 'translateY(0) rotateX(0deg) scale(1)', filter: 'blur(0px)' }
    ], { duration: 1500, delay: 250, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' })
      .finished.then(() => { card.style.opacity = 1; requestAnimationFrame(tiltLoop); });
    card.style.opacity = 1;
    bow.animate([
      { opacity: 0, transform: 'translateZ(30px) translateY(-26px) scale(1.25) rotate(-6deg)' },
      { opacity: 1, transform: 'translateZ(30px) translateY(0) scale(1) rotate(0deg)' }
    ], { duration: 1100, delay: 1050, easing: 'cubic-bezier(.2,1.4,.35,1)', fill: 'backwards' });
    $$('.gate__branch').forEach((b, i) => b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1800, delay: 100 + i * 200, fill: 'backwards' }));
    hint.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
      { duration: 900, delay: 2000, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
    setTimeout(() => { const pt = ringPoint(); if (!opened) burst(pt.x, pt.y); sparks.splice(12); }, 2150);
  }
})();
