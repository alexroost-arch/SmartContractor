import NavBar from './NavBar.js'
import ToastContainer from './ToastContainer.js'
// import Loader from './Loader.js'
// import { isLoading } from './LoadingStore.js'

export default {
  name: 'App',
  components: { NavBar, ToastContainer },
  setup() {
    return {}
  },
  template: `
    <div :class="{ 'sc-shell': isSmLayout }">
      <NavBar v-if="$route.meta.requiresAuth && $route.meta.layout !== 'sm'"/>
      <ToastContainer/>
      <div :class="isSmLayout ? '' : 'container-fluid'">
        <router-view/>
      </div>
    </div>
  `,
  computed: {
    isSmLayout() {
      return this.$route.meta.layout === 'sm'
    }
  }
}