/* Mea's Aura cart. Lives in the browser (localStorage), so shoppers can add several tees,
 * change quantities, then send ONE WhatsApp order with everything in it. Prices are
 * re-checked against the live store every time the cart opens. */
(function () {
  const KEY = 'ma-cart-v1', MAX_QTY = 10;
  const el = MA.el;
  let st = { items: [], currency: '₦', whatsapp: '' }; // item: {id,size,qty,name,price,image,gender,out}
  let open = false, opener = null, syncing = 0;

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || '{}');
      st.currency = typeof d.currency === 'string' ? d.currency.slice(0, 4) : '₦';
      st.whatsapp = typeof d.whatsapp === 'string' ? d.whatsapp.replace(/\D/g, '').slice(0, 20) : '';
      st.items = (Array.isArray(d.items) ? d.items : []).filter((i) => i && typeof i.id === 'string' && typeof i.size === 'string')
        .map((i) => ({ id: i.id, size: i.size.slice(0, 6), qty: Math.min(MAX_QTY, Math.max(1, Number(i.qty) | 0)), name: String(i.name || '').slice(0, 60), price: Number(i.price) || 0, image: String(i.image || ''), gender: String(i.gender || 'unisex'), out: false }));
    } catch (e) { st.items = []; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode: cart lasts for this page only */ } }

  const count = () => st.items.reduce((n, i) => n + i.qty, 0);
  const live = () => st.items.filter((i) => !i.out);
  const total = () => live().reduce((n, i) => n + i.price * i.qty, 0);
  const money = (n) => MAD.money(n, st.currency);

  /* ---------- header badge ---------- */
  function badge(bump) {
    const n = count();
    document.querySelectorAll('.cart-count').forEach((b) => {
      b.textContent = String(n); b.hidden = n === 0;
      if (bump) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    });
    document.querySelectorAll('.cart-btn').forEach((b) => b.setAttribute('aria-label', n ? 'Open cart, ' + n + (n === 1 ? ' item' : ' items') : 'Open cart, empty'));
  }

  /* ---------- drawer ---------- */
  const veil = el('div', { class: 'cart-veil' });
  const drawer = el('aside', { class: 'cart', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Your cart', 'aria-hidden': 'true' });
  drawer.setAttribute('inert', '');
  const closeBtn = el('button', { type: 'button', class: 'cart-x', 'aria-label': 'Close cart', text: '×' });
  const body = el('div', { class: 'cart-body', style: 'display:flex;flex-direction:column;flex:1;min-height:0' });
  drawer.appendChild(el('div', { class: 'cart-head' }, [el('h2', { text: 'Your cart' }), closeBtn]));
  drawer.appendChild(body);
  document.body.appendChild(veil); document.body.appendChild(drawer);

  function thumb(i) {
    const ph = el('div', { class: 'ci-ph' });
    if (i.image) ph.appendChild(el('img', { src: MAD.fileUrl(i.image), alt: '' })); else ph.appendChild(MA.artNode(MA.FALLBACK_FILL[i.gender] || MA.FALLBACK_FILL.unisex));
    return ph;
  }
  function lineOrder(i) { return i.name + ', size ' + i.size + ' x' + i.qty + ' (' + money(i.price) + ' each) = ' + money(i.price * i.qty); }
  function waHref() {
    if (!st.whatsapp || !live().length) return '';
    const lines = live().map((i, n) => (n + 1) + '. ' + lineOrder(i));
    const msg = 'Hi Mea’s Aura! I’d like to order:\n' + lines.join('\n') + '\n\nTotal: ' + money(total());
    return 'https://wa.me/' + st.whatsapp + '?text=' + encodeURIComponent(msg);
  }

  function render() {
    body.textContent = '';
    if (!st.items.length) {
      body.appendChild(el('div', { class: 'cart-empty' }, [el('p', { text: 'Your cart is empty.' }),
        el('a', { class: 'btn', href: '/#collections', 'data-shift': 'Mea’s Aura', text: 'Start shopping' })]));
      body.querySelector('a').addEventListener('click', () => api.close());
      return;
    }
    const list = el('ul', { class: 'cart-list', 'data-lenis-prevent': '' });
    st.items.forEach((i, idx) => {
      const minus = el('button', { type: 'button', 'aria-label': 'One less ' + i.name, text: '−' });
      const plus = el('button', { type: 'button', 'aria-label': 'One more ' + i.name, text: '+' });
      if (i.qty <= 1) minus.disabled = true; if (i.qty >= MAX_QTY || i.out) plus.disabled = true;
      minus.addEventListener('click', () => change(idx, -1)); plus.addEventListener('click', () => change(idx, 1));
      const rm = el('button', { type: 'button', class: 'ci-rm', 'aria-label': 'Remove ' + i.name + ' size ' + i.size, text: 'Remove' });
      rm.addEventListener('click', () => { st.items.splice(idx, 1); commit(); });
      list.appendChild(el('li', { class: 'ci' }, [thumb(i), el('div', { class: 'ci-body' }, [
        el('div', { class: 'ci-top' }, [el('h3', { text: i.name }), el('span', { class: 'ci-price', text: money(i.price * i.qty) })]),
        el('p', { class: 'ci-sub', text: 'Size ' + i.size + ' · ' + money(i.price) + ' each' }),
        i.out ? el('p', { class: 'ci-warn', text: 'No longer available. Remove it to continue.' }) : null,
        el('div', { class: 'ci-row' }, [el('div', { class: 'qty' }, [minus, el('output', { text: String(i.qty) }), plus]), rm])])]));
    });
    body.appendChild(list);

    const href = waHref();
    const foot = el('div', { class: 'cart-foot' }, [
      el('div', { class: 'cart-total' }, [el('span', { text: 'Total' }), el('span', { text: money(total()) })]),
      href ? el('a', { class: 'btn', href: href, target: '_blank', rel: 'noopener noreferrer', text: 'Order on WhatsApp' })
           : el('button', { type: 'button', class: 'btn', disabled: true, text: 'Order on WhatsApp' }),
      el('p', { class: 'cart-note', text: href ? 'Your whole cart goes in one WhatsApp message. Pay and delivery are agreed there.' : (live().length ? 'Ordering is not switched on yet. Please check back soon.' : 'Remove unavailable items to continue.') }),
    ]);
    const clear = el('button', { type: 'button', class: 'cart-clear', text: 'Clear cart' });
    clear.addEventListener('click', () => { st.items = []; commit(); });
    foot.appendChild(clear);
    body.appendChild(foot);
  }

  function commit() { save(); badge(false); render(); }
  function change(idx, d) { const i = st.items[idx]; if (!i) return; i.qty = Math.min(MAX_QTY, Math.max(1, i.qty + d)); commit(); }

  /* check the cart against the live store: new prices, removed or sold-out tees */
  async function sync() {
    if (!st.items.length) return;
    const ticket = ++syncing;
    try {
      const store = await MAD.getStore({ fresh: true });
      if (ticket !== syncing) return;
      const byId = new Map(store.tees.map((t) => [t.id, t]));
      st.currency = store.settings.currency; st.whatsapp = store.settings.whatsapp;
      st.items = st.items.filter((i) => byId.has(i.id) || store.demo).map((i) => {
        const t = byId.get(i.id); if (!t) return i;
        return Object.assign(i, { name: t.name, price: t.price, image: t.image, gender: t.gender, out: t.soldOut || t.sizes.indexOf(i.size) < 0 });
      });
      save(); badge(false); render();
    } catch (e) { /* offline: keep what we have */ }
  }

  /* ---------- open / close ---------- */
  const focusables = () => Array.prototype.slice.call(drawer.querySelectorAll('a[href],button:not([disabled])'));
  const api = {
    add(tee, size, settings) {
      const hit = st.items.find((i) => i.id === tee.id && i.size === size);
      if (hit) hit.qty = Math.min(MAX_QTY, hit.qty + 1);
      else st.items.push({ id: tee.id, size: size, qty: 1, name: tee.name, price: tee.price, image: tee.image, gender: tee.gender, out: false });
      if (settings) { st.currency = settings.currency; st.whatsapp = settings.whatsapp; }
      save(); badge(true); if (open) render();
    },
    open(from) {
      if (open) return; open = true; opener = from || document.activeElement;
      render(); drawer.removeAttribute('inert'); drawer.setAttribute('aria-hidden', 'false');
      document.documentElement.classList.add('cart-open'); MA.lockScroll(true);
      setTimeout(() => closeBtn.focus(), 60);
      sync();
    },
    close() {
      if (!open) return; open = false;
      document.documentElement.classList.remove('cart-open'); MA.lockScroll(false);
      drawer.setAttribute('inert', ''); drawer.setAttribute('aria-hidden', 'true');
      if (opener && opener.focus) opener.focus();
    },
    count,
  };
  MA.cart = api;

  closeBtn.addEventListener('click', api.close); veil.addEventListener('click', api.close);
  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') return api.close();
    if (e.key === 'Tab') { const f = focusables(); if (!f.length) return; const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.cart-btn'); if (b) api.open(b); });
  window.addEventListener('storage', (e) => { if (e.key === KEY) { load(); badge(false); if (open) render(); } }); // another tab changed it
  window.addEventListener('pageshow', (e) => { if (e.persisted) { load(); badge(false); } });

  /* ---------- responsive menu ---------- */
  const top = document.querySelector('.top'), burger = document.querySelector('.burger');
  function setNav(on) {
    if (!top || !burger) return;
    top.classList.toggle('nav-open', on); burger.setAttribute('aria-expanded', String(on));
    burger.setAttribute('aria-label', on ? 'Close menu' : 'Open menu');
  }
  if (burger) {
    burger.addEventListener('click', () => setNav(!top.classList.contains('nav-open')));
    document.querySelectorAll('.nav a').forEach((a) => a.addEventListener('click', () => setNav(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && top.classList.contains('nav-open')) { setNav(false); burger.focus(); } });
    document.addEventListener('click', (e) => { if (top.classList.contains('nav-open') && !top.contains(e.target)) setNav(false); });
    window.addEventListener('resize', () => { if (innerWidth > 760) setNav(false); });
  }
  if (top) {
    const stuck = () => top.classList.toggle('is-stuck', scrollY > 8);
    window.addEventListener('scroll', stuck, { passive: true }); stuck();
  }

  load(); badge(false);
})();
