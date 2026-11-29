# Standard catalog and EVS 807

Back: [INDEX](INDEX.md)

EVS 807 is the Estonian facility-management classification. In this app it appears as **three** stores: a technical reference tree, an Excel activity catalog (service packages), and links between them.

`/sm/evs` redirects to **Standard systems**. There is no separate “EVS codes” page.

## 1. Technical reference (Standard systems)

**UI:** `/sm/standard-systems`  
**API:** `GET /api/standard-systems`

Hierarchy (migration 021) is not tied to a property:

```
standard_systems     evs_code, name, land vs building
  standard_subsystems
    standard_devices
standard_activities  exactly one owner: system XOR subsystem XOR device
```

```bash
npm run import:standard-evs-150
npm run seed:standard-systems-paevalille
```

Read-only UI. `GET /api/standard-activities` returns the same tree with maintenance rows (not the Excel catalog).

## 2. Activity catalog (Standard activities)

**UI:** `/sm/standard-activities`  
**API:** `GET/POST /api/standard-activity-catalog` (groups, topics, activities; `PATCH` activity)

```
groups → topics → catalog activities → packages (min1 | min2 | base)
```

```bash
npm run import:standard-activity-catalog
```

UI can add groups/topics/activities and edit activity text and package frequencies.

## 3. Links

**UI:** `/sm/standard-links`  
**API:** `GET /api/standard-activity-links?scope=standard`, POST, DELETE

Table `standard_activity_links` (024). Schema also allows property/land/building targets; **v1 UI and seed only attach to the reference tree**.

Seeding is conservative (EVS must match, no fuzzy auto-map). See [standard-links-plan.txt](../standard-links-plan.txt).

```bash
npm run seed:standard-links
```

Snapshot (2026-08-07): 1072 catalog activities, 375 links (209 system, 166 subsystem, 0 device).

## 4. History

Migrations 018–020 copied Päevalille as a device-centric mirror. 021 dropped that and put subsystems above devices; an activity may hang off any of the three levels.
