/* Admin sign-in. Only the admin email listed in supabase/setup.sql gets through. */
(function () {
  const form = document.getElementById('form'), msg = document.getElementById('msg'), go = document.getElementById('go');
  if (!MAD.configured) msg.textContent = MAD.explain();

  MAD.getSession().then((s) => { if (s) location.replace('/admin/editor.html'); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim(), pw = document.getElementById('pw').value;
    if (!email || !pw) { msg.textContent = 'Enter your email and password.'; return; }
    go.disabled = true; go.textContent = 'Signing in…'; msg.textContent = '';
    try {
      await MAD.signIn(email, pw);
      location.replace('/admin/editor.html');
    } catch (err) {
      msg.textContent = err && err.type === 'not_admin' ? 'This account is not the admin. Sign in with the email you put in supabase/setup.sql.' : MAD.explain(err);
      go.disabled = false; go.textContent = 'Sign in';
    }
  });
})();
