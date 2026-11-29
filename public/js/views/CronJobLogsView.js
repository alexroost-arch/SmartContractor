import { ref, reactive, onMounted, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Loader from '../components/Loader.js'
import Pager from '../components/Pager.js'
import GenericModal from '../components/GenericModal.js'
import { showToast } from '../components/ToastService.js'

export default {
  name: 'CronJobLogsView',
  components: { Loader, Pager, GenericModal },
  template: `
    <div>
      <Loader :show="loading" />
      <GenericModal :show="showModal" title="Cron Job Log Details" @close="showModal = false">
        <p><strong>ID:</strong> {{ modalLog.id }}</p>
        <p><strong>Started:</strong> {{ formatDateTime(modalLog.started_at) }}</p>
        <p><strong>Finished:</strong> {{ formatDateTime(modalLog.finished_at) }}</p>
        <p><strong>Status:</strong> {{ modalLog.status }}</p>
        <h5>Output</h5>
        <pre style="white-space: pre-wrap;">{{ modalLog.output }}</pre>
        <h5>Error</h5>
        <pre style="white-space: pre-wrap;">{{ modalLog.error }}</pre>
      </GenericModal>
      <div class="container my-4">
        <div class="d-flex justify-content-between align-items-center mb-3">
          <h1 class="mb-3">Cron Job Logs</h1>
          <button class="btn btn-secondary btn-sm" @click="router.back()">Back</button>
        </div>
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
        <div v-show="showFilters" class="row g-2 align-items-end mb-3">
          <div class="col-md-2">
            <select v-model="filters.status" class="form-select form-select-sm">
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="success">Success</option>
              <option value="error">Error</option>
              <option value="killed">Killed</option>
            </select>
          </div>
          <div class="col-md-2">
            <input type="date" v-model="filters.from" class="form-control form-control-sm" placeholder="From Date">
          </div>
          <div class="col-md-2">
            <input type="date" v-model="filters.to" class="form-control form-control-sm" placeholder="To Date">
          </div>
        </div>
        <table class="table table-striped table-hover">
          <thead>
            <tr>
              <th>Started At</th>
              <th>Finished At</th>
              <th>Duration (s)</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in paginatedLogs" :key="log.id" @click="viewDetails(log)" style="cursor:pointer;">
              <td>{{ formatDateTime(log.started_at) }}</td>
              <td>{{ formatDateTime(log.finished_at) }}</td>
              <td>{{ formatDuration(log.started_at, log.finished_at) }}</td>
              <td>{{ log.status }}</td>
              <td>
                <button
                  class="btn btn-sm btn-warning"
                  :disabled="log.status !== 'pending'"
                  @click.stop="killLog(log)">
                  Kill
                </button>
              </td>
            </tr>
          </tbody>
        </table>

        <Pager
          :page="page"
          :total-pages="totalPages"
          :page-size="pageSize"
          @page-change="onPageChange"
          @page-size-change="onPageSizeChange"
        />
      </div>
    </div>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const jobId = route.params.id;
    const loading = ref(false);
    const logs = ref([]);
    const total = ref(0);
    const page = ref(1);
    const pageSize = ref(25);
    const filters = reactive({ status: '', from: '', to: '' });

    const paginatedLogs = computed(() => logs.value);
    const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));

    function debounce(fn, wait = 300) {
      let timeout;
      return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => fn(...args), wait);
      };
    }
    const load = async () => {
      if (loading.value) return;
      loading.value = true;
      try {
        const params = new URLSearchParams();
        params.set('page', page.value);
        params.set('pageSize', pageSize.value);
        if (filters.status) params.set('status', filters.status);
        if (filters.from) params.set('from', filters.from);
        if (filters.to) params.set('to', filters.to);
        const res = await fetch(`/api/cron-jobs/${jobId}/logs?${params.toString()}`, { credentials: 'same-origin' });
        const data = await res.json();
        if (Array.isArray(data)) {
          logs.value = data;
          total.value = data.length;
        } else {
          logs.value = data.rows;
          total.value = data.total;
          page.value = data.page;
          pageSize.value = data.pageSize;
        }
      } catch (err) {
        showToast('Failed to load logs: ' + err.message, 'error');
        router.back();
      } finally {
        loading.value = false;
      }
    };

    const debouncedLoad = debounce(load, 300);
    const showFilters = ref(false);
    const filtersDirty = computed(() =>
      Object.values(filters).some(v => v !== '' && v !== false)
    );
    const toggleFilters = () => { showFilters.value = !showFilters.value; };
    const clearFilters = () => {
      filters.status = '';
      filters.from = '';
      filters.to = '';
    };
    watch(filters, () => { page.value = 1; debouncedLoad(); }, { deep: true });

    const onPageChange = p => { page.value = p; load(); };
    const onPageSizeChange = s => { pageSize.value = s; page.value = 1; load(); };

    const showModal = ref(false);
    const modalLog = ref({});
    const viewDetails = log => {
      modalLog.value = log;
      showModal.value = true;
    };
    const killLog = async log => {
      try {
        const res = await fetch(
          `/api/cron-jobs/${jobId}/logs/${log.id}/kill`,
          { method: 'POST', credentials: 'same-origin' }
        );
        if (!res.ok) throw new Error(await res.text());
        showToast('Log killed', 'success');
        load();
      } catch (err) {
        showToast('Failed to kill log: ' + err.message, 'error');
      }
    };

    onMounted(load);
    return {
      router,
      loading,
      filters,
      filtersDirty,
      showFilters,
      toggleFilters,
      clearFilters,
      paginatedLogs,
      page,
      pageSize,
      totalPages,
      onPageChange,
      onPageSizeChange,
      showModal,
      modalLog,
      viewDetails,
      killLog,
      formatDuration: (startIso, endIso) => {
        if (!endIso) return ''
        const diff = (new Date(endIso) - new Date(startIso)) / 1000
        return Math.round(diff)
      },
      formatDateTime: iso => {
        if (!iso) return ''
        const dt = new Date(iso)
        const now = new Date()
        if (dt.toDateString() === now.toDateString()) {
          return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
        }
        if (dt.getFullYear() === now.getFullYear()) {
          const datePart = dt.toLocaleDateString([], { month: 'short', day: 'numeric' })
          const timePart = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
          return `${datePart} ${timePart}`
        }
        const datePart = dt.toLocaleDateString([], { day: '2-digit', month: '2-digit', year: '2-digit' })
        const timePart = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
        return `${datePart} ${timePart}`
      }
    };
  }
}