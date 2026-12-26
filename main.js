(() => {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ===== 1. Interactive particle web ===== */
  const canvas = document.getElementById('bg');
  const ctx = canvas.getContext('2d');
  const TEAL = '20,184,166';
  const mouse = { x: -9999, y: -9999, active: false };
  let W = 0, H = 0, dpr = 1, parts = [], last = 0;

  const LINK = 130;        // max distance between linked particles
  const M_RADIUS = 170;    // mouse influence radius
  const M_PULL = 0.03;     // attraction strength
  const MAX_V = 2.2;
  const pulses = [];       // click shockwaves

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.max(110, Math.min(340, Math.floor((W * H) / 4750)));
    parts = Array.from({ length: count }, () => {
      const a = Math.random() * Math.PI * 2, s = 0.15 + Math.random() * 0.3;
      return { x: Math.random() * W, y: Math.random() * H, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 1 + Math.random() * 1.4 };
    });
  }

  function step(t) {
    const dt = Math.min((t - last) / 16.67 || 1, 3); // frame-rate independent
    last = t;
    ctx.clearRect(0, 0, W, H);

    for (const p of parts) {
      if (mouse.active) {
        const dx = mouse.x - p.x, dy = mouse.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < M_RADIUS && d > 1) {
          const f = (1 - d / M_RADIUS);
          // pull toward cursor, but keep a small gap so particles orbit rather than clump
          const k = d < 70 ? -M_PULL * 2.5 : M_PULL; // keep a gap around the cursor so particles never pile up
          p.vx += (dx / d) * f * k * 10 * dt * 0.1;
          p.vy += (dy / d) * f * k * 10 * dt * 0.1;
        }
      }
      // click shockwaves push particles outward
      for (const w of pulses) {
        const dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy) || 1;
        const band = Math.abs(d - w.r);
        if (band < 60) {
          const f = (1 - band / 60) * w.life * 0.9;
          p.vx += (dx / d) * f * dt; p.vy += (dy / d) * f * dt;
        }
      }
      // damping keeps motion smooth; tiny drift prevents particles from stopping
      p.vx *= Math.pow(0.985, dt); p.vy *= Math.pow(0.985, dt);
      const sp = Math.hypot(p.vx, p.vy);
      if (sp < 0.12) { p.vx += (Math.random() - 0.5) * 0.02; p.vy += (Math.random() - 0.5) * 0.02; }
      if (sp > MAX_V) { p.vx = (p.vx / sp) * MAX_V; p.vy = (p.vy / sp) * MAX_V; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
      if (p.y < -10) p.y = H + 10; else if (p.y > H + 10) p.y = -10;
    }

    // advance click shockwaves
    for (let k = pulses.length - 1; k >= 0; k--) {
      const w = pulses[k]; w.r += 9 * dt; w.life -= 0.014 * dt;
      if (w.life <= 0) pulses.splice(k, 1);
      else {
        ctx.strokeStyle = `rgba(94,234,212,${w.life * 0.5})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // links between particles: near the cursor they reach farther, glow and thicken
    for (let i = 0; i < parts.length; i++) {
      const a = parts[i];
      for (let j = i + 1; j < parts.length; j++) {
        const b = parts[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        let reach = LINK, boost = 0;
        if (mouse.active) {
          const md = Math.hypot((a.x + b.x) / 2 - mouse.x, (a.y + b.y) / 2 - mouse.y);
          if (md < M_RADIUS) { boost = 1 - md / M_RADIUS; reach = LINK * (1 + boost * 0.2); }
        }
        if (d2 < reach * reach) {
          const al = (1 - Math.sqrt(d2) / reach) * (0.4 + boost * 0.2);
          ctx.strokeStyle = boost > 0.05 ? `rgba(94,234,212,${al})` : `rgba(${TEAL},${al})`;
          ctx.lineWidth = 1 + boost * 0.3;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      // links from the cursor to every nearby particle
      if (mouse.active) {
        const dx = a.x - mouse.x, dy = a.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < M_RADIUS) {
          ctx.strokeStyle = `rgba(94,234,212,${(1 - d / M_RADIUS) * 0.55})`;
          ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
      }
    }

    // dots
    for (const p of parts) {
      ctx.fillStyle = `rgba(${TEAL},.85)`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    if (mouse.active) {
      ctx.fillStyle = 'rgba(94,234,212,.9)';
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(step);
  }

  function drawStatic() { last = 0; step(16.67); }
  resize();
  window.addEventListener('resize', () => { resize(); if (reduce) drawStatic(); });
  window.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; });
  window.addEventListener('pointerleave', () => { mouse.active = false; });
  document.addEventListener('mouseleave', () => { mouse.active = false; });
  window.addEventListener('blur', () => { mouse.active = false; });
  window.addEventListener('touchend', () => { mouse.active = false; });
  window.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button,input,textarea,label')) return;
    pulses.push({ x: e.clientX, y: e.clientY, r: 0, life: 1 });
  });
  if (reduce) {
    // single static frame, no animation loop
    const orig = window.requestAnimationFrame;
    window.requestAnimationFrame = () => 0;
    step(16.67);
    window.requestAnimationFrame = orig;
  } else {
    requestAnimationFrame(step);
  }

  /* ===== 2. Nav: solid on scroll, mobile menu, active link ===== */
  const nav = document.getElementById('nav');
  const links = document.getElementById('links');
  const toggle = document.getElementById('navToggle');
  const onScroll = () => nav.classList.toggle('solid', window.scrollY > 30);
  onScroll(); window.addEventListener('scroll', onScroll, { passive: true });

  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
  links.addEventListener('click', e => {
    if (e.target.closest('a')) { links.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); }
  });

  const navLinks = [...links.querySelectorAll('a')];
  const sections = navLinks.map(a => document.querySelector(a.getAttribute('href')));
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach(s => s && io.observe(s));

  /* ===== 3. Project galleries ===== */
  document.querySelectorAll('[data-gallery]').forEach(g => {
    const slides = [...g.querySelectorAll('.slide')];
    const dotsBox = g.querySelector('.dots');
    let i = 0;
    const dots = slides.map((_, n) => {
      const b = document.createElement('button');
      b.setAttribute('aria-label', 'المعاينة ' + (n + 1));
      b.addEventListener('click', () => go(n));
      dotsBox.appendChild(b); return b;
    });
    function go(n) {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle('on', k === i));
      dots.forEach((d, k) => d.classList.toggle('on', k === i));
    }
    // RTL: the right-pointing arrow goes to the previous item
    g.querySelector('.prev').addEventListener('click', () => go(i - 1));
    g.querySelector('.next').addEventListener('click', () => go(i + 1));
    g.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') go(i + 1);
      if (e.key === 'ArrowRight') go(i - 1);
    });
    go(0);
  });

  /* ===== 4. Skills filter ===== */
  const chips = document.querySelectorAll('.chip');
  const items = document.querySelectorAll('.ach');
  chips.forEach(c => c.addEventListener('click', () => {
    chips.forEach(x => x.classList.toggle('on', x === c));
    const f = c.dataset.f;
    items.forEach(it => {
      const show = f === 'all' || it.dataset.c === f;
      it.classList.toggle('hide', !show);
      if (show) { it.classList.remove('pop'); void it.offsetWidth; it.classList.add('pop'); }
    });
  }));

  /* ===== 5. Contact form (opens the visitor's email app) ===== */
     const WEBHOOK_URL = 'https://hook.eu1.make.com/6u01kmpra21ahtiqy1syititk76qaatm';
  const form = document.getElementById('contactForm');
  const status = document.getElementById('formStatus');
  form.addEventListener('submit', e => {
    e.preventDefault();
    let ok = true;
    form.querySelectorAll('input,textarea').forEach(el => {
      const bad = !el.value.trim() || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(el.value));
      el.classList.toggle('invalid', bad);
      if (bad) ok = false;
    });
    status.classList.toggle('err', !ok);
    if (!ok) { status.textContent = 'أكمل الحقول المطلوبة وتأكد من صحة البريد الإلكتروني.'; return; }
     const inputs = form.querySelectorAll('input, textarea');
    const uName = inputs[0] ? inputs[0].value.trim() : '';
    const uEmail = inputs[1] ? inputs[1].value.trim() : '';
    const uMsg = inputs[2] ? inputs[2].value.trim() : '';
   const fullUrl = WEBHOOK_URL + '?name=' + encodeURIComponent(uName + ' (' + uEmail + ')') + '&message=' + encodeURIComponent(uMsg);
    fetch(fullUrl, { mode: 'no-cors' }).then(() => {
      status.textContent = 'شكراً لتواصلك مع اليمان! تم استلام رسالتك بنجاح وسأرد عليك قريباً.';
      form.reset();
    });

  });

  /* ===== 6. Global network band: the photo with live arcs between its glowing nodes ===== */
  (() => {
    const c = document.getElementById('net');
    if (!c) return;
    const g = c.getContext('2d');
    const IW = 720, IH = 404, TAU = Math.PI * 2, FOCUS = 0.42, CELL = 28, IMG_ALPHA = 0.5; // IMG_ALPHA: photo opacity (1 = solid)
    const rc = document.createElement('canvas'), rg = rc.getContext('2d'); // off-screen digit rain
    const pc = document.createElement('canvas'), pg = pc.getContext('2d'); // the photo alone, so only it gets the long soft fade
    let cols = [], fadeGrad = null;
    const img = new Image();
    let ready = false;
    const tint = document.createElement('canvas');
    img.onload = () => {
      tint.width = IW; tint.height = IH;
      const t = tint.getContext('2d');
      t.drawImage(img, 0, 0);
      t.globalCompositeOperation = 'color'; t.fillStyle = '#14b8a6'; t.fillRect(0, 0, IW, IH); // keep the photo's light and dark, swap its hue to teal
      ready = true; if (reduce) still();
    };
    img.src = 'globe.jpg'; // keep globe.jpg in the same folder as index.html

    // glowing node positions measured on the photo (pixels of the 720x404 original)
    const P = {
      A1: [220, 135], A2: [268, 138], A3: [318, 123], A4: [405, 132], A5: [478, 140],
      B6: [123, 164], B7: [70, 182], B8: [23, 230], B9: [40, 254], B10: [30, 296], B11: [5, 341], B12: [68, 395],
      C13: [185, 243], C14: [289, 248], C15: [310, 268], C16: [467, 274], C17: [431, 296], C18: [411, 313],
      D19: [468, 345], D20: [340, 346], D21: [376, 345], D22: [250, 347], D23: [120, 348],
      E24: [549, 316], E25: [641, 342], E26: [580, 235], E27: [638, 229], E28: [698, 254], E29: [657, 202], E30: [654, 183],
      F31: [394, 390], F32: [705, 373], G33: [492, 168], G34: [533, 159], H36: [43, 207]
    };
    const LINKS = ('A1-A2 A2-A3 A3-A4 A4-A5 A5-G33 G33-G34 G34-E27 E27-E29 E29-E30 E30-E28 B6-A1 B7-B6 B7-A2 B8-B7 B9-B8 H36-B7 ' +
      'B10-B9 B11-B10 B11-D23 B12-B11 B12-D23 B9-C13 C13-C14 C14-C16 C16-E26 E26-E27 C14-C15 C15-D20 C16-C17 C17-C18 C18-D19 C18-D21 ' +
      'D21-D20 D20-D22 D22-D23 D21-D19 D19-E25 E25-E24 E24-C18 E24-E26 E25-E28 E25-F32 E26-E28 F31-D21 F31-D20 F32-F31 A3-E27 A1-C16 ' +
      'D23-C13 A5-E26 B8-C14').split(' ').map(s => s.split('-'));

    const nodes = {};
    Object.keys(P).forEach(k => { nodes[k] = { px: P[k][0], py: P[k][1], x: 0, y: 0, ph: Math.random() * 6, glow: 0, edges: [] }; });
    const edges = LINKS.map((l, i) => {
      const a = nodes[l[0]], b = nodes[l[1]];
      const e = { a, b, seed: i * 1.7, dir: i % 2 ? 1 : -1, cx: 0, cy: 0, len: 1, hot: 0 };
      a.edges.push(e); b.edges.push(e);
      return e;
    });
    const list = Object.keys(nodes).map(k => nodes[k]);

    let w = 0, h = 0, packets = [], ripples = [], hover = null, visible = false, prev = 0, par = 0;
    const L = { s: 1, ox: 0, oy: 0 };
    const mouse = { x: -999, y: -999, in: false };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = arr => arr[(Math.random() * arr.length) | 0];
    const qp = (e, t) => { const u = 1 - t; return { x: u * u * e.a.x + 2 * u * t * e.cx + t * t * e.b.x, y: u * u * e.a.y + 2 * u * t * e.cy + t * t * e.b.y }; };

    function size() {
      const d = Math.min(window.devicePixelRatio || 1, 2);
      w = c.clientWidth; h = c.clientHeight;
      c.width = w * d; c.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
      rc.width = w * d; rc.height = h * d; rg.setTransform(d, 0, 0, d, 0, 0);
      pc.width = w * d; pc.height = h * d; pg.setTransform(d, 0, 0, d, 0, 0);
      // very gentle vertical fade: eased curve (smootherstep) over the top and bottom 40% of the band
      fadeGrad = pg.createLinearGradient(0, 0, 0, h);
      for (let i = 0; i <= 8; i++) {
        const t = i / 8, a = 1 - t * t * t * (t * (t * 6 - 15) + 10);
        fadeGrad.addColorStop(t * 0.4, `rgba(0,0,0,${a})`); fadeGrad.addColorStop(1 - t * 0.4, `rgba(0,0,0,${a})`);
      }
      cols = Array.from({ length: Math.ceil(w / CELL) }, (_, i) => ({ x: i * CELL + CELL / 2, y: rnd(-30, h / CELL), v: rnd(3, 8), acc: 0, ch: '' }));
    }
    const bit = () => (Math.random() < 0.5 ? '0' : '1');
    // Matrix rain: a bright head digit per column, leaving a trail that fades away
    function stepRain(dt) {
      rg.globalCompositeOperation = 'destination-out';
      rg.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 1.6)})`; rg.fillRect(0, 0, w, h);
      rg.globalCompositeOperation = 'source-over';
      rg.font = `${CELL - 2}px "Courier New",monospace`; rg.textAlign = 'center'; rg.textBaseline = 'middle';
      for (const k of cols) {
        k.acc += k.v * dt;
        while (k.acc >= 1) {
          k.acc--;
          if (k.y >= 0 && k.ch) { // the old head cools down to the trail colour
            rg.clearRect(k.x - CELL / 2, k.y * CELL - CELL / 2, CELL, CELL);
            rg.fillStyle = 'rgba(94,234,212,.75)'; rg.fillText(k.ch, k.x, k.y * CELL);
          }
          k.y++;
          if (k.y * CELL > h + CELL) { k.y = Math.random() < 0.7 ? 0 : -rnd(2, 20); k.v = rnd(3, 8); }
          if (k.y >= 0) { k.ch = bit(); rg.fillStyle = 'rgba(224,255,250,.98)'; rg.fillText(k.ch, k.x, k.y * CELL); }
          else k.ch = '';
        }
      }
      if (mouse.in) {
        rg.fillStyle = 'rgba(224,255,250,.98)';
        for (let i = 0; i < 3; i++) rg.fillText(bit(), mouse.x + rnd(-45, 45), mouse.y + rnd(-45, 45));
      }
    }
    // map photo coordinates to the canvas ("cover"), then bend every link into an upward arc
    function layout() {
      const s = Math.max(w / IW, h / IH) * 1.04;
      L.s = s; L.ox = (w - IW * s) / 2 + par * 0.6; L.oy = (h - IH * s) * FOCUS + par;
      list.forEach(n => { n.x = L.ox + n.px * s; n.y = L.oy + n.py * s; });
      edges.forEach(e => {
        const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, len = Math.hypot(dx, dy) || 1;
        let nx = dy / len, ny = -dx / len;
        if (ny > 0) { nx = -nx; ny = -ny; }
        e.cx = (e.a.x + e.b.x) / 2 + nx * len * 0.24; e.cy = (e.a.y + e.b.y) / 2 + ny * len * 0.24; e.len = len * 1.1;
      });
    }
    function send(e, from, v) { packets.push({ e, t: 0, v: v || rnd(120, 220), rev: e.b === from }); }

    function update(dt) {
      stepRain(dt);
      par += ((mouse.in ? (h / 2 - mouse.y) * 0.04 : 0) - par) * Math.min(1, dt * 4);
      layout();
      hover = null; let best = 1e9;
      list.forEach(n => {
        n.glow = Math.max(0, n.glow - dt * 1.2);
        if (mouse.in) { const d = Math.hypot(n.x - mouse.x, n.y - mouse.y); if (d < 30 && d < best) { best = d; hover = n; } }
      });
      edges.forEach(e => { e.hot = Math.max(0, e.hot - dt * 2); });
      if (hover) { hover.glow = 1; hover.edges.forEach(e => { e.hot = 1; }); }
      if (packets.length < 18 && Math.random() < 0.07) { const e = pick(edges); send(e, Math.random() < 0.5 ? e.a : e.b); }
      const alive = [];
      for (const k of packets) {
        k.t += k.v / k.e.len * dt; k.e.hot = Math.max(k.e.hot, 0.55);
        if (k.t < 1) { alive.push(k); continue; }
        // arrival: the node flashes and often relays the signal onward along another link
        const n = k.rev ? k.e.a : k.e.b;
        n.glow = 1; ripples.push({ x: n.x, y: n.y, r: 0, life: 1 });
        if (packets.length + alive.length < 40 && Math.random() < 0.7) {
          const opts = n.edges.filter(x => x !== k.e), e2 = opts.length ? pick(opts) : k.e;
          send(e2, n);
        }
      }
      packets = alive;
      ripples.forEach(r => { r.r += 70 * dt; r.life -= dt * 1.1; });
      ripples = ripples.filter(r => r.life > 0);
      c.style.cursor = hover ? 'pointer' : 'crosshair';
    }
    function draw(ts) {
      g.clearRect(0, 0, w, h);
      if (ready) {
        pg.globalCompositeOperation = 'source-over'; pg.clearRect(0, 0, w, h);
        pg.drawImage(tint, L.ox, L.oy, IW * L.s, IH * L.s);
        pg.globalCompositeOperation = 'destination-out'; pg.fillStyle = fadeGrad; pg.fillRect(0, 0, w, h);
        g.globalAlpha = IMG_ALPHA; g.drawImage(pc, 0, 0, w, h); g.globalAlpha = 1;
      }
      g.globalAlpha = 0.8; g.drawImage(rc, 0, 0, w, h); g.globalAlpha = 1; // digit rain over the photo
      g.lineCap = 'round';
      // glowing arcs with a flowing dashed light on top
      edges.forEach(e => {
        const tw = 0.5 + 0.5 * Math.sin(ts / 1300 + e.seed);
        g.beginPath(); g.moveTo(e.a.x, e.a.y); g.quadraticCurveTo(e.cx, e.cy, e.b.x, e.b.y);
        g.setLineDash([]); g.strokeStyle = `rgba(20,184,166,${0.10 + e.hot * 0.18})`; g.lineWidth = 5 + e.hot * 3; g.stroke();
        g.strokeStyle = `rgba(94,234,212,${0.30 + tw * 0.2 + e.hot * 0.45})`; g.lineWidth = 1.2 + e.hot * 1.3; g.stroke();
        g.setLineDash([3, 17]); g.lineDashOffset = -ts * 0.035 * e.dir;
        g.strokeStyle = `rgba(214,255,248,${0.45 + e.hot * 0.4})`; g.lineWidth = 1.8; g.stroke();
      });
      g.setLineDash([]);
      // light pulses travelling along the arcs
      for (const k of packets) {
        const dv = k.rev ? -1 : 1, tt = k.rev ? 1 - k.t : k.t;
        for (let i = 0; i < 10; i++) {
          const a = qp(k.e, Math.min(1, Math.max(0, tt - dv * i * 0.012))), b = qp(k.e, Math.min(1, Math.max(0, tt - dv * (i + 1) * 0.012)));
          g.strokeStyle = `rgba(167,243,232,${(1 - i / 10) * 0.85})`; g.lineWidth = 3.2 * (1 - i / 12);
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
        const p = qp(k.e, tt), gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 14);
        gr.addColorStop(0, 'rgba(167,243,232,.9)'); gr.addColorStop(1, 'rgba(20,184,166,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, 14, 0, TAU); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, 2.6, 0, TAU); g.fill();
      }
      // nodes: soft ambient pulse, flash when a signal arrives
      list.forEach(n => {
        const frac = ((ts / 1000 + n.ph) % 2.4) / 2.4;
        g.strokeStyle = `rgba(94,234,212,${(1 - frac) * 0.45})`; g.lineWidth = 1;
        g.beginPath(); g.arc(n.x, n.y, 4 + frac * 20, 0, TAU); g.stroke();
        const R = 11 + n.glow * 12, gr = g.createRadialGradient(n.x, n.y, 0, n.x, n.y, R);
        gr.addColorStop(0, `rgba(214,255,248,${0.55 + n.glow * 0.4})`); gr.addColorStop(1, 'rgba(20,184,166,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(n.x, n.y, R, 0, TAU); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(n.x, n.y, 2.4 + n.glow * 2.4, 0, TAU); g.fill();
      });
      for (const r of ripples) {
        g.strokeStyle = `rgba(167,243,232,${r.life * 0.7})`; g.lineWidth = 1.6;
        g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.stroke();
      }
      // melt the top and bottom edges of the photo into the page
      g.globalCompositeOperation = 'destination-out';
      const vf = g.createLinearGradient(0, 0, 0, h);
      vf.addColorStop(0, 'rgba(0,0,0,1)'); vf.addColorStop(0.08, 'rgba(0,0,0,0)'); vf.addColorStop(0.92, 'rgba(0,0,0,0)'); vf.addColorStop(1, 'rgba(0,0,0,1)');
      g.fillStyle = vf; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
    }
    function frame(ts) {
      if (!visible) return;
      const dt = Math.min((ts - prev) / 1000 || 0, 0.05); prev = ts;
      update(dt); draw(ts);
      requestAnimationFrame(frame);
    }
    function still() {
      layout();
      for (let i = 0; i < 160; i++) stepRain(0.05);
      for (let i = 0; i < 8; i++) { const e = pick(edges); send(e, e.a); packets[packets.length - 1].t = rnd(0.1, 0.9); }
      draw(0);
    }
    function local(e) { const r = c.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }
    c.addEventListener('pointermove', e => { local(e); mouse.in = true; });
    c.addEventListener('pointerleave', () => { mouse.in = false; });
    c.addEventListener('pointerdown', e => {
      local(e); mouse.in = true;
      let best = null, bd = 1e9;
      list.forEach(n => { const d = Math.hypot(n.x - mouse.x, n.y - mouse.y); if (d < bd) { bd = d; best = n; } });
      if (!best) return;
      best.glow = 1; ripples.push({ x: best.x, y: best.y, r: 0, life: 1 });
      best.edges.forEach(ed => send(ed, best, rnd(200, 300))); // burst along every link of the node
    });
    size(); layout();
    if (reduce) still();
    window.addEventListener('resize', () => { size(); layout(); if (reduce) still(); });
    new IntersectionObserver(es => {
      const v = es[0].isIntersecting;
      if (v && !visible) { visible = true; prev = performance.now(); if (!reduce) requestAnimationFrame(frame); }
      else if (!v) visible = false;
    }).observe(c);
  })();

  /* ===== 7. Logo caption: keep both arc phrases the same size and inside their arcs, whatever font is loaded ===== */
  (() => {
    const texts = [...document.querySelectorAll('.yg-arc')];
    if (!texts.length) return;
    const BASE = 70, MARGIN = 70; // BASE = wanted font size (SVG units); MARGIN = free space kept at the two ends of each arc
    function fit() {
      let k = 1;
      texts.forEach(t => {
        const tp = t.querySelector('textPath'), path = document.querySelector(tp.getAttribute('href'));
        if (!path) return;
        t.style.fontSize = BASE + 'px';
        const len = tp.getComputedTextLength(), room = path.getTotalLength() - MARGIN;
        if (len > room) k = Math.min(k, room / len);
      });
      texts.forEach(t => { t.style.fontSize = (BASE * k).toFixed(2) + 'px'; });
    }
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    window.addEventListener('load', fit);
  })();

  document.getElementById('yr').textContent = new Date().getFullYear();
})();
