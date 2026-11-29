import { useRoute } from 'vue-router'

export default {
  name: 'SmSidebar',
  setup() {
    const route = useRoute()

    const navItems = [
      { key: 'dashboard', label: 'Töölaud', icon: 'fa-th-large', to: '/sm' },
      { key: 'objects', label: 'Objektid', icon: 'fa-building', to: '/sm/objects' },
      { key: 'tenders', label: 'Hanked', icon: 'fa-briefcase', to: '/sm/tenders' },
      { key: 'contracts', label: 'Lepingud', icon: 'fa-file-text-o', to: '/sm/contracts' },
      { key: 'offers', label: 'Pakkumised', icon: 'fa-envelope-o', to: null },
      { key: 'maintenance', label: 'Hoolduskava', icon: 'fa-calendar', to: null },
      { key: 'handovers', label: 'Üleandmised', icon: 'fa-exchange', to: null },
      { key: 'standard-systems', label: 'Standardsüsteemid', icon: 'fa-sitemap', to: '/sm/standard-systems' },
      { key: 'standard-activities', label: 'Standardtegevused', icon: 'fa-list-alt', to: '/sm/standard-activities' },
      { key: 'standard-links', label: 'Standardseosed', icon: 'fa-link', to: '/sm/standard-links' },
      { key: 'provider', label: 'Pakkuja vaade', icon: 'fa-eye', to: null }
    ]

    const isActive = (item) => {
      if (item.key === 'dashboard') {
        return route.path === '/sm' || route.name === 'sm'
      }
      if (item.key === 'objects') {
        return route.path.startsWith('/sm/objects')
      }
      if (item.key === 'tenders') {
        return route.path.startsWith('/sm/tenders')
      }
      if (item.key === 'contracts') {
        return route.path.startsWith('/sm/contracts')
      }
      if (item.key === 'standard-systems') {
        return route.path.startsWith('/sm/standard-systems') || route.path.startsWith('/sm/evs')
      }
      if (item.key === 'standard-activities') {
        return route.path.startsWith('/sm/standard-activities')
      }
      if (item.key === 'standard-links') {
        return route.path.startsWith('/sm/standard-links')
      }
      return false
    }

    const logout = () => { window.location.href = '/logout' }
    const noop = (event) => event.preventDefault()

    return { navItems, isActive, logout, noop }
  },
  template: `
    <aside class="sc-sidebar">
      <div class="sc-sidebar__brand">
        <div class="sc-sidebar__logo">
          <i class="fa fa-building"></i>
        </div>
        <div>
          <div class="sc-sidebar__title">Adorney</div>
          <div class="sc-sidebar__subtitle">Kinnisvara korrashoiu platvorm</div>
        </div>
      </div>

      <nav class="sc-sidebar__nav">
        <template v-for="item in navItems" :key="item.key">
          <router-link
            v-if="item.to"
            :to="item.to"
            class="sc-sidebar__link"
            :class="{ 'sc-sidebar__link--active': isActive(item) }"
          >
            <i class="fa" :class="item.icon"></i>
            <span>{{ item.label }}</span>
          </router-link>
          <a
            v-else
            href="#"
            class="sc-sidebar__link"
            @click="noop"
          >
            <i class="fa" :class="item.icon"></i>
            <span>{{ item.label }}</span>
          </a>
        </template>
      </nav>

      <a href="#" class="sc-sidebar__logout" @click.prevent="logout">
        <i class="fa fa-sign-out"></i>
        <span>Logi välja</span>
      </a>
    </aside>
  `
}
