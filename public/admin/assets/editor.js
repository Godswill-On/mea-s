/* Admin editor. Add, edit, sell out and delete tees; set currency and WhatsApp number.
 * Every call goes to Supabase as the signed-in admin; the row-level security rules in setup.sql are the real lock. */
(function () {
  const $ = (id) => document.getElementById(id);
  const FILL = { male: '#C9A878', female: '#E2CFAE', unisex: '#A9814F' };
  const EMPTY = { name: '', price: '', gender: 'male', sizes: [], note: '' };

  const st = { tees: [], settings: { currency: '₦', whatsapp: '' }, form: { ...EMPTY }, editId: null, photo: null, previewUrl: '', keepImage: true, filter: 'all', armed: null };
  let armTimer = 0;

  function h(tag, attrs, kids) {
    const n = document.createElement(tag);
    for (const k in attrs || {}) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v === true ? '' : v); }
    (kids || []).forEach((c) => c && n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return n;
  }
  function art(fill) {
    const d = document.createElement('div');
    d.innerHTML = '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="' + MAD.TEE_PATH + '" fill="' + fill + '" stroke="rgba(43,34,26,.38)" stroke-width="2" stroke-linejoin="round"/></svg>';
    return d.firstChild;
  }

  /* shrink a phone photo before upload so the store stays fast */
  async function shrink(file, max) {
    max = max || 1400;
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(bmp.width * scale)); cv.height = Math.max(1, Math.round(bmp.height * scale));
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    const toBlob = (t, q) => new Promise((r) => cv.toBlob(r, t, q));
    let blob = await toBlob('image/webp', 0.85);
    if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg', 0.86);
    if (!blob) throw new Error('shrink failed');
    return blob;
  }

  const say = (text, ok) => { const m = $('msg'); m.textContent = text; m.className = 'msg' + (ok ? ' ok' : ''); };

  async function fail(err) {
    if (MAD.isAuth(err)) { location.replace('/admin/login.html'); return; }
    say(MAD.explain(err), false);
  }

  async function reload() {
    const s = await MAD.getStore({ fresh: true });
    st.tees = s.tees; st.settings = s.settings;
    render();
  }

  /* ---------- render ---------- */
  function renderForm() {
    $('form-title').textContent = st.editId ? 'Edit tee' : 'Add a tee';
    $('save').textContent = st.editId ? 'Save changes' : 'Add tee';
    $('cancel').hidden = !st.editId;
    $('f-name').value = st.form.name; $('f-price').value = st.form.price; $('f-note').value = st.form.note;
    $('cur').textContent = st.settings.currency;
    document.querySelectorAll('#g-seg button').forEach((b) => { const on = b.dataset.g === st.form.gender; b.className = on ? 'on' : ''; b.setAttribute('aria-checked', String(on)); });
    const sizes = $('sizes'); sizes.textContent = '';
    MAD.SIZES.forEach((s) => {
      const b = h('button', { type: 'button', class: 'sz', 'aria-pressed': String(st.form.sizes.includes(s)), text: s });
      b.addEventListener('click', () => { st.form.sizes = st.form.sizes.includes(s) ? st.form.sizes.filter((x) => x !== s) : st.form.sizes.concat(s); renderForm(); });
      sizes.appendChild(b);
    });
    const pv = $('pv'); pv.textContent = '';
    if (st.previewUrl) pv.appendChild(h('img', { src: st.previewUrl, alt: 'Selected tee' })); else pv.appendChild(art(FILL[st.form.gender]));
    $('rm-photo').hidden = !st.previewUrl;
  }

  function renderRows() {
    document.querySelectorAll('#filter button').forEach((b) => { const on = b.dataset.f === st.filter; b.className = on ? 'on' : ''; b.setAttribute('aria-selected', String(on)); });
    const rows = $('rows'); rows.textContent = '';
    const shown = st.tees.filter((t) => st.filter === 'all' || t.gender === st.filter || t.gender === 'unisex');
    if (!shown.length) rows.appendChild(h('p', { class: 'hint', text: 'No tees here yet. Add one with the form.' }));
    shown.forEach((t) => {
      const th = h('div', { class: 'th' });
      if (t.image) th.appendChild(h('img', { src: MAD.fileUrl(t.image), alt: '' })); else th.appendChild(art(FILL[t.gender]));
      const tags = h('div', { class: 'tags' });
      if (t.sample) tags.appendChild(h('span', { class: 'tag', text: 'Sample' }));
      if (t.soldOut) tags.appendChild(h('span', { class: 'tag', text: 'Sold out' }));
      if (MAD.isNew(t)) tags.appendChild(h('span', { class: 'tag', text: 'New' }));
      const edit = h('button', { type: 'button', class: 'mini', text: 'Edit' });
      const sold = h('button', { type: 'button', class: 'mini', text: t.soldOut ? 'Back in stock' : 'Mark sold out' });
      const armed = st.armed === t.id;
      const del = h('button', { type: 'button', class: 'mini danger' + (armed ? ' armed' : ''), text: armed ? 'Tap again to delete' : 'Delete' });
      edit.addEventListener('click', () => startEdit(t));
      sold.addEventListener('click', async () => { try { await MAD.setSoldOut(t.id, !t.soldOut); await reload(); } catch (e) { fail(e); } });
      del.addEventListener('click', async () => {
        if (st.armed !== t.id) { st.armed = t.id; clearTimeout(armTimer); armTimer = setTimeout(() => { st.armed = null; renderRows(); }, 3500); return renderRows(); }
        st.armed = null;
        try { await MAD.deleteTee(t); if (st.editId === t.id) resetForm(); await reload(); } catch (e) { fail(e); }
      });
      rows.appendChild(h('div', { class: 'row' }, [th, h('div', { class: 'row-body' }, [
        h('h3', { text: t.name }),
        h('p', { class: 'sub', text: MAD.money(t.price, st.settings.currency) + ' · ' + MAD.GENDER_LABEL[t.gender] + ' · ' + t.sizes.join(', ') }),
        tags, h('div', { class: 'acts' }, [edit, sold, del])])]));
    });
  }

  function render() {
    renderForm(); renderRows();
    $('s-cur').value = st.settings.currency; $('s-wa').value = st.settings.whatsapp;
    ['email', 'phone', 'instagram', 'tiktok', 'facebook', 'twitter', 'address', 'hours'].forEach((k) => { $('c-' + k).value = st.settings[k] || ''; });
  }

  function resetForm() {
    st.form = { ...EMPTY, sizes: [] }; st.editId = null; st.photo = null;
    if (st.previewUrl.indexOf('blob:') === 0) URL.revokeObjectURL(st.previewUrl);
    st.previewUrl = ''; st.keepImage = true; $('f-photo').value = ''; renderForm();
  }
  function startEdit(t) {
    st.editId = t.id;
    st.form = { name: t.name, price: String(t.price), gender: t.gender, sizes: t.sizes.slice(), note: t.note };
    st.photo = null; st.keepImage = true; st.previewUrl = t.image ? MAD.fileUrl(t.image) : '';
    $('f-photo').value = ''; say('', false); renderForm();
    $('tee-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- events ---------- */
  function wire() {
    $('f-name').addEventListener('input', (e) => { st.form.name = e.target.value; });
    $('f-price').addEventListener('input', (e) => { st.form.price = e.target.value; });
    $('f-note').addEventListener('input', (e) => { st.form.note = e.target.value; });
    $('g-seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; st.form.gender = b.dataset.g; renderForm(); });
    $('filter').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; st.filter = b.dataset.f; renderRows(); });
    $('cancel').addEventListener('click', () => { resetForm(); say('', false); });
    $('out').addEventListener('click', async () => { await MAD.signOut(); location.replace('/admin/login.html'); });

    $('f-photo').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      say('Preparing photo…', true);
      try {
        st.photo = await shrink(f); st.keepImage = true;
        if (st.previewUrl.indexOf('blob:') === 0) URL.revokeObjectURL(st.previewUrl);
        st.previewUrl = URL.createObjectURL(st.photo); say('', false); renderForm();
      } catch (err) { say('That file could not be read as an image. Try a JPG, PNG or WebP.', false); }
    });
    $('rm-photo').addEventListener('click', () => {
      st.photo = null; st.keepImage = false; st.previewUrl = ''; $('f-photo').value = ''; renderForm();
    });

    $('tee-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = st.form;
      if (!f.name.trim()) return say('Add a name for the tee.', false);
      if (f.price === '' || Number(f.price) < 0) return say('Enter a price for the tee.', false);
      if (!f.sizes.length) return say('Pick at least one size.', false);
      const btn = $('save'); btn.disabled = true; btn.textContent = 'Saving…'; say('', false);
      const old = st.editId ? st.tees.find((t) => t.id === st.editId) : null;
      try {
        await MAD.saveTee(st.editId, { name: f.name.trim(), price: f.price, gender: f.gender, sizes: MAD.SIZES.filter((s) => f.sizes.includes(s)), note: f.note.trim() }, st.photo, !st.photo && !!st.editId && !st.keepImage, old);
        const was = !!st.editId;
        resetForm(); await reload();
        say(was ? 'Changes saved. They are live now.' : 'Tee added. It is live now.', true);
      } catch (err) { fail(err); }
      finally { btn.disabled = false; renderForm(); }
    });

    $('s-wa').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, ''); });
    $('cfg-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const m = $('cfg-msg');
      try {
        await MAD.saveSettings({ currency: $('s-cur').value, whatsapp: $('s-wa').value });
        await reload(); m.textContent = 'Saved.'; m.className = 'msg ok';
      } catch (err) { if (MAD.isAuth(err)) return fail(err); m.textContent = MAD.explain(err); m.className = 'msg'; }
    });
  }

  /* contact details: check each box before saving, in plain words */
  const CONTACT_KEYS = ['email', 'phone', 'instagram', 'tiktok', 'facebook', 'twitter', 'address', 'hours'];
  function contactProblem(v) {
    if (v.email && !MAD.emailOk(v.email)) return 'That email address does not look right.';
    if (v.phone && !MAD.phoneOk(v.phone)) return 'That phone number does not look right. Use digits, spaces and an optional + at the start.';
    for (const k of ['instagram', 'tiktok', 'facebook', 'twitter']) if (v[k] && !MAD.socialUrl(k, v[k])) return MAD.SOCIAL[k].label + ': use your handle (like meas_aura) or a full https:// link.';
    return '';
  }
  function wireContact() {
    $('contact-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const m = $('contact-msg'), v = {};
      CONTACT_KEYS.forEach((k) => { v[k] = $('c-' + k).value.trim(); });
      const bad = contactProblem(v);
      if (bad) { m.textContent = bad; m.className = 'msg'; return; }
      try { await MAD.saveSettings(v); await reload(); m.textContent = 'Contact details saved. They are live now.'; m.className = 'msg ok'; }
      catch (err) { if (MAD.isAuth(err)) return fail(err); m.textContent = MAD.explain(err); m.className = 'msg'; }
    });
  }

  /* ---------- start: only the admin account gets past this ---------- */
  (async function () {
    const user = await MAD.getSession();
    if (!user) { location.replace('/admin/login.html'); return; }
    $('wait').hidden = true; $('app').hidden = false;
    wire(); wireContact();
    try { await reload(); } catch (err) { say(MAD.explain(err), false); render(); }
  })();
})();
