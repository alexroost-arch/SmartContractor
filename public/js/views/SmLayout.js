import SmSidebar from '../components/SmSidebar.js'

export default {
  name: 'SmLayout',
  components: { SmSidebar },
  template: `
    <div class="sc-dashboard">
      <SmSidebar />
      <main class="sc-main">
        <router-view />
      </main>
    </div>
  `
}
