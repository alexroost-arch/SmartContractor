import { ref, computed, onMounted } from 'vue'

export default {
  name: 'SmStandardLinksView',
  setup() {
    const loading = ref(true)
    const error = ref('')
    const items = ref([])
    const filter = ref('all') // all | system | subsystem | device

    const load = async () => {
      loading.value = true
      error.value = ''
      try {
        const res = await fetch('/api/standard-activity-links?scope=standard', {
          credentials: 'same-origin'
        })
        if (!res.ok) throw new Error('API error')
        const data = await res.json()
        items.value = data.items || []
      } catch (err) {
        console.error(err)
        error.value = 'Standardseoste laadimine ebaõnnestus'
      } finally {
        loading.value = false
      }
    }

    onMounted(load)

    const counts = computed(() => {
      const c = { all: items.value.length, system: 0, subsystem: 0, device: 0 }
      for (const item of items.value) {
        if (c[item.targetType] !== undefined) c[item.targetType] += 1
      }
      return c
    })

    const filtered = computed(() => {
      if (filter.value === 'all') return items.value
      return items.value.filter((i) => i.targetType === filter.value)
    })

    const grouped = computed(() => {
      const map = new Map()
      for (const item of filtered.value) {
        const key = `${item.targetType}:${item.targetId}`
        if (!map.has(key)) {
          map.set(key, {
            key,
            targetType: item.targetType,
            targetId: item.targetId,
            targetLabel: item.targetLabel || '—',
            systemEvs: item.systemEvs || null,
            systemName: item.systemName || null,
            activities: []
          })
        }
        map.get(key).activities.push(item)
      }
      return [...map.values()].sort((a, b) =>
        String(a.systemEvs || '').localeCompare(String(b.systemEvs || ''), 'et') ||
        String(a.targetLabel).localeCompare(String(b.targetLabel), 'et')
      )
    })

    const typeLabel = (t) =>
      ({ system: 'Süsteem', subsystem: 'Allsüsteem', device: 'Seade' }[t] || t)

    return {
      loading,
      error,
      filter,
      counts,
      grouped,
      typeLabel,
      reload: load
    }
  },
  template: `
    <div>
      <header class="sc-header">
        <div>
          <h1 class="sc-header__title">Standardseosed</h1>
          <p class="sc-header__subtitle">
            Etalon: standardtegevus ↔ standardsüsteem / allsüsteem / seade.
            Objekti, kinnistu ja hoone seosed siia ei kuulu.
          </p>
        </div>
      </header>

      <p v-if="loading" class="sc-muted">Laen standardseoseid...</p>
      <p v-else-if="error" class="sc-error">{{ error }}</p>

      <template v-else>
        <dl class="sc-dl sc-dl--compact sc-evs-summary">
          <div><dt>Kokku</dt><dd>{{ counts.all }}</dd></div>
          <div><dt>Süsteemile</dt><dd>{{ counts.system }}</dd></div>
          <div><dt>Allsüsteemile</dt><dd>{{ counts.subsystem }}</dd></div>
          <div><dt>Seadmele</dt><dd>{{ counts.device }}</dd></div>
        </dl>

        <div class="sc-header__actions" style="margin-bottom: 1rem">
          <button class="sc-btn" :class="{ 'sc-btn--primary': filter==='all' }" @click="filter='all'">Kõik</button>
          <button class="sc-btn" :class="{ 'sc-btn--primary': filter==='system' }" @click="filter='system'">Süsteem</button>
          <button class="sc-btn" :class="{ 'sc-btn--primary': filter==='subsystem' }" @click="filter='subsystem'">Allsüsteem</button>
          <button class="sc-btn" :class="{ 'sc-btn--primary': filter==='device' }" @click="filter='device'">Seade</button>
        </div>

        <p v-if="!grouped.length" class="sc-muted">Standardseoseid pole veel.</p>

        <div v-else class="sc-systems-accordion">
          <details
            v-for="group in grouped"
            :key="group.key"
            class="sc-system-details"
          >
            <summary class="sc-system-details__summary">
              <span class="sc-system-card__code">{{ typeLabel(group.targetType) }}</span>
              <span class="sc-system-card__category">
                <template v-if="group.systemEvs">EVS {{ group.systemEvs }} · </template>
                {{ group.targetLabel }}
              </span>
              <span class="sc-system-details__meta">{{ group.activities.length }} tegevust</span>
            </summary>
            <div class="sc-system-details__body">
              <div class="sc-maintenance-list">
                <article
                  v-for="item in group.activities"
                  :key="'link-' + item.id"
                  class="sc-activity-row"
                >
                  <p class="sc-activity-row__text">{{ item.activityDescription }}</p>
                  <span class="sc-activity-row__freq">#{{ item.catalogActivityId }}</span>
                </article>
              </div>
            </div>
          </details>
        </div>
      </template>
    </div>
  `
}
