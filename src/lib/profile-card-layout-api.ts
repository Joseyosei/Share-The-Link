import { supabase } from "@/integrations/supabase/client";
import { boundedCardRead, parsePlacements, type CardLayoutMode, type CardPlacement } from "./profile-card-layout";
export type LayoutSnapshot={revision:number;cards:CardPlacement[]};
function snapshot(data:unknown):LayoutSnapshot {
 if(!data||typeof data!=="object")throw Error("Invalid layout response");
 const row=data as {revision:unknown;cards:unknown};
 if(typeof row.revision!=="number"||!Number.isSafeInteger(row.revision)||row.revision<0)throw Error("Invalid layout revision");
 return {revision:row.revision,cards:parsePlacements(row.cards)};
}
async function verifyOwner(userId:string){
 const {data,error}=await supabase.auth.getUser();
 if(error||data.user?.id!==userId)throw Error("Account changed. Open Appearance Studio again.");
}
export async function loadCardLayout(owner:string,mode:CardLayoutMode):Promise<LayoutSnapshot>{
 await verifyOwner(owner);
 const {data,error}=await (supabase as any).from("profile_card_layouts").select("revision,cards").eq("user_id",owner).eq("layout_mode",mode).maybeSingle();
 if(error)throw Error("Card publishing is not available until the approved database setup is applied.");
 return data?snapshot(data):{revision:0,cards:[]};
}
export async function publishCardLayout(owner:string,mode:CardLayoutMode,revision:number,cards:CardPlacement[]):Promise<LayoutSnapshot>{
 await verifyOwner(owner);
 const expected=parsePlacements(cards);
 const {data,error}=await (supabase as any).rpc("publish_profile_card_layout",{p_expected_owner:owner,p_mode:mode,p_revision:revision,p_cards:expected});
 if(error)throw Error(error.code==="40001"?"Another editor published first. Reload the saved layout before retrying.":"Card layout was not published. Verify the database setup and current profile.");
 const result=snapshot(data);
 if(result.revision!==revision+1||JSON.stringify(result.cards)!==JSON.stringify(expected))throw Error("The server did not confirm the full card arrangement. Reload to verify.");
 return result;
}
export async function publicCardLayout(username:string,mode:CardLayoutMode):Promise<CardPlacement[]>{
 return boundedCardRead((async()=>{
  try{
   const {data,error}=await (supabase as any).rpc("get_public_profile_card_layout",{lookup_username:username,p_mode:mode});
   return error?[]:parsePlacements(data||[]);
  }catch{return [];}
 })());
}
