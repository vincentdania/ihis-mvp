# IHIS MVP Roadmap (Starting February 2026)

## Phase 0 (Week 1)
- Finalize pilot scope and facility partners
- Confirm data governance and consent policy
- Freeze MVP dataset and workflow definitions

## Phase 1 (Weeks 2-4)
- Implement auth, resource persistence, and audit logs
- Build patient/encounter/medication/immunization APIs
- Build consent grant/revoke and enforcement
- Run integration and smoke tests

## Phase 2 (Weeks 5-7)
- Add facility integration adapters (pilot-specific)
- Add basic dashboards and reporting endpoints
- Implement hardening baseline (rate limits, validation tightening)

## Phase 3 (Weeks 8-10)
- Pilot rollout in 1-2 facilities
- Training and supervised usage
- Defect triage and performance tuning

## Phase 4 (Weeks 11-12)
- Pilot review against KPIs
- Go/no-go for expanded rollout
- Finalize post-MVP plan: Keycloak + HAPI + DHIS2 pipeline

## Initial KPIs
- % encounters captured digitally within 24h
- % patients with complete demographics
- median API response time
- failed auth attempts per week
- consented data-sharing events vs blocked events
