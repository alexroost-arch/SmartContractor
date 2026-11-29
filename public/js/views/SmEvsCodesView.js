import { ref, onMounted } from 'vue'
import SmStandardSystemsAccordion from '../components/SmStandardSystemsAccordion.js'

export default {
  name: 'SmEvsCodesView',
  components: { SmStandardSystemsAccordion },
  setup() {
    const loading = ref(true)
    const error = ref('')
    const landSystems = ref([])
    const buildingSystems = ref([])
    const otherSystems = ref([])
    const counts = ref(null)
    const isEmpty = ref(false)

    onMounted(async () => {
      try {
        const res = await fetch('/api/standard-activities', { credentials: 'same-origin' })
        if (!res.ok) throw new Error('API error')
        const data = await res.json()
        landSystems.value = data.landSystems || []
        buildingSystems.value = data.buildingSystems || []
        otherSystems.value = data.otherSystems || []
        counts.value = data.counts || null
        isEmpty.value = !(data.counts?.systems > 0)
      } catch (err) {
        console.error(err)
        error.value = 'Standardtegevuste laadimine ebaõnnestus'
      } finally {
        loading.value = false
      }
    })

    return {
      loading,
      error,
      landSystems,
      buildingSystems,
      otherSystems,
      counts,
      isEmpty
    }
  },
  template: `
    <div>
      <header class="sc-header">
        <div>
          <h1 class="sc-header__title">Standardtegevused</h1>
          <p class="sc-header__subtitle">
            EVS 807 etalonkataloog: süsteem → allsüsteem → seade (+ tegevused)
          </p>
        </div>
      </header>

      <p v-if="loading" class="sc-muted">Laen standardtegevusi...</p>
      <p v-else-if="error" class="sc-error">{{ error }}</p>

      <template v-else>
        <dl v-if="counts" class="sc-dl sc-dl--compact sc-evs-summary">
          <div><dt>Süsteeme</dt><dd>{{ counts.systems }}</dd></div>
          <div><dt>Allsüsteeme</dt><dd>{{ counts.subsystems || 0 }}</dd></div>
          <div><dt>Seadmeid</dt><dd>{{ counts.devices || counts.deviceTypes || 0 }}</dd></div>
          <div><dt>Tegevusi</dt><dd>{{ counts.activities }}</dd></div>
        </dl>

        <p v-if="isEmpty" class="sc-muted">
          Kataloog on tühi. Etalon andmed (Excel) pole veel imporditud.
        </p>

        <template v-else>
          <section class="sc-object-section">
            <SmStandardSystemsAccordion
              v-if="landSystems.length"
              :systems="landSystems"
              title="Kinnistu süsteemid"
            />
            <p v-else class="sc-muted">Kinnistu süsteeme pole.</p>
          </section>

          <section class="sc-object-section">
            <SmStandardSystemsAccordion
              v-if="buildingSystems.length"
              :systems="buildingSystems"
              title="Hoone / rajatise süsteemid"
            />
            <p v-else class="sc-muted">Hoone süsteeme pole.</p>
          </section>

          <section v-if="otherSystems.length" class="sc-object-section">
            <SmStandardSystemsAccordion
              :systems="otherSystems"
              title="Muud süsteemid"
            />
          </section>
        </template>
      </template>
    </div>
  `
}
