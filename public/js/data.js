/* Mea's Aura data layer. The browser talks to Supabase directly (no server of our own).
 *
 * Fill in the two values marked  <-- EDIT  and the site is live. Both are safe to be public:
 * what people can do is decided by the row-level security rules in supabase/setup.sql
 * (anyone can read; only the admin email listed there can add, edit or delete).
 */
const MA_CONFIG = {
  url: 'https://ucjpigfzubgwwfamlmzx.supabase.co', //          <-- EDIT: Project Settings -> API -> Project URL, like https://abcd1234.supabase.co
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjanBpZ2Z6dWJnd3dmYW1sbXp4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NzU3NjYsImV4cCI6MjExMTQ1MTc2Nn0.VNDEcKEFMsifAe2TcLFmZzCz3ZewA92_WlPQHkpjzZw', //          <-- EDIT: Project Settings -> API -> anon public key (or the publishable key)
  bucket: 'tee-photos', //              created by setup.sql
};

/* Shown instead of real data until the two values above are filled in, so you can preview the design. */
const MA_DEMO = {
  settings: { currency: '₦', whatsapp: '', email: '', phone: '', instagram: '', tiktok: '', facebook: '', twitter: '', address: '', hours: '' },
  tees: [
    { id: 'demo-m', name: 'Signature Logo Tee', price: 15000, gender: 'male', sizes: ['S', 'M', 'L', 'XL', 'XXL'], note: 'Heavyweight white cotton', image: '/images/male.jpg', soldOut: false, sample: true, createdAt: new Date().toISOString() },
    { id: 'demo-f', name: 'Signature Logo Tee', price: 15000, gender: 'female', sizes: ['XS', 'S', 'M', 'L', 'XL'], note: 'Soft white cotton, relaxed fit', image: '/images/female.jpg', soldOut: false, sample: true, createdAt: new Date().toISOString() },
  ],
};

const MAD = (function () {
  const C = MA_CONFIG;
  const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const GENDER_LABEL = { male: 'Male', female: 'Female', unisex: 'Male & female' };
  const TEE_PATH = 'M78 22L48 34L20 70L44 88L58 72V182H142V72L156 88L180 70L152 34L122 22Q100 44 78 22Z';

  const configured = /^https?:\/\//.test(C.url) && C.anonKey && C.anonKey !== 'YOUR_ANON_KEY' && typeof supabase !== 'undefined';
  const sb = configured ? supabase.createClient(C.url, C.anonKey) : null;
  const check = (res) => { if (res.error) throw res.error; return res.data; }; // supabase-js returns errors instead of throwing

  /* ---------- plain-English errors ---------- */
  function isAuth(err) {
    const msg = String((err && err.message) || '');
    return !!err && (err.status === 401 || err.code === 'PGRST301' || /jwt (expired|invalid)|invalid jwt|not authenticated/i.test(msg));
  }
  function explain(err) {
    const msg = String((err && err.message) || err || '');
    const code = String((err && err.code) || '');
    if (!configured) return 'The site is not connected to Supabase yet. Put your project URL and anon key in public/js/data.js (see the README).';
    if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return 'Could not reach Supabase. Check the URL in data.js and your internet connection. If the project was paused, restore it in the Supabase dashboard.';
    if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) return 'Wrong email or password.';
    if (code === 'email_not_confirmed' || /email not confirmed/i.test(msg)) return 'Confirm your email first (check your inbox), or turn off "Confirm email" in Supabase -> Authentication.';
    if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || err.status === 429) return 'Too many tries. Wait a minute and try again.';
    if (isAuth(err)) return 'Your session ended. Sign in again.';
    if (code === '42501' || /row-level security|permission denied/i.test(msg)) return 'Supabase refused that. Run supabase/setup.sql (with your email in it) and sign in with that same email.';
    if (code === 'PGRST205' || code === '42P01' || /could not find the table|does not exist/i.test(msg)) return 'The database tables are missing. Run supabase/setup.sql in the Supabase SQL editor.';
    if (code === '42703' || /column .* does not exist|could not find the '.*' column/i.test(msg)) return 'The database needs the contact update. Run supabase/add-contact.sql in the Supabase SQL editor.';
    if (/bucket not found/i.test(msg)) return 'The photo bucket is missing. Run supabase/setup.sql in the Supabase SQL editor.';
    if (/exceeded the maximum allowed size|payload too large/i.test(msg) || err.status === 413) return 'That photo is too large. Try a smaller one.';
    if (/mime type|not supported/i.test(msg)) return 'That photo type is not allowed. Use a JPG, PNG or WebP.';
    return 'Something went wrong (' + (msg || 'unknown') + '). Try again.';
  }

  /* ---------- helpers ---------- */
  function fileUrl(image) {
    if (!image) return '';
    if (image.charAt(0) === '/') return image; // a photo that ships with the site
    return C.url.replace(/\/$/, '') + '/storage/v1/object/public/' + encodeURIComponent(C.bucket) + '/' + encodeURIComponent(image);
  }
  function toTee(r) {
    return {
      id: r.id,
      name: String(r.name || ''),
      price: Number(r.price) || 0,
      gender: ['male', 'female', 'unisex'].indexOf(r.gender) >= 0 ? r.gender : 'unisex',
      sizes: Array.isArray(r.sizes) ? r.sizes.map(String) : [],
      note: String(r.note || ''),
      image: String(r.image || ''),
      soldOut: !!r.sold_out,
      sample: !!r.sample,
      createdAt: r.created_at,
    };
  }
  const money = (n, cur) => (cur == null ? '₦' : cur) + new Intl.NumberFormat('en-NG', { maximumFractionDigits: 2 }).format(Number(n) || 0);
  const isNew = (t) => { const x = new Date(t.createdAt).getTime(); return isFinite(x) && Date.now() - x < 30 * 864e5; };
  function waLink(tee, size, settings) {
    const digits = String((settings && settings.whatsapp) || '').replace(/\D/g, '');
    if (!digits) return '';
    const msg = 'Hi Mea’s Aura! I’d like to order the ' + tee.name + ' in size ' + size + ' (' + money(tee.price, settings.currency) + ').';
    return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(msg);
  }

  /* ---------- contact details ---------- */
  const SOCIAL = {
    instagram: { label: 'Instagram', base: 'https://instagram.com/', at: true },
    tiktok: { label: 'TikTok', base: 'https://www.tiktok.com/@', at: true },
    facebook: { label: 'Facebook', base: 'https://facebook.com/', at: false },
    twitter: { label: 'X', base: 'https://x.com/', at: true },
  };
  // Accepts a handle (@name or name) or a full https link. Returns a safe https URL or ''.
  function socialUrl(kind, v) {
    v = String(v || '').trim();
    if (!v || !SOCIAL[kind]) return '';
    if (/^https?:\/\//i.test(v)) { try { const u = new URL(v.replace(/^http:/i, 'https:')); return u.protocol === 'https:' ? u.href : ''; } catch (e) { return ''; } }
    const h = v.replace(/^@/, '');
    return /^[A-Za-z0-9._-]{1,60}$/.test(h) ? SOCIAL[kind].base + h : '';
  }
  function socialText(kind, v) {
    v = String(v || '').trim();
    if (/^https?:\/\//i.test(v)) { try { const u = new URL(v); return u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/$/, ''); } catch (e) { return v; } }
    return (SOCIAL[kind].at ? '@' : '') + v.replace(/^@/, '');
  }
  const emailOk = (v) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v);
  const phoneOk = (v) => /^[+()\d][\d\s().+-]{4,28}$/.test(v) && v.replace(/\D/g, '').length >= 6;
  // Everything the Contact us section and the footer need, as [{kind,label,text,href}].
  function contactLinks(s) {
    s = s || {};
    const out = [];
    const wa = String(s.whatsapp || '').replace(/\D/g, '');
    if (wa) out.push({ kind: 'whatsapp', label: 'WhatsApp', text: '+' + wa, href: 'https://wa.me/' + wa });
    if (s.email && emailOk(s.email)) out.push({ kind: 'email', label: 'Email', text: s.email, href: 'mailto:' + s.email });
    if (s.phone && phoneOk(s.phone)) out.push({ kind: 'phone', label: 'Phone', text: s.phone, href: 'tel:' + (s.phone.trim().charAt(0) === '+' ? '+' : '') + s.phone.replace(/\D/g, '') });
    Object.keys(SOCIAL).forEach((k) => { const u = socialUrl(k, s[k]); if (u) out.push({ kind: k, label: SOCIAL[k].label, text: socialText(k, s[k]), href: u }); });
    return out;
  }

  /* ---------- public reads (anyone) ---------- */
  let storeCache = null, storeAt = 0;
  async function getStore(opts) {
    if (!configured) return { settings: MA_DEMO.settings, tees: MA_DEMO.tees, demo: true };
    if (!(opts && opts.fresh) && storeCache && Date.now() - storeAt < 8000) return storeCache; // pages share one fetch
    const p = (async () => {
      const [tees, cfg] = await Promise.all([
        sb.from('tees').select('*').order('created_at', { ascending: false }).limit(100),
        sb.from('settings').select('*').eq('id', 1).maybeSingle(),
      ]);
      const rows = check(tees) || [];
      const s = check(cfg) || {};
      return {
        tees: rows.map(toTee),
        settings: {
          currency: s.currency || '₦', whatsapp: s.whatsapp || '',
          email: s.contact_email || '', phone: s.contact_phone || '',
          instagram: s.instagram || '', tiktok: s.tiktok || '', facebook: s.facebook || '', twitter: s.twitter || '',
          address: s.address || '', hours: s.hours || '',
        },
      };
    })();
    storeCache = p; storeAt = Date.now();
    p.catch(() => { if (storeCache === p) storeCache = null; });
    return p;
  }

  /* ---------- admin ---------- */
  // The database decides who is the admin (is_admin() in setup.sql), not this page.
  async function amAdmin() {
    const r = await sb.rpc('is_admin');
    return !r.error && r.data === true;
  }
  async function getSession() {
    if (!configured) return null;
    try {
      const { data } = await sb.auth.getSession();
      if (!data || !data.session) return null;
      if (!(await amAdmin())) return null;
      return data.session.user;
    } catch (e) {
      return null;
    }
  }
  async function signIn(email, password) {
    if (!configured) throw new Error('not configured');
    const res = await sb.auth.signInWithPassword({ email: email, password: password });
    if (res.error) throw res.error;
    if (!(await amAdmin())) {
      await sb.auth.signOut();
      const err = new Error('not admin');
      err.type = 'not_admin';
      throw err;
    }
    return res.data.user;
  }
  async function signOut() {
    try { await sb.auth.signOut(); } catch (e) { /* already out */ }
  }

  async function uploadPhoto(blob, ext) {
    const name = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)) + '.' + ext;
    const res = await sb.storage.from(C.bucket).upload(name, blob, { cacheControl: '31536000', contentType: blob.type || 'image/jpeg', upsert: false });
    if (res.error) throw res.error;
    return name;
  }
  async function dropPhoto(image) {
    if (image && image.charAt(0) !== '/') {
      try { await sb.storage.from(C.bucket).remove([image]); } catch (e) { /* already gone */ }
    }
  }

  /* fields: {name, price, gender, sizes[], note}; photo: Blob|null; removePhoto: bool; old: existing tee or null */
  async function saveTee(id, fields, photo, removePhoto, old) {
    let image = old ? old.image : '';
    let newFile = '';
    if (photo) { newFile = await uploadPhoto(photo, photo.type === 'image/webp' ? 'webp' : 'jpg'); image = newFile; }
    else if (removePhoto) image = '';
    const row = { name: fields.name, price: Number(fields.price), gender: fields.gender, sizes: fields.sizes, note: fields.note || '', image: image };
    try {
      const res = id ? await sb.from('tees').update(row).eq('id', id).select('id') : await sb.from('tees').insert(row).select('id');
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) { const e = new Error('row-level security: nothing was saved'); e.code = '42501'; throw e; }
    } catch (e) {
      if (newFile) await dropPhoto(newFile); // do not leave an orphan photo behind
      throw e;
    }
    storeCache = null;
    if (old && old.image && old.image !== image) await dropPhoto(old.image);
  }
  async function setSoldOut(id, soldOut) {
    const res = await sb.from('tees').update({ sold_out: !!soldOut }).eq('id', id).select('id');
    if (res.error) throw res.error;
    if (!res.data || !res.data.length) { const e = new Error('row-level security: nothing was saved'); e.code = '42501'; throw e; }
  }
  async function deleteTee(tee) {
    const res = await sb.from('tees').delete().eq('id', tee.id).select('id');
    if (res.error) throw res.error;
    if (!res.data || !res.data.length) { const e = new Error('row-level security: nothing was deleted'); e.code = '42501'; throw e; }
    await dropPhoto(tee.image);
  }
  const SETTING_COLUMNS = { currency: ['currency', 4], whatsapp: ['whatsapp', 20], email: ['contact_email', 120], phone: ['contact_phone', 30], instagram: ['instagram', 120], tiktok: ['tiktok', 120], facebook: ['facebook', 120], twitter: ['twitter', 120], address: ['address', 160], hours: ['hours', 120] };
  /* s: any of currency, whatsapp, email, phone, instagram, tiktok, facebook, twitter, address, hours. Only the keys you pass are changed. */
  async function saveSettings(s) {
    const row = {};
    Object.keys(SETTING_COLUMNS).forEach((k) => {
      if (!(k in s)) return;
      let v = String(s[k] == null ? '' : s[k]).trim();
      if (k === 'whatsapp') v = v.replace(/\D/g, '');
      if (k === 'currency' && !v) v = '₦';
      if (SOCIAL[k]) v = /^https?:\/\//i.test(v) ? v.replace(/^http:/i, 'https:') : v.replace(/^@/, '');
      row[SETTING_COLUMNS[k][0]] = v.slice(0, SETTING_COLUMNS[k][1]);
    });
    const res = await sb.from('settings').update(row).eq('id', 1).select('id');
    if (res.error) throw res.error;
    storeCache = null;
    if (!res.data || !res.data.length) { const e = new Error('row-level security: nothing was saved'); e.code = '42501'; throw e; }
  }

  return { configured, SIZES, GENDER_LABEL, TEE_PATH, explain, isAuth, SOCIAL, socialUrl, emailOk, phoneOk, contactLinks, fileUrl, money, isNew, waLink, getStore, getSession, signIn, signOut, saveTee, setSoldOut, deleteTee, saveSettings };
})();
