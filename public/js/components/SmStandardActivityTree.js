export default {
  name: 'SmStandardActivityTree',
  props: {
    groups: { type: Array, default: () => [] }
  },
  emits: ['add-topic', 'add-activity', 'edit-activity'],
  methods: {
    topicActivityCount(topic) {
      return topic.activities?.length || 0
    },
    groupActivityCount(group) {
      let total = group.activities?.length || 0
      for (const topic of group.topics || []) {
        total += this.topicActivityCount(topic)
      }
      return total
    },
    onAddTopic(event, group) {
      event.preventDefault()
      event.stopPropagation()
      this.$emit('add-topic', group)
    },
    onAddActivity(event, topic, group) {
      event.preventDefault()
      event.stopPropagation()
      this.$emit('add-activity', { topic, group })
    },
    onEditActivity(task, topic, group) {
      this.$emit('edit-activity', { task, topic, group })
    }
  },
  template: `
    <div v-if="groups?.length" class="sc-systems-accordion">
      <details
        v-for="group in groups"
        :key="'act-group-' + group.id"
        class="sc-system-details"
      >
        <summary class="sc-system-details__summary">
          <span class="sc-system-card__code">{{ group.code || '—' }}</span>
          <span class="sc-system-card__category">{{ group.name }}</span>
          <span class="sc-system-details__meta">
            {{ (group.topics || []).length }} teemat ·
            {{ groupActivityCount(group) }} tegevust
          </span>
          <button
            type="button"
            class="sc-btn sc-btn--ghost sc-btn--tiny"
            @click="onAddTopic($event, group)"
          >
            Lisa teema
          </button>
        </summary>

        <div class="sc-system-details__body">
          <div v-if="group.activities?.length" class="sc-maintenance-block">
            <h5 class="sc-maintenance-block__title">Grupi tegevused ({{ group.activities.length }})</h5>
            <div class="sc-maintenance-list">
              <article
                v-for="task in group.activities"
                :key="'group-act-' + task.id"
                class="sc-activity-row"
              >
                <p class="sc-activity-row__text">{{ task.description }}</p>
                <div class="sc-activity-row__aside">
                  <span class="sc-activity-row__freq">{{ task.frequencyLabel || '—' }}</span>
                  <button
                    type="button"
                    class="sc-btn sc-btn--ghost sc-btn--tiny"
                    @click="onEditActivity(task, null, group)"
                  >
                    Muuda
                  </button>
                </div>
              </article>
            </div>
          </div>

          <div
            v-if="!(group.topics || []).length && !(group.activities || []).length"
            class="sc-muted"
          >
            Teemasid ega tegevusi pole.
          </div>

          <details
            v-for="topic in group.topics || []"
            :key="'act-topic-' + topic.id"
            class="sc-subsystem-details"
          >
            <summary class="sc-subsystem-details__summary">
              <span class="sc-subsystem-details__name">
                <span v-if="topic.code" class="sc-system-card__code">{{ topic.code }}</span>
                {{ topic.name }}
              </span>
              <span class="sc-subsystem-details__meta">
                {{ topicActivityCount(topic) }} tegevust
              </span>
              <button
                type="button"
                class="sc-btn sc-btn--ghost sc-btn--tiny"
                @click="onAddActivity($event, topic, group)"
              >
                Lisa tegevus
              </button>
            </summary>

            <div class="sc-subsystem-details__body">
              <div v-if="topic.activities?.length" class="sc-maintenance-list">
                <article
                  v-for="task in topic.activities"
                  :key="'topic-act-' + task.id"
                  class="sc-activity-row"
                >
                  <p class="sc-activity-row__text">{{ task.description }}</p>
                  <div class="sc-activity-row__aside">
                    <span class="sc-activity-row__freq">{{ task.frequencyLabel || '—' }}</span>
                    <button
                      type="button"
                      class="sc-btn sc-btn--ghost sc-btn--tiny"
                      @click="onEditActivity(task, topic, group)"
                    >
                      Muuda
                    </button>
                  </div>
                </article>
              </div>
              <p v-else class="sc-muted">Tegevusi pole. Lisa esimene ülal.</p>
            </div>
          </details>
        </div>
      </details>
    </div>
  `
}
