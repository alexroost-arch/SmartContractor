# Properties (objects)

Back: [INDEX](INDEX.md)

**UI:** `/sm/objects`  
**API:** `GET /api/properties`, `GET /api/properties/:propertyName`, `GET /api/properties/:propertyName/activities`

A property is `Property`. The primary key is the **name** (e.g. `Päevalille 19`).

```
Property → Landlord, contacts, Land, Buildings (asset_type building vs structure)
Land/Building → systems (instance tree, not the standard catalog)
systems → device_types → subtypes, parameters, maintenance_frequency
```

UI: `SmPropertyDetailPanel` + `SmSystemsAccordion`. “Add property” is disabled.

Seed/import: migrations `010`/`011`/`015` plus

```bash
npm run import:tehnohoolduskava
npm run import:tehnohoolduskava-tegevused
```

Instance `systems` and `standard_systems` stay separate. Catalog links do not write property systems in v1.
