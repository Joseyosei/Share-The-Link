export const CARD_LAYOUT_MODES = ["gallery","business-studio","business-showcase"] as const;
export type CardLayoutMode = typeof CARD_LAYOUT_MODES[number];
export const CARD_SIZES = ["small","wide","feature"] as const;
export type CardSize = typeof CARD_SIZES[number];
export type CardPlacement = { id:string; size:CardSize };
export const MAX_LAYOUT_CARDS=100;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const isCardLayoutMode=(mode:unknown):mode is CardLayoutMode=>CARD_LAYOUT_MODES.includes(mode as CardLayoutMode);
export function parsePlacements(value:unknown):CardPlacement[] {
 if(!Array.isArray(value)||value.length>MAX_LAYOUT_CARDS)throw Error("Invalid card arrangement");
 const seen=new Set<string>();
 return value.map(x=>{
  if(!x||typeof x!=="object"||Object.keys(x).length!==2||typeof x.id!=="string"||!UUID.test(x.id)||!CARD_SIZES.includes(x.size)||seen.has(x.id))throw Error("Invalid or duplicate card");
  seen.add(x.id);return {id:x.id,size:x.size};
 });
}
export type CardLink={id:string; title:string; bento_size?:string|null; link_group?:string|null; is_active?:boolean|null; is_featured?:boolean|null};
export function reconcilePlacements(links:readonly CardLink[], saved:readonly CardPlacement[]):CardPlacement[]{
 const allowed=new Map(links.slice(0,MAX_LAYOUT_CARDS).map(link=>[link.id,link]));
 const order=saved.filter(card=>allowed.delete(card.id));
 return [...order,...Array.from(allowed.values(),link=>({
  id:link.id,size:(link.bento_size==="2x1"?"wide":link.bento_size==="1x2"||link.bento_size==="2x2"?"feature":"small") as CardSize,
 }))].slice(0,MAX_LAYOUT_CARDS);
}
export function orderCards<T extends {id:string}>(links:readonly T[], saved:readonly CardPlacement[]):T[]{
 const remaining=new Map(links.map(link=>[link.id,link]));
 const ordered:T[]=[];
 for(const card of saved){const item=remaining.get(card.id);if(item){ordered.push(item);remaining.delete(card.id);}}
 return [...ordered,...remaining.values()];
}
export function resizeCard(cards:CardPlacement[],id:string,size:CardSize):CardPlacement[]{
 if(!CARD_SIZES.includes(size))return cards;
 return cards.map(card=>card.id===id?{...card,size}:card);
}
export function stepCardSize(size:CardSize,delta:number):CardSize {
 return CARD_SIZES[Math.max(0,Math.min(CARD_SIZES.length-1,CARD_SIZES.indexOf(size)+Math.sign(delta)))];
}
export function moveCard(cards:CardPlacement[],from:string,to:string):CardPlacement[]{
 const a=cards.findIndex(c=>c.id===from),b=cards.findIndex(c=>c.id===to);
 if(a<0||b<0||a===b)return cards;
 const next=[...cards];const [card]=next.splice(a,1);next.splice(b,0,card);return next;
}
export const bentoPlacement=(size:CardSize)=>size==="feature"?"2x2":size==="wide"?"2x1":"1x1";

/** An optional appearance read must never hold the actual profile hostage. */
export async function boundedCardRead(read:Promise<CardPlacement[]>,timeoutMs=1500):Promise<CardPlacement[]>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  return await Promise.race([read.catch(()=>[]),new Promise<CardPlacement[]>(resolve=>{timer=setTimeout(()=>resolve([]),timeoutMs);})]);
 }finally{if(timer)clearTimeout(timer);}
}
