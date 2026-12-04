(() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const approach = document.querySelector('.approach');
  const root = document.documentElement;
  const pick = (selector, context = document) => context.querySelector(selector);
  const pickAll = (selector, context = document) => [...context.querySelectorAll(selector)];

  function drawConnections(region) {
    if (!motion.matches || !gsap) return;
    const wires = pickAll('.graph-wires path[data-from]', region);
    for (const wire of wires) wire.setAttribute('pathLength', '100');
    gsap.fromTo(wires, { strokeDasharray: 100, strokeDashoffset: 100 }, {
      strokeDashoffset: 0, duration: .54, stagger: .013, ease: 'power2.out',
      clearProps: 'strokeDasharray,strokeDashoffset'
    });
  }

  function setupDrawer() {
    const drawer = pick('#workflow-drawer');
    const link = pick('[data-workflow]');
    if (!drawer?.showModal || !pick('.graph-node', drawer)) return;
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', drawer.id);
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      drawer.showModal();
      drawConnections(drawer);
      if (motion.matches) gsap?.fromTo(drawer,
        { x: 100, opacity: 0 },
        { x: 0, opacity: 1, duration: .73, ease: 'elastic.out(1,.83)', clearProps: 'transform,opacity' }
      );
    });
    drawer.addEventListener('close', () => {
      gsap?.killTweensOf(drawer);
      drawer.style.removeProperty('transform');
      drawer.style.removeProperty('opacity');
      link.focus({ preventScroll: true });
    });
  }

  function openCurtain() {
    if (!root.classList.contains('opening')) return;
    if (!gsap || !motion.matches) {
      root.classList.remove('opening');
      return;
    }
    const counter = { value: 0 };
    const labels = pickAll('.curtain-count');
    const timeline = gsap.timeline({ onComplete: () => root.classList.remove('opening') });
    timeline.to(counter, {
      value: 100, duration: .47, ease: 'power1.inOut',
      onUpdate() {
        const value = String(Math.round(counter.value)).padStart(2, '0');
        for (const label of labels) label.textContent = value;
      }
    });
    timeline.to('.curtain-half', { xPercent: index => index ? 102 : -102, duration: .72, ease: 'power3.inOut' });
    timeline.fromTo('.hero-layout', { scale: 1.05 }, {
      scale: 1, duration: .92, ease: 'power3.out', clearProps: 'transform'
    }, '<');
    motion.addEventListener('change', () => {
      if (motion.matches || !timeline.isActive()) return;
      timeline.progress(1);
    });
  }

  function setupTheme() {
    if (!approach) return;
    const field = pick('.theme-field');
    const into = pick('.theme-seam-in');
    const out = pick('.theme-seam-out');
    const nav = pick('.site-header');
    let useMorph = false;
    let pending = 0;
    function adaptCapsule() {
      pending = 0;
      if (useMorph) return;
      const section = approach.getBoundingClientRect();
      const middle = nav.getBoundingClientRect().top + nav.offsetHeight / 2;
      nav.classList.toggle('nav-light', section.top < middle && section.bottom > middle);
    }
    const schedule = () => { if (!pending) pending = requestAnimationFrame(adaptCapsule); };
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule, { passive: true });
    schedule();
    if (!gsap || !ScrollTrigger) return;
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
      useMorph = true;
      root.classList.add('theme-morph');
      const range = { position: 0 };
      const backdrop = gsap.utils.interpolate('#050505', '#f7f7f5');
      const ink = gsap.utils.interpolate('#fafafa', '#09090b');
      function paint() {
        const distance = range.position * approach.offsetHeight;
        const phase = Math.min(distance / into.offsetHeight, (approach.offsetHeight - distance) / out.offsetHeight);
        const value = gsap.utils.clamp(0, 1, phase);
        field.style.backgroundColor = backdrop(value);
        approach.style.setProperty('--method-ink', ink(value));
        nav.classList.toggle('nav-light', value > .55);
      }
      gsap.to(range, {
        position: 1, ease: 'none', onUpdate: paint,
        scrollTrigger: { trigger: approach, start: 'top top', end: 'bottom top', scrub: true, onRefresh: paint }
      });
      for (const card of pickAll('.pillar-card').slice(0, -1)) {
        gsap.to(card, {
          scale: .965, filter: 'blur(2px)', ease: 'none',
          scrollTrigger: { trigger: card.nextElementSibling, start: 'top 64%', end: 'top 28%', scrub: true }
        });
      }
      if (pointer.matches) gsap.to('.portrait img', {
        yPercent: 3, ease: 'none',
        scrollTrigger: { trigger: '.intro', start: 'top top', end: 'bottom top', scrub: true }
      });
      const preview = pick('.workflow-preview');
      const wire = pick('.preview-connection', preview);
      gsap.fromTo(wire, { strokeDashoffset: 100 }, {
        strokeDashoffset: 0, duration: .95, ease: 'power2.out',
        scrollTrigger: { trigger: preview, start: 'top 87%', once: true },
        onComplete: () => preview.classList.add('wire-live')
      });
      return () => {
        useMorph = false;
        root.classList.remove('theme-morph');
        field.style.removeProperty('background-color');
        approach.style.removeProperty('--method-ink');
        preview.classList.remove('wire-live');
        adaptCapsule();
      };
    });
  }

  function setupLenis() {
    if (!window.Lenis || !gsap || !ScrollTrigger) return;
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      const lenis = new window.Lenis({
        anchors: { offset: -85 }, allowNestedScroll: true, smoothWheel: true, lerp: .095
      });
      const update = time => lenis.raf(time * 1000);
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(update);
      return () => { gsap.ticker.remove(update); lenis.destroy(); };
    });
  }

  function setupMarquee() {
    const tools = pick('.kinetic-tools');
    if (!tools || !gsap || !ScrollTrigger) return;
    const toggle = pick('[data-marquee-toggle]', tools);
    const rows = pickAll('.marquee-track', tools).map(track => ({
      track, original: track.firstElementChild, width: 0, distance: 0
    }));
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
      let running = true;
      let visible = false;
      let velocity = 0;
      const extra = [];
      const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
      observer.observe(tools);
      const sizes = new ResizeObserver(() => {
        for (const row of rows) row.width = row.original.getBoundingClientRect().width + 10;
      });
      for (const row of rows) {
        for (let index = 0; index < 3; index++) {
          const copy = row.original.cloneNode(true);
          copy.setAttribute('aria-hidden', 'true');
          row.track.append(copy);
          extra.push(copy);
        }
        sizes.observe(row.original);
      }
      const scroll = ScrollTrigger.create({ trigger: tools, start: 'top bottom', end: 'bottom top' });
      function tick(_time, milliseconds) {
        if (!visible || !running) return;
        const sample = Math.min(160, Math.abs(scroll.getVelocity()) * .11);
        velocity += (sample - velocity) * .13;
        rows.forEach((row, index) => {
          if (!row.width) return;
          row.distance = (row.distance + (22 + velocity) * Math.min(40, milliseconds) / 1000) % row.width;
          const offset = index ? row.distance - row.width : -row.distance;
          row.track.style.transform = `translate3d(${offset}px,0,0)`;
        });
      }
      function toggleMotion() {
        running = !running;
        tools.classList.toggle('marquee-ready', running);
        toggle.textContent = running ? 'Pausar movimiento' : 'Reanudar movimiento';
        if (!running) for (const row of rows) row.track.style.removeProperty('transform');
      }
      tools.classList.add('marquee-ready');
      toggle.hidden = false;
      toggle.addEventListener('click', toggleMotion);
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
        observer.disconnect();
        sizes.disconnect();
        scroll.kill();
        tools.classList.remove('marquee-ready');
        toggle.hidden = true;
        toggle.textContent = 'Pausar movimiento';
        toggle.removeEventListener('click', toggleMotion);
        for (const copy of extra) copy.remove();
        for (const row of rows) row.track.style.removeProperty('transform');
      };
    });
  }

  function setupFollower() {
    if (!gsap) return;
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      const follower = document.createElement('div');
      follower.className = 'follower';
      follower.setAttribute('aria-hidden', 'true');
      const core = document.createElement('span');
      core.className = 'follower-core';
      follower.append(core);
      document.body.append(follower);
      const x = gsap.quickTo(follower, 'x', { duration: .24, ease: 'power3.out' });
      const y = gsap.quickTo(follower, 'y', { duration: .24, ease: 'power3.out' });
      let label = '';
      function move(event) {
        if (event.pointerType !== 'mouse') return;
        const hidden = event.target.closest('dialog,.site-header');
        follower.classList.toggle('is-visible', !hidden);
        if (hidden) return;
        x(event.clientX + 13);
        y(event.clientY + 14);
        const next = event.target.closest('[data-cursor]')?.dataset.cursor || '';
        if (next !== label) {
          label = next;
          core.textContent = label;
          follower.classList.toggle('has-label', Boolean(label));
        }
      }
      const hide = () => follower.classList.remove('is-visible');
      const buttons = pickAll('.magnetic');
      const magnets = buttons.map(button => {
        const mx = gsap.quickTo(button, 'x', { duration: .32, ease: 'power3.out' });
        const my = gsap.quickTo(button, 'y', { duration: .32, ease: 'power3.out' });
        const drift = event => {
          const { left, top, width, height } = button.getBoundingClientRect();
          mx((event.clientX - left - width / 2) * .13);
          my((event.clientY - top - height / 2) * .2);
        };
        const reset = () => { mx(0); my(0); };
        button.addEventListener('pointermove', drift);
        button.addEventListener('pointerleave', reset);
        return () => {
          button.removeEventListener('pointermove', drift);
          button.removeEventListener('pointerleave', reset);
          gsap.set(button, { clearProps: 'transform' });
        };
      });
      document.addEventListener('pointermove', move, { passive: true });
      root.addEventListener('pointerleave', hide);
      return () => {
        document.removeEventListener('pointermove', move);
        root.removeEventListener('pointerleave', hide);
        for (const clean of magnets) clean();
        follower.remove();
      };
    });
  }

  if (gsap && ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  setupDrawer();
  const caseArchitecture = pick('.case-page .architecture-shell');
  if (caseArchitecture && ScrollTrigger) {
    ScrollTrigger.create({
      trigger: caseArchitecture, start: 'top 87%', once: true,
      onEnter: () => drawConnections(caseArchitecture)
    });
  }
  openCurtain();
  setupTheme();
  setupLenis();
  setupMarquee();
  setupFollower();
})();
