// Read and erase the fragment before waiting for any API-backed imports.
let token = '';
if (document.body.dataset.page === 'recovery-reset') {
  token = new URLSearchParams(location.hash.slice(1)).get('token') || '';
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}

const [{ requestApi }, { finishPageLoading }, { initPasswordVisibility }, { clearFieldErrors, setFieldError, withButtonBusy }] = await Promise.all([
  import('./backend.js'), import('./loading.js'), import('./password-visibility.js'), import('./ui-utils.js'), import('./app.js'),
]);

function feedback(message, error = false) {
  const target = document.getElementById('recovery-feedback');
  target.textContent = message;
  target.hidden = !message;
  target.setAttribute('role', error ? 'alert' : 'status');
  target.classList.toggle('recovery-success', !error);
}

const requestForm = document.getElementById('recovery-request-form');
if (requestForm) {
  requestForm.addEventListener('submit', async event => {
    event.preventDefault(); clearFieldErrors(requestForm); feedback('');
    const email = requestForm.elements.namedItem('email');
    const value = email.value.trim();
    if (!value || value.length > 254 || !email.validity.valid) {
      setFieldError(email, 'Enter a valid email address.'); email.focus(); return;
    }
    try {
      const result = await withButtonBusy(requestForm.querySelector('[type="submit"]'), () => requestApi('recovery-request', { email: value }), 'Requesting account recovery');
      feedback(result.message || 'Contact your administrator to continue account recovery.');
    } catch (error) { feedback(error.message, true); }
  });
  requestForm.querySelector('[type="submit"]').disabled = false;
}

const resetForm = document.getElementById('recovery-reset-form');
if (resetForm) {
  initPasswordVisibility(resetForm);
  const submit = resetForm.querySelector('[type="submit"]');
  if (!/^[a-f0-9]{64}$/.test(token)) feedback('Open the complete reset link provided by your administrator. If it has expired or was already used, request another link.', true);
  else submit.disabled = false;
  resetForm.addEventListener('submit', async event => {
    event.preventDefault(); clearFieldErrors(resetForm); feedback('');
    const password = resetForm.elements.namedItem('password');
    const confirmation = resetForm.elements.namedItem('confirmPassword');
    const bytes = new TextEncoder().encode(password.value).length;
    if (bytes < 8 || bytes > 72 || password.value.includes('\0') || !/[a-zA-Z]/.test(password.value) || !/\d/.test(password.value)) setFieldError(password, 'Use 8–72 bytes with a letter and a number.');
    if (password.value !== confirmation.value) setFieldError(confirmation, 'Enter the same new password in both fields.');
    const invalid = resetForm.querySelector('[aria-invalid="true"]');
    if (invalid) { invalid.focus(); return; }
    if (!token) return;
    try {
      const result = await withButtonBusy(submit, () => requestApi('recovery-reset', { token, password: password.value }), 'Setting your new password');
      token = ''; resetForm.reset(); resetForm.hidden = true;
      feedback(result.message || 'Your password has been reset. Sign in with your new password.');
      document.getElementById('recovery-sign-in').hidden = false;
    } catch (error) { feedback(error.message, true); }
  });
}
finishPageLoading();
