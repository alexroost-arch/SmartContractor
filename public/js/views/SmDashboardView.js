import { ref, onMounted, computed } from 'vue'
import SmPropertyModal from '../components/SmPropertyModal.js'
import { tierTone, formatArea } from '../utils/smFormatters.js'

export default {
  name: 'SmDashboardView',
  components: { SmPropertyModal },
  setup() {
    const properties = ref([])
    const loading = ref(true)
    const loadError = ref('')
    const modalItem = ref(null)

    const kpis = computed(() => [
      { label: 'Objekte', value: properties.value.length, icon: 'fa-building', tone: 'teal' },
      { label: 'Aktiivseid lepinguid', value: 2, icon: 'fa-file-text-o', tone: 'purple' },
      { label: 'Eelseisvaid hooldusi', value: 3, icon: 'fa-wrench', tone: 'orange' },
      { label: 'Aeguvasid lepinguid', value: 1, icon: 'fa-exclamation-triangle', tone: 'red' }
    ])

    const expiringContracts = [
      {
        property: 'Ranna pst 12',
        provider: 'Pärnu Hooldus OÜ',
        remaining: '1 kuud',
        date: '31.08.2026'
      }
    ]

    const upcomingMaintenance = [
      { title: 'Fassaadi ülevaatus', property: 'Päevalille 19', date: '01.09.2025', status: 'Töös', statusTone: 'active' },
      { title: 'Tõstepump', property: 'Kastani 7', date: '10.09.2025', status: 'Planeeritud', statusTone: 'planned' },
      { title: 'ATS paneel', property: 'Päevalille 19', date: '05.10.2025', status: 'Planeeritud', statusTone: 'planned' }
    ]

    const propertyCards = computed(() =>
      properties.value.map((p) => {
        const mainBuilding = p.buildings.reduce(
          (best, b) => ((b.floors || 0) > (best?.floors || 0) ? b : best),
          p.buildings[0]
        )

        return {
          item: p,
          name: p.propertyName,
          address: p.land?.address || '',
          tier: p.tier,
          tierTone: tierTone(p.tier),
          floors: mainBuilding?.floors ?? '–',
          buildings: p.buildingCount,
          structures: p.structureCount,
          area: p.land?.immovableSize ?? null
        }
      })
    )

    const noop = (event) => event.preventDefault()

    const openProperty = (item) => {
      modalItem.value = item
    }

    const closeModal = () => {
      modalItem.value = null
    }

    onMounted(async () => {
      try {
        const res = await fetch('/api/properties', { credentials: 'same-origin' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        properties.value = data.items || []
      } catch (error) {
        console.error('Failed to load properties for dashboard', error)
        loadError.value = 'Objektide laadimine ebaõnnestus'
      } finally {
        loading.value = false
      }
    })

    return {
      kpis,
      expiringContracts,
      upcomingMaintenance,
      propertyCards,
      loading,
      loadError,
      modalItem,
      noop,
      openProperty,
      closeModal,
      formatArea
    }
  },
  template: `
    <div>
      <header class="sc-header">
        <div>
          <h1 class="sc-header__title">Töölaud</h1>
          <p class="sc-header__subtitle">Teie kinnisvaraportfelli ülevaade</p>
        </div>
        <a href="#" class="sc-btn sc-btn--primary" @click="noop">
          <i class="fa fa-plus"></i>
          Uus hanke (RFT)
        </a>
      </header>

      <section class="sc-kpi-grid">
        <article
          v-for="kpi in kpis"
          :key="kpi.label"
          class="sc-kpi-card"
        >
          <div class="sc-kpi-card__icon" :class="'sc-kpi-card__icon--' + kpi.tone">
            <i class="fa" :class="kpi.icon"></i>
          </div>
          <div>
            <div class="sc-kpi-card__value">{{ kpi.value }}</div>
            <div class="sc-kpi-card__label">{{ kpi.label }}</div>
          </div>
        </article>
      </section>

      <section class="sc-widgets">
        <article class="sc-panel">
          <header class="sc-panel__header">
            <h2 class="sc-panel__title">Aeguvasid lepinguid</h2>
            <i class="fa fa-exclamation-triangle sc-panel__corner sc-panel__corner--warning"></i>
          </header>
          <div class="sc-panel__body">
            <div
              v-for="item in expiringContracts"
              :key="item.property"
              class="sc-list-item"
            >
              <div>
                <div class="sc-list-item__title">{{ item.property }}</div>
                <div class="sc-list-item__meta">{{ item.provider }}</div>
              </div>
              <div class="sc-list-item__aside">
                <span class="sc-badge sc-badge--danger">{{ item.remaining }}</span>
                <span class="sc-list-item__date">{{ item.date }}</span>
              </div>
            </div>
          </div>
        </article>

        <article class="sc-panel">
          <header class="sc-panel__header">
            <h2 class="sc-panel__title">Eelseisvad hooldustööd</h2>
            <i class="fa fa-calendar sc-panel__corner"></i>
          </header>
          <div class="sc-panel__body">
            <div
              v-for="item in upcomingMaintenance"
              :key="item.title + item.date"
              class="sc-list-item sc-list-item--stacked"
            >
              <div>
                <div class="sc-list-item__title">{{ item.title }}</div>
                <div class="sc-list-item__meta">{{ item.property }}</div>
              </div>
              <div class="sc-list-item__aside sc-list-item__aside--row">
                <span class="sc-list-item__date">{{ item.date }}</span>
                <span
                  class="sc-badge"
                  :class="item.statusTone === 'active' ? 'sc-badge--active' : 'sc-badge--planned'"
                >{{ item.status }}</span>
              </div>
            </div>
          </div>
        </article>
      </section>

      <section class="sc-properties">
        <header class="sc-properties__header">
          <h2 class="sc-properties__title">Minu objektid</h2>
          <router-link to="/sm/objects" class="sc-link">Kõik objektid →</router-link>
        </header>

        <p v-if="loading" class="sc-muted">Laen objekte...</p>
        <p v-else-if="loadError" class="sc-error">{{ loadError }}</p>
        <p v-else-if="!propertyCards.length" class="sc-muted">Objekte pole veel lisatud.</p>

        <div v-else class="sc-properties__grid">
          <button
            v-for="property in propertyCards"
            :key="property.name"
            type="button"
            class="sc-property-card sc-property-card--link"
            @click="openProperty(property.item)"
          >
            <div class="sc-property-card__top">
              <div>
                <h3 class="sc-property-card__name">{{ property.name }}</h3>
                <p class="sc-property-card__address">{{ property.address }}</p>
              </div>
              <span class="sc-tier" :class="'sc-tier--' + property.tierTone">{{ property.tier }}</span>
            </div>
            <div class="sc-property-card__stats">
              <span><i class="fa fa-building-o"></i> {{ property.floors }} korrust</span>
              <span><i class="fa fa-home"></i> {{ property.buildings }} hoonet, {{ property.structures }} rajatist</span>
              <span><i class="fa fa-arrows-alt"></i> {{ formatArea(property.area) }}</span>
            </div>
          </button>
        </div>
      </section>

      <SmPropertyModal
        :show="!!modalItem"
        :item="modalItem"
        @close="closeModal"
      />
    </div>
  `
}
