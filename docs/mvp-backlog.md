# IHIS MVP Backlog

## Epic 1: Identity and Access
- [x] Basic JWT auth and role model
- [x] Seed users for clinician/patient/admin
- [ ] External IAM integration (Keycloak)
- [ ] MFA for clinician accounts

## Epic 2: Core Clinical Data
- [x] Create/read Patient records
- [x] Create/read Encounter records
- [x] Create/read MedicationStatement records
- [x] Create/read Immunization records
- [ ] FHIR profile validation with national IG

## Epic 3: Consent and Privacy
- [x] Grant/revoke consent API
- [x] Enforce consent checks on sensitive access
- [ ] Fine-grained scope-level consent rules
- [ ] Consent expiry and revocation notifications

## Epic 4: Interoperability
- [ ] Facility adapter SDK
- [ ] HL7 v2 to FHIR mapping routes
- [ ] NHIA claims integration interface
- [ ] DHIS2 aggregate reporting connector

## Epic 5: Reliability and Security
- [x] Audit trail API
- [ ] Rate limiting and abuse controls
- [ ] At-rest encryption and key rotation
- [ ] Backups and disaster recovery drills
- [ ] Penetration test and remediation

## Epic 6: Pilot Ops
- [ ] Pilot onboarding playbook for 2-3 facilities
- [ ] Training material for clinicians/records officers
- [ ] KPI dashboard (adoption, timeliness, completeness)
- [ ] Incident response runbook
