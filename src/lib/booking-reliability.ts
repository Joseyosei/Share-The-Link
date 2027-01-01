export const utcBookingDate = (days: number, now = new Date()) => {
  const date = new Date(now);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export function readFreeBookingSlots(result: { data: unknown; error: unknown }) {
  if (result.error || !Array.isArray(result.data) ||
      result.data.some(slot => typeof slot !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot)))
    throw Error("Booking requests are temporarily unavailable.");
  return [...new Set(result.data as string[])].sort();
}

export interface FreeRequestInput {
  creatorId: string; serviceId: string; price: number; date: string; time: string;
  name: string; email: string; notes: string;
}
export async function submitFreeBookingRequest(input: FreeRequestInput, call: (payload: {
  p_creator: string; p_service: string; p_date: string; p_time: string;
  p_name: string; p_email: string; p_notes: string;
}) => PromiseLike<{ data: unknown; error: unknown }>) {
  if (input.price !== 0) throw Error("Paid booking checkout is unavailable.");
  const p_name = input.name.trim(), p_email = input.email.trim(), p_notes = input.notes.trim();
  if (!input.creatorId || !input.serviceId || !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(input.time) || !p_name || p_name.length > 120 ||
      p_email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p_email) || p_notes.length > 1000)
    throw Error("Choose a date and time and enter valid contact details.");
  const result = await call({ p_creator: input.creatorId, p_service: input.serviceId, p_date: input.date,
    p_time: input.time, p_name, p_email, p_notes });
  if (result.error || result.data !== true)
    throw Error("Request not confirmed by the server. The slot may be unavailable. Please try again.");
  return "requested" as const;
}
