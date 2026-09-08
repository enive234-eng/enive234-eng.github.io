const form = document.querySelector('#login-form');
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button'), status = form.querySelector('[role=status]');
  button.disabled = true;
  status.textContent = 'Signing in…';
  try {
    const result = await fetch('/api/auth/login', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const payload = await result.json();
    if (!result.ok) throw new Error(payload.error?.message || 'Unable to sign in. Please try again.');
    location.replace('/admin/');
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});
