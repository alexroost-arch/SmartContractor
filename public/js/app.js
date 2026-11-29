import { createApp, reactive, computed } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './components/App.js'
import routes from './router.js'

const router = createRouter({ history: createWebHistory(), routes })

// Router logging removed for production

// Global navigation guard: check auth via server-side session
router.beforeEach(async (to, from, next) => {
  if (to.meta.requiresAuth) {
    try {
      const res = await fetch('/api/me', { credentials: 'same-origin' })
      if (!res.ok) {
        throw new Error('Not authenticated')
      }
      const user = await res.json()

      if (to.name && user.role !== 'admin' && Array.isArray(user.permissions)) {
        const allowed = user.permissions.map(p => p.includes('.') ? p.split('.')[0] : p)
        if (!allowed.includes(to.name)) {
          if (allowed.length > 0) {
            return next({ name: allowed[0] })
          }
          showToast('Teil puuduvad õigused mis tahes vaatele. Palun pöörduge administraatori poole.', 'error')
          return next(false)
        }
      }
      next()
    } catch (err) {
      next({ name: 'login' })
    }
  } else {
    // Skip /api/me check for login page
    next()
  }
})
import { loadingState } from './components/LoadingStore.js'
import { showToast } from './components/ToastService.js'

// Global fetch wrapper to track loading count and add CSRF token
let csrfToken = null;
const origFetch = window.fetch;

// Fetch CSRF token after login
async function fetchCSRFToken() {
  try {
    const response = await origFetch('/api/me', { credentials: 'same-origin' });
    if (response.ok) {
      // User is authenticated, try to get CSRF token from headers
      csrfToken = response.headers.get('X-CSRF-Token') || null;
      if (csrfToken) {
        console.log('CSRF token loaded from /api/me:', csrfToken.substring(0, 20) + '...');
      }
    }
  } catch (error) {
    console.log('CSRF token will be available after login');
  }
}
window.fetch = async (...args) => {
  loadingState.count++

  const ensureCsrfHeaders = () => {
    if (!(args[1] && typeof args[1] === 'object')) return
    if (!csrfToken) return
    if (args[1].method && args[1].method === 'GET') return
    args[1].headers = {
      ...args[1].headers,
      'X-CSRF-Token': csrfToken
    }
  }

  ensureCsrfHeaders()

  try {
    let response = await origFetch(...args)
    const fresh = response.headers.get('X-CSRF-Token')
    if (fresh) csrfToken = fresh

    // One retry if CSRF failed (e.g. after server restart)
    if (
      response.status === 403 &&
      args[1] &&
      typeof args[1] === 'object' &&
      args[1].method &&
      args[1].method !== 'GET'
    ) {
      try {
        const clone = response.clone()
        const body = await clone.json()
        if (body?.error?.code === 'CSRF_FAILED') {
          await fetchCSRFToken()
          ensureCsrfHeaders()
          response = await origFetch(...args)
          const retryFresh = response.headers.get('X-CSRF-Token')
          if (retryFresh) csrfToken = retryFresh
        }
      } catch (_) {
        // keep original response
      }
    }

    return response
  } finally {
    loadingState.count--
  }
}

const app = createApp(App).use(router);

// Fetch CSRF token after Vue app is initialized but before mounting
fetchCSRFToken().then(() => {
  app.mount('#app');
});