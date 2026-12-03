import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import type { Stream } from "@/hooks/useStreaming";
import { validateStreamContent } from "@/lib/content-moderation";
import { createWorkshop, saveWorkshopChapters, type OwnerWorkshop } from "@/lib/workshop-api";
import { formatChapter, parseChapterLines, safeHttps, workshopPath } from "@/lib/workshops";

export function ScheduleWorkshop({open,onClose,onCreated}: {open:boolean;onClose:()=>void;onCreated:()=>void}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const {toast} = useToast();
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fields = new FormData(e.currentTarget);
    const title = String(fields.get("title") ?? "").trim();
    const description = String(fields.get("description") ?? "").trim();
    const start = new Date(String(fields.get("start") ?? ""));
    const duration = Number(fields.get("duration"));
    const actionLabel = String(fields.get("actionLabel") ?? "").trim();
    const rawUrl = String(fields.get("actionUrl") ?? "").trim();
    const actionUrl = safeHttps(rawUrl);
    const contentError = validateStreamContent(title,description);
    if (contentError) { setError(contentError); return; }
    if (!title || !Number.isFinite(start.getTime()) || start.getTime()<=Date.now()) { setError("Enter a title and choose a future start time."); return; }
    if ((actionLabel && !actionUrl) || (rawUrl && (!actionLabel || !actionUrl))) { setError("Add both a button label and a valid HTTPS link, or leave both blank."); return; }
    setBusy(true);
    setError("");
    try {
      await createWorkshop({title,description,start:start.toISOString(),duration,actionLabel,actionUrl:actionUrl??""});
      toast({title:"Workshop scheduled",description:"Copy its link from Your workshops."});
      onCreated();
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not schedule the workshop."); }
    finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={next => {if (!next&&!busy) {setError("");onClose();}}}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader><DialogTitle>Schedule a workshop</DialogTitle><DialogDescription>One public link for registration, live viewing, and the replay.</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={submit}>
        <label className="block space-y-1 text-sm font-medium"><span>Workshop title</span><Input name="title" required maxLength={100} placeholder="Build your first creator storefront"/></label>
        <label className="block space-y-1 text-sm font-medium"><span>Description</span><Textarea name="description" rows={2} maxLength={1500} placeholder="What will attendees learn?"/></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block min-w-0 space-y-1 text-sm font-medium"><span>Starts at (your local time)</span><Input name="start" type="datetime-local" required/></label>
          <label className="block space-y-1 text-sm font-medium"><span>Calendar length</span><select name="duration" defaultValue="60" className="block h-10 w-full rounded-md border bg-background px-3">
            {[30,45,60,90,120].map(n=><option key={n} value={n}>{n} minutes</option>)}
          </select></label>
        </div>
        <fieldset className="space-y-2 rounded-lg border p-3">
          <legend className="px-1 text-sm font-semibold">Pinned action (optional)</legend>
          <label className="block space-y-1 text-sm"><span>Button label</span><Input name="actionLabel" maxLength={60} placeholder="Get the workshop guide"/></label>
          <label className="block space-y-1 text-sm"><span>HTTPS link</span><Input name="actionUrl" type="url" maxLength={1024} placeholder="https://…"/></label>
          <p className="text-xs text-muted-foreground">Shown during the workshop and on the replay.</p>
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button disabled={busy} type="submit" className="w-full">{busy ? "Scheduling…" : "Schedule workshop"}</Button>
      </form>
    </DialogContent>
  </Dialog>;
}

export function WorkshopCard({stream,workshop,canOpen,onOpen,onChanged}: {
  stream:Stream;workshop:OwnerWorkshop;canOpen:boolean;onOpen:()=>void;onChanged:()=>void;
}) {
  const [editing,setEditing] = useState(false);
  const [values,setValues] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const {toast} = useToast();
  async function save(e:FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await saveWorkshopChapters(stream.id,parseChapterLines(values));
      setEditing(false);
      onChanged();
      toast({title:"Replay chapters saved"});
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save chapters."); }
    finally { setBusy(false); }
  }
  return <Card><CardContent className="space-y-4 p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="font-bold">{stream.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{stream.status==="live" ? "Live" : stream.status==="ended" ? "Ended" :
          stream.scheduled_at ? new Date(stream.scheduled_at).toLocaleString() : "Scheduled"}</p></div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm"><Link to={workshopPath(stream.id)} target="_blank" rel="noopener noreferrer">View workshop</Link></Button>
        <Button type="button" variant="outline" size="sm" onClick={async()=>{
          try {
            await navigator.clipboard.writeText(new URL(workshopPath(stream.id),window.location.origin).href);
            toast({title:"Workshop link copied"});
          } catch { toast({title:"Could not copy the link",description:"Open View workshop and copy the address."}); }
        }}>Copy link</Button>
        {stream.status==="offline" && <Button type="button" size="sm" disabled={!canOpen} onClick={onOpen}>Open studio</Button>}
        {stream.status==="ended" && !editing && <Button type="button" size="sm" onClick={()=>{
          setValues(workshop.chapters.map(ch=>formatChapter(ch.seconds)+" "+ch.title).join("\n"));
          setError("");setEditing(true);
        }}>Edit chapters</Button>}
      </div>
    </div>
    <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted p-3 text-sm sm:grid-cols-4">
      {([["RSVPs",workshop.rsvps],["Live plays",workshop.live_plays],["Replay plays",workshop.replay_plays],["Action clicks",workshop.action_clicks]] as const).map(([label,count])=>
        <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="text-xl font-bold">{count}</dd></div>)}
    </dl>
    {editing && <form onSubmit={save} className="space-y-3">
      <label className="block space-y-1 text-sm font-medium"><span>Chapters (one per line)</span><Textarea value={values} onChange={e=>setValues(e.target.value)} maxLength={2300} placeholder={"0:00 Welcome\n5:30 Questions"}/></label>
      {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2"><Button disabled={busy} size="sm" type="submit">Save chapters</Button><Button disabled={busy} type="button" size="sm" variant="ghost" onClick={()=>setEditing(false)}>Cancel</Button></div>
    </form>}
  </CardContent></Card>;
}
