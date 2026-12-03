import { supabase } from "@/integrations/supabase/client";
import type { Chapter, Signal, WorkshopSnapshot } from "@/lib/workshops";

export type OwnerWorkshop = { stream_id: string; chapters: Chapter[]; rsvps: number; live_plays: number; replay_plays: number; action_clicks: number };
export async function readWorkshop(id: string) {
  const {data, error} = await supabase.rpc("workshop_snapshot" as never, {p_id:id} as never);
  if (error) throw error;
  return data as WorkshopSnapshot | null;
}
export async function listMyWorkshops() {
  const {data, error} = await supabase.rpc("my_workshops" as never);
  if (error) throw error;
  return (data ?? []) as OwnerWorkshop[];
}
export async function saveWorkshopChapters(id: string, chapters: Chapter[]) {
  const {data,error} = await supabase.rpc("save_workshop_chapters" as never,{p_id:id,p_chapters:chapters} as never);
  if (error || data !== true) throw new Error("Could not save chapters.");
}
export async function createWorkshop(input: {title:string; description:string; start:string; duration:number; actionLabel:string; actionUrl:string}) {
  const {data,error} = await supabase.rpc("schedule_workshop" as never, {
    p_title:input.title,p_description:input.description,p_start:input.start,p_duration:input.duration,
    p_label:input.actionLabel,p_url:input.actionUrl,
  } as never);
  if (error || typeof data !== "string") throw new Error("Could not schedule the workshop. Check the details and try again.");
  return data;
}
export async function sendWorkshopSignal(id: string, visitorId: string, kind: Signal) {
  const response = await fetch("/api/track-event?action=workshop",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({streamId:id,visitorId,kind}),keepalive:kind==="action_click",
  });
  if (!response.ok) throw new Error("Workshop activity not saved.");
}
