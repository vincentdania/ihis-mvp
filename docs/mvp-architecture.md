# IHIS MVP Architecture

## Architecture decision
Use a **federated model** for pilot:
- Facility systems keep operational control
- Shared interoperability services standardize exchange
- Government/public-health systems receive aggregate or de-identified outputs

## Logical components
1. `ihis-api` (this repo)
- API gateway for pilot facilities
- Resource validation and persistence
- Consent checks
- Audit events
- Lightweight reports

2. Facility EMR adapters (next phase)
- Map legacy records into FHIR-compatible payloads
- Push updates to `ihis-api`

3. Patient app (next phase)
- View records
- Share/revoke consent
- Appointment reminders

4. Public health connector (next phase)
- Aggregate indicators
- Send to DHIS2/NCDC-compatible channels

## MVP resource scope
- `Patient`
- `Encounter`
- `MedicationStatement`
- `Immunization`
- `Consent`

## Data model (MVP)
- `users`: clinicians/patients/admin with hashed passwords and roles
- `resources`: generic JSON resources with `type`, `resource_id`, `patient_id`, `version`
- `consents`: grant/revoke sharing permissions per patient and target party
- `audit_logs`: append-only operation trail

## Security baseline
- JWT authentication
- Role checks (admin/clinician/patient)
- Password hashing (bcrypt)
- Audit logs for create/read/update actions

## Non-goals for MVP
- Blockchain ledger
- AI decision support
- National MPI and terminology server federation
- Full offline sync conflict engine

## Production target stack (post-MVP)
- HAPI FHIR JPA + PostgreSQL
- Keycloak IAM
- DHIS2 connector
- Android FHIR SDK patient/CHW app
