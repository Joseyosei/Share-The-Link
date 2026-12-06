import type {VercelRequest,VercelResponse} from "@vercel/node";
import {verifyAuth,unauthorized} from "./auth.js";
import {isRateLimited,tooManyRequests} from "./rate-limit.js";
import {sendWhatsAppStage,waStageConfig} from "./whatsapp-stage-message.js";

export async function whatsappStage(req:VercelRequest,res:VercelResponse) {
  res.setHeader("Cache-Control","private, no-store");
  if (req.method!=="POST") return res.status(405).json({error:"Method not allowed."});
  const auth=await verifyAuth(req);
  if(!auth)return unauthorized(res);
  const config=waStageConfig(process.env);
  if(!config||config.user!==auth.userId)return res.status(404).json({error:"This test is not enabled for your staging account."});
  const b=req.body||{};
  if(b.expectedUserId!==auth.userId)return res.status(403).json({error:"Account changed. Reload the staging page."});
  if(b.op==="status")return res.json({recipientLast4:config.recipient.slice(-4)});
  if(b.op!=="send"||b.approved!==true||!["hello","link"].includes(b.kind))return res.status(400).json({error:"Confirm the exact test message before sending."});
  if(isRateLimited("whatsapp-stage:"+auth.userId,2,60_000))return tooManyRequests(res);
  const result=await sendWhatsAppStage(config,b.kind);
  return res.json(result);
}
