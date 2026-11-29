import { toastStore } from './ToastService.js'

export default {
  name: 'ToastContainer',
  computed: {
    toasts() {
      return toastStore.toasts
    }
  },
  template: `
    <div id="toast-container">
      <div v-for="toast in toasts" :key="toast.id" class="toast" :class="toast.type">{{ toast.message }}</div>
    </div>
  `
}