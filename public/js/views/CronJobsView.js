import { ref, onMounted, onBeforeUnmount, computed } from 'vue'
import { useRouter } from 'vue-router'
import Loader from '../components/Loader.js'
import Pager from '../components/Pager.js'
import GenericModal from '../components/GenericModal.js'
import CronJobFormView from './CronJobFormView.js'
import { showToast } from '../components/ToastService.js'

export default {
  name: 'CronJobsView',
  components: { Loader, Pager, GenericModal, CronJobFormView },
  template: `
    <div>
      <Loader :show="loading" />
      <div class="container-fluid">
        <h1>Cron Jobs</h1>
        <button class="btn btn-primary mb-3" @click="openForm()">Add Job</button>
        <div id="results">
          <table class="table table-striped table-hover">
            <thead>
              <tr>
                <th class="sortable" @click="sortBy('id')" :aria-sort="ariaSort('id')">ID</th>
                <th class="sortable" @click="sortBy('name')" :aria-sort="ariaSort('name')">Name</th>
                <th>Script</th>
                <th class="sortable" @click="sortBy('cron_rule')" :aria-sort="ariaSort('cron_rule')">Schedule</th>
                <th>Active</th>
                <th>Prevent Overlap</th>
                <th class="sortable" @click="sortBy('last_run')" :aria-sort="ariaSort('last_run')">Last Run</th>
                <th class="sortable" @click="sortBy('last_status')" :aria-sort="ariaSort('last_status')">Status</th>
                <th class="text-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="job in paginatedJobs" :key="job.id" @click="gotoLogs(job)">
                <td>{{ job.id }}</td>
                <td>{{ job.name }}</td>
                <td>{{ job.script }}</td>
                <td>{{ job.cron_rule }}</td>
                <td>{{ job.enabled ? 'Yes' : 'No' }}</td>
                <td>{{ job.prevent_overlap ? 'Yes' : 'No' }}</td>
                <td>{{ formatDateTime(job.last_run) }}</td>
                <td>{{ job.last_status }}</td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-primary me-1" @click.stop="openForm(job)">Edit</button>
                  <button class="btn btn-sm btn-secondary me-1" @click.stop="toggle(job)">{{ job.enabled ? 'Pause' : 'Activate' }}</button>
                  <button class="btn btn-sm btn-success me-1 d-inline-flex align-items-center justify-content-center"
                          @click.stop="run(job)"
                          :disabled="job.last_status === 'pending'">
                    <span v-if="job.last_status === 'pending'" class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                    <span v-else>Run</span>
                  </button>
                  <button class="btn btn-sm btn-warning me-1" @click.stop="kill(job)">Kill</button>
                  <button class="btn btn-sm btn-danger" @click.stop="remove(job)">Delete</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Pager
          :page="page"
          :total-pages="totalPages"
          :page-size="pageSize"
          @page-change="onPageChange"
          @page-size-change="onPageSizeChange"
        />

        <!-- Modal for Create/Edit -->
        <GenericModal
          :show="showFormModal"
          :title="editingJobId !== null ? 'Edit Cron Job' : 'Add Cron Job'"
          @close="closeForm"
        >
          <CronJobFormView
            :job-id="editingJobId"
            @saved="onFormSaved"
            @canceled="closeForm"
          />
        </GenericModal>
      </div>
    </div>
  `,
  setup() {
    const router = useRouter()
    const loading = ref(false)
    const jobs = ref([])
    const page = ref(1)
    const pageSize = ref(25)
    const sortKey = ref('id')
    const sortOrder = ref(1)
    const showFormModal = ref(false)
    const editingJobId = ref(null)

    const sortedJobs = computed(() => {
      const arr = jobs.value.slice()
      if (!sortKey.value) return arr
      arr.sort((a, b) => {
        let va = sortKey.value === 'last_run' ? new Date(a.last_run || 0) : a[sortKey.value]
        let vb = sortKey.value === 'last_run' ? new Date(b.last_run || 0) : b[sortKey.value]
        if (va < vb) return -sortOrder.value
        if (va > vb) return sortOrder.value
        return 0
      })
      return arr
    })
    const paginatedJobs = computed(() => {
      const start = (page.value - 1) * pageSize.value
      return sortedJobs.value.slice(start, start + pageSize.value)
    })
    const totalPages = computed(() => Math.max(1, Math.ceil(jobs.value.length / pageSize.value)))

    let pollTimeout = null
    function load(showLoading = true) {
      if (showLoading) {
        loading.value = true
      }
      if (pollTimeout) {
        clearTimeout(pollTimeout)
        pollTimeout = null
      }
      fetch('/api/cron-jobs')
        .then(res => res.json())
        .then(data => { jobs.value = data })
        .catch(err => showToast('Failed to load cron jobs: ' + err.message, 'error'))
        .finally(() => {
          if (showLoading) {
            loading.value = false
          }
        pollTimeout = setTimeout(() => load(false), 2000)
        })
    }
    onBeforeUnmount(() => {
      if (pollTimeout) clearTimeout(pollTimeout)
    })

    function sortBy(key) {
      if (sortKey.value === key) {
        sortOrder.value = -sortOrder.value
      } else {
        sortKey.value = key
        sortOrder.value = 1
      }
    }
    function ariaSort(key) {
      return sortKey.value === key ? (sortOrder.value === 1 ? 'asc' : 'desc') : undefined
    }

    function formatDateTime(iso) {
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

    function openForm(job = null) {
      editingJobId.value = job ? job.id : null
      showFormModal.value = true
    }
    function closeForm() {
      showFormModal.value = false
    }
    function gotoLogs(job) {
      router.push({ name: 'cron-jobs-logs', params: { id: job.id } })
    }

    const toggle = async job => {
      const next = !job.enabled
      try {
        await fetch(`/api/cron-jobs/${job.id}/local`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: next })
        })
      } catch (err) {
        showToast('Failed to toggle cron job: ' + err.message, 'error')
      } finally {
        load()
      }
    }

    const run = async job => {
      if (job.last_status === 'pending') return
      job.last_status = 'pending'
      try {
        await fetch(`/api/cron-jobs/${job.id}/run`, { method: 'POST' })
      } catch (err) {
        showToast('Failed to start cron job: ' + err.message, 'error')
        // Reset status on error so user can try again
        job.last_status = 'error'
      }
      // Don't call load() here - let the polling mechanism handle status updates
      // This keeps the loading state until the next poll cycle
    }
    const kill = async job => {
      await fetch(`/api/cron-jobs/${job.id}/kill`, { method: 'POST' })
      load()
    }
    const remove = async job => {
      if (!confirm('Delete job?')) return
      await fetch(`/api/cron-jobs/${job.id}`, { method: 'DELETE' })
      load()
    }

    const onPageChange = p => { page.value = p }
    const onPageSizeChange = s => { pageSize.value = s; page.value = 1 }

    function onFormSaved() {
      closeForm()
      load()
    }

    onMounted(() => load(true))
    return {
      loading, paginatedJobs, page, pageSize, totalPages,
      sortKey, sortOrder, sortBy, ariaSort, formatDateTime,
      openForm, closeForm, onFormSaved, gotoLogs,
      toggle, run, kill, remove, onPageChange, onPageSizeChange,
      editingJobId, showFormModal
    }
  }
}