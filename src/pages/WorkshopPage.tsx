import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowUpRight, Calendar, Check, Radio, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ViewerPlayer } from "@/components/streaming/StreamingComponents";
import { readWorkshop, sendWorkshopSignal } from "@/lib/workshop-api";
import { formatChapter, safeHttps, uuidPattern, workshopCalendar, type Signal, type WorkshopSnapshot } from "@/lib/workshops";

function WorkshopEvent({id}: {id: string}) {
  const [event, setEvent] = useState<WorkshopSnapshot | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const [rsvp, setRsvp] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rsvpError, setRsvpError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [liveEnded, setLiveEnded] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const visitor = useRef("");
  const seen = useRef(new Set<Signal>());
  const inFlight = useRef(new Set<Signal>());

  useEffect(() => {
    try {
      visitor.current = sessionStorage.getItem("stl-workshop-visitor:" + id) || "";
      setRsvp(sessionStorage.getItem("stl-workshop-rsvp:" + id) === "yes");
    } catch { /* storage unavailable */ }
    if (!visitor.current) visitor.current = crypto.randomUUID();
    try { sessionStorage.setItem("stl-workshop-visitor:" + id, visitor.current); } catch { /* optional */ }
  }, [id]);

  useEffect(() => {
    let active = true;
    let pending = false;
    const check = async () => {
      if (!active || pending) return;
      pending = true;
      try {
        const data = await readWorkshop(id);
        if (active) { setEvent(data); setError(false); }
      } catch {
        if (active) setError(true);
      } finally { pending = false; }
    };
    void check();
    const interval = window.setInterval(() => { if (!document.hidden) void check(); }, 5000);
    const onVisible = () => { if (!document.hidden) void check(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; window.clearInterval(interval); document.removeEventListener("visibilitychange", onVisible); };
  }, [id, refresh]);

  async function signal(kind: Signal) {
    if (kind !== "rsvp") {
      try { if (localStorage.getItem("stl-cookie-consent") !== "accepted") return; }
      catch { return; }
    }
    if (!visitor.current || seen.current.has(kind) || inFlight.current.has(kind)) return;
    inFlight.current.add(kind);
    try { await sendWorkshopSignal(id, visitor.current, kind); seen.current.add(kind); }
    catch (err) { if (kind === "rsvp") throw err; }
    finally { inFlight.current.delete(kind); }
  }
  async function reserve() {
    setSaving(true);
    setRsvpError(false);
    try {
      await signal("rsvp");
      setRsvp(true);
      try { sessionStorage.setItem("stl-workshop-rsvp:" + id, "yes"); } catch { /* optional */ }
    } catch { setRsvpError(true); }
    finally { setSaving(false); }
  }
  function calendar(workshop: WorkshopSnapshot) {
    const url = URL.createObjectURL(new Blob([workshopCalendar(workshop, window.location.origin)], {type:"text/calendar;charset=utf-8"}));
    const a = document.createElement("a");
    a.href = url; a.download = "share-the-link-workshop.ics"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!event) return (
    <main className="min-h-screen bg-background px-5 py-20 text-center" aria-live="polite">
      <h1 className="text-2xl font-bold">{error ? "Could not load the workshop" : event === null ? "Workshop not found" : "Loading workshop…"}</h1>
      {error && <Button className="mt-5" onClick={() => setRefresh(n => n + 1)}>Try again</Button>}
      {event === null && !error && <Link className="mt-5 inline-block underline" to="/">Share The Link home</Link>}
    </main>
  );
  const phase = liveEnded && event.phase === "live" ? "ended" : event.phase;
  const waiting = phase === "scheduled" && new Date(event.scheduledAt).getTime() <= Date.now();
  const replay = safeHttps(event.replayUrl);
  const action = safeHttps(event.actionUrl);
  return (
    <main className="min-h-screen bg-muted/40 px-4 pb-14">
      <header className="mx-auto flex max-w-5xl items-center justify-between py-5">
        <Link className="font-bold tracking-tight" to="/">Share The Link</Link>
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Live workshops</span>
      </header>
      <article className="mx-auto max-w-5xl space-y-6">
        <section className="rounded-2xl border bg-card p-6 shadow-sm sm:p-9">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary" aria-live="polite">
            {phase === "live" ? <><Radio size={16}/> Live now</> : phase === "replay" ? <><Video size={16}/> Replay available</> : phase === "ended" ? "Workshop ended" : <><Calendar size={16}/> {waiting ? "Waiting for the host" : "Upcoming workshop"}</>}
          </p>
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">{event.title}</h1>
          {event.hostName && <p className="mt-3 text-muted-foreground">Hosted by {event.host ? <Link className="underline" to={"/"+encodeURIComponent(event.host)}>{event.hostName}</Link> : event.hostName}</p>}
          {event.description && <p className="mt-5 max-w-2xl whitespace-pre-wrap break-words text-muted-foreground">{event.description}</p>}
          {phase === "scheduled" && <>
            <p className="mt-6 font-medium"><time dateTime={event.scheduledAt}>{new Intl.DateTimeFormat(undefined,{dateStyle:"full",timeStyle:"short"}).format(new Date(event.scheduledAt))}</time> <span className="text-sm text-muted-foreground">· {event.durationMinutes} min · Your local time</span></p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button disabled={saving || rsvp} onClick={reserve}>{rsvp ? <><Check size={16}/> RSVP saved</> : saving ? "Saving…" : "Register interest"}</Button>
              <Button variant="outline" onClick={() => calendar(event)}>Add to calendar</Button>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">No account or email needed. Add the event to your calendar for a reminder on your device.</p>
            {rsvpError && <p role="alert" className="mt-2 text-sm text-destructive">Could not save your RSVP. Try again. You can still add it to your calendar.</p>}
          </>}
        </section>

        {error && <p role="status" className="text-sm text-muted-foreground">Could not refresh this event. Retrying automatically.</p>}
        {phase === "live" && event.room && <ViewerPlayer roomName={event.room} streamTitle={event.title}
           onPlaying={() => void signal("live_play")} onEnded={() => {setLiveEnded(true); setRefresh(n => n + 1);}} />}
        {phase === "ended" && <section className="rounded-2xl border bg-card p-6" aria-live="polite">
          <h2 className="font-semibold">The workshop has ended</h2>
          <p className="mt-2 text-muted-foreground">If the host shares a public recording, it will appear right here.</p>
        </section>}
        {phase === "replay" && replay && <section className="space-y-4">
          <h2 className="text-xl font-bold">Watch the replay</h2>
          <video ref={video} src={replay} controls playsInline preload="metadata" className="aspect-video w-full rounded-2xl bg-black"
            aria-label="Workshop replay" onPlaying={() => void signal("replay_play")} />
          {event.chapters.length > 0 && <div className="rounded-xl border bg-card p-4">
            <h3 className="mb-2 font-bold">Chapters</h3>
            <ul>{event.chapters.map((chapter,i) => <li key={i}>
              <button className="w-full rounded-md px-2 py-2 text-left hover:bg-muted" onClick={() => {
                if (video.current?.readyState) video.current.currentTime = chapter.seconds;
              }}><span className="mr-3 font-mono text-sm text-primary">{formatChapter(chapter.seconds)}</span>{chapter.title}</button>
            </li>)}</ul>
          </div>}
        </section>}
        {(phase === "live" || phase === "replay") && action && event.actionLabel && <aside className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-5">
          <h2 className="font-semibold">From the host</h2>
          <Button asChild><a href={action} target="_blank" rel="noopener noreferrer" onClick={() => void signal("action_click")}>{event.actionLabel}<ArrowUpRight size={16}/></a></Button>
        </aside>}
      </article>
    </main>
  );
}
export default function WorkshopPage() {
  const {workshopId} = useParams<{workshopId:string}>();
  return import.meta.env.VITE_STL_WORKSHOPS === "true" && workshopId && uuidPattern.test(workshopId) ? <WorkshopEvent key={workshopId} id={workshopId} /> :
    <main className="p-10 text-center"><h1 className="text-2xl font-bold">Workshop not found</h1><Link to="/" className="underline">Share The Link home</Link></main>;
}
