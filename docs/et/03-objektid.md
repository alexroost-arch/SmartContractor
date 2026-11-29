# Objektid

Tagasi: [INDEX](../INDEX.md)

**Vaade:** `/sm/objects`  
**API:** `GET /api/properties`, `GET /api/properties/:propertyName`, `GET /api/properties/:propertyName/activities`

Objekt on `Property`. Primaarvõti on **nimi** (nt `Päevalille 19`), mitte number.

## Koosseis

```
Property
  landlord (Landlord)
  contacts (PropertyPersons → Persons + roll)
  Land (kinnistu, aadress, kataster, sihtotstarve)
    land_systems → systems (kinnistul)
  Building (asset_type: hoone vs rajatis)
    building_systems → systems
```

Süsteem objektil (migratsioon 007, **instance**, mitte etalon):

```
systems (evs_code, category, property_name, is_on_land / is_in_building)
  device_types
    device_subtypes
    device_parameter_values
    maintenance_frequency → maintenance_activities + frequency
```

UI: `SmPropertyDetailPanel` + `SmSystemsAccordion` (EVS kood, kategooria, seadmed, allsüsteemi grupid, hooldustegevused + sagedus).  
„Lisa objekt“ nupp on teadlikult disabled.

## Testandmed

Migratsioonid `010`, `011`, `015`: Päevalille 19, hooned Eluhoone A ja Maa-alune parkla, omanik Baltic Property OÜ.

Import objekti tehnohoolduskavast:

```bash
npm run import:tehnohoolduskava
npm run import:tehnohoolduskava-tegevused
```

Failid: `inputs/Päevalille 19_Tehnohoolduskava.xlsx` ja `_tegevused.xlsx`.

## Seos etaloniga

Objekti `systems` ja `standard_systems` on **eraldi**. Etalon on mall; objekti read on selle kinnistu tegelik nimekiri. Standardseosed ei kirjuta objekti süsteeme (v1 UI ei seo kataloogi objektiga).
