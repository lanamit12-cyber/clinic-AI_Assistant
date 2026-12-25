# Roadmap

- [ ] Review missed voice responses: fix stale hands-free language/history, verify multi-turn replies and stop/restart, and run regression checks before reporting readiness.

- [x] Add public-clinic RAG answers and a staff test panel; 72 tests pass, real English/Hindi answers and unknown-fee handoff passed. Fresh Marathi RAG answer also passed with no page errors; WhatsApp delivery awaits connection.

- [x] Stabilize Siya’s fixed female voice and spoken-confirmation booking: final English/Hindi/Marathi bookings saved, nine speech requests returned 200, and test appointments were cancelled. Publish the checked release in this turn.
- [ ] Connect the existing Meta business portfolio and WhatsApp Business Platform number; user encountered the business-creation limit, so reuse an existing portfolio instead of creating one. Automatic confirmations and n8n remain blocked by incomplete connections.

- [x] Fix Marathi voice detail capture and repeated questions: real chat transcription, missing-detail answers, and latest time corrections passed; live calls start and reply in Marathi, and transcript review tests preserve all four booking details. Publication requested. Natural caller fluency and full live-call handoff still require a real-phone check; the public-domain automated session could not sign in.

- [ ] Confirm Android Chrome physical-phone sound after Listening in both chat and live calls; original-tap speech unlock and the reused live player passed 44 tests plus signed-in real-transcription/live-track playback checks with no runtime errors or overflow. Publication requested; audible phone output remains the user's retest.

- [x] Restore patient spoken conversation: added automatic silence-ended microphone turns, mobile speech activation, and stop/error recovery; two signed-in real-transcription turns returned HTTP 200 and matching English speech requests, stop passed without alerts, and a live Vapi remote audio track plus speaker recovery passed at phone size without runtime errors or overflow. Device speech was simulated; physical-phone sound still needs the user's check. Publication requested after regression tests.

- [x] Fix the published Vapi startup failure caused by an empty production `events` stub: replaced the ineffective Vite alias with a self-contained browser SDK, passed 34 tests, published commit 087b6e5, and verified a signed-in public call reaches Listening and ends without the constructor error. Daily SDK emits a version-support warning; physical-phone audio remains a separate check.

- [x] Audit and harden the voice-agent demo: real English/Hindi/Marathi transcription returned HTTP 200, localized speaker selection and device history passed, a Hindi voice booking reached the patient portal, reception, and Dr Damle, and Vapi connection/greeting/mute/unmute plus incomplete-transcript protection passed. All 34 regression tests and the preview build passed; test records were removed. Publication of commit 8e93df9 was requested. Physical-phone Hindi/Marathi audio and a complete natural-speech Vapi booking handoff remain device checks below.

- [x] Add role-based account-area switching for unicorn.world025@gmail.com; verified patient, reception, Dr Damle, and admin navigation on a phone-sized signed-in session with no runtime errors or overflow. All 30 regression tests passed and permissions were unchanged.

- [x] Fix cross-language device voice selection, preserve reply speech locales, bound playback recovery, and report empty transcription. Signed-in phone-sized English/Hindi/Marathi replies, simulated speaker locales/replay, and microphone-denied feedback passed; 25 regression tests passed and build OK. These fixes are in preview, not newly published.
- [ ] Complete Android Chrome physical-phone checks: English audible reply confirmed by the user on a real phone; Hindi and Marathi microphone transcription and audible replies still pending, then Vapi live conversation and review handoff.

- [x] Recheck core demo on 15 December: 21 tests passed; fresh doctor/receptionist/admin password sign-ins passed using a temporary account; English/Hindi/Marathi booking prompts passed; confirmed Dr Damle booking appeared in the patient portal and reception, then in her doctor portal; attendance saved/restored; doctor Excel download and Vapi connect/mute/unmute/end passed; nine clinic screens had no runtime errors or phone overflow; published entry pages returned HTTP 200. Test appointment cancelled, reminders skipped, temporary clinic roles and doctor link removed.
- [ ] Complete production-only checks: physical-phone audible conversation and Vapi transcript handoff, real email verification/signup, automatic WhatsApp/SMS delivery and doctor booking/cancellation emails. Blocked by physical-device/email access and unconnected messaging services; these are not part of the verified core demo.

- [x] Add temporary manual WhatsApp contact while Business connection is unavailable; link checked in phone booking and clinic inbox
- [x] Verify multilingual Siya prompts, patient booking, reception dashboard, doctor portal, attendance and Excel export; real Vapi connection/mute/end passed; test booking cancelled and temporary staff roles removed
- [x] Run final tests and basic security checks and request publication; 21 tests passed and published homepage returns HTTP 200
- [ ] Confirm the latest deployment version and real-phone English/Hindi/Marathi audio; publish was scheduled, automated Vapi call controls passed, physical-device audio unavailable

- [ ] Connect the existing WhatsApp Business Platform number 9225320536 to this project and verify automatic delivery; no accessible WhatsApp connection is currently linked.

- [ ] Send a real WhatsApp test to 9225320536 and verify the incoming booking in the clinic inbox and Dr Damle’s portal (blocked until WhatsApp Business is connected and a patient replies)

- [x] Make the existing clinic WhatsApp inbox prominent at staff sign-in, dashboard, and navigation; signed-in phone access and refresh verified, actual incoming delivery awaits WhatsApp Business connection

- [x] Complete Siya spoken-response reliability and replay controls; signed-in chat confirmation saved a Dr Damle appointment in the patient portal, test visit cancelled; audible real-phone playback remains unverified

- [x] Save recorded booking voice notes privately and verify playback in patient portal and reception dashboard; verification visit cancelled

- [x] Add visible skincare clinic login and secure receptionist registration with clinic approval

- [x] Separate patient and clinic sign-in and verify confirmed patient bookings in reception and assigned-doctor views; verification bookings cancelled

- [x] Build and verify Dr Damle’s private doctor portal, assigned patients, visit history, and upcoming appointments

- [x] Make the patient companion open directly into the signed-in portal, with Siya booking and the same live records
- [x] Keep the QR entry and phone installation without caching private appointment pages
- [x] Refresh the clinic page for skincare and rename the patient booking entry Voice Chat Bot
- [x] Publish the refreshed GlowCare app
- [x] Link Dr Damle’s verified demo login to her doctor profile; shared demo receptionist and patient access retained
- [x] Repair Siya voice-chat booking so repeated slot requests stop and confirmed slots create appointments; verified a real booking in portal and dashboard
- [x] Replace AI-assisted booking with a credit-free date, doctor, time, and voice-reason form
- [x] Give reception a single review view for appointments, cancellations, and patient messages

- [x] Public booking page with 30-minute slots
- [x] Staff dashboard with attendance tick-off + Excel export
- [x] Reminder queue 2 hours before appointments
- [x] Voice assistant (browser speak & listen) in Marathi / Hindi / English, female voice
- [x] Swappable voice engine so ElevenLabs can be added later without a rebuild
- [x] Single clinic config file (dental now, skincare later)
- [x] Fixed female ElevenLabs chat speech; nine final English/Hindi/Marathi speech requests returned 200. Physical-phone audibility remains a device check.
- [ ] WhatsApp / SMS automatic reminder sending (needs Twilio account connected)
- [x] Account-bound patient booking and cancellation
- [x] Patient login and self-service portal with upcoming visits and appointment history
- [x] Per-doctor daily appointment list on the dashboard
- [ ] Email notification to the doctor when a patient books or cancels
- [x] Separate doctor vs receptionist access levels
  - [x] Add role-specific staff sign-in screens
  - [x] Scope doctor patients and appointments
  - [x] Restrict pages and navigation by role
  - [x] Verify signed-in reception and linked-doctor views of a new patient booking; fresh password entry remains a real-device check
- [x] WhatsApp Business bot for multilingual patient questions and direct appointment booking into live GlowCare records
- [x] Staff WhatsApp inbox with incoming chats, unread counts, manual replies, and Siya handoff
- [x] Full signed-in patient booking test against live GlowCare records
- [ ] Resolve Twilio 8001 authentication error and verify messaging credentials
- [x] Deploy the current working project; resume Twilio integration afterward
- [x] Sync the completed GlowCare code to the connected Clinic Buddy GitHub repository
- [x] Review remaining demo work and recheck the signed-in core workflow; outstanding production checks and external-service blockers are listed above, not presented as working features
- [x] Add a separate installable patient portal entry with a scannable QR code
- [x] Connect patient portal voice booking to the same live appointment records and staff dashboard
- [x] Verify Siya's confirmed booking receipt and patient portal against the shared clinic appointment record
- [x] Verify signed-in reception dashboard view of Siya bookings
- [x] Review Clinic Companion patient/staff experience and implement prioritized access improvements

- [x] Connect recorded speech to Siya chat and verify account-scoped device history

- [x] Fix repeating Siya booking questions and conversation state; spoken booking and correction verified
- [ ] Verify female speech on real devices; regional browser voice choices added, installed voices vary
- [x] Diagnose doctor access and improve sign-in errors; signed-in Dr Damle portal verified
- [ ] Verify fresh doctor password sign-in and audible speech across target devices; real-device audio/password checks unavailable
- [x] Integrate the existing Vapi clinic voice assistant on the patient voice page

- [x] Build admin dashboard for doctors, clinic hours, and receptionist approvals; demo account granted admin, live creation/save/approval verified, test data cleaned up

- [x] Prepare tomorrow’s demo: verified admin management, patient booking, clinic/doctor visibility, and Vapi call start/end with no runtime errors; external-service blockers reported
- [x] Vapi final patient speech can populate a reviewable date/time/doctor draft; separate authenticated confirmation saves it, with correction and false-receipt tests passing
- [ ] Verify spoken Vapi conversation and transcript handoff on real phones; automated call start/end passed, audible speech not verified
- [x] Requested publication of latest admin dashboard and Vapi review-to-confirm integration at clinic-buddy-aide.lovable.app; deployment completion not verified
- [x] Tested signed-in patient booking with recorded note, portal receipt, reception private audio loading, and Dr Damle booking visibility; seven staff pages loaded without alerts/runtime errors, test booking cancelled
- [x] Verify attendance changes, per-doctor Excel export, and phone-size reception appointments view end to end
- [ ] Verify fresh password entry, email verification/registration, and audible speech on real devices; needs real-device checks
- [ ] Fix "Error while creating account" during signup; reproduce and verify a new account can be created
- [ ] Connect WhatsApp Business so the bot sends/receives live messages (connection card pending user action)
