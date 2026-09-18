# Doctor and Receptionist Access

## What will be built
- Add a staff sign-in choice for **Doctor** and **Receptionist**, while keeping patient account access separate.
- After sign-in, verify the account’s assigned role and send staff to the correct workspace.
- Show role-aware navigation so each staff member only sees pages and actions allowed for their role.
- Give doctors a personal daily view containing only appointments and patient records assigned to their linked doctor profile.
- Give receptionists clinic operations access for appointments, patient intake, reminders, and exports, without doctor-management or administrator controls.
- Block direct access to disallowed pages, not just hide their links.

## Security and data rules
- Enforce permissions on the server for every protected read and write.
- Doctors may read and update only appointments assigned to their doctor record and only patients connected to those appointments.
- Receptionists may manage clinic appointments and patients, but cannot add doctors or grant roles.
- Keep administrator-only doctor creation unchanged.
- Reject staff sign-in when the account lacks the selected role or has no required doctor link.

## Verification
- Check the app build and current error logs.
- Test doctor and receptionist sign-in behavior and redirects.
- Verify a doctor cannot access another doctor’s appointments or patient record.
- Verify a receptionist can manage operational records but cannot access admin-only doctor controls.
- Confirm signed-out users cannot open staff pages.
