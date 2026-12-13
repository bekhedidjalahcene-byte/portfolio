(() => {
  'use strict';
  const root = document.documentElement;
  root.classList.add('js');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header = document.querySelector('.site-header');
  const menu = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.nav');
  const themeToggle = document.querySelector('.theme-toggle');
  const scrollUpdates = [];
  let scrollFrame = 0;

  function scheduleScrollUpdates() {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      scrollUpdates.forEach(update => update());
    });
  }

  function addScrollUpdate(update) {
    scrollUpdates.push(update);
    if (scrollUpdates.length === 1) window.addEventListener('scroll', scheduleScrollUpdates, { passive: true });
    scheduleScrollUpdates();
  }

  function initStarfield() {
    let canvas = document.querySelector('.starfield');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'starfield';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.prepend(canvas);
    }
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobileQuery = window.matchMedia('(max-width: 700px)');
    const particles = [];
    const maxFps = 45;
    const minFrameInterval = 1000 / maxFps;
    const maxConnections = 5;
    let width = 0, height = 0, frame = 0, previous = 0, light = false;
    let palette = null;
    const colors = {
      dark: [[226, 241, 255], [76, 222, 240], [100, 153, 255]],
      light: [[75, 111, 148], [0, 147, 164], [69, 111, 181]]
    };

    const setPalette = () => {
      light = root.dataset.theme === 'light';
      palette = light ? colors.light : colors.dark;
      if (motionQuery.matches) draw(0);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, mobileQuery.matches ? 1.25 : 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.max(24, Math.min(mobileQuery.matches ? 35 : 85,
        Math.round((width * height) / (mobileQuery.matches ? 15000 : 10500))));
      while (particles.length > count) particles.pop();
      while (particles.length < count) {
        const kind = Math.random();
        particles.push({
          x: Math.random() * width, y: Math.random() * height,
          vx: (Math.random() - .5) * .13, vy: (Math.random() - .5) * .13,
          radius: .45 + Math.random() * .8,
          alpha: .25 + Math.random() * .45,
          phase: Math.random() * Math.PI * 2,
          speed: .25 + Math.random() * .55,
          color: kind < .58 ? 0 : kind < .9 ? 1 : 2,
          glow: kind > .9
        });
      }
      draw(0);
    };

    function draw(delta) {
      context.clearRect(0, 0, width, height);
      if (!palette || !width || !height) return;
      const motionScale = motionQuery.matches ? 0 : 1;
      for (let i = 0; i < particles.length; i++) {
        const star = particles[i];
        star.phase += delta * .00045 * star.speed * motionScale;
        star.x += star.vx * delta * motionScale;
        star.y += star.vy * delta * motionScale;
        if (star.x < -4) star.x = width + 4;
        else if (star.x > width + 4) star.x = -4;
        if (star.y < -4) star.y = height + 4;
        else if (star.y > height + 4) star.y = -4;
        const twinkle = motionScale ? .84 + Math.sin(star.phase) * .16 : 1;
        const alpha = Math.min(.9, star.alpha * twinkle) * (light ? .48 : 1);
        const rgb = palette[star.color];
        if (star.glow && !light) {
          context.beginPath();
          context.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha * .12})`;
          context.shadowBlur = 9;
          context.shadowColor = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha * .65})`;
          context.arc(star.x, star.y, star.radius * 2.8, 0, Math.PI * 2);
          context.fill();
          context.shadowBlur = 0;
        }
        context.beginPath();
        context.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
        context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        context.fill();
      }

      const maxDistance = mobileQuery.matches ? 92 : 112;
      const maxDistanceSq = maxDistance * maxDistance;
      const cellSize = maxDistance;
      const columns = Math.ceil(width / cellSize);
      const cells = new Map();
      const connections = new Uint8Array(particles.length);
      for (let i = 0; i < particles.length; i++) {
        const star = particles[i];
        const cellX = Math.floor(star.x / cellSize);
        const cellY = Math.floor(star.y / cellSize);
        const key = cellY * columns + cellX;
        let bucket = cells.get(key);
        if (!bucket) cells.set(key, bucket = []);
        bucket.push(i);
      }
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        if (connections[i] >= maxConnections) continue;
        const cellX = Math.floor(a.x / cellSize);
        const cellY = Math.floor(a.y / cellSize);
        for (let offsetY = -1; offsetY <= 1 && connections[i] < maxConnections; offsetY++) {
          for (let offsetX = -1; offsetX <= 1 && connections[i] < maxConnections; offsetX++) {
            const neighborX = cellX + offsetX;
            const neighborY = cellY + offsetY;
            if (neighborX < 0 || neighborX >= columns || neighborY < 0) continue;
            const bucket = cells.get(neighborY * columns + neighborX);
            if (!bucket) continue;
            for (const j of bucket) {
              if (j <= i || connections[j] >= maxConnections) continue;
              const b = particles[j];
              const dx = a.x - b.x, dy = a.y - b.y;
              const distanceSq = dx * dx + dy * dy;
              if (distanceSq >= maxDistanceSq) continue;
              const distance = Math.sqrt(distanceSq);
              const alpha = (1 - distance / maxDistance) * (light ? .075 : .14);
              context.beginPath();
              context.strokeStyle = light ? `rgba(55,135,160,${alpha})` : `rgba(86,190,225,${alpha})`;
              context.lineWidth = .65;
              context.moveTo(a.x, a.y);
              context.lineTo(b.x, b.y);
              context.stroke();
              connections[i]++;
              connections[j]++;
              if (connections[i] >= maxConnections) break;
            }
          }
        }
      }
    }

    const animate = timestamp => {
      if (document.hidden || motionQuery.matches) { frame = 0; return; }
      if (previous && timestamp - previous < minFrameInterval) {
        frame = requestAnimationFrame(animate);
        return;
      }
      const delta = previous ? Math.min(timestamp - previous, 100) : minFrameInterval;
      previous = timestamp;
      draw(delta);
      frame = requestAnimationFrame(animate);
    };
    const start = () => {
      if (motionQuery.matches || document.hidden || frame) return;
      previous = 0;
      frame = requestAnimationFrame(animate);
    };
    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
    };
    const onMotionChange = () => {
      stop();
      draw(0);
      start();
    };

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
    root.addEventListener('themechange', setPalette);
    new MutationObserver(setPalette).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    motionQuery.addEventListener?.('change', onMotionChange);
    mobileQuery.addEventListener?.('change', resize);
    setPalette();
    resize();
    start();
  }

  function initIntro() {
    const intro = document.querySelector('.intro');
    if (!intro) return;
    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem('lb-intro-seen') === '1';
      if (!alreadySeen) sessionStorage.setItem('lb-intro-seen', '1');
    } catch (_) { /* The timed CSS exit still keeps the page usable. */ }
    if (reducedMotion || alreadySeen) intro.remove();
    else window.setTimeout(() => intro.remove(), 2300);
  }

  function initTheme() {
    let saved;
    try { saved = localStorage.getItem('portfolio-theme'); } catch (_) { saved = null; }
    const systemLight = window.matchMedia('(prefers-color-scheme: light)').matches;
    const setTheme = theme => {
      root.dataset.theme = theme;
      const light = theme === 'light';
      themeToggle?.setAttribute('aria-label', `Switch to ${light ? 'dark' : 'light'} mode`);
      themeToggle?.setAttribute('title', `Switch to ${light ? 'dark' : 'light'} mode`);
      const icon = themeToggle?.querySelector('.theme-icon');
      if (icon) icon.textContent = light ? '☾' : '☼';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f3f2ed' : '#070b16');
    };
    setTheme(saved || (systemLight ? 'light' : 'dark'));
    themeToggle?.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(next);
      try { localStorage.setItem('portfolio-theme', next); } catch (_) { /* Theme still works for this visit. */ }
    });
  }

  function initNavigation() {
    const setMenu = open => {
      menu?.setAttribute('aria-expanded', String(open));
      menu?.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      nav?.classList.toggle('open', open);
    };
    menu?.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
    nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        const navWasOpen = nav?.classList.contains('open');
        setMenu(false);
        if (navWasOpen) menu?.focus();
        document.querySelectorAll('.hero-menu-item.open').forEach(item => {
          item.classList.remove('open');
          item.classList.add('escape-closed');
          const trigger = item.querySelector('.hero-menu-trigger');
          trigger?.setAttribute('aria-expanded', 'false');
          if (trigger) trigger.setAttribute('aria-label', `Show ${trigger.textContent.trim().replace(/[＋−⌘↗]/g, '').trim().toLowerCase()}`);
          if (item.contains(document.activeElement)) trigger?.focus();
        });
      }
    });
    const navLinks = [...document.querySelectorAll('.nav-link')];
    const sections = [...document.querySelectorAll('main section[id]')];
    if ('IntersectionObserver' in window) {
      const sectionObserver = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const id = entry.target.id;
        navLinks.forEach(link => link.classList.toggle('active', link.hash === `#${id}`));
      }), { rootMargin: '-35% 0px -55% 0px' });
      sections.forEach(section => sectionObserver.observe(section));
    }
    addScrollUpdate(() => {
      const scrolled = window.scrollY > 24;
      if (header?.classList.contains('scrolled') !== scrolled) header?.classList.toggle('scrolled', scrolled);
    });
  }

  function initSectionTools() {
    const sections = [...document.querySelectorAll('main section[id]')];
    const navigator = document.querySelector('.section-navigator');
    const points = navigator?.querySelector('.section-points');
    if (!sections.length || !points) return;

    sections.forEach(section => {
      const headingId = section.getAttribute('aria-labelledby');
      const heading = headingId && document.getElementById(headingId);
      const name = (heading?.textContent || section.id.replace(/-/g, ' ')).replace(/\s+/g, ' ').trim();
      const point = document.createElement('button');
      point.type = 'button';
      point.className = 'section-point';
      point.dataset.target = section.id;
      point.dataset.label = name;
      point.setAttribute('aria-label', `Go to ${name}`);
      point.setAttribute('aria-current', 'false');
      point.addEventListener('click', () => section.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start'
      }));
      points.append(point);
    });

    if ('IntersectionObserver' in window) {
      const visibility = new Map(sections.map(section => [section, 0]));
      const sectionObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => visibility.set(entry.target, entry.isIntersecting ? entry.intersectionRatio : 0));
        const active = sections.reduce((best, section) =>
          visibility.get(section) > visibility.get(best) ? section : best, sections[0]);
        points.querySelectorAll('.section-point').forEach(point => {
          const isActive = point.dataset.target === active.id;
          point.classList.toggle('is-active', isActive);
          point.setAttribute('aria-current', String(isActive));
        });
      }, { rootMargin: '-20% 0px -55% 0px', threshold: [0, .1, .25, .5, .75, 1] });
      sections.forEach(section => sectionObserver.observe(section));

    } else {
      navigator.hidden = true;
    }
  }

  function initBackToTop() {
    const topButton = document.querySelector('.scroll-top');
    const hero = document.querySelector('.hero');
    if (!topButton || !hero) return;

    topButton.addEventListener('click', event => {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    });

    addScrollUpdate(() => {
      const pastHero = hero.getBoundingClientRect().bottom <= 0;
      if (topButton.classList.contains('visible') !== pastHero) topButton.classList.toggle('visible', pastHero);
      const ariaHidden = String(!pastHero);
      if (topButton.getAttribute('aria-hidden') !== ariaHidden) topButton.setAttribute('aria-hidden', ariaHidden);
      const tabIndex = pastHero ? 0 : -1;
      if (topButton.tabIndex !== tabIndex) topButton.tabIndex = tabIndex;
    });
  }

  function initHeroPanels() {
    document.querySelectorAll('.hero-menu-trigger').forEach(button => {
      const item = button.closest('.hero-menu-item');
      const panel = item?.querySelector('.hero-panel');
      const label = button.textContent.trim().replace(/[＋−⌘↗]/g, '').trim().toLowerCase();
      const setOpen = open => {
        document.querySelectorAll('.hero-menu-item.open').forEach(other => {
          if (other !== item) {
            other.classList.remove('open');
            other.querySelector('.hero-menu-trigger')?.setAttribute('aria-expanded', 'false');
          }
        });
        item?.classList.toggle('open', open);
        if (open) item?.classList.remove('escape-closed');
        button.setAttribute('aria-expanded', String(open));
        button.setAttribute('aria-label', `${open ? 'Hide' : 'Show'} ${label}`);
      };
      button.setAttribute('aria-label', `Show ${label}`);
      panel?.setAttribute('role', 'region');
      panel?.setAttribute('aria-label', `${label[0]?.toUpperCase() || ''}${label.slice(1)}`);
      item?.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse' && matchMedia('(hover: hover) and (pointer: fine)').matches) setOpen(true);
      });
      item?.addEventListener('pointerleave', event => {
        if (event.pointerType === 'mouse' && matchMedia('(hover: hover) and (pointer: fine)').matches) {
          if (document.activeElement === button) button.blur();
          if (!item.contains(document.activeElement)) setOpen(false);
        }
      });
      button.addEventListener('focus', () => {
        if (!item?.classList.contains('escape-closed')) setOpen(true);
      });
      item?.addEventListener('focusout', event => {
        if (!item.contains(event.relatedTarget) && !item.matches(':hover')) {
          item.classList.remove('escape-closed');
          setOpen(false);
        }
      });
      button.addEventListener('click', event => {
        const touch = event.pointerType === 'touch' || matchMedia('(hover: none), (pointer: coarse)').matches;
        if (touch || event.detail === 0) setOpen(!item.classList.contains('open'));
      });
      item?.querySelectorAll('.hero-panel a').forEach(link => link.addEventListener('click', () => {
        setOpen(false);
      }));
    });
    document.addEventListener('click', event => {
      if (event.target.closest('.hero-menu')) return;
      document.querySelectorAll('.hero-menu-item.open').forEach(item => {
        item.classList.remove('open');
        item.querySelector('.hero-menu-trigger')?.setAttribute('aria-expanded', 'false');
          const trigger = item.querySelector('.hero-menu-trigger');
          if (trigger) trigger.setAttribute('aria-label', `Show ${trigger.textContent.trim().replace(/[＋−]/g, '').trim().toLowerCase()}`);
      });
    });
    // The badge keeps its CSS animation without per-move pointer tilt.
  }

  function initReveals() {
    const targets = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window && !reducedMotion) {
      const observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
      }), { threshold: .12, rootMargin: '0px 0px -35px 0px' });
      targets.forEach(target => observer.observe(target));
    } else targets.forEach(target => target.classList.add('visible'));
  }

  function initSkillConstellation() {
    const nodes = [...document.querySelectorAll('.skill-node')];
    if (!nodes.length) return;
    const closeAll = except => nodes.forEach(node => {
      if (node === except) return;
      node.classList.remove('is-open');
      node.setAttribute('aria-expanded', 'false');
    });
    nodes.forEach(node => {
      node.setAttribute('aria-expanded', 'false');
      node.addEventListener('click', event => {
        if (!matchMedia('(hover: hover) and (pointer: fine)').matches) {
          event.preventDefault();
          const opening = !node.classList.contains('is-open');
          closeAll(node);
          node.classList.toggle('is-open', opening);
          node.setAttribute('aria-expanded', String(opening));
        }
      });
      node.addEventListener('focus', () => closeAll(node));
    });
    document.addEventListener('click', event => {
      if (!event.target.closest('.skill-node')) closeAll();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        closeAll();
        if (document.activeElement.classList?.contains('skill-node')) document.activeElement.blur();
      }
    });
  }

  initStarfield();
  initIntro();
  initTheme();
  initNavigation();
  initSectionTools();
  initBackToTop();
  initHeroPanels();
  initReveals();
  initSkillConstellation();
  const year = String(new Date().getFullYear());
  document.querySelectorAll('#year, #hero-year').forEach(node => { node.textContent = year; });
})();
