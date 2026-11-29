import { ref, onMounted } from 'vue'
import SmContractDetailPanel from '../components/SmContractDetailPanel.js'
import { formatDate, contractStatusTone, formatMoney } from '../utils/smFormatters.js'

export default {
  name: 'SmContractsView',
  components: { SmContractDetailPanel },
  setup() {
    const items = ref([])
    const loading = ref(true)
    const error = ref('')
    const expanded = ref(null)
    const details = ref({})
    const detailLoading = ref(null)

    const loadList = async () => {
      const res = await fetch('/api/contracts', { credentials: 'same-origin' })
      if (!res.ok) throw new Error('API error')
      const data = await res.json()
      items.value = data.items || []
    }

    const loadDetail = async (contractId) => {
      if (details.value[contractId]) return
      detailLoading.value = contractId
      try {
        const res = await fetch(`/api/contracts/${contractId}`, { credentials: 'same-origin' })
        if (!res.ok) throw new Error('API error')
        details.value[contractId] = await res.json()
      } catch (err) {
        console.error(err)
        details.value[contractId] = { error: 'Detaili laadimine ebaõnnestus' }
      } finally {
        detailLoading.value = null
      }
    }

    const toggle = async (contractId) => {
      if (expanded.value === contractId) {
        expanded.value = null
        return
      }
      expanded.value = contractId
      await loadDetail(contractId)
    }

    onMounted(async () => {
      try {
        await loadList()
      } catch (err) {
        console.error(err)
        error.value = 'Lepingute laadimine ebaõnnestus'
      } finally {
        loading.value = false
      }
    })

    return {
      items,
      loading,
      error,
      expanded,
      details,
      detailLoading,
      toggle,
      formatDate,
      contractStatusTone,
      formatMoney
    }
  },
  template: `
    <div>
      <header class="sc-header">
        <div>
          <h1 class="sc-header__title">Lepingud</h1>
          <p class="sc-header__subtitle">Tehnohoolduslepingud ja seotud teenused</p>
        </div>
        <a href="#" class="sc-btn sc-btn--primary sc-btn--disabled" @click.prevent>
          <i class="fa fa-plus"></i>
          Lisa leping
        </a>
      </header>

      <p v-if="loading" class="sc-muted">Laen lepinguid...</p>
      <p v-else-if="error" class="sc-error">{{ error }}</p>
      <p v-else-if="!items.length" class="sc-muted">Lepinguid pole registreeritud.</p>

      <div v-else class="sc-objects-list">
        <article
          v-for="item in items"
          :key="item.id"
          class="sc-object-card"
          :class="{ 'sc-object-card--expanded': expanded === item.id }"
        >
          <button type="button" class="sc-object-card__header" @click="toggle(item.id)">
            <div class="sc-object-card__summary">
              <div>
                <div class="sc-object-card__title">{{ item.contractNumber }}</div>
                <div class="sc-object-card__address">
                  {{ item.properties?.join(', ') || 'Objekt määramata' }}
                </div>
              </div>
              <div class="sc-object-card__meta">
                <span class="sc-badge" :class="'sc-badge--' + contractStatusTone(item.status)">{{ item.status }}</span>
                <span><i class="fa fa-user"></i> {{ item.provider?.name }}</span>
                <span><i class="fa fa-calendar"></i> {{ formatDate(item.startDate) }} – {{ formatDate(item.endDate) }}</span>
                <span><i class="fa fa-list"></i> {{ item.serviceCount }} teenust</span>
                <span v-if="item.totalCost != null"><i class="fa fa-eur"></i> {{ formatMoney(item.totalCost) }}</span>
              </div>
            </div>
            <i class="fa sc-object-card__chevron" :class="expanded === item.id ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
          </button>

          <div v-if="expanded === item.id" class="sc-object-card__body">
            <p v-if="detailLoading === item.id" class="sc-muted">Laen lepingu detaile...</p>
            <p v-else-if="details[item.id]?.error" class="sc-error">{{ details[item.id].error }}</p>
            <SmContractDetailPanel v-else-if="details[item.id]" :item="details[item.id]" />
          </div>
        </article>
      </div>
    </div>
  `
}
