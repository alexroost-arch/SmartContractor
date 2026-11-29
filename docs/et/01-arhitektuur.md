# Arhitektuur

Tagasi: [INDEX](../INDEX.md)

## Stack

| Kiht | Tehnoloogia |
|------|-------------|
| API | Node.js, Express 4, sessioon, CSRF, Helmet, rate limit |
| UI | Vue 3 ESM (ilma bundlerita), Vue Router; `build.js` cache-bust |
| Andmebaas | MariaDB (`utf8mb4`), SQL migratsioonid `migrations/` |
| Protsess | PM2 nimi `smartcontractor`, vaikimisi port `.env` `PORT` (d2: 10018) |

Bränd SM-külgribal: **Adorney**. Admin-nav tuleb `GET /api/menus` + `utils/permissionsRegistry.js`. SM-menüü on kõvakooditud `SmSidebar.js`.

## Kaustad

```
server.js, db.js, migrate.js, build.js
routes/          Express API
services/        Auth, Cron, Error
middleware/      auth, CSRF, CSP, errors
utils/           permissions, audit, settings
migrations/      000–025
scripts/         Excel import, seed, lepingu generaator
inputs/          Päevalille 19 ja paketifailid
public/js/views  lehed (Sm* = SM)
public/js/components
```

Käivitamine: `npm start` = migrate + build + `node server.js`.  
Dev d2: pärast koodimuudatust `npm run build` ja `pm2 restart smartcontractor`.

## SM vs admin

- **Admin** (`/accounts`, `/roles`, `/settings`, …): Project Base.
- **SM** (`/sm/...`): `SmLayout` + külgriba. Marsruudid `public/js/router.template.js` (genereeritud `router.js` ei lähe gitti).

Uus SM-leht: vaade → rida `router.template.js` → `permissionsRegistry.js` → vajadusel `SmSidebar.js` → API `routes/` + `server.js` mount.

## Autentimine

Sessiooniküpsis, `requireAuth` / roll. Adminil on kõik. Mitte-adminile kehtivad `permissions` võtmed (`sm-objects.view` jne). Uus leht vajab rida `permissions` tabelis (vt migratsioonid 020, 022, 025).

## Andmekihid (lühi)

Kolm paralleelset mudelit, mida ei tohi segi ajada:

1. **Objekti instance** — `systems` + seadmed + `maintenance_frequency` (Päevalille 19).
2. **Tehniline etalon** — `standard_systems` → allsüsteem → seade (+ `standard_activities`).
3. **Tegevuste kataloog** — Exceli grupid/teemad/tegevused + paketid min1/min2/base; seos etaloniga `standard_activity_links`.

Detail: [Standardkataloog](02-standardkataloog.md), [Objektid](03-objektid.md).
