import { ref, onMounted } from 'vue'
import SmStandardSystemsAccordion from '../components/SmStandardSystemsAccordion.js'

export default {
  name: 'SmStandardSystemsView',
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
        const res = await fetch('/api/standard-systems', { credentials: 'same-origin' })
        if (!res.ok) throw new Error('API error')
        const data = await res.json()
        landSystems.value = data.landSystems || []
        buildingSystems.value = data.buildingSystems || []
        otherSystems.value = data.otherSystems || []
        counts.value = data.counts || null
        isEmpty.value = !(data.counts?.systems > 0)
      } catch (err) {
        console.error(err)
        error.value = 'Standardsüsteemide laadimine ebaõnnestus'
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
          <h1 class="sc-header__title">Standardsüsteemid</h1>
          <p class="sc-header__subtitle">
            Tehniline etalon: süsteem → allsüsteem → seade (kinnistu / hoone / rajatis)
          </p>
        </div>
      </header>

      <p v-if="loading" class="sc-muted">Laen standardsüsteeme...</p>
      <p v-else-if="error" class="sc-error">{{ error }}</p>

      <template v-else>
        <dl v-if="counts" class="sc-dl sc-dl--compact sc-evs-summary">
          <div><dt>Süsteeme</dt><dd>{{ counts.systems }}</dd></div>
          <div><dt>Allsüsteeme</dt><dd>{{ counts.subsystems || 0 }}</dd></div>
          <div><dt>Seadmeid</dt><dd>{{ counts.devices || 0 }}</dd></div>
        </dl>

        <p v-if="isEmpty" class="sc-muted">
          Standardsüsteemide kataloog on tühi. Tehniline etalon pole veel täidetud.
        </p>

        <template v-else>
          <section class="sc-object-section">
            <SmStandardSystemsAccordion
              v-if="landSystems.length"
              :systems="landSystems"
              title="Kinnistu süsteemid"
              :show-activities="false"
            />
            <p v-else class="sc-muted">Kinnistu süsteeme pole.</p>
          </section>

          <section class="sc-object-section">
            <SmStandardSystemsAccordion
              v-if="buildingSystems.length"
              :systems="buildingSystems"
              title="Hoone / rajatise süsteemid"
              :show-activities="false"
            />
            <p v-else class="sc-muted">Hoone / rajatise süsteeme pole.</p>
          </section>

          <section v-if="otherSystems.length" class="sc-object-section">
            <SmStandardSystemsAccordion
              :systems="otherSystems"
              title="Muud süsteemid"
              :show-activities="false"
            />
          </section>
        </template>
      </template>
    </div>
  `
}
