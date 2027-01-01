import { useState, useEffect, useRef } from "react";
import { Calendar, ArrowLeft, Check, Loader2, Video, Phone, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { utcBookingDate, readFreeBookingSlots, submitFreeBookingRequest } from "@/lib/booking-reliability";

interface BookingService { id: string; title: string; description: string; duration: number; price: number; currency: string; type: string; }
interface BookingWidgetProps { creatorId: string; creatorName: string; themeTextColor?: string; }
const icons = { video: Video, phone: Phone, "in-person": MapPin };

export const BookingWidget = ({ creatorId, creatorName }: BookingWidgetProps) => {
  const [services, setServices] = useState<BookingService[]>([]);
  const [service, setService] = useState<BookingService | null>(null);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [slotError, setSlotError] = useState("");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [requested, setRequested] = useState(false);
  const [retry, setRetry] = useState(0);
  const requestLock = useRef(false);

  useEffect(() => {
    let active = true;
    setServices([]); setService(null); setDate(""); setTime(""); setRequested(false);
    setLoading(true); setLoadError("");
    (async () => {
      try {
        const result = await supabase.from("booking_services")
          .select("id,title,description,duration,price,currency,type")
          .eq("creator_id", creatorId).eq("is_active", true).order("price");
        if (result.error) throw result.error;
        if (active) setServices((result.data || []) as BookingService[]);
      } catch { if (active) setLoadError("Booking services could not be loaded."); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [creatorId]);

  useEffect(() => {
    let active = true;
    setSlots([]); setTime(""); setReviewing(false); setSlotError(""); setSlotsLoading(false);
    if (!service || service.price !== 0 || !date) return;
    setSlotsLoading(true);
    (async () => {
      try {
        const result = await supabase.rpc("get_free_booking_slots" as never,
          { p_creator: creatorId, p_service: service.id, p_date: date } as never);
        if (active) setSlots(readFreeBookingSlots(result));
      } catch { if (active) setSlotError("Booking requests are temporarily unavailable. Try again or use the creator's external booking link, if listed."); }
      finally { if (active) setSlotsLoading(false); }
    })();
    return () => { active = false; };
  }, [creatorId, service, date, retry]);

  const submit = async () => {
    if (!service || !slots.includes(time) || requestLock.current) return;
    requestLock.current = true; setSubmitting(true); setError("");
    try {
      const state = await submitFreeBookingRequest({creatorId, serviceId: service.id, price: service.price, date, time, name, email, notes},
        payload => supabase.rpc("request_free_booking" as never, payload as never));
      if (state === "requested") {
        setRequested(true);
        setName(""); setEmail(""); setNotes("");
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Request could not be submitted."); }
    finally { requestLock.current = false; setSubmitting(false); }
  };

  if (loading) return <p role="status" className="py-4 text-center text-muted-foreground"><Loader2 className="inline w-5 h-5 animate-spin" /> Loading booking services…</p>;
  if (loadError) return <p role="alert" className="text-sm text-destructive">{loadError}</p>;
  if (!services.length) return null;

  if (requested) return <section role="status" className="text-center p-4 space-y-2 text-foreground">
    <Check className="w-8 h-8 mx-auto text-green-600" />
    <h3 className="text-lg font-bold">Booking request received</h3>
    <p>{service?.title} with {creatorName}</p>
    <p className="text-sm">{date} · {time} (creator's listed time)</p>
    <p className="text-sm text-muted-foreground">Pending creator confirmation. No payment has been taken. The creator must confirm the appointment and timezone directly; automated emails are not available.</p>
  </section>;

  return <section className="w-full space-y-3 text-foreground" aria-label="Booking requests">
    {!service ? <>
      <h3 className="font-semibold flex gap-2 items-center"><Calendar className="w-4 h-4" /> Booking requests</h3>
      <p className="text-xs text-muted-foreground">Free services accept appointment requests when availability is configured. Paid checkout is not available.</p>
      {services.map(s => {
        const Icon = icons[s.type as keyof typeof icons] || Video;
        const free = s.price === 0;
        return <article key={s.id} className="rounded-xl border border-border bg-background p-3 space-y-2">
          <p className="font-medium flex items-center gap-2"><Icon className="w-4 h-4" />{s.title}</p>
          {s.description && <p className="text-sm text-muted-foreground">{s.description}</p>}
          <p className="text-xs">{s.duration} min · {free ? "Free" : `${s.currency} ${s.price}`}</p>
          {free ? <Button variant="outline" size="sm" onClick={() => { setService(s); setError(""); }}>Request session</Button> :
          <p className="text-sm text-muted-foreground">Paid booking unavailable. No payment is collected.</p>}
        </article>;
      })}
    </> : <>
      <Button variant="ghost" size="sm" disabled={submitting} onClick={() => {setService(null);setDate("");setTime("");setReviewing(false);setError("");}}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
      <h3 className="font-semibold">{service.title} · Free request</h3>
      <p className="text-xs text-muted-foreground">Times are the creator's listed schedule, not converted to your timezone. Requests are not confirmed appointments. Choose a date from tomorrow through the next 90 days.</p>
      <label className="block text-sm">Date
        <Input type="date" className="mt-1" value={date} min={utcBookingDate(1)} max={utcBookingDate(90)} disabled={submitting || reviewing} onChange={e => {setDate(e.target.value);setError("");}} />
      </label>
      {slotsLoading && <p role="status">Checking available times…</p>}
      {slotError && <div><p role="alert" className="text-sm text-destructive">{slotError}</p><Button size="sm" variant="outline" onClick={() => setRetry(n => n + 1)}>Retry</Button></div>}
      {date && !slotsLoading && !slotError && !slots.length && <p className="text-sm text-muted-foreground">No available times on this date.</p>}
      {!!slots.length && <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Available times">
        {slots.map(slot => <Button key={slot} type="button" size="sm" disabled={reviewing || submitting} variant={time === slot ? "default" : "outline"} aria-pressed={time === slot} onClick={() => setTime(slot)}>{slot}</Button>)}
      </div>}
      {time && slots.includes(time) && !reviewing && <form className="space-y-2" onSubmit={e => {e.preventDefault();setReviewing(true);setError("");}}>
        <label className="block text-sm">Your name <Input autoComplete="name" required value={name} maxLength={120} onChange={e => setName(e.target.value)} /></label>
        <label className="block text-sm">Email <Input type="email" autoComplete="email" required value={email} maxLength={254} onChange={e => setEmail(e.target.value)} /></label>
        <label className="block text-sm">Notes (optional) <Textarea value={notes} maxLength={1000} onChange={e => setNotes(e.target.value)} /></label>
        <p className="text-xs text-muted-foreground">Your details will be shared with the creator for this booking request only.</p>
        <Button type="submit" className="w-full" disabled={!name.trim() || !email.trim()}>Review request</Button>
      </form>}
      {reviewing && <div className="rounded-xl border border-border bg-background p-3 space-y-2">
        <p className="font-semibold">Review request</p>
        <p className="text-sm">{service.title} · {date} · {time} · Free</p>
        <p className="text-sm break-all">{name} · {email}</p>
        {notes && <p className="text-sm whitespace-pre-wrap break-words">{notes}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button disabled={submitting} variant="outline" onClick={() => setReviewing(false)} className="mr-2">Back</Button>
        <Button disabled={submitting} onClick={submit}>{submitting ? "Submitting…" : "Submit free request"}</Button>
        {!submitting && error && <Button variant="ghost" onClick={() => setRetry(n => n+1)}>Refresh available times</Button>}
      </div>}
    </>}
  </section>;
};
