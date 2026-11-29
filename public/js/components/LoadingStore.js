import { reactive, computed } from 'vue'

// Global loading state for fetch requests
export const loadingState = reactive({ count: 0 })
export const isLoading = computed(() => loadingState.count > 0)