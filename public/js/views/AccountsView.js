import { ref, reactive, computed, onMounted } from 'vue';
import Loader from '../components/Loader.js';
import countries from '../utils/countries.js';

export default {
  name: 'AccountsView',
  components: { Loader },
  template: `
    <div>
      <div id="toast-container"></div>
      <div class="container">
        <Loader :show="loading" />
        <div class="d-flex justify-content-between align-items-center mb-3">
          <div>
            <button class="btn btn-sm btn-outline-secondary me-2" @click="toggleFilters">
              <i :class="showFilters ? 'fa fa-chevron-up' : 'fa fa-filter'"></i> Filters
            </button>
            <button class="btn btn-sm btn-outline-secondary" :disabled="!filtersDirty" @click="clearFilters()">Clear</button>
          </div>
          <button v-if="isAdmin" class="btn btn-sm btn-primary" @click="openForm()">Add Account</button>
        </div>
        <div v-show="showFilters" class="row g-2 align-items-end mb-3">
          <div class="col-auto">
            <input v-model="filterEmail" placeholder="Email" class="form-control form-control-sm" />
          </div>
          <div class="col-auto">
            <select v-model="filterRole" class="form-select form-select-sm">
              <option value="">All Roles</option>
              <option v-for="r in roles" :key="r.id" :value="r.name">{{ r.name }}</option>
            </select>
          </div>
          <div class="col-auto">
            <select v-model="filterStatus" class="form-select form-select-sm">
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
        <table class="table table-striped table-hover">
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
          <tr v-for="a in filteredAccounts" :key="a.id" @click="openForm(a)" style="cursor:pointer;">
            <td>{{ a.id }}</td>
            <td>{{ a.name }}</td>
            <td>{{ a.email }}</td>
            <td>{{ a.role }}</td>
            <td>{{ a.status }}</td>
            <td>
              <button class="btn btn-sm btn-info ms-2" @click.stop="viewLoginLogs(a.id, a.name)">Logs</button>
              <button v-if="isAdmin" class="btn btn-sm btn-danger ms-2" @click.stop="deleteAccount(a.id)">Delete</button>
              <button v-if="isAdmin && a.status !== 'active'" class="btn btn-sm btn-warning ms-2" @click.stop="resendInvite(a.id)">Resend Invite</button>
              <button v-if="isAdmin && a.status === 'active'" class="btn btn-sm btn-warning ms-2" @click.stop="resetPassword(a.id)">Reset Password</button>
            </td>
          </tr>
          </tbody>
        </table>
        <div class="modal fade" tabindex="-1" :class="{ show: showModal }" :style="showModal ? 'display: block;' : ''" @click.self="closeForm">
          <div class="modal-dialog">
            <div class="modal-content">
              <div class="modal-header">
                <h5 class="modal-title">{{ form.id ? 'Edit Account' : 'Add Account' }}</h5>
                <button type="button" class="btn-close" @click="closeForm"></button>
              </div>
              <div class="modal-body">
                <form @submit.prevent="saveAccount">
                  <div v-if="!form.id" class="mb-3">
                    <div class="form-check form-check-inline">
                      <input class="form-check-input" type="radio" id="invite-manual" v-model="form.invite" :value="false">
                      <label class="form-check-label" for="invite-manual">Set password manually</label>
                    </div>
                    <div class="form-check form-check-inline">
                      <input class="form-check-input" type="radio" id="invite-email" v-model="form.invite" :value="true">
                      <label class="form-check-label" for="invite-email">Send invitation email</label>
                    </div>
                  </div>
                  <div v-if="!form.invite" class="mb-3">
                    <label for="acct-password" class="form-label">Password</label>
                    <input id="acct-password" v-model="form.password" type="password" class="form-control" placeholder="(leave blank to keep)">
                    <div v-if="passwordErrors.length" class="text-danger small">
                      <div v-for="err in passwordErrors" :key="err">{{ err }}</div>
                    </div>
                  </div>
                  <div class="mb-3">
                    <label for="acct-name" class="form-label">Name</label>
                    <input id="acct-name" v-model="form.name" type="text" class="form-control" required>
                  </div>
                  <div class="mb-3">
                    <label for="acct-email" class="form-label">Email</label>
                    <input id="acct-email" v-model="form.email" type="email" class="form-control" required>
                  </div>
                  <div class="mb-3">
                    <label for="acct-phone" class="form-label">Phone</label>
                    <input id="acct-phone" v-model="form.phone" type="text" class="form-control">
                  </div>
                  <div class="mb-3">
                    <label for="acct-country" class="form-label">Country</label>
                    <input id="acct-country" v-model="form.country_code" list="country-list" type="text" class="form-control" placeholder="Select country">
                    <datalist id="country-list">
                      <option v-for="c in countries" :key="c.code" :value="c.code" :label="c.name"></option>
                    </datalist>
                  </div>
                  <div class="mb-3">
                    <label for="acct-role" class="form-label">Role</label>
                    <select id="acct-role" v-model="form.role_id" class="form-select">
                      <option v-for="r in roles" :key="r.id" :value="r.id">{{ r.name }}</option>
                    </select>
                  </div>
                  <div class="mb-3">
                    <label for="acct-status" class="form-label">Status</label>
                    <select id="acct-status" v-model="form.status" class="form-select">
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                  <div class="text-end">
                    <button type="button" class="btn btn-secondary me-2" @click="closeForm">Cancel</button>
                    <button type="submit" class="btn btn-primary" :disabled="passwordErrors.length">Save</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-backdrop fade" :class="{ show: showModal }" v-if="showModal"></div>
      </div>
    </div>
  `,
  setup() {
    const accounts = ref([]);
    const filterEmail = ref('');
    const filterRole = ref('');
    const filterStatus = ref('');
    const showModal = ref(false);
    const loading = ref(false);
    const showFilters = ref(false);
    const filtersDirty = computed(() => Boolean(filterEmail.value || filterRole.value || filterStatus.value));
    const toggleFilters = () => { showFilters.value = !showFilters.value; };
    const form = reactive({ id: null, name: '', password: '', email: '', phone: '', country_code: '', role_id: null, status: 'active', invite: false });

    const roles = ref([]);
    const currentUser = ref(null);
    const isAdmin = computed(() => currentUser.value && currentUser.value.user && currentUser.value.user.role === 'admin');
    const toastContainer = ref(null);
    const showToast = (msg, type = 'info', dur = 3000) => {
      const t = document.createElement('div');
      t.classList.add('toast', type);
      t.textContent = msg;
      toastContainer.value.appendChild(t);
      setTimeout(() => t.remove(), type === 'error' ? 10000 : dur);
    };

    const fetchAccounts = async () => {
      loading.value = true;
      try {
        const res = await fetch('/api/accounts');
        if (!res.ok) throw new Error('Failed to load accounts');
        accounts.value = await res.json();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        loading.value = false;
      }
    };

    const fetchRoles = async () => {
      loading.value = true;
      try {
        const res = await fetch('/api/roles');
        if (!res.ok) throw new Error('Failed to load roles');
        roles.value = await res.json();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        loading.value = false;
      }
    };

    const filteredAccounts = computed(() => {
      return accounts.value.filter(a => {
        return (
          a.email.toLowerCase().includes(filterEmail.value.toLowerCase()) &&
          (!filterRole.value || a.role === filterRole.value) &&
          (!filterStatus.value || a.status === filterStatus.value)
        );
      });
    });

    const clearFilters = () => {
      filterEmail.value = '';
      filterRole.value = '';
      filterStatus.value = '';
    };

    const openForm = account => {
      if (account) {
        form.id = account.id;
        form.name = account.name || '';
        form.password = '';
        form.invite = false;
        form.email = account.email || '';
        form.phone = account.phone || '';
        form.country_code = account.country_code || '';
        form.role_id = account.role_id;
        form.status = account.status;
      } else {
        form.id = null;
        form.name = '';
        form.password = '';
        form.email = '';
        form.phone = '';
        form.country_code = '';
        // default to 'salesman' role if present
        const salesmanRole = roles.value.find(r => r.name === 'salesman');
        form.role_id = salesmanRole ? salesmanRole.id : null;
        form.status = 'active';
        form.invite = false;
      }
      showModal.value = true;
    };

    const closeForm = () => {
      showModal.value = false;
    };

    const saveAccount = async () => {
      try {
        let res;
        if (!form.id && form.invite) {
          res = await fetch('/api/accounts/invite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: form.name, email: form.email, phone: form.phone, country_code: form.country_code, role_id: form.role_id }),
          });
        } else {
          const method = form.id ? 'PUT' : 'POST';
          const url = form.id ? `/api/accounts/${form.id}` : '/api/accounts';
          const payload = { name: form.name, email: form.email, phone: form.phone, country_code: form.country_code, role_id: form.role_id, status: form.status };
          if (form.password) payload.password = form.password;
          res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        }
        if (!res.ok) throw new Error('Save failed');
        await fetchAccounts();
        closeForm();
        showToast('Saved successfully', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };

    const deleteAccount = async id => {
      if (!confirm('Delete account?')) return;
      try {
        const res = await fetch(`/api/accounts/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Delete failed');
        await fetchAccounts();
        showToast('Deleted', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
    const resendInvite = async id => {
      if (!confirm('Resend invitation?')) return;
      try {
        const res = await fetch(`/api/accounts/${id}/invite`, { method: 'POST' });
        if (!res.ok) throw new Error('Resend failed');
        showToast('Invitation resent', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
    const resetPassword = async id => {
      if (!confirm('Send password reset link?')) return;
      try {
        const res = await fetch(`/api/accounts/${id}/password-reset`, { method: 'POST' });
        if (!res.ok) throw new Error('Reset failed');
        showToast('Password reset link sent', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };

    const viewLoginLogs = (accountId, accountName) => {
      // Navigate to login logs view with account ID parameter
      window.location.href = `/account-login-logs/${accountId}?accountName=${encodeURIComponent(accountName)}`;
    };

    // Password strength validation
    const validatePassword = pwd => {
      const errors = [];
      if (pwd.length < 8) errors.push('Must be at least 8 characters');
      if (!/[A-Z]/.test(pwd)) errors.push('Must include an uppercase letter');
      if (!/[a-z]/.test(pwd)) errors.push('Must include a lowercase letter');
      if (!/[0-9]/.test(pwd)) errors.push('Must include a digit');
      if (!/[!@#$%^&*(),.?":{}|<>]/.test(pwd)) errors.push('Must include a special character');
      return errors;
    };
    const passwordErrors = computed(() => (form.password ? validatePassword(form.password) : []));

    onMounted(() => {
      toastContainer.value = document.getElementById('toast-container');
      fetchAccounts();
      fetchRoles();
      // load current user info
      fetch('/api/me')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(data => { currentUser.value = data; })
        .catch(() => {});
    });

    return {
      filterEmail, filterRole, filterStatus, filteredAccounts,
      showModal, form, openForm, closeForm, saveAccount,
      deleteAccount, clearFilters, resendInvite, resetPassword, viewLoginLogs,
      passwordErrors, roles, isAdmin, countries,
      loading, showFilters, filtersDirty, toggleFilters
    };
  },
};
