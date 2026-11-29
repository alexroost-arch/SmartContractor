import { ref, reactive, onMounted, watch, computed } from 'vue'
import { showToast } from '../components/ToastService.js'

export default {
  name: 'CronJobFormView',
  props: { jobId: { type: [String, Number], default: null } },
  emits: ['saved', 'canceled'],
  template: `
    <div class="container-fluid">
      <form @submit.prevent="save">
          <div class="mb-3">
            <label class="form-label">Name</label>
            <input v-model="job.name" class="form-control" required>
          </div>
          <div class="mb-3">
            <label class="form-label">Script / Command</label>
            <input v-model="job.script" class="form-control" required>
          </div>
          <div class="mb-3">
            <label class="form-label">Cron Rule</label>
            <input v-model="job.cron_rule" class="form-control" required>
            <div v-if="cronError" class="text-danger">Invalid cron format</div>
          </div>
          <div class="form-check mb-3">
            <input type="checkbox" v-model="job.is_active" class="form-check-input" id="activeCheck">
            <label for="activeCheck" class="form-check-label">Active</label>
          </div>
          <div class="form-check mb-3">
            <input type="checkbox" v-model="job.prevent_overlap" class="form-check-input" id="preventOverlapCheck">
            <label for="preventOverlapCheck" class="form-check-label">Prevent parallel runs</label>
          </div>
          <h5>Parameters</h5>
          <div v-for="(p, idx) in job.params" :key="idx" class="input-group mb-2">
            <select v-model="p.type" class="form-select form-select-sm w-auto">
              <option value="pair">Key:Value</option>
              <option value="flag">Flag/Arg</option>
            </select>
            <input v-if="p.type==='pair'" v-model="p.key" placeholder="Key" class="form-control form-control-sm">
            <input v-if="p.type==='pair'" v-model="p.value" placeholder="Value" class="form-control form-control-sm">
            <input v-if="p.type==='flag'" v-model="p.value" placeholder="Flag/Arg" class="form-control form-control-sm">
            <button type="button" class="btn btn-sm btn-danger" @click="removeParam(idx)">X</button>
          </div>
          <button type="button" class="btn btn-sm btn-outline-primary mb-3" @click="addParam">Add Parameter</button>
          <div>
            <button type="submit" class="btn btn-primary me-2">Save</button>
            <button type="button" class="btn btn-secondary" @click="cancel">Cancel</button>
          </div>
        </form>
    </div>
  `,
  setup(props, { emit }) {
    const id = computed(() => props.jobId)
    const isEdit = computed(() => Boolean(id.value))
    const job = reactive({ name: '', script: '', cron_rule: '', is_active: true, params: [], prevent_overlap: false })
    const cronError = ref(false)

    const validateCron = () => {
      const parts = job.cron_rule.trim().split(/\s+/);
      const fieldPattern = /^(\*|\d+|\d+-\d+|\*\/\d+|\d+-\d+\/\d+|\d+\/\d+)(,(\*|\d+|\d+-\d+|\*\/\d+|\d+-\d+\/\d+|\d+\/\d+))*$/;
      cronError.value = parts.length !== 5 || !parts.every(p => fieldPattern.test(p));
    };

    const load = async () => {
      try {
        const res = await fetch(`/api/cron-jobs/${id.value}`);
        const data = await res.json();
        // Load core job fields
        job.name            = data.name || '';
        job.script          = data.script || '';
        job.cron_rule       = data.cron_rule || '';
        job.is_active       = Boolean(data.is_active);
        job.prevent_overlap = Boolean(data.prevent_overlap);
        // Parse params safely: expect an array or JSON string; on error, reset to empty
        let parsed;
        if (typeof data.params === 'string') {
          try {
            parsed = JSON.parse(data.params);
            if (!Array.isArray(parsed)) throw new Error('Not an array');
          } catch (e) {
            showToast('Invalid params JSON, resetting to empty array', 'error');
            parsed = [];
          }
        } else if (Array.isArray(data.params)) {
          parsed = data.params;
        } else {
          parsed = [];
        }
        job.params = parsed;
      } catch (err) {
        showToast('Failed to load job: ' + err.message, 'error');
      }
    }

    const save = async () => {
      validateCron();
      if (cronError.value) return;
      try {
        const method = isEdit.value ? 'PUT' : 'POST';
        const url = isEdit.value ? `/api/cron-jobs/${id.value}` : '/api/cron-jobs';
        // Ensure params is a valid array before saving
        if (!Array.isArray(job.params)) {
          showToast('Invalid parameters format, reset to empty array before saving', 'error');
          job.params = [];
        }
        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(job)
        });
        if (!res.ok) throw new Error(await res.text());
        showToast('Saved', 'success');
        emit('saved')
      } catch (err) {
        showToast(err.message, 'error');
      }
    }

    const addParam = () => job.params.push({ type: 'pair', key: '', value: '' });
    const removeParam = idx => job.params.splice(idx, 1);
    const cancel = () => emit('canceled')

    onMounted(() => {
      if (isEdit.value) load();
    });
    // Reload or reset form when editingJobId changes
    watch(id, newId => {
      if (newId) {
        load();
      } else {
        // reset to defaults for adding a new job
        job.name = '';
        job.script = '';
        job.cron_rule = '';
        job.is_active = true;
        job.params = [];
        job.prevent_overlap = false;
        cronError.value = false;
      }
    });
    watch(() => job.cron_rule, validateCron);

    return { job, isEdit, cronError, addParam, removeParam, save, cancel };
  }
}