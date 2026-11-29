/* Mea's Aura shared front-end: loader, page-shift transition, smooth scroll and the small
 * effects (split headline, magnet buttons, scroll marquee, spinning badge, reveal on scroll).
 * Vanilla ports of the matching React Bits components, driven by GSAP and Lenis.
 * React Bits: https://github.com/DavidHDev/react-bits (MIT + Commons Clause). */
const MA = (function () {
  const html = document.documentElement;
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const hasGsap = typeof gsap !== 'undefined';
  if (hasGsap) gsap.registerPlugin(ScrollTrigger, SplitText);

  /* ---------- tiny DOM helper (text only, never innerHTML for data) ---------- */
  function el(tag, attrs, kids) {
    const n = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v === false || v == null) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach((c) => c && n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return n;
  }

  /* ---------- ready gate: animations wait until the loader / shift cover has cleared ---------- */
  let isReady = false;
  const waiting = [];
  function onReady(fn) { isReady ? fn() : waiting.push(fn); }
  function fireReady() {
    if (isReady) return;
    isReady = true;
    waiting.splice(0).forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  }

  /* ---------- smooth scroll (Lenis, driven by GSAP's ticker) ---------- */
  let lenis = null;
  if (hasGsap && typeof Lenis !== 'undefined' && !reduce) {
    lenis = new Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    if (html.classList.contains('has-loader') || html.classList.contains('is-shifting')) lenis.stop();
  }
  function scrollToHash(hash, immediate) {
    const t = hash && document.querySelector(hash);
    if (!t) return;
    if (lenis) lenis.scrollTo(t, { immediate: !!immediate, offset: -10 });
    else t.scrollIntoView({ behavior: immediate || reduce ? 'auto' : 'smooth' });
  }
  function scrollTop(immediate) {
    if (lenis) lenis.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
  }

  function lockScroll(on) {
    html.classList.toggle('no-scroll', !!on);
    if (lenis) (on ? lenis.stop() : lenis.start());
  }

  /* ---------- tee art ---------- */
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
  function teeArt(fill, hang, cls) {
    const line = lum(fill) < 0.45 ? 'rgba(255,255,255,.3)' : 'rgba(43,34,26,.38)';
    const body = '<path d="' + MAD.TEE_PATH + '" fill="' + fill + '" stroke="' + line + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M80 25Q100 47 120 25" fill="none" stroke="' + line + '" stroke-width="2.5" stroke-linecap="round"/>' +
      '<path d="M60 173H140" fill="none" stroke="' + line + '" stroke-width="1.5" opacity=".6"/>';
    const c = cls ? ' class="' + cls + '"' : '';
    if (!hang) return '<svg viewBox="0 0 200 200"' + c + ' aria-hidden="true">' + body + '</svg>';
    return '<svg viewBox="0 0 200 230"' + c + ' aria-hidden="true"><g transform="translate(0 30)">' + body + '</g>' +
      '<path d="M100 36V22Q100 9 108 9Q115 9 115 17" fill="none" stroke="#9C7648" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M100 36L50 62M100 36L150 62" fill="none" stroke="#9C7648" stroke-width="3" stroke-linecap="round"/></svg>';
  }
  const FALLBACK_FILL = { male: '#C9A878', female: '#E2CFAE', unisex: '#A9814F' };
  // teeArt only ever receives our own hex colours, so injecting it is safe.
  function artNode(fill, cls) { const d = document.createElement('div'); d.innerHTML = teeArt(fill, false, cls); return d.firstChild; }

  /* ---------- tee card (every value goes in as text) ---------- */
  function teeCard(tee, settings, showGender) {
    let size = tee.sizes[0] || '';
    const card = el('article', { class: 'card' + (tee.soldOut ? ' is-out' : '') });
    const ph = el('div', { class: 'ph' });
    if (tee.image) ph.appendChild(el('img', { src: MAD.fileUrl(tee.image), alt: tee.name, loading: 'lazy' }));
    else ph.appendChild(artNode(FALLBACK_FILL[tee.gender] || FALLBACK_FILL.unisex));
    const badge = tee.soldOut ? 'Sold out' : MAD.isNew(tee) ? 'New' : '';
    if (badge) ph.appendChild(el('span', { class: 'badge' + (tee.soldOut ? ' out' : ''), text: badge }));
    card.appendChild(ph);
    card.appendChild(el('div', { class: 'meta' }, [el('h3', { text: tee.name }), el('span', { class: 'price', text: MAD.money(tee.price, settings.currency) })]));
    if (showGender || tee.note) {
      const note = el('p', { class: 'note' });
      if (showGender) note.appendChild(el('span', { class: 'gtag', text: MAD.GENDER_LABEL[tee.gender] }));
      note.appendChild(document.createTextNode(tee.note));
      card.appendChild(note);
    }
    const sizes = el('div', { class: 'sizes', role: 'group', 'aria-label': 'Sizes for ' + tee.name });
    tee.sizes.forEach((s) => {
      if (tee.soldOut) return sizes.appendChild(el('span', { class: 'sz', text: s }));
      const b = el('button', { type: 'button', class: 'sz', 'aria-pressed': String(s === size), text: s });
      b.addEventListener('click', () => {
        size = s;
        sizes.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      });
      sizes.appendChild(b);
    });
    card.appendChild(sizes);
    const add = el('button', { type: 'button', class: 'btn sm add', text: tee.soldOut ? 'Sold out' : 'Add to cart' });
    if (tee.soldOut || !size) add.disabled = true;
    else add.addEventListener('click', () => {
      MA.cart.add(tee, size, settings);
      add.textContent = 'Added ✓'; add.classList.add('done');
      clearTimeout(add._t); add._t = setTimeout(() => { add.textContent = 'Add to cart'; add.classList.remove('done'); }, 1400);
    });
    card.appendChild(add);
    return card;
  }

  /* ---------- effects ---------- */
  // React Bits SplitText: headline letters rise in from a mask.
  function splitIn(node, opts) {
    opts = opts || {};
    if (!hasGsap || reduce) { node.style.visibility = 'visible'; return; }
    const run = () => {
      node.style.visibility = 'visible';
      const sp = SplitText.create(node, { type: 'lines,chars', mask: 'lines', linesClass: 'ln' });
      gsap.from(sp.chars, { yPercent: 110, duration: opts.duration || 1.1, ease: 'power4.out', stagger: (opts.delay || 45) / 1000, delay: opts.wait || 0 });
    };
    onReady(() => { (document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]) : Promise.resolve()).then(run); });
  }

  // React Bits AnimatedContent: fade and rise when scrolled into view.
  function reveal(nodes, opts) {
    opts = opts || {};
    const list = Array.prototype.slice.call(nodes);
    if (!hasGsap || reduce) return;
    list.forEach((n, i) => {
      gsap.set(n, { autoAlpha: 0, y: opts.distance || 50, scale: opts.scale || 1 });
      ScrollTrigger.create({
        trigger: n, start: 'top ' + (opts.start || '92%'), once: true,
        onEnter: () => onReady(() => gsap.to(n, { autoAlpha: 1, y: 0, scale: 1, duration: opts.duration || 0.85, delay: (opts.delay || 0) + i * (opts.stagger || 0), ease: 'power3.out', clearProps: 'transform' })),
      });
    });
  }

  // React Bits Magnet: the button leans toward the pointer.
  function magnet(node, padding, strength) {
    if (!hasGsap || reduce || !matchMedia('(pointer:fine)').matches) return;
    padding = padding || 70; strength = strength || 4;
    const x = gsap.quickTo(node, 'x', { duration: 0.5, ease: 'power3.out' });
    const y = gsap.quickTo(node, 'y', { duration: 0.5, ease: 'power3.out' });
    window.addEventListener('pointermove', (e) => {
      const r = node.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dx = e.clientX - cx, dy = e.clientY - cy;
      if (Math.abs(dx) < r.width / 2 + padding && Math.abs(dy) < r.height / 2 + padding) { x(dx / strength); y(dy / strength); }
      else { x(0); y(0); }
    }, { passive: true });
  }

  // React Bits ScrollVelocity: a band of type that speeds up with your scroll.
  function marquee(root, texts) {
    if (!hasGsap) return;
    const scroller = root.querySelector('.scroller');
    const unit = texts.map((t, i) => el('span', { class: i % 2 ? 'o' : '', text: t }));
    const mk = () => unit.map((u) => u.cloneNode(true));
    for (let c = 0; c < 6; c++) mk().forEach((n) => scroller.appendChild(n));
    if (reduce) return;
    let x = 0, last = 0;
    gsap.ticker.add((time) => {
      const dt = time - last; last = time;
      const one = scroller.scrollWidth / 6;
      if (!one) return;
      const v = lenis ? lenis.velocity : 0;
      x -= (60 + Math.min(Math.abs(v), 40) * 14) * dt * (v < 0 ? -1 : 1);
      x = ((x % one) - one) % one;
      scroller.style.transform = 'translate3d(' + x + 'px,0,0)';
    });
  }

  // React Bits CircularText: letters set around a ring that turns.
  function ring(node, text) {
    const chars = Array.from(text);
    const wrap = el('span', { class: 'ring' });
    chars.forEach((ch, i) => { const s = el('span', { text: ch }); s.style.transform = 'rotate(' + (i * 360 / chars.length) + 'deg)'; wrap.appendChild(s); });
    node.insertBefore(wrap, node.firstChild);
  }

  /* ---------- "Artefakt" motion: decode text, cursor-lit lattice, scroll-linked tee ---------- */
  const GLYPHS = '!<>-_\\/[]{}=+*^?#%&';
  // Text decodes out of static, letter by letter. The real text is always in the DOM for screen readers.
  function scramble(node, ms) {
    if (!node || reduce || node._scr) return;
    const final = node.textContent;
    if (!final.trim()) return;
    node._scr = true;
    const dur = ms || 900, t0 = performance.now();
    const at = Array.from(final, (c, i) => (i / final.length) * 0.6 + Math.random() * 0.4);
    node.setAttribute('aria-label', final);
    (function tick(now) {
      const p = Math.min(1, (now - t0) / dur);
      node.textContent = Array.from(final, (c, i) => (c === ' ' || p >= at[i] ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
      if (p < 1) requestAnimationFrame(tick); else { node.textContent = final; node._scr = false; }
    })(t0);
  }
  function decodeOnScroll(nodes) {
    if (!hasGsap || reduce) return;
    Array.prototype.forEach.call(nodes, (n) => ScrollTrigger.create({ trigger: n, start: 'top 92%', once: true, onEnter: () => onReady(() => scramble(n)) }));
  }
  function decodeOnHover(nodes) {
    Array.prototype.forEach.call(nodes, (n) => n.addEventListener('pointerenter', () => scramble(n, 500)));
  }

  // A lattice of squares that lights up under the cursor and fades behind it.
  function lattice(host) {
    if (!hasGsap || reduce) return;
    const cv = el('canvas', { class: 'lattice', 'aria-hidden': 'true' });
    host.insertBefore(cv, host.firstChild);
    const ctx = cv.getContext('2d');
    const CELL = 40, GAP = 5, R = 130;
    let w = 0, h = 0, cols = 0, rows = 0, lit = [], dpr = 1, mx = -999, my = -999, visible = true, dirty = true;
    const size = () => {
      const r = host.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      cv.width = w * dpr; cv.height = h * dpr;
      cols = Math.ceil(w / CELL); rows = Math.ceil(h / CELL);
      lit = new Float32Array(cols * rows); dirty = true;
    };
    size();
    new ResizeObserver(size).observe(host);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(host);
    window.addEventListener('pointermove', (e) => { const r = host.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; }, { passive: true });
    gsap.ticker.add(() => {
      if (!visible) return;
      let any = false;
      for (let i = 0; i < lit.length; i++) {
        const c = i % cols, r = (i / cols) | 0;
        const d = Math.hypot(c * CELL + CELL / 2 - mx, r * CELL + CELL / 2 - my);
        if (d < R) lit[i] = Math.max(lit[i], 1 - d / R);
        if (lit[i] > 0.01) { lit[i] *= 0.93; any = true; } else lit[i] = 0;
      }
      if (!any && !dirty) return;
      dirty = false;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < lit.length; i++) {
        const x = (i % cols) * CELL + GAP / 2, y = ((i / cols) | 0) * CELL + GAP / 2, s = CELL - GAP, a = lit[i];
        ctx.fillStyle = a > 0 ? 'rgba(201,168,120,' + (0.12 + a * 0.55) + ')' : 'rgba(156,118,72,0.07)';
        ctx.fillRect(x, y, s, s);
        if (a > 0.05) { ctx.strokeStyle = 'rgba(156,118,72,' + a * 0.8 + ')'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1); }
      }
    });
  }

  // The Mea's Aura tee travels down the page as you scroll, leans with scroll speed and your pointer,
  // and fades through the shop's colours by itself. The colour is a mask over the white photo,
  // multiplied, so the fabric folds and the logo keep their shading.
  const TEE_COLOURS = ['#ffffff', '#E6D3B1', '#C9A878', '#B08A57', '#8F6F4E', '#D9C3A0'];
  function travelTee(trigger) {
    if (!trigger || !hasGsap || reduce || !matchMedia('(min-width: 900px)').matches) return;
    const dye = el('div', { class: 'travel-dye' });
    const inner = el('div', { class: 'travel-in' }, [el('img', { src: '/images/tee-mockup.webp', alt: '', decoding: 'async' }), dye]);
    const box = el('div', { class: 'travel', 'aria-hidden': 'true' }, [inner]);
    document.body.appendChild(box);
    gsap.set(box, { autoAlpha: 0 });
    onReady(() => gsap.fromTo(box, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 1.3, ease: 'power3.out', delay: 0.4, onComplete: path }));

    // 1. path down the page (scrubbed to scroll, both directions)
    function path() {
      const tl = gsap.timeline({ scrollTrigger: { trigger: trigger, start: 'top top', end: 'bottom bottom', scrub: 0.9 } });
      tl.to(box, { x: '-6vw', y: '12vh', duration: 1, ease: 'none' })
        .to(box, { x: '9vw', y: '42vh', scale: 0.55, autoAlpha: 0.9, duration: 1.3, ease: 'none' })   // slides to the right edge, clear of the circles
        .to(box, { x: '9vw', y: '78vh', scale: 0.5, autoAlpha: 0.6, duration: 1.3, ease: 'none' })
        .to(box, { x: '9vw', y: '112vh', autoAlpha: 0, duration: 1, ease: 'none' });
    }
    // 2. it turns as you scroll
    gsap.fromTo(inner, { rotationY: -24 }, { rotationY: 24, ease: 'none', scrollTrigger: { trigger: trigger, start: 'top top', end: 'bottom bottom', scrub: 1 } });
    // 3. it leans with scroll speed and your pointer
    const lean = gsap.quickTo(inner, 'rotationZ', { duration: 0.6, ease: 'power3.out' });
    const tilt = gsap.quickTo(inner, 'rotationX', { duration: 0.8, ease: 'power3.out' });
    let px = 0, last = scrollY, vel = 0;
    window.addEventListener('pointermove', (e) => { px = (e.clientX / innerWidth - 0.5) * 8; tilt((0.5 - e.clientY / innerHeight) * 6); }, { passive: true });
    gsap.ticker.add(() => {
      const d = scrollY - last; last = scrollY;
      vel += (gsap.utils.clamp(-16, 16, d * 0.6) - vel) * 0.2;
      lean(px + vel);
    });
    // 4. colours change by themselves
    let i = 0;
    gsap.set(dye, { backgroundColor: TEE_COLOURS[0] });
    gsap.delayedCall(2.2, function next() {
      i = (i + 1) % TEE_COLOURS.length;
      gsap.to(dye, { backgroundColor: TEE_COLOURS[i], duration: 1.4, ease: 'sine.inOut' });
      gsap.delayedCall(3.4, next);
    });
  }

  /* ---------- loader (first visit of a session) ---------- */
  function runLoader() {
    const L = document.querySelector('.loader');
    const done = () => {
      try { sessionStorage.setItem('ma-loaded', '1'); } catch (e) { /* ignore */ }
      html.classList.remove('has-loader', 'is-locked');
      if (L) L.remove();
      if (lenis) lenis.start();
      fireReady();
    };
    if (!L || !hasGsap) return done();
    if (reduce) return setTimeout(done, 500);
    const q = gsap.utils.selector(L);
    gsap.set(q('.draw'), { strokeDashoffset: 1, fillOpacity: 0 });
    let closed = false;
    const exit = () => {
      if (closed) return; closed = true;
      const tl = gsap.timeline({ onComplete: done });
      tl.add(() => { html.classList.remove('is-locked'); fireReady(); }, 0.4);
      tl.to(L, { yPercent: -100, duration: 0.95, ease: 'power4.inOut' }, 0);
      tl.to(q('.ld-inner'), { yPercent: 40, autoAlpha: 0, duration: 0.7, ease: 'power2.in' }, 0);
    };
    gsap.timeline({ onComplete: () => Promise.race([document.fonts && document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]).then(exit) })
      .to(q('.draw'), { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut' }, 0)
      .to(q('.draw'), { fillOpacity: 1, duration: 0.6, ease: 'power1.out' }, 1.1)
      .fromTo(q('.ld-word'), { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, ease: 'power3.out' }, 0.5)
      .fromTo(q('.ld-bar i'), { scaleX: 0 }, { scaleX: 1, duration: 1.7, ease: 'power2.inOut' }, 0);
    setTimeout(exit, 6000); // never trap the visitor behind the loader
  }

  /* ---------- page shift: five columns sweep up, the next page loads behind them ---------- */
  const tx = document.querySelector('.tx');
  const txCols = tx ? tx.querySelectorAll('.tx-col') : [];
  const txLabel = tx ? tx.querySelector('.tx-label') : null;
  let busy = false;

  function revealFromShift() {
    let label = '';
    try { label = sessionStorage.getItem('ma-label') || ''; sessionStorage.removeItem('ma-shift'); sessionStorage.removeItem('ma-label'); } catch (e) { /* ignore */ }
    if (!tx || !hasGsap || reduce) { html.classList.remove('is-shifting'); if (lenis) lenis.start(); return fireReady(); }
    txLabel.textContent = label;
    gsap.set(txCols, { yPercent: 0 });
    gsap.set(txLabel, { autoAlpha: 1, y: 0 });
    scrollTop();
    const hash = location.hash;
    const tl = gsap.timeline({ onComplete: () => { gsap.set(tx, { visibility: 'hidden', pointerEvents: 'none' }); html.classList.remove('is-shifting'); busy = false; ScrollTrigger.refresh(); } });
    tl.to({}, { duration: 0.35 })
      .add(() => { if (hash) scrollToHash(hash, true); if (lenis) lenis.start(); fireReady(); })
      .to(txLabel, { y: -28, autoAlpha: 0, duration: 0.35, ease: 'power2.in' })
      .to(txCols, { yPercent: -100, duration: 0.75, ease: 'power4.inOut', stagger: 0.07 }, '<');
  }

  function shiftTo(url, label) {
    if (busy) return;
    if (!tx || !hasGsap || reduce) { location.href = url; return; }
    busy = true;
    try { sessionStorage.setItem('ma-shift', '1'); sessionStorage.setItem('ma-label', label || ''); } catch (e) { location.href = url; return; }
    txLabel.textContent = label || '';
    if (lenis) lenis.stop();
    gsap.timeline({ onComplete: () => { location.href = url; } })
      .set(tx, { visibility: 'visible', pointerEvents: 'auto' })
      .fromTo(txCols, { yPercent: 100 }, { yPercent: 0, duration: 0.75, ease: 'power4.inOut', stagger: 0.07 })
      .fromTo(txLabel, { y: 36, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out' }, '-=0.3');
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[data-shift]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin) return;
    e.preventDefault();
    if (u.pathname.replace(/\/$/, '') === location.pathname.replace(/\/$/, '')) { // same page: just scroll
      if (u.hash) scrollToHash(u.hash); else if (lenis) lenis.scrollTo(0); else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    shiftTo(u.pathname + u.search + u.hash, a.getAttribute('data-shift'));
  });

  // Back button can bring a page back from memory with the cover still drawn.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted || !tx) return;
    busy = false;
    try { sessionStorage.removeItem('ma-shift'); } catch (x) { /* ignore */ }
    html.classList.remove('is-shifting');
    if (hasGsap) gsap.set(tx, { visibility: 'hidden', pointerEvents: 'none' });
    if (lenis) lenis.start();
  });

  /* ---------- start ---------- */
  function start() {
    if (html.classList.contains('is-shifting')) revealFromShift();
    else if (html.classList.contains('has-loader')) runLoader();
    else fireReady();
    const yr = document.getElementById('yr');
    if (yr) yr.textContent = new Date().getFullYear();
    document.querySelectorAll('.brand-mark').forEach((n) => { if (!n.firstChild) n.innerHTML = teeArt('#C9A878', false); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  return { el, onReady, teeCard, teeArt, artNode, FALLBACK_FILL, splitIn, reveal, magnet, marquee, ring, scramble, decodeOnScroll, decodeOnHover, lattice, travelTee, scrollToHash, lockScroll, reduce, hasGsap };
})();
