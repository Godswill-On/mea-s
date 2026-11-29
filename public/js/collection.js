/* Collection page: /male or /female. */
(function () {
  const $ = (s) => document.querySelector(s);
  const META = {
    male: { label: 'Male tees', img: '/images/male.jpg', pos: '50% 22%', other: 'female', otherLabel: 'Female tees' },
    female: { label: 'Female tees', img: '/images/female.jpg', pos: '50% 26%', other: 'male', otherLabel: 'Male tees' },
  };
  const slug = location.pathname.replace(/\/+$/, '').split('/').pop().replace(/\.html$/, '');
  const g = META[slug] ? slug : new URLSearchParams(location.search).get('g');
  const meta = META[g];
  const body = $('#coll-body');

  MA.decodeOnScroll(document.querySelectorAll('[data-scramble]'));
  MA.decodeOnHover(document.querySelectorAll('[data-hover-decode]'));

  if (!meta) {
    document.title = 'Not found · Mea’s Aura';
    $('#coll-title').textContent = 'Page not found';
    $('#coll-count').textContent = '';
    body.appendChild(MA.el('a', { class: 'btn', href: '/', 'data-shift': 'Mea’s Aura', text: 'Back to the shop' }));
    MA.splitIn($('#coll-title'));
    return;
  }

  document.title = meta.label + ' · Mea’s Aura';
  $('#coll-title').textContent = meta.label;
  const img = $('#coll-img');
  img.src = meta.img;
  img.style.objectPosition = meta.pos;
  MA.splitIn($('#coll-title'), { duration: 1 });
  const other = $('#coll-other-a');
  other.href = '/' + meta.other;
  other.setAttribute('data-shift', meta.otherLabel);
  other.textContent = 'See ' + meta.otherLabel.toLowerCase();

  MAD.getStore().then((store) => {
    const list = store.tees.filter((t) => t.gender === g || t.gender === 'unisex');
    $('#coll-count').textContent = list.length + (list.length === 1 ? ' tee' : ' tees') + ' available';
    if (!list.length) {
      const box = MA.el('div', { class: 'empty' }, [MA.el('p', { text: 'No ' + meta.label.toLowerCase() + ' are listed yet. New pieces are on the way.' }),
        MA.el('a', { class: 'btn ghost sm', href: '/' + meta.other, 'data-shift': meta.otherLabel, text: 'See ' + meta.otherLabel.toLowerCase() })]);
      return body.appendChild(box);
    }
    const grid = MA.el('div', { class: 'grid' });
    list.forEach((t) => grid.appendChild(MA.teeCard(t, store.settings, false)));
    body.appendChild(grid);
    MA.reveal(grid.children, { distance: 50, duration: 0.8, delay: 0.3, stagger: 0.08, start: '96%' });
    $('#coll-other').hidden = false;
    if (MA.hasGsap) ScrollTrigger.refresh();
  }).catch((err) => {
    $('#coll-count').textContent = '';
    body.appendChild(MA.el('p', { class: 'status', text: MAD.explain(err) }));
  });
})();
