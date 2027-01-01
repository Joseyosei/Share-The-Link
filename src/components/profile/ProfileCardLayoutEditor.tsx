import { useEffect, useMemo, useRef, useState } from "react";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { CARD_SIZES, MAX_LAYOUT_CARDS, reconcilePlacements, moveCard, resizeCard, stepCardSize, type CardLayoutMode, type CardLink, type CardPlacement, type CardSize } from "@/lib/profile-card-layout";
import { loadCardLayout, publishCardLayout, type LayoutSnapshot } from "@/lib/profile-card-layout-api";
import "./profile-card-layout.css";

function EditableCard({card,link,first,last,disabled,onMove,onResize}:{card:CardPlacement;link:CardLink;first:boolean;last:boolean;disabled:boolean;onMove:(delta:number)=>void;onResize:(size:CardSize)=>void}) {
 const {attributes,listeners,setNodeRef,transform,transition}=useSortable({id:card.id,disabled});
 const resizeStart=useRef<number|null>(null);
 return <li ref={setNodeRef} style={{transform:CSS.Transform.toString(transform),transition}} className="min-w-0 border rounded-xl p-3 bg-card space-y-2">
  <div className="flex items-center gap-2 min-w-0">
   <button type="button" {...attributes} {...listeners} disabled={disabled} className="touch-none min-h-11 min-w-11 rounded-md border text-xl" aria-label={"Drag "+link.title}>⠿</button>
   <div className="flex-1 min-w-0"><p className="font-medium break-words">{link.title}</p>{link.link_group&&<p className="text-xs text-muted-foreground break-words">{link.link_group}</p>}</div>
   <Button type="button" size="sm" variant="outline" disabled={disabled||first} onClick={()=>onMove(-1)} aria-label={"Move "+link.title+" up"}>↑</Button>
   <Button type="button" size="sm" variant="outline" disabled={disabled||last} onClick={()=>onMove(1)} aria-label={"Move "+link.title+" down"}>↓</Button>
  </div>
  <div className="flex flex-wrap items-center gap-2">
   <label className="text-xs">Card size <select className="ml-1 bg-background rounded border p-2" aria-label={"Size of "+link.title} value={card.size} disabled={disabled} onChange={event=>onResize(event.target.value as CardSize)}>
    {CARD_SIZES.map(size=><option key={size} value={size}>{size}</option>)}
   </select></label>
   <button type="button" disabled={disabled} className="touch-none min-h-11 rounded-md border px-3 text-xs cursor-ew-resize" aria-label={"Resize "+link.title+" (drag horizontally or press Enter)"}
    onPointerDown={event=>{resizeStart.current=event.clientX;event.currentTarget.setPointerCapture(event.pointerId);}}
    onPointerUp={event=>{if(resizeStart.current!==null){const delta=event.clientX-resizeStart.current;if(Math.abs(delta)>18)onResize(stepCardSize(card.size,delta));resizeStart.current=null;} }}
    onPointerCancel={()=>{resizeStart.current=null;}}
    onClick={event=>{if(event.detail===0)onResize(CARD_SIZES[(CARD_SIZES.indexOf(card.size)+1)%CARD_SIZES.length]);}}>↔ Resize</button>
  </div>
 </li>;
}
const EMPTY:LayoutSnapshot={revision:0,cards:[]};
const SAMPLE_LINKS:CardLink[]=[
 {id:"00000000-0000-4000-8000-000000000001",title:"Latest project",link_group:"Featured"},
 {id:"00000000-0000-4000-8000-000000000002",title:"Services",link_group:"Explore"},
 {id:"00000000-0000-4000-8000-000000000003",title:"Journal",link_group:"Explore"},
 {id:"00000000-0000-4000-8000-000000000004",title:"Contact",link_group:"Explore"},
];
export function ProfileCardLayoutEditor({owner,mode,links,sample=false}:{owner:string;mode:CardLayoutMode;links:readonly CardLink[];sample?:boolean}){
 const eligible=useMemo(()=>links.filter(link=>link.is_active!==false).slice(0,MAX_LAYOUT_CARDS),[links]);
 const byId=useMemo(()=>new Map(eligible.map(l=>[l.id,l])),[eligible]);
 const [snapshot,setSnapshot]=useState<LayoutSnapshot>(EMPTY),[draft,setDraft]=useState<CardPlacement[]|null>(null),[history,setHistory]=useState<CardPlacement[][]>([]);
 const [ready,setReady]=useState(sample),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[retry,setRetry]=useState(0),[wide,setWide]=useState(false);
 const active=useRef(true);
 useEffect(()=>{
  active.current=true;let cancelled=false;
  setSnapshot(EMPTY);setDraft(null);setHistory([]);setNotice("");setReady(sample);setBusy(false);
  if(!sample) loadCardLayout(owner,mode).then(value=>{if(!cancelled){setSnapshot(value);setReady(true);}}).catch(error=>{if(!cancelled)setNotice(String(error.message||error));});
  return ()=>{cancelled=true;active.current=false;};
 },[owner,mode,retry,sample]);
 const current=reconcilePlacements(eligible,draft??snapshot.cards);
 const baseline=reconcilePlacements(eligible,snapshot.cards);
 const dirty=JSON.stringify(current)!==JSON.stringify(baseline);
 const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:8}}),useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
 const change=(next:CardPlacement[])=>{
  if(busy||JSON.stringify(next)===JSON.stringify(current))return;
  setHistory(h=>[...h.slice(-19),current]);setDraft(next);setNotice("");
 };
 const finishDrag=(event:DragEndEvent)=>{if(event.over)change(moveCard(current,String(event.active.id),String(event.over.id)));};
 const discard=()=>{setDraft(null);setHistory([]);setNotice("");};
 const publish=async()=>{
  if(!sample&&(!ready||!dirty)||busy)return;
  if(sample){setSnapshot(s=>({revision:s.revision+1,cards:current}));setDraft(null);setHistory([]);setNotice("Demo published to this sample only. Reloading resets it. No account or database was changed.");return;}
  setBusy(true);setNotice("");
  try{
   const saved=await publishCardLayout(owner,mode,snapshot.revision,current);
   if(active.current){setSnapshot(saved);setDraft(null);setHistory([]);setNotice("Card arrangement published.");}
  }catch(error:any){if(active.current)setNotice(String(error.message||error));}
  finally{if(active.current)setBusy(false);}
 };
 return <section className="rounded-xl border p-3 sm:p-5 space-y-4" aria-label="Card arrangement editor">
  <div><h3 className="font-semibold text-lg">Arrange your cards</h3><p className="text-sm text-muted-foreground">Drag to reorder, use the arrow keys/buttons, or resize to Small, Wide and Feature. The original links and legacy layouts stay unchanged. Business links stay in their existing featured/grouped sections.</p></div>
  {sample?<p className="text-xs font-medium">Fictional sandbox preview · publishing changes this demo only.</p>:!ready&&<p className="text-xs text-muted-foreground">{notice ? "Preview only. Real publishing is unavailable until the database contract can be verified." : "Loading saved card arrangement. Publishing requires the new database contract."}</p>}
  {links.length>MAX_LAYOUT_CARDS&&<p className="text-xs text-muted-foreground">The first {MAX_LAYOUT_CARDS} active links can be arranged. Remaining links keep their original order.</p>}
  {notice&&<p role="status" className="text-sm border rounded-lg p-2">{notice}</p>}
  {current.length===0?<p className="text-sm text-muted-foreground">Add an active link first.</p>:<DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={finishDrag}>
    <SortableContext items={current.map(c=>c.id)} strategy={verticalListSortingStrategy}><ul className="space-y-2">
    {current.map((card,index)=><EditableCard key={card.id} card={card} link={byId.get(card.id)!} first={index===0} last={index===current.length-1} disabled={busy}
      onMove={delta=>{const other=current[index+delta];if(other)change(moveCard(current,card.id,other.id));}} onResize={size=>change(resizeCard(current,card.id,size))}/>)}
    </ul></SortableContext></DndContext>}
  <div className="flex flex-wrap gap-2">
   <Button type="button" variant="outline" disabled={!history.length||busy} onClick={()=>{setDraft(history[history.length-1]);setHistory(h=>h.slice(0,-1));setNotice("");}}>Undo</Button>
   <Button type="button" variant="outline" disabled={!dirty||busy} onClick={discard}>Discard edits</Button>
   <Button type="button" variant="outline" disabled={busy||!current.length} onClick={()=>change(reconcilePlacements(eligible,[]))}>Reset arrangement</Button>
   {!sample&&<Button type="button" variant="ghost" disabled={busy||dirty} onClick={()=>setRetry(x=>x+1)}>Reload saved cards</Button>}
   <Button type="button" disabled={!ready||busy||!dirty||!current.length} onClick={()=>void publish()}>{busy?"Publishing…":sample?"Publish demo":"Publish card arrangement"}</Button>
  </div>
  <div><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-medium">{dirty?"Unsaved card preview":"Saved card preview"}</h4><div className="flex gap-1"><Button type="button" size="sm" variant={wide?"outline":"default"} aria-pressed={!wide} onClick={()=>setWide(false)}>Mobile</Button><Button type="button" size="sm" variant={wide?"default":"outline"} aria-pressed={wide} onClick={()=>setWide(true)}>Desktop</Button></div></div>
   <p className="text-xs text-muted-foreground mb-2">Layout-only preview. Existing link content, colours and live services remain unchanged.</p>
   <div className={"stl-edit-card-grid "+(wide?"stl-edit-card-wide":"max-w-xs mx-auto")}>{current.map(card=><div key={card.id} data-size={card.size} className="rounded-xl bg-muted border p-3 break-words flex flex-col justify-between"><strong className="text-sm">{byId.get(card.id)?.title}</strong><small className="text-muted-foreground">{card.size} ↗</small></div>)}</div>
  </div>
 </section>;
}
export function SampleCardLayoutEditor(){return <ProfileCardLayoutEditor sample owner="fictional" mode="gallery" links={SAMPLE_LINKS}/>;}
