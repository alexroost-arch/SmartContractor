export default {
  name: 'SmStandardSystemsAccordion',
  props: {
    systems: { type: Array, default: () => [] },
    title: { type: String, default: 'Süsteemid' },
    showActivities: { type: Boolean, default: true }
  },
  methods: {
    deviceCount(system) {
      return (system.subsystems || []).reduce(
        (sum, sub) => sum + (sub.devices?.length || 0),
        0
      )
    },
    activityCount(system) {
      let total = system.activities?.length || 0
      for (const sub of system.subsystems || []) {
        total += sub.activities?.length || 0
        for (const device of sub.devices || []) {
          total += device.activities?.length || 0
        }
      }
      return total
    }
  },
  template: `
    <div v-if="systems?.length" class="sc-systems-block">
      <h4 class="sc-systems-block__title">{{ title }} ({{ systems.length }})</h4>
      <div class="sc-systems-accordion">
        <details
          v-for="system in systems"
          :key="'std-sys-' + system.id"
          class="sc-system-details"
        >
          <summary class="sc-system-details__summary">
            <span class="sc-system-card__code">EVS {{ system.evsCode || '—' }}</span>
            <span class="sc-system-card__category">{{ system.name }}</span>
            <span class="sc-system-details__meta">
              {{ (system.subsystems || []).length }} allsüsteemi ·
              {{ deviceCount(system) }} seadet
              <template v-if="showActivities"> · {{ activityCount(system) }} tegevust</template>
            </span>
          </summary>

          <div class="sc-system-details__body">
            <dl class="sc-dl sc-dl--compact sc-system-meta">
              <div v-if="system.isOnLand"><dt>Paiknemine</dt><dd>Kinnistul</dd></div>
              <div v-else-if="system.isInBuilding"><dt>Paiknemine</dt><dd>Hoones / rajatises</dd></div>
            </dl>

            <div v-if="showActivities && system.activities?.length" class="sc-maintenance-block">
              <h5 class="sc-maintenance-block__title">Süsteemi tegevused ({{ system.activities.length }})</h5>
              <div class="sc-maintenance-list">
                <article
                  v-for="task in system.activities"
                  :key="'sys-act-' + task.id"
                  class="sc-activity-row"
                >
                  <p class="sc-activity-row__text">{{ task.description }}</p>
                  <span class="sc-activity-row__freq">{{ task.frequency || '—' }}</span>
                </article>
              </div>
            </div>

            <div
              v-if="!system.subsystems?.length && !(showActivities && system.activities?.length)"
              class="sc-muted"
            >
              Allsüsteeme pole.
            </div>

            <details
              v-for="subsystem in system.subsystems || []"
              :key="'std-sub-' + subsystem.id"
              class="sc-subsystem-details"
            >
              <summary class="sc-subsystem-details__summary">
                <span class="sc-subsystem-details__name">{{ subsystem.name }}</span>
                <span class="sc-subsystem-details__meta">
                  {{ (subsystem.devices || []).length }} seadet
                  <template v-if="showActivities"> · {{ (subsystem.activities || []).length }} tegevust</template>
                </span>
              </summary>

              <div class="sc-subsystem-details__body">
                <div v-if="showActivities && subsystem.activities?.length" class="sc-maintenance-block">
                  <h5 class="sc-maintenance-block__title">Allsüsteemi tegevused ({{ subsystem.activities.length }})</h5>
                  <div class="sc-maintenance-list">
                    <article
                      v-for="task in subsystem.activities"
                      :key="'sub-act-' + task.id"
                      class="sc-activity-row"
                    >
                      <p class="sc-activity-row__text">{{ task.description }}</p>
                      <span class="sc-activity-row__freq">{{ task.frequency || '—' }}</span>
                    </article>
                  </div>
                </div>

                <div
                  v-if="!subsystem.devices?.length && !(showActivities && subsystem.activities?.length)"
                  class="sc-muted"
                >
                  Seadmeid pole.
                </div>

                <details
                  v-for="device in subsystem.devices || []"
                  :key="'std-dev-' + device.id"
                  class="sc-device-details sc-device-details--nested"
                >
                  <summary class="sc-device-details__summary">{{ device.name }}</summary>
                  <dl
                    v-if="device.parameters?.length"
                    class="sc-dl sc-dl--compact sc-device-details__body"
                  >
                    <div
                      v-for="param in device.parameters"
                      :key="'param-' + device.id + '-' + param.id"
                    >
                      <dt>{{ param.name }}</dt>
                      <dd>{{ param.value || '–' }}</dd>
                    </div>
                  </dl>
                  <template v-if="showActivities">
                    <div v-if="device.activities?.length" class="sc-maintenance-block">
                      <h5 class="sc-maintenance-block__title">Seadme tegevused ({{ device.activities.length }})</h5>
                      <div class="sc-maintenance-list">
                        <article
                          v-for="task in device.activities"
                          :key="'dev-act-' + task.id"
                          class="sc-activity-row"
                        >
                          <p class="sc-activity-row__text">{{ task.description }}</p>
                          <span class="sc-activity-row__freq">{{ task.frequency || '—' }}</span>
                        </article>
                      </div>
                    </div>
                    <p v-else class="sc-muted">Seadme tegevusi pole.</p>
                  </template>
                </details>
              </div>
            </details>
          </div>
        </details>
      </div>
    </div>
  `
}
