import { ref, onMounted } from 'vue'
import SmPropertyDetailPanel from '../components/SmPropertyDetailPanel.js'
import SmPropertyModal from '../components/SmPropertyModal.js'
import { tierTone, formatArea } from '../utils/smFormatters.js'

export default {
  name: 'SmObjectsView',
  components: { SmPropertyDetailPanel, SmPropertyModal },
  setup() {
    const items = ref([])
    const loading = ref(true)
    const error = ref('')
    const expanded = ref(null)
    const modalItem = ref(null)

    const toggle = (propertyName) => {
      expanded.value = expanded.value === propertyName ? null : propertyName
    }

    const openModal = (item) => {
      modalItem.value = item
    }

    const closeModal = () => {
      modalItem.value = null
    }

    onMounted(async () => {
      try {
        const res = await fetch('/api/properties', { credentials: 'same-origin' })
        if (!res.ok) throw new Error('API error')
        const data = await res.json()
        items.value = data.items || []
      } catch (err) {
        console.error(err)
        error.value = 'Objektide laadimine ebaõnnestus'
      } finally {
        loading.value = false
      }
    })

    return {
      items,
      loading,
      error,
      expanded,
      modalItem,
      toggle,
      openModal,
      closeModal,
      tierTone,
      formatArea
    }
  },
  template: `
    <div>
      <header class="sc-header">
        <div>
          <h1 class="sc-header__title">Objektid</h1>
          <p class="sc-header__subtitle">Kinnistud koos hoonete ja rajatistega</p>
        </div>
        <a href="#" class="sc-btn sc-btn--primary sc-btn--disabled" @click.prevent>
          <i class="fa fa-plus"></i>
          Lisa objekt
        </a>
      </header>

      <p v-if="loading" class="sc-muted">Laen objekte...</p>
      <p v-else-if="error" class="sc-error">{{ error }}</p>

      <div v-else class="sc-objects-list">
        <article
          v-for="item in items"
          :key="item.propertyName"
          class="sc-object-card"
          :class="{ 'sc-object-card--expanded': expanded === item.propertyName }"
        >
          <button type="button" class="sc-object-card__header" @click="toggle(item.propertyName)">
            <div class="sc-object-card__summary">
              <div>
                <h2 class="sc-object-card__title">{{ item.propertyName }}</h2>
                <p class="sc-object-card__address">{{ item.land?.address }}</p>
              </div>
              <span class="sc-tier" :class="'sc-tier--' + tierTone(item.tier)">{{ item.tier }}</span>
            </div>
            <div class="sc-object-card__meta">
              <span><i class="fa fa-map-marker"></i> {{ item.land?.county }}</span>
              <span><i class="fa fa-building-o"></i> {{ item.buildingCount }} hoonet</span>
              <span><i class="fa fa-cubes"></i> {{ item.structureCount }} rajatist</span>
              <span><i class="fa fa-arrows-alt"></i> {{ formatArea(item.land?.immovableSize) }}</span>
              <i class="fa sc-object-card__chevron" :class="expanded === item.propertyName ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
            </div>
          </button>

          <div v-if="expanded === item.propertyName" class="sc-object-card__body">
            <div class="sc-object-card__actions">
              <button type="button" class="sc-btn sc-btn--ghost" @click="openModal(item)">
                <i class="fa fa-expand"></i>
                Ava modaalaknas
              </button>
            </div>
            <SmPropertyDetailPanel :item="item" />
          </div>
        </article>
      </div>

      <SmPropertyModal
        :show="!!modalItem"
        :item="modalItem"
        @close="closeModal"
      />
    </div>
  `
}
