import { ref, reactive, computed, onMounted, watch } from 'vue';
import { showToast } from '../components/ToastService.js';
import GenericModal from '../components/GenericModal.js';
import Loader from '../components/Loader.js';
import Pager from '../components/Pager.js';

export default {
  name: 'NotificationChannelsView',
  components: { GenericModal, Loader, Pager },
  template: `
    <div class="container my-4">
      <h1 class="mb-3">Notification Channels</h1>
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
          <input v-model="filters.name" type="text" class="form-control form-control-sm" placeholder="Name">
        </div>
      </div>

      <!-- Actions toolbar -->
      <div class="btn-toolbar mb-3" role="toolbar">
        <div class="btn-group" role="group">
          <button class="btn btn-primary btn-sm" @click="openForm()">Add Channel</button>
        </div>
      </div>
      <table class="table table-striped table-hover">
        <thead>
          <tr>
            <th>Name</th>
            <th>Config</th>
            <th>Active</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="ch in channels" :key="ch.id" @click="openForm(ch)" style="cursor:pointer;">
            <td>{{ ch.name }}</td>
            <td>
              <span v-if="ch.config === undefined || ch.config === null" class="text-muted" @click.stop="loadConfig(ch)">
                <i class="fa fa-eye"></i> Click to load
              </span>
              <pre v-else-if="typeof ch.config === 'object'" class="mb-0 small">{{ JSON.stringify(ch.config, null, 2) }}</pre>
              <span v-else>{{ ch.config || '' }}</span>
            </td>
            <td>{{ ch.is_active ? 'Yes' : 'No' }}</td>
            <td>
              <button class="btn btn-sm btn-danger" @click.stop="deleteChannel(ch.id)">Delete</button>
            </td>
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
      <GenericModal :show="showModal" :title="form.id ? 'Edit Channel' : 'Add Channel'" @close="closeForm">
        <form @submit.prevent="saveChannel">
          <div class="mb-2">
            <label class="form-label">Name</label>
            <input v-model="form.name" type="text" class="form-control" required>
          </div>
          <div class="mb-2">
            <label class="form-label">Config (JSON)</label>
            <textarea v-model="form.configRaw" class="form-control" rows="5"></textarea>
          </div>
          <div class="form-check mb-2">
            <input id="form-active" v-model="form.is_active" class="form-check-input" type="checkbox">
            <label for="form-active" class="form-check-label">Active</label>
          </div>
          <div class="text-end">
            <button type="button" class="btn btn-secondary me-2" @click="closeForm">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              {{ saving ? 'Saving...' : 'Save' }}
            </button>
          </div>
        </form>
      </GenericModal>
    </div>
  `,
  setup() {
    const channels = ref([]);
    const loading = ref(false);
    const saving = ref(false);
    const filters = reactive({ name: '' });
    const showFilters = ref(false);
    const filtersDirty = computed(() => Object.values(filters).some(v => v !== '' && v !== false));
    const toggleFilters = () => { showFilters.value = !showFilters.value; };
    const showModal = ref(false);
    const form = reactive({ id: null, name: '', configRaw: '{}', is_active: true });
    const pagination = reactive({ page: 1, limit: 50, total: 0, totalPages: 0 });

    const fetchChannels = async () => {
      if (loading.value) return;
      loading.value = true;
      try {
        const params = new URLSearchParams({
          page: pagination.page,
          limit: pagination.limit
        });

        // Add filters to params
        if (filters.name) params.append('name', filters.name);

        const res = await fetch(`/api/notification_channels?${params}`, { credentials: 'same-origin' });
        if (!res.ok) throw new Error(`Failed to fetch channels: ${res.statusText}`);
        const data = await res.json();

        if (Array.isArray(data)) {
          // Legacy API format without pagination
          channels.value = data;
          pagination.total = data.length;
          pagination.totalPages = Math.ceil(data.length / pagination.limit);
        } else {
          // New API format with pagination
          channels.value = data.data || data;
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
      fetchChannels();
    }, 300);

    watch(filters, debouncedFetch, { deep: true });

    const clearFilters = () => {
      filters.name = '';
    };

    const loadConfig = async (channel) => {
      // Note: Assuming config is loaded with the channel
      // This could be implemented to lazy load config if needed
    };

    // Pagination handlers
    const onPageChange = (page) => {
      pagination.page = page;
      fetchChannels();
    };

    const onPageSizeChange = (pageSize) => {
      pagination.limit = pageSize;
      pagination.page = 1;
      fetchChannels();
    };

    const openForm = (ch) => {
      if (ch) Object.assign(form, {
        id: ch.id,
        name: ch.name,
        configRaw: JSON.stringify(ch.config, null, 2),
        is_active: ch.is_active
      });
      else Object.assign(form, { id: null, name: '', configRaw: '{}', is_active: true });
      showModal.value = true;
    };

    const closeForm = () => {
      showModal.value = false;
      saving.value = false;
    };

    const saveChannel = async () => {
      saving.value = true;
      const url = form.id ? `/api/notification_channels/${form.id}` : '/api/notification_channels';
      const method = form.id ? 'PUT' : 'POST';

      try {
        let configObj = {};
        try {
          configObj = JSON.parse(form.configRaw)
        } catch {
          throw new Error('Invalid JSON in config');
        }

        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ name: form.name, config: configObj, is_active: form.is_active })
        });

        if (!res.ok) {
          let errMsg = `${res.status} ${res.statusText}`;
          try {
            const data = await res.json();
            errMsg = data.message || errMsg;
          } catch {}
          throw new Error(errMsg);
        }

        showToast('Channel saved', 'success');
        closeForm();
        fetchChannels();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        saving.value = false;
      }
    };

    const deleteChannel = async (id) => {
      if (!confirm('Delete this channel?')) return;
      await fetch(`/api/notification_channels/${id}`, { method: 'DELETE', credentials: 'same-origin' });
      fetchChannels();
    };

    onMounted(async () => {
      await fetchChannels();
    });

    return {
      channels, loading, saving, filters, showFilters, filtersDirty, toggleFilters,
      showModal, form, openForm, closeForm, saveChannel, deleteChannel, clearFilters,
      loadConfig, pagination, onPageChange, onPageSizeChange
    };
  }
};