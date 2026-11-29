# Standardkataloog ja EVS 807

Tagasi: [INDEX](../INDEX.md)

EVS 807 on kinnisvara korrashoiu klassifikatsioon. Rakenduses on see **kolmes** tükis: tehniline etalonpuu, tegevuste kataloog (Excel/paketid) ja nendevahelised seosed.

Menüüs **ei ole** enam eraldi „EVS 807 koodid“ lehte: `/sm/evs` suunab **Standardsüsteemidele**.

---

## 1. Tehniline etalon (Standardsüsteemid)

**Vaade:** `/sm/standard-systems`  
**API:** `GET /api/standard-systems`  
**Komponent:** `SmStandardSystemsAccordion` (süsteem → allsüsteem → seade)

Puu **ei ole** seotud objektiga. Hierarhia (migratsioon 021):

```
standard_systems     evs_code, name, is_on_land / is_in_building
  standard_subsystems
    standard_devices
      standard_device_parameter_values  (ühine device_parameters sõnastik)
standard_activities  täpselt üks omanik: system XOR subsystem XOR device
                     + activity_id (maintenance_activities) + frequency_id
```

Tegevused etalonpuul: `GET /api/standard-activities` (sama puu + hooldusread). UI peamine tegevuste leht on Exceli kataloog, mitte see endpoint.

### Andmete täitmine

```bash
npm run import:standard-evs-150              # EVS koodide nimekiri
npm run seed:standard-systems-paevalille     # struktuur Päevalille 19 pealt
```

Paiknemine jagab vaate: kinnistu süsteemid vs hoone/rajatis.

**CRUD puudub** — ainult loetelu.

---

## 2. Tegevuste kataloog (Standardtegevused)

**Vaade:** `/sm/standard-activities`  
**API:**

| Meetod | Tee |
|--------|-----|
| GET | `/api/standard-activity-catalog` |
| POST | `/api/standard-activity-catalog/groups` |
| POST | `/api/standard-activity-catalog/topics` |
| POST | `/api/standard-activity-catalog/activities` |
| PATCH | `/api/standard-activity-catalog/activities/:id` |

Puu (023):

```
standard_activity_groups     code, name
  standard_activity_topics   code (tihti EVS), name
    standard_catalog_activities  description, Exceli rida
      standard_catalog_activity_packages  min1 | min2 | base → frequency_text
```

See on **teenusepakettide** kataloog, mitte tehniline seadmepuu. Import:

```bash
npm run import:standard-activity-catalog
```

UI: puu (`SmStandardActivityTree`) + grupi/teema/tegevuse lisamine ja tegevuse tekst/paketid.

---

## 3. Standardseosed

**Vaade:** `/sm/standard-links`  
**API:**

| Meetod | Tee | Märkus |
|--------|-----|--------|
| GET | `/api/standard-activity-links?scope=standard` | ainult etalon-sihtmärgid |
| POST | `/api/standard-activity-links` | uus seos |
| DELETE | `/api/standard-activity-links/:id` | |

Tabel `standard_activity_links` (024): `catalog_activity_id` + täpselt üks siht (`standard_system_id` / subsystem / device; skeemis ka property/land/building, UI ei kasuta).

Seed **ei ole fuzzy**. Reeglid: [standard-links-plan.txt](../standard-links-plan.txt).

```bash
npm run seed:standard-links
```

Näidistulemus (2026-08-07): 1072 kataloogitegevust, 375 seost (209 süsteem, 166 allsüsteem, 0 seade); 186 teemat teadlikult sidumata.

---

## 4. Ajalugu (018–020)

Esimene katse kopeeris Päevalille `systems` peegli (`standard_device_types` seadme all). 021 **droppis** selle ja asendas õige hierarhiaga (allsüsteem seadme kohal; tegevus võib riputada mis tahes tasemel).

---

## 5. Õigused

`sm-standard-systems.view`, `sm-standard-activities.view`, `sm-standard-links.view`, `sm-evs.view` (alias).
