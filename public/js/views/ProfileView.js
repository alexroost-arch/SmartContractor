import { ref, reactive, computed, onMounted } from 'vue';
import GenericModal from '../components/GenericModal.js';
import { showToast } from '../components/ToastService.js';

export default {
  name: 'ProfileView',
  components: { GenericModal },
  template: `
    <GenericModal :show="showModal" title="Profile" @close="closeModal">
      <form @submit.prevent="saveProfile">
        <div class="mb-3">
          <label class="form-label">Name</label>
          <input v-model="form.name" type="text" class="form-control" required />
        </div>
        <div class="mb-3">
          <label class="form-label">Email</label>
          <input v-model="form.email" type="email" class="form-control" required />
        </div>
        <div class="mb-3">
          <label class="form-label">Phone</label>
          <input v-model="form.phone" type="text" class="form-control" />
        </div>
        <div class="mb-3">
          <label class="form-label">New Password</label>
          <input v-model="form.password" type="password" class="form-control" placeholder="(leave blank to keep)" />
          <div v-if="passwordErrors.length" class="text-danger small">
            <div v-for="err in passwordErrors" :key="err">{{ err }}</div>
          </div>
        </div>
        <div class="mb-3">
          <label class="form-label">Confirm Password</label>
          <input v-model="form.confirmPassword" type="password" class="form-control" placeholder="(leave blank to keep)" />
        </div>
        <div class="text-end">
          <button type="button" class="btn btn-secondary me-2" @click="closeModal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save</button>
        </div>
      </form>
    </GenericModal>
  `,
  setup() {
    const showModal = ref(true);
    const form = reactive({
      id: null,
      name: '',
      email: '',
      phone: '',
      role_id: null,
      status: 'active',
      password: '',
      confirmPassword: ''
    });
    const validatePassword = pwd => {
      const errors = [];
      if (pwd && pwd.length < 8) errors.push('Must be at least 8 characters');
      if (pwd && !/[A-Z]/.test(pwd)) errors.push('Must include an uppercase letter');
      if (pwd && !/[a-z]/.test(pwd)) errors.push('Must include a lowercase letter');
      if (pwd && !/[0-9]/.test(pwd)) errors.push('Must include a digit');
      if (pwd && !/[!@#$%^&*(),.?"{}|<>]/.test(pwd)) errors.push('Must include a special character');
      return errors;
    };
    const passwordErrors = computed(() => validatePassword(form.password));

    const fetchProfile = async () => {
      try {
        const meRes = await fetch('/api/me');
        if (!meRes.ok) throw new Error('Failed to load user');
        const me = await meRes.json();
        const accRes = await fetch(`/api/accounts/${me.user.id}`);
        if (!accRes.ok) throw new Error('Failed to load profile');
        const data = await accRes.json();
        Object.assign(form, data);
      } catch (err) {
        showToast(err.message, 'error');
        closeModal();
      }
    };

    const saveProfile = async () => {
      if (form.password && form.password !== form.confirmPassword) {
        showToast('Passwords do not match', 'error');
        return;
      }
      if (passwordErrors.value.length) {
        showToast(passwordErrors.value.join('; '), 'error');
        return;
      }
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone,
        role_id: form.role_id,
        status: form.status
      };
      if (form.password) payload.password = form.password;
      try {
        const res = await fetch(`/api/accounts/${form.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message || 'Save failed');
        }
        showToast('Profile updated', 'success');
        closeModal();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };

    const closeModal = () => {
      showModal.value = false;
      history.back();
    };

    onMounted(fetchProfile);
    return { showModal, form, passwordErrors, saveProfile, closeModal };
  }
};