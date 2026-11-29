import SmPropertyDetailPanel from './SmPropertyDetailPanel.js'

export default {
  name: 'SmPropertyModal',
  components: { SmPropertyDetailPanel },
  props: {
    item: { type: Object, default: null },
    show: { type: Boolean, default: false }
  },
  emits: ['close'],
  methods: {
    onBackdropClick(event) {
      if (event.target === event.currentTarget) {
        this.$emit('close')
      }
    }
  },
  template: `
    <div v-if="show && item" class="sc-modal-backdrop" @click="onBackdropClick">
      <div class="sc-modal" role="dialog" aria-modal="true">
        <header class="sc-modal__header">
          <div>
            <h2 class="sc-modal__title">{{ item.propertyName }}</h2>
            <p class="sc-modal__subtitle">{{ item.land?.address }}</p>
          </div>
          <button type="button" class="sc-modal__close" @click="$emit('close')" aria-label="Sulge">
            <i class="fa fa-times"></i>
          </button>
        </header>
        <div class="sc-modal__body">
          <SmPropertyDetailPanel :item="item" />
        </div>
      </div>
    </div>
  `
}
