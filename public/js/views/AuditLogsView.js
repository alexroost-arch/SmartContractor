import { ref, reactive, computed, onMounted, watch } from 'vue'
import { showToast } from '../components/ToastService.js'
import GenericModal from '../components/GenericModal.js'
import Loader from '../components/Loader.js'
import Pager from '../components/Pager.js'

export default {
  name: 'AuditLogsView',
  components: { GenericModal, Loader, Pager },
  template: `
    <div>
      <Loader :show="loading && !showDetailModal" />
      <h1>Audit Logs</h1>

      <!-- Filters toolbar -->
      <div class="d-flex justify-content-between align-items-center mb-3">
        <div>
          <button class="btn btn-sm btn-outline-secondary me-2" @click="toggleFilters">
            <i :class="showFilters ? 'fa fa-chevron-up' : 'fa fa-filter'"></i> Filters
          </button>
          <button class="btn btn-sm btn-outline-secondary" :disabled="!filtersDirty" @click="clearFilters">
            Clear
          </button>
        </div>
      </div>

      <!-- Filters -->
      <div v-show="showFilters" class="row g-2 align-items-end mb-3">
        <div class="col-auto">
          <label class="form-label small mb-1">From Date</label>
          <input type="datetime-local" v-model="filters.dateFrom" class="form-control form-control-sm">
        </div>
        <div class="col-auto">
          <label class="form-label small mb-1">To Date</label>
          <input type="datetime-local" v-model="filters.dateTo" class="form-control form-control-sm">
        </div>
        <div class="col-auto">
          <label class="form-label small mb-1">User Email</label>
          <input type="text" v-model="filters.email" class="form-control form-control-sm" placeholder="Search by email">
        </div>
        <div class="col-auto">
          <label class="form-label small mb-1">Action</label>
          <select v-model="filters.action" class="form-select form-select-sm">
            <option value="">All Actions</option>
            <option v-for="action in actionOptions" :key="action" :value="action">{{ action }}</option>
          </select>
        </div>
        <div class="col-auto">
          <label class="form-label small mb-1">Entity Type</label>
          <select v-model="filters.entityType" class="form-select form-select-sm">
            <option value="">All Entity Types</option>
            <option v-for="type in entityTypeOptions" :key="type" :value="type">{{ type }}</option>
          </select>
        </div>
        <div class="col-auto">
          <label class="form-label small mb-1">Entity ID</label>
          <input type="text" v-model="filters.entityId" class="form-control form-control-sm" placeholder="Entity ID">
        </div>
        <div class="col-auto">
          <label class="form-label small mb-1">IP Address</label>
          <input type="text" v-model="filters.ipAddress" class="form-control form-control-sm" placeholder="IP Address">
        </div>
      </div>

      <!-- Logs Table -->
      <table class="table table-striped table-hover">
        <thead>
          <tr>
            <th class="sortable" :aria-sort="sortBy==='created_at'?sortDir:undefined" @click="sort('created_at')">Timestamp</th>
            <th class="sortable" :aria-sort="sortBy==='user_email'?sortDir:undefined" @click="sort('user_email')">User</th>
            <th class="sortable" :aria-sort="sortBy==='action'?sortDir:undefined" @click="sort('action')">Action</th>
            <th class="sortable" :aria-sort="sortBy==='entity_type'?sortDir:undefined" @click="sort('entity_type')">Entity Type</th>
            <th class="sortable" :aria-sort="sortBy==='entity_id'?sortDir:undefined" @click="sort('entity_id')">Entity ID</th>
            <th>IP Address</th>
            <th class="text-end">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="log in logs" :key="log.id" @click="viewDetails(log)" style="cursor:pointer;">
            <td>{{ formatTimestamp(log.created_at) }}</td>
            <td>
              <div>{{ log.user_name || 'N/A' }}</div>
              <small class="text-muted">{{ log.user_email }}</small>
            </td>
            <td>
              <span class="badge" :class="getActionBadgeClass(log.action)">{{ log.action }}</span>
            </td>
            <td>{{ log.entity_type }}</td>
            <td>{{ log.entity_id || '-' }}</td>
            <td><small>{{ log.ip_address || '-' }}</small></td>
            <td class="text-end">
              <button class="btn btn-sm btn-outline-primary" @click.stop="viewDetails(log)">
                <i class="fa fa-eye"></i> View
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Pagination -->
      <Pager
        :page="page"
        :total-pages="totalPages"
        :page-size="pageSize"
        @page-change="onPageChange"
        @page-size-change="onPageSizeChange"
      />

      <!-- Detail Modal -->
      <GenericModal :show="showDetailModal" :title="'Audit Log Details'" @close="closeDetailModal">
        <div v-if="selectedLog">
          <div class="row mb-3">
            <div class="col-md-6">
              <div class="row border-bottom pb-2 mb-2">
                <dt class="col-sm-4">Timestamp</dt>
                <dd class="col-sm-8">{{ formatTimestamp(selectedLog.created_at) }}</dd>
              </div>
              <div class="row border-bottom pb-2 mb-2">
                <dt class="col-sm-4">User</dt>
                <dd class="col-sm-8">
                  <div>{{ selectedLog.user_name || 'N/A' }}</div>
                  <small class="text-muted">{{ selectedLog.user_email }}</small>
                </dd>
              </div>
              <div class="row border-bottom pb-2 mb-2">
                <dt class="col-sm-4">Action</dt>
                <dd class="col-sm-8">
                  <span class="badge" :class="getActionBadgeClass(selectedLog.action)">{{ selectedLog.action }}</span>
                </dd>
              </div>
              <div class="row border-bottom pb-2 mb-2">
                <dt class="col-sm-4">Entity Type</dt>
                <dd class="col-sm-8">{{ selectedLog.entity_type }}</dd>
              </div>
              <div class="row border-bottom pb-2 mb-2">
                <dt class="col-sm-4">Entity ID</dt>
                <dd class="col-sm-8">{{ selectedLog.entity_id || '-' }}</dd>
              </div>
            </div>
            <div class="col-md-6">
              <div class="row border-bottom pb-2 mb-2">
                <dt class="col-sm-4">IP Address</dt>
                <dd class="col-sm-8">{{ selectedLog.ip_address || '-' }}</dd>
              </div>
              <div class="row border-bottom pb-2 mb-2">
                <dt class="col-sm-4">Request Method</dt>
                <dd class="col-sm-8">{{ selectedLog.request_method || '-' }}</dd>
              </div>
              <div class="row border-bottom pb-2 mb-2">
                <dt class="col-sm-4">Request URL</dt>
                <dd class="col-sm-8"><small>{{ selectedLog.request_url || '-' }}</small></dd>
              </div>
              <div class="row border-bottom pb-2 mb-2">
                <dt class="col-sm-4">User Agent</dt>
                <dd class="col-sm-8"><small>{{ selectedLog.user_agent || '-' }}</small></dd>
              </div>
            </div>
          </div>

          <!-- Old and New Values -->
          <div class="row" v-if="selectedLog.old_values || selectedLog.new_values">
            <div class="col-md-6" v-if="selectedLog.old_values">
              <h5>
                <i class="fa fa-history text-warning"></i>
                Previous Values
                <small class="text-muted">(before {{ selectedLog.action }})</small>
              </h5>
              <div class="bg-light p-3 border rounded" style="max-height: 300px; overflow-y: auto;">
                <div v-if="isJSON(selectedLog.old_values)" class="mb-2">
                  <button class="btn btn-sm btn-outline-secondary" @click="toggleOldValuesFormat">
                    <i :class="showOldValuesAsJSON ? 'fa fa-table' : 'fa fa-code'"></i>
                    {{ showOldValuesAsJSON ? 'Show as Table' : 'Show as JSON' }}
                  </button>
                </div>
                <div v-if="showOldValuesAsJSON || !isJSON(selectedLog.old_values)">
                  <pre style="font-size: 12px; margin: 0;">{{ formatJSON(selectedLog.old_values) }}</pre>
                </div>
                <div v-else>
                  <table class="table table-sm table-borderless mb-0">
                    <tbody>
                      <tr v-for="(value, key) in parseJSON(selectedLog.old_values)" :key="key">
                        <td class="fw-bold text-muted" style="width: 30%;">{{ key }}</td>
                        <td>{{ formatValue(value) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div :class="selectedLog.old_values ? 'col-md-6' : 'col-md-12'" v-if="selectedLog.new_values">
              <h5>
                <i class="fa fa-edit text-success"></i>
                New Values
                <small class="text-muted">(after {{ selectedLog.action }})</small>
              </h5>
              <div class="bg-light p-3 border rounded" style="max-height: 300px; overflow-y: auto;">
                <div v-if="isJSON(selectedLog.new_values)" class="mb-2">
                  <button class="btn btn-sm btn-outline-secondary" @click="toggleNewValuesFormat">
                    <i :class="showNewValuesAsJSON ? 'fa fa-table' : 'fa fa-code'"></i>
                    {{ showNewValuesAsJSON ? 'Show as Table' : 'Show as JSON' }}
                  </button>
                </div>
                <div v-if="showNewValuesAsJSON || !isJSON(selectedLog.new_values)">
                  <pre style="font-size: 12px; margin: 0;">{{ formatJSON(selectedLog.new_values) }}</pre>
                </div>
                <div v-else>
                  <table class="table table-sm table-borderless mb-0">
                    <tbody>
                      <tr v-for="(value, key) in parseJSON(selectedLog.new_values)" :key="key">
                        <td class="fw-bold text-muted" style="width: 30%;">{{ key }}</td>
                        <td>{{ formatValue(value) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <!-- No values message -->
          <div v-else class="text-center text-muted py-4">
            <i class="fa fa-info-circle"></i>
            No value changes recorded for this action
          </div>
        </div>
      </GenericModal>
    </div>
  `,
  setup() {
    const logs = ref([])
    const loading = ref(false)
    const showDetailModal = ref(false)
    const selectedLog = ref(null)
    const showFilters = ref(false)

    // Value display format toggles
    const showOldValuesAsJSON = ref(true)
    const showNewValuesAsJSON = ref(true)

    // Pagination
    const page = ref(1)
    const pageSize = ref(50)
    const totalPages = ref(0)
    const total = ref(0)

    // Sorting
    const sortBy = ref('created_at')
    const sortDir = ref('descending')

    // Filters
    const filters = reactive({
      dateFrom: '',
      dateTo: '',
      email: '',
      action: '',
      entityType: '',
      entityId: '',
      ipAddress: ''
    })

    const defaultFilters = {
      dateFrom: '',
      dateTo: '',
      email: '',
      action: '',
      entityType: '',
      entityId: '',
      ipAddress: ''
    }

    // Filter options
    const actionOptions = ref([])
    const entityTypeOptions = ref([])

    // Computed
    const filtersDirty = computed(() => {
      return Object.keys(filters).some(key => filters[key] !== defaultFilters[key])
    })

    // Methods
    const toggleFilters = () => {
      showFilters.value = !showFilters.value
    }

    const clearFilters = () => {
      Object.assign(filters, defaultFilters)
      page.value = 1
      loadLogs()
    }

    const loadLogs = async () => {
      loading.value = true
      try {
        const params = new URLSearchParams({
          page: page.value,
          limit: pageSize.value
        })

        if (filters.dateFrom) params.append('start_date', filters.dateFrom)
        if (filters.dateTo) params.append('end_date', filters.dateTo)
        if (filters.email) params.append('email', filters.email)
        if (filters.action) params.append('action', filters.action)
        if (filters.entityType) params.append('entity_type', filters.entityType)
        if (filters.entityId) params.append('entity_id', filters.entityId)
        if (filters.ipAddress) params.append('ip_address', filters.ipAddress)

        const response = await fetch(`/api/audit-logs?${params}`)
        if (!response.ok) throw new Error('Failed to load audit logs')

        const data = await response.json()
        logs.value = data.logs || []
        total.value = data.total || 0
        totalPages.value = data.pages || 0
      } catch (error) {
        console.error('Error loading audit logs:', error)
        showToast('Error loading audit logs: ' + error.message, 'error')
      } finally {
        loading.value = false
      }
    }

    const loadFilterOptions = async () => {
      try {
        const [actionsRes, entityTypesRes] = await Promise.all([
          fetch('/api/audit-logs/filters/actions'),
          fetch('/api/audit-logs/filters/entity-types')
        ])

        if (actionsRes.ok) actionOptions.value = await actionsRes.json()
        if (entityTypesRes.ok) entityTypeOptions.value = await entityTypesRes.json()
      } catch (error) {
        console.error('Error loading filter options:', error)
      }
    }

    const viewDetails = (log) => {
      selectedLog.value = log
      showDetailModal.value = true
    }

    const closeDetailModal = () => {
      showDetailModal.value = false
      selectedLog.value = null
    }

    const sort = (field) => {
      if (sortBy.value === field) {
        sortDir.value = sortDir.value === 'ascending' ? 'descending' : 'ascending'
      } else {
        sortBy.value = field
        sortDir.value = 'descending'
      }
      // Note: Sorting would need to be implemented on the server side
      // For now, just reload the data
      loadLogs()
    }

    const onPageChange = (newPage) => {
      page.value = newPage
      loadLogs()
    }

    const onPageSizeChange = (newPageSize) => {
      pageSize.value = newPageSize
      page.value = 1
      loadLogs()
    }

    const formatTimestamp = (timestamp) => {
      if (!timestamp) return '-'
      const date = new Date(timestamp)
      return date.toLocaleString('et-EE', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
    }

    const formatJSON = (data) => {
      if (!data) return ''
      try {
        const parsed = typeof data === 'string' ? JSON.parse(data) : data
        return JSON.stringify(parsed, null, 2)
      } catch (e) {
        return String(data)
      }
    }

    const getActionBadgeClass = (action) => {
      const actionMap = {
        'create': 'bg-success',
        'update': 'bg-primary',
        'delete': 'bg-danger',
        'login': 'bg-info',
        'logout': 'bg-secondary',
        'view': 'bg-light text-dark',
        'export': 'bg-warning text-dark',
        'import': 'bg-warning text-dark'
      }
      return actionMap[action] || 'bg-secondary'
    }

    const toggleOldValuesFormat = () => {
      showOldValuesAsJSON.value = !showOldValuesAsJSON.value
    }

    const toggleNewValuesFormat = () => {
      showNewValuesAsJSON.value = !showNewValuesAsJSON.value
    }

    const isJSON = (data) => {
      if (!data) return false
      try {
        const parsed = typeof data === 'string' ? JSON.parse(data) : data
        return typeof parsed === 'object' && parsed !== null
      } catch {
        return false
      }
    }

    const parseJSON = (data) => {
      if (!data) return {}
      try {
        return typeof data === 'string' ? JSON.parse(data) : data
      } catch {
        return {}
      }
    }

    const formatValue = (value) => {
      if (value === null || value === undefined) return '-'
      if (typeof value === 'boolean') return value ? 'Yes' : 'No'
      if (typeof value === 'object') return JSON.stringify(value, null, 2)
      if (typeof value === 'string' && value.length > 100) {
        return value.substring(0, 100) + '...'
      }
      return String(value)
    }

    // Watch filters
    let debounceTimer = null
    watch(filters, () => {
      if (debounceTimer) clearTimeout(debounceTimer)
      debounceTimer = setTimeout(() => {
        page.value = 1
        loadLogs()
      }, 500)
    })

    // Lifecycle
    onMounted(() => {
      loadLogs()
      loadFilterOptions()
    })

    return {
      logs,
      loading,
      showDetailModal,
      selectedLog,
      showFilters,
      showOldValuesAsJSON,
      showNewValuesAsJSON,
      page,
      pageSize,
      totalPages,
      total,
      sortBy,
      sortDir,
      filters,
      filtersDirty,
      actionOptions,
      entityTypeOptions,
      toggleFilters,
      clearFilters,
      loadLogs,
      viewDetails,
      closeDetailModal,
      sort,
      onPageChange,
      onPageSizeChange,
      formatTimestamp,
      formatJSON,
      getActionBadgeClass,
      toggleOldValuesFormat,
      toggleNewValuesFormat,
      isJSON,
      parseJSON,
      formatValue
    }
  }
}
