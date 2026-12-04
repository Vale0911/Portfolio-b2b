(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(pointer: fine)');
  const selectAll = (selector, root = document) => [...root.querySelectorAll(selector)];

  function setupReadingProgress() {
    const bar = document.querySelector('.reading-progress');
    let frame = 0;
    function update() {
      frame = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0})`;
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    addEventListener('scroll', schedule, { passive: true });
    new ResizeObserver(schedule).observe(document.body);
    update();
  }

  function setupTopography() {
    const canvas = document.querySelector('.hero-network');
    const context = canvas?.getContext('2d');
    if (!context) return;
    const hero = canvas.closest('.intro');
    let width = 0;
    let height = 0;
    let frame = 0;
    let pointer;

    function draw() {
      frame = 0;
      context.clearRect(0, 0, width, height);
      context.lineWidth = 1;
      for (let row = -1; row <= Math.ceil(height / 30); row++) {
        const baseline = row * 30;
        context.strokeStyle = 'rgba(255,255,255,.04)';
        context.beginPath();
        for (let x = 0; x <= width + 12; x += 12) {
          const wave = Math.sin(x / 135 + row * .19) * 19 + Math.sin(x / 240 - row * .15) * 16;
          const y = baseline + wave;
          const distance = pointer ? Math.hypot(x - pointer.x, y - pointer.y) : Infinity;
          const lift = Math.max(0, 1 - distance / 175);
          const displaced = y + lift * lift * 23 * Math.sin(distance < 175 ? distance / 28 : 0);
          if (x === 0) context.moveTo(x, displaced);
          else context.lineTo(x, displaced);
        }
        context.stroke();
      }
    }

    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    new ResizeObserver(([entry]) => {
      ({ width, height } = entry.contentRect);
      const ratio = Math.min(1.5, devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      schedule();
    }).observe(canvas);

    hero.addEventListener('pointermove', event => {
      if (reducedMotion.matches || !finePointer.matches) return;
      const { left, top } = hero.getBoundingClientRect();
      pointer = { x: event.clientX - left, y: event.clientY - top };
      schedule();
    });
    function reset() {
      pointer = null;
      schedule();
    }
    hero.addEventListener('pointerleave', reset);
    reducedMotion.addEventListener('change', reset);
  }

  function setupLenses() {
    const surfaces = selectAll('.spotlight,.evidence-card,.capability-list article,.pillars details');
    for (const surface of surfaces) {
      let frame = 0;
      let x, y;
      const reset = () => {
        cancelAnimationFrame(frame);
        frame = 0;
        surface.classList.remove('lens-active');
      };
      surface.addEventListener('pointermove', event => {
        if (!finePointer.matches || reducedMotion.matches) return;
        x = event.clientX;
        y = event.clientY;
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          const rect = surface.getBoundingClientRect();
          surface.style.setProperty('--spot-x', `${x - rect.left}px`);
          surface.style.setProperty('--spot-y', `${y - rect.top}px`);
          surface.classList.add('lens-active');
        });
      });
      surface.addEventListener('pointerleave', reset);
      reducedMotion.addEventListener('change', reset);
    }
  }

  function setupPillars() {
    const panel = document.querySelector('.pillars');
    if (!panel) return;
    const steps = selectAll('details', panel);
    let scrollStep;
    let pointerStep;
    let focusStep;
    function paint() {
      const active = focusStep || pointerStep || scrollStep || steps.find(step => step.open);
      for (const step of steps) step.classList.toggle('is-active', step === active);
      panel.classList.toggle('has-active', Boolean(active));
    }
    for (const step of steps) {
      step.addEventListener('toggle', () => {
        if (step.open) scrollStep = null;
        paint();
      });
      step.addEventListener('pointerenter', () => {
        if (finePointer.matches) pointerStep = step;
        paint();
      });
      step.addEventListener('focusin', () => { focusStep = step; paint(); });
    }
    panel.addEventListener('pointerleave', () => { pointerStep = null; paint(); });
    panel.addEventListener('focusout', event => {
      focusStep = event.relatedTarget?.closest('details');
      paint();
    });

    const band = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) band.add(entry.target);
        else band.delete(entry.target);
      }
      const current = steps.find(step => band.has(step.querySelector('summary')));
      scrollStep = current || scrollStep;
      paint();
    }, { rootMargin: '-47% 0px -45% 0px' });
    for (const step of steps) observer.observe(step.querySelector('summary'));
    paint();
  }

  function revealHeading(heading) {
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    const originals = [];
    while (walker.nextNode()) originals.push(walker.currentNode);
    const words = [];
    for (const original of originals) {
      const fragment = document.createDocumentFragment();
      for (const token of original.data.match(/\s+|\S+/g) || []) {
        if (!token.trim()) {
          fragment.append(token);
          continue;
        }
        const span = document.createElement('span');
        span.className = 'mask-word';
        const ink = document.createElement('span');
        ink.className = 'mask-ink';
        ink.textContent = token;
        span.append(ink);
        words.push(span);
        fragment.append(span);
      }
      original.replaceWith(fragment);
    }
    let previousBottom = -Infinity;
    let line = -1;
    for (const word of words) {
      const bottom = word.getBoundingClientRect().bottom;
      if (bottom > previousBottom + 14) {
        line++;
        previousBottom = bottom;
      }
      word.style.setProperty('--line-delay', `${line * 105}ms`);
    }
    heading.classList.add('mask-reveal');
  }

  function rollDigits(value) {
    const original = [...value.childNodes].find(node => node.nodeType === Node.TEXT_NODE && /\d/.test(node.data));
    if (!original) return;
    const visual = document.createElement('span');
    visual.className = 'digit-display';
    visual.setAttribute('aria-hidden', 'true');
    for (const char of original.data) {
      if (!/\d/.test(char)) {
        visual.append(char);
        continue;
      }
      const digit = document.createElement('span');
      const reel = document.createElement('span');
      digit.className = 'digit';
      reel.className = 'digit-reel';
      for (let offset = 3; offset >= 0; offset--) {
        const cell = document.createElement('span');
        cell.textContent = String((Number(char) - offset + 10) % 10);
        reel.append(cell);
      }
      digit.append(reel);
      visual.append(digit);
    }
    const spoken = document.createElement('span');
    spoken.className = 'visually-hidden';
    spoken.textContent = original.data;
    original.replaceWith(spoken, visual);
    value.classList.add('roll-digits');
  }

  function setupReveals() {
    const targets = selectAll('h1,h2,.bento-fact strong,.fact strong');
    function reveal(target) {
      if (reducedMotion.matches) return;
      if (target.matches('h1,h2')) revealHeading(target);
      else rollDigits(target);
    }
    if (window.gsap && window.ScrollTrigger) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      for (const target of targets) {
        window.ScrollTrigger.create({ trigger: target, start: 'top 90%', once: true, onEnter: () => reveal(target) });
      }
    } else {
      const observer = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          observer.unobserve(target);
          reveal(target);
        }
      });
      for (const target of targets) observer.observe(target);
    }
  }

  setupReadingProgress();
  setupTopography();
  setupLenses();
  setupPillars();
  document.fonts.ready.then(setupReveals);
})();
