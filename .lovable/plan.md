# Hospital Scheduling Optimizer

## Build
- Replace the home placeholder with a polished healthcare scheduling workspace and navigation for Overview, Doctors, Appointments, Scheduler, and Bookings.
- Implement the provided doctor/request/booking/preview contracts, realistic seeded demo data, local persistence, and a reset-to-demo action.
- Add doctor and appointment management forms; ensure the queue uses the exact priority, waiting-time, and requested-time ordering.
- Build preview and confirm flows with specialization matching, leave/unavailable checks, conflict-free placement, moved-slot reporting, and unscheduled messages.
- Add booking recovery proposals with accept/reject actions, and a centralized API service with endpoint TODOs for the future Spring Boot connection.

## Validation
- Add focused tests for queue ordering and scheduling rules using the exact scenarios in the brief.
- Verify all routes, per-page metadata, and the main preview/confirm/reset flow in the running app.

## Technical details
- Keep the app frontend-only: React state/localStorage, no authentication, database, or network calls.
- Use separate TanStack routes for the named pages and a shared client-side data provider; keep colors and type styling in `src/styles.css` semantic tokens.
