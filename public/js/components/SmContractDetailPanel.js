import { formatDate, contractStatusTone, formatMoney } from '../utils/smFormatters.js'
import { groupContractServices } from '../utils/smSystemHelpers.js'

export default {
  name: 'SmContractDetailPanel',
  props: {
    item: { type: Object, required: true }
  },
  setup() {
    return { formatDate, contractStatusTone, formatMoney, groupContractServices }
  },
  template: `
    <div class="sc-detail-panel" v-if="item">
      <section class="sc-object-section">
        <h3 class="sc-object-section__title">Lepingu andmed</h3>
        <dl class="sc-dl">
          <div><dt>Lepingu number</dt><dd>{{ item.contractNumber }}</dd></div>
          <div>
            <dt>Staatus</dt>
            <dd>
              <span class="sc-badge" :class="'sc-badge--' + contractStatusTone(item.status)">{{ item.status }}</span>
            </dd>
          </div>
          <div><dt>Allkirjastamine</dt><dd>{{ formatDate(item.signingDate) }}</dd></div>
          <div><dt>Kehtivus</dt><dd>{{ formatDate(item.startDate) }} – {{ formatDate(item.endDate) }}</dd></div>
          <div><dt>Tellija</dt><dd>{{ item.buyer?.name || '–' }}</dd></div>
          <div><dt>Teenuse osutaja</dt><dd>{{ item.provider?.name || '–' }}</dd></div>
          <div><dt>Objektid</dt><dd>{{ item.properties?.join(', ') || '–' }}</dd></div>
          <div><dt>Teenuseid</dt><dd>{{ item.serviceCount ?? (item.serviceGroups?.reduce((n, g) => n + g.services.length, 0) || 0) }}</dd></div>
          <div v-if="item.totalCost != null"><dt>Lepingu maksumus</dt><dd class="sc-cost-highlight">{{ formatMoney(item.totalCost) }}</dd></div>
        </dl>
      </section>

      <section class="sc-object-section" v-if="item.termsAndConditions">
        <h3 class="sc-object-section__title">Tingimused</h3>
        <div class="sc-contract-terms">{{ item.termsAndConditions }}</div>
      </section>

      <section class="sc-object-section" v-if="item.serviceGroups?.length">
        <h3 class="sc-object-section__title">Teenused ({{ item.serviceGroups.length }} süsteemi)</h3>
        <div class="sc-systems-accordion">
          <details
            v-for="group in item.serviceGroups"
            :key="'cg-' + group.evsCode"
            class="sc-system-details"
          >
            <summary class="sc-system-details__summary">
              <span class="sc-system-card__code">EVS {{ group.evsCode }}</span>
              <span class="sc-system-card__category">{{ group.category }}</span>
              <span class="sc-system-details__meta">
                <span v-if="group.totalCost" class="sc-cost-inline">{{ formatMoney(group.totalCost) }}</span>
                <span class="sc-system-details__count">{{ group.services.length }} tegevust</span>
              </span>
            </summary>
            <div class="sc-system-details__body">
              <details
                v-for="subgroup in groupContractServices(group.services)"
                :key="'sg-' + group.evsCode + '-' + subgroup.name"
                class="sc-subsystem-details"
              >
                <summary class="sc-subsystem-details__summary">
                  <span class="sc-subsystem-details__name">{{ subgroup.name }}</span>
                  <span class="sc-subsystem-details__meta">{{ subgroup.activityCount }} tegevust</span>
                </summary>
                <div class="sc-subsystem-details__body">
                  <details
                    v-for="(device, deviceIdx) in subgroup.devices"
                    :key="'dev-' + group.evsCode + '-' + subgroup.name + '-' + deviceIdx"
                    class="sc-device-details sc-device-details--nested"
                  >
                    <summary class="sc-device-details__summary">
                      {{ device.deviceType }}
                      <span v-if="device.buildingName" class="sc-device-details__building">· {{ device.buildingName }}</span>
                      <span class="sc-subsystem-details__meta">{{ device.activities.length }} tegevust</span>
                    </summary>
                    <div class="sc-device-details__body sc-contract-activity-list">
                      <article
                        v-for="activity in device.activities"
                        :key="'act-' + activity.id"
                        class="sc-activity-row"
                      >
                        <p class="sc-activity-row__text">{{ activity.activity }}</p>
                        <span class="sc-activity-row__freq">{{ activity.frequency || 'Tingimuslik' }}</span>
                      </article>
                    </div>
                  </details>
                </div>
              </details>
            </div>
          </details>
        </div>
      </section>
    </div>
  `
}
