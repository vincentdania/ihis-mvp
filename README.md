# IHIS MVP (Nigeria)

This repository contains a practical MVP foundation for an interoperable health information system (IHIS) focused on Nigeria.

## What is included
- Product and architecture docs for a federated, FHIR-first MVP
- A runnable TypeScript API service for core workflows:
  - Patient registration
  - Clinical encounter capture
  - Medication records
  - Immunization records
  - Consent management
  - Audit logging
- A lightweight web UI served by the API at `/ui`:
  - Login
  - Patient timeline lookup
  - Consent grant/revoke for patient/admin roles
- A production-style React web app in `apps/web`:
  - Role-aware login and session handling
  - Patient explorer (`/patients`)
  - Timeline and consent workflows
- A Kotlin Android app scaffold in `apps/android-patient`:
  - Login, timeline fetch, consent operations
- Seed script and smoke tests

## Why this MVP scope
The MVP intentionally excludes high-risk complexity (blockchain, AI diagnostics, nationwide rollout) and focuses on proving:
1. Standardized health data exchange shape (FHIR-like resource handling)
2. Patient consent controls
3. Operational workflows at pilot-facility level
4. Basic public-health aggregation

## Quick start

### Prerequisites
- Node.js 20+
- npm 10+

### Run
```bash
npm install
npm run build
npm run db:init
npm run seed
npm run dev
```

The API runs on `http://localhost:4000`.
The web UI runs on `http://localhost:4000/ui`.

### React web app
```bash
npm run web:install
npm run web:dev
```

React app runs on `http://localhost:5173`.

## 24/7 Persistent Hosting (Render)

This repo includes a production deployment blueprint:
- `render.yaml` (service + persistent disk + env vars)
- `Dockerfile` (builds API + React app into one deployable service)
- `scripts/entrypoint.sh` (one-time DB bootstrap + demo seed if DB is empty)

### Deploy steps
1. Push this project to a GitHub repository.
2. In Render, create a new service from Blueprint and select that repository.
3. Render will detect `render.yaml` and provision:
   - Web service with health check at `/health`
   - Persistent disk mounted at `/var/data` for SQLite durability
4. After deploy completes, open:
   - `https://<your-render-url>/ui` for the web app
   - `https://<your-render-url>/health` for health status

### Demo credentials (auto-seeded on first boot)
- Admin: `admin@ihis.ng` / `Admin123!`
- Deborah: `patient.deborah@ihis.ng` / `Deborah123!`
- Amina: `patient.amina@ihis.ng` / `Amina123!`
- Emeka: `patient.emeka@ihis.ng` / `Emeka123!`

### Smoke test
In a second terminal:
```bash
npm run smoke
```

## Scripts
- `npm run dev`: run API with hot reload
- `npm run build`: compile TypeScript
- `npm run start`: run compiled API
- `npm run db:init`: create local SQLite schema
- `npm run seed`: seed demo users/patient
- `npm run seed:demo:deborah`: seed multi-patient demo (Kano/Lagos/Enugu/Port Harcourt/Benin)
- `npm run web:install`: install React web app dependencies
- `npm run web:dev`: run React web app in development mode
- `npm run web:build`: build React web app
- `npm run test`: run unit tests
- `npm run smoke`: run end-to-end curl smoke flow

## Key docs
- `docs/mvp-architecture.md`
- `docs/mvp-backlog.md`
- `docs/mvp-roadmap.md`

## Security note
This is an MVP scaffold for pilot use and technical validation. It is not production-ready until hardening tasks in the backlog are completed.
