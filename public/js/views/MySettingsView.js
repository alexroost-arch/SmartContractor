import { ref, reactive, computed, onMounted, watch } from 'vue';
import { showToast } from '../components/ToastService.js';
import GenericModal from '../components/GenericModal.js';
import Loader from '../components/Loader.js';

export default {
  name: 'MySettingsView',
  components: { GenericModal, Loader },
  template: `
    <div class="container my-4">
      <h1 class="mb-3">My Settings</h1>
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
      </div>
      <table class="table table-striped table-hover" v-if="editableSettings.length">
        <thead>
          <tr><th>Key</th><th>Source</th><th>Value</th><th>Type</th><th>Description</th><th>Actions</th></tr>
        </thead>
        <tbody>
          <tr v-for="s in editableSettings" :key="s.key">
            <td>{{ s.key }}</td>
            <td>{{ s.source }}</td>
            <td>
              <span v-if="s.value_type==='string'">{{ s.value }}</span>
              <span v-else-if="s.value_type==='numeric'">{{ s.value }}</span>
              <span v-else-if="s.value_type==='boolean'">{{ s.value }}</span>
              <pre v-else-if="s.value_type==='json'">{{ prettyJson(s.value) }}</pre>
              <a v-else-if="s.value_type==='file'" :href="s.download_url">{{ s.value_filename || 'Download' }}</a>
            </td>
            <td>{{ s.value_type }}</td>
            <td>{{ s.description }}</td>
            <td>
              <button class="btn btn-sm btn-secondary me-1" @click="openForm(s)">Edit</button>
              <button v-if="s.source==='user'" class="btn btn-sm btn-danger" @click="deleteSetting(s.key)">Restore Default</button>
            </td>
          </tr>
        </tbody>
      </table>

      <GenericModal :show="showForm" :title="'Edit ' + form.key" @close="closeForm">
        <form @submit.prevent="saveSetting">
          <div class="mb-2">
            <label class="form-label">Value</label>
            <input v-if="form.value_type==='numeric'" v-model="form.value" type="number" class="form-control" step="any" required />
            <select v-else-if="form.value_type==='boolean'" v-model="form.value" class="form-select" required>
              <option value="true">true</option>
              <option value="false">false</option>
            </select>
            <textarea v-else-if="form.value_type!=='file'" v-model="form.value" class="form-control" rows="3" required></textarea>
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
    const filters = reactive({ key: '' });
    const showFilters = ref(false);
    const filtersDirty = computed(() => filters.key !== '');
    const toggleFilters = () => { showFilters.value = !showFilters.value; };
    const editableSettings = computed(() =>
      settings.value
        .filter(s => s.key && s.source !== 'system')
        .filter(s => !filters.key || s.key.includes(filters.key))
    );
    const showForm = ref(false);
    const form = reactive({ key: '', value: '', value_type: '', description: '', file: null });

    const fetchSettings = async () => {
      if (loading.value) return;
      loading.value = true;
      try {
        const res = await fetch('/api/settings/my', { credentials: 'same-origin' });
        if (!res.ok) throw new Error(`Status ${res.status}`);
        const data = await res.json();
        settings.value = Array.isArray(data) ? data : [];
      } catch (err) {
        showToast('Failed to load settings: ' + err.message, 'error');
        settings.value = [];
      } finally {
        loading.value = false;
      }
    };

    const prettyJson = (text) => {
      try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; }
    };

    const openForm = (s) => {
      Object.assign(form, s, { file: null });
      showForm.value = true;
    };
    const closeForm = () => showForm.value = false;

    const onFileChange = (e) => { form.file = e.target.files[0] || null; };

    const saveSetting = async () => {
      const url = `/api/settings/my/${form.key}`;
      const options = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ value: form.value, value_type: form.value_type, description: form.description })
      };
      const res = await fetch(url, options);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        showToast(errData.message || `${res.status} ${res.statusText}`, 'error');
        return;
      }
      showToast('Setting saved', 'success');
      closeForm();
      fetchSettings();
    };

    const deleteSetting = async (key) => {
      if (!confirm('Restore default?')) return;
      await fetch(`/api/settings/my/${key}`, { method: 'DELETE', credentials: 'same-origin' });
      showToast('Default restored', 'success');
      fetchSettings();
    };

    function debounce(fn, wait = 300) {
      let t;
      return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
    }
    const debouncedFetch = debounce(fetchSettings, 300);
    watch(filters, debouncedFetch, { deep: true });
    const clearFilters = () => { filters.key = ''; };

    onMounted(fetchSettings);
    return {
      settings, loading, filters, showFilters, filtersDirty, toggleFilters,
      editableSettings, showForm, form, openForm, closeForm, onFileChange,
      saveSetting, deleteSetting, prettyJson, clearFilters
    };
  }
};