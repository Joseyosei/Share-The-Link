export const stageLink = "https://sharethelink.app/";
export const stageText = "Share The Link staging test. Tap this link to check it opens correctly: " + stageLink;
export type TestKind = "hello" | "link";

export function waStageConfig(env: Record<string,string|undefined>) {
  const {VERCEL_ENV, WA_STAGE_ENABLED, WA_STAGE_USER_ID, WA_STAGE_GRAPH_VERSION,
    WA_STAGE_PHONE_ID, WA_STAGE_RECIPIENT, WA_STAGE_TOKEN} = env;
  if (VERCEL_ENV!=="preview" || WA_STAGE_ENABLED!=="true" ||
      !WA_STAGE_USER_ID || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(WA_STAGE_USER_ID) ||
      !WA_STAGE_GRAPH_VERSION || !/^v\d{1,2}\.0$/.test(WA_STAGE_GRAPH_VERSION) ||
      !WA_STAGE_PHONE_ID || !/^\d{5,25}$/.test(WA_STAGE_PHONE_ID) ||
      !WA_STAGE_RECIPIENT || !/^[1-9]\d{6,14}$/.test(WA_STAGE_RECIPIENT) ||
      !WA_STAGE_TOKEN || !/^[\w.\-]{20,2000}$/.test(WA_STAGE_TOKEN)) return null;
  return {user:WA_STAGE_USER_ID,version:WA_STAGE_GRAPH_VERSION,sender:WA_STAGE_PHONE_ID,recipient:WA_STAGE_RECIPIENT,token:WA_STAGE_TOKEN};
}

export async function sendWhatsAppStage(config: NonNullable<ReturnType<typeof waStageConfig>>, kind: TestKind, fetcher = fetch) {
  const body = {
    messaging_product:"whatsapp", recipient_type:"individual", to:config.recipient,
    ...(kind==="hello"? {type:"template",template:{name:"hello_world",language:{code:"en_US"}}}
      : {type:"text",text:{body:stageText,preview_url:false}}),
  };
  try {
    const r=await fetcher(`https://graph.facebook.com/${config.version}/${config.sender}/messages`,{
      method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),
      headers:{Authorization:"Bearer "+config.token,"Content-Type":"application/json"},body:JSON.stringify(body),
    });
    const data=await r.json().catch(()=>null);
    if(r.ok && typeof data?.messages?.[0]?.id==="string" && data.messages[0].id.startsWith("wamid.")) {
      return {state:"accepted"} as const;
    }
    if(r.status>=400&&r.status<500) {
      const code=data?.error?.code;
      if(code===131030)return {state:"rejected",reason:"This number is not verified as a test recipient in Meta."} as const;
      if(code===131047)return {state:"rejected",reason:"Reply to the test sender in WhatsApp, then try the link again."} as const;
      if(code===190)return {state:"rejected",reason:"The temporary test token is invalid or expired."} as const;
      return {state:"rejected",reason:"Meta rejected this test. Check the test sender and recipient in Meta’s API Setup."} as const;
    }
  }catch{ /* Request outcome is unknown. Do not retry. */ }
  return {state:"unknown"} as const;
}
