import {describe,it,expect,vi} from "vitest";
import {waStageConfig,sendWhatsAppStage,stageText} from "../api/_lib/whatsapp-stage-message";
const env={VERCEL_ENV:"preview",WA_STAGE_ENABLED:"true",WA_STAGE_USER_ID:"11111111-1111-4111-8111-111111111111",
  WA_STAGE_GRAPH_VERSION:"v27.0",WA_STAGE_PHONE_ID:"111000111",WA_STAGE_RECIPIENT:"15550001234",WA_STAGE_TOKEN:"fake_test_token_fixture_only"};
describe("WhatsApp staging",()=>{
  it("requires preview, a specific test user, recipient and credentials",()=>{
    expect(waStageConfig(env)).toMatchObject({recipient:"15550001234"});
    for(const patch of [{VERCEL_ENV:"production"},{WA_STAGE_ENABLED:"false"},{WA_STAGE_RECIPIENT:"+44"},{WA_STAGE_USER_ID:""},{WA_STAGE_TOKEN:""}]){
      expect(waStageConfig({...env,...patch})).toBeNull();
    }
  });
  it("sends only the fixed template or fixed URL, reporting acceptance rather than delivery",async()=>{
    const cfg=waStageConfig(env)!;
    const fake=vi.fn().mockImplementation(()=>new Response(JSON.stringify({messages:[{id:"wamid.fixture"}]})));
    expect(await sendWhatsAppStage(cfg,"hello",fake)).toEqual({state:"accepted"});
    const [endpoint,options]=fake.mock.calls[0];
    expect(endpoint).toBe("https://graph.facebook.com/v27.0/111000111/messages");
    expect(options.redirect).toBe("error");
    expect(JSON.parse(options.body)).toMatchObject({to:"15550001234",type:"template",template:{name:"hello_world"}});
    expect(await sendWhatsAppStage(cfg,"link",fake)).toEqual({state:"accepted"});
    expect(JSON.parse(fake.mock.calls[1][1].body)).toMatchObject({to:"15550001234",type:"text",text:{body:stageText,preview_url:false}});
  });
  it("does not retry a timeout or reveal the provider error payload",async()=>{
    const cfg=waStageConfig(env)!;
    const fake=vi.fn().mockRejectedValueOnce(Error("timeout")).mockResolvedValueOnce(new Response(JSON.stringify({error:{code:131047,message:"private"}}),{status:400}));
    expect(await sendWhatsAppStage(cfg,"link",fake)).toEqual({state:"unknown"});
    expect(fake).toHaveBeenCalledTimes(1);
    expect(await sendWhatsAppStage(cfg,"link",fake)).toEqual({state:"rejected",reason:"Reply to the test sender in WhatsApp, then try the link again."});
  });
});
