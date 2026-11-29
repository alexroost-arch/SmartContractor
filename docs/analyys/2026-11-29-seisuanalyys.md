# Seisuanalüüs — SmartContractor (2026-11-29)

**Eesmärk:** fikseerida, mis on koodis ja andmemudelis tegelikult olemas, enne dokumentatsiooni kirjutamist. See ei ole kasutusjuhend.

**Alus:** kood `/home/edgar/pwa/smartcontractor`, migratsioonid `000`–`025`, SM vaated ja API.

---

## 1. Mis see rakendus on

SmartContractor (UI-bränd: **Adorney**) on kinnisvara korrashoiu platvorm Project Base (Express + Vue 3 ESM + MariaDB) peal.

Kaks kihti:

1. **Admin / platform** — kontod, rollid, seaded, cron, teavitused, audit (pärand `README.md`).
2. **SM (SmartContractor)** — objektid, hanked, lepingud, EVS 807 etalonkataloog.

Töökeskkond: d2 (`https://pwa-edgar-smartcontractor.d2.lumav.com`, port 10018, PM2 `smartcontractor`).  
Git: `git@github.com:alexroost-arch/SmartContractor.git` (haru `main`).

---

## 2. SM menüü — tehtud vs stub

| Menüü | Marsruut | Staatus |
|--------|----------|---------|
| Töölaud | `/sm` | Vaade olemas |
| Objektid | `/sm/objects` | Loetelu + detail (süsteemid accordion) |
| Hanked | `/sm/tenders` | Loetelu + loomine + kustutamine |
| Hanke planeerija | `/sm/tenders/planner` | Tegevuste puu objektist |
| Lepingud | `/sm/contracts` | Loetelu + detail |
| Standardsüsteemid | `/sm/standard-systems` | Etaloni tehniline puu (ainult vaade) |
| Standardtegevused | `/sm/standard-activities` | Exceli kataloog + CRUD (grupp/teema/tegevus) |
| Standardseosed | `/sm/standard-links` | Kataloog ↔ etalon (loetelu, filter) |
| EVS 807 koodid | `/sm/evs` | Redirect → standardsüsteemid |
| Pakkumised | — | Stub (`to: null`) |
| Hoolduskava | — | Stub |
| Üleandmised | — | Stub |
| Pakkuja vaade | — | Stub |

---

## 3. Kaks andmemudelit (oluline eristus)

### 3.1 Objekti tegelikud süsteemid (instance)

Seotud `Property.property_name` kaudu. Hierarhia (ajalooline, Exceli import):

`systems` → `device_types` → `device_subtypes` + `device_parameter_values`  
`maintenance_frequency` seob seadet/allsüsteemi tegevuse (`maintenance_activities`) ja sagedusega (`frequency`).

Paigutus: `building_systems`, `land_systems`.

Alusandmed: **Päevalille 19** (`inputs/Päevalille 19_Tehnohoolduskava*.xlsx`).

Kasutus: objektivaade, hanke planeerija (`GET /api/properties/:name/activities`), lepingu teenused.

### 3.2 Etalon (standard) — globaalne, objektita

Pärast migratsiooni **021** (vana Päevalille-peegel kustutati) on hierarhia:

```
standard_systems (EVS kood + nimi, kinnistu/hoone)
  └── standard_subsystems
        └── standard_devices (+ parameetriväärtused)
standard_activities  — täpselt üks omanik: süsteem VÕI allsüsteem VÕI seade
```

Seed: `npm run seed:standard-systems-paevalille`, EVS nimekiri `import:standard-evs-150`.

Vaade: `/sm/standard-systems` (`GET /api/standard-systems`).  
`GET /api/standard-activities` tagastab sama puu koos tegevustega (tehniline etalon, mitte Exceli kataloog).

### 3.3 Tegevuste kataloog (Excel / paketid)

Eraldi puu (023), ei ole `standard_systems` all:

```
standard_activity_groups
  └── standard_activity_topics
        └── standard_catalog_activities
              └── standard_catalog_activity_packages (min1 | min2 | base)
```

Import: `npm run import:standard-activity-catalog`.  
UI: `/sm/standard-activities` — grupp/teema/tegevus lisamine ja tegevuse muutmine.

### 3.4 Seosed (024)

`standard_activity_links`: kataloogitegevus ↔ täpselt üks sihtmärk.

Skeem lubab ka objekti/kinnistu/hoone, **UI ja seed kasutavad ainult etaloni** (süsteem / allsüsteem / seade).  
Kindlusreeglid: `docs/standard-links-plan.txt`, seed `npm run seed:standard-links`.

Viimane fikseeritud tulemus plaanis: 242 teemat / 1072 tegevust; 56 teemat seotud → 375 seost.

---

## 4. Objektid, hanked, lepingud

**Objekt** = `Property` (PK = nimi). 1 kinnistu (`Land`) + hooned/rajatised (`Building.asset_type`). Kontaktid `PropertyPersons`.

API: `GET /api/properties`, `GET /api/properties/:propertyName`, `GET /api/properties/:propertyName/activities`.  
UI: accordion nagu süsteemid → seadmed → hooldustegevused. Objektide lisamine UI-s on disabled.

**Hange** (`tenders` + `tender_items` → `maintenance_frequency_id`): draft/active/closed. Planeerija valib objekti tegevusi.

**Leping** (`008`, kulud `016`): teenused seotud `maintenance_frequency` kaudu. Vaade + detail.

---

## 5. Mis dokumentatsioonist puudu oli

- `README.md` kirjeldab ainult Project Base’t, mitte SM-domeeni.
- `docs/migrations.md` on vale (vanad 001–003 nimed, SM migratsioone pole).
- SM/EVS/standardkataloogi kasutus- ja andmemudelit pole (va. `standard-links-plan.txt`).
- Admin-dokid (`audit_logs`, `settings_api`, e-post) on platformi pärand.

---

## 6. Dokumentatsiooni plaan (järgmised commitid)

1. `docs/INDEX.md` — kataloog ET, lingid EN-le.
2. Arhitektuur (ET, siis EN).
3. Standardkataloog / EVS (ET, siis EN) — kaks puud + seosed.
4. Objektid (ET, EN).
5. Hanked ja lepingud (ET, EN).
6. `README.md` + `docs/migrations.md` uuendus.

Keel: ET põhidokid, EN paralleelselt. Iga loogiline fail/plokk = eraldi commit + push.
