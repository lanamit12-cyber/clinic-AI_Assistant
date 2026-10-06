# Dr Damle’s Private Doctor Portal

## What will be built
- Add a dedicated **Doctor portal** page for Dr Damle with her identity and dermatology practice context.
- Show only patients who have an appointment assigned to Dr Damle.
- Split her schedule into upcoming appointments and visit history, with clear status and visit notes.
- Let Dr Damle open a patient record to review that patient’s contact details, medical history, her previous visits, and her prescriptions.
- Update doctor navigation and sign-in so doctor accounts land in the doctor portal, while reception continues using the clinic dashboard.

## Privacy and access
- Keep all doctor portal reads inside authenticated server functions.
- Resolve the doctor from the signed-in account’s linked doctor profile; never accept a doctor ID from the browser.
- Restrict patient details, appointments, and prescriptions to records connected to the signed-in doctor.
- Block reception and patient-only accounts from the doctor portal and redirect them to their own workspace.

## Verification
- Sign in with the linked Dr Damle demo account and confirm the portal shows only her assigned records.
- Open one assigned patient and confirm only Dr Damle’s visit history is visible.
- Verify a patient not assigned to Dr Damle cannot be opened through the doctor portal.
- Check the phone and desktop layouts and confirm the app builds without errors.

## Technical details
- Add a doctor-scoped summary server function and a protected `/doctor-portal` route.
- Reuse the existing account-to-doctor link and appointment records; no duplicate patient or appointment data will be created.
- Preserve existing receptionist and patient access on the shared demo account, but make doctor sign-in land in the doctor portal.
