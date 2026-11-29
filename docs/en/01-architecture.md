# Architecture

Back: [INDEX](INDEX.md)

## Stack

| Layer | Technology |
|-------|------------|
| API | Node.js, Express 4, sessions, CSRF, Helmet, rate limiting |
| UI | Vue 3 ESM (no bundler), Vue Router; `build.js` cache-busts templates |
| Database | MariaDB (`utf8mb4`), SQL files in `migrations/` |
| Process | PM2 app `smartcontractor`, port from `.env` (d2: 10018) |

SM sidebar brand: **Adorney**. Admin nav comes from `GET /api/menus` and `utils/permissionsRegistry.js`. SM items are hardcoded in `SmSidebar.js`.

## Layout

```
server.js, db.js, migrate.js, build.js
routes/          Express APIs
services/        Auth, Cron, Error
middleware/      auth, CSRF, CSP, errors
utils/           permissions, audit, settings
migrations/      000–025
scripts/         Excel import, seed, contract generator
inputs/          Päevalille 19 and package workbooks
public/js/views  pages (`Sm*` = SM UI)
```

`npm start` runs migrate + build + server. On d2 after code changes: `npm run build` then `pm2 restart smartcontractor`.

## SM vs admin

Admin routes are Project Base. SM lives under `/sm` (`SmLayout`). Edit `public/js/router.template.js` (generated `router.js` is gitignored).

New SM page: view → router template → `permissionsRegistry.js` → sidebar → route module mounted in `server.js`. Non-admins need a `permissions` row (`*.view`).

## Data layers

Do not mix:

1. **Property instance** — `systems` + devices + `maintenance_frequency`.
2. **Technical reference** — `standard_systems` → subsystem → device (+ `standard_activities`).
3. **Activity catalog** — Excel groups/topics/activities + min1/min2/base packages; linked via `standard_activity_links`.
