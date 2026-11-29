import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { formatDate } from '../utils/smFormatters.js'

function sameDay(a, b) {
  if (!a && !b) return true
  if (!a || !b) return false
  const da = a instanceof Date ? a : new Date(a)
  const db = b instanceof Date ? b : new Date(b)
  if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return false
  return da.toISOString().slice(0, 10) === db.toISOString().slice(0, 10)
}

function buildTree(flatItems) {
  const systems = new Map()

  for (const item of flatItems) {
    const systemKey = String(item.systemId)
    if (!systems.has(systemKey)) {
      systems.set(systemKey, {
        key: `sys-${systemKey}`,
        kind: 'system',
        systemId: item.systemId,
        evsCode: item.evsCode,
        systemCategory: item.systemCategory,
        location: item.location,
        subsystems: new Map(),
        expanded: false
      })
    }
    const system = systems.get(systemKey)

    const subtypeKey = item.subtypeId != null ? `id-${item.subtypeId}` : (item.subtypeName ? `name-${item.subtypeName}` : 'none')
    if (!system.subsystems.has(subtypeKey)) {
      system.subsystems.set(subtypeKey, {
        key: `sub-${systemKey}-${subtypeKey}`,
        kind: 'subsystem',
        systemId: item.systemId,
        subtypeId: item.subtypeId,
        subtypeName: item.subtypeName || '—',
        devices: new Map(),
        expanded: false
      })
    }
    const subsystem = system.subsystems.get(subtypeKey)

    const deviceKey = String(item.typeId)
    if (!subsystem.devices.has(deviceKey)) {
      subsystem.devices.set(deviceKey, {
        key: `dev-${deviceKey}`,
        kind: 'device',
        typeId: item.typeId,
        deviceType: item.deviceType,
        activities: [],
        expanded: false
      })
    }
    const device = subsystem.devices.get(deviceKey)
    device.activities.push({
      key: `act-${item.maintenanceFrequencyId}`,
      kind: 'activity',
      maintenanceFrequencyId: item.maintenanceFrequencyId,
      activityDescription: item.activityDescription,
      frequencyName: item.frequencyName,
      coveredByContract: item.coveredByContract,
      contractId: item.contractId,
      contractNumber: item.contractNumber,
      contractStatus: item.contractStatus,
      validFrom: item.validFrom,
      validTo: item.validTo
    })
  }

  const result = []
  for (const system of systems.values()) {
    const subsystems = []
    for (const subsystem of system.subsystems.values()) {
      const devices = Array.from(subsystem.devices.values()).map((device) => {
        const covered = device.activities.filter((a) => a.coveredByContract)
        const contractNumbers = [...new Set(covered.map((a) => a.contractNumber).filter(Boolean))]
        const first = covered[0] || device.activities[0]
        const allSameContract = contractNumbers.length <= 1
        const allSameDates = covered.every(
          (a) => sameDay(a.validFrom, first?.validFrom) && sameDay(a.validTo, first?.validTo)
        )
        return {
          ...device,
          coveredByContract: covered.length > 0,
          contractNumber: allSameContract ? (contractNumbers[0] || null) : null,
          contractLabel: covered.length === 0
            ? 'Katmata'
            : allSameContract
              ? contractNumbers[0]
              : 'Mitu lepingut',
          validFrom: allSameDates ? first?.validFrom || null : null,
          validTo: allSameDates ? first?.validTo || null : null,
          mixedDates: covered.length > 0 && !allSameDates
        }
      })

      const coveredDevices = devices.filter((d) => d.coveredByContract)
      const contractNumbers = [...new Set(coveredDevices.map((d) => d.contractNumber).filter(Boolean))]
      const firstDev = coveredDevices[0]
      const allSameContract = contractNumbers.length <= 1 && coveredDevices.every((d) => d.contractNumber === firstDev?.contractNumber)
      const allSameDates = coveredDevices.length > 0 && coveredDevices.every(
        (d) => !d.mixedDates && sameDay(d.validFrom, firstDev?.validFrom) && sameDay(d.validTo, firstDev?.validTo)
      )

      subsystems.push({
        ...subsystem,
        devices,
        coveredByContract: coveredDevices.length > 0,
        contractNumber: allSameContract ? (contractNumbers[0] || null) : null,
        contractLabel: coveredDevices.length === 0
          ? 'Katmata'
          : allSameContract
            ? (contractNumbers[0] || 'Kaetud')
            : 'Mitu lepingut',
        validFrom: allSameDates ? firstDev?.validFrom || null : null,
        validTo: allSameDates ? firstDev?.validTo || null : null,
        mixedDates: coveredDevices.length > 0 && !allSameDates
      })
    }

    result.push({
      ...system,
      subsystems,
      activityCount: subsystems.reduce(
        (sum, sub) => sum + sub.devices.reduce((s, d) => s + d.activities.length, 0),
        0
      )
    })
  }

  return result
}

export default {
  name: 'SmTenderPlannerView',
  setup() {
    const route = useRoute()
    const router = useRouter()

    const properties = ref([])
    const selectedProperty = ref('')
    const items = ref([])
    const tree = ref([])
    const checked = ref(new Set())
    const loadingProps = ref(true)
    const loading = ref(false)
    const error = ref('')
    const filter = ref('all')
    const search = ref('')

    const coveredCount = computed(() => items.value.filter((i) => i.coveredByContract).length)
    const uncoveredCount = computed(() => items.value.length - coveredCount.value)

    const filteredFlat = computed(() => {
      const q = search.value.trim().toLowerCase()
      return items.value.filter((row) => {
        if (filter.value === 'covered' && !row.coveredByContract) return false
        if (filter.value === 'uncovered' && row.coveredByContract) return false
        if (!q) return true
        const hay = [
          row.location,
          row.evsCode,
          row.systemCategory,
          row.subtypeName,
          row.deviceType,
          row.activityDescription,
          row.frequencyName,
          row.contractNumber
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return hay.includes(q)
      })
    })

    watch(filteredFlat, (flat) => {
      tree.value = buildTree(flat)
      // Drop checked keys that no longer exist
      const alive = new Set()
      for (const sys of tree.value) {
        alive.add(sys.key)
        for (const sub of sys.subsystems) {
          alive.add(sub.key)
          for (const dev of sub.devices) {
            alive.add(dev.key)
            for (const act of dev.activities) alive.add(act.key)
          }
        }
      }
      const next = new Set([...checked.value].filter((k) => alive.has(k)))
      checked.value = next
    })

    const isChecked = (key) => checked.value.has(key)

    const leafKeys = (node) => {
      if (node.kind === 'activity') return [node.key]
      if (node.kind === 'device') return node.activities.map((a) => a.key)
      if (node.kind === 'subsystem') return node.devices.flatMap((d) => leafKeys(d))
      if (node.kind === 'system') return node.subsystems.flatMap((s) => leafKeys(s))
      return []
    }

    const allKeys = (node) => {
      if (node.kind === 'activity') return [node.key]
      if (node.kind === 'device') return [node.key, ...node.activities.map((a) => a.key)]
      if (node.kind === 'subsystem') {
        return [node.key, ...node.devices.flatMap((d) => allKeys(d))]
      }
      if (node.kind === 'system') {
        return [node.key, ...node.subsystems.flatMap((s) => allKeys(s))]
      }
      return [node.key]
    }

    const setCheckedMany = (keys, value) => {
      const next = new Set(checked.value)
      for (const key of keys) {
        if (value) next.add(key)
        else next.delete(key)
      }
      checked.value = next
    }

    const syncAncestors = () => {
      const next = new Set(checked.value)
      for (const sys of tree.value) {
        for (const sub of sys.subsystems) {
          for (const dev of sub.devices) {
            const leaves = leafKeys(dev)
            if (leaves.length && leaves.every((k) => next.has(k))) next.add(dev.key)
            else next.delete(dev.key)
          }
          const leaves = leafKeys(sub)
          if (leaves.length && leaves.every((k) => next.has(k))) next.add(sub.key)
          else next.delete(sub.key)
        }
        const leaves = leafKeys(sys)
        if (leaves.length && leaves.every((k) => next.has(k))) next.add(sys.key)
        else next.delete(sys.key)
      }
      checked.value = next
    }

    const toggleNode = (node, event) => {
      const want = event?.target ? event.target.checked : !checked.value.has(node.key)
      setCheckedMany(allKeys(node), want)
      nextTick(() => syncAncestors())
    }

    const isIndeterminate = (node) => {
      const leaves = leafKeys(node)
      if (!leaves.length) return false
      const n = leaves.filter((k) => checked.value.has(k)).length
      return n > 0 && n < leaves.length
    }

    const setIndeterminate = (el, node) => {
      if (el) el.indeterminate = isIndeterminate(node)
    }

    const toggleExpand = (node) => {
      node.expanded = !node.expanded
    }

    const expandAll = (value) => {
      for (const sys of tree.value) {
        sys.expanded = value
        for (const sub of sys.subsystems) {
          sub.expanded = value
          for (const dev of sub.devices) dev.expanded = value
        }
      }
    }

    const selectedCount = computed(() => {
      let n = 0
      for (const key of checked.value) {
        if (String(key).startsWith('act-')) n += 1
      }
      return n
    })

    const selectedActivityIds = computed(() => {
      const ids = []
      for (const key of checked.value) {
        const raw = String(key)
        if (!raw.startsWith('act-')) continue
        const id = Number(raw.slice(4))
        if (Number.isFinite(id) && id > 0) ids.push(id)
      }
      return ids
    })

    const creating = ref(false)
    const actionMessage = ref('')
    const actionError = ref('')

    const createTender = async () => {
      actionMessage.value = ''
      actionError.value = ''
      if (!selectedProperty.value) {
        actionError.value = 'Vali objekt'
        return
      }
      if (!selectedActivityIds.value.length) {
        actionError.value = 'Vali vähemalt üks tegevus'
        return
      }

      creating.value = true
      try {
        const res = await fetch('/api/tenders', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyName: selectedProperty.value,
            maintenanceFrequencyIds: selectedActivityIds.value
          })
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          const msg = data?.error?.message || data?.message || 'Hanke loomine ebaõnnestus'
          throw new Error(msg)
        }
        actionMessage.value = `Draft loodud: ${data.title} (${data.itemCount} tegevust)`
        checked.value = new Set()
        router.push({ path: '/sm/tenders', query: { tab: 'drafts' } })
      } catch (err) {
        console.error(err)
        actionError.value = err.message || 'Hanke loomine ebaõnnestus'
      } finally {
        creating.value = false
      }
    }

    const addToExistingTender = () => {
      actionMessage.value = ''
      actionError.value = ''
      if (!selectedActivityIds.value.length) {
        actionError.value = 'Vali vähemalt üks tegevus'
        return
      }
      actionMessage.value = 'Olemasolevasse hankesse lisamine — ootan lisajuhiseid.'
    }

    const loadProperties = async () => {
      loadingProps.value = true
      try {
        const res = await fetch('/api/properties', { credentials: 'same-origin' })
        if (!res.ok) throw new Error('API error')
        const data = await res.json()
        properties.value = (data.items || []).map((p) => ({
          name: p.propertyName,
          address: p.land?.address || ''
        }))

        const fromQuery = typeof route.query.property === 'string' ? route.query.property : ''
        if (fromQuery && properties.value.some((p) => p.name === fromQuery)) {
          selectedProperty.value = fromQuery
        } else if (properties.value.length) {
          selectedProperty.value = properties.value[0].name
        }
      } catch (err) {
        console.error(err)
        error.value = 'Objektide laadimine ebaõnnestus'
      } finally {
        loadingProps.value = false
      }
    }

    const loadActivities = async (propertyName) => {
      if (!propertyName) {
        items.value = []
        checked.value = new Set()
        return
      }
      loading.value = true
      error.value = ''
      try {
        const res = await fetch(
          `/api/properties/${encodeURIComponent(propertyName)}/activities`,
          { credentials: 'same-origin' }
        )
        if (!res.ok) throw new Error('API error')
        const data = await res.json()
        items.value = data.items || []
        checked.value = new Set()
      } catch (err) {
        console.error(err)
        error.value = 'Tegevuste laadimine ebaõnnestus'
        items.value = []
      } finally {
        loading.value = false
      }
    }

    watch(selectedProperty, (name) => {
      if (!name) return
      if (route.query.property !== name) {
        router.replace({ query: { ...route.query, property: name } })
      }
      loadActivities(name)
    })

    onMounted(loadProperties)

    return {
      properties,
      selectedProperty,
      items,
      tree,
      coveredCount,
      uncoveredCount,
      selectedCount,
      creating,
      actionMessage,
      actionError,
      createTender,
      addToExistingTender,
      loadingProps,
      loading,
      error,
      filter,
      search,
      formatDate,
      isChecked,
      toggleNode,
      setIndeterminate,
      toggleExpand,
      expandAll
    }
  },
  template: `
    <div>
      <header class="sc-header">
        <div>
          <router-link to="/sm/tenders" class="sc-back-link">
            <i class="fa fa-arrow-left"></i>
            Tagasi Hangete juurde
          </router-link>
          <h1 class="sc-header__title">Hanke planeerija</h1>
          <p class="sc-header__subtitle">Vali süsteemid ja tegevused hankesse — süsteem → allsüsteem → seadmed → tegevused</p>
        </div>
        <div class="sc-header__actions">
          <button type="button" class="sc-btn sc-btn--ghost" @click="expandAll(true)">Ava kõik</button>
          <button type="button" class="sc-btn sc-btn--ghost" @click="expandAll(false)">Sulge kõik</button>
          <button
            type="button"
            class="sc-btn sc-btn--primary"
            :disabled="creating || !selectedCount"
            @click="createTender"
          >
            <i class="fa fa-plus"></i>
            {{ creating ? 'Loon…' : 'Loo uus hange' }}
          </button>
          <button
            type="button"
            class="sc-btn sc-btn--ghost"
            :disabled="creating || !selectedCount"
            @click="addToExistingTender"
          >
            <i class="fa fa-link"></i>
            Lisa olemasolevasse hankesse
          </button>
        </div>
      </header>

      <p v-if="actionError" class="sc-error">{{ actionError }}</p>
      <p v-else-if="actionMessage" class="sc-success">{{ actionMessage }}</p>

      <div class="sc-toolbar">
        <label class="sc-field">
          <span class="sc-field__label">Objekt</span>
          <select v-model="selectedProperty" class="sc-select" :disabled="loadingProps || !properties.length">
            <option v-if="!properties.length" value="">Objekte pole</option>
            <option v-for="p in properties" :key="p.name" :value="p.name">
              {{ p.name }}{{ p.address ? ' — ' + p.address : '' }}
            </option>
          </select>
        </label>

        <label class="sc-field sc-field--grow">
          <span class="sc-field__label">Otsi</span>
          <input
            v-model="search"
            type="search"
            class="sc-input"
            placeholder="EVS, seade, tegevus, leping…"
          />
        </label>

        <div class="sc-field">
          <span class="sc-field__label">Leping</span>
          <div class="sc-filter-pills">
            <button type="button" class="sc-pill" :class="{ 'sc-pill--active': filter === 'all' }" @click="filter = 'all'">
              Kõik ({{ items.length }})
            </button>
            <button type="button" class="sc-pill" :class="{ 'sc-pill--active': filter === 'covered' }" @click="filter = 'covered'">
              Kaetud ({{ coveredCount }})
            </button>
            <button type="button" class="sc-pill" :class="{ 'sc-pill--active': filter === 'uncovered' }" @click="filter = 'uncovered'">
              Katmata ({{ uncoveredCount }})
            </button>
          </div>
        </div>

        <div class="sc-field">
          <span class="sc-field__label">Valitud</span>
          <div class="sc-muted">{{ selectedCount }} tegevust</div>
        </div>
      </div>

      <p v-if="loadingProps || loading" class="sc-muted">Laen tegevusi...</p>
      <p v-else-if="error" class="sc-error">{{ error }}</p>
      <p v-else-if="!tree.length" class="sc-muted">Tegevusi ei leitud.</p>

      <div v-else class="sc-table-wrap">
        <table class="sc-table sc-table--tree">
          <thead>
            <tr>
              <th class="sc-col-check"></th>
              <th>Süsteem / allsüsteem / seade / tegevus</th>
              <th>Sagedus</th>
              <th>Leping</th>
              <th>Kehtivus</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="sys in tree" :key="sys.key">
              <!-- System row -->
              <tr class="sc-tree-row sc-tree-row--system">
                <td class="sc-col-check">
                  <input
                    type="checkbox"
                    class="sc-check"
                    :checked="isChecked(sys.key)"
                    :ref="el => setIndeterminate(el, sys)"
                    @change="toggleNode(sys, $event)"
                  />
                </td>
                <td>
                  <button type="button" class="sc-tree-toggle" @click="toggleExpand(sys)">
                    <i class="fa" :class="sys.expanded ? 'fa-chevron-down' : 'fa-chevron-right'"></i>
                    <span class="sc-mono">EVS {{ sys.evsCode }}</span>
                    <strong>{{ sys.systemCategory }}</strong>
                    <span class="sc-tree-meta">{{ sys.location }} · {{ sys.activityCount }} tegevust</span>
                  </button>
                </td>
                <td></td>
                <td></td>
                <td></td>
              </tr>

              <template v-if="sys.expanded">
                <template v-for="sub in sys.subsystems" :key="sub.key">
                  <!-- Subsystem row: system context + subsystem + contract + dates -->
                  <tr class="sc-tree-row sc-tree-row--subsystem">
                    <td class="sc-col-check">
                      <input
                        type="checkbox"
                        class="sc-check"
                        :checked="isChecked(sub.key)"
                        :ref="el => setIndeterminate(el, sub)"
                        @change="toggleNode(sub, $event)"
                      />
                    </td>
                    <td>
                      <button type="button" class="sc-tree-toggle sc-tree-toggle--l2" @click="toggleExpand(sub)">
                        <i class="fa" :class="sub.expanded ? 'fa-chevron-down' : 'fa-chevron-right'"></i>
                        <span class="sc-mono">EVS {{ sys.evsCode }}</span>
                        <strong>{{ sys.systemCategory }}</strong>
                        <span class="sc-tree-sep">›</span>
                        <strong>{{ sub.subtypeName }}</strong>
                        <span class="sc-tree-meta">{{ sub.devices.length }} seadet</span>
                      </button>
                    </td>
                    <td></td>
                    <td>
                      <span
                        class="sc-badge"
                        :class="sub.coveredByContract ? 'sc-badge--active' : 'sc-badge--planned'"
                      >{{ sub.contractLabel }}</span>
                    </td>
                    <td>
                      <template v-if="sub.coveredByContract && !sub.mixedDates">
                        {{ formatDate(sub.validFrom) }} – {{ formatDate(sub.validTo) }}
                      </template>
                      <span v-else-if="sub.mixedDates" class="sc-muted">Erinevad</span>
                      <span v-else class="sc-muted">–</span>
                    </td>
                  </tr>

                  <template v-if="sub.expanded">
                    <template v-for="dev in sub.devices" :key="dev.key">
                      <!-- Device row -->
                      <tr class="sc-tree-row sc-tree-row--device">
                        <td class="sc-col-check">
                          <input
                            type="checkbox"
                            class="sc-check"
                            :checked="isChecked(dev.key)"
                            :ref="el => setIndeterminate(el, dev)"
                            @change="toggleNode(dev, $event)"
                          />
                        </td>
                        <td>
                          <button type="button" class="sc-tree-toggle sc-tree-toggle--l3" @click="toggleExpand(dev)">
                            <i class="fa" :class="dev.expanded ? 'fa-chevron-down' : 'fa-chevron-right'"></i>
                            <span class="sc-tree-label">Seade:</span>
                            <strong>{{ dev.deviceType }}</strong>
                            <span class="sc-tree-meta">{{ dev.activities.length }} tegevust</span>
                          </button>
                        </td>
                        <td></td>
                        <td>
                          <span
                            class="sc-badge"
                            :class="dev.coveredByContract ? 'sc-badge--active' : 'sc-badge--planned'"
                          >{{ dev.contractLabel }}</span>
                        </td>
                        <td>
                          <template v-if="dev.coveredByContract && !dev.mixedDates">
                            {{ formatDate(dev.validFrom) }} – {{ formatDate(dev.validTo) }}
                          </template>
                          <span v-else-if="dev.mixedDates" class="sc-muted">Erinevad</span>
                          <span v-else class="sc-muted">–</span>
                        </td>
                      </tr>

                      <template v-if="dev.expanded">
                        <tr
                          v-for="act in dev.activities"
                          :key="act.key"
                          class="sc-tree-row sc-tree-row--activity"
                        >
                          <td class="sc-col-check">
                            <input
                              type="checkbox"
                              class="sc-check"
                              :checked="isChecked(act.key)"
                              @change="toggleNode(act, $event)"
                            />
                          </td>
                          <td>
                            <div class="sc-tree-activity">{{ act.activityDescription }}</div>
                          </td>
                          <td>{{ act.frequencyName }}</td>
                          <td>
                            <span
                              class="sc-badge"
                              :class="act.coveredByContract ? 'sc-badge--active' : 'sc-badge--planned'"
                            >{{ act.coveredByContract ? act.contractNumber : 'Katmata' }}</span>
                          </td>
                          <td>
                            <template v-if="act.coveredByContract">
                              {{ formatDate(act.validFrom) }} – {{ formatDate(act.validTo) }}
                            </template>
                            <span v-else class="sc-muted">–</span>
                          </td>
                        </tr>
                      </template>
                    </template>
                  </template>
                </template>
              </template>
            </template>
          </tbody>
        </table>
      </div>
    </div>
  `
}
