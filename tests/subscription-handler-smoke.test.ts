import { Readable } from 'node:stream'
import { beforeEach, expect, it, vi } from 'vitest'
import type StripeType from 'stripe'
const f = vi.hoisted(() => ({
 user:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', envSecret:'whsec_smoke_fixture',
 sessions: new Map<string,any>(), subs:new Map<string,any>(), db:new Map<string,any>(),
 customers: new Map<string,any>(), authenticated:true, next:0, requests: [] as any[],
}))
vi.mock('stripe',async (original)=>{
 const {default:Real}=await original<typeof import('stripe')>()
 const stripe=new Real('sk_test_smoke_fixture')
 return {default:class{constructor(){return {
  webhooks:stripe.webhooks,
  customers:{
   create:async(x:any)=>{const c={...x,id:'cus_fixture'+ ++f.next}; f.customers.set(c.id,c);return c},
   retrieve:async(id:string)=>f.customers.get(id),
   list:({email}:{email:string})=>({async *[Symbol.asyncIterator](){for(const c of f.customers.values())if(c.email===email)yield c}}),
  },
  checkout:{sessions:{
   list:async ({customer}:any)=>({data:[...f.sessions.values()].filter(x=>x.customer===customer&&x.status==='open')}),
   create:async(x:any)=>{ f.requests.push(x); const s={...x,id:'cs_test_fixture'+ ++f.next,url:'https://checkout.stripe.com/test/fixture'+f.next,status:'open',payment_status:'unpaid',livemode:false}; f.sessions.set(s.id,s);return s},
   retrieve:async(id:string)=>f.sessions.get(id),
  }},
  subscriptions:{
   list:({customer}:any)=>{const data=[...f.subs.values()].filter(x=>x.customer===customer);return Object.assign(Promise.resolve({data}),{async *[Symbol.asyncIterator](){yield* data}})},
   retrieve:async(id:string)=>f.subs.get(id),
  },
 }}}}
})
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({from:(table:string)=>{
 if(table==='admin_users')return {select:()=>({eq:(_:string,id:string)=>({maybeSingle:async()=>({data:id===f.user&&process.env.FIXTURE_ADMIN_ROLE?{role:process.env.FIXTURE_ADMIN_ROLE}:null,error:null})})})}
 expect(table).toBe('user_subscriptions')
 return {
  select:()=>({eq:(_:string,id:string)=>({maybeSingle:async()=>({data:f.db.get(id)||null,error:null})})}),
  upsert:async(x:any)=>{f.db.set(x.user_id,x);return {error:null}},
  update:(patch:any)=>({eq:(_:string,userId:string)=>({eq:async(_key:string,subscriptionId:string)=>{
   const current=f.db.get(userId);if(current?.stripe_subscription_id===subscriptionId)Object.assign(current,patch);return {error:null}
  }})}),
 }
}})}))
vi.mock('../api/_lib/auth.js',()=>({
 verifyAuth:async()=>f.authenticated?{userId:f.user,email:'billing@example.com'}:null,
 unauthorized:(res:any)=>res.status(401).json({error:'Unauthorized'}),
}))
vi.mock('../api/_lib/founder-events.js',()=>({recordFounderEvent:async()=>{}}))
vi.mock('../api/_lib/digital-commerce.js',()=>({commerceWebhook:async()=>{}}))
vi.mock('../api/_lib/rate-limit.js',()=>({isRateLimited:()=>false,getClientIp:()=>'local',tooManyRequests:()=>{}}))
import Stripe from 'stripe'
import checkout from '../api/create-subscription-checkout'
import confirm from '../api/check-subscription'
vi.stubEnv('STRIPE_WEBHOOK_SECRET',f.envSecret)
const {default:webhook}=await import('../api/webhooks/stripe')
function res(){
 const value={statusCode:200,body:null as any, setHeader(){},status(code:number){this.statusCode=code;return this},json(body:any){this.body=body;return this}}
 return value
}
async function post(handler:any,body:any){const r=res();await handler({method:'POST',headers:{},body},r);return r}
async function deliver(eventType:string,obj:any,livemode=false,valid=true){
 const payload=JSON.stringify({id:'evt_fixture',type:eventType,livemode,data:{object:obj}})
 const sdk=new Stripe('sk_test_smoke_fixture')
 const sig=sdk.webhooks.generateTestHeaderString({payload,secret:valid?f.envSecret:'whsec_wrong'})
 const req=Object.assign(Readable.from([Buffer.from(payload)]),{method:'POST',headers:{'stripe-signature':sig}})
 const r=res(); await webhook(req as any,r as any);return r
}
beforeEach(()=>{
 vi.stubEnv('STL_COMPLIMENTARY_ADMIN_USER_ID','');vi.stubEnv('FIXTURE_ADMIN_ROLE','');
 f.sessions.clear(); f.subs.clear(); f.db.clear(); f.customers.clear(); f.requests.length=0; f.authenticated=true
 vi.stubEnv('VERCEL_ENV','preview');vi.stubEnv('STRIPE_SECRET_KEY','sk_test_smoke_fixture')
 vi.stubEnv('STL_LIVE_SUBSCRIPTIONS','false');vi.stubEnv('SUBSCRIPTION_CHECKOUT_ENABLED','true')
 vi.stubEnv('APP_URL','https://example.com')
})
it.each([['pro',700],['business',1700]])('checkout through activation and cancellation for %s',async(tier,amount)=>{
 const initial=await post(checkout,{tier,interval:'monthly'})
 expect(initial.statusCode).toBe(200)
 expect(initial.body.url).toContain('/test/')
 expect(f.requests[0]).toMatchObject({mode:'subscription',metadata:{supabase_user_id:f.user,tier},line_items:[{price_data:{currency:'gbp',unit_amount:amount,recurring:{interval:'month'}},quantity:1}]})
 const [session]=f.sessions.values()
 expect((await post(checkout,{tier})).body.url).toBe(initial.body.url)
 expect(f.requests).toHaveLength(1)
 expect((await post(confirm,{action:'confirm-checkout',sessionId:session.id})).body.confirmed).toBe(false)
 const sub={id:'sub_fixture',customer:session.customer,metadata:{supabase_user_id:f.user,tier},status:'active',livemode:false,items:{data:[{price:{id:'price_fixture'},current_period_start:1700000000,current_period_end:1702592000}]}}
 f.subs.set(sub.id,sub)
 Object.assign(session,{status:'complete',payment_status:'paid',subscription:sub.id})
 expect((await deliver('checkout.session.completed',session,false,false)).statusCode).toBe(400)
 expect((await deliver('checkout.session.completed',session,true)).statusCode).toBe(400)
 expect(f.db.size).toBe(0)
 expect((await deliver('checkout.session.completed',session)).statusCode).toBe(200)
 expect(f.db.get(f.user)).toMatchObject({status:'active',plan_name:tier==='pro'?'Pro':'Business',stripe_subscription_id:sub.id})
 expect((await post(confirm,{action:'confirm-checkout',sessionId:session.id})).body).toEqual({confirmed:true,tier})
 expect((await post(checkout,{tier})).statusCode).toBe(409)
 sub.status='canceled'
 expect((await deliver('customer.subscription.deleted',sub)).statusCode).toBe(200)
 expect(f.db.get(f.user).status).toBe('canceled')
})
it('requires login and rejects an unenabled preview before creating Stripe sessions',async()=>{
 f.authenticated=false
 expect((await post(checkout,{tier:'pro'})).statusCode).toBe(401)
 f.authenticated=true;vi.stubEnv('SUBSCRIPTION_CHECKOUT_ENABLED','false')
 expect((await post(checkout,{tier:'business'})).statusCode).toBe(503)
 expect(f.requests).toHaveLength(0)
})

it("grants feature access without creating an admin subscription", async () => {
 vi.stubEnv('STL_COMPLIMENTARY_ADMIN_USER_ID',f.user);
 vi.stubEnv('FIXTURE_ADMIN_ROLE','super_admin');
 const status=await post(confirm,{});
 expect(status.body).toMatchObject({complimentary:true,subscribed:false,tier:'business',billingTier:'free'});
 expect(status.body.subscriptionId).toBeUndefined();
 expect((await post(checkout,{tier:'business'})).statusCode).toBe(409);
 expect(f.requests).toHaveLength(0);
 vi.stubEnv('FIXTURE_ADMIN_ROLE','admin');
 expect((await post(confirm,{})).body).toMatchObject({complimentary:false,subscribed:false,tier:'free'});
});
