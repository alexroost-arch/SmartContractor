import { ref, reactive, computed, onMounted } from 'vue';
import { showToast } from '../components/ToastService.js';
import GenericModal from '../components/GenericModal.js';
import Loader from '../components/Loader.js';
import Pager from '../components/Pager.js';

export default {
  name: 'RolesView',
  components: { GenericModal, Loader, Pager },
  template: `
    <div class="container my-4">
      <h1 class="mb-3">Roles & Permissions</h1>
      <Loader :show="loading" />

      <!-- Actions toolbar -->
      <div class="btn-toolbar mb-3" role="toolbar">
        <div class="btn-group" role="group">
          <button v-if="canManageRoles" class="btn btn-primary btn-sm" @click="openRoleForm()">Add Role</button>
        </div>
      </div>

      <table class="table table-striped table-hover">
        <thead>
          <tr>
            <th>Name</th>
            <th>Users</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="role in roles" :key="role.id" @click="openRoleForm(role)" style="cursor:pointer;">
            <td><strong>{{ role.name }}</strong></td>
            <td>{{ role.user_count || 0 }}</td>
            <td>
              <button v-if="canManageRoles && role.name !== 'admin'" class="btn btn-sm btn-danger me-2" @click.stop="deleteRole(role.id)">Delete</button>
              <button v-if="role.name !== 'admin'" class="btn btn-sm btn-info" @click.stop="openPermModal(role)">Permissions</button>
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

      <GenericModal :show="showRoleModal" :title="formRole.id ? 'Edit Role' : 'Add Role'" @close="closeRoleForm">
        <form @submit.prevent="saveRole">
          <div class="mb-2">
            <label class="form-label">Role Name</label>
            <input v-model="formRole.name" type="text" class="form-control" required :readonly="formRole.name==='admin'">
          </div>
          <div class="text-end">
            <button type="button" class="btn btn-secondary me-2" @click="closeRoleForm">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              {{ saving ? 'Saving...' : 'Save' }}
            </button>
          </div>
        </form>
      </GenericModal>

      <GenericModal :show="showPermModal" :title="\`Permissions for \${activeRole?.name || ''}\`" @close="closePermModal">
        <div v-for="page in permRegistry" :key="page.key" class="mb-3">
          <div class="fw-bold">{{ page.menu }} - {{ page.name }}</div>
          <div class="form-check form-check-inline" v-for="act in page.actions" :key="act.key">
            <input class="form-check-input" type="checkbox" :id="'perm-'+act.key" :value="act.key" v-model="rolePerms">
            <label class="form-check-label" :for="'perm-'+act.key">{{ act.name }}</label>
          </div>
        </div>
        <div class="text-end">
          <button class="btn btn-secondary me-2" @click="closePermModal">Cancel</button>
          <button class="btn btn-primary" @click="saveRolePerms" :disabled="savingPerms">
            {{ savingPerms ? 'Saving...' : 'Save Permissions' }}
          </button>
        </div>
      </GenericModal>
    </div>
  `,
  setup() {
    const roles = ref([]);
    const loading = ref(false);
    const saving = ref(false);
    const savingPerms = ref(false);
    const formRole = reactive({ id: null, name: '' });
    const showRoleModal = ref(false);
    const permRegistry = ref([]);
    const rolePerms = ref([]);
    const activeRole = ref(null);
    const showPermModal = ref(false);
    const pagination = reactive({ page: 1, limit: 50, total: 0, totalPages: 0 });

    const fetchRoles = async () => {
      if (loading.value) return;
      loading.value = true;
      try {
        const params = new URLSearchParams({
          page: pagination.page,
          limit: pagination.limit
        });

        const res = await fetch(`/api/roles?${params}`, { credentials: 'same-origin' });
        if (!res.ok) throw new Error(`Failed to fetch roles: ${res.statusText}`);
        const data = await res.json();

        if (Array.isArray(data)) {
          // Legacy API format without pagination
          roles.value = data;
          pagination.total = data.length;
          pagination.totalPages = Math.ceil(data.length / pagination.limit);
        } else {
          // New API format with pagination
          roles.value = data.data || data;
          pagination.total = data.total || data.length;
          pagination.totalPages = data.totalPages || Math.ceil(data.total / pagination.limit);
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        loading.value = false;
      }
    };

    // Pagination handlers
    const onPageChange = (page) => {
      pagination.page = page;
      fetchRoles();
    };

    const onPageSizeChange = (pageSize) => {
      pagination.limit = pageSize;
      pagination.page = 1;
      fetchRoles();
    };

    const fetchPermRegistry = async () => {
      try {
        const res = await fetch('/api/permissions', { credentials: 'same-origin' });
        if (!res.ok) throw new Error('Failed to load permissions');
        const data = await res.json();
        permRegistry.value = data.pages.map(p => ({
          ...p,
          actions: data.actions[p.key] || []
        }));
      } catch (err) {
        showToast(err.message, 'error');
      }
    };

    const fetchRolePerms = async (role) => {
      try {
        const res = await fetch(`/api/roles/${role.id}/permissions`, { credentials: 'same-origin' });
        if (!res.ok) throw new Error('Failed to load role permissions');
        rolePerms.value = await res.json();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };

    const openRoleForm = (role) => {
      if (role) Object.assign(formRole, { id: role.id, name: role.name });
      else Object.assign(formRole, { id: null, name: '' });
      showRoleModal.value = true;
    };

    const closeRoleForm = () => {
      showRoleModal.value = false;
      saving.value = false;
    };

    const saveRole = async () => {
      saving.value = true;
      const url = formRole.id ? `/api/roles/${formRole.id}` : '/api/roles';
      const method = formRole.id ? 'PUT' : 'POST';

      try {
        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ name: formRole.name })
        });

        if (!res.ok) {
          let errMsg = `${res.status} ${res.statusText}`;
          try {
            const data = await res.json();
            errMsg = data.message || errMsg;
          } catch {}
          throw new Error(errMsg);
        }

        showToast('Role saved', 'success');
        closeRoleForm();
        fetchRoles();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        saving.value = false;
      }
    };

    const deleteRole = async (id) => {
      if (!confirm('Delete this role?')) return;
      await fetch(`/api/roles/${id}`, { method: 'DELETE', credentials: 'same-origin' });
      fetchRoles();
    };

    const openPermModal = async (role) => {
      activeRole.value = role;
      await fetchPermRegistry();
      await fetchRolePerms(role);
      showPermModal.value = true;
    };

    const closePermModal = () => {
      showPermModal.value = false;
      rolePerms.value = [];
      activeRole.value = null;
      savingPerms.value = false;
    };

    const saveRolePerms = async () => {
      savingPerms.value = true;
      try {
        const res = await fetch(`/api/roles/${activeRole.value.id}/permissions`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ permissions: rolePerms.value })
        });

        if (!res.ok) {
          let errMsg = `${res.status} ${res.statusText}`;
          try {
            const data = await res.json();
            errMsg = data.message || errMsg;
          } catch {}
          throw new Error(errMsg);
        }

        showToast('Permissions updated', 'success');
        closePermModal();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        savingPerms.value = false;
      }
    };

    onMounted(async () => {
      await fetchRoles();
      // Load current user info
      fetch('/api/me')
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(data => { currentUser.value = data; })
        .catch(() => {});
    });

    const currentUser = ref(null);
    const canManageRoles = computed(() => currentUser.value && currentUser.value.user && currentUser.value.user.role === 'admin');

    return {
      roles, loading, saving, savingPerms, formRole, showRoleModal, permRegistry, rolePerms, activeRole,
      showPermModal, openRoleForm, closeRoleForm, saveRole, deleteRole,
      openPermModal, closePermModal, saveRolePerms, canManageRoles, pagination,
      currentUser, onPageChange, onPageSizeChange
    };
  },
};