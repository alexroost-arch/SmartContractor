# Migratsioonid

Rakendamine: `npm run migrate` või `npm start` (migrate + build + server).

Failid `migrations/*.sql` käivitatakse nime järgi sortituna; rakendatud id-d on tabelis `schema_migrations`.

## Failid

| Fail | Sisu |
|------|------|
| `000-structure-dump.sql` | Platformi baasstruktuur |
| `001-remove-account-username.sql` | Konto kasutajanime eemaldus |
| `002-add-numeric-boolean-types.sql` | Tüübid |
| `003-smartcontractor-import-staging.sql` | Import staging |
| `004-smartcontractor-lookup-and-frequency.sql` | Landlord, Location, `frequency`, `device_parameters`, `maintenance_activities` |
| `005-smartcontractor-persons.sql` | Isikud ja rollid |
| `006-smartcontractor-property-land-building.sql` | Property, Land, Building |
| `007-smartcontractor-systems-and-maintenance.sql` | Objekti süsteemid, seadmed, `maintenance_frequency` |
| `008-smartcontractor-contracts.sql` | Lepingud |
| `009-smartcontractor-building-asset-type.sql` | Hoone vs rajatis |
| `010`–`012`, `015` | Testobjekt Päevalille 19, süsteemid, kontakt |
| `013` | Objekti süsteemide tühjendus (re-import) |
| `014` | Seadme lisaparameetrid |
| `016` | Lepingukulud |
| `017` | Hanked (`tenders`, `tender_items`) |
| `018`–`020` | Esimene standardtegevuste peegel + õigus (asendatud 021-ga) |
| `021` | Etaloni hierarhia: süsteem → allsüsteem → seade + `standard_activities` |
| `022` | Standardsüsteemide/tegevuste vaate õigused |
| `023` | Exceli tegevustekataloog (grupid, teemad, paketid) |
| `024` | `standard_activity_links` |
| `025` | Standardseoste õigus |

Märkused: `CREATE TABLE IF NOT EXISTS` / 021 teeb `DROP` vanale etalonile. Andmebaas luuakse `migrate.js` kaudu kui puudub. Charset `utf8mb4`.
