export default {
  name: 'Loader',
  props: {
    show: { type: Boolean, default: false }
  },
  template: `
    <div v-if="show" class="loader-overlay">
      <div class="spinner-border text-primary" role="status">
        <span class="visually-hidden">Loading...</span>
      </div>
    </div>
  `
}