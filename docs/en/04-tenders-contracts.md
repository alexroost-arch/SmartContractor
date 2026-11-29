# Tenders and contracts

Back: [INDEX](INDEX.md)

Both use **property instance** rows (`maintenance_frequency`), not the Excel standard catalog.

## Tenders

**UI:** `/sm/tenders`, planner `/sm/tenders/planner`  
**API:** `GET/POST /api/tenders`, `GET /api/tenders/:id`, `DELETE /api/tenders/:id`

`tender_items` unique on `(tender_id, maintenance_frequency_id)`. Status: draft | active | closed.

The planner loads `GET /api/properties/:propertyName/activities` and attaches selected tasks to a tender.

## Contracts

**UI:** `/sm/contracts`  
**API:** `GET /api/contracts`, `GET /api/contracts/:contractId`

Schema `008` + costs `016`. Service lines point at `maintenance_frequency_id`.  
Generator: `npm run generate:contract`.

## Not built

Offers, maintenance plan, handovers, provider view — sidebar stubs only.
