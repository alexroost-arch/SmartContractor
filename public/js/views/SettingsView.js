import { ref, reactive, computed, onMounted, watch } from 'vue';
import { showToast } from '../components/ToastService.js';
import GenericModal from '../components/GenericModal.js';
import Loader from '../components/Loader.js';
import Pager from '../components/Pager.js';

export default {
  name: 'SettingsView',
  components: { GenericModal, Loader, Pager },
  template: `
  <div class="container my-4">
      <h1 class="mb-3">Settings</h1>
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
      <div v-show="showFilters" class="row g-2 align-items-end mb-3">
        <div class="col-auto">
          <input v-model="filters.key" type="text" class="form-control form-control-sm" placeholder="Key">
        </div>
        <div class="col-auto">
          <select v-model="filters.scope" class="form-select form-select-sm">
            <option value="">All</option>
            <option value="SYSTEM">SYSTEM</option>
            <option value="USER">USER</option>
          </select>
        </div>
        <div class="col-auto">
          <select v-model="filters.user_id" class="form-select form-select-sm">
            <option value="">All Users</option>
            <option value="null">(default)</option>
            <option v-for="u in accounts" :key="u.id" :value="String(u.id)">{{ u.name }}</option>
          </select>
        </div>
      </div>
      <div class="btn-toolbar mb-3" role="toolbar">
        <div class="btn-group" role="group">
          <button class="btn btn-primary btn-sm" @click="openForm()">Add Setting</button>
        </div>
      </div>
      <table class="table table-striped table-hover">
        <thead>
          <tr>
        <th>Key</th><th>Scope</th><th>User</th><th>Value</th><th>Type</th><th>Description</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in settings" :key="s.id" @click="openForm(s)" style="cursor:pointer;">
            <td>{{ s.key }}</td>
            <td>{{ s.scope }}</td>
            <td>{{ accountMap[s.user_id] || (s.user_id === null ? '(default)' : '-') }}</td>
            <td>
              <span v-if="s.value === undefined && s.value_type !== 'file'" class="text-muted" @click.stop="loadValue(s)">
                <i class="fa fa-eye"></i> Click to load
              </span>
              <span v-else-if="s.value_type==='string'">{{ s.value || '' }}</span>
              <span v-else-if="s.value_type==='numeric'">{{ s.value || '' }}</span>
              <span v-else-if="s.value_type==='boolean'">{{ s.value || '' }}</span>
              <pre v-else-if="s.value_type==='json' && s.value && isValidJson(s.value)">{{ prettyJson(s.value) }}</pre>
              <span v-else-if="s.value_type==='json' && (!s.value || !isValidJson(s.value))">{{ s.value || '' }}</span>
              <a v-else-if="s.value_type==='file'" :href="s.download_url">{{ s.value_filename || 'Download' }}</a>
              <span v-else>{{ s.value || '' }}</span>
            </td>
            <td>{{ s.value_type }}</td>
            <td>{{ s.description }}</td>
            <td>
              <button class="btn btn-sm btn-danger" @click.stop="deleteSetting(s.id)">Delete</button>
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

      <GenericModal :show="showForm" :title="form.id ? 'Edit Setting' : 'Add Setting'" @close="closeForm">
        <form @submit.prevent="saveSetting">
          <div class="mb-2">
            <label class="form-label">Key</label>
            <input v-model="form.key" class="form-control" required />
          </div>
          <div class="mb-2">
            <label class="form-label">Scope</label>
            <select v-model="form.scope" class="form-select">
              <option value="SYSTEM">SYSTEM</option>
              <option value="USER">USER</option>
            </select>
          </div>
          <div class="mb-2">
            <label class="form-label">Note</label>
            <div class="form-text">
              <span v-if="form.scope==='USER'">This will create a default USER setting</span>
              <span v-else>SYSTEM settings are global</span>
            </div>
          </div>
          <div class="mb-2">
            <label class="form-label">Value Type</label>
          <select v-model="form.value_type" class="form-select">
              <option value="string">string</option>
              <option value="numeric">numeric</option>
              <option value="boolean">boolean</option>
              <option value="json">json</option>
              <option value="file">file</option>
            </select>
          </div>
          <div class="mb-2">
            <label class="form-label">Value</label>
            <input v-if="form.value_type==='numeric'" v-model="form.value" type="number" class="form-control" step="any" />
            <select v-else-if="form.value_type==='boolean'" v-model="form.value" class="form-select">
              <option value="true">true</option>
              <option value="false">false</option>
            </select>
            <textarea v-else-if="form.value_type!=='file'" v-model="form.value" class="form-control" rows="3"></textarea>
            <input v-else type="file" @change="onFileChange" class="form-control" />
          </div>
          <div class="mb-2">
            <label class="form-label">Description</label>
            <input v-model="form.description" class="form-control" />
          </div>
          <div class="text-end">
            <button type="button" class="btn btn-secondary me-2" @click="closeForm">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      </GenericModal>
    </div>
  `,
  setup() {
    const settings = ref([]);
    const loading = ref(false);
    const filters = reactive({ key: '', scope: '', user_id: '' });
    const showFilters = ref(false);
    const filtersDirty = computed(() => Object.values(filters).some(v => v !== '' && v !== false));
    const toggleFilters = () => { showFilters.value = !showFilters.value; };
    const showForm = ref(false);
    const form = reactive({ id: null, key: '', scope: 'SYSTEM', user_id: null, value: '', value_type: 'string', description: '', file: null });
    const pagination = reactive({ page: 1, limit: 50, total: 0, totalPages: 0 });

    const fetchSettings = async () => {
      if (loading.value) return;
      loading.value = true;
      try {
        const params = new URLSearchParams({
          page: pagination.page,
          limit: pagination.limit,
          include_value: 'false'
        });

        // Add filters to params
        if (filters.key) params.append('key', filters.key);
        if (filters.scope) params.append('scope', filters.scope);
        if (filters.user_id) params.append('user_id', filters.user_id);

        const res = await fetch(`/api/settings?${params}`, { credentials: 'same-origin' });
        const data = await res.json();
        settings.value = data.data;
        Object.assign(pagination, data.pagination);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        loading.value = false;
      }
    };

    // Load accounts for USER filter and form selector
    const accounts = ref([]);
    const fetchAccounts = async () => {
      try {
        const res = await fetch('/api/accounts');
        accounts.value = await res.json();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };

    // Lazy load setting value
    const loadValue = async (setting) => {
      try {
        const res = await fetch(`/api/settings/${setting.id}/value`, { credentials: 'same-origin' });
        const data = await res.json();
        Object.assign(setting, data);
      } catch (err) {
        showToast('Failed to load value: ' + err.message, 'error');
      }
    };

    const accountMap = computed(() =>
      accounts.value.reduce((map, u) => {
        map[u.id] = u.name;
        return map;
      }, {})
    );

    function debounce(func, wait = 300) {
      let timeout;
      return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => func(...args), wait);
      };
    }
    const debouncedFetch = debounce(() => {
      pagination.page = 1; // Reset to first page when filters change
      fetchSettings();
    }, 300);
    watch(filters, debouncedFetch, { deep: true });
    const clearFilters = () => { filters.key = ''; filters.scope = ''; filters.user_id = ''; };

    // Pagination handlers
    const onPageChange = (page) => {
      pagination.page = page;
      fetchSettings();
    };

    const onPageSizeChange = (pageSize) => {
      pagination.limit = pageSize;
      pagination.page = 1;
      fetchSettings();
    };

    const isValidJson = (text) => {
      try { JSON.parse(text); return true; } catch { return false; }
    };
    const prettyJson = (text) => JSON.stringify(JSON.parse(text), null, 2);

    const openForm = (s) => {
      if (s) Object.assign(form, s); else Object.assign(form, { id:null, key:'', scope:'SYSTEM', user_id:null, value:'', value_type:'string', description:'' });
      showForm.value = true;
    };
    const closeForm = () => showForm.value = false;

    const onFileChange = (e) => {
      form.file = e.target.files[0] || null;
    };
    const saveSetting = async () => {
      const url = form.id ? `/api/settings/${form.id}` : '/api/settings';
      const method = form.id ? 'PUT' : 'POST';
      let options;
      if (form.value_type === 'file') {
        // Prevent submitting without choosing a file
        if (!form.file) {
          showToast('Please select a file before saving', 'error');
          return;
        }
        const fd = new FormData();
        fd.append('key', form.key);
        fd.append('scope', form.scope);
        fd.append('user_id', form.scope === 'USER' ? '' : '');
        fd.append('value_type', 'file');
        fd.append('description', form.description || '');
        if (form.file) fd.append('value', form.file);
        options = { method, credentials: 'same-origin', body: fd };
      } else {
        options = {
          method,
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ key: form.key, scope: form.scope, user_id: form.scope === 'USER' ? null : undefined, value: form.value, value_type: form.value_type, description: form.description })
        };
      }
      const res = await fetch(url, options);
      if (!res.ok) {
        let errMsg = `${res.status} ${res.statusText}`;
        try {
          const data = await res.json();
          errMsg = data.message || errMsg;
        } catch {}
        showToast(errMsg, 'error');
        return;
      }
      showToast('Setting saved', 'success');
      closeForm();
      fetchSettings();
    };

    const deleteSetting = async (id) => {
      if (!confirm('Delete this setting?')) return;
      await fetch(`/api/settings/${id}`, { method: 'DELETE', credentials: 'same-origin' });
      fetchSettings();
    };

    onMounted(async () => {
      await fetchAccounts();
      await fetchSettings();
    });
    return {
      settings, loading, filters, showFilters, filtersDirty, toggleFilters,
      accountMap, showForm, form, openForm, closeForm, onFileChange,
      saveSetting, deleteSetting, clearFilters, isValidJson, prettyJson,
      accounts, pagination, onPageChange, onPageSizeChange, loadValue
    };
  }
};