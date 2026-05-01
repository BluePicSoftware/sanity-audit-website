(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCoarse = window.matchMedia('(hover: none), (pointer: coarse)').matches;

  // year in footer
  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  // sticky header shadow
  const header = document.querySelector('.site-header');
  const onScroll = () => {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 8);
  };
  document.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // reveal on scroll
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e, i) => {
        if (e.isIntersecting) {
          // small stagger inside the same observer batch
          const delay = Math.min(i, 4) * 60;
          setTimeout(() => e.target.classList.add('in'), delay);
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }

  // Cursor blob + hero spotlight
  const blob = document.querySelector('.cursor-blob');
  const hero = document.querySelector('.hero');
  const spotlight = document.querySelector('.hero-spotlight');

  if (!isCoarse && !reduceMotion) {
    let tx = window.innerWidth / 2, ty = window.innerHeight / 2;
    let bx = tx, by = ty;
    let raf;

    const tick = () => {
      bx += (tx - bx) * 0.18;
      by += (ty - by) * 0.18;
      if (blob) blob.style.transform = `translate(${bx}px, ${by}px) translate(-50%,-50%)`;
      raf = requestAnimationFrame(tick);
    };
    tick();

    document.addEventListener('mousemove', (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (spotlight && hero) {
        const r = hero.getBoundingClientRect();
        if (e.clientY >= r.top && e.clientY <= r.bottom) {
          spotlight.style.setProperty('--mx', `${e.clientX - r.left}px`);
          spotlight.style.setProperty('--my', `${e.clientY - r.top}px`);
        }
      }
    }, { passive: true });

    document.addEventListener('mouseleave', () => { if (blob) blob.style.opacity = '0'; });
    document.addEventListener('mouseenter', () => { if (blob) blob.style.opacity = '1'; });
  } else if (blob) {
    blob.style.display = 'none';
  }

  // Hero canvas: particle network + cursor link
  const canvas = document.getElementById('hero-canvas');
  if (canvas && !reduceMotion) {
    const ctx = canvas.getContext('2d', { alpha: true });
    let w = 0, h = 0, dpr = 1;
    let particles = [];
    let mouse = { x: -9999, y: -9999, active: false };
    let visible = true;
    let raf;

    const COLORS = [
      'rgba(94,234,212,1)',
      'rgba(59,130,246,1)',
      'rgba(167,139,250,1)',
    ];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const seed = () => {
      // density scales with area, capped for perf
      const target = Math.min(110, Math.floor((w * h) / 16000));
      particles = new Array(target).fill(0).map(() => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        r: Math.random() * 1.6 + 0.6,
        c: COLORS[(Math.random() * COLORS.length) | 0],
      }));
    };

    const step = () => {
      ctx.clearRect(0, 0, w, h);

      // soft radial mouse glow on canvas itself
      if (mouse.active) {
        const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 220);
        g.addColorStop(0, 'rgba(94,234,212,0.10)');
        g.addColorStop(1, 'rgba(94,234,212,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      const linkDist = 130;
      const mouseLink = 180;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        // gentle attraction toward mouse
        if (mouse.active) {
          const dx = mouse.x - p.x, dy = mouse.y - p.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < mouseLink * mouseLink) {
            const f = (1 - Math.sqrt(d2) / mouseLink) * 0.04;
            p.vx += dx * f * 0.01;
            p.vy += dy * f * 0.01;
          }
        }

        p.x += p.vx;
        p.y += p.vy;

        // soft drag
        p.vx *= 0.99; p.vy *= 0.99;

        // wrap
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        if (p.y > h + 10) p.y = -10;

        // draw point
        ctx.beginPath();
        ctx.fillStyle = p.c.replace('1)', '0.85)');
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();

        // links to neighbors
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x, dy = p.y - q.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < linkDist * linkDist) {
            const a = (1 - Math.sqrt(d2) / linkDist) * 0.35;
            ctx.strokeStyle = `rgba(148,170,210,${a.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }

        // link to mouse
        if (mouse.active) {
          const dx = p.x - mouse.x, dy = p.y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < mouseLink * mouseLink) {
            const a = (1 - Math.sqrt(d2) / mouseLink) * 0.7;
            ctx.strokeStyle = `rgba(94,234,212,${a.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }
      }

      raf = requestAnimationFrame(step);
    };

    const start = () => { if (!raf) raf = requestAnimationFrame(step); };
    const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = null; } };

    const onMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      mouse.active = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      mouse.x = x; mouse.y = y;
    };
    const onMouseLeave = () => { mouse.active = false; };

    if (!isCoarse) {
      window.addEventListener('mousemove', onMouseMove, { passive: true });
      window.addEventListener('mouseout', onMouseLeave, { passive: true });
    }

    // pause when hero leaves viewport
    if ('IntersectionObserver' in window) {
      const vio = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          visible = e.isIntersecting;
          visible ? start() : stop();
        });
      }, { threshold: 0 });
      vio.observe(canvas);
    } else {
      start();
    }

    document.addEventListener('visibilitychange', () => {
      document.hidden ? stop() : (visible && start());
    });

    let resizeT;
    window.addEventListener('resize', () => {
      clearTimeout(resizeT);
      resizeT = setTimeout(resize, 120);
    });
    resize();
  }

  // smooth-scroll active link highlight (lightweight)
  const navLinks = document.querySelectorAll('.nav-links a[href^="#"]');
  if (navLinks.length && 'IntersectionObserver' in window) {
    const map = new Map();
    navLinks.forEach((l) => {
      const id = l.getAttribute('href').slice(1);
      const sec = document.getElementById(id);
      if (sec) map.set(sec, l);
    });
    const sio = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        const link = map.get(e.target);
        if (!link) return;
        if (e.isIntersecting) {
          navLinks.forEach((n) => n.style.color = '');
          link.style.color = 'var(--text)';
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    map.forEach((_, sec) => sio.observe(sec));
  }
})();
