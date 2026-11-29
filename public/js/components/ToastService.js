import { reactive } from 'vue'

export const toastStore = reactive({ toasts: [] })

export function showToast(message, type = 'info', duration = 4000) {
  const id = Date.now() + Math.random()
  toastStore.toasts.push({ id, message, type })
  const timeout = type === 'error' ? 10000 : duration
  setTimeout(() => {
    const idx = toastStore.toasts.findIndex(t => t.id === id)
    if (idx !== -1) toastStore.toasts.splice(idx, 1)
  }, timeout)
}