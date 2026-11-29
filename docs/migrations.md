# Migratsioonid

## Ülevaade

Süsteem kasutab migratsioonifailide süsteemi andmebaasi struktuuri haldamiseks.

## Migratsioonifailid

### Struktuuri Migratsioon
- `000-structure-dump.sql` - Täielik andmebaasi struktuur

### Andmete Migratsioonid
- `001-data-033-add-account-notification-templates.sql` - Kontode teavituste mallid
- `002-data-052-fix-email-statuses.sql` - E-posti staatuste parandused
- `003-data-054-remove-emails-export-permission.sql` - E-posti ekspordi õiguse eemaldamine

## Kasutamine

```bash
# Rakenda migratsioonid
npm run migrate

# Käivita rakendus (rakendab migratsioonid automaatselt)
npm start
```

## Märkused

- Migratsioonid kasutavad `CREATE TABLE IF NOT EXISTS` süntaksit
- PRIMARY KEY'd on lisatud otse tabeli definitsioonis
- FOREIGN KEY'd lisatakse ainult kui neid pole
- Andmebaas luuakse automaatselt kui see ei eksisteeri
