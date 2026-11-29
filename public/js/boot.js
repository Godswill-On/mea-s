/* Runs first, before the page paints, so the loader and page-shift cover never flash. */
(function () {
  var d = document.documentElement;
  d.classList.add('js');
  try {
    var s = sessionStorage;
    if (s.getItem('ma-shift')) d.classList.add('is-shifting');
    else if (!s.getItem('ma-loaded')) d.classList.add('has-loader', 'is-locked');
  } catch (e) { /* storage blocked: no loader, no cover */ }
})();
