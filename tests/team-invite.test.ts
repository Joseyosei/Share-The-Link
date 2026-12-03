import type { VercelRequest, VercelResponse } from "@vercel/node";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "../api/send-team-invite";
import { isTeamInviteId, teamInvitePath } from "../src/lib/team-invite";

const fixture = vi.hoisted(() => ({
  verifyAuth: vi.fn(),
  rpc: vi.fn(),
  save: vi.fn(),
  from: vi.fn(),
}));

vi.mock("../api/_lib/auth.js", () => ({
  verifyAuth: fixture.verifyAuth,
  unauthorized: (res: VercelResponse) => res.status(401).json({ error: "Unauthorized" }),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ rpc: fixture.rpc, from: fixture.from }),
}));

const inviteId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ownerId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const send = vi.fn();

async function post(body: unknown = { inviteId }) {
  const res = {
    statusCode: 200,
    body: null as unknown,
    setHeader: vi.fn(),
    status(statusCode: number) { this.statusCode = statusCode; return this; },
    json(value: unknown) { this.body = value; return this; },
  };
  await handler({ method: "POST", body } as VercelRequest, res as unknown as VercelResponse);
  return res;
}

beforeEach(() => {
  vi.resetAllMocks();
  fixture.verifyAuth.mockResolvedValue({ userId: ownerId, email: "owner@example.test" });
  fixture.rpc.mockResolvedValue({ data: [{ member_email: "stored-invitee@example.test" }] });
  fixture.from.mockImplementation(() => ({ update: (data: unknown) => ({
    eq: (_: string, id: string) => ({ eq: (_: string, owner: string) => fixture.save(data, id, owner) }),
  }) }));
  fixture.save.mockResolvedValue({ error: null });
  vi.stubEnv("RESEND_API_KEY", "re_fixture");
  vi.stubEnv("TEAM_INVITE_SENDER_EMAIL", "team@example.test");
  vi.stubEnv("SENDER_EMAIL", "");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "supabase_fixture");
  vi.stubEnv("VITE_SUPABASE_URL", "https://project.example.test");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_BRANCH_URL", "review.example.test");
  vi.stubEnv("TEAM_INVITE_APP_URL", "");
  vi.stubEnv("VITE_APP_URL", "https://production.example.test");
  vi.stubGlobal("fetch", send);
  send.mockResolvedValue(Response.json({ id: "email_fixture" }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("team invite email", () => {
  it("queues a preview-specific link only to the owner-scoped invite's stored email", async () => {
    const result = await post({ inviteId, memberEmail: "ignored@example.test", ownerId: "ignored" });
    expect(result.body).toEqual({ emailQueued: true });
    expect(fixture.rpc).toHaveBeenCalledWith("reserve_creator_team_invite_email", { p_invite_id: inviteId, p_owner_id: ownerId });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBe("https://api.resend.com/emails");
    const payload = JSON.parse(send.mock.calls[0][1].body);
    expect(payload.to).toEqual(["stored-invitee@example.test"]);
    expect(payload.text).toContain(`https://review.example.test/team-invite/${inviteId}`);
    expect(payload.text).not.toContain("production.example.test");
    expect(fixture.save).toHaveBeenCalledWith({ email_queued_at: expect.any(String) }, inviteId, ownerId);
  });

  it("returns an honest failure for missing mail setup", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await post()).toMatchObject({ statusCode: 503, body: { code: "EMAIL_UNAVAILABLE" } });
    expect(fixture.rpc).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("does not report provider rejection as delivery or store the provider payload", async () => {
    send.mockResolvedValue(Response.json({ message: "provider fixture" }, { status: 403 }));
    expect(await post()).toMatchObject({ statusCode: 502, body: { code: "EMAIL_NOT_CONFIRMED" } });
    expect(fixture.save).not.toHaveBeenCalled();
  });

  it("does not call the provider for an unavailable invite or an invalid request", async () => {
    fixture.rpc.mockResolvedValue({ data: [] });
    expect(await post()).toMatchObject({ statusCode: 409, body: { code: "INVITE_NOT_SENDABLE" } });
    expect(await post({ inviteId: "https://elsewhere.example" })).toMatchObject({ statusCode: 400 });
    fixture.verifyAuth.mockResolvedValue(null);
    expect(await post()).toMatchObject({ statusCode: 401 });
    expect(send).not.toHaveBeenCalled();
  });

  it("only accepts UUID-shaped invite IDs for auth redirects", () => {
    expect(isTeamInviteId(inviteId)).toBe(true);
    expect(isTeamInviteId("//elsewhere.example")).toBe(false);
    expect(isTeamInviteId(`${inviteId}?next=//elsewhere.example`)).toBe(false);
    expect(teamInvitePath(inviteId)).toBe(`/team-invite/${inviteId}`);
  });
});
