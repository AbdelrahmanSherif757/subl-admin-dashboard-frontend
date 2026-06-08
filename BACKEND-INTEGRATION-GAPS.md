# Admin Dashboard — Backend Integration Gap Analysis

> Current state: a **Figma Make visual prototype** (React 18 + Vite + react-router + shadcn/radix).
> All data comes from `src/app/data/mockData.ts`. Login is faked (`setTimeout`). There is **no API layer, no auth, no data fetching**. Below is everything needed to make it a real frontend wired to the SUBL backend.

---

## 1. API / data layer (biggest gap)

- **No HTTP client.** Add `fetch` wrapper or `axios`. Recommend a single `apiClient` that injects base URL + auth header + parses errors.
- **No base URL config.** Add `.env` with `VITE_API_URL` (e.g. `https://localhost:5001`) and an `.env.example`.
- **Everything is `useState(MOCK_*)`.** Every view (`UsersView`, `RolesView`, etc.) imports `MOCK_*` arrays. These must be replaced with real API calls.
- **No data-fetching/caching layer.** Recommend **TanStack Query (react-query)** for loading/error/caching/refetch — not currently installed.
- **No loading or error states.** Mock data is synchronous; real calls need spinners/skeletons + error UI.

## 2. Authentication & authorization

- **Login is fake** (`setTimeout` then `onLogin()`). Wire to backend `POST users/login` → receive JWT.
- **No token storage / attachment.** Store the access token, attach `Authorization: Bearer <token>` to every request.
- **No refresh-token flow.** Backend supports `POST users/refresh` — handle 401 → refresh → retry.
- **No 2FA flow.** Backend has `Login2FA` / `Verify2FA` — the login screen needs a 2FA step.
- **No real logout** (just flips local state). Call backend logout + clear token.
- **No route/role guard.** Admin views must require an authenticated **super-admin** (backend gates `admin/*`, KPIs, alerts on `IsSuperAdmin`). Non-admins should be blocked.
- **Routing is fake.** `react-router` is installed but unused — `App.tsx` switches views via `useState(activeRoute)`. For real deep-linking/guards, wire actual routes.

## 3. Type alignment (mock types ≠ backend DTOs)

The mock interfaces must be replaced with types matching backend responses. Known mismatches to reconcile:

- **Alert.status**: mock `"Active" | "Resolved" | "Acknowledged"` → backend `Open | Acknowledged | Resolved` (map `Active`→`Open`).
- **Alert.category**: mock `Stress | Burnout | Anomaly | System | Security` → backend `HighStress | CriticalStress | SustainedStress | Anomaly`.
- **Alert.severity / StressLevel**: mock lowercase `low/medium/high/critical` → backend PascalCase `Low/Medium/High/Critical`.
- **AuditLog**: mock has `actor/resource/before/after/severity` → backend returns `userEmail/actionName/entityType/severity(computed)/timestamp`; detail endpoint has `oldValues/newValues`.
- **Device**: mock has `hostname/os/agentVersion/stressSignal` → backend `deviceName/platform/osVersion/agentVersion/lastIpAddress/isActive`.
- **User**: mock has `primaryRole/department/activeSessions/stressHistory/devices` inline → backend splits across users, profile, sessions, devices, stress endpoints.

Recommendation: generate types from the backend OpenAPI/Swagger to avoid drift.

## 4. View ↔ backend endpoint mapping

| Dashboard view | Backend endpoint(s) | Status |
|---|---|---|
| DashboardView / KPICards | `GET admin/kpis` | ✅ exists |
| AlertsView / AlertsTable | `GET admin/alerts`, `PUT admin/alerts/{id}/acknowledge`, `/resolve` | ✅ exists |
| StressDistributionChart | `GET stress/distribution` | ✅ exists |
| DepartmentBenchmarkChart / TeamsView | `GET stress/departments` | ✅ exists |
| AnalyticsView (trends) | `GET stress/trends` | ✅ exists |
| LiveActivityFeed | `GET admin/activity-feed` | ✅ exists (polling; SignalR deferred) |
| UsersView / EmployeesView | `GET users`, create/update/activate/suspend/delete user | ✅ exists |
| RolesView | `GET roles` + role CRUD | ✅ exists |
| PermissionsView | `GET permissions` | ✅ exists |
| AccountsView | `GET accounts` + account CRUD | ✅ exists |
| AuditLogsView | `GET audit-logs`, `GET audit-logs/{id}` | ✅ exists |
| DevicesView | `GET devices` (per-user) | ⚠️ partial — see gaps |
| SettingsView | **admin settings** | ❌ no backend (module was dropped) |

**Backend gaps for full coverage:**
- **SettingsView** has no backend — the Admin Settings module was dropped. Either build it or hide the view.
- **DevicesView (all devices, admin-wide)**: backend `GET devices` is **current-user scoped**. An admin "all devices" listing endpoint doesn't exist yet.
- **EmployeesView with stress per user**: needs a combined users+latest-stress endpoint, or the frontend composes `users` + `stress/trends?userId=`.

## 5. Mutations, validation & errors

- Create/update/delete (users, roles, accounts, alerts ack/resolve) must call the backend and handle responses.
- Backend returns **ProblemDetails** for validation/errors — map these to the existing inline form errors and toasts (currently client-side only).
- **Pagination**: backend list endpoints return `PagedResult` (`items/pageNumber/pageSize/totalCount`). The existing `Pagination` component must drive server-side paging, not slice a full local array.

## 6. Infrastructure / cross-cutting

- **CORS** on the backend must allow the dashboard origin.
- **Real-time**: `LiveActivityFeed` is mock. For now use polling on `admin/activity-feed`; later wire SignalR (`NotificationHub` exists in backend; activity-feed SignalR was deferred).
- **Env/build**: add `.env`, `.env.example`, README run-against-backend notes, and production build config.
- **Date/enum formatting**: centralize formatting + enum→label maps (e.g. `HighStress` → "High Stress").

---

## Suggested path to a real frontend

1. Add `apiClient` + `VITE_API_URL` + TanStack Query.
2. Implement real auth (login → JWT → Bearer → refresh → 2FA → guard).
3. Replace backend-aligned **types** (ideally generated from Swagger).
4. Wire views to endpoints one by one (start with Dashboard/KPIs + Alerts).
5. Server-side pagination + loading/error states.
6. Decide on SettingsView (build Admin Settings backend or hide) and admin-wide Devices endpoint.
7. CORS + env + polling/SignalR for live feed.
