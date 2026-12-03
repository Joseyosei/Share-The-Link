import { createServer, type ServerResponse } from "node:http";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import builderHandler from "../api/ai-page-builder";
import { handleAiConnector } from "../api/_lib/ai-connector";

const fixture = {
  username: "workshopdemo",
  display_name: "Workshop Studio",
  bio: "Hands-on workshops",
  email: "not-public@example.test",
  links: [
    { title: "Book a workshop", url: "https://example.com/book?campaign=jun" },
    { title: "No credentials", url: "https://username:password@example.com/" },
    { title: "No non-web URLs", url: "mailto:test@example.com" },
  ],
};

function httpResponse(res: ServerResponse) {
  return Object.assign(res, {
    status(code: number) { res.statusCode = code; return res; },
    json(body: unknown) { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(body)); return res; },
  }) as VercelResponse;
}

async function httpFixture(lookup?: (username: string) => Promise<unknown>) {
  const server = createServer(async (req, res) => {
    const chunks: Uint8Array[] = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString();
    const request = Object.assign(req, { body: raw ? JSON.parse(raw) : undefined, query: {} }) as VercelRequest;
    if (lookup) await handleAiConnector(request, httpResponse(res), lookup);
    else await builderHandler(request, httpResponse(res));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Expected test server port");
  return {
    url: new URL(`http://127.0.0.1:${address.port}/api/mcp`),
    close: () => new Promise<void>((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    }),
  };
}

describe("Share The Link MCP via Streamable HTTP", () => {
  const lookup = vi.fn(async (username: string) => {
    if (username === "unavailable") throw new Error("Private provider diagnostic");
    return username === fixture.username ? fixture : null;
  });
  let host: Awaited<ReturnType<typeof httpFixture>>;
  let client: Client;

  beforeEach(async () => {
    vi.stubEnv("STL_MCP_ENABLED", "true");
    lookup.mockClear();
    host = await httpFixture(lookup);
    client = new Client({ name: "connector-probe", version: "1.0.0" });
  });

  afterEach(async () => {
    await client.close();
    await host.close();
    vi.unstubAllEnvs();
  });

  it("initializes, advertises just one read-only tool, and returns a public projection", async () => {
    await client.connect(new StreamableHTTPClientTransport(host.url));
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(1);
    expect(tools[0]).toMatchObject({
      name: "get_public_creator_profile",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      _meta: { securitySchemes: [{ type: "noauth" }] },
    });
    const outcome = await client.callTool({ name: tools[0].name, arguments: { username: "WORKSHOPDEMO" } });
    expect(outcome).not.toHaveProperty("isError", true);
    expect(outcome.structuredContent).toEqual({ found: true, profile: {
      username: "workshopdemo", name: "Workshop Studio", bio: "Hands-on workshops",
      url: "https://sharethelink.app/workshopdemo", links: [fixture.links[0]],
    } });
    expect(JSON.stringify(outcome)).not.toContain(fixture.email);
    expect(lookup).toHaveBeenCalledExactlyOnceWith("workshopdemo");
  });

  it("does not distinguish unavailable handles and does not leak backend diagnostics", async () => {
    await client.connect(new StreamableHTTPClientTransport(host.url));
    const call = (username: string) => client.callTool({
      name: "get_public_creator_profile", arguments: { username },
    });
    expect((await call("notshared")).structuredContent).toMatchObject({ found: false });
    const failure = await call("unavailable");
    expect(failure).toHaveProperty("isError", true);
    expect(JSON.stringify(failure)).not.toContain("Private provider diagnostic");
  });

  it("rejects a URL or unknown tool without reading a profile", async () => {
    await client.connect(new StreamableHTTPClientTransport(host.url));
    const invalid = await client.callTool({
      name: "get_public_creator_profile", arguments: { username: "https://example.com/example" },
    });
    expect(invalid).toHaveProperty("isError", true);
    const write = await client.callTool({ name: "update_profile", arguments: { username: fixture.username } });
    expect(write).toHaveProperty("isError", true);
    expect(lookup).not.toHaveBeenCalled();
  });

  it("fails closed by default, disallows other origins, and accepts no GET stream", async () => {
    const get = await fetch(host.url);
    expect(get.status).toBe(405);
    expect(get.headers.get("cache-control")).toBe("no-store");
    const crossSite = await fetch(host.url, { headers: { Origin: "https://example.com" } });
    expect(crossSite.status).toBe(403);
    vi.stubEnv("STL_MCP_ENABLED", "");
    expect((await fetch(host.url)).status).toBe(404);
    expect(lookup).not.toHaveBeenCalled();
  });

  it("routes MCP before builder auth and sends only the handle to the Supabase RPC", async () => {
    await host.close();
    host = await httpFixture();
    vi.stubEnv("SUPABASE_URL", host.url.origin);
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_fixture");
    const realFetch = globalThis.fetch;
    const databaseFetch = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      if (!String(url).includes("/rest/v1/")) return realFetch(url, init);
      expect(String(url)).toBe(host.url.origin + "/rest/v1/rpc/get_ai_connector_profile");
      expect(new Headers(init?.headers).get("apikey")).toBe("sb_publishable_fixture");
      expect(init?.body).toBe(JSON.stringify({ lookup_username: "workshopdemo" }));
      return new Response(JSON.stringify([fixture]), { headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", databaseFetch);
    try {
      await client.connect(new StreamableHTTPClientTransport(host.url));
      const outcome = await client.callTool({
        name: "get_public_creator_profile", arguments: { username: "workshopdemo" },
      });
      expect(outcome.structuredContent).toMatchObject({ found: true });
      const protectedBuilder = await realFetch(new URL("/api/ai-page-builder", host.url),
        { method: "POST", body: JSON.stringify({ businessDescription: "Example" }) });
      expect(protectedBuilder.status).toBe(401);
      expect(databaseFetch.mock.calls.filter(([url]) => String(url).includes("/rest/v1/"))).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("bounds request size", async () => {
    const result = await fetch(host.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ padding: "x".repeat(17_000) }),
    });
    expect(result.status).toBe(413);
    expect(lookup).not.toHaveBeenCalled();
  });
});
