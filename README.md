# MineTrack – Frontend

Mining operations and safety management system (ITE 18 – Application Development and Emerging Technologies).
Frontend pair: Junrie D. Murillo and Prince T. Panganiban.

Built with **Nuxt 4 (Vue 3)**, **Pinia**, **Leaflet + OpenStreetMap** and **Lucide** icons.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (Vitest)
npm run generate   # static build for hosting → .output/public
```

## Demo accounts (mock API)

All passwords: `minetrack123`

| Role | Email |
|---|---|
| Admin | junrie@minetrack.ph |
| Site Supervisor | prince@minetrack.ph |
| Safety Officer (Ampayon, Taguibo) | chonadel@minetrack.ph |
| Safety Officer (Sumilihon) | ana@minetrack.ph |
| Worker (Ampayon) | grace@minetrack.ph |

Two accounts (Mark A. Santos, Liza M. Ocampo) are **pending** so the approval flow can be shown.
Ramon D. Cruz is **suspended** and cannot sign in.

## Connecting the backend

All requests go through `app/composables/useApi.ts`.

* **No API address set (default):** requests go to the mock API in `app/utils/mockApi.ts`. It answers the same
  endpoints with the same `{ success, data }` shape and applies the same role, permission and site rules the backend
  will apply. Data is seeded from `public/mock/*.json` and kept in the browser's localStorage, so changes survive a
  refresh. Admins can reset it under **Profile → Reset demo data**.
* **Backend ready:** copy `.env.example` to `.env`, put the backend address in it and restart `npm run dev`:

  ```
  NUXT_PUBLIC_API_BASE=https://your-backend.example.com/api
  ```

  Every request then goes to the backend with `Authorization: Bearer <token>`. Errors are handled in one place:
  401 → back to login, 403 → “You do not have access”, 422 → field errors shown under the matching form fields.

The endpoint list the backend needs is in the documentation (Appendix) and in the `switch` of `mockApi.ts`.

## Structure

```
app/
  components/   AppSidebar, StatCard, StatusBadge, SeverityLabel, IncidentStepper, SiteMap, NotificationBell
  composables/  useApi.ts – one place for API calls
  layouts/      default.vue – sidebar, bottom navigation on phones, notifications
  middleware/   auth.global.ts – sign-in check and page permissions
  pages/        login, register, index (dashboard), sites, equipment, personnel, production,
                incidents (board, new, [id], mine), inspections, profile, admin/users
  stores/       auth, sites, equipment, incidents, users, notifications (Pinia)
  utils/        permissions.ts, validators.ts, mockApi.ts, geo.ts
public/mock/    seed data (sites, users, equipment, incidents, shift, personnel, production, inspections)
tests/          Vitest unit tests for validation and permissions
```

## Notes

* The three sites are placed at the centers of Barangays Ampayon, Taguibo and Sumilihon, Butuan City (coordinates from PhilAtlas). The mine sites and records are fictional; real names are used only with the person's permission.
* Location is taken only when the user presses **Use my current location** and is stored only with that report.
* Map tiles © OpenStreetMap contributors (ODbL). Leaflet is BSD-2-Clause.