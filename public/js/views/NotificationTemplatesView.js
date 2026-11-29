import { ref, reactive, computed, onMounted, nextTick, watch } from 'vue';
import { showToast } from '../components/ToastService.js';
import GenericModal from '../components/GenericModal.js';
import Loader from '../components/Loader.js';
import Pager from '../components/Pager.js';

export default {
  name: 'NotificationTemplatesView',
  components: { GenericModal, Loader, Pager },
  template: `
    <div class="container my-4">
      <h1 class="mb-3">Notification Templates</h1>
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
        <div class="col-auto">
          <select v-model="filters.type" class="form-select form-select-sm">
            <option value="">All Types</option>
            <option v-for="t in typeOptions" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
      </div>

      <!-- Actions toolbar -->
      <div class="btn-toolbar mb-3" role="toolbar">
        <div class="btn-group" role="group">
          <button class="btn btn-primary btn-sm" @click="openForm()">Add Template</button>
        </div>
      </div>
      <table class="table table-striped table-hover">
        <thead>
          <tr>
            <th>Name</th>
            <th>Type</th>
            <th>Subject</th>
            <th>Channels</th>
            <th>Recipients</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="tpl in templates" :key="tpl.id" @click="openForm(tpl)" style="cursor:pointer;">
            <td>{{ tpl.name }}</td>
            <td>{{ tpl.type }}</td>
            <td>{{ tpl.subject || '' }}</td>
            <td>{{ tpl.default_channels.join(', ') || '-' }}</td>
            <td>{{ tpl.default_recipients.join(', ') || '-' }}</td>
            <td>
              <button class="btn btn-sm btn-danger" @click.stop="deleteTemplate(tpl.id)">Delete</button>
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
        <GenericModal :show="showModal" :title="form.id ? 'Edit Template' : 'Add Template'" @close="closeForm">
        <form @submit.prevent="saveTemplate">
          <div class="mb-2">
            <label class="form-label">Name</label>
            <input v-model="form.name" type="text" class="form-control" required>
          </div>
          <div class="mb-2">
            <label class="form-label">Type</label>
            <select v-model="form.type" class="form-select" required>
              <option v-for="t in typeOptions" :key="t" :value="t">{{ t }}</option>
            </select>
          </div>
          <div class="mb-2">
            <label class="form-label">Subject</label>
            <input v-model="form.subject" type="text" class="form-control" required>
          </div>
          <div class="mb-2">
            <label class="form-label">Body</label>
            <div class="input-group mb-2">
              <select v-model="selectedPlaceholder" @change="insertPlaceholder(selectedPlaceholder)" class="form-select">
                <option value="">Insert placeholder...</option>
                <option v-for="ph in placeholders" :key="ph" :value="ph">{{ ph }}</option>
              </select>
            </div>
            <textarea ref="bodyInput" v-model="form.body" class="form-control" rows="4" required></textarea>
          </div>
          <div class="mb-2">
            <label class="form-label">Default Channels</label>
            <select v-model="form.default_channels" class="form-select" multiple>
              <option v-for="ch in channels" :key="ch.id" :value="ch.name">{{ ch.name }}</option>
            </select>
          </div>
          <div class="mb-2">
            <label class="form-label">Default Recipients</label>
            <select v-model="form.default_recipients" class="form-select" multiple>
              <option v-for="acct in accounts" :key="acct.id" :value="acct.email">{{ acct.email }}</option>
            </select>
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
    const templates = ref([]);
    const channels = ref([]);
    const accounts = ref([]);
    const placeholders = ref([]);
    const loading = ref(false);
    const saving = ref(false);
    const filters = reactive({ name: '', type: '' });
    const showFilters = ref(false);
    const filtersDirty = computed(() => Object.values(filters).some(v => v !== '' && v !== false));
    const toggleFilters = () => { showFilters.value = !showFilters.value; };
    const showModal = ref(false);
    const form = reactive({ id: null, name: '', type: 'system', subject: '', body: '', default_channels: [], default_recipients: [] });
    const pagination = reactive({ page: 1, limit: 50, total: 0, totalPages: 0 });
    const typeOptions = ['system', 'info', 'warning'];

    const fetchTemplates = async () => {
      if (loading.value) return;
      loading.value = true;
      try {
        const params = new URLSearchParams({
          page: pagination.page,
          limit: pagination.limit
        });

        // Add filters to params
        if (filters.name) params.append('name', filters.name);
        if (filters.type) params.append('type', filters.type);

        const res = await fetch(`/api/notification_templates?${params}`, { credentials: 'same-origin' });
        if (!res.ok) throw new Error(`Failed to fetch templates: ${res.statusText}`);
        const data = await res.json();

        if (Array.isArray(data)) {
          // Legacy API format without pagination
          templates.value = data;
          pagination.total = data.length;
          pagination.totalPages = Math.ceil(data.length / pagination.limit);
        } else {
          // New API format with pagination
          templates.value = data.data || data;
          pagination.total = data.total || data.length;
          pagination.totalPages = data.totalPages || Math.ceil(data.total / pagination.limit);
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        loading.value = false;
      }
    };

    const fetchSupportingData = async () => {
      try {
        const [resCh, resAc, resPh] = await Promise.all([
          fetch('/api/notification_channels'),
          fetch('/api/accounts'),
          fetch('/api/notification_placeholders')
        ]);
        channels.value = await resCh.json();
        accounts.value = await resAc.json();
        placeholders.value = await resPh.json();
      } catch (err) {
        showToast(err.message, 'error');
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
      fetchTemplates();
    }, 300);

    watch(filters, debouncedFetch, { deep: true });

    const clearFilters = () => {
      filters.name = '';
      filters.type = '';
    };


    const selectedPlaceholder = ref('');
    const bodyInput = ref(null);
    let simplemde;

    const insertPlaceholder = ph => {
      if (!ph) return;
      if (simplemde) {
        simplemde.codemirror.replaceSelection(ph);
        form.body = simplemde.value();
      } else {
        const el = bodyInput.value;
        const pos = el.selectionStart || 0;
        form.body = form.body.slice(0, pos) + ph + form.body.slice(pos);
      }
      selectedPlaceholder.value = '';
    };

    // Pagination handlers
    const onPageChange = (page) => {
      pagination.page = page;
      fetchTemplates();
    };

    const onPageSizeChange = (pageSize) => {
      pagination.limit = pageSize;
      pagination.page = 1;
      fetchTemplates();
    };

    const openForm = tpl => {
      if (tpl) {
        Object.assign(form, {...tpl});
      } else {
        Object.assign(form, { id: null, name: '', type: 'system', subject: '', body: '', default_channels: [], default_recipients: [] });
      }
      showModal.value = true;
      if (simplemde) {
        nextTick(() => simplemde.value(form.body));
      }
    };

    const closeForm = () => showModal.value = false;

    const saveTemplate = async () => {
      saving.value = true;
      const url = form.id ? `/api/notification_templates/${form.id}` : '/api/notification_templates';
      const method = form.id ? 'PUT' : 'POST';

      try {
        // Validate placeholders in subject/body
        const phsBody = form.body.match(/\{[^}]+\}/g) || [];
        const invalidBody = phsBody.filter(ph => !placeholders.value.includes(ph));
        if (invalidBody.length) throw new Error(`Invalid placeholders in body: ${invalidBody.join(', ')}`);

        const phsSubj = form.subject.match(/\{[^}]+\}/g) || [];
        const invalidSubj = phsSubj.filter(ph => !placeholders.value.includes(ph));
        if (invalidSubj.length) throw new Error(`Invalid placeholders in subject: ${invalidSubj.join(', ')}`);

        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(form)
        });

        if (!res.ok) {
          let errMsg = `${res.status} ${res.statusText}`;
          try {
            const data = await res.json();
            errMsg = data.message || errMsg;
          } catch {}
          throw new Error(errMsg);
        }

        showToast('Template saved', 'success');
        closeForm();
        fetchTemplates();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        saving.value = false;
      }
    };

    const deleteTemplate = async (id) => {
      if (!confirm('Delete this template?')) return;
      await fetch(`/api/notification_templates/${id}`, { method: 'DELETE', credentials: 'same-origin' });
      fetchTemplates();
    };

    onMounted(async () => {
      await fetchSupportingData();
      await fetchTemplates();

      // Initialize SimpleMDE
      simplemde = new SimpleMDE({
        element: bodyInput.value,
        initialValue: form.body,
        status: false,
        toolbar: ['preview']
      });
      simplemde.codemirror.on('change', () => { form.body = simplemde.value(); });
    });

    return {
      templates, channels, accounts, placeholders, typeOptions,
      loading, saving, filters, showFilters, filtersDirty, toggleFilters,
      showModal, form, openForm, closeForm, saveTemplate, deleteTemplate, clearFilters,
      selectedPlaceholder, insertPlaceholder, bodyInput,
      pagination, onPageChange, onPageSizeChange
    };
  }
};