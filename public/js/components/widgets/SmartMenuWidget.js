import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'

export default {
  name: 'SmartMenuWidget',
  setup() {
    const items = ref([])
    const router = useRouter()
    onMounted(async () => {
      try {
        const res = await fetch('/api/dashboard/widget/smart_menu', { credentials: 'same-origin' })
        if (res.ok) {
          const json = await res.json()
          const list = Array.isArray(json.data?.items) ? json.data.items : []
          items.value = list.slice(0, 5)
        }
      } catch {
        // ignore fetch errors
      }
    })
    const clickItem = async (item) => {
      // record popularity, then navigate
      await fetch(`/api/dashboard/widget/smart_menu/popularity`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageKey: item.key })
      })
      router.push({ name: item.key })
    }
    return { items, clickItem }
  },
  template: `
    <div class="card mb-4 h-100 d-flex flex-column">
      <div class="card-header">Quick Menu</div>
      <ul class="list-group list-group-flush flex-grow-1 overflow-auto">
        <li v-for="item in items" :key="item.key"
            class="list-group-item list-group-item-action"
            style="cursor: pointer;"
            @click="clickItem(item)">
          <span v-if="item.menu">{{ item.menu }} -> </span>{{ item.name }}
        </li>
      </ul>
    </div>
  `
}