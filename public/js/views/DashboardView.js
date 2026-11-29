import { ref, onMounted } from 'vue'
import SmartMenuWidget from '../components/widgets/SmartMenuWidget.js'
// IncomingEmailsWidget removed
// ProductsOverviewWidget removed

export default {
  name: 'DashboardView',
  components: { SmartMenuWidget },
  setup() {
    const widgetTypes = ref([])
    const layout = ref([])
    const showAdd = ref(false)

    const componentMap = {
      smart_menu: SmartMenuWidget
    }

    const loadConfig = async () => {
      const [wtRes, loRes] = await Promise.all([
        fetch('/api/dashboard/widget-types', { credentials: 'same-origin' }),
        fetch('/api/dashboard/widgets',     { credentials: 'same-origin' })
      ])
      if (wtRes.ok) widgetTypes.value = await wtRes.json()
      if (loRes.ok) {
        const saved = await loRes.json()
        if (saved.length) {
          layout.value = saved.sort((a, b) => a.orderIndex - b.orderIndex)
        } else {
          layout.value = [
            { key: 'smart_menu', width: 1, orderIndex: 0, config: null }
          ]
        }
      }
    }

    const saveLayout = async () => {
      await fetch('/api/dashboard/widgets', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(layout.value)
      })
    }


    const addWidget = (key) => {
      const wmeta = widgetTypes.value.find(w => w.key === key)
      if (wmeta) {
        layout.value.push({
          key,
          width: wmeta.defaultWidth,
          orderIndex: layout.value.length,
          config: null
        })
        saveLayout()
      }
      showAdd.value = false
    }

    const remove = (key) => {
      layout.value = layout.value.filter(w => w.key !== key)
      saveLayout()
    }

    const setWidth = (key, width) => {
      const widget = layout.value.find(x => x.key === key)
      if (widget) {
        widget.width = width
        saveLayout()
      }
    }

    onMounted(loadConfig)
    return { widgetTypes, layout, componentMap, showAdd, addWidget, remove, setWidth }
  },
  template: `
    <div>
      <div id="navbar-placeholder"></div>
      <div id="toast-container"></div>
      <div class="container-fluid">
        <h1>Dashboard</h1>
        <button class="btn btn-sm btn-outline-primary mb-2" @click="showAdd = true">Widgets</button>
        <div class="dashboard-grid">
          <div v-for="item in layout" :key="item.key"
               class="dashboard-cell"
               :style="{ gridColumn: 'span ' + item.width }">
            <div class="dropdown position-absolute top-0 end-0 m-2">
              <button class="btn btn-light btn-sm dropdown-toggle" type="button" data-bs-toggle="dropdown">
                <i class="fa fa-cog"></i>
              </button>
              <ul class="dropdown-menu dropdown-menu-end">
                <li v-for="w in [1, 2, 3]" :key="w">
                  <a class="dropdown-item" href="#" @click.prevent="setWidth(item.key, w)">{{ w }}</a>
                </li>
                <li><hr class="dropdown-divider"></li>
                <li><a class="dropdown-item text-danger" href="#" @click.prevent="remove(item.key)">Remove</a></li>
              </ul>
            </div>
            <div class="h-100">
              <component :is="componentMap[item.key]" />
            </div>
          </div>
        </div>
        <!-- Manage Widgets Modal -->
        <template v-if="showAdd">
          <div class="modal fade show d-block" tabindex="-1">
            <div class="modal-dialog">
              <div class="modal-content">
                <div class="modal-header">
                  <h5 class="modal-title">Manage Widgets</h5>
                  <button type="button" class="btn-close" @click="showAdd = false"></button>
                </div>
                <div class="modal-body">
                  <ul class="list-group">
                    <li v-for="w in widgetTypes" :key="w.key"
                        class="list-group-item d-flex justify-content-between align-items-center">
                      <div>
                        <strong>{{ w.name }}</strong><br>
                        <small>{{ w.description }}</small>
                      </div>
                      <div>
                        <button v-if="!layout.find(x => x.key === w.key)"
                          class="btn btn-primary btn-sm me-2"
                          @click="addWidget(w.key)">Add</button>
                        <button v-else
                          class="btn btn-danger btn-sm"
                          @click="remove(w.key)">Remove</button>
                      </div>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-backdrop fade show"></div>
        </template>
      </div>
    </div>
  `
}