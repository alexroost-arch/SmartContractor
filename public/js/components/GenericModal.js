import { defineComponent } from 'vue';

export default defineComponent({
  name: 'GenericModal',
  props: {
    show: { type: Boolean, default: false },
    title: { type: String, default: '' }
  },
  emits: ['close'],
  template: `
    <div class="modal" :class="{ hidden: !show }" @click.self="$emit('close')">
      <div class="modal-content">
        <button type="button" class="modal-close" @click="$emit('close')">&times;</button>
        <div class="modal-header">
          <h5 class="modal-title">{{ title }}</h5>
        </div>
        <div class="modal-body">
          <slot></slot>
        </div>
        <div class="modal-footer">
          <slot name="footer"></slot>
        </div>
      </div>
    </div>
  `
});