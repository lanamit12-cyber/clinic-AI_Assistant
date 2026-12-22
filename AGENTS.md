<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep Siya's AI call and run-ID fetch server-only, and derive booked receipts from saved appointments rather than generated text; this prevents false confirmations and duplicate tool-step bookings.
- Keep reception review data in authenticated server functions with a staff-role check; patient messages and clinic appointments are private.
- Parse explicit patient booking details before invoking Siya's AI, and save only after a separate confirmation; booking remains available during AI outages.
- Keep the installable patient experience on the existing authenticated portal and booking routes; this preserves one appointment source and patient-only access.
- Resolve doctor portal scope from the authenticated account’s doctor link and enforce it in both server reads and row policies; browser-supplied doctor IDs must never expand patient access.
- Parent auth and patient-directory routes render an Outlet for child paths; this keeps staff sign-in and individual patient records reachable without mounting the parent page’s redirect or list.
- Select patient versus clinic navigation by the route, not installation mode; patient sign-in lands only in the patient portal while explicit staff sign-in selects reception or doctor access.
- Reception dashboard reads require a reception role and include clinic-wide appointments, while the doctor portal always remains scoped to the authenticated doctor link; shared demo roles do not change either view’s scope.
- Receptionist registration requires verified email and existing reception-management approval; public signup metadata never grants staff privileges.
- Appointment voice notes are complete audio files saved by the authenticated booking handler in private storage, with reads gated by appointment RLS; recording and playback require no AI credits.
- Password recovery uses public forgot-password and reset-password routes with a recovery session, never account deletion or role reassignment; this preserves clinic access and appointments.
- Siya chat uses account-scoped device storage and an authenticated bounded WAV-to-SSE transcription endpoint; transcripts bypass clinic message persistence while confirmed appointments still use shared clinic records.
- Parse booking turns in order with natural-language dates and times, starting fresh after saved receipts; latest corrections must replace old answers instead of trapping patients in repeated questions.
- Regional speaker choices enumerate actual device voices and expose playback errors; never imply a country or state accent exists when the device has no matching voice.
- Device speech uses a shared locale-first voice selector, settles cancelled playback, and offers reply replay; this avoids stuck speaking states and lets patients recover blocked automatic audio.
- Patient hands-free conversation waits for audible reply completion before recording the next silence-ended turn and stops on playback errors or cancellation; this prevents echo, silent loops, and unintended submissions.
- Preserve each reply's speech locale and reject cross-language device voice fallback; language changes must not replay Hindi or Marathi through an English voice, and playback has bounded start/end recovery.
- The Vapi live call loads its browser-public key through a patient-only server function and imports the SDK on click; this keeps the call off SSR and away from staff or signed-out views.
- Load Vapi from the checked-in self-contained browser bundle in public/vendor, regenerated with scripts/build-vapi-browser.sh when upgrading the SDK; this prevents the publisher's Node events stub from breaking its EventEmitter superclass.
- Prime live-call audio on the original tap and reuse that element for remote tracks; keep recoverable autoplay errors separate from connection state and retry only remote audio inside a speaker-button tap, never the patient's microphone.
- Vapi patient transcripts populate a reviewable booking draft; only the authenticated confirmation handler saves it, so assistant speech cannot create false booking receipts.
- Keep language-specific live-call behavior in src/lib/vapi-assistant.ts: select the caller's transcription language and preserve cumulative details with one missing question at a time, without moving booking saves into the assistant.
- Clinic administration requires a server-verified admin role; saved public clinic hours drive slot generation, booking validation, and conversational answers without changing existing appointments.
- Keep manual WhatsApp contact links separate from automated messaging and saved appointment receipts; opening a phone chat never proves inbox delivery or a booking.
- Pin chat synthesis to one female identity and use locale-specific Indian female live-call voices; never silently switch provider or gender after a playback error.
- Process final live-call patient transcripts serially through authenticated booking functions and speak only the saved receipt; browser SDK speech alone never proves a booking.

- Retrieve only public clinic facts for WhatsApp RAG; keep booking saves deterministic and confirmed, and process signed incoming deliveries in event-started durable workflows so slow answers cannot lose incoming messages.
