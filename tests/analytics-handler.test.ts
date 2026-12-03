import { beforeEach, expect, it, vi } from "vitest";

const fx = vi.hoisted(() => ({
  events: [] as Array<{event_type:string;created_at:string;visitor_id?:string;link_id?:string}>,
  fail: false, ranges: [] as Array<[number,number]>, ownerFilters: [] as string[],
  user: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>({from:(table:string)=>{
  const q={
    select:()=>q, gte:()=>q, order:()=>q,
    eq:(column:string,value:string)=>{if(column==="user_id")fx.ownerFilters.push(value);return q;},
    range:async(start:number,end:number)=>{
      expect(table).toBe("analytics_events");
      fx.ranges.push([start,end]);
      return fx.fail?{error:{code:"stub"},data:null}:{error:null,data:fx.events.slice(start,end+1)};
    },
    in:async(_column:string,ids:string[])=>({data:ids.map(id=>({id,title:"Demo link"})),error:null}),
  };
  return q;
}})}));
vi.mock("../api/_lib/auth.js",()=>({verifyAuth:async()=>({userId:fx.user}),unauthorized:()=>{}}));
vi.mock("../api/_lib/rate-limit.js",()=>({isRateLimited:()=>false,getClientIp:()=>"local",tooManyRequests:()=>{}}));
vi.mock("../api/_lib/founder-intelligence.js",()=>({default:vi.fn()}));
vi.mock("../api/_lib/creator-onboarding.js",()=>({default:vi.fn()}));
vi.mock("../api/_lib/storefront-studio.js",()=>({default:vi.fn()}));
vi.mock("../api/_lib/social-engine.js",()=>({default:vi.fn()}));
import handler from "../api/analytics-data";

async function analytics(body:any={}){
  const r={statusCode:200,body:null as any,setHeader:()=>{},status(n:number){this.statusCode=n;return this;},json(x:any){this.body=x;return this;}};
  await handler({method:"POST",headers:{},query:{},body} as any,r as any);
  return r;
}
beforeEach(()=>{ fx.events=[];fx.fail=false;fx.ranges.length=0;fx.ownerFilters.length=0; });

it("returns a real zero on an empty event lookup but no metrics on a query failure",async()=>{
  expect((await analytics()).body).toMatchObject({totalViews:0,totalClicks:0});
  fx.fail=true;
  const r=await analytics();
  expect(r.statusCode).toBe(503);
  expect(r.body).toMatchObject({code:"ANALYTICS_UNAVAILABLE"});
  expect(r.body).not.toHaveProperty("totalViews");
});

it("paginates events and scopes both events and titles to the signed-in account",async()=>{
  const created_at=new Date().toISOString();
  fx.events=Array.from({length:501},(_,i)=>({event_type:"profile_view",created_at,visitor_id:"visitor-"+i}));
  fx.events.push({event_type:"link_click",created_at,link_id:"link",visitor_id:"visitor-1"});
  const r=await analytics({range:"30 days",user_id:"not-the-owner"});
  expect(r.body).toMatchObject({totalViews:501,totalClicks:1,topLinks:[{name:"Demo link",clicks:1}]});
  expect(fx.ranges).toEqual([[0,499],[500,999]]);
  expect(fx.ownerFilters).toEqual([fx.user,fx.user,fx.user]);
});

it("refuses to present a capped sample as complete analytics",async()=>{
  fx.events=Array.from({length:10001},()=>({event_type:"profile_view",created_at:new Date().toISOString()}));
  const r=await analytics({range:"All time"});
  expect(r.statusCode).toBe(422);
  expect(r.body.code).toBe("ANALYTICS_RANGE_TOO_LARGE");
  expect(r.body).not.toHaveProperty("chartData");
});
