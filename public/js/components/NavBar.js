import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'

export default {
  name: 'NavBar',
  setup() {
    const menus = ref([])
    const user = ref({ name: '' })
    const router = useRouter()

    onMounted(async () => {
      try {
        const [resMenus, resMe] = await Promise.all([
          fetch('/api/menus'),
          fetch('/api/me')
        ])
        if (resMenus.ok) menus.value = await resMenus.json()
        if (resMe.ok) user.value = await resMe.json()
      } catch {
        // ignore
      }
    })
    const logout = () => {
      console.log('[NavBar] performing full-page logout')
      window.location.href = '/logout'
    }
    const clickNavItem = async (item) => {
      await fetch('/api/dashboard/widget/smart_menu/popularity', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageKey: item.key })
      })
      router.push(item.route)
    }

    return { menus, user, logout, clickNavItem }
  },
  template: `
    <nav class="navbar navbar-expand-lg navbar-light bg-light mb-4">
      <div class="container-fluid">
        <router-link class="navbar-brand" to="/">Project Base</router-link>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarNav">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="navbarNav">
          <ul class="navbar-nav me-auto">
            <li class="nav-item">
              <router-link class="nav-link" to="/">Dashboard</router-link>
            </li>
            <li class="nav-item dropdown" v-for="menu in menus" :key="menu.label">
              <a class="nav-link dropdown-toggle" href="#" role="button" data-bs-toggle="dropdown">
                {{ menu.label }}
              </a>
              <ul class="dropdown-menu">
                <li v-for="item in menu.items" :key="item.key">
                  <a class="dropdown-item" href="#" @click.prevent="clickNavItem(item)">{{ item.name }}</a>
                </li>
              </ul>
            </li>
          </ul>
          <ul class="navbar-nav ms-auto">
            <li class="nav-item dropdown">
              <a class="nav-link dropdown-toggle" href="#" role="button" data-bs-toggle="dropdown">
                {{ user.user ? (user.user.name || user.user.email) : 'Account' }}
              </a>
              <ul class="dropdown-menu dropdown-menu-end">
                <li><router-link class="dropdown-item" to="/profile">Profile</router-link></li>
                <li><router-link class="dropdown-item" to="/settings/my">Settings</router-link></li>
                <li><hr class="dropdown-divider"></li>
                <li><a class="dropdown-item" href="#" @click="logout">Logout</a></li>
              </ul>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  `
}