export default {
  name: 'ActivateView',
  template: `
    <div>
      <div id="toast-container"></div>
      <div class="container login-container">
        <h1>Set Your Password</h1>
        <form id="activate-form">
          <div class="form-group">
            <label for="password">Password</label>
            <input id="password" name="password" type="password" required class="form-control" />
          </div>
          <div class="form-group form-actions text-end">
            <button type="submit" class="submit-btn btn btn-primary">Set Password</button>
          </div>
        </form>
      </div>
    </div>
  `,
  mounted() {
    const form = document.getElementById('activate-form');
    const toastContainer = document.getElementById('toast-container');
    // password strength indicator
    const passwordInput = document.getElementById('password');
    const submitBtn = form.querySelector('button[type="submit"]');
    const errEl = document.createElement('div');
    errEl.classList.add('text-danger', 'small');
    passwordInput.insertAdjacentElement('afterend', errEl);
    const validatePassword = pwd => {
      const errors = [];
      if (pwd.length < 8) errors.push('Password must be at least 8 characters');
      if (!/[A-Z]/.test(pwd)) errors.push('Password must contain an uppercase letter');
      if (!/[a-z]/.test(pwd)) errors.push('Password must contain a lowercase letter');
      if (!/[0-9]/.test(pwd)) errors.push('Password must contain a digit');
      if (!/[!@#$%^&*(),.?":{}|<>]/.test(pwd)) errors.push('Password must contain a special character');
      return errors;
    };
    passwordInput.addEventListener('input', () => {
      const errs = validatePassword(passwordInput.value);
      errEl.innerHTML = '';
      if (errs.length) {
        errs.forEach(msg => {
          const p = document.createElement('div'); p.textContent = msg;
          errEl.appendChild(p);
        });
        submitBtn.disabled = true;
      } else {
        submitBtn.disabled = false;
      }
    });
    function showToast(msg, type = 'info', duration = 3000) {
      const t = document.createElement('div');
      t.classList.add('toast', type);
      t.textContent = msg;
      toastContainer.appendChild(t);
      setTimeout(() => t.remove(), type === 'error' ? 10000 : duration);
    }
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    if (!token) {
      showToast('Missing activation token', 'error');
      return;
    }
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const password = document.getElementById('password').value;
      // guard password strength
      const pwdErrs = validatePassword(password);
      if (pwdErrs.length) {
        pwdErrs.forEach(msg => showToast(msg, 'error'));
        return;
      }
      try {
        const res = await fetch('/api/invitations/activate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, password }),
        });
        if (res.ok) {
          window.location.href = '/';
        } else {
          const data = await res.json();
          showToast(data.message || 'Activation failed', 'error');
        }
      } catch (err) {
        console.error('Activation error', err);
        showToast('Network error', 'error');
      }
    });
  }
};