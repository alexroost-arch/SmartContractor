import { ref, reactive, computed, onMounted, watch } from 'vue';
import { showToast } from '../components/ToastService.js';
import Loader from '../components/Loader.js';
import Pager from '../components/Pager.js';

export default {
  name: 'NotificationLogsView',
  components: { Loader, Pager },
  template: `
    <div class="container my-4">
      <h1 class="mb-3">Notification Logs</h1>
      <Loader :show="loading" />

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

      <!-- Collapsible filters panel -->
      <div v-show="showFilters" class="row g-2 align-items-end mb-3">
        <div class="col-auto">
          <input v-model="filters.templateId" type="text" class="form-control form-control-sm" placeholder="Template ID">
        </div>
        <div class="col-auto">
          <input v-model="filters.channel" type="text" class="form-control form-control-sm" placeholder="Channel">
        </div>
        <div class="col-auto">
          <select v-model="filters.status" class="form-select form-select-sm">
            <option value="">All</option>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
          </select>
        </div>
        <div class="col-auto">
          <input v-model="filters.dateFrom" type="date" class="form-control form-control-sm">
        </div>
        <div class="col-auto">
          <input v-model="filters.dateTo" type="date" class="form-control form-control-sm">
        </div>
      </div>
      <table class="table table-striped table-hover">
        <thead>
          <tr>
            <th>Template ID</th>
            <th>Recipients</th>
            <th>Channel</th>
            <th>Sent At</th>
            <th>Status</th>
            <th>Error</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="log in logs" :key="log.id">
            <td>{{ log.notification_template_id }}</td>
            <td>
              <span v-if="log.recipients === undefined || log.recipients === null" class="text-muted">
                <i class="fa fa-eye"></i> Click to load
              </span>
              <pre v-else class="mb-0 small">{{ typeof log.recipients === 'string' ? log.recipients : JSON.stringify(log.recipients) }}</pre>
            </td>
            <td>{{ log.channel }}</td>
            <td>{{ formatDate(log.sent_at) }}</td>
            <td>{{ log.status }}</td>
            <td>{{ log.error_message || '-' }}</td>
          </tr>
        </tbody>
      </table>

      <Pager
        :page="pagination.page"
        :total-pages="pagination.totalPages"
        :page-size="pagination.limit"
        :total="pagination.total"
        @page-change="onPageChange"
        @page-size-change="onPageSizeChange"
      />
      </div>
    </div>
  `,
  setup() {
    const logs = ref([]);
    const loading = ref(false);
    const filters = reactive({ templateId: '', channel: '', status: '', dateFrom: '', dateTo: '' });
    const showFilters = ref(false);
    const filtersDirty = computed(() => Object.values(filters).some(v => v !== '' && v !== false));
    const toggleFilters = () => { showFilters.value = !showFilters.value; };
    const pagination = reactive({ page: 1, limit: 50, total: 0, totalPages: 0 });

    const fetchLogs = async () => {
      if (loading.value) return;
      loading.value = true;
      try {
        const params = new URLSearchParams({
          page: pagination.page,
          limit: pagination.limit
        });

        // Add filters to params
        Object.entries(filters).forEach(([k, v]) => {
          if (v) params.append(k, v);
        });

        const res = await fetch(`/api/notification_logs?${params}`, { credentials: 'same-origin' });
        if (!res.ok) throw new Error(`Failed to fetch logs: ${res.statusText}`);
        const data = await res.json();

        if (Array.isArray(data)) {
          // Legacy API format without pagination
          logs.value = data;
          pagination.total = data.length;
          pagination.totalPages = Math.ceil(data.length / pagination.limit);
        } else {
          // New API format with pagination
          logs.value = data.data || data;
          pagination.total = data.total || data.length;
          pagination.totalPages = data.totalPages || Math.ceil(data.total / pagination.limit);
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        loading.value = false;
      }
    };

    function debounce(func, wait = 300) {
      let timeout;
      return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => func(...args), wait);
      };
    }

    const debouncedFetch = debounce(() => {
      pagination.page = 1; // Reset to first page when filters change
      fetchLogs();
    }, 300);

    watch(filters, debouncedFetch, { deep: true });

    const clearFilters = () => {
      filters.templateId = '';
      filters.channel = '';
      filters.status = '';
      filters.dateFrom = '';
      filters.dateTo = '';
    };

    // Pagination handlers
    const onPageChange = (page) => {
      pagination.page = page;
      fetchLogs();
    };

    const onPageSizeChange = (pageSize) => {
      pagination.limit = pageSize;
      pagination.page = 1;
      fetchLogs();
    };

    // Date formatting helper
    const formatDate = (dateString) => {
      if (!dateString) return '';
      const date = new Date(dateString);
      const now = new Date();

      // Today → show time only
      if (date.toDateString() === now.toDateString()) {
        return date.toLocaleTimeString();
      }

      // Same year → show short month/day
      if (date.getFullYear() === now.getFullYear()) {
        return date.toLocaleDateString('en', { month: 'short', day: 'numeric' });
      }

      // Previous years → show numeric date
      return date.toLocaleDateString();
    };

    onMounted(async () => {
      await fetchLogs();
    });

    return {
      logs, loading, filters, showFilters, filtersDirty, toggleFilters,
      clearFilters, formatDate, pagination, onPageChange, onPageSizeChange
    };
  },
};