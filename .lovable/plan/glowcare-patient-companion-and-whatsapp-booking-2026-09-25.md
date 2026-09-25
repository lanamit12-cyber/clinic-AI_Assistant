# GlowCare patient companion and WhatsApp booking

## What will be built
- Keep the patient portal as a separate signed-in experience from the clinic staff dashboard.
- Add a patient companion entry page with a scannable QR code that opens the published portal on a phone, plus an install prompt where the device supports it.
- Make Siya available inside the patient portal for English, Hindi, and Marathi voice-assisted appointment booking.
- Keep portal and WhatsApp bookings on the same live GlowCare appointment records so new visits appear immediately in receptionist and assigned-doctor views.
- Improve WhatsApp answers for common clinic questions, then guide patients through name, date, doctor, available slot, and visit purpose before confirming the live booking.
- Show a clear booking receipt in WhatsApp and refresh the patient portal/dashboard views from the shared records.

## Access and privacy
- Patient portal access remains account-bound; patients can only view and cancel their own eligible appointments.
- WhatsApp uses the sender’s phone to reuse an existing patient record where possible, without exposing portal records in chat.
- Doctors continue to see only their assigned appointments and linked patients; receptionists retain clinic-wide operational access.
- Incoming webhook requests remain signature-verified, duplicate-safe, and stored in the staff inbox.

## Priority improvements included
- Separate patient and staff entry points with clearer navigation.
- QR-based mobile access and installability rather than a second disconnected app.
- One booking source of truth shared by voice, portal form, WhatsApp, dashboard, reminders, and exports.
- Clear failure messages when WhatsApp delivery is not connected or a slot becomes unavailable.

## Verification
- Check type safety, build output, and current runtime errors.
- Run a full multilingual WhatsApp booking against live GlowCare records and confirm the appointment appears in the patient and clinic views.
- Verify the QR opens the published patient entry on mobile and install guidance appears only when supported.
- Verify doctor and receptionist visibility remains correctly scoped.

## External activation
- Real incoming and outgoing WhatsApp messages require the WhatsApp Business connection to be linked and its webhook subscribed to GlowCare’s public WhatsApp endpoint. The app will keep a visible connection-status message until activation is confirmed.
