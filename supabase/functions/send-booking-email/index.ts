// Booking confirmation emails are not verified against persisted bookings yet.
// Close the old public arbitrary-recipient endpoint until a server-owned,
// booking-bound and idempotent delivery path is independently validated.
Deno.serve((req) => {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  return new Response(JSON.stringify({ success: false, emailSent: false, error: "Booking email delivery unavailable." }), { status: req.method === "POST" ? 503 : 405, headers });
});
