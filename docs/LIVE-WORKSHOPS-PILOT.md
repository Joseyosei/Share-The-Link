# Live workshops pilot

For a creator who already brings an audience: schedule a workshop in **Live Streaming → Schedule workshop**, share its single `/workshop/:id` link, and open the studio for that exact event. Viewers can register interest without an account, download a calendar event with a 15-minute reminder, and return to the same URL for the live broadcast and public replay. The optional HTTPS action stays with the event through live and replay. Afterward, the host can add chapters and see approximate, per-tab-session RSVPs, playback starts, and button clicks.

RSVPs collect no name or email. They are interest signals, not reserved seats, email subscriptions, or purchase/conversion data. The calendar file is the reminder mechanism in this version. Playback and click metrics respect the site’s analytics consent selection; an explicit RSVP is saved regardless of that selection. No services contact attendees.

## Stage it first

1. Apply `20261203110500_live_workshops.sql` in a staging Supabase project that has the existing streams, profiles and recordings schema. Check the new public, authenticated and server-only RPC permissions.
2. Add `VITE_STL_WORKSHOPS=true` only to the test deployment. This is a build-time flag; rebuild after changing it. Keep the existing Supabase and Blob environment values scoped to the staging project. The existing `/live/:username` route, checkout and tipping are not part of this feature's release.
3. With a signed-in creator and a separate anonymous phone/tab, schedule a workshop with a guide link. Confirm the public page and calendar download, open its studio, and actually send video and audio. Test two simultaneous viewers, a reconnection, and your browser's camera/mic permission handling. End the workshop and wait in the creator tab while the replay uploads. Confirm the old public link becomes the replay and add/seek chapters. Confirm setting the recording private removes it from the workshop page. Previously shared raw public Blob links are not made private by that change.
4. Confirm the creator dashboard shows RSVP, live play, replay play and action click counts, with no raw visitor records available to creators. The per-tab random ID is scoped to this workshop and used only for deduplication. Counts are indicative only and should never determine payouts or admissions. Workshop open pages currently poll every five seconds while visible, intended for a small test cohort.
5. Release to a limited pilot only after the real device rehearsal. If a preview is misconfigured, disable the build flag and redeploy the same code; data remains intact.

## Known scope and next engineering step

The pilot reuses the existing browser-to-browser camera/recording path. The creator needs to leave the tab open while the replay uploads. Large audiences, captions, workshop chat/moderation, email reminders, and automatic server-side recordings are not shipped here. Do not use this as a large public event platform yet.

For the managed-media release, provision an isolated Amazon IVS test channel with one publisher and a controlled audience. Route playback through a provider adapter that gives the existing public workshop page the same scheduled/live/ended/replay phases. Ingest from OBS first, then add the browser broadcast SDK. Reconcile provider stream-state events server-side, record to a staging bucket, and publish the replay only after processing is complete. Keep stream credentials host-only and out of the public snapshot. Before expanding, load-test mobile playback and reconnects, add accessible captions and host moderation, and measure delivery spend per viewer-hour.
