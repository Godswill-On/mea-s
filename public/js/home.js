/* Home page: hero tees, marquee, collections, new arrivals. */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const RACK = [['#E2CFAE', 4.6, 3.5], ['#A9814F', 3.9, 4.5], ['#F3EADB', 5.2, 3], ['#6B4F3A', 4.2, 4], ['#C9A878', 4.9, 3.5]]; // fill, sway seconds, sway degrees

  /* hero: tees hang on a line */
  const rack = $('#rack');
  RACK.forEach((r) => {
    const hang = MA.el('div', { class: 'hang' }, [MA.el('div', { class: 'swing' })]);
    hang.firstChild.innerHTML = MA.teeArt(r[0], true);
    rack.appendChild(hang);
  });

  MA.splitIn($('#hero-title'), { delay: 45, duration: 1.1 });
  MA.lattice($('#hero'));
  MA.marquee($('#marquee'), ['Wear your aura  /  ', 'Everyday fashion  /  ']);
  document.querySelectorAll('.circle-badge').forEach((b) => MA.ring(b, 'SHOP NOW • SHOP NOW • '));
  document.querySelectorAll('.magnet').forEach((b) => MA.magnet(b, 70, 4));
  MA.decodeOnScroll(document.querySelectorAll('[data-scramble]'));
  MA.decodeOnHover(document.querySelectorAll('[data-hover-decode]'));
  MA.reveal(document.querySelectorAll('.circle'), { distance: 70, duration: 0.9, stagger: 0.15, scale: 0.94, start: '88%' });
  MA.travelTee($('#hero'));

  const copy = Array.prototype.slice.call(document.querySelectorAll('.hero-copy > *:not(.hero-title-wrap)'));
  const hangs = Array.prototype.slice.call(document.querySelectorAll('.hang'));
  if (MA.hasGsap && !MA.reduce) {
    MA.onReady(() => {
      gsap.fromTo(hangs, { yPercent: -150, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1.1, ease: 'back.out(1.5)', stagger: 0.13 });
      document.querySelectorAll('.swing').forEach((s, i) => {
        gsap.fromTo(s, { rotation: -RACK[i][2] }, { rotation: RACK[i][2], duration: RACK[i][1], ease: 'sine.inOut', yoyo: true, repeat: -1, transformOrigin: '50% 0%' }).progress(Math.random());
      });
      gsap.fromTo(copy, { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out', stagger: 0.12, delay: 0.5 });
      gsap.to('.rackwrap', { yPercent: -14, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
    });
  } else {
    hangs.concat(copy).forEach((n) => { n.style.opacity = 1; n.style.visibility = 'visible'; });
  }

  /* data */
  const strip = $('#strip');
  MAD.getStore().then((store) => {
    const count = (g) => store.tees.filter((t) => t.gender === g || t.gender === 'unisex').length;
    document.querySelectorAll('.circle').forEach((c) => {
      const n = count(c.getAttribute('data-gender'));
      c.querySelector('[data-count]').textContent = n + ' available';
      c.setAttribute('aria-label', c.firstElementChild.nextElementSibling.firstChild.textContent + ', ' + n + ' available');
    });
    strip.textContent = '';
    const latest = store.tees.slice(0, 8);
    if (!latest.length) return strip.appendChild(MA.el('p', { class: 'status', text: 'Nothing new just yet. Check back soon.' }));
    latest.forEach((t) => strip.appendChild(MA.teeCard(t, store.settings, true)));
    MA.reveal(strip.children, { distance: 40, stagger: 0.08, start: '95%' });
    if (MA.hasGsap) ScrollTrigger.refresh();
  }).catch((err) => {
    strip.textContent = '';
    strip.appendChild(MA.el('p', { class: 'status', text: MAD.explain(err) }));
  });
})();
