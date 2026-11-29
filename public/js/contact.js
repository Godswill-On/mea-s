/* Contact us section (home page) and the footer links (every page). Everything comes from the
 * contact details saved in the admin. Values are only ever set as text, and links come from
 * MAD.contactLinks(), which builds them from a fixed allowlist (https, mailto, tel). */
(function () {
  const el = MA.el;
  const ICON = {
    whatsapp: '<path d="M4 20l1.3-4.2A8 8 0 1 1 8.4 19L4 20Z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2L9 9.5Z"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
    phone: '<path d="M6 3h3l1.5 4-2 1.3a11 11 0 0 0 5.2 5.2L15 11.5l4 1.5v3a2 2 0 0 1-2 2A13 13 0 0 1 4 5a2 2 0 0 1 2-2Z"/>',
    instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/>',
    tiktok: '<path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 4c.5 2.5 2 4 4.5 4.2"/>',
    facebook: '<path d="M14 21v-8h2.6l.4-3H14V8.2c0-.9.3-1.5 1.6-1.5H17V4.1A19 19 0 0 0 15 4c-2.2 0-3.7 1.3-3.7 3.800V10H9v3h2.300v8H14Z"/>',
    twitter: '<path d="M5 5l14 14M19 5L5 19"/>',
  };
  const icon = (k) => { const d = document.createElement('div'); d.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[k] || ICON.email) + '</svg>'; return d.firstChild; }; // our own constants

  function footer(links) {
    const ul = document.getElementById('foot-links'); if (!ul) return;
    ul.textContent = '';
    const home = location.pathname.replace(/\/$/, '') === '';
    ul.appendChild(el('li', {}, [el('a', { href: '/#contact', 'data-shift': 'Mea’s Aura', text: 'Contact us' })]));
    links.filter((l) => ['instagram', 'tiktok', 'facebook', 'twitter'].indexOf(l.kind) >= 0)
      .forEach((l) => ul.appendChild(el('li', {}, [el('a', { href: l.href, target: '_blank', rel: 'noopener noreferrer', text: l.label })])));
  }

  function section(settings, links) {
    const list = document.getElementById('contact-list'); if (!list) return;
    list.textContent = '';
    const meta = document.getElementById('contact-meta'), form = document.getElementById('contact-form');
    if (!links.length) list.appendChild(el('li', { class: 'status', text: 'Contact details are coming soon.' }));
    links.forEach((l) => list.appendChild(el('li', {}, [el('a', { href: l.href, target: l.kind === 'email' || l.kind === 'phone' ? null : '_blank', rel: 'noopener noreferrer' }, [
      icon(l.kind), el('span', {}, [el('small', { text: l.label }), document.createTextNode(l.text)])])])));
    const bits = [];
    if (settings.address) bits.push(settings.address);
    if (settings.hours) bits.push(settings.hours);
    meta.textContent = bits.join('\n'); meta.hidden = !bits.length;

    // Message form: no server of ours, so it hands the message to WhatsApp (or email).
    const wa = String(settings.whatsapp || '').replace(/\D/g, '');
    const mail = settings.email && MAD.emailOk(settings.email) ? settings.email : '';
    form.hidden = !(wa || mail);
    document.getElementById('cf-note').textContent = wa ? 'This opens WhatsApp with your message ready to send.' : 'This opens your email app with your message ready to send.';
    if (form._wired) return; form._wired = true;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('cf-name').value.trim(), msg = document.getElementById('cf-msg').value.trim(), st = document.getElementById('cf-msg-status');
      if (!msg) { st.textContent = 'Write a short message first.'; st.className = 'msg'; return; }
      const text = 'Hi Mea’s Aura!' + (name ? ' I’m ' + name + '.' : '') + '\n' + msg;
      st.textContent = ''; 
      if (wa) window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
      else location.href = 'mailto:' + mail + '?subject=' + encodeURIComponent('Message from ' + (name || 'the website')) + '&body=' + encodeURIComponent(text);
    });
  }

  MAD.getStore().then((store) => {
    const links = MAD.contactLinks(store.settings);
    footer(links); section(store.settings, links);
    if (MA.hasGsap) { MA.reveal(document.querySelectorAll('.contact-info > *, .contact-form'), { distance: 30, stagger: 0.08, start: '94%' }); ScrollTrigger.refresh(); }
  }).catch(() => { footer([]); const l = document.getElementById('contact-list'); if (l) { l.textContent = ''; l.appendChild(el('li', { class: 'status', text: 'Could not load the contact details right now.' })); } });
})();
