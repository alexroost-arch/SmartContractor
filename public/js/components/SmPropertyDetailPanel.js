import { tierTone, formatArea, formatMoney, formatYear } from '../utils/smFormatters.js'
import SmSystemsAccordion from './SmSystemsAccordion.js'

export default {
  name: 'SmPropertyDetailPanel',
  components: { SmSystemsAccordion },
  props: {
    item: { type: Object, required: true }
  },
  setup() {
    return { tierTone, formatArea, formatMoney, formatYear }
  },
  template: `
    <div class="sc-detail-panel" v-if="item">
      <section class="sc-object-section">
        <h3 class="sc-object-section__title">Üldandmed</h3>
        <dl class="sc-dl">
          <div><dt>Pakett</dt><dd><span class="sc-tier" :class="'sc-tier--' + tierTone(item.tier)">{{ item.tier }}</span></dd></div>
          <div><dt>Ostuhind</dt><dd>{{ formatMoney(item.value) }}</dd></div>
          <div><dt>Omandiaasta</dt><dd>{{ formatYear(item.acquisitionYear) }}</dd></div>
          <div><dt>Omanik</dt><dd>{{ item.landlord?.name || '–' }}</dd></div>
          <div><dt>Omaniku kontakt</dt><dd>{{ item.landlord?.contactInfo || '–' }}</dd></div>
          <div><dt>Omaniku aadress</dt><dd>{{ item.landlord?.address || '–' }}</dd></div>
        </dl>
      </section>

      <section class="sc-object-section">
        <h3 class="sc-object-section__title">Kinnistu</h3>
        <dl class="sc-dl">
          <div><dt>Katastritunnus</dt><dd>{{ item.land?.registryNumber || '–' }}</dd></div>
          <div><dt>Aadress</dt><dd>{{ item.land?.address || '–' }}</dd></div>
          <div><dt>Maakond</dt><dd>{{ item.land?.county || '–' }}</dd></div>
          <div><dt>Riik</dt><dd>{{ item.land?.country || '–' }}</dd></div>
          <div><dt>Omandivorm</dt><dd>{{ item.land?.ownershipType || '–' }}</dd></div>
          <div><dt>Sihtotstarve</dt><dd>{{ item.land?.zoningType || '–' }}</dd></div>
          <div><dt>Planeering</dt><dd>{{ item.land?.planningStatus || '–' }}</dd></div>
          <div><dt>Üldpindala</dt><dd>{{ formatArea(item.land?.immovableSize) }}</dd></div>
          <div><dt>Parkimiskohti</dt><dd>{{ item.land?.parkingSpaces ?? '–' }}</dd></div>
        </dl>
        <SmSystemsAccordion
          v-if="item.land?.systems?.length"
          :systems="item.land.systems"
          title="Kinnistu süsteemid"
        />
      </section>

      <section class="sc-object-section" v-if="item.contacts?.length">
        <h3 class="sc-object-section__title">Kontaktisikud</h3>
        <div class="sc-contacts">
          <article v-for="contact in item.contacts" :key="contact.id + contact.role" class="sc-contact-card">
            <div class="sc-contact-card__role">{{ contact.role }}</div>
            <div class="sc-contact-card__name">{{ contact.name }}</div>
            <div class="sc-contact-card__meta">{{ contact.phone }}</div>
            <div class="sc-contact-card__meta">{{ contact.email }}</div>
          </article>
        </div>
      </section>

      <section class="sc-object-section">
        <h3 class="sc-object-section__title">Hooned ({{ item.buildings?.length || 0 }})</h3>
        <div v-if="!item.buildings?.length" class="sc-muted">Hooneid pole registreeritud.</div>
        <div v-else class="sc-asset-accordion">
          <details v-for="building in item.buildings" :key="'b-' + building.id" class="sc-asset-details">
            <summary class="sc-asset-details__summary">
              <span class="sc-asset-details__name">{{ building.name }}</span>
              <span class="sc-badge sc-badge--active">Hoone</span>
            </summary>
            <div class="sc-asset-details__body">
              <dl class="sc-dl sc-dl--compact">
                <div><dt>Funktsioon</dt><dd>{{ building.functions || '–' }}</dd></div>
                <div><dt>Arvestuskood</dt><dd>{{ building.accountingCode || '–' }}</dd></div>
                <div><dt>Korrusi</dt><dd>{{ building.floors ?? '–' }}</dd></div>
                <div><dt>Brutopind</dt><dd>{{ formatArea(building.grossArea) }}</dd></div>
                <div><dt>Netopind</dt><dd>{{ formatArea(building.netSpace) }}</dd></div>
                <div><dt>Parkimiskohti</dt><dd>{{ building.parkingSpaces ?? '–' }}</dd></div>
                <div><dt>Ehitusaasta</dt><dd>{{ formatYear(building.constructionYear) }}</dd></div>
                <div><dt>Renoveerimisaasta</dt><dd>{{ formatYear(building.renovationYear) }}</dd></div>
              </dl>
              <SmSystemsAccordion
                v-if="building.systems?.length"
                :systems="building.systems"
                title="Süsteemid"
              />
            </div>
          </details>
        </div>
      </section>

      <section class="sc-object-section">
        <h3 class="sc-object-section__title">Rajatised ({{ item.structures?.length || 0 }})</h3>
        <div v-if="!item.structures?.length" class="sc-muted">Rajatisi pole registreeritud.</div>
        <div v-else class="sc-asset-accordion">
          <details v-for="structure in item.structures" :key="'s-' + structure.id" class="sc-asset-details">
            <summary class="sc-asset-details__summary">
              <span class="sc-asset-details__name">{{ structure.name }}</span>
              <span class="sc-badge sc-badge--planned">Rajatis</span>
            </summary>
            <div class="sc-asset-details__body">
              <dl class="sc-dl sc-dl--compact">
                <div><dt>Funktsioon</dt><dd>{{ structure.functions || '–' }}</dd></div>
                <div><dt>Arvestuskood</dt><dd>{{ structure.accountingCode || '–' }}</dd></div>
                <div><dt>Korrusi</dt><dd>{{ structure.floors ?? '–' }}</dd></div>
                <div><dt>Brutopind</dt><dd>{{ formatArea(structure.grossArea) }}</dd></div>
                <div><dt>Netopind</dt><dd>{{ formatArea(structure.netSpace) }}</dd></div>
                <div><dt>Parkimiskohti</dt><dd>{{ structure.parkingSpaces ?? '–' }}</dd></div>
                <div><dt>Ehitusaasta</dt><dd>{{ formatYear(structure.constructionYear) }}</dd></div>
                <div><dt>Renoveerimisaasta</dt><dd>{{ formatYear(structure.renovationYear) }}</dd></div>
              </dl>
              <SmSystemsAccordion
                v-if="structure.systems?.length"
                :systems="structure.systems"
                title="Süsteemid"
              />
            </div>
          </details>
        </div>
      </section>
    </div>
  `
}
