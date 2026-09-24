# Patient login and self-service portal

## What will be built
- Keep the existing patient email/password sign-in and account creation flow, with patient accounts automatically linked to their clinic record.
- Turn “My appointments” into a clear patient portal showing account identity, upcoming and previous visits, doctor, treatment notes, and status.
- Let patients book a new visit and cancel eligible future appointments without staff involvement.
- Fix the booking page’s session-loading flow so signed-in patients can reliably reach available doctors and time slots.
- Update patient-facing GlowCare page titles and navigation labels.

## Access and privacy
- All portal reads and cancellations remain authenticated and linked to the signed-in patient record.
- Patients cannot access staff pages or another patient’s appointments.
- Cancellation remains limited to the signed-in patient’s own future scheduled appointments.

## Verification
- Check type safety and the preview build.
- Test signed-out access redirects to patient sign-in.
- Test the signed-in portal and booking flow if a patient session can be obtained; otherwise report that authenticated testing is blocked.
