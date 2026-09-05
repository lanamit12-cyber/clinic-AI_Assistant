# Rebuild Clinic Assistant App

## Goal
Build a clean, professional Clinic Assistant web app in the current project, replacing the blank placeholder page.

## What we'll build
A multi-route clinic management app with:
- Dashboard overview (today's appointments, quick stats)
- Patients list and patient detail
- Appointments schedule and booking
- Doctors directory
- Prescriptions (optional, can be deferred)
- Billing/invoices (optional, can be deferred)

## Technical approach
- Enable Lovable Cloud for persistent database, auth, and storage.
- Use TanStack Router file-based routes under `src/routes/`.
- Use Tailwind CSS with a calm, trustworthy medical color palette (soft blues/greens/teals, not the default dark slate).
- Store data in Lovable Cloud PostgreSQL tables with RLS policies.
- Use `createServerFn` for backend reads/writes.
- Add role-based access: clinic staff can manage patients and appointments; admin can manage doctors and billing.

## Phase 1: Foundation
- Enable Lovable Cloud.
- Update `src/styles.css` with a medical-friendly light theme.
- Replace `src/routes/index.tsx` with a landing/dashboard page.
- Add shared layout with navigation in `src/routes/__root.tsx`.

## Phase 2: Database & Auth
- Create migrations for:
  - `patients` (name, phone, email, date_of_birth, address, medical_history)
  - `doctors` (name, specialty, phone, email, bio)
  - `appointments` (patient_id, doctor_id, scheduled_at, status, notes)
  - `prescriptions` (patient_id, doctor_id, medication, dosage, instructions, created_at)
  - `invoices` (patient_id, amount, status, due_date)
  - `user_roles` for staff/admin roles
- Add RLS policies and grants.
- Add sign-in/sign-up routes for clinic staff.

## Phase 3: Core UI
- `/` Dashboard
- `/patients` and `/patients/$id`
- `/appointments` and `/appointments/new`
- `/doctors`
- `/prescriptions` (optional)
- `/billing` (optional)

## Phase 4: Polish
- Add route-specific `head()` metadata for SEO.
- Seed demo data so the preview is useful immediately.
- Add mobile-responsive navigation.

## Out of scope (unless requested)
- External calendar integrations
- SMS/email reminders
- Patient portal (public self-service)
- Insurance claims processing
