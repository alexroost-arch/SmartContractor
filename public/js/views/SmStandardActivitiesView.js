import { ref, reactive, onMounted } from 'vue'
import SmStandardActivityTree from '../components/SmStandardActivityTree.js'

const emptyPackages = () => ({ min1: '', min2: '', base: '' })

export default {
  name: 'SmStandardActivitiesView',
  components: { SmStandardActivityTree },
  setup() {
    const loading = ref(true)
    const error = ref('')
    const groups = ref([])
    const counts = ref(null)
    const isEmpty = ref(false)
    const saving = ref(false)
    const formError = ref('')

    const modal = reactive({
      open: false,
      mode: null, // group | topic | activity-create | activity-edit
      title: '',
      subtitle: '',
      groupId: null,
      topicId: null,
      activityId: null,
      code: '',
      name: '',
      description: '',
      packages: emptyPackages()
    })

    async function loadCatalog() {
      const res = await fetch('/api/standard-activity-catalog', { credentials: 'same-origin' })
      if (!res.ok) throw new Error('API error')
      const data = await res.json()
      groups.value = data.groups || []
      counts.value = data.counts || null
      isEmpty.value = !(data.counts?.groups > 0 || data.counts?.activities > 0)
    }

    function closeModal() {
      if (saving.value) return
      modal.open = false
      formError.value = ''
    }

    function openAddGroup() {
      Object.assign(modal, {
        open: true,
        mode: 'group',
        title: 'Lisa grupp',
        subtitle: 'Ülemine TH / sektsioon (nt 210)',
        groupId: null,
        topicId: null,
        activityId: null,
        code: '',
        name: '',
        description: '',
        packages: emptyPackages()
      })
      formError.value = ''
    }

    function openAddTopic(group) {
      Object.assign(modal, {
        open: true,
        mode: 'topic',
        title: 'Lisa teema',
        subtitle: `${group.code || '—'} ${group.name}`,
        groupId: group.id,
        topicId: null,
        activityId: null,
        code: '',
        name: '',
        description: '',
        packages: emptyPackages()
      })
      formError.value = ''
    }

    function openAddActivity({ topic, group }) {
      Object.assign(modal, {
        open: true,
        mode: 'activity-create',
        title: 'Lisa tegevus',
        subtitle: `${topic.code || '—'} ${topic.name} · ${group?.name || ''}`,
        groupId: group?.id || null,
        topicId: topic.id,
        activityId: null,
        code: '',
        name: '',
        description: '',
        packages: emptyPackages()
      })
      formError.value = ''
    }

    function openEditActivity({ task, topic, group }) {
      const pkgs = task.packages || {}
      Object.assign(modal, {
        open: true,
        mode: 'activity-edit',
        title: 'Muuda tegevust',
        subtitle: topic
          ? `${topic.code || '—'} ${topic.name}`
          : `${group?.code || '—'} ${group?.name || ''}`,
        groupId: group?.id || null,
        topicId: topic?.id || null,
        activityId: task.id,
        code: '',
        name: '',
        description: task.description || '',
        packages: {
          min1: pkgs.min1 || '',
          min2: pkgs.min2 || '',
          base: pkgs.base || ''
        }
      })
      formError.value = ''
    }

    async function submitModal() {
      if (saving.value) return
      saving.value = true
      formError.value = ''
      try {
        let res
        if (modal.mode === 'group') {
          const name = modal.name.trim()
          if (!name) throw new Error('Grupi nimi on kohustuslik')
          res = await fetch('/api/standard-activity-catalog/groups', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              code: modal.code.trim() || null,
              name
            })
          })
        } else if (modal.mode === 'topic') {
          const name = modal.name.trim()
          if (!name) throw new Error('Teema nimi on kohustuslik')
          res = await fetch('/api/standard-activity-catalog/topics', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              groupId: modal.groupId,
              code: modal.code.trim() || null,
              name
            })
          })
        } else if (modal.mode === 'activity-create') {
          const description = modal.description.trim()
          if (!description) throw new Error('Tegevuse kirjeldus on kohustuslik')
          res = await fetch('/api/standard-activity-catalog/activities', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              topicId: modal.topicId,
              description,
              packages: {
                min1: modal.packages.min1.trim() || null,
                min2: modal.packages.min2.trim() || null,
                base: modal.packages.base.trim() || null
              }
            })
          })
        } else if (modal.mode === 'activity-edit') {
          const description = modal.description.trim()
          if (!description) throw new Error('Tegevuse kirjeldus on kohustuslik')
          res = await fetch(`/api/standard-activity-catalog/activities/${modal.activityId}`, {
            method: 'PATCH',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              description,
              packages: {
                min1: modal.packages.min1.trim() || null,
                min2: modal.packages.min2.trim() || null,
                base: modal.packages.base.trim() || null
              }
            })
          })
        } else {
          throw new Error('Tundmatu vorm')
        }

        if (!res.ok) {
          let msg = 'Salvestamine ebaõnnestus'
          try {
            const data = await res.json()
            if (data?.error) msg = data.error
          } catch (_) { /* ignore */ }
          throw new Error(msg)
        }

        await loadCatalog()
        modal.open = false
      } catch (err) {
        formError.value = err.message || 'Salvestamine ebaõnnestus'
      } finally {
        saving.value = false
      }
    }

    function onBackdropClick(event) {
      if (event.target === event.currentTarget) closeModal()
    }

    onMounted(async () => {
      try {
        await loadCatalog()
      } catch (err) {
        console.error(err)
        error.value = 'Standardtegevuste laadimine ebaõnnestus'
      } finally {
        loading.value = false
      }
    })

    return {
      loading,
      error,
      groups,
      counts,
      isEmpty,
      saving,
      formError,
      modal,
      openAddGroup,
      openAddTopic,
      openAddActivity,
      openEditActivity,
      closeModal,
      submitModal,
      onBackdropClick
    }
  },
  template: `
    <div>
      <header class="sc-header">
        <div>
          <h1 class="sc-header__title">Standardtegevused</h1>
          <p class="sc-header__subtitle">
            Tegevuste etalonkataloog (grupp → teema → tegevus).
            Kustutamist ei ole — saab lisada ja tegevusi muuta.
          </p>
        </div>
        <button
          type="button"
          class="sc-btn sc-btn--primary"
          :disabled="loading"
          @click="openAddGroup"
        >
          Lisa grupp
        </button>
      </header>

      <p v-if="loading" class="sc-muted">Laen standardtegevusi...</p>
      <p v-else-if="error" class="sc-error">{{ error }}</p>

      <template v-else>
        <dl v-if="counts" class="sc-dl sc-dl--compact sc-evs-summary">
          <div><dt>Gruppe</dt><dd>{{ counts.groups || 0 }}</dd></div>
          <div><dt>Teemasid</dt><dd>{{ counts.topics || 0 }}</dd></div>
          <div><dt>Tegevusi</dt><dd>{{ counts.activities || 0 }}</dd></div>
        </dl>

        <p v-if="isEmpty" class="sc-muted">
          Tegevuste kataloog on tühi. Alusta grupi lisamisest.
        </p>

        <section class="sc-object-section">
          <p class="sc-muted" style="margin-bottom: 1rem">
            Sagedus veerus on baaspakett (H); min1/min2 on salvestatud eraldi.
          </p>
          <SmStandardActivityTree
            :groups="groups"
            @add-topic="openAddTopic"
            @add-activity="openAddActivity"
            @edit-activity="openEditActivity"
          />
        </section>
      </template>

      <div
        v-if="modal.open"
        class="sc-modal-backdrop"
        @click="onBackdropClick"
      >
        <div class="sc-modal sc-modal--narrow" role="dialog" aria-modal="true">
          <header class="sc-modal__header">
            <div>
              <h2 class="sc-modal__title">{{ modal.title }}</h2>
              <p v-if="modal.subtitle" class="sc-modal__subtitle">{{ modal.subtitle }}</p>
            </div>
            <button
              type="button"
              class="sc-modal__close"
              :disabled="saving"
              @click="closeModal"
              aria-label="Sulge"
            >
              ×
            </button>
          </header>

          <div class="sc-modal__body">
            <p v-if="formError" class="sc-error" style="margin-bottom: 0.75rem">{{ formError }}</p>

            <div
              v-if="modal.mode === 'group' || modal.mode === 'topic'"
              class="sc-form-stack"
            >
              <label class="sc-field">
                <span class="sc-field__label">Kood</span>
                <input v-model="modal.code" class="sc-input" type="text" maxlength="50" placeholder="nt 210" />
              </label>
              <label class="sc-field sc-field--grow">
                <span class="sc-field__label">Nimi</span>
                <input v-model="modal.name" class="sc-input" type="text" maxlength="255" required />
              </label>
            </div>

            <div
              v-else-if="modal.mode === 'activity-create' || modal.mode === 'activity-edit'"
              class="sc-form-stack"
            >
              <label class="sc-field sc-field--grow">
                <span class="sc-field__label">Kirjeldus</span>
                <textarea
                  v-model="modal.description"
                  class="sc-input sc-textarea"
                  rows="4"
                  required
                ></textarea>
              </label>
              <div class="sc-form-row">
                <label class="sc-field">
                  <span class="sc-field__label">min1</span>
                  <input v-model="modal.packages.min1" class="sc-input" type="text" maxlength="500" />
                </label>
                <label class="sc-field">
                  <span class="sc-field__label">min2</span>
                  <input v-model="modal.packages.min2" class="sc-input" type="text" maxlength="500" />
                </label>
                <label class="sc-field">
                  <span class="sc-field__label">baas (H)</span>
                  <input v-model="modal.packages.base" class="sc-input" type="text" maxlength="500" placeholder="nt 1 x aastas" />
                </label>
              </div>
            </div>

            <div class="sc-modal__actions">
              <button
                type="button"
                class="sc-btn sc-btn--ghost"
                :disabled="saving"
                @click="closeModal"
              >
                Tühista
              </button>
              <button
                type="button"
                class="sc-btn sc-btn--primary"
                :disabled="saving"
                @click="submitModal"
              >
                {{ saving ? 'Salvestan…' : 'Salvesta' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
}
