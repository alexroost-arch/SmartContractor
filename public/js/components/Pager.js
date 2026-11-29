import { defineComponent, ref, watch } from 'vue'

export default defineComponent({
  name: 'Pager',
  props: {
    page: { type: Number, required: true },
    totalPages: { type: Number, required: true },
    pageSize: { type: Number, required: true },
    pageSizeOptions: {
      type: Array,
      default: () => [25, 50, 100]
    }
  },
  emits: ['page-change', 'page-size-change'],
  setup(props, { emit }) {
    const localSize = ref(props.pageSize)
    watch(() => props.pageSize, v => { localSize.value = v })
    function onSizeChange() {
      emit('page-size-change', localSize.value)
    }
    return { localSize, onSizeChange }
  },
  template: `
    <div class="d-flex align-items-center justify-content-start mb-3 small">
      <label class="me-2 mb-0">Page size:</label>
      <select v-model.number="localSize"
              @change="onSizeChange"
              class="form-select form-select-sm me-3"
              style="width:auto">
        <option v-for="opt in pageSizeOptions" :key="opt">{{ opt }}</option>
      </select>
      <button class="btn btn-secondary btn-sm me-2"
              :disabled="page <= 1"
              @click="$emit('page-change', page - 1)">
        Prev
      </button>
      <button class="btn btn-secondary btn-sm me-3"
              :disabled="page >= totalPages"
              @click="$emit('page-change', page + 1)">
        Next
      </button>
      <span>Page {{ page }} / {{ totalPages }}</span>
    </div>
  `
})