import { describe, expect, it, vi } from "vitest";
import { parsePlacements, reconcilePlacements, orderCards, resizeCard, stepCardSize, moveCard, bentoPlacement, boundedCardRead, isCardLayoutMode, MAX_LAYOUT_CARDS } from "../src/lib/profile-card-layout";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const links=[{id:id(1),title:"A"},{id:id(2),title:"B",bento_size:"2x1"},{id:id(3),title:"C"}];
describe("profile card arrangements",()=>{
 it("keeps the three legacy layouts untouched and validates sizes",()=>{
  for(const old of ["list","bento","business","editorial",null])expect(isCardLayoutMode(old)).toBe(false);
  for(const mode of ["gallery","business-studio","business-showcase"])expect(isCardLayoutMode(mode)).toBe(true);
  expect(bentoPlacement("feature")).toBe("2x2");
  expect(stepCardSize("small",-1)).toBe("small");expect(stepCardSize("wide",1)).toBe("feature");expect(stepCardSize("feature",1)).toBe("feature");
 });
 it("rejects extra fields, invalid IDs, unknown sizes, duplicates and oversized arrays",()=>{
  for(const value of [[{id:"invalid",size:"small"}],[{id:id(1),size:"large"}],[{id:id(1),size:"small",url:"secret"}],[{id:id(1),size:"small"},{id:id(1),size:"wide"}],Array.from({length:MAX_LAYOUT_CARDS+1},(_,i)=>({id:id(i),size:"small"}))])expect(()=>parsePlacements(value)).toThrow();
 });
 it("reorders only saved IDs, ignores removed links and appends newly created links",()=>{
  const saved=parsePlacements([{id:id(3),size:"feature"},{id:id(9),size:"small"},{id:id(1),size:"wide"}]);
  expect(reconcilePlacements(links,saved)).toEqual([{id:id(3),size:"feature"},{id:id(1),size:"wide"},{id:id(2),size:"wide"}]);
  expect(orderCards(links,saved).map(l=>l.id)).toEqual([id(3),id(1),id(2)]);
  expect(orderCards(links,[])).toEqual(links);
 });
 it("falls back to actual profile defaults when optional layout storage times out or errors",async()=>{
  vi.useFakeTimers();
  try{
   const pending=boundedCardRead(new Promise(()=>{}),100);
   await vi.advanceTimersByTimeAsync(101);
   expect(await pending).toEqual([]);
   expect(await boundedCardRead(Promise.reject(Error("unavailable")))).toEqual([]);
  }finally{vi.useRealTimers();}
 });
 it("moves and resizes immutable draft copies, preserving old snapshot for undo",()=>{
  const original=reconcilePlacements(links,[]);
  const moved=moveCard(original,id(3),id(1));
  const resized=resizeCard(moved,id(3),"feature");
  expect(resized[0]).toEqual({id:id(3),size:"feature"});
  expect(original[0]).toEqual({id:id(1),size:"small"});
  expect(moveCard(original,id(99),id(1))).toBe(original);
 });
});
