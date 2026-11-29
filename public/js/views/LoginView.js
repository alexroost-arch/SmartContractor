import { ref, onMounted } from 'vue'

export default {
  name: 'LoginView',
  template: `
    <div>
      <div id="toast-container"></div>
      <div class="container login-container">
        <h1>Login</h1>
        <form id="login-form">
          <div class="form-group">
            <label for="email">Email</label>
            <input id="email" name="email" type="email" required class="form-control" />
          </div>
          <div class="form-group">
            <label for="password">Password</label>
            <input id="password" name="password" type="password" required class="form-control" />
          </div>
          <div class="form-group form-actions">
            <button type="submit" class="submit-btn" :disabled="isLoading">
              <span v-if="isLoading" class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
              <span v-if="isLoading">Logging in...</span>
              <span v-else>Login</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  setup() {
    const isLoading = ref(false)

    function showToast(message, type='info', duration=3000) {
      const toastContainer = document.getElementById('toast-container');
      const toast = document.createElement('div');
      toast.classList.add('toast', type);
      toast.textContent = message;
      toastContainer.appendChild(toast);
      const d = type === 'error' ? 10000 : duration;
      setTimeout(() => toast.remove(), d);
    }

    const handleLogin = async (e) => {
      e.preventDefault();
      isLoading.value = true;

      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;

      try {
        const response = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });

        if (response.ok) {
          window.location.href = '/';
        } else {
          const data = await response.json();
          showToast(data.message || 'Login failed', 'error');
        }
      } catch (err) {
        showToast('Network error', 'error');
      } finally {
        isLoading.value = false;
      }
    }

    onMounted(() => {
      const form = document.getElementById('login-form');
      form.addEventListener('submit', handleLogin);
    })

    return {
      isLoading,
      handleLogin
    }
  }
}