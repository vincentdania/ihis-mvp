# Multi-Patient Cross-State Demo Data

This demo dataset shows how IHIS supports continuity of care across **five facilities** for **three patients**.

## Facilities covered

- `Kano`: Murtala Muhammad Specialist Hospital
- `Lagos`: Lagos University Teaching Hospital
- `Enugu`: University of Nigeria Teaching Hospital
- `Port Harcourt`: University of Port Harcourt Teaching Hospital / Rivers State University Teaching Hospital
- `Benin`: University of Benin Teaching Hospital

## Demo users

### Patients

- `Deborah Okonkwo`
  - Patient ID: `pat-deborah-001`
  - Login: `patient.deborah@ihis.ng / Deborah123!`
- `Amina Yusuf`
  - Patient ID: `pat-amina-001`
  - Login: `patient.amina@ihis.ng / Amina123!`
- `Emeka Nwosu`
  - Patient ID: `pat-emeka-001`
  - Login: `patient.emeka@ihis.ng / Emeka123!`

### Clinicians

- `Kano`: `clinician.kano@ihis.ng / KanoClinician123!`
- `Lagos`: `clinician.lagos@ihis.ng / LagosClinician123!`
- `Enugu`: `clinician.enugu@ihis.ng / EnuguClinician123!`
- `Port Harcourt`: `clinician.portharcourt@ihis.ng / PortHarcourtClinician123!`
- `Benin`: `clinician.benin@ihis.ng / BeninClinician123!`

## Care stories for presentation

1. `Deborah`:
- Cross-facility maternal care journey across Kano, Lagos, Enugu, Port Harcourt, and Benin.
- Demonstrates full continuity with shared timeline and active consent across all clinicians.

2. `Amina`:
- Diabetes management continuity between Port Harcourt and Benin.
- Demonstrates referral follow-up with medication updates and immunization events.

3. `Emeka`:
- Injury and orthopedic continuity between Benin and Lagos.
- Demonstrates emergency-to-follow-up transition and treatment updates.

## Seed command

```bash
npm run db:init
npm run seed:demo:deborah
```

## UI demo flow

1. Login as each patient and show their unique `Patient ID`.
2. For each patient, use `List Patient Consents` to show clinician permissions.
3. Login as a clinician in another state and load the same patient timeline.
4. Explain that IHIS keeps care continuous despite location changes.
