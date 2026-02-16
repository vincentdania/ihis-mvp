# IHIS Web App

Production-style web client for IHIS pilot operations.

## Features

- Login with role-aware behavior (`admin`, `clinician`, `patient`)
- Patient explorer and search (`/patients`)
- Patient timeline viewer (`/patients/:patientId/timeline`)
- Consent listing and updates (`/consents/*`)
- Activity log for demo/pilot presentations

## Run

```bash
cd /Users/vincentdania/Documents/ihims/apps/web
npm install
npm run dev
```

The app runs on `http://localhost:5173`.

## API base URL

Default: `http://localhost:4000`

Override with:

```bash
VITE_API_BASE_URL=http://localhost:4000 npm run dev
```
