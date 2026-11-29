import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { showToast } from '../components/ToastService.js'
import Loader from '../components/Loader.js'
import Pager from '../components/Pager.js'

export default {
  name: 'AccountLoginLogsView',
  components: { Loader, Pager },
  template: `
    <div>
      <Loader :show="loading" />
      <h1>Login Logs{{ accountName ? ' - ' + accountName : '' }}</h1>
      <div class="d-flex justify-content-between align-items-center mb-2">
        <div>
          <button class="btn btn-sm btn-outline-secondary me-2" @click="toggleFilters">
            <i :class="showFilters ? 'fa fa-chevron-up' : 'fa fa-chevron-down'"></i>
            Filters
          </button>
          <button class="btn btn-sm btn-outline-secondary" :disabled="!filtersDirty" @click="clearFilters">
            Clear
          </button>
        </div>
        <div>
          <button class="btn btn-sm btn-outline-secondary" @click="goBack">
            <i class="fa fa-arrow-left"></i> Back to Accounts
          </button>
        </div>
      </div>

      <div v-show="showFilters" class="row g-3 mb-3 align-items-end">
        <div class="col-md-2">
          <input type="date" v-model="filters.startDate" class="form-control form-control-sm" placeholder="From Date">
        </div>
        <div class="col-md-2">
          <input type="date" v-model="filters.endDate" class="form-control form-control-sm" placeholder="To Date">
        </div>
        <div class="col-md-2">
          <select v-model="filters.success" class="form-select form-select-sm">
            <option value="">All Results</option>
            <option value="true">Successful</option>
            <option value="false">Failed</option>
          </select>
        </div>
        <div class="col-md-2">
          <input type="text" v-model="filters.ipAddress" class="form-control form-control-sm" placeholder="IP Address">
        </div>
        <div v-if="!accountId" class="col-md-2">
          <input type="text" v-model="filters.email" class="form-control form-control-sm" placeholder="Email">
        </div>
      </div>

      <table class="table table-striped">
        <thead><tr>
          <th>ID</th>
          <th>Account</th>
          <th>Email</th>
          <th>IP Address</th>
          <th>Status</th>
          <th>Failure Reason</th>
          <th>Login Time</th>
          <th>User Agent</th>
        </tr></thead>
        <tbody>
          <tr v-for="log in logs" :key="log.id" style="cursor:pointer;" @click="showLogDetails(log)">
            <td>{{ log.id }}</td>
            <td>{{ log.account_name || 'N/A' }}</td>
            <td>{{ log.email }}</td>
            <td>{{ log.ip_address }}</td>
            <td>
              <span v-if="log.success" class="badge bg-success">Success</span>
              <span v-else class="badge bg-danger">Failed</span>
            </td>
            <td>{{ log.failure_reason || '-' }}</td>
            <td>{{ formatDateTime(log.login_time) }}</td>
            <td class="text-truncate" style="max-width: 200px;" :title="log.user_agent">
              {{ log.user_agent || '-' }}
            </td>
          </tr>
        </tbody>
      </table>

      <Pager :page="pagination.page"
             :total-pages="pagination.pages"
             :page-size="pagination.limit"
             @page-change="onPageChange"
             @page-size-change="onPageSizeChange" />

      <!-- Log Details Modal -->
      <div class="modal fade" tabindex="-1" :class="{ show: showDetailModal }" :style="showDetailModal ? 'display: block;' : ''" @click.self="closeDetailModal">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Login Log Details</h5>
              <button type="button" class="btn-close" @click="closeDetailModal"></button>
            </div>
            <div class="modal-body" v-if="selectedLog">
              <div class="row">
                <div class="col-md-6">
                  <h6>Basic Information</h6>
                  <table class="table table-sm">
                    <tbody>
                      <tr><td><strong>ID:</strong></td><td>{{ selectedLog.id }}</td></tr>
                      <tr><td><strong>Account:</strong></td><td>{{ selectedLog.account_name || 'N/A' }}</td></tr>
                      <tr><td><strong>Email:</strong></td><td>{{ selectedLog.email }}</td></tr>
                      <tr><td><strong>IP Address:</strong></td><td>{{ selectedLog.ip_address }}</td></tr>
                      <tr><td><strong>Status:</strong></td>
                          <td><span :class="selectedLog.success ? 'badge bg-success' : 'badge bg-danger'">
                            {{ selectedLog.success ? 'Success' : 'Failed' }}
                          </span></td></tr>
                      <tr v-if="selectedLog.failure_reason"><td><strong>Failure Reason:</strong></td><td>{{ selectedLog.failure_reason }}</td></tr>
                      <tr><td><strong>Login Time:</strong></td><td>{{ formatDateTime(selectedLog.login_time) }}</td></tr>
                      <tr v-if="selectedLog.session_id"><td><strong>Session ID:</strong></td><td class="font-monospace small">{{ selectedLog.session_id }}</td></tr>
                    </tbody>
                  </table>
                </div>
                <div class="col-md-6">
                  <h6>User Agent</h6>
                  <div class="bg-light p-2 rounded">
                    <pre class="mb-0 small">{{ selectedLog.user_agent || 'N/A' }}</pre>
                  </div>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" @click="closeDetailModal">Close</button>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade" :class="{ show: showDetailModal }" v-if="showDetailModal"></div>
    </div>
  `,
  setup() {
    const route = useRoute()
    const loading = ref(false)
    const logs = ref([])
    const pagination = ref({ page: 1, limit: 50, total: 0, pages: 0 })
    const showFilters = ref(false)
    const showDetailModal = ref(false)
    const selectedLog = ref(null)
    const accountId = ref(null)
    const accountName = ref('')

    const filters = reactive({
      startDate: '',
      endDate: '',
      success: '',
      ipAddress: '',
      email: ''
    })

    const filtersDirty = computed(() => {
      return filters.startDate || filters.endDate || filters.success || filters.ipAddress || filters.email
    })

    const toggleFilters = () => {
      showFilters.value = !showFilters.value
    }

    const clearFilters = () => {
      filters.startDate = ''
      filters.endDate = ''
      filters.success = ''
      filters.ipAddress = ''
      filters.email = ''
    }

    const formatDateTime = (dateTime) => {
      if (!dateTime) return '-'
      const date = new Date(dateTime)
      const now = new Date()
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const logDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())

      if (logDate.getTime() === today.getTime()) {
        // Today - show time only
        return date.toLocaleTimeString('et-EE', { hour: '2-digit', minute: '2-digit' })
      } else if (date.getFullYear() === now.getFullYear()) {
        // Same year - show month and day
        return date.toLocaleDateString('et-EE', { month: 'short', day: 'numeric' })
      } else {
        // Previous years - show numeric date
        return date.toLocaleDateString('et-EE', { day: '2-digit', month: '2-digit', year: '2-digit' })
      }
    }

    const loadLogs = async () => {
      loading.value = true
      try {
        const params = new URLSearchParams({
          page: pagination.value.page,
          limit: pagination.value.limit
        })

        if (filters.startDate) params.append('start_date', filters.startDate)
        if (filters.endDate) params.append('end_date', filters.endDate)
        if (filters.success) params.append('success', filters.success)
        if (filters.ipAddress) params.append('ip_address', filters.ipAddress)
        if (filters.email) params.append('email', filters.email)

        const url = accountId.value
          ? `/api/accounts/${accountId.value}/login-logs?${params}`
          : `/api/account-login-logs?${params}`

        const res = await fetch(url)
        if (!res.ok) throw new Error('Failed to load login logs')

        const data = await res.json()
        logs.value = data.data
        pagination.value = data.pagination
      } catch (err) {
        showToast(err.message, 'error')
      } finally {
        loading.value = false
      }
    }

    const onPageChange = (page) => {
      pagination.value.page = page
      loadLogs()
    }

    const onPageSizeChange = (limit) => {
      pagination.value.limit = limit
      pagination.value.page = 1
      loadLogs()
    }

    const showLogDetails = (log) => {
      selectedLog.value = log
      showDetailModal.value = true
    }

    const closeDetailModal = () => {
      showDetailModal.value = false
      selectedLog.value = null
    }

    const goBack = () => {
      window.location.href = '/accounts'
    }

    // Watch for filter changes with debounce
    let debounceTimer = null
    watch(filters, () => {
      if (debounceTimer) clearTimeout(debounceTimer)
      debounceTimer = setTimeout(() => {
        pagination.value.page = 1
        loadLogs()
      }, 300)
    }, { deep: true })

    onMounted(() => {
      // Get account ID from route params
      accountId.value = route.params.id || null

      // Get account name from query params
      accountName.value = route.query.accountName || ''

      loadLogs()
    })

    return {
      loading,
      logs,
      pagination,
      showFilters,
      showDetailModal,
      selectedLog,
      accountId,
      accountName,
      filters,
      filtersDirty,
      toggleFilters,
      clearFilters,
      formatDateTime,
      loadLogs,
      onPageChange,
      onPageSizeChange,
      showLogDetails,
      closeDetailModal,
      goBack
    }
  }
}
