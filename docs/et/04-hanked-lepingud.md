# Hanked ja lepingud

Tagasi: [INDEX](../INDEX.md)

Mõlemad töötavad **objekti instance** tegevustel (`maintenance_frequency`), mitte Exceli standardkataloogil.

## Hanked

**Vaated:** `/sm/tenders`, planeerija `/sm/tenders/planner`  
**API:** `GET/POST /api/tenders`, `GET /api/tenders/:id`, `DELETE /api/tenders/:id`

```
tenders          property_name, title, status (draft|active|closed)
tender_items     tender_id + maintenance_frequency_id (unikaalne paaris)
```

Planeerija laeb `GET /api/properties/:propertyName/activities` (süsteem → allsüsteem → seade → tegevus) ja paneb valitud read hanke alla.

## Lepingud

**Vaade:** `/sm/contracts`  
**API:** `GET /api/contracts`, `GET /api/contracts/:contractId`

Skeem `008` + kulud `016`. Teenusrida viitab `maintenance_frequency_id`.  
UI: nimekiri ja detail (`SmContractDetailPanel`); teenused grupeeritakse allsüsteemi/seadme järgi (`groupContractServices`).

PDF/generaator: `npm run generate:contract` (`scripts/generate-property-contract.js`), tekstis EVS 807:2024.

## Stubid (pole API/vaadet)

Pakkumised, hoolduskava, üleandmised, pakkuja vaade — külgriba kirjed ilma `to` teeta.
