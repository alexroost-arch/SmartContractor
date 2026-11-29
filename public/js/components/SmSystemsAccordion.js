import {
  groupSystemDevices,
  deviceFieldRows,
  deviceSummary
} from '../utils/smSystemHelpers.js'

export default {
  name: 'SmSystemsAccordion',
  props: {
    systems: { type: Array, default: () => [] },
    title: { type: String, default: 'Süsteemid' }
  },
  setup() {
    return { groupSystemDevices, deviceFieldRows, deviceSummary }
  },
  template: `
    <div v-if="systems?.length" class="sc-systems-block">
      <h4 class="sc-systems-block__title">{{ title }} ({{ systems.length }})</h4>
      <div class="sc-systems-accordion">
        <details
          v-for="system in systems"
          :key="'sys-' + system.id"
          class="sc-system-details"
        >
          <summary class="sc-system-details__summary">
            <span class="sc-system-card__code">EVS {{ system.evsCode }}</span>
            <span class="sc-system-card__category">{{ system.category }}</span>
            <span class="sc-system-details__meta">{{ system.deviceTypes?.length || 0 }} seadet</span>
          </summary>

          <div class="sc-system-details__body">
            <dl class="sc-dl sc-dl--compact sc-system-meta">
              <div v-if="system.isOnLand"><dt>Paiknemine</dt><dd>Kinnistul</dd></div>
              <div v-else-if="system.isInBuilding"><dt>Paiknemine</dt><dd>Hoones / rajatises</dd></div>
            </dl>

            <div v-if="!system.deviceTypes?.length" class="sc-muted">Seadmeid pole registreeritud.</div>

            <template v-else>
              <details
                v-for="device in groupSystemDevices(system).ungrouped"
                :key="'dev-' + device.id"
                class="sc-device-details"
              >
                <summary class="sc-device-details__summary">{{ deviceSummary(device) }}</summary>
                <dl class="sc-dl sc-dl--compact sc-device-details__body">
                  <div v-for="row in deviceFieldRows(device)" :key="'f-' + device.id + '-' + row.key">
                    <dt>{{ row.label }}</dt>
                    <dd>{{ row.value || '–' }}</dd>
                  </div>
                </dl>
                <div v-if="device.maintenance?.length" class="sc-maintenance-block">
                  <h5 class="sc-maintenance-block__title">Hooldustegevused ({{ device.maintenance.length }})</h5>
                  <div class="sc-maintenance-list">
                    <article
                      v-for="task in device.maintenance"
                      :key="'mt-u-' + task.id"
                      class="sc-activity-row"
                    >
                      <p class="sc-activity-row__text">{{ task.description }}</p>
                      <span class="sc-activity-row__freq">{{ task.frequency || 'Tingimuslik' }}</span>
                    </article>
                  </div>
                </div>
              </details>

              <details
                v-for="group in groupSystemDevices(system).groups"
                :key="'grp-' + system.id + '-' + group.name"
                class="sc-subsystem-details"
              >
                <summary class="sc-subsystem-details__summary">
                  <span class="sc-subsystem-details__name">{{ group.name }}</span>
                  <span class="sc-subsystem-details__meta">{{ group.devices.length }} seadet</span>
                </summary>
                <div class="sc-subsystem-details__body">
                  <details
                    v-for="device in group.devices"
                    :key="'gdev-' + device.id"
                    class="sc-device-details sc-device-details--nested"
                  >
                    <summary class="sc-device-details__summary">{{ deviceSummary(device) }}</summary>
                    <dl class="sc-dl sc-dl--compact sc-device-details__body">
                      <div v-for="row in deviceFieldRows(device)" :key="'gf-' + device.id + '-' + row.key">
                        <dt>{{ row.label }}</dt>
                        <dd>{{ row.value || '–' }}</dd>
                      </div>
                    </dl>
                    <div v-if="device.maintenance?.length" class="sc-maintenance-block">
                      <h5 class="sc-maintenance-block__title">Hooldustegevused ({{ device.maintenance.length }})</h5>
                      <div class="sc-maintenance-list">
                        <article
                          v-for="task in device.maintenance"
                          :key="'mt-' + task.id"
                          class="sc-activity-row"
                        >
                          <p class="sc-activity-row__text">{{ task.description }}</p>
                          <span class="sc-activity-row__freq">{{ task.frequency || 'Tingimuslik' }}</span>
                        </article>
                      </div>
                    </div>
                  </details>
                </div>
              </details>
            </template>
          </div>
        </details>
      </div>
    </div>
  `
}
