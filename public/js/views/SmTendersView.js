import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { formatDate } from '../utils/smFormatters.js'

const TABS = [
  { key: 'drafts', label: 'Draftid', status: 'draft' },
  { key: 'active', label: 'Käimasolevad hanked', status: 'active' },
  { key: 'closed', label: 'Lõppenud hanked', status: 'closed' }
]

function buildTenderTree(flatItems) {
  const systems = new Map()

  for (const item of flatItems) {
    const systemKey = String(item.systemId ?? item.evsCode)
    if (!systems.has(systemKey)) {
      systems.set(systemKey, {
        key: `sys-${systemKey}`,
        evsCode: item.evsCode,
        systemCategory: item.systemCategory,
        subsystems: new Map()
      })
    }
    const system = systems.get(systemKey)

    const subtypeKey = item.subtypeId != null
      ? `id-${item.subtypeId}`
      : (item.subtypeName ? `name-${item.subtypeName}` : 'none')
    if (!system.subsystems.has(subtypeKey)) {
      system.subsystems.set(subtypeKey, {
        key: `sub-${systemKey}-${subtypeKey}`,
        subtypeName: item.subtypeName || '—',
        devices: new Map()
      })
    }
    const subsystem = system.subsystems.get(subtypeKey)

    const deviceKey = String(item.typeId ?? item.deviceType)
    if (!subsystem.devices.has(deviceKey)) {
      subsystem.devices.set(deviceKey, {
        key: `dev-${deviceKey}`,
        deviceType: item.deviceType,
        activities: []
      })
    }
    subsystem.devices.get(deviceKey).activities.push({
      key: `act-${item.id || item.maintenanceFrequencyId}`,
      activityDescription: item.activityDescription,
      frequencyName: item.frequencyName
    })
  }

  return Array.from(systems.values()).map((system) => ({
    ...system,
    subsystems: Array.from(system.subsystems.values()).map((sub) => ({
      ...sub,
      devices: Array.from(sub.devices.values())
    }))
  }))
}

export default {
  name: 'SmTendersView',
  setup() {
    const route = useRoute()
    const router = useRouter()
    const activeTab = ref('drafts')
    const items = ref([])
    const loading = ref(true)
    const error = ref('')
    const deletingId = ref(null)
    const actionError = ref('')
    const expandedId = ref(null)
    const details = ref({})
    const detailLoading = ref(null)
    const detailError = ref({})

    const currentItems = computed(() => {
      const tab = TABS.find((t) => t.key === activeTab.value)
      if (!tab) return []
      return items.value.filter((item) => item.status === tab.status)
    })

    const tabCount = (key) => {
      const tab = TABS.find((t) => t.key === key)
      if (!tab) return 0
      return items.value.filter((item) => item.status === tab.status).length
    }

    const setTab = (key) => {
      activeTab.value = key
      expandedId.value = null
      if (route.query.tab !== key) {
        router.replace({ query: { ...route.query, tab: key } })
      }
    }

    const loadTenders = async () => {
      loading.value = true
      error.value = ''
      try {
        const res = await fetch('/api/tenders', { credentials: 'same-origin' })
        if (!res.ok) throw new Error('API error')
        const data = await res.json()
        items.value = data.items || []
      } catch (err) {
        console.error(err)
        error.value = 'Hangete laadimine ebaõnnestus'
        items.value = []
      } finally {
        loading.value = false
      }
    }

    const loadDetail = async (tenderId) => {
      if (details.value[tenderId]) return
      detailLoading.value = tenderId
      detailError.value = { ...detailError.value, [tenderId]: '' }
      try {
        const res = await fetch(`/api/tenders/${tenderId}`, { credentials: 'same-origin' })
        if (!res.ok) throw new Error('API error')
        const data = await res.json()
        details.value = {
          ...details.value,
          [tenderId]: {
            ...data,
            tree: buildTenderTree(data.items || [])
          }
        }
      } catch (err) {
        console.error(err)
        detailError.value = {
          ...detailError.value,
          [tenderId]: 'Hanke detailide laadimine ebaõnnestus'
        }
      } finally {
        detailLoading.value = null
      }
    }

    const toggle = async (item) => {
      if (expandedId.value === item.id) {
        expandedId.value = null
        return
      }
      expandedId.value = item.id
      await loadDetail(item.id)
    }

    const deleteDraft = async (item, event) => {
      event?.stopPropagation?.()
      if (!item?.id || item.status !== 'draft') return
      if (!window.confirm(`Kustuta draft „${item.title}”?`)) return

      actionError.value = ''
      deletingId.value = item.id
      try {
        const res = await fetch(`/api/tenders/${item.id}`, {
          method: 'DELETE',
          credentials: 'same-origin'
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(data?.error?.message || data?.message || 'Kustutamine ebaõnnestus')
        }
        items.value = items.value.filter((row) => row.id !== item.id)
        if (expandedId.value === item.id) expandedId.value = null
        const nextDetails = { ...details.value }
        delete nextDetails[item.id]
        details.value = nextDetails
      } catch (err) {
        console.error(err)
        actionError.value = err.message || 'Kustutamine ebaõnnestus'
      } finally {
        deletingId.value = null
      }
    }

    watch(
      () => route.query.tab,
      (tab) => {
        if (typeof tab === 'string' && TABS.some((t) => t.key === tab)) {
          activeTab.value = tab
        }
      },
      { immediate: true }
    )

    onMounted(async () => {
      const tab = route.query.tab
      if (typeof tab === 'string' && TABS.some((t) => t.key === tab)) {
        activeTab.value = tab
      } else if (!route.query.tab) {
        router.replace({ query: { ...route.query, tab: activeTab.value } })
      }
      await loadTenders()
    })

    return {
      tabs: TABS,
      activeTab,
      currentItems,
      tabCount,
      setTab,
      loading,
      error,
      actionError,
      deletingId,
      deleteDraft,
      expandedId,
      details,
      detailLoading,
      detailError,
      toggle,
      formatDate
    }
  },
  template: `
    <div>
      <header class="sc-header">
        <div>
          <h1 class="sc-header__title">Hanked</h1>
          <p class="sc-header__subtitle">Halduri hanked: mustandid, käimasolevad ja lõppenud</p>
        </div>
        <router-link to="/sm/tenders/planner" class="sc-btn sc-btn--primary">
          <i class="fa fa-plus"></i>
          Hanke planeerija
        </router-link>
      </header>

      <div class="sc-tabs" role="tablist">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          role="tab"
          class="sc-tabs__btn"
          :class="{ 'sc-tabs__btn--active': activeTab === tab.key }"
          :aria-selected="activeTab === tab.key"
          @click="setTab(tab.key)"
        >
          {{ tab.label }}
          <span class="sc-tabs__count">{{ tabCount(tab.key) }}</span>
        </button>
      </div>

      <p v-if="actionError" class="sc-error">{{ actionError }}</p>

      <div class="sc-tab-panel">
        <p v-if="loading" class="sc-muted">Laen hankeid...</p>
        <p v-else-if="error" class="sc-error">{{ error }}</p>
        <p v-else-if="!currentItems.length" class="sc-muted">
          <template v-if="activeTab === 'drafts'">Draftide nimekiri on tühi.</template>
          <template v-else-if="activeTab === 'active'">Käimasolevaid hankeid pole.</template>
          <template v-else>Lõppenud hankeid pole.</template>
        </p>

        <div v-else class="sc-objects-list">
          <article
            v-for="item in currentItems"
            :key="item.id"
            class="sc-object-card"
            :class="{ 'sc-object-card--expanded': expandedId === item.id }"
          >
            <div class="sc-object-card__header sc-object-card__header--row">
              <button type="button" class="sc-object-card__toggle" @click="toggle(item)">
                <div class="sc-object-card__summary">
                  <div>
                    <div class="sc-object-card__title">{{ item.title }}</div>
                    <div class="sc-object-card__address">{{ item.propertyName || 'Objekt määramata' }}</div>
                  </div>
                  <div class="sc-object-card__meta">
                    <span><i class="fa fa-list"></i> {{ item.itemCount }} tegevust</span>
                    <span><i class="fa fa-calendar"></i> {{ formatDate(item.createdAt) }}</span>
                  </div>
                </div>
                <i class="fa sc-object-card__chevron" :class="expandedId === item.id ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
              </button>
              <button
                v-if="item.status === 'draft'"
                type="button"
                class="sc-btn sc-btn--danger-outline sc-object-card__delete"
                :disabled="deletingId === item.id"
                @click="deleteDraft(item)"
              >
                <i class="fa fa-trash"></i>
                {{ deletingId === item.id ? 'Kustutan…' : 'Kustuta draft' }}
              </button>
            </div>

            <div v-if="expandedId === item.id" class="sc-object-card__body">
              <p v-if="detailLoading === item.id" class="sc-muted">Laen hanke sisu...</p>
              <p v-else-if="detailError[item.id]" class="sc-error">{{ detailError[item.id] }}</p>
              <div v-else-if="details[item.id]" class="sc-tender-tree">
                <p v-if="!details[item.id].tree.length" class="sc-muted">Tegevusi pole.</p>
                <template v-for="sys in details[item.id].tree" :key="sys.key">
                  <div class="sc-tender-tree__system">
                    <div class="sc-tender-tree__heading">
                      <span class="sc-mono">EVS {{ sys.evsCode }}</span>
                      <strong>{{ sys.systemCategory }}</strong>
                    </div>

                    <div
                      v-for="sub in sys.subsystems"
                      :key="sub.key"
                      class="sc-tender-tree__subsystem"
                    >
                      <div class="sc-tender-tree__subheading">
                        <span class="sc-tree-label">Alamsüsteem</span>
                        <strong>{{ sub.subtypeName }}</strong>
                      </div>

                      <div
                        v-for="dev in sub.devices"
                        :key="dev.key"
                        class="sc-tender-tree__device"
                      >
                        <div class="sc-tender-tree__device-title">
                          <span class="sc-tree-label">Seade</span>
                          <strong>{{ dev.deviceType }}</strong>
                        </div>
                        <ul class="sc-tender-tree__activities">
                          <li v-for="act in dev.activities" :key="act.key">
                            <span>{{ act.activityDescription }}</span>
                            <span class="sc-tender-tree__freq">{{ act.frequencyName }}</span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </template>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  `
}
